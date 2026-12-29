"""Reads the textures (DDS) and the models (RMV2, wsmodel, town prefabs) of the game."""

import io
import os
import re
import struct
from dataclasses import dataclass, replace

import numpy as np
from PIL import Image

import game

WATER = "water"
MODEL = ".rigid_model_v2"


@dataclass(frozen=True)
class Material:
    texture: str
    cut_out: bool = False
    tint: tuple = (0.5, 0.5, 0.5)
    brightness: float = 1.0
    saturation: float = 1.0
    tinted: bool = False
    shades: tuple = ()  # three (red, green, blue, saturation): plants mix them vertex by vertex
    flat: bool = False  # laid on the ground like paint

    @property
    def gain(self):
        """What the game's light does to this texture. Tuned by eye on pictures of the game, not read in its files."""
        name = self.texture.lower()
        if "trunk" in name:  # bark wears three tints too, but is not lit through like leaves
            return (0.5, 0.62, 1.2)
        if self.shades:
            return (2.35, 2.35, 2.35) if "tree" in name else (1.0, 1.0, 1.0)
        if "tree" in name and self.cut_out:
            return (1.75, 1.45, 1.75)
        if any(word in name for word in ("cliff", "mountain", "rock")):
            return (1.0, 1.0, 1.0)
        if "settlements" in name or "shack" in name:
            return (1.45, 1.32, 1.25)
        return (1.0, 1.0, 1.0)


def _parameter(text, name, default):
    found = re.search(rf"<name>{name}</name>\s*<type>[^<]*</type>\s*<value>([^<]*)", text)
    return tuple(float(v) for v in found[1].split(",")) if found else default


def _shades(xml):
    """Gold of the crown, dark hollow, green of the foot: the three tints of a plant, or nothing."""
    found = []
    for i in (1, 2, 3):
        colour = _parameter(xml, f"tint{i}_colour_balance", None)
        if colour is None:
            return ()
        light, lively = (_parameter(xml, f"tint{i}_{what}", (1.0,))[0] for what in ("brightness", "saturation"))
        found.append((*(2 * c * light for c in colour), lively))
    return tuple(found) if any(abs(v - 1) > 0.01 for shade in found for v in shade) else ()


class Library:
    def __init__(self, packs):
        self.packs = packs
        self.models = {}
        self.unreadable = set()
        self.textures = os.path.join(game.CACHE, "textures")
        os.makedirs(self.textures, exist_ok=True)

    def texture(self, name):
        """The texture as a PNG of the cache, or "" when it cannot be read."""
        if not name:
            return ""
        path = os.path.join(self.textures, re.sub(r"[^a-z0-9]+", "_", name.lower()) + ".png")
        if os.path.exists(path):
            return path
        # old models name a _diffuse that left the packs
        data = self.packs.read(name) or self.packs.read(name.replace("_diffuse.", "_base_colour."))
        if data is None:
            return ""
        if data[84:88] == b"DX10" and data[128] in (72, 75, 78):  # sRGB, read as its plain twin
            data = data[:128] + bytes([data[128] - 1]) + data[129:]
        try:
            image = Image.open(io.BytesIO(data)).convert("RGBA")
        except (OSError, NotImplementedError, ValueError) as problem:
            print("Texture not readable:", name, problem)
            return ""
        image.thumbnail((1024, 1024))
        game.write_whole(path, lambda part: image.save(part, "PNG", compress_level=1))
        return path

    def _wsmodel(self, data):
        """The model behind a wsmodel, and the material of each part of its finest level."""
        text, materials = data.decode("utf-8", "replace"), {}
        geometry = re.search(r"<geometry>([^<]+)", text, re.I)
        for level, part, name in re.findall(r'<material lod_index="(\d+)" part_index="(\d+)">([^<]+)', text):
            if level != "0":
                continue
            if "water" in name.lower():
                materials[int(part)] = WATER
                continue
            xml = (self.packs.read(name.strip()) or b"").decode("utf-8", "replace")
            colour = re.search(r"t_xml_base_colour</slot>\s*<source>([^<]+)", xml)
            materials[int(part)] = Material(
                colour[1] if colour else "",
                "alpha_on" in name.lower(),
                _parameter(xml, "tint1_colour_balance", (0.5, 0.5, 0.5)),
                _parameter(xml, "tint1_brightness", (1.0,))[0],
                _parameter(xml, "tint1_saturation", (1.0,))[0],
                "tint1" in xml,
                _shades(xml),
            )
        return self.packs.read(geometry[1].strip()) if geometry else None, materials

    def model(self, name):
        """[(points, texture coordinates, triangles, material, share of each shade)] of the finest level, or None."""
        name = name.replace("\\", "/").lower()
        if name not in self.models:
            self.models[name] = self._load(name)
            if not self.models[name]:
                self.unreadable.add(name)
        return self.models[name]

    def _load(self, name):
        data, materials = self.packs.read(name), {}
        if data and name.endswith(".wsmodel"):
            data, materials = self._wsmodel(data)
        if not data or data[:4] != b"RMV2":
            return None
        count, _, _, at = struct.unpack_from("<IIII", data, 140)
        if len(data) >= at + 336 and struct.unpack_from("<H", data, at)[0] == DECAL:
            return mark(data[at + 80 : at + 336])
        parts = []
        for i in range(count):
            _, _, size, v_at, v_count, i_at, i_count = struct.unpack_from("<HHIIIII", data, at)
            step = (i_at - v_at) // max(v_count, 1)
            points, uv = self._vertices(data, at + v_at, v_count, step)
            box = np.array(struct.unpack_from("<6f", data, at + 24))
            middle = (box[:3] + box[3:]) / 2  # some meshes are stored around the middle of their box
            if v_count and np.abs((points.max(0) + points.min(0)) / 2 - middle).max() > 0.02:
                points = points + middle
            triangles = np.frombuffer(data, "<u2", count=i_count - i_count % 3, offset=at + i_at).reshape(-1, 3)
            material = materials.get(i)
            if material is None:
                names = re.findall(rb"[\w/\\. ]+?(?:base_colour|diffuse)\.dds", data[at : at + v_at])
                material = Material(names[0].decode() if names else "")
            shares = None
            if material != WATER and material.shades:
                if step == 32:  # the last bytes of a vertex: share of the third shade, the second, the first
                    raw = np.frombuffer(data, np.uint8, count=v_count * step, offset=at + v_at).reshape(v_count, step)
                    shares = raw[:, 30:27:-1].copy()
                if shares is None or shares.sum(1).max(initial=0) > 258 or not shares.any():
                    material, shares = replace(material, shades=()), None
            parts.append((points, uv, triangles.astype(np.int64), material, shares))
            at += size
        return parts

    @staticmethod
    def _vertices(data, at, count, step):
        raw = np.frombuffer(data, np.uint8, count=count * step, offset=at).reshape(count, step)
        if step in (20, 28, 32):
            place = raw[:, :8].copy().view("<f2").reshape(count, 4).astype(float)
            uv = raw[:, 8:12].copy().view("<f2").reshape(count, 2).astype(np.float32)
            return place[:, :3] * place[:, 3:4], uv
        points = raw[:, :12].copy().view("<f4").reshape(count, 3).astype(float)
        if step >= 48:
            return points, raw[:, 16:24].copy().view("<f4").reshape(count, 2)
        return points, np.zeros((count, 2), np.float32)

    def town(self, prefab):
        """Every house of a town prefab, in one list of parts."""
        parts = []
        for name, matrix, place in prefab_objects(self.packs.read(f"prefabs/campaign/{prefab}.bmd") or b""):
            if "decals/" not in name:
                for points, *rest in self.model(name) or []:
                    parts.append((points @ matrix + place, *rest))
        return parts


DECAL = 100  # the material of a mark on the ground


def mark(field, cells=8):
    """A mark laid flat. Its model is a box one unit wide that throws a picture down ; it names that picture without its ending.
    Here it is a sheet of small cells, which the window drapes over the ground."""
    name = field.split(b"\0")[0].decode("latin-1").replace("\\", "/").lower() + "_base_colour.dds"
    u, v = np.meshgrid(*[np.linspace(0, 1, cells + 1)] * 2)
    corner = np.arange(cells * (cells + 1)).reshape(cells, cells + 1)[:, :-1].ravel()
    below = corner + cells + 1
    triangles = np.concatenate(
        [np.stack([corner, below, corner + 1], 1), np.stack([corner + 1, below, below + 1], 1)]
    )
    points = np.stack([u.ravel() - 0.5, np.zeros(u.size), v.ravel() - 0.5], 1)
    uv = np.stack([u.ravel(), v.ravel()], 1).astype(np.float32)
    return [(points, uv, triangles.astype(np.int64), Material(name, True, flat=True), None)]


def _names(data):
    """The list of models inside a prefab: a count, then length and text for each."""
    for found in re.finditer(rb"(?=\x02\x00(..\x00\x00)..[A-Za-z])", data, re.S):
        at, names = found.start() + 6, []
        try:
            for _ in range(struct.unpack("<I", found[1])[0]):
                size = struct.unpack_from("<H", data, at)[0]
                text = data[at + 2 : at + 2 + size]
                if not 8 < size < 300 or len(text) < size or not re.fullmatch(rb"[\x20-\x7e]+", text):
                    raise ValueError
                names.append(text.decode().replace("\\", "/").lower())
                at += 2 + size
        except (ValueError, struct.error):
            continue
        if names and "/" in names[0]:
            return names
    return []


def prefab_objects(data):
    """(model, 3 x 3 matrix, place) of each object. Each record ends with a mark ; it grew with the versions of the game."""
    names = _names(data)
    for mark in re.finditer(rb"BHM_", data) if names else ():
        for back, first, last in ((87, 23, 31), (85, 18, 23), (86, 15, 16)):  # 15 to 22: the towns made first
            at = mark.start() - back
            if at <= 0 or not first <= struct.unpack_from("<H", data, at)[0] < last:
                continue
            which = struct.unpack_from("<I", data, at + 2)[0]
            if which < len(names):
                values = np.array(struct.unpack_from("<12f", data, at + 6))
                yield names[which], values[:9].reshape(3, 3), values[9:]
                break
