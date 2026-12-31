"""The Terry project of a map, made from its export.     python engine/terry.py example

Terry is the editor of the game's own Assembly Kit. Nobody has to open it: a map compiler reads its project as it is.
Nothing is written in the game or in the kit: the project goes in maps/<name>/export/terry/<key of the map>.

The game sets its sea at a height of 0, and keeps one row of points more than the hexes fill, on the north side. The two
hidden heights of the sea, the land under the water and the sea bed, follow what was measured on the game's own great map."""

import hashlib
import json
import math
import os
import re
import shutil
import struct
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # the Python of the setup never looks beside a script by itself
import game
import map_folder as F
import pictures

WATER = "materials/environment/campaign_sea/{campaign}_campaign_water_plane.xml.material"
RIVER_MODEL = "terrain/campaigns/wh3_main_combi_map_1/models/river_1720864eb6a52d3.wsmodel.rigid_model_v2"
GREY = (128, 128, 128, 255)
PIECE = 12000  # cells of still water in one model, which counts its points on 16 bits
# The shore of the game's own great map, measured along its beaches, then along its cliffs. First the points of the tile map from
# the line, two a hex: below 0 on land, above 0 at sea ; then the heights there. A beach comes down under the water before it
# meets the sea. Behind a cliff the land runs on at its own height under the sea: the drop is in the model of the cliff alone.
STEPS = (-12, -8, -6, -4, -3, -2, -1, 1, 2, 3, 4, 6, 8, 12)
BEACH_LAND = (0.63, 0.42, 0.32, 0.2, 0.16, 0.1, -0.07, -0.2, -0.02, 0.11, 0.16, 0.29, 0.5, 0.71)
BEACH_BED = (-0.91, -0.89, -0.71, -0.39, -0.27, -0.2, -0.17, -0.2, -0.28, -0.4, -0.52, -0.75, -0.89, -0.92)
CLIFF_BED = (-0.91, -0.91, -0.85, -0.63, -0.52, -0.44, -0.41, -0.44, -0.54, -0.64, -0.72, -0.87, -0.91, -0.92)
# the tint of the sea bed: turquoise shallows, then the dark of the deep
DEPTHS = (-1, 1, 2, 3, 4, 6, 8, 12, 16, 20, 30, 40)
BEACH_TINT = (
    (134, 129, 110, 99, 82, 60, 49, 41, 41, 36, 25, 25),
    (239, 216, 201, 182, 170, 138, 131, 116, 101, 81, 45, 36),
    (206, 195, 175, 156, 140, 132, 123, 115, 101, 88, 58, 45),
)
CLIFF_TINT = (
    (49, 49, 49, 49, 49, 49, 41, 38, 33, 33, 25, 25),
    (202, 169, 140, 136, 134, 127, 121, 109, 93, 77, 45, 32),
    (175, 143, 132, 123, 123, 123, 115, 107, 99, 82, 58, 41),
)
SAND = (1, 2, 3, 4, 6, 8, 12), (0.75, 0.6, 0.5, 0.4, 0.25, 0.15, 0)  # how much of a beach goes on under the water
CLIFF_LOW = 0.3  # the lowest land behind a cliff
BEACH_REACH, SEA_REACH = 8, 12  # points of the tile map: the ground as it was drawn is back there, the open sea begins there
NO_SEA = -3.0
ROAD, NO_ROAD = (93, 66, 24), (223, 180, 145)  # in the picture of the tiles
PALE_ROAD = (
    125,
    100,
    65,
)  # the road of sand and red waste: on its own great map, Creative Assembly lays it there (measured on 31.12.2026). We lay it on the orange earth too: the edge of the brown one is green, and it showed there
PALE = {"wasteland_badlands": 1, "sand_tropical": 1, "sand_tropical_blend": 1, "scree_sandy": 0.6, "sand_rocky": 0.8, "mud_dry": 1}


def pale_roads(road, ground, around=4):
    """Where a road wears the pale tiles. road: one yes or no per hex. ground: the numbers of the grounds, 8 points per hex. The ground is read some hexes round, so that a road does not change at each patch."""
    h, w = road.shape
    weight = np.zeros(256, np.float32)
    for name, number in F.GROUNDS.items():
        weight[number] = 1 if name == "grass_dry3" else PALE.get(name.rstrip("0123456789"), 0)
    share = weight[ground].reshape(h, 8, w, 8).mean((1, 3))
    size = 2 * around + 1
    wide = np.pad(share, around, "edge").cumsum(0).cumsum(1)
    wide = np.pad(wide, ((1, 0), (1, 0)))
    mean = (wide[size:, size:] - wide[:-size, size:] - wide[size:, :-size] + wide[:-size, :-size]) / size**2
    return road & (mean > 0.5)


SEA, BEACH, CLIFF = (83, 141, 213), (255, 255, 0), (253, 3, 1)


# ---- the grounds
def grounds(packs):
    """The names of the ground textures, in the order the game numbers them today: an update may add some in the middle."""
    names = set()
    for path in sorted(p for p in packs.where if p.startswith("warscape_asset_variation_db/") and p.endswith(".assetdb")):
        names |= set(_grounds_of(packs.read(path)))
    return sorted(names)


def _grounds_of(data):
    """The keys of one asset variation database, under the name of the campaign's grounds."""
    if data[:10] != b"FASTBIN0\x03\0":
        raise ValueError("the list of the ground textures has a new format: The Cartographer needs an update")
    at = 14

    def number(size):
        nonlocal at
        at += size
        return int.from_bytes(data[at - size : at], "little")

    def text():
        nonlocal at
        size = number(2)
        at += size
        return data[at - size : at].decode("utf-8")

    for _ in range(number(4)):
        number(2), text()
        for _ in range(number(4)):
            text()
    for _ in range(number(4)):
        number(2)
        family, key = text(), text()
        number(2)
        for _ in range(number(4)):
            number(2), text(), number(2), number(16), text(), number(3), number(4)
        if family == "campaign_base_colour":
            yield key


def renumber(image, names):
    """The grounds of an export carry the numbers of an older list: each one is found again by its name."""
    table = np.zeros(256, np.uint8)
    for name, number in F.GROUNDS.items():
        if name in names:
            table[number] = names.index(name)
        elif (image == number).any():
            raise ValueError(f"the game has no ground called {name} any more")
    return table[image]


# ---- the sea
def shore(sea, reach=16):
    """How far each point is from the other side of the shore, in points, up to `reach`: above 0 in the sea, below on land."""

    def away(inside):
        far = np.float32(reach + 1)
        along = np.full((2,) + inside.shape, far)
        for way, lines in ((0, range(inside.shape[0])), (1, range(inside.shape[0] - 1, -1, -1))):
            step = np.full(inside.shape[1], far)
            for i in lines:
                step = np.where(inside[i], np.minimum(step + 1, far), 0)
                along[way, i] = step
        square = along.min(0) ** 2
        best = square.copy()
        for k in range(1, reach + 1):
            np.minimum(best[:, k:], square[:, :-k] + k * k, out=best[:, k:])
            np.minimum(best[:, :-k], square[:, k:] + k * k, out=best[:, :-k])
        return np.sqrt(best).clip(0, reach)

    return away(sea) - away(~sea)


# ---- still water
def _around(a):
    """The sum of each point and its eight neighbours."""
    a = np.pad(a, 1)
    a = a[:-2] + a[1:-1] + a[2:]
    return a[:, :-2] + a[:, 1:-1] + a[:, 2:]


def spread(values, known, turns):
    """The values carried outside the points where they are known, one point a turn, each the mean of its neighbours."""
    known, out = known.copy(), np.where(known, values, 0).astype(np.float32)
    for _ in range(turns):
        count = _around(known.astype(np.float32))
        new = ~known & (count > 0)
        if not new.any():
            break
        out[new] = _around(out)[new] / count[new]
        known |= new
    return out, known


def coast(heights, tiles):
    """The land and the sea bed beside the shore that the tile map draws, as the game shapes its own.
    heights: 8 points a hex, tiles: 2 points a hex, both with the row that the hexes do not fill."""
    tiles = tiles[..., :3].copy()
    for row, beside in ((0, 1), (-1, -2)):  # the half hexes that no hex fills are black
        empty = (tiles[row] == 0).all(-1)
        tiles[row, empty] = tiles[beside, empty]
    is_ = lambda colour: (tiles == colour).all(-1)  # noqa: E731
    sea, beach, cliff = is_(SEA), is_(BEACH), is_(CLIFF)
    rows, columns = sea.shape
    if not (beach.any() or cliff.any()):  # a sea without a shore
        beach = _around(sea.astype(np.float32)).astype(bool) & ~sea
    fine = lambda a: pictures.resize(a.astype(np.float32), columns * 4, rows * 4, nearest=False)  # noqa: E731
    far = shore(sea, 40)
    ground = heights.reshape(rows, 4, columns, 4).mean((1, 3))
    # the land a little behind the shore, carried on under the water. On a narrow strip its middle has to do
    padded = np.pad(far, 1, mode="edge")
    lowest = np.min([padded[1 + j : 1 + j + rows, 1 + i : 1 + i + columns] for j in (-1, 0, 1) for i in (-1, 0, 1)], 0)
    behind, known = spread(ground, ~sea & ((far <= -3) | (far <= lowest)), SEA_REACH + 3)
    behind = fine(np.where(known, behind, 1.0))
    sort, _ = spread(beach, beach | cliff, SEA_REACH + BEACH_REACH)
    for _ in range(2):  # a beach becomes a cliff over a few points, not between two
        sort = _around(sort) / _around(np.ones_like(sort))
    sort, far = fine(sort), fine(far)
    ease = lambda a: a * a * (3 - 2 * a)  # noqa: E731
    drawn = ease(((-far - 1) / (BEACH_REACH - 1)).clip(0, 1))  # how much of the ground stays as it was drawn
    flat = np.interp(far, STEPS, BEACH_LAND)
    flat = np.where(far < 0, flat + (heights - flat) * drawn, flat)
    high = heights + (np.maximum(behind, CLIFF_LOW) - heights) * (far + 3.5).clip(0, 1)
    high = np.maximum(high, np.interp(far, (-8, -4), (0, CLIFF_LOW), left=-99))
    high = np.where(far > 0, high + (0.92 - high) * (far / SEA_REACH).clip(0, 1), high)
    land = high + (flat - high) * sort
    land += (1 - land) * ((far - SEA_REACH) / SEA_REACH).clip(0, 1)
    land = np.where(far < -BEACH_REACH, heights, land)
    bed = np.interp(far, STEPS, CLIFF_BED)
    bed += (np.interp(far, STEPS, BEACH_BED) - bed) * sort
    bed -= 0.08 * ((far - SEA_REACH) / SEA_REACH).clip(0, 1)
    return land.astype(np.float32), bed.astype(np.float32), far, sort


def shallows(far, sort):
    """The colour of the sea bed. far, sort: from coast()."""
    out = np.empty((*far.shape, 4), np.uint8)
    out[..., 3] = 255
    for k, (beach, cliff) in enumerate(zip(BEACH_TINT, CLIFF_TINT, strict=True)):
        steep = np.interp(far, DEPTHS, cliff)
        out[..., k] = np.rint(steep + (np.interp(far, DEPTHS, beach) - steep) * sort)
    return out


def sands(ground, tiles, far, sort):
    """The ground of a beach goes on under the water, in patches, and is lost a few hexes out. All with 8 points a hex."""
    rows, columns = tiles.shape[:2]
    known = (tiles[..., :3] == BEACH).all(-1)
    if not known.any():
        return ground
    source = np.where(known, np.arange(rows * columns).reshape(rows, columns), -1)
    for _ in range(int(SAND[0][-1])):
        wide = np.pad(source, 1, constant_values=-1)
        for i, j in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            beside = wide[1 + j : 1 + j + rows, 1 + i : 1 + i + columns]
            source = np.where(source < 0, beside, source)
    j, i = np.indices(ground.shape)
    here = source[j // 4, i // 4]
    chance = np.random.default_rng(7)  # the same patches at every export
    noise = pictures.resize(chance.random((rows, columns), np.float32), columns * 4, rows * 4, nearest=False)
    noise = 0.75 * noise + 0.25 * chance.random(ground.shape, np.float32)
    level = np.sort(noise.ravel()[:: max(1, noise.size // 5000)])
    wanted = np.interp(far, *SAND) * sort
    under = (far > 0) & (here >= 0) & (np.interp(noise, level, np.linspace(0, 1, level.size)) < wanted)
    out = ground.copy()
    out[under] = ground[here[under] // columns * 4 + j[under] % 4, here[under] % columns * 4 + i[under] % 4]
    return out


def packed(values):
    return np.clip(np.rint((np.asarray(values) + 1.0) * 127.5), 0, 255).astype(np.uint8)


def water_model(template, points, uv, triangles, along=((1, 0), (0, 1))):
    """A sheet of water in the format of the game's rivers. The points are kept around their middle, which is written apart:
    the game adds it back. `along`: which way the ripples run, (x, z) for the two directions of the picture."""
    offset = struct.unpack_from("<I", template, 152)[0]
    head = struct.unpack_from("<I", template, offset + 8)[0]
    first, second = bytearray(template[:offset]), bytearray(template[offset : offset + head])
    low, high = points.min(0), points.max(0)
    count, size = len(points), triangles.size
    whole = head + count * 48 + size * 2
    struct.pack_into("<IIIII", second, 4, whole, head, count, head + count * 48, size)
    struct.pack_into("<6f", second, 24, *low, *high)
    struct.pack_into("<I", second, 68, whole)
    struct.pack_into("<3f", second, 628, 0, 0, 0)
    struct.pack_into("<II", first, 144, count * 48, size * 2)
    out = np.zeros((count, 48), np.uint8)
    numbers = np.zeros((count, 8), "<f4")
    numbers[:, :3], numbers[:, 3], numbers[:, 4:6] = points, 1, uv
    out[:, :32] = numbers.view(np.uint8).reshape(count, 32)
    out[:, 32:36] = 0x7F, 0xFF, 0x7F, 0x00
    for column, way in zip((36, 40), along):
        x, z = (np.broadcast_to(packed(v), count) for v in way)
        out[:, column], out[:, column + 1], out[:, column + 2] = x, 0x7F, z
    return bytes(first) + bytes(second) + out.tobytes() + triangles.astype("<u2").tobytes()


def upward(points, triangles):
    """Every triangle seen from above."""
    a, b, c = (points[triangles[:, i]] for i in range(3))
    up = (b[:, 2] - a[:, 2]) * (c[:, 0] - a[:, 0]) - (b[:, 0] - a[:, 0]) * (c[:, 2] - a[:, 2])
    return np.where((up < 0)[:, None], triangles[:, [0, 2, 1]], triangles)


def lake_pieces(lake, columns, rows, per_hex):
    """A lake drawn cell by cell, as sheets: (points, triangles). One cell more all round, which goes under the bank."""
    grid = np.zeros((rows * per_hex + 2, columns * per_hex + 2), bool)
    for row, first, last in lake.get("sheet") or lake["cells"]:
        grid[row : row + 3, first : last + 3] = True
    j, i = np.nonzero(grid[1:-1, 1:-1])
    corners = np.stack([np.c_[i, j], np.c_[i + 1, j], np.c_[i, j + 1], np.c_[i + 1, j + 1]], 1)
    for start in range(0, len(corners), PIECE):
        part = corners[start : start + PIECE]
        places, back = np.unique(part.reshape(-1, 2), axis=0, return_inverse=True)
        back = back.reshape(-1, 4)
        x, z = places[:, 0] * F.UX / per_hex, (rows - places[:, 1] / per_hex) * F.UZ
        points = np.c_[x, np.full(len(places), float(lake["level"])), z]
        yield points, upward(points, np.concatenate([back[:, [0, 1, 2]], back[:, [1, 3, 2]]]))


def river_sheet(river):
    """A river as a ribbon, two points wide, a little under each bank."""
    x, z, y, half = (np.array(river[k], float) for k in ("x", "z", "y", "half_width"))
    x, z = untangled(x, z, half)
    along = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(z)))]
    tx, tz = np.gradient(x), np.gradient(z)
    length = np.maximum(np.hypot(tx, tz), 1e-9)
    tx, tz = tx / length, tz / length
    half = np.broadcast_to(half, len(x)) + 0.25
    points = np.zeros((2 * len(x), 3))
    points[0::2] = np.c_[x - half * tz, y, z + half * tx]
    points[1::2] = np.c_[x + half * tz, y, z - half * tx]
    a = np.arange(len(x) - 1) * 2
    triangles = np.concatenate([np.c_[a, a + 1, a + 2], np.c_[a + 1, a + 3, a + 2]])
    uv = np.c_[np.stack([-half * 0.1, half * 0.1], 1).ravel(), np.repeat(0.1 * along, 2)]
    ways = (np.repeat(tz, 2), np.repeat(-tx, 2)), (np.repeat(tx, 2), np.repeat(tz, 2))
    return points, uv, upward(points, triangles), ways


def untangled(x, z, half, turns=400, wide=10):
    """The line of a river, softened only where a bend is so tight that its two banks would cross."""
    points, half = np.c_[x, z], np.broadcast_to(half, len(x)) + 0.25
    if len(points) < 5:
        return x, z
    index = np.arange(len(points))
    for _ in range(turns):
        way = np.gradient(points, axis=0)
        way /= np.maximum(np.linalg.norm(way, axis=1), 1e-9)[:, None]
        side, step = np.c_[-way[:, 1], way[:, 0]], np.diff(points, axis=0)
        crossed = np.zeros(len(points), bool)
        for s in (1, -1):
            back = (np.diff(points + s * side * half[:, None], axis=0) * step).sum(1) < 0.15 * (step * step).sum(1)
            crossed[:-1] |= back
            crossed[1:] |= back
        if not crossed.any():
            break
        near = np.abs(index[:, None] - np.flatnonzero(crossed)).min(1)
        weight = np.clip(1 - near / wide, 0, 1)
        weight[[0, -1]] = 0
        soft = points.copy()
        soft[1:-1] = (points[:-2] + 2 * points[1:-1] + points[2:]) / 4
        points = points + weight[:, None] * (soft - points)
    return points[:, 0], points[:, 1]


# ---- the project
STORM = 9  # hexes along the edge of the map under the storm of the game (seen there on 30.12.2026)


class Project:
    """key: the name of the map for the game, like valley_map. names: grounds(packs). template: a river model of the game."""

    def __init__(self, export, out, key, names, template, lighting):
        self.export, self.key, self.names, self.template = export, key, names, template
        with open(os.path.join(export, F.MAP), encoding="utf-8") as file:
            self.map = json.load(file)
        self.w, self.h = self.map["hexes"]
        self.out, self.models = os.path.join(out, key), os.path.join(out, "models")
        for folder in (self.out, self.models):
            shutil.rmtree(folder, ignore_errors=True)
            os.makedirs(folder)
        self.maps, self.layers, self.tiles, self.moved, self.shore = [], [], None, None, None
        self.water = WATER.format(campaign="wh3_main_combi")
        self.sea_level = self._sea_level()
        os.makedirs(os.path.join(self.out, "lighting"))
        with open(os.path.join(self.out, "lighting", "default.environment"), "wb") as file:
            file.write(lighting)

    def identity(self, text):
        return "1" + hashlib.sha1(f"{self.key}/{text}".encode()).hexdigest()[:14]

    def read(self, name):
        path = os.path.join(self.export, name)
        return np.asarray(Image.open(path)) if os.path.exists(path) else None

    def picture(self, kind, name, per_hex, image, opacity=1, palette=None):
        """One layer of the terrain. The rows that the hexes do not fill are at the north: z = 0 is the last row."""
        size = self.w * per_hex, self.h * per_hex + per_hex // 2
        if isinstance(image, np.ndarray):
            image = np.concatenate([np.repeat(image[:1], size[1] - image.shape[0], 0), image])
            image = Image.fromarray(image)
        if palette is not None:
            image.putpalette(palette)
        assert image.size == size, (name, image.size, size)
        image.save(os.path.join(self.out, f"{self.key}.{name}.{self.identity(name)}.tif"), compression="tiff_lzw")
        self.maps += [
            '    <pc type="QTU::TerrainMap">',
            f'      <data type="{kind}" size="{size[0]}x{size[1]}" id="{self.identity("map " + name)}"/>',
            '      <pc type="QTU::TerrainMapLayer">',
            f'        <data id="{self.identity(name)}" name="base" visible="1" serializable="1" opacity="{opacity}"/>',
            "      </pc>",
            "    </pc>",
        ]

    def _sea(self):
        number, terrain = self.map["terrain"].get("mer"), self.read(F.TERRAIN)
        return np.zeros(terrain.shape, bool) if number is None else terrain == number

    def _is_sea(self, lake, sea):
        """Whether this sheet of water lies over the sea of the hexes."""
        count = sum(b - a + 1 for _, a, b in lake["cells"])
        return sum(int(sea[j, a : b + 1].sum()) for j, a, b in lake["cells"] if j < sea.shape[0]) > count / 2

    def _sea_level(self):
        """The height at which the window draws the greatest sea: the whole map comes down by as much."""
        sea, best = self._sea(), (0, 0.0)
        if not sea.any():
            return 0.0
        for lake in self.map["lakes"]:
            count = sum(b - a + 1 for _, a, b in lake["cells"])
            if self._is_sea(lake, sea):
                best = max(best, (count, float(lake["level"])))
        return best[1]

    def terrain(self):
        w, h = self.w, self.h
        heights = self.read(F.HEIGHTS).astype(np.float32) / F.HEIGHT_STEPS - np.float32(self.sea_level)
        heights = np.concatenate([np.repeat(heights[:1], 4, 0), heights])
        bed, self.moved = np.full(heights.shape, NO_SEA, np.float32), None
        tiles, sea = self.tiles, self._sea()
        if tiles is None and sea.any():  # no hexes yet: the water as it is painted, on soft shores
            wet = sea.reshape(h * 2, 2, w * 2, 2).mean((1, 3)) >= 0.5
            tiles = np.where(np.concatenate([wet[:1], wet])[..., None], np.uint8(SEA), np.uint8(BEACH))
        if tiles is not None and (tiles[..., :3] == SEA).all(-1).any():
            land, bed, far, sort = coast(heights, tiles)
            self.shore = tiles, far, sort
            land = np.where(self._stream(heights.shape), np.minimum(land, heights), land)
            self.moved = np.where(far < 0, land - heights, 0)  # what stands on the shore follows it
            heights = land
        self.picture("Height", "height", 8, heights)
        self.picture("HeightSea", "sea_height", 8, bed)
        self.picture("HeightShroud", "height_shroud", 4, np.ones((h * 4, w * 4), np.float32))

        ground = renumber(self.read(F.GROUND), self.names)
        if self.shore:
            ground = sands(np.concatenate([np.repeat(ground[:1], 4, 0), ground]), *self.shore)
        self.picture("BlendCampaign", "blend", 8, ground, palette=self.colours())
        tint = self.read(F.TINT)
        size = w * 8, h * 8 + 4
        if tint is None:
            tint = Image.new("RGBA", size, GREY)
        else:
            tint = np.dstack([tint[..., :3], np.full(tint.shape[:2], 255, np.uint8)])
        self.picture("ColorOverlay", "color_overlay", 8, tint, 0.5)
        depth = shallows(*self.shore[1:]) if self.shore else Image.new("RGBA", size, GREY)
        self.picture("ColorOverlaySea", "color_overlay_sea", 8, depth)
        self.trees()
        self.picture("CorruptionMask", "corruption_mask", 2, self.read(F.CORRUPTION))
        self.picture("SnowMask", "snow_mask", 2, self.read(F.SNOW))
        self.patches()

    @staticmethod
    def colours():
        """Any colours do: the compiler reads the numbers."""
        return [v for i in range(256) for v in ((i * 37) % 256, (i * 91) % 256, i)]

    def trees(self):
        """One number per kind of tree: the picture carries the colour that the game gives to each kind. 255 is bare ground."""
        picture = self.read("trees_2px_per_hex.png")
        if picture is None:
            picture = np.full((self.h * 2, self.w * 2, 3), 255, np.uint8)
        if min(self.w, self.h) > 4 * STORM:  # the game hides the ground there, but not the crowns: they would float on the clouds
            inside = np.zeros(picture.shape[:2], bool)
            inside[2 * STORM : -2 * STORM, 2 * STORM : -2 * STORM] = True
            picture = np.where(inside[..., None], picture[..., :3], np.uint8(255))
        colours, numbers = np.unique(picture[..., :3].reshape(-1, 3), axis=0, return_inverse=True)
        bare = (colours == 255).all(1)  # white, the last colour if there is any
        if (~bare).sum() > 255:
            raise ValueError("more than 255 kinds of trees on one map")
        numbers = np.where(bare[numbers.ravel()], 255, numbers.ravel()).reshape(picture.shape[:2]).astype(np.uint8)
        palette = np.zeros((256, 3), np.uint8)
        palette[: (~bare).sum()] = colours[~bare]
        self.picture("CampaignTree", "tree", 2, numbers, palette=palette.ravel().tolist())

    def _stream(self, shape):
        """Where a river runs, its banks with it: the shore never fills its bed."""
        out, step = np.zeros(shape, bool), (F.UX / 8, F.UZ / 8)
        for river in self.map["rivers"]:
            for x, z, half in zip(river["x"], river["z"], river["half_width"], strict=True):
                reach = half + 0.35
                i, j = np.arange(shape[1]), np.arange(shape[0])
                i, j = i[abs((i + 0.5) * step[0] - x) < reach], j[abs((shape[0] - j - 0.5) * step[1] - z) < reach]
                if len(i) and len(j):
                    out[j[0] : j[-1] + 1, i[0] : i[-1] + 1] = True
        return out

    def _ground_moved(self, x, z):
        if self.moved is None:
            return 0.0
        rows, columns = self.moved.shape
        j, i = rows - 1 - int(z / F.UZ * 8), int(x / F.UX * 8)
        return float(self.moved[min(max(j, 0), rows - 1), min(max(i, 0), columns - 1)])

    def patches(self):
        """The whole map is visible, cut in squares: the game takes 128 of them on a side, at most."""
        size = self.w * 2, self.h * 2 + 1
        square = math.ceil(max(size) / 128)
        cells, name = (size[0] // square, size[1] // square), self.identity("patch")
        path = os.path.join(self.out, f"{self.key}.patch_visibility_mask.{name}.tif")
        Image.new("L", cells, 255).save(path, compression="tiff_lzw")
        self.maps += [
            '    <pc type="QTU::TerrainMap">',
            f'      <data type="PatchVisibilityMask" size="{cells[0]}x{cells[1]}" id="{name}"/>',
            "    </pc>",
        ]

    def layer(self, name, entities):
        text = "\n".join(entities)
        text = re.sub(r'="(True|False)"', lambda found: found[0].lower(), text)  # as an older export wrote them: read as a no
        if self.sea_level or self.moved is not None:  # everything that stands on the ground moves with it

            def lower(found):
                x, y, z = found[1].split()
                y = float(y) - self.sea_level + self._ground_moved(float(x), float(z))
                return f'<ECTransform position="{x} {y:.5f} {z}"'

            text = re.sub(r'<ECTransform position="([^"]+)"', lower, text)
        F.write_layer(os.path.join(self.out, f"{self.key}.{self.identity('layer ' + name)}.layer"), name, [text] if text else [])
        self.layers.append(name)

    def scenery(self):
        """What stands on the map, as it was exported. A plant astride the edge of the map is left out by the compiler."""
        with open(os.path.join(self.export, F.LAYER), encoding="utf-8") as file:
            entities = re.findall(r"\t\t<entity .*?</entity>", file.read(), re.DOTALL)
        width, depth = self.w * F.UX, self.h * F.UZ

        def inside(entity):
            if "/vegetation/" not in entity:
                return True
            x, _, z = map(float, re.search(r'position="([^"]+)"', entity)[1].split())
            return min(x, z, width - x, depth - z) >= 1

        self.layer("scenery", filter(inside, entities))

    def sheet(self, name, points, uv, triangles, along=((1, 0), (0, 1))):
        """Writes one model of water, called after what it is (vale_of_ash_river_02), and returns the entity that places it."""
        middle = (points.min(0) + points.max(0)) / 2
        identity = self.identity(name)
        file_name = f"{self.key.removesuffix('_map')}_{name}"
        path = f"terrain/campaigns/{self.key}/models/{file_name}.wsmodel"
        full = os.path.join(self.models, *path.split("/"))
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full + ".rigid_model_v2", "wb") as file:
            file.write(water_model(self.template, points - middle, uv, triangles, along))
        with open(full, "w", encoding="utf-8", newline="\n") as file:
            file.write(
                f'<model version="1">\n\n  <geometry>{path}.rigid_model_v2</geometry>\n\n  <materials>\n\n'
                f'    <material lod_index="0" part_index="0">{self.water}</material>\n\n  </materials>\n\n</model>\n'
            )
        entity = F.entity(0, path, np.eye(3), middle, False).replace('receive_decals="true"', 'receive_decals="false"')
        entity = entity.replace('visible_in_shroud="false"', 'visible_in_shroud="true"')
        return re.sub(r'<entity id="[^"]+"', f'<entity id="{identity}"', entity, count=1)

    def waters(self):
        rivers = [r for r in self.map["rivers"] if len(r["x"]) > 1]
        entities = [self.sheet(f"river_{i:02d}", *river_sheet(r)) for i, r in enumerate(rivers, 1)]
        per_hex = self.read(F.TERRAIN).shape[1] // self.w
        sea, seen = self._sea(), {"sea": 0, "lake": 0}
        for lake in self.map["lakes"]:
            kind = "sea" if self._is_sea(lake, sea) else "lake"
            seen[kind] += 1
            for piece, (points, triangles) in enumerate(lake_pieces(lake, self.w, self.h, per_hex), 1):
                entities.append(self.sheet(f"{kind}_{seen[kind]:02d}_{piece:02d}", points, points[:, [0, 2]] * 0.1, triangles))
        self.layer("water", entities)

    def write(self, tiles=None):
        """tiles: the tile map that goes with the hexes, when it was made; else the roads as they are drawn."""
        self.tiles = tiles
        self.terrain()
        self.scenery()
        self.waters()
        if tiles is None:
            roads = self.read(F.ROADS)
            tiles = np.concatenate([roads[:1], roads])
        Image.fromarray(tiles).convert("RGBA").save(os.path.join(self.out, "tile_map.png"))
        layers = "\n".join(
            f'      <entity id="{self.identity("layer " + n)}" name="{n}">\n'
            '        <ECFileLayer export="true" bmd_export_type=""/>\n      </entity>'
            for n in self.layers
        )
        terrain = f"terrain/campaigns/{self.key}/"
        text = f"""<?xml version="1.0" encoding="UTF-8"?>
<project version="27" id="{self.identity("project")}">
  <pc type="QTU::ProjectTileMap">
    <data terrain_setup="{terrain}" world_width="{self.w * F.UX:.3f}" global_lighting="{terrain}lighting/default.environment" ambient_light_environments="" water_plane_material="{self.water}" extend_tile_blend_ranges_to_maximum="0"/>
  </pc>
  <pc type="QTU::Scene">
    <data version="41">
{layers}
    </data>
  </pc>
  <pc type="QTU::Terrain">
{chr(10).join(self.maps)}
  </pc>
  <pc type="QTU::ProjectClimateMapFile"/>
</project>
"""
        with open(os.path.join(self.out, self.key + ".terry"), "w", encoding="utf-8", newline="\n") as file:
            file.write(text)
        return self.out


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    maps = os.environ.get("CARTOGRAPHE_CARTES") or os.path.join(os.path.dirname(game.HERE), "maps")
    export, packs = os.path.join(maps, sys.argv[1], "export"), game.Packs()
    key = re.sub(r"\W+", "_", sys.argv[1].lower()) + "_map"
    lighting = packs.read("weather/campaign/combi/default.environment")
    project = Project(
        os.path.join(export, "output"), os.path.join(export, "terry"), key, grounds(packs), packs.read(RIVER_MODEL), lighting
    )
    print(project.write())


if __name__ == "__main__":
    game.run(main)
