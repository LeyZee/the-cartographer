"""The Terry project of a small map made here, read back. Neither the game nor the kit is needed.  python tests/terry.test.py"""

import glob
import json
import os
import re
import struct
import sys
import tempfile
import xml.dom.minidom

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "engine"))
import map_folder as F
import terry as T

bad = 0


def ok(name, value, note=""):
    global bad
    bad += not value
    print("  ok  " if value else "FAILED", name, "" if value else note)


W, H, KEY = 24, 20, "small_map"
NAMES = sorted(["a_new_ground0", *F.GROUNDS])  # an update that adds a ground at the head of the list


def template():
    """The bones of a river model: where its parts are, and nothing of the game."""
    first, second = bytearray(200), bytearray(700)
    struct.pack_into("<I", first, 152, 200)
    struct.pack_into("<I", second, 8, 700)
    return bytes(first + second)


def export(folder, level=0.5):
    """The west third is sea, drawn at `level` as in the window ; a lake and a river stand in the east."""
    save = lambda a, n: Image.fromarray(a).save(os.path.join(folder, n))  # noqa: E731
    terrain = np.zeros((H * 4, W * 4), np.uint8)
    terrain[:, : W * 4 // 3] = 12
    heights = np.full((H * 8, W * 8), 1.5, np.float32)
    heights[:, : W * 8 // 3] = 0
    heights[0] = 2  # the north edge
    save((heights * F.HEIGHT_STEPS).astype(np.uint16), F.HEIGHTS)
    save(terrain, F.TERRAIN)
    save(np.full((H * 8, W * 8), F.GROUNDS["grass_wet1"], np.uint8), F.GROUND)
    save(np.full((H * 2, W * 2, 3), F.NO_ROAD, np.uint8), F.ROADS)
    for name in (F.SNOW, F.CORRUPTION):
        save(np.zeros((H * 2, W * 2), np.uint8), name)
    sea = {"name": "Sea", "level": level, "cells": [[j, 0, W * 4 // 3 - 1] for j in range(H * 4)]}
    lake = {"name": "Mere", "level": 1.4, "cells": [[30 + j, 70, 79] for j in range(6)]}
    river = {"name": "Brook", "x": [10.0, 11, 12, 13], "z": [4.0, 4.2, 4.1, 4], "y": [1.5, 1.4, 1.3, 1.2], "half_width": [0.4] * 4}
    data = {"hexes": [W, H], "terrain": {"plaine": 0, "mer": 12}, "lakes": [sea, lake], "rivers": [river]}
    with open(os.path.join(folder, F.MAP), "w", encoding="utf-8") as file:
        json.dump(data, file)
    stand = lambda n, m, x, z: F.entity(n, m, np.eye(3), (x, 1.5, z), False)  # noqa: E731
    plants = [stand(0, "a/vegetation/oak", 0.2, 5), stand(1, "a/vegetation/oak", 9, 5), stand(2, "a/buildings/mill", 0.2, 5)]
    F.write_layer(os.path.join(folder, F.LAYER), "small", plants)


with tempfile.TemporaryDirectory() as folder:
    export(folder)
    out = T.Project(folder, os.path.join(folder, "terry"), KEY, NAMES, template(), b"light").write()
    layer = lambda n: np.asarray(Image.open(glob.glob(f"{out}/{KEY}.{n}.*.tif")[0]))  # noqa: E731
    height, bed, blend = layer("height"), layer("sea_height"), layer("blend")
    ok("half a hex more than the rows fill, at the north", height.shape == (H * 8 + 4, W * 8), height.shape)
    ok("the rows added repeat the north edge", np.allclose(height[:5, -1], 1.5), height[:7, -1])
    ok("the sea goes to 0, and the land comes down with it", np.isclose(height[60, -1], 1.0), height[60, -1])
    ok("the land goes on under the water, below the shore", height[60, 60] < 0.6 and height[60, :20].max() <= 1.0)
    ok("the sea bed is deeper out at sea", bed[60, 2] < bed[60, 58] < 0, (bed[60, 2], bed[60, 58]))
    ok("each ground is found again by its name", (blend == NAMES.index("grass_wet1")).all(), np.unique(blend))
    text = "".join(open(f, encoding="utf-8").read() for f in glob.glob(out + "/*.layer"))
    ok("a plant astride the edge stays out, a house does not", text.count("oak") == 1 and text.count("mill") == 1)
    heights = [float(y) for y in re.findall(r'position="\S+ (\S+) \S+"', text)]
    ok("what stands on the ground came down too", heights and max(heights) <= 1.0, heights)
    waters = glob.glob(os.path.join(folder, "terry", "models", "**", "*.rigid_model_v2"), recursive=True)
    ok("a sheet for the sea, the lake and the river", len(waters) == 3 == text.count("/models/"), len(waters))
    for path in waters:
        with open(path, "rb") as file:
            data = file.read()
        size, _, count, at, corners = struct.unpack_from("<5I", data, 204)
        ends = np.frombuffer(data, "<u2", corners, 200 + at)
        ok("its triangles name points that are there", len(data) == 200 + size and ends.max() < count, (len(data), size))
    for path in [*glob.glob(out + "/*.layer"), f"{out}/{KEY}.terry"]:
        xml.dom.minidom.parse(path)
    named = re.findall(r'data id="(\w+)" name="base"', open(f"{out}/{KEY}.terry", encoding="utf-8").read())
    ok("every layer that the project names is in its folder", all(glob.glob(f"{out}/*.{n}.tif") for n in named) and len(named) == 9)
    try:
        T.renumber(np.array([[F.GROUNDS["marsh0"]]], np.uint8), ["grass_wet1"])
        ok("a ground that left the game is said", False)
    except ValueError as problem:
        ok("a ground that left the game is said", "marsh0" in str(problem))

far = T.shore(np.pad(np.ones((9, 9), bool), 8), 16)
ok("the middle of a square sea is five points from the shore", far[12, 12] == 5 and far[12, 8] == 1 and far[12, 7] == -1, far[12])

# a straight shore, a beach in its left half and a cliff in its right half, on land 0.8 high that dips towards the water
tiles = np.full((41, 60, 3), T.NO_ROAD, np.uint8)
tiles[20:] = T.SEA
tiles[18:20, :30], tiles[18:20, 30:] = T.BEACH, T.CLIFF
drawn = np.full((164, 240), 0.8, np.float32)
drawn[72:80] = np.linspace(0.6, -0.2, 8)[:, None]
drawn[80:] = -0.6
land, bed, far, sort = T.coast(drawn, tiles)
ok("a beach goes under the water before it meets the sea", land[78:82, 20].max() < 0 < land[70, 20], land[66:86, 20])
ok("behind a cliff the land runs on at its height", land[72:90, 220].min() > 0.75, land[66:90, 220])
ok("no step between two points, along the shore or across", max(abs(np.diff(land, axis=k)).max() for k in (0, 1)) < 0.12)
ok("the ground is as it was drawn a little further", np.array_equal(land[:44], drawn[:44]))
ok("the bed lies under the water, deeper out at sea", bed[80:].max() < -0.15 and bed[100, 5] < bed[84, 5] and bed[-1, 5] < -0.95)
tint = T.shallows(far, sort)
ok("the shallows are lighter than the deep, and lighter off a beach", tint[84, 20, 1] > tint[84, 220, 1] > tint[-1, 220, 1])
ground = np.full((164, 240), 3, np.uint8)
ground[:80] = 9
under = T.sands(ground, tiles, far, sort)
share = (under[:, :100] == 9).mean(1)
ok("the sand of the beach goes on under the water, less and less", share[82] > 0.5 > share[96] > 0 == share[140], share[80:140:6])
ok("nothing changes on land, nor below a cliff", np.array_equal(under[:80], ground[:80]) and (under[80:, 200:] == 3).all())
black = tiles.copy()
black[-1, ::2] = 0
ok("the half hexes that no hex fills change nothing", np.array_equal(T.coast(drawn, black)[0], land))

road = np.ones((20, 40), bool)
earth = np.full((160, 320), F.GROUNDS["grass_wet1"], np.uint8)
earth[:, 160:] = F.GROUNDS["sand_tropical0"]
earth[40:48, 40:48] = F.GROUNDS["wasteland_badlands2"]
pale = T.pale_roads(road, earth)
ok("a road is pale on the sand, brown on the meadow, and one patch changes nothing", pale[:, 25:].all() and not pale[:, :15].any())
ok("only a road", not T.pale_roads(np.zeros((20, 40), bool), earth).any())

print("all good" if not bad else f"{bad} FAILED")
sys.exit(bad > 0)
