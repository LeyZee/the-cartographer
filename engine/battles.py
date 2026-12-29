"""Which battlefield opens when two armies meet, and which town is besieged: the last twelve files of a campaign.

A campaign has two lands: the one that is seen, and one under it that only chooses the battles. That second land is flat and bare on
the game's own maps too. All it holds is its size, and three pictures: the fields, the sieges behind walls, the sieges without them.
Each colour is a family of battlefields. Without these files the game looks at the place of the battle on its own great map, and a
town of Bretonnia may be fought for in a desert.

Read on the three campaigns of the game. The files made here for the size of its prologue are its own, byte for byte."""

import struct

import numpy as np

CELL, BLOCK = 20, 16  # bytes for a square of the tiles; points of a side of a block in the pictures
PATH = b"terrain\\tiles\\battle\\dummy_set_bca_gen\\dummy_4_x_4\\"  # the bare tile, four squares on a side
CLIMATE = b"default"
ENDS = "", "_settlement_standard", "_settlement_unfortified"
EDGE = 256  # in the first mask, the row that the hexes do not fill
FLAT = bytes((0x7F, 0x7F, 0, 0, 0, 0, 0, 0, 0xE0, 0xFB, 0xE0, 0xFB, 0, 0, 0, 0))  # sixteen points of a ground that looks up
DEEP = -20.0  # how low this land lies, under everything


def files(columns, rows, pictures):
    """columns, rows: the hexes of the map. pictures: {end of the name: picture in red, green, blue, north at the top}"""
    w, h = columns * 2, rows * 2 + 1
    edge = np.zeros((h, w), "<u2")
    edge[-1] = EDGE
    text = f"<BATTLE_LOCATIONS_MAP serialise_version='1' map_width='{w}' map_height='{h}'>\r\n"
    text += "\t<area_map/>\r\n\t<climate_environment_map/>\r\n</BATTLE_LOCATIONS_MAP>\r\n"
    made = {
        "battle_locations_map.bin": b"FASTBIN0" + struct.pack("<H8x2I", 1, w, h),
        "battle_locations_map.xml": text.encode(),
        "blm_primary_mask.dds": _grey(w, h) + edge.tobytes(),
        "blm_secondary_mask.dds": _grey(w, h) + bytes(w * h * 2),
        "lf_normal.dds": _bc3(w * 4, h * 4) + FLAT * (w * h),
        "full_lf_logic_map.compressed_map": _packed("TABLE_INDEXED", w * 4, h * 4, [b"\0\0\0"] * _blocks(w * 4, h * 4), DEEP),
        "tile_map.index": struct.pack("<3I", 11, w, h),
        "tile_map.tiles": tiles(w, h),
    }
    for end, picture in pictures.items():
        made[f"blm_catchment_override{end}.compressed_map"] = zones(picture)
    return made


def tiles(w, h, turned=None, climate=CLIMATE):
    """The bare tile, over and over: one square in each says which tile it is, the fifteen others where that square is.
    turned: how each tile is turned, 0 to 3. The game's own are turned at random, which nobody can see."""
    across, down = w // 4, h // 4
    turned = np.zeros((down, across), int) if turned is None else turned
    cells = np.zeros((h, w), [("tile", "<i4"), ("across", "<u4"), ("down", "<u4"), ("low", "<f4", 2)])
    cells["across"] = 16
    row, column = np.mgrid[: down * 4, : across * 4]
    left, top, way = column // 4 * 4, row // 4 * 4, turned[row // 4, column // 4]
    corner = top + np.choose(way, (3, 3, 0, 0)), left + np.choose(way, (0, 3, 3, 0))
    here = (corner[0] == row) & (corner[1] == column)
    inside = cells[: down * 4, : across * 4]
    inside["tile"] = np.where(here, 1, -(corner[0] * w + corner[1]) - 1)
    inside["across"] = left << 16 | 0x700 | np.where(here, 16 << way, 16)
    inside["down"] = top
    inside["low"][here] = DEEP
    bare = np.zeros(w * h, cells.dtype)
    bare["across"] = 16
    names = b"".join(struct.pack("<IH", 1, len(name)) + name for name in (PATH, climate))
    return cells.tobytes() + bare.tobytes() * 2 + names


def zones(picture):
    """A picture of zones as the game reads it: in blocks of sixteen points, runs of one colour, blue first."""
    h, w = picture.shape[:2]
    full = np.pad(picture, ((0, -h % BLOCK), (0, -w % BLOCK), (0, 0)), "edge").astype(np.uint32)
    colour = full[..., 2] | full[..., 1] << 8 | full[..., 0] << 16 | 0xFF000000
    rows, columns = colour.shape[0] // BLOCK, colour.shape[1] // BLOCK
    blocks = colour.reshape(rows, BLOCK, columns, BLOCK).swapaxes(1, 2).reshape(rows * columns, -1)
    plain, made = {}, []
    for block in blocks:
        if (block == block[0]).all():
            key = int(block[0])
            made.append(plain.setdefault(key, struct.pack("<HI", BLOCK * BLOCK, key)))
            continue
        starts = np.flatnonzero(np.r_[True, block[1:] != block[:-1]])
        runs = np.zeros(len(starts), [("long", "<u2"), ("colour", "<u4")])
        runs["long"], runs["colour"] = np.diff(np.r_[starts, BLOCK * BLOCK]), block[starts]
        made.append(runs.tobytes())
    return _packed("RLE_CARD32", w, h, made)


def rows(theirs, areas, path, used):
    """The lines that go from a zone and a kind of battle to the battlefields of the game: those of its great map, for our zones.
    theirs, areas: the tables of the game. used: the colours of the pictures. Gives (lines, colours that no zone has)"""
    named = {tuple(int(a[c]) for c in ("red", "green", "blue")): a["area"] for a in areas}
    ours = {named[c] for c in used if c in named} | {named.get((0, 0, 0), "Gatekeeper")}
    return [{**r, "battle_path": path} for r in theirs if r["area"] in ours], sorted(c for c in used if c not in named)


def _blocks(w, h):
    return ((w + BLOCK - 1) // BLOCK) * ((h + BLOCK - 1) // BLOCK)


def _packed(kind, w, h, blocks, low=0.0):
    sizes = np.fromiter(map(len, blocks), "<u4", len(blocks))
    head = b"FASTBIN0" + struct.pack("<H4I6f", 3, w, h, BLOCK, BLOCK, 0, low, 0, 0, low, 0)
    head += struct.pack("<H", len(kind)) + kind.encode() + struct.pack("<I", len(blocks))
    offsets = np.r_[0, np.cumsum(sizes)[:-1]].astype("<u4")
    return (
        head
        + offsets.tobytes()
        + struct.pack("<I", len(blocks))
        + sizes.astype("<u2").tobytes()
        + struct.pack("<I", sizes.sum())
        + b"".join(blocks)
    )


def _grey(w, h):
    return b"DDS " + struct.pack("<7I44x8I20x", 124, 0, h, w, 0, 0, 0, 32, 0x20000, 0, 16, 0xFFFF, 0, 0, 0)


def _bc3(w, h):
    head = struct.pack("<7I44x8I20x", 124, 0xA1007, h, w, w * h, 1, 1, 32, 4, 0x30315844, 0, 0, 0, 0, 0)
    head = bytearray(b"DDS " + head)
    struct.pack_into("<I", head, 108, 0x1000)
    return bytes(head) + struct.pack("<5I", 77, 3, 0, 1, 0)
