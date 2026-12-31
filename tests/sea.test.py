"""The sea, its coasts and its harbours on the hexes, on a small shore and an island made here.  python tests/sea.test.py"""

import json
import os
import sys
import tempfile

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "engine"))
import hexes as X
import map_folder as F
import sea as S

bad, W, H, SEA = 0, 64, 56, 5
KNOWN = {
    "Land regions": ["zeta", "alpha", "mid"],
    "Sea regions": ["sea_b", "sea_a"],
    "Land ground types": ["plains", "grassland", "mountain"],
    "Sea ground types": ["sea_ocean", "sea_coast"],
    "Climates": ["mtn_pass", "moor"],
}


def ok(name, value, note=""):
    global bad
    bad += not value
    print("  ok  " if value else "FAILED", name, "" if value else note)


def middle(c, r):
    return (c + 0.5) * F.UX, (H - r - 0.5 + (0.5 if c % 2 else 0)) * F.UZ


def grow(start, times):
    out = {start}
    for _ in range(times):
        out |= {n for h in out for n in X.ring(*h)}
    return out


def place(water, centre, quay_first):
    """A harbour at this hex: its disc is dried, then two hexes in a row are given to the sea."""
    disc, inner = grow(centre, 2), grow(centre, 1)
    for c, r in disc:
        water[r, c] = False
    a = quay_first
    outer = disc - inner
    b = next(n for n in X.ring(*a) if n in outer)
    beach = next(n for n in X.ring(*b) if n in outer and n != a)
    for c, r in (a, b):
        water[r, c] = True
    return [a, b, beach]


def shore(folder, change=None, coast=None, islet=None):
    """Land in the north, sea in the south with an island. Ash is inland, Haven a harbour, Isle a harbour of the island."""
    water = np.zeros((H, W), bool)
    water[30:] = True
    water[40:52, 34:54] = False
    if islet:
        water[islet] = False
    towns = {"Ash": (12, 14), "Haven": (30, 28), "Isle": (44, 41)}
    quays = {"Haven": place(water, towns["Haven"], (30, 30)), "Isle": place(water, towns["Isle"], (44, 39))}
    terrain = np.zeros((H * 4, W * 4), np.uint8)
    for r, c in np.argwhere(water):  # a hex is 4 by 4 pixels, half a hex further north on odd columns
        top = r * 4 - (2 if c % 2 else 0)
        terrain[max(0, top) : top + 4, c * 4 : c * 4 + 4] = SEA
    Image.fromarray(terrain).save(os.path.join(folder, F.TERRAIN))
    Image.fromarray(np.ones((H, W), np.uint8)).save(os.path.join(folder, F.CLIMATES))
    Image.fromarray(np.zeros((H, W), np.uint8)).save(os.path.join(folder, F.LOSSES))
    if coast is not None:
        Image.fromarray(coast).save(os.path.join(folder, F.SHORES))
    places = [{"name": n, "x": middle(*at)[0], "z": middle(*at)[1]} for n, at in towns.items()]
    for town in places:
        if town["name"] in quays:
            town["quay"] = quays[town["name"]]
    runs = [run for r in range(H) for run in ([[1, 20], [2, W - 20]] if r < 30 else [[8, 16], [9, W - 16]])]
    data = {
        "hexes": [W, H],
        "terrain": {"plaine": 0, "mer": SEA, "infranchissable": 7},
        "towns": places,
        "regions": [
            {"id": 1, "name": "Ash", "town": "Ash"},
            {"id": 2, "name": "Haven", "town": "Haven"},
            {"id": 3, "name": "Isle", "town": "Isle"},
            {"id": 8, "name": "West Water", "sea": True},
            {"id": 9, "name": "East Water", "sea": True},
        ],
        "region_hexes": runs,
        "rivers": [],
        "roads": [{"name": "", "points": [middle(12, 14), middle(30, 28)]}],
        "land_rules": {"climates": {"1": {"hexes": "moor", "ground": {}}}, "losses": {}},
    }
    if change:
        change(data)
    with open(os.path.join(folder, F.MAP), "w", encoding="utf-8") as file:
        json.dump(data, file)
    return X.Hexes(folder)


def pieces(h):
    """The hexes of each region, land or sea."""
    whose = h.whose()
    return {k: X.cells(whose == k) for k in range(1, whose.max() + 1)}


def refused(folder, change):
    try:
        shore(folder, change)
    except X.Stop as stop:
        return str(stop)
    return ""


def town(data, name):
    return next(t for t in data["towns"] if t["name"] == name)


with tempfile.TemporaryDirectory() as f:
    h = shore(f)
    s = h.sea
    ok("the two seas that were painted keep their names", s.names == ["West Water", "East Water"], s.names)
    ok("every hex of water has its sea, no hex of land has one", (s.of[s.water] > 0).all() and not s.of[~s.water].any())
    ok("a harbour has 16 dry hexes", [int(((h.town == n) & ~s.water).sum()) for n in (2, 3)] == [17, 17])
    ok("armies walk on the land only", not (h.open & s.water).any())
    inland = shore(f, lambda d: town(d, "Ash").update(zip("xz", middle(12, 25), strict=True)))
    ok("a town two hexes from the shore: its outskirts go down to it", (inland.sprawl == 1).sum() == 20, (inland.sprawl == 1).sum())
    ok("an island with a harbour is reached by ship", h.open[44, 44])
    stray = shore(f, lambda d: d["roads"].append({"name": "", "points": [middle(12, 14), middle(9, 34)]}))
    lost = [q for q in X.cells(stray.road & (stray.sea.shore | stray.sea.water)) if q not in stray.sea.decks]
    ok(
        "a road that runs into the sea stops at the shore, and it is said",
        not lost and any("ran on into the sea" in t for t in stray.said),
        stray.said,
    )
    lone = shore(f, islet=np.s_[36:39, 8:12])
    apart = [len(h.spread([p[0]], lambda n, k=k: lone.whose()[n[1], n[0]] == k)) for k, p in pieces(lone).items()]
    ok("an island without a town belongs to no land", apart == [len(p) for p in pieces(lone).values()], apart)
    ok("neither armies nor ships go there", not lone.open[37, 10] and lone.sea.islet.sum() == 12 and lone.sea.water[37, 10])
    for n, quay in s.quays.items():
        run = h.spread([quay[2]], lambda x: s.beach[x[1], x[0]])
        ok(f"harbour {n} opens on a beach of at least six hexes", len(run) >= 6, len(run))
    decided = [t for t in h.said if "neither beach nor cliff" in t]
    ok("a coast nobody decided is said", len(decided) == 1, h.said)
    near = {n for q in s.quays[2][:2] for n in h.around(q)} | set(s.quays[2])
    ok(
        "the road reaches the harbour and stops short of its water",
        h.road[h.town == 2].any() and not any(h.road[r, c] for c, r in near),
    )
    ok("no road in the sea", not (h.road & s.water).any())

    tiles = s.tiles()
    ok("every hex beside the water is a beach or a cliff", (tiles[s.shore] > 0).all() and (tiles[s.water] == S.SEA).all())
    ok("the shore is a beach or a cliff, and nothing else", set(np.unique(tiles[h.sea.shore])) == {S.BEACH, S.CLIFF})

    names = h.layers(KNOWN)
    read = lambda name: np.frombuffer(names[name], np.uint8, offset=4)
    at = {n: read(n).reshape(H, W)[::-1] for n in ("TownSlots", "Beaches", "GroundTypes", "Impassable")}
    two = read("Regions").reshape(H, W, 2)[::-1].astype(int)
    regions = two[..., 0] >> 3 | two[..., 1] << 5
    slots = at["TownSlots"]
    ok("16 hexes of town and 3 of quay", [int((slots[h.town == n] == v).sum()) for n in (2, 3) for v in (1, 2)] == [16, 3, 16, 3])
    ok("the layer of the beaches is the seventh", names["Beaches"][:4] == b"\x07\0\0\0")
    ok(
        "beaches lie on the land",
        not (at["Beaches"].astype(bool) & s.water).any() and at["Beaches"][s.quays[2][2][1], s.quays[2][2][0]],
    )
    ok(
        "the seas are counted after the lands",
        regions[50, 4] == 3 + 2 and regions[50, 25] == 3 + 1,
        (regions[50, 4], regions[50, 25]),
    )
    ok("the lands keep their own numbers", regions[14, 12] == 3 and regions[10, 40] == 1 and regions[44, 44] == 2)
    ok("the coast and the deep have their own ground", at["GroundTypes"][30, 10] == 3 + 1 and at["GroundTypes"][40, 10] == 3 + 2)
    ok("ships sail everywhere but on the rim", at["Impassable"][40, 10] and not at["Impassable"][:, :2].any())

    painted = np.full((H, W), 2, np.uint8)
    painted[29, 5:9] = 1
    h = shore(f, coast=painted)
    ok("a painted beach is kept, a cliff stays closed to ships", h.sea.beach[29, 5:9].all() and not h.sea.beach[29, 12:20].any())
    ok("a coast that is decided says nothing", not [t for t in h.said if "neither" in t], h.said)
    os.remove(os.path.join(f, F.SHORES))

    def unnamed(d):
        d["regions"] = d["regions"][:3]

    ok("a sea nobody named is one region", shore(f, unnamed).sea.names == ["Open sea"])
    ok("a town in the water without a quay is refused", "Haven" in refused(f, lambda d: town(d, "Haven").pop("quay")))
    ok(
        "a quay that left its shore is refused",
        "Haven" in refused(f, lambda d: town(d, "Haven").update(quay=[[30, 26], [31, 27], [31, 28]])),
    )
    ok("a harbour on a river is refused for now", "river" in refused(f, lambda d: town(d, "Haven").update(river_port=[[1, 1]])))

print("all good" if not bad else f"{bad} FAILED")
sys.exit(bad > 0)
