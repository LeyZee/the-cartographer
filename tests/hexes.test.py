"""The hexes made from an exported map, on small lands made here.  python tests/hexes.test.py"""

import json
import os
import sys
import tempfile

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "engine"))
import hexes as X
import map_folder as F

bad, W, H = 0, 60, 40
TERRAIN = {"plaine": 0, "infranchissable": 7, "riviere": 9, "riviere_infranchissable": 16}
RULES = {
    "climates": {"1": {"hexes": "moor", "ground": {}}, "2": {"hexes": "snowy", "ground": {"plains": "tundra"}}},
    "losses": {"1": "swamp"},
}
KNOWN = {
    "Land regions": ["a"],
    "Land ground types": ["plains", "grassland", "mountain", "tundra"],
    "Climates": ["mtn_pass", "moor", "snowy"],
    "Attritions": ["swamp"],
}


def ok(name, value, note=""):
    global bad
    bad += not value
    print("  ok  " if value else "FAILED", name, "" if value else note)


def middle(c, r):
    return (c + 0.5) * F.UX, (H - r - 0.5 + (0.5 if c % 2 else 0)) * F.UZ


def land(folder, towns, wall=None, gap=None, river=False, roads=(), split=None, taken=None, deep=None):
    """A plain with, if asked, a wall of rock from north to south, a river beside it and painted regions."""
    terrain = np.zeros((H * 4, W * 4), np.uint8)
    if wall:
        terrain[:, wall * 4 : (wall + 2) * 4] = 7
        if gap:
            terrain[gap * 4 : (gap + 5) * 4, wall * 4 : (wall + 2) * 4] = 0
    if deep:
        terrain[:, 20 * 4 : (20 + deep) * 4] = 16
    Image.fromarray(terrain).save(os.path.join(folder, F.TERRAIN))
    climate = np.ones((H, W), np.uint8)
    climate[:8] = 2
    Image.fromarray(climate).save(os.path.join(folder, F.CLIMATES))
    losses = np.zeros((H, W), np.uint8)
    losses[20, 30] = 1
    Image.fromarray(losses).save(os.path.join(folder, F.LOSSES))
    places = [{"name": n, "x": middle(*at)[0], "z": middle(*at)[1]} for n, at in towns.items()]
    line = [middle(20, r) for r in range(2, H - 2)]
    data = {
        "hexes": [W, H],
        "terrain": TERRAIN,
        "towns": places,
        "regions": [{"id": i + 1, "name": n, "town": n} for i, n in enumerate(towns)] if split else [],
        "region_hexes": [run for _ in range(H) for run in ([1, split], [2, W - split])] if split else [],
        "rivers": [{"x": [p[0] for p in line], "z": [p[1] for p in line], "half_width": [0.3] * len(line)}] if river else [],
        "roads": [{"name": "", "points": [middle(*p) for p in road]} for road in roads],
        "land_rules": RULES,
    }
    with open(os.path.join(folder, F.MAP), "w", encoding="utf-8") as file:
        json.dump(data, file)
    return X.Hexes(folder, taken)


def refused(folder, **given):
    try:
        land(folder, **given)
    except X.Stop as stop:
        return str(stop)
    return ""


with tempfile.TemporaryDirectory() as f:
    two = {"Ash": (10, 20), "Birch": (45, 21)}
    h = land(f, two, wall=30, gap=18, roads=[[(10, 20), (31, 20), (45, 21)]], split=33)
    ok("two towns of 19 hexes", [(h.town == n).sum() for n in (1, 2)] == [19, 19])
    ok("no army on the outer rows", not (h.open[:2].any() or h.open[-2:].any() or h.open[:, :2].any() or h.open[:, -2:].any()))
    ok("the wall is closed, its pass open", not h.open[10, 30] and h.open[20, 30])
    ok("the regions are the painted ones", (h.region[5, :33] == 1).all() and (h.region[5, 33:] == 2).all(), h.region[5])
    ok("the road goes through the pass and joins both towns", h.road[18:23, 30].any() and not h.ends(), h.ends())
    strand = [len(h.arms(c)) for c in X.cells(h.road & (h.town == 0))]
    ok("the road is a single strand", set(strand) == {2}, strand)

    at = {name: np.frombuffer(data, np.uint8, offset=4) for name, data in h.layers({**KNOWN, "Land regions": ["a", "b"]}).items()}
    turned = h.layers({**KNOWN, "Land regions": ["b", "a"]})["Regions"]
    south = lambda name: at[name].reshape(H, W)[::-1]
    ok("CAIME counts from the south", (south("Impassable") == h.open).all() and at["Impassable"].size == W * H)
    regions = at["Regions"].reshape(H, W, 2)[::-1].astype(int)
    edge = at["RegionBorders"].reshape(H, W)[::-1].astype(bool)
    ok(
        "a frontier is where two regions touch, and nowhere else",
        edge[10, 32:34].all() and edge.sum() < 4 * H and not edge[10, 5],
        edge.sum(),
    )
    ok("a region takes two bytes", ((regions[..., 0] >> 3 | regions[..., 1] << 5) == h.region).all())
    turned = np.frombuffer(turned, np.uint8, offset=4).reshape(H, W, 2)[::-1].astype(int)
    ok("CAIME counts the names in the order of the alphabet", (3 - (turned[..., 0] >> 3) == h.region).all())
    ok("snow changes the ground, not the rock", south("GroundTypes")[4, 10] == 4 and south("GroundTypes")[4, 30] == 2)
    ok("closed ground has the climate of the rock", south("Climates")[4, 30] == 2 and south("Climates")[4, 10] == 3)
    ok("the losses are where they were painted", south("Attritions")[20, 30] == 1 and south("Attritions").sum() == 1)
    try:
        h.layers({**KNOWN, "Climates": ["mtn_pass"]})
        ok("a name that the kit lost is said", False)
    except X.Stop as stop:
        ok("a name that the kit lost is said", "moor" in str(stop))

    h = land(f, two, river=True, roads=[[(10, 20), (45, 21)]])
    ok("without painted regions, each town takes what is near", (h.region > 0).all() and set(np.unique(h.region)) == {1, 2})
    water = X.cells(h.river & h.road)
    ok("the road crosses the river on one hex", len(water) == 1, water)
    for wide in (1, 2, 3):
        h = land(f, two, river=True, deep=wide, roads=[[(10, 20), (45, 21)]])
        water = X.cells(h.river & h.road)
        ok(f"a road bridges a deep river of {wide}, on one hex", len(water) == 1 and h.span and not h.open[5, 20], water)
    ok(
        "four hexes of deep water are too wide for a bridge",
        "No army can walk" in refused(f, towns=two, river=True, deep=4, roads=[[(10, 20), (45, 21)]]),
    )
    rock = np.zeros((H, W), bool)
    rock[:, 25:28] = True
    rock[30, 25] = False
    h = land(f, two, roads=[[(10, 20), (45, 21)]], taken=rock)
    ok("a rock across the only way is opened where it costs least", h.open[:, 25:28].sum() <= 4 and "rock" in h.said[0], h.said)
    ok("the road takes that way", not h.ends() and not (h.road & ~h.open).any(), h.ends())
    ok("a wall without a pass is refused, with both names", "Birch" in refused(f, towns=two, wall=30))
    ok("two towns on each other are refused", "Birch" in refused(f, towns={"Ash": (10, 20), "Birch": (13, 20)}))
    ok("a town on the edge is refused", "edge" in refused(f, towns={"Ash": (3, 20)}))
    ok("a map without a town is refused", "town" in refused(f, towns={}))
    h = land(f, {"Ash": (10, 20)}, wall=30)
    ok("land that no army reaches is closed, and said", not h.open[:, 32:].any() and "closed" in h.said[0], h.said)

    def around_town(h, number=1):
        """the stretches of barriers against the outskirts, and those that stand one hex away"""
        pieces, blob = h._barriers(), set(X.cells(h.sprawl == number))
        first = {n for q in blob for n in h.around(q)} - blob
        second = {n for q in first for n in h.around(q)} - blob - first
        return [{int(pieces[r, c]) for c, r in ring} - {0} for ring in (first, second)]

    for name, rocks in {
        "a river two hexes away": [],
        "a river, and a rock on the other side": [(12, 20), (12, 21)],
        "a river, and three rocks": [(13, 20), (15, 16), (15, 24)],
    }.items():
        taken = np.zeros((H, W), bool)
        for c, r in rocks:
            taken[r, c] = True
        h = land(f, {"Ash": (16, 20)}, river=True, taken=taken)
        near, far = around_town(h)
        ok(f"{name}: one barrier at most, against the outskirts", len(near) == 1 and far <= near, (near, far))
        ok("and the outskirts stay in one region", len(set(h.region[h.sprawl == 1])) == 1)

print("all good" if not bad else f"{bad} FAILED")
sys.exit(bad > 0)
