"""Where an army would walk inside a rock: the hexes that a mountain, a cliff, a wall or a steep slope takes.

The window lets a mountain stand on open ground. In the game, an army would vanish in it: those hexes are closed before the game
sees them, and the roads go around. The game is not needed: the shapes of the models come with the map itself."""

import numpy as np

import map_folder as F
import pictures

STEPS = 10  # points per unit
HIDES = 0.22  # height over the ground, in units, from which an object hides an army
SHARE = 0.22  # part of the middle of a hex that may be covered before it is closed
STEEP = 1.0  # one unit up for one unit along
REACH = 0.33  # units: the middle of a hex, where an army stands
SOLID = ("mont", "objet", "retouche")  # not the towns: their 19 hexes are open, and their walls do not close the next ones


def surface(source, shape):
    """The highest solid thing over each point of the land."""
    rows, columns = shape
    top = np.full(shape, -99.0, np.float32)
    models = {}
    for item in source.state["objects"]:
        name, kind = item["m"], item["s"]
        if kind not in SOLID or "/vegetation/" in name:  # armies of the game walk in the woods
            continue
        if name not in models:
            models[name] = [points[triangles] for points, _, triangles, _ in source.model(name)]
        place = np.array(item["p"], float)
        if not item.get("fixe"):
            place[1] = item["p"][1] if kind == "mont" else item["y"]
        matrix = np.array(item["M"], float).reshape(3, 3)
        for corners in models[name]:
            corners = corners @ matrix + place
            flat = np.abs(np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])[:, 1]) / 2
            cuts = np.clip(np.ceil(np.sqrt(flat) * STEPS * 1.6), 1, 60).astype(int)
            for cut in np.unique(cuts):  # as many points on each face as its shadow asks for
                a, b = np.meshgrid(np.arange(cut + 1) / cut, np.arange(cut + 1) / cut)
                inside = a + b <= 1 + 1e-6
                shares = np.stack([1 - a[inside] - b[inside], a[inside], b[inside]])
                points = np.einsum("tcx,cp->tpx", corners[cuts == cut], shares).reshape(-1, 3)
                if kind == "mont":  # a mountain lies on the ground like a sheet
                    points[:, 1] += source.height(points[:, 0], points[:, 2])
                c, r = (points[:, 0] * STEPS).astype(int), ((source.depth - points[:, 2]) * STEPS).astype(int)
                here = (c >= 0) & (c < columns) & (r >= 0) & (r < rows)
                np.maximum.at(top, (r[here], c[here]), points[here, 1])
    return top


def closed(source):
    """True for each hex that rock or slope takes. source: prepare_render.Map"""
    shape = int(source.depth * STEPS), int(source.width * STEPS)
    ground = pictures.resize(source.heights, shape[1], shape[0], nearest=False)
    covered = surface(source, shape) - ground > HIDES
    down, across = np.gradient(pictures.soften(ground, 1.5) * STEPS)
    slope = np.hypot(down, across)
    w, h = source.scene["hex"]
    c, r = np.meshgrid(np.arange(w), np.arange(h))
    x, y = (c + 0.5) * F.UX * STEPS, (r + 0.5 - 0.5 * (c % 2)) * source.depth / h * STEPS
    reach = int(REACH * STEPS)
    around = [(i, j) for i in range(-reach, reach + 1) for j in range(-reach, reach + 1) if i * i + j * j <= (REACH * STEPS) ** 2]
    share, steep = np.zeros((h, w)), np.zeros((h, w))
    for i, j in around:
        at = (y + j).astype(int).clip(0, shape[0] - 1), (x + i).astype(int).clip(0, shape[1] - 1)
        share += covered[at] / len(around)
        steep += slope[at] / len(around)
    taken = (share > SHARE) | (steep > STEEP)
    for item in source.state["objects"]:  # a bridge covers its own hexes, and is there to be crossed
        if "bridge" in item["m"]:
            taken &= np.hypot(x / STEPS - item["p"][0], source.depth - y / STEPS - item["p"][2]) > 3 * F.UX
    return taken
