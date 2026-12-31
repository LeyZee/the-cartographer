"""The hexes of an exported map: where armies walk, whose land it is, where the roads run. CAIME reads them as layers.

The rules come from the game's own maps, and from what stopped ours in the game:
- the two outer rows and columns are closed: an open hex on the edge makes the game leave when it computes the start;
- a town is a disc of 19 hexes, all open, and every town can be reached on foot from the first one;
- a region is in one piece, and a pocket that no army can enter is closed;
- a road is one hex wide, without a corner cut in a triangle, and a bridge is one hex of water;
- what an obstacle does near a town follows one rule: a single obstacle touches its outskirts, the others stay away.

Row 0 is the north, and the odd columns stand half a hex further north. CAIME counts from the south: only layers() turns over.
The sea, its coasts and its harbours are in sea.py."""

import heapq
import json
import math
import os
import struct
from collections import deque

import map_folder as F
import numpy as np
import sea as S
from PIL import Image

CLOSED = [
    "infranchissable",
    "riviere_infranchissable",
    "lac",
    "mer",
    "fleuve_navigable",
    "foret_infranchissable",
    "bois_infranchissable",
    "ether",
]
WIDEST = 3  # hexes of river under one bridge
GROUNDS = {
    "plaine": "plains",
    "prairie": "grassland",
    "collines": "hills",
    "bois": "light_forest",
    "foret_dense": "dense_forest",
    "marais": "marsh",
    "montagne": "mountain",
    "infranchissable": "mountain",
    "vallee_ou_passe": "hills",
    "collines_boisees": "hilly_light_forest",
    "foret_infranchissable": "dense_forest",
    "bois_infranchissable": "light_forest",
    "ether": "mountain",
}  # water of any kind is drawn as grassland: no army stands on it
CLOSED_CLIMATE = "mtn_pass"
LAYERS = {
    "Impassable": 0,
    "Roads": 2,
    "TownSlots": 3,
    "TownSprawl": 4,
    "Rivers": 6,
    "Beaches": 7,
    "RegionBorders": 8,
    "Regions": 9,
    "Attritions": 10,
    "Climates": 11,
    "GroundTypes": 12,
}  # the number that CAIME gives to each layer


class Stop(Exception):
    """The map cannot be played as it is, and the message says what to change."""


def ring(c, r):
    """The six hexes around this one, clockwise from the north."""
    up = r if c % 2 == 0 else r - 1
    return [(c, r - 1), (c + 1, up), (c + 1, up + 1), (c, r + 1), (c - 1, up + 1), (c - 1, up)]


def cells(mask):
    return [(int(c), int(r)) for r, c in zip(*np.nonzero(mask), strict=True)]


class Hexes:
    def __init__(self, folder, taken=None):
        """taken: the hexes that rock or slope takes, from rock.py"""
        self.folder = folder
        with open(os.path.join(folder, F.MAP), encoding="utf-8") as file:
            self.map = json.load(file)
        self.w, self.h = self.map["hexes"]
        self.said = []
        self.names = {number: name for name, number in self.map["terrain"].items()}
        columns, rows = np.meshgrid(np.arange(self.w), np.arange(self.h))
        picture = np.asarray(Image.open(os.path.join(folder, F.TERRAIN)))
        y = ((rows + 0.5 - 0.5 * (columns % 2)) * 4).clip(0, picture.shape[0] - 1).astype(int)
        self.terrain = picture[y, columns * 4 + 2]
        self.towns = [t for t in self.map["towns"] if any(r.get("town") == t["name"] for r in self.map["regions"])]
        self.towns = self.towns or self.map["towns"]
        if not self.towns:
            raise Stop("There is no town on this map: found one first.")
        self.sea = S.Sea(self, Stop)
        self._open(taken)
        self._spans()
        self.sea.harbours()
        self.open &= ~self.sea.water  # the two wet hexes of a quay belong to the ships
        self.sea.share()
        self.sea.coasts()
        self._reach()
        self._share()
        self._waters()
        self.sea.mouths()
        self._roads()
        self._outskirts()
        self._bridges()
        self.sea.roads()

    # ---- the grid
    def around(self, hex_):
        return [(x, y) for x, y in ring(*hex_) if 0 <= x < self.w and 0 <= y < self.h]

    def hex_at(self, x, z):
        """The hex that holds this point of the land."""
        c = min(max(int(x / F.UX), 0), self.w - 1)
        r = math.floor(self.h - z / F.UZ + (0.5 if c % 2 else 0))
        return c, min(max(r, 0), self.h - 1)

    def disc(self, town):
        """The 19 hexes of a town."""
        disc = {self.hex_at(town["x"], town["z"])}
        for _ in range(2):
            disc |= {n for here in disc for n in self.around(here)}
        return disc

    def middle(self, c, r):
        return (c + 0.5) * F.UX, (self.h - r - 0.5 + (0.5 if c % 2 else 0)) * F.UZ

    def name(self, town):
        return town.get("english") or town["name"]

    def place(self, town):
        """Its name and its hex: the window goes there when it reads them."""
        return "{} (hex {}, {})".format(self.name(town), *self.hex_at(town["x"], town["z"]))

    def of(self, *names):
        return np.isin(self.terrain, [n for n, name in self.names.items() if name in names])

    def spread(self, start, enter):
        """Every hex that can be reached from these ones, with the hex it was reached from."""
        came = dict.fromkeys(start)
        queue = deque(came)
        while queue:
            here = queue.popleft()
            for n in self.around(here):
                if n not in came and enter(n):
                    came[n] = here
                    queue.append(n)
        return came

    # ---- where armies walk
    def _open(self, taken):
        self.open = ~self.of(*CLOSED) & ~self.sea.islet
        for c, r in self.sea.decks:
            self.open[r, c] = True
        for part in (np.s_[:2], np.s_[-2:], np.s_[:, :2], np.s_[:, -2:]):
            self.open[part] = False
        self.drawn = self.open.copy()  # what the map says, before the rocks
        if taken is not None:
            self.open &= ~taken
        self.town = np.zeros((self.h, self.w), int)
        for number, town in enumerate(self.towns, 1):
            disc = self.disc(town)
            if len(disc) < 19 or any(min(c, r, self.w - 1 - c, self.h - 1 - r) < 2 for c, r in disc):
                raise Stop(f"{self.place(town)} is too close to the edge of the map: move it four hexes inside.")
            for c, r in disc:
                if self.town[r, c]:
                    other = self.name(self.towns[self.town[r, c] - 1])
                    raise Stop(f"{self.place(town)} and {other} stand on each other's ground: move one of them.")
                self.town[r, c] = number
                self.open[r, c] = self.drawn[r, c] = True

    def _spans(self):
        """A road that crosses a river too deep to wade has a bridge there: armies walk over it, two or three hexes of water or not."""
        self.span = set()
        deep = self.of("riviere", "riviere_infranchissable") & ~self.open
        for road in self.map.get("roads", []):
            wet, before = [], None
            for here in self.thread(np.asarray(road["points"], float)):
                if not (0 <= here[0] < self.w and 0 <= here[1] < self.h):
                    wet, before = [], None
                elif deep[here[1], here[0]]:
                    wet.append(here)
                else:
                    if wet and before and len(wet) <= WIDEST and self.open[here[1], here[0]]:
                        self.span |= set(wet)
                    wet, before = [], here if self.open[here[1], here[0]] else None
        for c, r in self.span:
            self.open[r, c] = self.drawn[r, c] = True

    def _through(self, number):
        """The way from a town to the first one that moves the fewest rocks, or nothing when the map itself is closed."""
        heap = [(0.0, c, r) for c, r in cells(self.town == number)]
        best, came = {(c, r): 0.0 for _, c, r in heap}, {}
        while heap:
            d, *here = heapq.heappop(heap)
            here = tuple(here)
            if self.town[here[1], here[0]] == 1:
                path = [here]
                while path[-1] in came:
                    path.append(came[path[-1]])
                return path
            if d > best[here]:
                continue
            for n in self.around(here):
                e = d + (0.001 if self.open[n[1], n[0]] else 1)
                if self.drawn[n[1], n[0]] and e < best.get(n, 1e9):
                    best[n], came[n] = e, here
                    heapq.heappush(heap, (e, *n))
        return []

    def _reach(self):
        """Every town must be reached from the first one ; a pocket without a town is closed."""
        start = self.hex_at(self.towns[0]["x"], self.towns[0]["z"])
        on_foot = self.spread([start], lambda n: self.open[n[1], n[0]])
        for number, town in enumerate(self.towns[1:], 2):
            if self.hex_at(town["x"], town["z"]) in on_foot:
                continue
            moved = [(c, r) for c, r in self._through(number) if not self.open[r, c]]
            for c, r in moved:
                self.open[r, c] = True
            if moved:
                self.said.append(
                    f"A rock stands in the way of {self.name(town)}, at hex {moved[0][0]}, {moved[0][1]}: armies will walk through it"
                )
        first = self.hex_at(self.towns[0]["x"], self.towns[0]["z"])
        reached = np.zeros_like(self.open)
        for c, r in self.spread([first], lambda n: self.open[n[1], n[0]]):
            reached[r, c] = True
        reached = self.sea.reached(reached)
        alone = [self.place(t) for i, t in enumerate(self.towns, 1) if not reached[self.town == i].any()]
        if alone:
            raise Stop(
                f"No army can walk from {self.name(self.towns[0])} to {', '.join(alone)}: "
                "open a pass, a bridge or a ford between them."
            )
        shut = int((self.open & ~reached).sum())
        if shut:
            self.said.append(f"{shut} open hexes that no army can reach are closed")
        self.open = reached

    # ---- whose land
    def _share(self):
        """The painted regions, each in one piece around its town ; nobody's land goes to the nearest town on foot."""
        wanted = np.zeros((self.h, self.w), int)
        runs = self.map.get("region_hexes") or []
        if runs:
            runs = np.asarray(runs)
            painted = np.repeat(runs[:, 0], runs[:, 1]).reshape(self.h, self.w)
            painted = np.where(self.sea.water, 0, painted)
            of_town = {r["town"]: r["id"] for r in self.map["regions"] if r.get("town")}
            for number, town in enumerate(self.towns, 1):
                if town["name"] in of_town:
                    wanted[painted == of_town[town["name"]]] = number
        self.region = np.where(self.town > 0, self.town, 0)
        queue = deque(cells(self.region))
        while queue:
            here = queue.popleft()
            mine = self.region[here[1], here[0]]
            for x, y in self.around(here):
                if not self.region[y, x] and wanted[y, x] == mine:
                    self.region[y, x] = mine
                    queue.append((x, y))
        cost = np.where(self.region > 0, 0.0, 1e9)
        heap = [(0.0, c, r, int(self.region[r, c])) for c, r in cells(self.region)]
        heapq.heapify(heap)
        while heap:
            d, c, r, mine = heapq.heappop(heap)
            if self.region[r, c] and d > 0:
                continue
            self.region[r, c] = mine
            for x, y in self.around((c, r)):
                e = d + (100 if self.sea.water[y, x] else 1 if self.open[y, x] else 10)
                if not self.region[y, x] and e < cost[y, x]:
                    cost[y, x] = e
                    heapq.heappush(heap, (e, x, y, mine))

    def whose(self):
        """The region of each hex as one number: the towns first, then the seas."""
        return np.where(self.sea.water, len(self.towns) + self.sea.of, self.region)

    # ---- rivers
    def _waters(self):
        """The hexes of the rivers that armies wade: a thread of hexes, and all the water where the river is wide."""
        self.river = np.zeros_like(self.open)
        self.wet, middle = set(), set()
        x, z = self._middles()
        for river in self.map["rivers"]:
            line = np.c_[river["x"], river["z"]]
            for c, r in self.thread(line):
                self.river[r, c] = True
                middle.add((c, r))
            for (a, b), half in zip(line, river["half_width"], strict=True):
                near = np.hypot(x - a, z - b)
                self.wet |= set(cells(near < half * 1.2 + 0.2))
                if half > 0.45:
                    self.river |= (near < half - 0.05) & self.open
        for c, r in self.span - middle:  # the game lays its bridge over one hex: the rest of the crossing is road
            self.river[r, c] = False
        self.river &= (self.town == 0) & ~self.sea.water

    def _middles(self):
        c, r = np.meshgrid(np.arange(self.w), np.arange(self.h))
        return (c + 0.5) * F.UX, (self.h - r - 0.5 + 0.5 * (c % 2)) * F.UZ

    def thread(self, line):
        """The hexes under a line, one after the other, without the corners it does not need."""
        path = []
        for a, b in zip(line, line[1:], strict=False):
            steps = int(6 * math.dist(a, b) / F.UX) + 2
            for t in np.linspace(0, 1, steps):
                here = self.hex_at(*(np.asarray(a) + (np.asarray(b) - a) * t))
                if not path or path[-1] != here:
                    path.append(here)
        kept = path[:1]
        for here in path[1:]:
            while len(kept) > 1 and here in ring(*kept[-2]):
                kept.pop()
            if here != kept[-1]:
                kept.append(here)
        return kept

    # ---- roads
    def _roads(self):
        self.road = np.zeros_like(self.open)
        inside = lambda h: 1 < h[0] < self.w - 2 and 1 < h[1] < self.h - 2 and self.open[h[1], h[0]]
        self.inside = inside
        for road in self.map.get("roads", []):
            line = np.asarray(road["points"], float)
            under = [h for h in self.thread(line) if inside(h)]
            if len(under) < 2:
                start = self.hex_at(*line[0])
                self.said.append(f"The road {road.get('name') or ''} near hex {start[0]}, {start[1]} is on closed ground")
                continue
            path = self._follow(line, under[0], under[-1])
            if path is None or len(path) > 1.6 * len(under) + 10:
                raise Stop(
                    f"The road from hex {under[0][0]}, {under[0][1]} to hex {under[-1][0]}, {under[-1][1]} runs into ground closed to armies: "
                    "open its passage, or draw it around."
                )
            for c, r in path:
                self.road[r, c] = True
        for number, town in enumerate(self.towns, 1):
            self._join(number, town)
        self._tidy()

    def _follow(self, line, start, end):
        """The hexes that follow a drawn road and turn as little as they can: the game draws each turn as a bend."""
        steps = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]
        fine = np.arange(0, steps[-1] + 0.05, 0.05)
        points = np.c_[np.interp(fine, steps, line[:, 0]), np.interp(fine, steps, line[:, 1])]
        known = {}

        def price(h):
            if h not in known:
                x, z = self.middle(*h)
                away = float(np.hypot(points[:, 0] - x, points[:, 1] - z).min()) / F.UX
                known[h] = 0.7 * away**2 + (5 if h in self.wet else 0) + self.sea.cost(h)
            return known[h]

        best, came, heap = {(start, -1): 0.0}, {}, [(0.0, start, -1)]
        while heap:
            d, here, way = heapq.heappop(heap)
            if here == end:
                path = [(here, way)]
                while path[-1] in came:
                    path.append(came[path[-1]])
                return [h for h, _ in reversed(path)]
            if d > best[here, way]:
                continue
            for n, x in enumerate(ring(*here)):
                if not self.inside(x):
                    continue
                turn = 0 if way in (-1, n) else 2.4 if (n - way) % 6 in (1, 5) else 8
                e = d + 1 + price(x) + turn
                if e < best.get((x, n), 1e9):
                    best[x, n], came[x, n] = e, (here, way)
                    heapq.heappush(heap, (e, x, n))
        return None

    def _join(self, number, town):
        """The town and its nearest road, when it is within eight hexes."""
        disc = cells(self.town == number)
        if not self.road.any():
            if number == 1:
                self.said.append("There is no road on this map: armies will walk, more slowly, across the land")
            return
        if any(self.road[r, c] for c, r in disc):
            return
        came = self.spread(disc, self.inside)
        for here in came:  # nearest first
            if self.road[here[1], here[0]]:
                path = [here]
                while came[path[-1]] is not None:
                    path.append(came[path[-1]])
                if len(path) <= 10:
                    for c, r in path:
                        self.road[r, c] = True
                    return
                break
        self.said.append(f"No road comes near {self.name(town)}")

    def arms(self, h):
        return [n for n in self.around(h) if self.road[n[1], n[0]]]

    def _tidy(self):
        """No double strand, no triangle, no end in the middle of nowhere: the game has no tile for them."""
        for _ in range(3):
            for c, r in cells(self.road):
                a = [n in self.arms((c, r)) for n in ring(c, r)]
                if sum(a) >= 2 and sum(a[k] and not a[k - 1] for k in range(6)) == 1 and not self.town[r, c]:
                    self.road[r, c] = False
        changed = True
        while changed:
            changed = False
            for c, r in cells(self.road & (self.town == 0)):
                arms = self.arms((c, r))
                if len(arms) == 2 and arms[1] in ring(*arms[0]) and not self.river[r, c]:
                    self.road[r, c] = False
                    changed = True
        for end in self.ends():
            tail = [end]
            while len(tail) < 6:
                on = [n for n in self.arms(tail[-1]) if n not in tail]
                if len(on) != 1:
                    break
                tail += on
            if len([n for n in self.arms(tail[-1]) if n not in tail]) > 1:  # a spur that overshoots a crossing
                for c, r in tail[:-1]:
                    self.road[r, c] = False

    def ends(self):
        """The road hexes that stop in the open: neither at a town nor at the edge of the map."""
        return [
            (c, r)
            for c, r in cells(self.road & (self.town == 0))
            if len(self.arms((c, r))) <= 1
            and not any(self.town[y, x] for x, y in self.around((c, r)))
            and min(c, r, self.w - 1 - c, self.h - 1 - r) > 3
        ]

    # ---- around the towns
    def _barriers(self):
        """What stops armies on land, one number for each stretch in one piece: rock, river, and all that touches the sea."""
        water = self.sea.water
        stops = (~self.open | self.river) & ~water
        for c, r in cells(~water & ~stops):
            stops[r, c] = any(water[y, x] for x, y in self.around((c, r)))
        pieces, number = np.zeros((self.h, self.w), int), 0
        for c, r in cells(stops):
            if not pieces[r, c]:
                number += 1
                for x, y in self.spread([(c, r)], lambda n: stops[n[1], n[0]]):
                    pieces[y, x] = number
        return pieces

    def _outskirts(self):
        """The game wants one stretch of barriers at most within two hexes of a town, and that one against its outskirts."""
        self.sprawl = self.town.copy()
        for _ in range(4):  # moving a rock may part a stretch in two: look again, until nothing moves
            pieces, moved = self._barriers(), False
            for number, town in enumerate(self.towns, 1):
                moved |= self._outskirts_of(number, town, pieces)
            if not moved:
                break

    def _outskirts_of(self, number, town, pieces):
        def fixed(n):
            """a river or a shore stays ; a rock can go"""
            return self.river[n[1], n[0]] or any(self.sea.water[y, x] for x, y in self.around(n))

        moved = False
        for _ in range(12):
            blob = set(cells(self.sprawl == number))
            first = {n for h in blob for n in self.around(h)} - blob
            second = {n for h in first for n in self.around(h)} - blob - first
            near = {}
            for n in sorted(first | second):
                if pieces[n[1], n[0]]:
                    near.setdefault(int(pieces[n[1], n[0]]), []).append(n)
            if not near:
                break
            order = sorted(near, key=lambda k: (not any(map(fixed, near[k])), not first & set(near[k]), k))
            kept, others = order[0], order[1:]
            for piece in others:
                rocks = [n for n in near[piece] if not fixed(n)]
                for c, r in rocks:
                    self.open[r, c], pieces[r, c], moved = True, 0, True
                if len(rocks) < len(near[piece]):
                    raise Stop(
                        f"{self.place(town)} is squeezed between two barriers, such as a river and a coast. "
                        "Move it, or leave it more room on one side."
                    )
            if first & set(near[kept]):
                break
            free = [n for n in first if not pieces[n[1], n[0]] and not self.sea.water[n[1], n[0]] and not self.town[n[1], n[0]]]
            step = [n for n in free if set(self.around(n)) & set(near[kept])]  # it stands one hex away: the outskirts go out to it
            if not step:
                break
            c, r = min(step, key=lambda n: (self.region[n[1], n[0]] != number, n))
            self.sprawl[r, c] = self.region[r, c] = number
            moved = True
        return moved

    def _bridges(self):
        """A crossing is one hex of water: an army goes around a bridge of two."""
        left = set(cells(self.river & self.road))
        while left:
            block = {left.pop()}
            queue = list(block)
            while queue:
                for n in self.around(queue.pop()):
                    if n in left:
                        left.discard(n)
                        block.add(n)
                        queue.append(n)
            if len(block) < 2:
                continue
            good = [h for h in sorted(block) if self._parts(h, block)]
            if not good:
                self.said.append(f"The bridge near hex {min(block)} is several hexes long: armies may go around it")
                continue
            for c, r in block - {good[0]}:
                self.river[r, c] = False

    def _parts(self, h, block):
        """Do the two banks stay apart when only this hex of the crossing is water?"""
        banks = self.arms(h)
        if len(banks) != 2:
            return False

        def dry(n):
            near = max(abs(n[0] - h[0]), abs(n[1] - h[1])) < 7
            return near and n != h and self.open[n[1], n[0]] and (n in block or not self.river[n[1], n[0]])

        return banks[1] not in self.spread(banks[:1], dry)

    # ---- for CAIME
    def layers(self, known):
        """The layers as CAIME reads them. known: {"Land regions": [the key of each town's region, in our order], "Climates": [...], ...}.
        CAIME keeps each list in the order of the alphabet, capitals first, and numbers it from one: so do we."""

        def number(family, name):
            if name not in known.get(family, []):
                raise Stop(f"The Assembly Kit does not know {name} ({family}): its data may have changed with an update.")
            return sorted(set(known[family])).index(name) + 1

        grounds = np.full((self.h, self.w), number("Land ground types", "grassland"))
        for value, name in self.names.items():
            if name in GROUNDS:
                grounds[self.terrain == value] = number("Land ground types", GROUNDS[name])
        grounds[self.town > 0] = number("Land ground types", "plains")
        climates = np.full((self.h, self.w), number("Climates", CLOSED_CLIMATE))
        rules = self.map["land_rules"]
        painted = np.asarray(Image.open(os.path.join(self.folder, F.CLIMATES)))
        before = grounds.copy()
        for value, climate in rules["climates"].items():
            here = (painted == int(value)) & self.open
            if not here.any():
                continue
            climates[here] = number("Climates", climate["hexes"])
            for old, new in climate["ground"].items():
                grounds[here & (before == number("Land ground types", old))] = number("Land ground types", new)
        slots = np.where(self.sea.quay, 2, self.town > 0)
        regions = np.array([0, *(number("Land regions", key) for key in known["Land regions"])])[self.region]
        water = self.sea.water
        if water.any():  # the names of the sea are counted after those of the land
            coast = S.edges(water, self.around)
            grounds[water] = len(known["Land ground types"]) + number("Sea ground types", "sea_ocean")
            grounds[coast] = len(known["Land ground types"]) + number("Sea ground types", "sea_coast")
            seas = np.array([0, *(number("Sea regions", key) for key in known["Sea regions"])])[self.sea.of]
            regions = np.where(water, len(known["Land regions"]) + seas, regions)
        ships = water & ~self.sea.islet
        for part in (np.s_[:2], np.s_[-2:], np.s_[:, :2], np.s_[:, -2:]):
            ships[part] = False
        all_ = {
            "Impassable": self.open | ships,  # CAIME calls it so, and keeps in it the hexes that are open
            "Roads": self.road,
            "TownSlots": slots,
            "TownSprawl": self.sprawl > 0,
            "Rivers": self.river,
            "Regions": regions,
            "RegionBorders": self._borders(regions),  # CAIME never finds them by itself
            "Climates": climates,
            "GroundTypes": grounds,
        }
        if water.any():
            all_["Beaches"] = self.sea.beach | (self.sea.quay & ~water)
        losses = np.asarray(Image.open(os.path.join(self.folder, F.LOSSES)))
        if losses.any():
            all_["Attritions"] = np.zeros((self.h, self.w), int)
            for value, name in rules["losses"].items():
                if (losses == int(value)).any():
                    all_["Attritions"][losses == int(value)] = number("Attritions", name)
        return {name: packed(name, layer) for name, layer in all_.items()}

    def _borders(self, regions):
        """The hexes that touch another region."""
        out = np.zeros((self.h, self.w), bool)
        for r in range(self.h):
            for c in range(self.w):
                out[r, c] = any(regions[y, x] != regions[r, c] for x, y in self.around((c, r)))
        return out


def packed(name, layer):
    """One layer in the file CAIME imports: its number, then its hexes from the south."""
    rows = np.asarray(layer).astype(int)[::-1]
    if name == "Regions":  # two bytes, the five low bits first
        rows = np.stack([(rows & 31) << 3, rows >> 5], -1)
    return struct.pack("<i", LAYERS[name]) + rows.astype(np.uint8).tobytes()
