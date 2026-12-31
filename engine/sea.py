"""The sea of a map, its coasts and its harbours, on the hexes of the land.

Measured on the game's own maps: a harbour is a town of 16 dry hexes with a quay of 3 in a row on its outer ring, two in the water
and one on the beach. Ships land on a beach and nowhere else, and the game reads what is neither beach nor cliff as a cliff.
A region of the sea is a name, a colour and its hexes: nobody holds it, and it has no start of its own."""

import os
from collections import deque

import map_folder as F
import numpy as np
from PIL import Image

SEA, BEACH, CLIFF = 3, 1, 2  # what a hex of the coast looks like
LONG = 8  # hexes of beach beside a quay: every harbour of the game has six at least
SHORT = 3  # a road stops that far from the water of its quay: behind it, the game leaves a hole in the ground
ROAD_COST = 60, 30, 8  # what a road pays to lie in the sea, on the shore, just behind it


class Sea:
    """land: Hexes, while it is being made. Without a sea, every layer here is empty and changes nothing."""

    def __init__(self, land, stop):
        self.land, self.stop = land, stop
        self.decks = {(int(c), int(r)) for bridge in land.map.get("ship_bridges", []) for c, r in bridge["road"]}
        self.water = land.of("mer")
        for c, r in self.decks:  # an army walks there: it is land for the game, and ships go around
            self.water[r, c] = False
        self.any = bool(self.water.any())
        self._islets()
        self.names, self.of = [], np.zeros_like(self.water, int)
        self.quays, self.quay, self.beach = {}, np.zeros_like(self.water), np.zeros_like(self.water)
        self.shore = self._beside(self.water) & ~self.water
        self.behind = self._beside(self.water | self.shore) & ~self.water & ~self.shore

    def _islets(self):
        """An island without a town belongs to no region: for the game it is a part of the sea where no ship goes, and scenery to the eye."""
        land, self.islet = self.land, np.zeros_like(self.water)
        if not self.any:
            return
        homes = [h for h in (land.hex_at(t["x"], t["z"]) for t in land.towns) if not self.water[h[1], h[0]]]
        lived = np.zeros_like(self.water)
        for c, r in land.spread(homes, lambda n: not self.water[n[1], n[0]]):
            lived[r, c] = True
        self.islet = ~self.water & ~lived
        if self.islet.any():
            self.water = self.water | self.islet
            land.said.append(f"{int(self.islet.sum())} hexes of islands without a town are scenery: nobody lands there")

    def _beside(self, mask):
        out = np.zeros_like(mask)
        for r, c in zip(*np.nonzero(mask), strict=True):
            for x, y in self.land.around((int(c), int(r))):
                out[y, x] = True
        return out & ~mask

    # ---- harbours
    def harbours(self):
        """The quay of each harbour, and the towns that stand in the water without one."""
        land = self.land
        for number, town in enumerate(land.towns, 1):
            disc, name, quay = land.disc(town), land.place(town), town.get("quay")
            wet = {(c, r) for c, r in disc if self.water[r, c]}
            if town.get("river_port"):
                raise self.stop(
                    f"{name} has its harbour on a river, which we cannot take to the game yet: set its quay on the sea."
                )
            if not quay:
                if wet:
                    raise self.stop(f"{name} stands with its feet in the sea and is no harbour: move it, or give it a quay.")
                continue
            quay = [(int(c), int(r)) for c, r in quay]
            row = sum(b in land.around(a) for a in quay for b in quay) == 4
            if (
                len(set(quay)) != 3
                or not set(quay) <= disc
                or wet != {h for h in quay if self.water[h[1], h[0]]}
                or len(wet) != 2
                or not row
            ):
                raise self.stop(f"The quay of {name} no longer fits its shore: set it again, or take it back from the sea.")
            self.quays[number] = quay
            for c, r in quay:
                self.quay[r, c] = True

    def share(self):
        """Every hex of the sea in a region of the sea, each in one piece. A sea nobody named is one region."""
        land, water = self.land, self.water
        runs = np.asarray(land.map.get("region_hexes") or [[0, land.w * land.h]])
        painted = np.repeat(runs[:, 0], runs[:, 1]).reshape(land.h, land.w)
        for region in land.map["regions"]:
            here = water & (painted == region["id"])
            if region.get("sea") and here.any():
                left, best = {(int(c), int(r)) for r, c in zip(*np.nonzero(here), strict=True)}, set()
                while left:
                    piece = set(land.spread([next(iter(left))], lambda n, left=left: n in left))
                    left -= piece
                    best = max(best, piece, key=len)
                self.names.append(region.get("name") or f"Sea {len(self.names) + 1}")
                for c, r in best:
                    self.of[r, c] = len(self.names)
        self._flow()
        while (water & (self.of == 0)).any():
            r, c = np.argwhere(water & (self.of == 0))[0]
            self.names.append("Open sea" if not self.names else f"Open sea {len(self.names) + 1}")
            self.of[r, c] = len(self.names)
            self._flow()

    def _flow(self):
        queue = deque((int(c), int(r)) for r, c in zip(*np.nonzero(self.of), strict=True))
        while queue:
            here = queue.popleft()
            for x, y in self.land.around(here):
                if self.water[y, x] and not self.of[y, x]:
                    self.of[y, x] = self.of[here[1], here[0]]
                    queue.append((x, y))

    # ---- coasts
    def coasts(self):
        """Where one lands: the beaches that were painted, and those a quay opens on."""
        land = self.land
        path = os.path.join(land.folder, F.SHORES)
        drawn = np.asarray(Image.open(path)) if os.path.exists(path) else np.zeros_like(self.of)
        good = self.shore & land.open & ~self.quay
        good[:4] = good[-4:] = good[:, :4] = good[:, -4:] = False
        self.beach = self.shore & land.open & (drawn == BEACH) & ~self.quay
        for number, quay in self.quays.items():
            wet = [h for h in quay if self.water[h[1], h[0]]]
            run = [h for h in quay if h not in wet]
            run += [
                h for h in sorted(land.disc(land.towns[number - 1])) if good[h[1], h[0]] and any(w in land.around(h) for w in wet)
            ]
            for here in run:  # it grows while it is read: the shore on both sides
                run += [n for n in land.around(here) if len(run) < LONG and n not in run and good[n[1], n[0]]]
            for c, r in run:
                self.beach[r, c] = True
        bare = int((self.shore & land.open & ~self.quay & (drawn == 0) & ~self.beach).sum())
        if bare:
            land.said.append(f"{bare} hexes of the coast are neither beach nor cliff: the game takes them for cliffs")

    def mouths(self):
        """Where a river meets the sea, the shore is a beach: the game would raise a cliff across the water."""
        land, free = self.land, self.shore & self.land.open & ~self.quay
        for r, c in np.argwhere(free & land.river):
            for x, y in [(int(c), int(r)), *land.around((int(c), int(r)))]:
                if free[y, x]:
                    self.beach[y, x] = True

    def reached(self, on_foot):
        """The lands that ships can join to the first one, as open hexes. on_foot: what is reached from the first town."""
        land, door = self.land, self.beach | self.quay
        if not (door & on_foot).any():
            return on_foot
        reached, left = on_foot.copy(), land.open & ~on_foot & ~self.water
        for r, c in zip(*np.nonzero(door & left), strict=True):
            if left[r, c]:
                for x, y in land.spread([(int(c), int(r))], lambda n, left=left: left[n[1], n[0]]):
                    reached[y, x], left[y, x] = True, False
        return reached

    def tiles(self):
        """What the game draws on each hex of the coast: the land beside the water is a cliff wherever it is not a beach.
        The game has a tile for the end of a cliff, and hardly uses it: seen in the game, a hole opens between it and a beach."""
        beach = self.beach | (self.quay & ~self.water)
        return np.where(self.water, SEA, np.where(beach, BEACH, np.where(self.shore, CLIFF, 0)))

    def cost(self, h):
        """What the sea adds to the price of a hex of road."""
        c, r = h
        deep, shore, behind = ROAD_COST
        return deep if self.water[r, c] else shore if self.shore[r, c] else behind if self.behind[r, c] else 0

    def roads(self):
        """The road of a harbour stops short of its quay, and the town keeps one hex of it. What lies on the shore is said."""
        land = self.land
        for number, quay in self.quays.items():
            disc = land.disc(land.towns[number - 1])
            near = {h for h in quay if self.water[h[1], h[0]]}
            for _ in range(SHORT - 1):
                near |= {n for h in near for n in land.around(h)}
            while sum(bool(land.road[r, c]) for c, r in disc) > 1:
                loose = [h for h in sorted(disc & near) if land.road[h[1], h[0]] and len(land.arms(h)) <= 1]
                if not loose:
                    break
                land.road[loose[0][1], loose[0][0]] = False
        # a road that runs out on the shore or into the sea leads nowhere, and CAIME refuses it: it ends on the last dry hex
        wet, gone = land.road & (self.shore | self.water), 0
        loose = [h for h in (tuple(map(int, h)) for h in np.argwhere(wet.T)) if h not in self.decks]
        while loose:
            ends = [h for h in loose if len(land.arms(h)) <= 1]
            if not ends:
                break
            for c, r in ends:
                land.road[r, c] = False
            gone += len(ends)
            loose = [h for h in loose if h not in set(ends)]
        if gone:
            land.said.append(f"a road ran on into the sea: it stops at the shore now, {gone} hex{'es' if gone > 1 else ''} sooner")
        wrong = [h for h in (tuple(map(int, h)) for h in np.argwhere((land.road & self.shore).T)) if h not in self.decks]
        if wrong:
            where = f"near hex {wrong[0][0]}, {wrong[0][1]}"
            land.said.append(f"{len(wrong)} hexes of road lie on the shore, {where}: the game may leave a hole in the ground there")


def edges(water, around):
    """The hexes of the sea that touch the land, which the game calls the coast."""
    out = np.zeros_like(water)
    for r, c in zip(*np.nonzero(water), strict=True):
        out[r, c] = any(not water[y, x] for x, y in around((int(c), int(r))))
    return out
