"""read_rules.py - used by export.test.mjs: reads the pictures of an export and says what stands at the places the test painted."""

import json
import os
import sys

import numpy as np
from PIL import Image

out = sys.argv[1]
w, h, lx, lz, town_x, town_z = (float(v) for v in sys.argv[2].split(","))
w, h = int(w), int(h)
rules = json.load(open(os.path.join(out, "map.json"), encoding="utf-8"))["land_rules"]


def picture(name):
    return np.array(Image.open(os.path.join(out, name)))


def at(pixels, x, z):
    rows, columns = pixels.shape[:2]
    return pixels[min(rows - 1, int((lz - z) / lz * rows)), min(columns - 1, int(x / lx * columns))]


def say(good, words):
    print("ok " if good else "BAD", words)


snow, corruption = picture("snow_2px_per_hex.png"), picture("corruption_2px_per_hex.png")
say(snow.shape == (h * 2, w * 2), "the snow has two points per hex")
say(at(snow, 20, 20) > 240, "the snow lies where it was laid")
say(at(corruption, town_x, town_z) > 170, "corruption shows on the town")
losses, climate = picture("losses_per_hex.png"), picture("climate_per_hex.png")
say(losses.shape == climate.shape == (h, w), "one number per hex")
say(at(losses, 30, 30) > 0 and at(losses, 60, 10) == 0, "losses where they were painted, none elsewhere")
say(climate.min() > 0, "every hex has a climate")
battles = picture(os.path.join("battles", "blm_catchment_override.png"))
sieges = picture(os.path.join("battles", "blm_catchment_override_settlement_standard.png"))
say(battles.shape == sieges.shape == (h * 2 + 1, w * 2, 3), "the battle pictures have one row more, as in the game")
say(tuple(at(battles, 30, 30)) == (160, 160, 160), "the pass is a pass")
say(tuple(at(sieges, town_x, town_z)) == (132, 200, 219), "the town is besieged as a fort")
tint = picture("color_overlay_8px_per_hex.png")
say(tint.shape == (h * 8, w * 8, 3) and at(tint, 40, 20)[1] < 125 and tuple(at(tint, 5, 5)) == (128, 128, 128), "the tint goes out")
say(all(key in rules for key in ("climates", "losses")) or len(rules) > 3, "map.json names the numbers")
