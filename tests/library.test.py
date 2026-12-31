"""The library adds models to a map: a picture never comes twice, and a map may hold more kinds of objects than one byte counts.
python3 tests/library.test.py"""

import json
import os
import sys
import tempfile

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "engine"))
import library
from models import Material

bad = 0


def ok(name, value, note=""):
    global bad
    bad += not value
    print("  ok  " if value else "FAILED", name, "" if value else note)


class Shelf:
    """Stands for the game: each model has two parts, its own leaves and the bark that all share."""

    def __init__(self, folder):
        self.folder = folder

    def texture(self, name):
        path = os.path.join(self.folder, name + ".png")
        if not os.path.exists(path):
            Image.new("RGBA", (4, 4), (len(name) * 9 % 255, 80, 40, 255)).save(path)
        return path


def parts(shelf, name):
    points = [(0, 0, 0), (1, 0, 0), (0, 1, 0)]
    number = int(name.split("_")[-1])
    leaf = Material(texture=f"leaf_{number % 5}", tint=(number / 900, 0.5, 0.5), tinted=True)
    return [(points, np.zeros((3, 2)), np.array([[0, 1, 2]]), m) for m in (leaf, Material(texture="bark"))]


with tempfile.TemporaryDirectory() as folder, tempfile.TemporaryDirectory() as pictures:
    library.solid, library.TEXTURE = parts, 4
    for name in ("sommets", "indices", "textures", "teintes"):
        open(os.path.join(folder, name + ".bin"), "wb").close()
    with open(os.path.join(folder, "scene.json"), "w", encoding="utf-8") as file:
        json.dump({"matieres": [], "modeles": {}, "arbres": {}, "couches": 0}, file)
    for start in range(0, 400, 40):  # ten visits: each opens the map again, as the window does
        base = library.Base(Shelf(pictures), folder)
        for number in range(start, start + 40):
            base.add(f"tree_{number}")
        ok(f"visit {start // 40 + 1} is taken whole", not base.refused, str(base.refused[:1]))
        base.close()
    with open(os.path.join(folder, "scene.json"), encoding="utf-8") as file:
        scene = json.load(file)
    ok("a picture never comes twice", scene["couches"] == 6 == len(scene["images"]), str(scene["couches"]))
    vertices = np.fromfile(os.path.join(folder, "sommets.bin"), library.VERTEX)
    indices = np.fromfile(os.path.join(folder, "indices.bin"), "<u4")
    wrong = []
    for name, model in scene["modeles"].items():
        used = vertices["m"][indices[model["d"] : model["d"] + model["n"]]].astype(int) + model.get("m0", 0)
        leaf, bark = scene["matieres"][used[0]], scene["matieres"][used[3]]
        number = int(name.split("_")[-1])
        right = abs(leaf["teinte"][0] - 2 * number / 900) < 1e-6 and leaf["tex"] == scene["images"][f"leaf_{number % 5}.png"]
        if not right or bark["tex"] != scene["images"]["bark.png"]:
            wrong.append(name)
    ok("past 256 kinds, each model keeps its own colours", len(scene["matieres"]) > 400 and not wrong, str(wrong[:4]))

print("Everything is good" if not bad else f"{bad} wrong")
sys.exit(bool(bad))
