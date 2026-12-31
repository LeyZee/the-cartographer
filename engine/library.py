"""The campaign objects of the game that are not on a map yet. It only reads the game.

    python engine/library.py list <folder>                  writes <folder>/objects.json: [path, family]
    python engine/library.py pictures <folder> <model>...   writes one small picture per model (empty when it cannot be read)
    python engine/library.py add <map> <model>...           adds models to a map: neither its land nor its gestures move
    python engine/library.py look <map> <scene.json>        the grounds, trees and mountains of the game, for the maps to come

A model is a file of the game, ville:<name> for a whole town, or bois:<land> for the trees of a land (app/bois.js).

The server calls it. Pictures and models come from your own game: keep them on your computer, never share them."""

import hashlib
import json
import os
import re
import sys
from dataclasses import replace

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # the Python of the setup never looks beside a script by itself
import game
from models import WATER, Library

ROOT, TEXTURE = "rigidmodels/campaign/", 512
VERTEX = np.dtype([("p", "<f4", 3), ("uv", "<f2", 2), ("n", "i1", 3), ("m", "u1")])
BYTE = 250  # a vertex keeps the number of its material in one byte, counted from "m0" of its model
MOST_LAYERS = 1500  # pictures that a graphics card holds for one map
FOLDERS = {
    "Bretonnia": "bretonnia",
    "Empire": "empire marienburg",
    "Dwarfs": "dwarfs",
    "Wood Elves": "woodelves wood_elves wood_elf_props",
    "High Elves": "highelves",
    "Dark Elves": "dark_elves",
    "Vampires": "vampire_counts vampire_coast vampire_banners_and_graves",
    "Undead": "nagash nag",
    "Tomb Kings": "tombkings",
    "Greenskins": "greenskins",
    "Skaven": "skaven",
    "Norsca": "norsca",
    "Beastmen": "beastmen",
    "Chaos": "chaos chaos_props khorne nurgle slaanesh tzeentch",
    "Chaos Dwarfs": "chaos_dwarfs",
    "Kislev": "kislev",
    "Cathay": "cathay monkeyking",
    "Lizardmen": "lizardmen",
    "Ogres": "ogrekingdom",
    "Mountains": "mountains",
    "Rocks and cliffs": "gen_cliffs gen_cliffs_tall gen_cliffs_floating gen_rocks gen_rockfall rocks mudbanks",
    "Ruins and graves": "ruins cairns gen_bones skull_mounds skull_rocks burial_ground_grudsnik",
    "Camps and works": "encampments mines lumberyard scaffold shacks barrels_crates fences_spikes torches resources weapons bridges",
    "Plants": "shrubs shrubs_single gen_roots",
    "Ice": "ice gen_icicle ice_maze",
    "Marks on the ground": "decals",
}
FAMILIES = {folder: family for family, folders in FOLDERS.items() for folder in folders.split()}
LEFT_OUT = (  # flat, or made for another screen: nothing to place on a map
    *("height_patch/", "water_fall/", "rifts/"),
    *("vegetation/grass", "vegetation/trees", "vegetation/shrubs_and_grass"),
    *("generic_props/" + n for n in ("ui", "prebattle_screens", "matte_planes")),
)
MODEL_FILES = (".wsmodel", ".rigid_model_v2")
NOT_WHOLE, MOVING = re.compile(r"_lod\d|collision|_destroyed_anim"), re.compile(r"_anim(?=\.|_|$)")
PLAIN = (  # what the game draws with a shader has no picture: a plain colour, close to it
    (re.compile(r"/lava/ws_"), (0.42, 0.95, 0.22)),
    (re.compile(r"/lava/tze_"), (0.25, 0.55, 1)),
    (re.compile(r"lava"), (0.95, 0.36, 0.07)),
    (re.compile(r"/oil/"), (0.05, 0.045, 0.04)),
    (re.compile(r"ice_|frozen_moon"), (0.68, 0.84, 0.93)),
)


def family(path):
    folders = path[len(ROOT) :].split("/")
    if folders[0] == "decals":  # mud, cobbles, roots, painted by the game on the ground: one family, whoever left them
        return FAMILIES["decals"]
    for folder in (folders[1] if len(folders) > 1 else "", folders[0]):
        if folder in FAMILIES:
            return FAMILIES[folder]
    return "Other"


def objects(packs):
    """A dressed model (.wsmodel) goes before its bare shape. What moves in the game stands still here: it is offered only without a still twin."""
    found = [k for k in packs.where if k.startswith(ROOT) and k.endswith(MODEL_FILES)]
    found = [k for k in found if not k[len(ROOT) :].startswith(LEFT_OUT) and not NOT_WHOLE.search(k)]
    still = {k.rsplit(".", 1)[0] for k in found}
    found = [k for k in found if not MOVING.search(k) or MOVING.sub("", k.rsplit(".", 1)[0], count=1) not in still]
    dressed = {k[: -len(".wsmodel")] for k in found if k.endswith(".wsmodel")}
    kept = [k for k in found if k.endswith(".wsmodel") or k[: -len(".rigid_model_v2")] not in dressed]
    return sorted(([k, family(k)] for k in kept), key=lambda q: (q[1], os.path.basename(q[0])))


def woods():
    """The woods of app/bois.js: one table for the window, the AI and this."""
    return game.js_table("bois.js", "BOIS")


def species():
    """Tree of the game -> its model, for a land nobody dresses. The empty ones (spacers) are left out."""
    rows = game.table("campaign_tree_variants")
    if rows is None:
        raise game.Missing("The Assembly Kit was not found: it says which model stands for each tree. Install it from Steam")
    models = {}
    for row in rows:
        models.setdefault(row["tree_id"], {})[row["tree_type"]] = row["tree_rigid"].replace("\\", "/").lower()
    chosen = {t: m.get("BASE") or next(iter(m.values())) for t, m in models.items()}
    return {tree: model for tree, model in chosen.items() if "spacer" not in model}


def grove(library, land):
    """A few trees of a land, side by side: its picture."""
    known, chance, parts = species(), np.random.default_rng(4), []
    kinds = [known[tree] for tree, _ in woods()[land]["kinds"] if tree in known]
    places = [(0, 0), (1.5, 0.5), (-1.4, 0.7), (0.5, -1.4), (-0.9, -1.1), (1.1, 1.9), (-0.4, 1.8)]
    for i, (x, z) in enumerate(places if kinds else []):
        c, s = np.cos(turn := chance.random() * 6.28), np.sin(turn)
        around, place = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), np.array([x * 1.1, 0, z * 1.1])
        parts += [(p[0] @ around + place, *p[1:]) for p in solid(library, kinds[i * 3 % len(kinds)])]
    return parts


def scene(library, folder, name):
    """A scene of the window (app/scenes.js), its pieces side by side: its picture. The server says where they stand."""
    with open(os.path.join(folder, "scenes.json"), encoding="utf-8") as stream:
        pieces, parts = json.load(stream).get(name, []), []
    for model, x, z, turn, size, up in pieces:
        c, s = np.cos(np.radians(turn)), np.sin(np.radians(turn))
        around, place = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]) * np.reshape(size, (-1, 1)), np.array([x, up, z])
        parts += [(p[0] @ around + place, *p[1:]) for p in solid(library, model)]
    return parts


def solid(library, name):
    """The parts of a model that can be drawn, without its water."""
    if name.startswith("ville:"):
        parts = library.town(name[len("ville:") :])
    elif name.startswith("bois:"):
        parts = grove(library, name[len("bois:") :])
    else:
        parts = library.model(name) if name.startswith(ROOT) and name in library.packs.where else None
    parts = [p for p in parts or [] if len(p[2]) and p[3] != WATER]
    colour = next((c for words, c in PLAIN if words.search(name)), None) if name.startswith(ROOT) else None
    if not colour:
        return parts
    plain = dict(tint=colour, saturation=1, brightness=1, tinted=True)
    return [p if library.texture(p[3].texture) else (*p[:3], replace(p[3], **plain), *p[4:]) for p in parts]


def tint_of(material):
    if material.shades:  # one colour for the painted view, which does not mix them
        return [round(sum(shade[k] for shade in material.shades) / 3, 4) for k in range(3)]
    return [2 * c * material.brightness for c in material.tint] if material.tinted else [1, 1, 1]


def cloud(library, parts, amount=150000):
    """Points spread over the model, with their colours: enough to know an object, without a graphics card."""
    chance, points, colours = np.random.default_rng(1), [], []
    corners = [p[0][p[2]] for p in parts]
    normals = [np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]) for t in corners]
    areas = [np.linalg.norm(n, axis=1) for n in normals]
    total = sum(a.sum() for a in areas)
    if not total > 0:
        return None
    for (_, uv, triangles, material, *_), corner, normal, area in zip(parts, corners, normals, areas):
        count = int(amount * area.sum() / total)
        if not count:
            continue
        face = chance.choice(len(area), count, p=area / area.sum())
        a, b = np.sqrt(chance.random(count)), chance.random(count)
        weights = np.stack([1 - a, a * (1 - b), a * b], 1)[..., None]
        place, at = (corner[face] * weights).sum(1), np.nan_to_num((uv[triangles[face]] * weights).sum(1))
        colour, kept, path = np.full((count, 3), 137.0), np.ones(count, bool), library.texture(material.texture)
        if path:
            image = np.asarray(Image.open(path).convert("RGBA").resize((256, 256)))
            texel = image[(at[:, 1] * 256).astype(int) % 256, (at[:, 0] * 256).astype(int) % 256].astype(float)
            colour = texel[:, :3]
            if material.cut_out:
                kept = texel[:, 3] > 110
        if material.tinted or material.shades:
            grey = colour.mean(1, keepdims=True)
            colour = (grey + (colour - grey) * material.saturation) * np.array(tint_of(material))
        facing = normal[face] / np.maximum(area[face], 1e-12)[:, None]
        light = 0.62 + 0.75 * np.abs(facing @ np.array([0.45, 0.8, -0.4]))
        points.append(place[kept])
        colours.append((colour * light[:, None])[kept])
    if not sum(map(len, points)):
        return None
    return np.concatenate(points), np.concatenate(colours)


def picture(library, parts, size=128):
    """The model seen from three quarters, as in the game."""
    made = cloud(library, parts)
    if made is None:
        return None
    points, colours = made
    turn, tilt, side = np.radians(32), np.radians(28), size * 2
    x = points[:, 0] * np.cos(turn) - points[:, 2] * np.sin(turn)
    away = points[:, 0] * np.sin(turn) + points[:, 2] * np.cos(turn)
    y = points[:, 1] * np.cos(tilt) + away * np.sin(tilt)
    depth = away * np.cos(tilt) - points[:, 1] * np.sin(tilt)
    scale = 0.88 / max(np.ptp(x), np.ptp(y), 1e-6)
    column = np.clip(((x - (x.min() + x.max()) / 2) * scale + 0.5) * side, 0, side - 1).astype(int)
    row = np.clip((0.5 - (y - (y.min() + y.max()) / 2) * scale) * side, 0, side - 1).astype(int)
    paper = np.tile(np.array([231, 216, 181]) / 1.15, (side * side, 1))
    nearest, order = np.full(side * side, np.inf), np.argsort(-depth, kind="stable")
    for right, down in ((1, 1), (0, 1), (1, 0), (0, 0)):  # each point covers four pixels: no holes
        pixel = np.minimum(row + down, side - 1) * side + np.minimum(column + right, side - 1)
        front, shown = np.full(side * side, np.inf), np.zeros((side * side, 3))
        front[pixel[order]], shown[pixel[order]] = depth[order], colours[order]
        closer = front < nearest
        nearest[closer], paper[closer] = front[closer], shown[closer]
    image = np.clip(paper * 1.15, 0, 255).astype(np.uint8).reshape(side, side, 3)
    return Image.fromarray(image).resize((size, size), Image.LANCZOS)


class Base:
    """The files of a map, opened to add models at their end. scene.json comes last: stopped before, the map is as it was."""

    def __init__(self, library, folder):
        self.library, self.folder = library, folder
        with open(self.file("scene.json"), encoding="utf-8") as file:
            self.scene = json.load(file)
        self.vertices = os.path.getsize(self.file("sommets.bin")) // VERTEX.itemsize
        self.indices = os.path.getsize(self.file("indices.bin")) // 4
        self.layers = os.path.getsize(self.file("textures.bin")) // (TEXTURE * TEXTURE * 4)
        self.shaded = os.path.exists(self.file("teintes.bin"))
        self.stacked = self.scene.setdefault("images", {})  # what each picture is: the same one never comes twice
        self.added, self.refused, self.changed = {}, [], False

    def file(self, name):
        return os.path.join(self.folder, name)

    def append(self, name, array):
        with open(self.file(name), "ab") as file:
            file.write(array.tobytes())

    def layer(self, path):
        name = os.path.basename(path or "none")
        if name not in self.stacked:
            if path:
                image = np.array(Image.open(path).convert("RGBA").resize((TEXTURE, TEXTURE), Image.LANCZOS))
            else:
                image = np.full((TEXTURE, TEXTURE, 4), (137, 131, 124, 255), np.uint8)
            self.append("textures.bin", image)
            self.stacked[name] = self.layers
            self.layers += 1
        return self.stacked[name]

    def material(self, material, mountain, tree=False):
        path = self.library.texture(material.texture)
        described = {
            "tex": self.layer(path),
            "alpha": int(material.cut_out),
            "teinte": tint_of(material),
            "sat": material.saturation if material.tinted else 1,
            "feuille": int(material.cut_out and (tree or "vegetation" in path.lower())),
            "sous": int("gen_grass" in path.lower()),
            "mont": int(mountain),
            **({"plat": 1} if material.flat else {}),
            "gain": [1, 1, 1] if mountain else list(material.gain),
            **({"trois": [list(shade) for shade in material.shades]} if material.shades else {}),
        }
        if described not in self.scene["matieres"]:
            self.scene["matieres"].append(described)
        return self.scene["matieres"].index(described)

    def within(self, numbers):
        """The materials of one model, close enough for one byte: a far one is written again at the end."""
        base, known = max(0, max(numbers) - BYTE), self.scene["matieres"]
        if min(numbers) >= base:
            return base, numbers
        base, kinds = len(known), sorted(set(numbers))
        known.extend(dict(known[n]) for n in kinds)
        return base, [base + kinds.index(n) for n in numbers]

    def wood(self, land):
        """The trees of a land join the map, none of them planted yet."""
        table, known = woods(), species()
        wanted = [t for t, _ in table[land]["kinds"]] + table[land]["edge"] if land in table else []
        wanted = [t for t in dict.fromkeys(wanted) if t in known]
        trees, models = self.scene["arbres"], self.scene["modeles"]
        for tree in wanted:
            self.add(known[tree], tree=True)
            if tree not in trees and (known[tree] in models or known[tree] in self.added):
                last = sum(t["n"] for t in trees.values())
                trees[tree] = {"m": known[tree], "d": last, "n": 0}
        if any(t in trees for t, _ in (table[land]["kinds"] if wanted else [])):
            self.scene["bois"] = sorted({*self.scene.get("bois", []), land})
            self.changed = True
        else:
            self.refused.append(["bois:" + land, "cannot be read"])

    def add(self, name, tree=False):
        name = name.replace("\\", "/").lower()
        if name in self.scene["modeles"] or name in self.added:
            return
        parts, mountain = solid(self.library, name), "/mountains/" in name
        if not parts:
            self.refused.append([name, "cannot be read"])
            return
        if self.layers + len({p[3] for p in parts}) > MOST_LAYERS:
            self.refused.append([name, "this map already holds as many kinds of objects as it can"])
            return
        first, low, high = self.indices, np.full(3, np.inf), np.full(3, -np.inf)
        base, numbers = self.within([self.material(p[3], mountain, tree) for p in parts])
        for number, (points, uv, triangles, _, *shares) in zip(numbers, parts, strict=True):
            points = np.asarray(points, np.float32)
            a, b, c = (points[triangles[:, k]] for k in range(3))
            faces, normals = np.cross(b - a, c - a), np.zeros_like(points)
            for k in range(3):
                np.add.at(normals, triangles[:, k], faces)
            normals /= np.maximum(np.linalg.norm(normals, axis=1), 1e-9)[:, None]
            vertices = np.zeros(len(points), VERTEX)
            vertices["p"], vertices["uv"], vertices["n"] = points, uv, np.round(normals * 127)
            vertices["m"] = number - base
            self.append("sommets.bin", vertices)
            if self.shaded:
                shades = np.tile(np.array([255, 0, 0, 0], np.uint8), (len(points), 1))
                if shares and shares[0] is not None:  # then the height in the plant, as extract.py does
                    shades[:, :3] = shares[0]
                    shades[:, 3] = 255 * (points[:, 1] - points[:, 1].min()) / max(np.ptp(points[:, 1]), 1e-6)
                self.append("teintes.bin", shades)
            self.append("indices.bin", (triangles + self.vertices).astype("<u4"))
            self.vertices += len(points)
            self.indices += triangles.size
            low, high = np.minimum(low, points.min(0)), np.maximum(high, points.max(0))
        box = {"lo": low.round(3).tolist(), "hi": high.round(3).tolist()}
        sort = "arbre" if tree else "ville" if name.startswith("ville:") else "mont" if mountain else "objet"
        kind = {"sorte": sort, "plus": 1, **({"m0": base} if base else {})}
        self.added[name] = {"d": first, "n": self.indices - first, **box, **kind}

    def close(self):
        if self.added or self.changed:
            self.scene["modeles"].update(self.added)
            self.scene["couches"] = self.layers
            text = json.dumps(self.scene, ensure_ascii=False).encode("utf-8")
            write_bytes(self.file("scene.json"), text)


def write_bytes(path, data):
    def write(part):
        with open(part, "wb") as file:
            file.write(data)

    game.write_whole(path, write)


LOOK = 1  # one more each time what a look holds changes: the server then makes it again


def look(library, folder, drawn):
    """A map without any land: what new maps borrow, so that a hand draws on the very grounds of the game.
    drawn: the scene of the example, for what the game does not say (the names of the terrains, the snow line)."""
    import extract  # it reads this file too

    with open(drawn, encoding="utf-8") as file:
        known = json.load(file)
    scene, kept = extract.Scene(library), {k: known[k] for k in ("classes", "neige")}
    layers = extract.grounds(scene, library.packs)
    for model in extract.MOUNTAINS:
        scene.game_model(model, "mont")
    for model in extract.OBJECTS:
        scene.game_model(model, "objet")
    prefabs = {
        n: t for n, t in extract.TOWNS.items() if n in known["prefabs"] and scene.add("ville:" + n, library.town(n), "ville")
    }
    _, species = extract.trees(scene, [], sorted(set(extract.PEOPLES.values()) | {"BRETONNIA"}))
    os.makedirs(folder, exist_ok=True)
    scene.write(folder)
    described = {
        "nom": "look",
        "look": LOOK,
        "sols": {str(number): layer for number, layer in layers.values()},
        "noms_sols": {n: number for n, (number, _) in layers.items()},
        "matieres": [json.loads(k) for k in scene.materials],
        "modeles": scene.models,
        "couches": len(scene.layers),
        "images": {os.path.basename(path): k for k, path in enumerate(scene.layers)},
        "arbres": species,
        "prefabs": prefabs,
        **kept,
    }
    write_bytes(os.path.join(folder, "scene.json"), json.dumps(described, ensure_ascii=False).encode("utf-8"))
    print(f"{len(layers)} grounds, {len(species)} trees, {len(scene.models)} models")


def main():
    if len(sys.argv) < 3 or sys.argv[1] not in ("list", "pictures", "add", "look"):
        sys.exit(__doc__)
    what, where, *names = sys.argv[1:]
    library = Library(game.Packs())
    if what == "look":
        maps = os.environ.get("CARTOGRAPHE_CARTES") or os.path.join(os.path.dirname(game.HERE), "maps")
        look(library, os.path.join(maps, where, "base"), names[0])
    elif what == "list":
        os.makedirs(where, exist_ok=True)
        found = objects(library.packs)
        write_bytes(os.path.join(where, "objects.json"), json.dumps(found).encode())
        print(len(found), "objects")
    elif what == "pictures":
        for name in names:
            path = os.path.join(where, hashlib.sha1(name.encode()).hexdigest()[:20] + ".jpg")
            whole = name.startswith("scene:")
            parts = scene(library, where, name) if whole else solid(library, name)
            image = picture(library, parts, 160 if whole else 128) if parts else None
            if image:
                image.save(path, quality=86)
            else:
                write_bytes(path, b"")  # so that nobody asks for it again
    else:
        maps = os.environ.get("CARTOGRAPHE_CARTES") or os.path.join(os.path.dirname(game.HERE), "maps")
        base = Base(library, os.path.join(maps, where, "base"))
        for name in names:
            if name.startswith("bois:"):
                base.wood(name[len("bois:") :])
            else:
                base.add(name)
        base.close()
        many = any(name.startswith("bois:") for name in names)  # a wood is many models: the server reads them in scene.json
        print(json.dumps({"models": {} if many else base.added, "refused": base.refused[:3]}))


if __name__ == "__main__":
    game.run(main)
