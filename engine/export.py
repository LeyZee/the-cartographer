"""Writes a map in the formats described in map_folder.py.     python engine/export.py example

The server calls it (File, Export) after writing the present state of the map in maps/<name>/export/raw.
Nothing is written in the game or in the Assembly Kit. The game is not needed ; with the kit, the trees also come as a picture."""

import json
import os
import shutil
import sys
import time

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # the Python of the setup never looks beside a script by itself
import game
import map_folder as F
import pictures

VERTEX = np.dtype([("p", "<f4", 3), ("uv", "<f2", 2), ("n", "i1", 3), ("m", "u1")])


def read_json(*path):
    with open(os.path.join(*path), encoding="utf-8") as file:
        return json.load(file)


class Export:
    def __init__(self, folder):
        self.base, self.raw = os.path.join(folder, "base"), os.path.join(folder, "export", "raw")
        self.out = os.path.join(folder, "export", "output")
        os.makedirs(self.out, exist_ok=True)
        self.scene = read_json(self.base, "scene.json")
        self.state = F.to_game(read_json(self.raw, "state.json"), self.scene["UZ"])
        self.w, self.h = self.scene["hex"]
        self.unit = F.UX, F.UZ
        self.width, self.depth = self.w * F.UX, self.h * F.UZ

    def layer(self, name, kind, width, height):
        return np.fromfile(os.path.join(self.raw, name + ".bin"), kind).reshape(height, width)

    def save(self, array, name):
        Image.fromarray(array).save(os.path.join(self.out, name))

    def hexagon(self, x, z):
        """Column and row, from the north. Odd columns stand half a hex further north."""
        column = min(max(int(x / self.unit[0]), 0), self.w - 1)
        return [column, min(max(int(self.h - z / self.unit[1] + 0.5 * (column % 2)), 0), self.h - 1)]

    def pictures(self):
        w, h = self.w, self.h
        heights = self.layer("H", np.float32, *self.scene["relief"])
        exact = np.rint(heights * F.HEIGHT_STEPS).astype(int).clip(-F.LOWEST, 65535 - F.LOWEST)
        self.save((exact + F.LOWEST).astype(np.uint16), F.EXACT)
        self.save(F.heights_per_hex(exact, w, h), F.HEIGHTS)

        numbers = np.zeros(256, np.uint8)
        for name, value in self.scene["noms_sols"].items():
            numbers[value] = F.GROUNDS.get(name, 0)
        self.save(numbers[self.layer("S", np.uint8, w * 8, h * 8)], F.GROUND)
        self.save(self.layer("T", np.uint8, w * 4, h * 4), F.TERRAIN)

        roads = np.where(self.layer("R", np.uint8, w * 4, h * 4) > 0, np.uint8(255), np.uint8(0))
        self.save(roads, F.EXACT_ROADS)
        self.save(F.roads_per_hex(roads), F.ROADS)

    def tint(self):
        """The tint of the ground, only when a brush laid one: Terry's ColorOverlay, where 128 changes nothing."""
        path = os.path.join(self.raw, "K.bin")
        if not os.path.exists(path):
            return
        k = round((os.path.getsize(path) / 4 / self.w / self.h) ** 0.5)
        colours = self.layer("K", np.uint8, self.w * k * 4, self.h * k).reshape(self.h * k, self.w * k, 4)[..., :3]
        if (colours != 128).any():
            size = self.w * 8, self.h * 8
            Image.fromarray(np.ascontiguousarray(colours)).resize(size, Image.BILINEAR).save(os.path.join(self.out, F.TINT))

    def rules(self):
        """What the land does to those who live on it: painted by hand where a hand passed, as the land says elsewhere."""
        w, h = self.w, self.h
        for name, picture in (("snow", F.SNOW), ("corruption", F.CORRUPTION)):
            self.save(self.layer(name, np.uint8, w * 2, h * 2), picture)
        for name, picture in (("climate", F.CLIMATES), ("losses", F.LOSSES)):
            self.save(self.layer(name, np.uint8, w, h), picture)
        os.makedirs(os.path.join(self.out, "battles"), exist_ok=True)
        zones = {"": "battles", "_settlement_standard": "sieges", "_settlement_unfortified": "sieges"}
        for end, name in zones.items():
            picture = self.layer(name, np.uint8, w * 2 * 3, h * 2 + 1).reshape(h * 2 + 1, w * 2, 3)
            self.save(picture, os.path.join("battles", f"blm_catchment_override{end}.png"))
        if os.path.exists(os.path.join(self.raw, "B.bin")):
            self.save(self.layer("B", np.uint8, w, h), F.SHORES)
        return read_json(self.raw, "rules.json")

    def tree_picture(self):
        """The colours Terry gives to the trees, taken from the Assembly Kit. Without the kit, map.json is enough."""
        rows, trees = game.table("campaign_tree_ids"), self.state["trees"]
        if not rows or not trees:
            return
        colours = {r["tree_id"]: [int(r["colour_" + c]) for c in "rgb"] for r in rows}
        known = [t for t in trees if t[2] in colours]
        if not known:
            return
        w, h = self.w * 2, self.h * 2
        x = (np.arange(w) + 0.5) * self.width / w
        z = self.depth - (np.arange(h) + 0.5) * self.depth / h
        nearest = pictures.closest([t[:2] for t in known], x, z, 0.43)
        picture = np.array([colours[t[2]] for t in known] + [[255, 255, 255]], np.uint8)[nearest]
        self.save(picture, "trees_2px_per_hex.png")

    def objects(self):
        entities = []
        for item in self.state["objects"]:
            if item.get("fixe") or ":" in item["m"]:  # water, and towns: they are in map.json
                continue
            mountain = item["s"] == "mont"
            place = [item["p"][0], item["p"][1] if mountain else item["y"], item["p"][2]]
            matrix = np.array(item["M"], float).reshape(3, 3)
            if "/decals/" in item["m"]:
                entities.append(F.decal(len(entities), item["m"], matrix, place))
                continue
            entities.append(F.entity(len(entities), item["m"], matrix, place, mountain))
        for river in self.state["rivers"]:
            for fall in river.get("chutes") or []:
                entities += F.waterfall(len(entities), fall)
        F.write_layer(os.path.join(self.out, F.LAYER), self.scene["nom"], entities)
        return len(entities)

    def waters(self):
        """The still waters that came with the map, as triangles."""
        vertices = np.memmap(os.path.join(self.base, "sommets.bin"), VERTEX, "r")
        indices = np.memmap(os.path.join(self.base, "indices.bin"), "<u4", "r")
        sheets = []
        for item in self.state["objects"]:
            if not item.get("fixe") or item["s"] != "eau":
                continue
            model = self.scene["modeles"][item["m"]]
            points = vertices["p"][indices[model["d"] : model["d"] + model["n"]]].astype(float)
            points = points @ np.array(item["M"], float).reshape(3, 3) + item["p"]
            sheets.append({"name": item["m"].split(":")[-1], "points": points.round(3).ravel().tolist()})
        return sheets

    def armies(self):
        out = []
        for army in self.state["armies"]:
            column, row = self.hexagon(army["x"], army["z"])
            start = {"hex": [column, row], "startx": column, "starty": self.h - 1 - row}
            out.append({"id": army["id"], "name": army["nom"], "faction": army.get("faction") or "", **start})
            out[-1].update(kind=army.get("kind") or "start", x=army["x"], z=army["z"])
        return out

    def regions(self):
        """The list of regions, and whose hex is whose: [region, how many hexes in a row], row by row from the north."""
        path = os.path.join(self.raw, "P.bin")
        regions = self.state.get("regions") or []
        if not regions or not os.path.exists(path):
            return [], []
        owners = self.layer("P", np.uint16, self.w, self.h).ravel()
        if not owners.any():
            return [], []
        starts = np.r_[0, np.flatnonzero(np.diff(owners.astype(int))) + 1]
        lengths = np.diff(np.r_[starts, owners.size])
        return [r for r in regions if not r.get("void")], np.c_[owners[starts], lengths].tolist()

    def description(self):
        s = self.state
        regions, region_hexes = self.regions()
        towns = []
        for t in s["towns"]:
            town = {"name": t["nom"], "english": t["en"], "land": t.get("pays"), "rank": t.get("rang")}
            town.update(prefab=t.get("prefab"), hex=self.hexagon(t["x"], t["z"]), x=t["x"], z=t["z"])
            if t.get("port"):  # three hexes, the first two in the water
                town["river_port" if t["port"].get("fleuve") else "quay"] = t["port"]["hex"]
            matrix = next((i["M"] for i in s["objects"] if i.get("ville") == t["nom"]), None)
            towns.append({**town, "matrix": matrix})
        rivers = []
        for r in s["rivers"]:
            rivers.append({"name": r["nom"], "x": r["x"], "z": r["z"], "y": r["y"], "half_width": r["demi"]})
            if r.get("chutes"):
                rivers[-1]["falls"] = r["chutes"]
        return {
            "format": 1,
            "name": self.scene["nom"],
            "hexes": [self.w, self.h],
            "unit": self.unit,
            "snow_above": self.scene["neige"],
            "terrain": self.scene["classes"],
            "towns": towns,
            "landmarks": [{"name": p["nom"], "x": p["x"], "z": p["z"]} for p in s["landmarks"]],
            "armies": self.armies(),
            "regions": regions,
            "region_hexes": region_hexes,
            "rivers": rivers,
            "roads": [{"name": r["nom"], "points": r["P"]} for r in s.get("roads", [])],
            "waters": self.waters(),
            "lakes": [
                {"name": v["nom"], "level": v["y"], "cells": v["bandes"], "sheet": v.get("nappe") or v["bandes"]}
                for v in s["lakes"]
            ],
            "ship_bridges": [{"water": b["cells"], "road": b["road"]} for b in s["ship_bridges"]],
            "trees": s["trees"],
            "land_rules": self.rules(),
        }


def main():
    start = time.time()
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    maps = os.environ.get("CARTOGRAPHE_CARTES") or os.path.join(os.path.dirname(game.HERE), "maps")
    export = Export(os.path.join(maps, sys.argv[1]))
    export.pictures()
    export.tint()
    shutil.copyfile(os.path.join(export.raw, F.PAINTED), os.path.join(export.out, F.PAINTED))
    export.tree_picture()
    objects, data = export.objects(), export.description()
    with open(os.path.join(export.out, F.MAP), "w", encoding="utf-8") as file:
        json.dump(data, file, ensure_ascii=False)
    counts = [f"{len(data[k])} {k}" for k in ("trees", "towns", "regions", "rivers", "armies")]
    print(f"{objects} objects, {', '.join(counts)}, {time.time() - start:.1f} s")


if __name__ == "__main__":
    main()
