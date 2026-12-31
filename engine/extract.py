"""Opens an exported map with the game's own models, trees and grounds, as a new map of The Cartographer.

    python engine/extract.py my-map maps/example/export/output

It needs WARHAMMER III and its Assembly Kit, and only reads them. The result, in maps/<name>/base, holds models and
textures of the game: keep it on your computer, never share it. To share a map, share the folder written by export.py."""

import json
import os
import re
import shutil
import sys
import time

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # the Python of the setup never looks beside a script by itself
import game
import map_folder as F
from models import MODEL, WATER, Library

PROPS, HOUSES = "rigidmodels/campaign/generic_props/", "rigidmodels/campaign/settlements/bretonnia/"
FARMS = "rigidmodels/campaign/vegetation/shrubs/farm_"
MOUNTAINS = [f"{PROPS}mountains/empire/empire_mountain_0{i}.wsmodel" for i in range(1, 10)]
OBJECTS = [
    *(f"{PROPS}gen_cliffs_tall/gen_cliff_tall_{n}{MODEL}" for n in ("large_01", "large_02", "medium", "small", "end")),
    f"{PROPS}bridges/bridge_stone{MODEL}",
    *(f"{HOUSES}brt_house_{i}{MODEL}" for i in range(1, 5)),
    *(f"{FARMS}{n}.wsmodel" for n in ("wheat_01", "wheat_02", "crop_01", "vineyard_01")),
]
TOWNS = {
    "bretonnia_major_level_3": "Bretonnian city",
    "bretonnia_minor_level_2": "Bretonnian town",
    "empire_town_2": "Empire city",
    "empire_minor_2": "Empire town",
    "empire_mountain_fort": "Mountain fort",
    "dwarf_major_2": "Dwarf hold",
    "dwarf_minor_2": "Dwarf outpost",
}
PEOPLES = {"empire": "EMPIRE", "dwarf": "DWARFS", "vamp": "VAMPIRE", "wood_elves": "WOODELVES", "greenskin": "GREENSKINS"}
TREES = (
    *(f"tree_{size}_0{i}" for size in ("large", "small") for i in range(1, 5)),
    *(f"tree_large_mtn_0{i}" for i in (1, 2, 4)),
    *(f"{kind}_0{i}" for kind in ("tree_small_snow", "shrubs") for i in range(1, 5)),
)
VERTEX = np.dtype([("p", "<f4", 3), ("uv", "<f2", 2), ("n", "i1", 3), ("m", "u1")])
TEXTURE = 512
GROUND_TEXTURES = "terrain/textures/campaign/default/"


class Scene:
    """Gathers models once, their places apart, and one stack of textures."""

    def __init__(self, library):
        self.library = library
        self.layers, self.materials, self.models, self.instances = [], {}, {}, []
        self.vertices, self.indices, self.shares = [], [], []
        self.vertex_count = self.index_count = 0

    def layer(self, path):
        if path not in self.layers:
            self.layers.append(path)
        return self.layers.index(path)

    def material(self, material, kind):
        if material == WATER:
            described = {"eau": 1}
        else:
            path = self.library.texture(material.texture)
            leaves = kind == "arbre" and material.cut_out
            tint = [2 * c * material.brightness for c in material.tint] if material.tinted else [1, 1, 1]
            if material.shades:  # one colour for the painted view, which does not mix them
                tint = [round(sum(shade[k] for shade in material.shades) / 3, 4) for k in range(3)]
            described = {
                "tex": self.layer(path) if path else -1,
                "alpha": int(material.cut_out),
                "teinte": tint,
                "sat": material.saturation if material.tinted else 1,
                "feuille": int(leaves),
                "sous": int("gen_grass" in path.lower()),
                "mont": int(kind == "mont"),
                **({"plat": 1} if material.flat else {}),
                "gain": [1, 1, 1] if kind == "mont" else list(material.gain),
                **({"trois": material.shades} if material.shades else {}),
            }
        key = json.dumps(described)
        if key not in self.materials:
            if len(self.materials) == 256:
                raise SystemExit("More than 256 materials: this map uses too many different objects")
            self.materials[key] = len(self.materials)
        return self.materials[key]

    def add(self, key, parts, kind):
        """Stores a model under a name. False when there is nothing to draw in it."""
        if key in self.models:
            return True
        first, low, high = self.index_count, np.full(3, np.inf), np.full(3, -np.inf)
        for points, uv, triangles, material, *shares in parts or []:
            if not len(triangles):
                continue
            points = np.asarray(points, np.float32)
            a, b, c = (points[triangles[:, k]] for k in range(3))
            faces, normals = np.cross(b - a, c - a), np.zeros_like(points)
            for k in range(3):
                np.add.at(normals, triangles[:, k], faces)
            normals /= np.maximum(np.linalg.norm(normals, axis=1), 1e-9)[:, None]
            vertices = np.zeros(len(points), VERTEX)
            vertices["p"], vertices["uv"], vertices["n"] = points, uv, np.round(normals * 127)
            vertices["m"] = self.material(material, kind)
            self.vertices.append(vertices)
            shades = np.zeros((len(points), 4), np.uint8)
            shades[:, 0] = 255
            if shares and shares[0] is not None:  # then the height in the plant: its foot stands in the shadow of the crown
                shades[:, :3] = shares[0]
                shades[:, 3] = 255 * (points[:, 1] - points[:, 1].min()) / max(np.ptp(points[:, 1]), 1e-6)
            self.shares.append(shades)
            self.indices.append((triangles + self.vertex_count).astype(np.uint32).ravel())
            self.vertex_count += len(points)
            self.index_count += triangles.size
            low, high = np.minimum(low, points.min(0)), np.maximum(high, points.max(0))
        if self.index_count == first:
            return False
        box = {"lo": low.round(3).tolist(), "hi": high.round(3).tolist()}
        self.models[key] = {"d": first, "n": self.index_count - first, **box, "sorte": kind}
        return True

    def game_model(self, name, kind):
        name = name.replace("\\", "/").lower()
        return name if name in self.models or self.add(name, self.library.model(name), kind) else None

    def place(self, model, matrix, place, kind, **more):
        """For a mountain, the height is counted from the ground it lies on."""
        matrix = np.asarray(matrix, float).round(5).ravel().tolist()
        place = [round(float(v), 4) for v in place]
        self.instances.append({"id": f"b{len(self.instances)}", "m": model, "M": matrix, "p": place, "s": kind, **more})

    def write(self, folder):
        np.concatenate(self.vertices).tofile(os.path.join(folder, "sommets.bin"))
        np.concatenate(self.shares).tofile(os.path.join(folder, "teintes.bin"))
        np.concatenate(self.indices).tofile(os.path.join(folder, "indices.bin"))
        with open(os.path.join(folder, "textures.bin"), "wb") as file:
            for path in self.layers:
                image = Image.open(path).convert("RGBA").resize((TEXTURE, TEXTURE), Image.LANCZOS)
                file.write(np.array(image).tobytes())


def grounds(scene, packs):
    """The ground textures first: the window expects them at the bottom of the stack."""
    layers = {}
    for name, number in F.GROUNDS.items():
        path = f"{GROUND_TEXTURES}{name}_base_colour.dds"
        inside = path if path in packs.where else next((k for k in packs.where if k.endswith("/" + path.rsplit("/")[-1])), None)
        texture = inside and scene.library.texture(inside)
        if texture:
            layers[name] = (number, scene.layer(texture))
    if not layers:
        raise game.Missing("No ground texture was found in the packs of the game: check its folder in Help, then Tools and folders")
    return layers


def trees(scene, planted, peoples):
    """[x, z, turn, size], one species after the other. Turn and size may be missing: 0 and 0.45 then."""
    rows = game.table("campaign_tree_variants")
    if rows is None:
        raise game.Missing("The Assembly Kit was not found: it says which model stands for each tree. Install it from Steam")
    models, species, out, first = {}, {}, [np.zeros((0, 4), "<f4")], 0
    for row in rows:
        models.setdefault(row["tree_id"], {})[row["tree_type"]] = row["tree_rigid"]
    used = list(dict.fromkeys(t[2] for t in planted))
    for name in used + [t for t in TREES if t not in used]:
        choice = models.get(name)
        if not choice:
            print("The game has no tree called", name)
            continue
        model = scene.game_model(choice.get("BASE") or next(iter(choice.values())), "arbre")
        if model:
            places = np.array([[*t[:2], *(t[3:5] or (0, 0.45))] for t in planted if t[2] == name], "<f4").reshape(-1, 4)
            out.append(places)
            species[name] = {"m": model, "d": first, "n": len(places)}
            other = {}
            for people in peoples:
                file = choice.get(people) or choice.get("BASE")
                found = scene.game_model(file, "arbre") if file else None
                if found and found != model:
                    other[people] = found
            if other:
                species[name]["par"] = other
            first += len(places)
    return np.concatenate(out), species


def people_of(prefab):
    """whose trees grow round a town: the game dresses a forest after the culture that holds the region"""
    return next((people for start, people in PEOPLES.items() if str(prefab).startswith(start)), "BRETONNIA")


def towns(scene, source, heights):
    for prefab in TOWNS:
        scene.add("ville:" + prefab, scene.library.town(prefab), "ville") or print("The game has no town called", prefab)
    out = []
    for town in source.data["towns"]:
        prefab = town["prefab"]
        if "ville:" + str(prefab) not in scene.models:
            prefab = "bretonnia_minor_level_2" if town["rank"] == "mineure" else "bretonnia_major_level_3"
        x, z, (rows, columns) = town["x"], town["z"], heights.shape
        row, column = int((1 - z / source.size[1]) * rows), int(x / source.size[0] * columns)
        ground = heights[min(max(row, 0), rows - 1), min(max(column, 0), columns - 1)]
        scene.place("ville:" + prefab, town["matrix"] or np.eye(3), (x, ground, z), "ville", ville=town["name"])
        named = {"nom": town["name"], "en": town["english"], "pays": town["land"], "rang": town["rank"]}
        out.append({**named, "x": x, "z": z, "prefab": prefab, "arbres": people_of(prefab)})
    return out


def build(name, source, folder):
    packs = game.Packs()
    scene = Scene(Library(packs))
    layers = grounds(scene, packs)
    w, h, (width, depth) = source.columns, source.rows, source.size
    points = int(round(width * 8)), int(round(depth * 8))

    def save(array, file):
        array.tofile(os.path.join(folder, file))

    heights = source.picture(F.HEIGHTS, *points, nearest=False)
    save(heights.astype("<f4"), "relief.bin")
    save(source.picture(F.GROUND, w * 8, h * 8).astype(np.uint8), "sols.bin")
    save(source.picture(F.TERRAIN, w * 4, h * 4).astype(np.uint8), "classes.bin")
    save(source.roads(), "routes.bin")

    for i, (_, sheet, triangles) in enumerate(source.water()):
        if scene.add(f"plan:{i}", [(sheet, np.zeros((len(sheet), 2)), triangles, WATER)], "eau"):
            scene.place(f"plan:{i}", np.eye(3), (0, 0, 0), "eau", fixe=1)
    for model, matrix, place, mountain in source.objects():
        kind = "mont" if mountain else "objet"
        found = scene.game_model(model, kind)
        if found:
            scene.place(found, matrix, place, kind)
    placed = towns(scene, source, heights)
    for model in MOUNTAINS:
        scene.game_model(model, "mont")
    for model in OBJECTS:
        scene.game_model(model, "objet")
    forest, species = trees(scene, source.data["trees"], sorted({t["arbres"] for t in placed}))
    save(forest, "arbres.bin")
    scene.write(folder)

    keys = {"name": "nom", "half_width": "demi", "falls": "chutes"}
    data = source.data
    armies = [{"id": a["id"], "nom": a["name"], **{k: a[k] for k in ("faction", "kind", "x", "z")}} for a in data["armies"]]
    description = {
        "nom": name,
        "source": "folder",
        "hex": [w, h],
        "origine_hex": [0, 0],
        "origine": [0, 0],
        "u": [width, depth],
        "UX": source.unit[0],
        "UZ": source.unit[1],
        "relief": points,
        "sols": {str(number): layer for number, layer in layers.values()},
        "noms_sols": {n: number for n, (number, _) in layers.items()},
        "classes": data["terrain"],
        "matieres": [json.loads(k) for k in scene.materials],
        "modeles": scene.models,
        "couches": len(scene.layers),
        "images": {os.path.basename(path): k for k, path in enumerate(scene.layers)},
        "instances": scene.instances,
        "arbres": species,
        "eau": [{keys.get(k, k): v for k, v in river.items()} for river in data["rivers"]],
        "villes": placed,
        "lieux": [{"nom": p["name"], "x": p["x"], "z": p["z"]} for p in data["landmarks"]],
        "armees": armies,
        "neige": data["snow_above"],
        "prefabs": {k: v for k, v in TOWNS.items() if "ville:" + k in scene.models},
        "cree": time.strftime("%Y-%m-%d %H:%M:%S"),
    }
    by_hand = os.path.join(source.path, F.PAINTED)
    if os.path.exists(by_hand):  # tint, snow, land rules, lights : the window lays them again when it opens the map
        shutil.copyfile(by_hand, os.path.join(folder, F.PAINTED))
        description["painted"] = True
    with open(os.path.join(folder, "scene.json"), "w", encoding="utf-8") as file:
        json.dump(description, file, ensure_ascii=False)
    if data.get("regions"):  # the lands, and whose hex is whose, as they went out
        lands = {"regions": data["regions"], "without": [], "runs": [v for run in data["region_hexes"] for v in run]}
        with open(os.path.join(folder, "regions.json"), "w", encoding="utf-8") as file:
            json.dump(lands, file, ensure_ascii=False)
    return scene, len(forest)


def main():
    start = time.time()
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    if len(sys.argv) > 3:
        sys.exit("Too many words: put the folder between quotes, and give the new map a name without spaces")
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,60}", sys.argv[1]):
        sys.exit(f'"{sys.argv[1]}" cannot be the name of a map: use letters without accents, digits, - and _, without spaces')
    path = sys.argv[2].strip(" \"'")  # a folder copied by Windows comes with its quotes
    for deeper in (("output",), ("export", "output")):
        if not os.path.exists(os.path.join(path, "map.json")) and os.path.exists(os.path.join(path, *deeper, "map.json")):
            path = os.path.join(path, *deeper)
    name, source = sys.argv[1], F.MapFolder(path)
    maps = os.environ.get("CARTOGRAPHE_CARTES") or os.path.join(os.path.dirname(game.HERE), "maps")
    folder = os.path.join(maps, name)
    if os.path.exists(folder):
        sys.exit(f"There is already a map called {name}: choose another name")
    os.makedirs(os.path.join(folder, "part"))
    try:
        scene, planted = build(name, source, os.path.join(folder, "part"))
        os.rename(os.path.join(folder, "part"), os.path.join(folder, "base"))
    except BaseException:
        shutil.rmtree(folder, ignore_errors=True)  # only what this run has just made
        raise
    print(f"{name}: {len(scene.instances)} objects, {len(scene.models)} models, {planted} trees, {time.time() - start:.0f} s")
    if scene.library.unreadable:
        print("Not in the game, left out:", ", ".join(sorted(os.path.basename(m) for m in scene.library.unreadable)))


if __name__ == "__main__":
    game.run(main)
