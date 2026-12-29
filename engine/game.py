"""Reads WARHAMMER III from your own installation: its packs, and the tables of the Assembly Kit. READ ONLY.

The folder comes from settings.json (line "game") ; without it, from the window, which asks Steam where the game is ; and
at last from the usual Steam folders."""

import json
import lzma
import os
import pickle
import re
import struct
import sys
import tempfile
import time

import lz4_frame

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(tempfile.gettempdir(), "cartographer-cache")
STEAM = os.path.join("Steam", "steamapps", "common", "Total War WARHAMMER III")


class Missing(Exception):
    """Something this step needs is not on this computer."""


def js_table(file, name):
    """One table of app/<file>, that the window reads too. Its keys may be bare, and a comma may end a list: that is how the published files are laid out."""
    with open(os.path.join(os.path.dirname(HERE), "app", file), encoding="utf-8") as source:
        text = source.read().split(f"const {name} = ", 1)[1].split("\n};", 1)[0] + "\n}"
    said = r'"(?:\\.|[^"\\])*"'  # what stands between quotes is left alone
    text = re.sub(said + r"|\b([A-Za-z_]\w*)(?=\s*:)", lambda m: f'"{m[1]}"' if m[1] else m[0], text)
    return json.loads(re.sub(said + r"|,(?=\s*[}\]])", lambda m: "" if m[0] == "," else m[0], text))


def settings():
    path = os.environ.get("CARTOGRAPHE_SETTINGS") or os.path.join(os.path.dirname(HERE), "settings.json")
    try:
        with open(path, encoding="utf-8-sig") as file:
            return json.load(file)
    except (OSError, ValueError):
        return {}


def folder():
    """The folder of the game, or None."""
    chosen = settings().get("game")
    if chosen:
        return chosen if os.path.isdir(os.path.join(chosen, "data")) else None
    given = os.environ.get("CARTOGRAPHE_GAME")
    if given and os.path.isdir(os.path.join(given, "data")):
        return given
    for name in ("ProgramFiles(x86)", "ProgramFiles"):
        path = os.path.join(os.environ.get(name, ""), STEAM)
        if os.path.isdir(os.path.join(path, "data")):
            return path
    return None


def needed():
    path = folder()
    if not path:
        raise Missing(
            "WARHAMMER III was not found. It is needed to open a map with the game's own models. "
            'Write its folder in settings.json, on the line "game", with / and not \\.'
        )
    return path


def write_whole(path, write):
    """Two programs may share the cache: a file appears there complete, or not at all."""
    part = f"{path}.{os.getpid()}.part"
    write(part)
    for again in range(40):  # Windows refuses while another program reads the file: a moment later it is free
        try:
            os.replace(part, path)
            return
        except PermissionError:
            time.sleep(0.05)
    os.remove(part)
    if not os.path.exists(path):
        raise Missing(f"{path} cannot be written: another program keeps it")


# ---- packs
def pack_index(path):
    """(name inside the pack, offset, size, compressed) for every file of a PFH5 pack."""
    with open(path, "rb") as file:
        magic, flags, _, packs_size, count, files_size = struct.unpack("<4s5I", file.read(24))
        if magic != b"PFH5":
            raise ValueError(f"{os.path.basename(path)} is not a pack of WARHAMMER III")
        start = (48 if flags & 0x100 else 28) + packs_size
        file.seek(start)
        table = file.read(files_size)
    dated = 4 if flags & 0x40 else 0
    at, offset = 0, start + files_size
    for _ in range(count):
        size = struct.unpack_from("<I", table, at)[0]
        at += 4 + dated
        end = table.index(b"\0", at + 1)
        yield table[at + 1 : end].decode("utf-8", "replace"), offset, size, bool(table[at])
        offset += size
        at = end + 1


def _zstd(data, size):
    try:
        import zstandard
    except ImportError:
        raise Missing("The Python module zstandard is missing. Run: pip install -r requirements.txt") from None
    return zstandard.ZstdDecompressor().decompress(data, max_output_size=size)


def unpacked(data):
    """A compressed file starts with its real size, then holds a zstd, LZ4 or LZMA stream."""
    size, data = struct.unpack_from("<I", data)[0], data[4:]
    if data[:4] == b"\x28\xb5\x2f\xfd":
        return _zstd(data, size)
    if data[:4] == lz4_frame.MAGIC:
        return lz4_frame.decompress(data)[:size]
    return lzma.decompress(data[:5] + struct.pack("<Q", size) + data[5:], format=lzma.FORMAT_ALONE)[:size]


class Packs:
    """Every file of the game's own packs. Mods are left out: only the packs named in data/manifest.txt are read."""

    def __init__(self):
        data = os.path.join(needed(), "data")
        os.makedirs(CACHE, exist_ok=True)
        packs = [os.path.join(data, name) for name in self._own(data)]
        state = [(os.path.normcase(path), os.path.getsize(path), os.path.getmtime(path)) for path in packs]
        kept = os.path.join(CACHE, "index.pkl")
        try:
            with open(kept, "rb") as file:
                before, self.where = pickle.load(file)
        except (OSError, ValueError, EOFError, pickle.UnpicklingError):
            before = None
        if before != state:
            self.where = {}
            for path in packs:
                for name, offset, size, compressed in pack_index(path):
                    self.where[name.replace("\\", "/").lower()] = (path, offset, size, compressed)

            def write(part):
                with open(part, "wb") as file:
                    pickle.dump((state, self.where), file)

            write_whole(kept, write)

    @staticmethod
    def _own(data):
        manifest = os.path.join(data, "manifest.txt")
        if not os.path.exists(manifest):
            raise Missing(f"{manifest} was not found: check the folder of the game in settings.json")
        with open(manifest, encoding="utf-8", errors="replace") as file:
            names = {line.split("\t")[0].strip() for line in file}
        return sorted(n for n in names if n.endswith(".pack") and os.path.exists(os.path.join(data, n)))

    def read(self, name):
        found = self.where.get(name.replace("\\", "/").lower())
        if not found:
            return None
        path, offset, size, compressed = found
        with open(path, "rb") as file:
            file.seek(offset)
            data = file.read(size)
        return unpacked(data) if compressed else data


# ---- the Assembly Kit
def table(name):
    """The rows of a table of the Assembly Kit, or None when the kit is not installed."""
    path = os.path.join(folder() or "", "assembly_kit", "raw_data", "db", name + ".xml")
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as file:
        text = file.read()
    rows = re.findall(rf"<{name} [^>]*>(.*?)</{name}>", text, re.S)
    return [dict(re.findall(r"<(\w+)>([^<]*)</\1>", row)) for row in rows]


def run(main):
    """Runs a step, and turns a missing program into one clear line."""
    try:
        main()
    except Missing as problem:
        sys.exit(str(problem))
