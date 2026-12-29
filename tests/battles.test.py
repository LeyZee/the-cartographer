"""The second land of a campaign, the one that chooses the battles.  python tests/battles.test.py

At the size of the game's own prologue, each file must be the game's own: only its fingerprint is kept here."""

import hashlib
import os
import struct
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "engine"))
import battles as B

bad = 0
PROLOGUE = 352, 276  # hexes
THEIRS = {
    "battle_locations_map.bin": "32a2b5cc26402ba2dfc23984ff5e53ce7593c33e",
    "battle_locations_map.xml": "33d2efd8a57b7f96d280041ecfb46a8bfe875a45",
    "blm_primary_mask.dds": "93aa13ad2f5634e8868d32b2698a60f178a28af8",
    "blm_secondary_mask.dds": "e251bb78681ee3617c6ed3de94a1363b39eea64c",
    "full_lf_logic_map.compressed_map": "8bedaab8f32b54bc3c93447353af813eaecf1038",
    "lf_normal.dds": "93dc36d7a507a0202148001176d5d5cb2da904b5",
    "tile_map.index": "690f054d618997a70db406803c9620f81744e4d2",
}


def ok(name, value, note=""):
    global bad
    bad += not value
    print("  ok  " if value else "FAILED", name, "" if value else note)


def unpacked(data):
    """A picture of zones read back, in red, green, blue."""
    wide, high = struct.unpack_from("<2I", data, 10)
    at = 52 + struct.unpack_from("<H", data, 50)[0]
    count = struct.unpack_from("<I", data, at)[0]
    starts = struct.unpack_from(f"<{count}I", data, at + 4)
    sizes = struct.unpack_from(f"<{count}H", data, at + 8 + 4 * count)
    body, across = data[at + 12 + 6 * count :], (wide + 15) // 16
    out = np.zeros(((high + 15) // 16 * 16, across * 16, 4), np.uint8)
    for n, (start, size) in enumerate(zip(starts, sizes, strict=True)):
        runs = np.frombuffer(body[start : start + size], [("long", "<u2"), ("colour", "u1", 4)])
        y, x = n // across * 16, n % across * 16
        out[y : y + 16, x : x + 16] = np.repeat(runs["colour"], runs["long"], 0).reshape(16, 16, 4)
    return out[:high, :wide, 2::-1]


made = B.files(*PROLOGUE, {})
for name, print_ in THEIRS.items():
    ok(f"{name}, as the game has it", hashlib.sha1(made[name]).hexdigest() == print_)

w, h = 14, 11  # seven hexes by five
cells = np.frombuffer(B.tiles(w, h), "<i4", w * h * 5).reshape(h, w, 5)
ok("one square in sixteen holds the tile", (cells[..., 0] == 1).sum() == 6 and cells[3, 0, 0] == 1)
ok(
    "the others say where it is",
    (cells[4:8, 4:8, 0] != 1).sum() == 15 and set(np.unique(cells[4:8, 4:8, 0])) == {1, -(7 * w + 4) - 1},
)
ok("what no tile fills stays bare", not cells[8:, :, 0].any() and not cells[:, 12:, 0].any())

picture = np.zeros((41, 50, 3), np.uint8)
picture[:, 20:] = 200, 10, 3
picture[7, 5] = 1, 2, 3
ok("a picture of zones is read back as it was", (unpacked(B.zones(picture)) == picture).all())

areas = [{"area": a, "red": str(r), "green": "0", "blue": "0"} for a, r in (("Gatekeeper", 0), ("hills", 5), ("sands", 6))]
theirs = [{"area": a, "battle_path": "theirs", "battle_group": g} for a, g in (("hills", "x"), ("sands", "y"), ("Gatekeeper", "z"))]
lines, lost = B.rows(theirs, areas, "ours", {(5, 0, 0), (9, 9, 9)})
ok("our zones, and the one the game falls back on", [q["battle_group"] for q in lines] == ["x", "z"], lines)
ok(
    "under our own name, and theirs is left alone",
    {q["battle_path"] for q in lines} == {"ours"} and theirs[0]["battle_path"] == "theirs",
)
ok("a colour that the game does not know is said", lost == [(9, 9, 9)])

print("all good" if not bad else f"{bad} FAILED")
sys.exit(bad > 0)
