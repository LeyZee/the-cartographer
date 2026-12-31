"""Puts a whole map in one file for render.py: every object at its place, and the ground as one picture.

    python engine/prepare_render.py example      reads maps/<name>/export/raw, writes maps/<name>/renders/scene.npz

The game is not needed: models and textures come from the map itself."""

import json
import os
import sys
import time

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # the Python of the setup never looks beside a script by itself
import game
import map_folder as F
import pictures
from export import VERTEX, read_json

GROUND_STEPS = 26  # pixels per unit
TILE = 8.0  # units covered by one ground texture ; a guess, close to what the game shows
RIVER_WIDER = 1.35  # the sheet of water goes under its banks


class Map:
    def __init__(self, folder):
        self.base, self.raw = os.path.join(folder, "base"), os.path.join(folder, "export", "raw")
        self.scene, self.state = read_json(self.base, "scene.json"), read_json(self.raw, "state.json")
        self.width, self.depth = self.scene["u"]
        self.vertices = np.fromfile(os.path.join(self.base, "sommets.bin"), VERTEX)
        self.indices = np.fromfile(os.path.join(self.base, "indices.bin"), "<u4").astype(np.int64)
        side = int((os.path.getsize(os.path.join(self.base, "textures.bin")) / self.scene["couches"] / 4) ** 0.5)
        shape = (self.scene["couches"], side, side, 4)
        self.textures = np.memmap(os.path.join(self.base, "textures.bin"), np.uint8, "r", shape=shape)
        columns, rows = self.scene["relief"]
        self.heights = np.fromfile(os.path.join(self.raw, "H.bin"), np.float32).reshape(rows, columns)

    def height(self, x, z):
        rows, columns = self.heights.shape
        x = np.asarray(x / self.width * columns - 0.5, np.float32)
        y = np.asarray((1 - z / self.depth) * rows - 0.5, np.float32)
        out = np.empty(len(x), np.float32)
        for i in range(0, len(x), 30000):
            part = slice(i, i + 30000)
            out[part] = pictures.sample(self.heights, x[part], y[part])
        return out

    def model(self, name):
        """[(points, texture coordinates, triangles, number of the material)]"""
        model = self.scene["modeles"][name]
        used, triangles = np.unique(self.indices[model["d"] : model["d"] + model["n"]], return_inverse=True)
        triangles, vertices = triangles.reshape(-1, 3), self.vertices[used]
        materials = vertices["m"][triangles[:, 0]]
        for material in np.unique(materials):
            kept, part = np.unique(triangles[materials == material], return_inverse=True)
            points, uv = vertices["p"][kept].astype(float), vertices["uv"][kept].astype(np.float32)
            yield points, uv, part.reshape(-1, 3), int(material) + model.get("m0", 0)

    def ground(self):
        width, height = int(self.width * GROUND_STEPS), int(self.depth * GROUND_STEPS)
        w, h = self.scene["hex"]
        numbers = np.fromfile(os.path.join(self.raw, "S.bin"), np.uint8).reshape(h * 8, w * 8)
        colour, total = np.zeros((height, width, 3), np.float32), np.zeros((height, width), np.float32)
        x, y = np.meshgrid(np.arange(width, dtype=np.float32), np.arange(height, dtype=np.float32))
        side = self.textures.shape[1]
        step = side / TILE / GROUND_STEPS
        x, y = x * step % side, y * step % side
        for number in np.unique(numbers):
            layer = self.scene["sols"].get(str(number))
            if layer is None:
                continue
            soft = pictures.soften((numbers == number).astype(np.float32), 0.9)
            weight = pictures.resize(soft, width, height, nearest=False)
            if weight.max() < 0.02:
                continue
            texture = np.array(self.textures[layer, :, :, :3], np.float32)
            colour += pictures.sample(texture, x, y, wrap=True) * weight[..., None]
            total += weight
        return (colour / np.maximum(total, 1e-3)[..., None]).clip(0, 255).astype(np.uint8)


class Pile:
    """Triangles, gathered by kind and by material."""

    def __init__(self):
        self.parts = {}

    def add(self, kind, material, points, uv, triangles):
        part = self.parts.setdefault((kind, material), [[], [], [], 0])
        part[0].append(points.astype(np.float32))
        part[1].append(uv.astype(np.float32))
        part[2].append(triangles + part[3])
        part[3] += len(points)


def gather(source):
    pile, state = Pile(), source.state
    models = {}
    parts = lambda name: models.setdefault(name, list(source.model(name)))  # noqa: E731
    for item in state["objects"]:
        matrix, place = np.array(item["M"], float).reshape(3, 3), np.array(item["p"], float)
        if not item.get("fixe"):
            place[1] = item["p"][1] if item["s"] == "mont" else item["y"]
        for points, uv, triangles, material in parts(item["m"]):
            points = points @ matrix + place
            if item["s"] == "mont":  # a mountain lies on the ground like a sheet
                points[:, 1] += source.height(points[:, 0], points[:, 2])
            pile.add(item["s"], material, points, uv, triangles)
    for river in state["rivers"]:
        points, triangles = F.ribbon({**river, "half_width": river["demi"]}, RIVER_WIDER)
        pile.add("eau", -1, points, np.zeros((len(points), 2)), triangles)
    folder = F.MapFolder.__new__(F.MapFolder)
    folder.size, folder.unit = (source.width, source.depth), (source.scene["UX"], source.scene["UZ"])
    lakes = [{"name": v["nom"], "level": v["y"], "cells": v["bandes"]} for v in state["lakes"]]
    folder.data = {"waters": [], "lakes": lakes}
    for _, points, triangles in folder.water():
        pile.add("eau", -1, points, np.zeros((len(points), 2)), triangles)

    for species in {t[2] for t in state["trees"]}:
        x, z, turn, size = np.array([(t[0], t[1], t[3], t[4]) for t in state["trees"] if t[2] == species], float).T
        y, cos, sin = source.height(x, z)[:, None], np.cos(turn)[:, None], np.sin(turn)[:, None]
        for points, uv, triangles, material in parts(source.scene["arbres"][species]["m"]):
            p = points[None] * size[:, None, None]
            east, north = p[..., 0] * cos + p[..., 2] * sin, p[..., 2] * cos - p[..., 0] * sin
            all_points = np.stack([east + x[:, None], p[..., 1] + y, north + z[:, None]], -1).reshape(-1, 3)
            many = (triangles[None] + (np.arange(len(x)) * len(points))[:, None, None]).reshape(-1, 3)
            pile.add("arbre", material, all_points, np.tile(uv, (len(x), 1)), many)
    return pile


def main():
    start = time.time()
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    maps = os.environ.get("CARTOGRAPHE_CARTES") or os.path.join(os.path.dirname(game.HERE), "maps")
    folder = os.path.join(maps, sys.argv[1])
    source, out = Map(folder), os.path.join(folder, "renders")
    os.makedirs(os.path.join(out, "textures"), exist_ok=True)
    Image.fromarray(source.ground()).save(os.path.join(out, "ground.png"), compress_level=1)

    data, described = {"heights": source.heights, "size": np.array([source.width, source.depth])}, []
    for i, ((kind, number), (points, uv, triangles, _)) in enumerate(gather(source).parts.items()):
        data[f"p{i}"], data[f"u{i}"] = np.concatenate(points), np.concatenate(uv)
        data[f"t{i}"] = np.concatenate(triangles).astype(np.int32)
        material = {"eau": 1} if number < 0 else dict(source.scene["matieres"][number])
        layer = material.get("tex", -1)
        if layer >= 0:
            path = os.path.join(out, "textures", f"{layer}.png")
            Image.fromarray(np.array(source.textures[layer])).save(path, compress_level=1)
            material["file"] = path
        described.append({**material, "kind": kind})
    places = []
    for place in source.state["towns"]:
        y = float(source.height(np.array([place["x"]]), np.array([place["z"]]))[0])
        places.append([place["en"], place["x"], place["z"], y])
    data["about"] = np.array(json.dumps({"materials": described, "towns": places, "snow": source.scene["neige"]}))
    np.savez(os.path.join(out, "scene.npz"), **data)
    print(f"{sum(len(data[k]) for k in data if k[0] == 't')} triangles, {time.time() - start:.1f} s")


if __name__ == "__main__":
    main()
