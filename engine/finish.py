"""What the two compilers leave to do: the last files of the pack, laid beside theirs.

CAIME makes the map that armies walk on, AtlasWH3 the ground one sees. The game still wants the colours of the regions, the water of
this map, its lights, its pictures in the menu, and a few drawings that every campaign carries under its own name.
Those last ones come from the game of this computer, and go into the pack of this map alone.

    python engine/play.py example finish

reads   export/campaign.json, export/output, export/minimap, and export/compiled, where the compilers wrote
writes  export/files: every file of the pack, but the tables and the words"""

import io
import json
import os
import re
import shutil
import struct

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

import battles
import game
import hexes
import map_folder as F

FROM = "campaign_maps/wh3_main_prologue_map/"
SHARED = """display/arrows/arrow.dds display/arrows/arrow_head.dds display/arrows/arrow_reinforce.dds display/arrows/arrow_shaft.dds
display/borders/textures/border_diffuse.dds display/borders/textures/border_dotted_diffuse.dds
display/borders/textures/border_internal_diffuse.dds display/rivers/textures/river_diffuse.dds
display/rivers/textures/river_froth.dds display/rivers/textures/river_moving_normal.dds
display/rivers/textures/river_static_normal.dds display/skybox/campaign_skybox.rigid_model_v2
display/skybox/campaign_skybox.wsmodel display/skybox/textures/campaign_skybox_diffuse.dds
display/skybox/textures/campaign_skybox_normal.dds display/trade/textures/dotted_line_trade.dds display/tunnel_path.dds
prebattle_map.png""".split()
LEFT = re.compile(r"\.bmp$|(^|/)debug/|tile_map\.(index|tiles)$", re.I)  # what the compilers keep for themselves
MENU = {"": (1600, 900), "_button": (278, 128), "_vertical": (380, 735)}  # the three pictures, as in Immortal Empires
BAND = 75  # the tall one ends on a plain band, where the game writes
WATER = "materials/environment/campaign_sea/wh3_main_combi_campaign_water_plane.xml.material"
THEIR_WORLD = (961.3, 748.1)  # Immortal Empires, in the unit of the ground
MASK = 1024
# the ripples are counted across the whole map: on a smaller one they would be too fine to be seen
REPEATED = """wave_tiling_near wave_tiling_far foam_tiling caustics_scale flow_distortion_tiling shore_wave_distortion_tiling
shore_wave_sparsity_tiling""".split()
RIVERS = {"normal_strength_rivers": "0.6", "river_depth_max_point": "0.8"}
FLOW, STILL = 61, (128, 128)  # how strongly the water runs in the game's own rivers


class Finish:
    def __init__(self, export, out, made, packs):
        self.export, self.out, self.made, self.packs = export, out, made, packs
        self.key, self.map = made["campaign"], made["map"]
        self.word = self.map.removesuffix("_map")  # the word that every file of ours begins with
        self.here, self.ground = f"campaign_maps/{self.map}/", f"terrain/campaigns/{self.map}/"
        self.said = []
        with open(os.path.join(export, "output", F.MAP), encoding="utf-8") as file:
            self.land = json.load(file)
        self.w, self.h = self.land["hexes"]
        self.wide, self.high = self.w * F.UX, (self.h + 0.5) * F.UZ
        shutil.rmtree(out, ignore_errors=True)

    # ---- files
    def write(self, path, data):
        full = os.path.join(self.out, *path.split("/"))
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, "wb") as file:
            file.write(data)

    def written(self, path):
        full = os.path.join(self.out, *path.split("/"))
        if not os.path.exists(full):
            return None
        with open(full, "rb") as file:
            return file.read()

    def theirs(self, path):
        data = self.packs.read(path)
        if data is None:
            raise game.Missing(f"The game has no {path} any more: The Cartographer needs an update.")
        return data

    def compiled(self, folder):
        """The files of the two compilers, without what they keep for themselves."""
        found = 0
        for path, _, files in os.walk(folder):
            for name in files:
                full = os.path.join(path, name)
                inside = os.path.relpath(full, folder).replace("\\", "/")
                if not LEFT.search(inside):
                    with open(full, "rb") as file:
                        self.write(inside, file.read())
                    found += 1
        for name in (
            f"{self.here}map_data.esf",
            f"{self.here}pathfinding.ppd",
            f"{self.ground}tile_list.bin",
            f"{self.ground}full_height_map.dds",
        ):
            if not self.written(name):
                raise hexes.Stop(f"{name.rsplit('/', 1)[1]} was not made: the land or the hexes did not compile.")
        return found

    def shared(self):
        for path in SHARED:
            data = self.theirs(FROM + path)
            if path.endswith(".wsmodel"):
                data = data.replace(b"wh3_main_prologue_map", self.map.encode())
            self.write(self.here + path, data)

    # ---- the battles
    def battles(self):
        """The second land of the campaign, which only chooses the battles."""
        folder, pictures = os.path.join(self.export, "output", "battles"), {}
        for end in battles.ENDS:
            with Image.open(os.path.join(folder, f"blm_catchment_override{end}.png")) as picture:
                pictures[end] = np.asarray(picture.convert("RGB"))
        here = f"terrain/battles/{self.map}/"
        for name, data in battles.files(self.w, self.h, pictures).items():
            self.write(here + name, data)
        self.write(here + "tile_map.bmd", self.theirs("terrain/battles/wh3_main_combi_map/tile_map.bmd"))

    # ---- the regions, in the colours the game knows them by
    def lookups(self, region):
        """region: the number of the region of each hex, the towns then the seas. The game asks these pictures whose land it is."""
        regions = [*self.made["towns"], *self.made.get("seas", [])]
        colours = {t["rgb"][0] << 16 | t["rgb"][1] << 8 | t["rgb"][2]: i for i, t in enumerate(regions, 1)}
        if len(colours) != len(regions):
            raise hexes.Stop("Two regions have the same colour: change the colour of one of them.")
        order = sorted(colours)
        rank = np.zeros(len(order) + 1, np.uint16)
        for place, colour in enumerate(order):
            rank[colours[colour]] = place
        picture = rank[_raster(region, self.w * 4, int(self.h * 8 / np.sqrt(3)))]
        self.write(f"{self.here}{self.key}_lookup.tga", _tga(picture, order))
        self.write(f"{self.here}{self.key}_lookup_minimap.tga", _tga(picture[::4, ::4], order))
        self.write(f"{self.here}{self.key}_lookup.dds", _dds16(picture))
        return picture.shape[::-1]

    # ---- pictures
    def pictures(self, size, chosen=None):
        """The map seen from afar, the minimap, and the picture of the campaign in the three frames of the menu, never stretched."""
        far, near = (os.path.join(self.export, "minimap", f"parchment-{n}.png") for n in ("zoomed-out", "minimap"))
        far = Image.open(far).convert("RGBA")
        far = far.resize((far.width // 4 * 4, far.height // 4 * 4), Image.LANCZOS)
        self.write(f"{self.here}{self.map}.dds", dds(far))
        self._png(f"{self.here}{self.map}.png", far.resize((1024, round(1024 * far.height / far.width)), Image.LANCZOS))
        small = Image.open(near).convert("RGBA").resize((size[0] // 2, size[1] // 2), Image.LANCZOS)
        self._png(f"{self.here}{self.map}_minimap.png", small)
        picture = Image.open(chosen if chosen and os.path.exists(chosen) else os.path.join(self.export, "minimap", "minimap.png"))
        picture = picture.convert("RGB")
        for end, (width, height) in MENU.items():
            tall = height - BAND if end == "_vertical" else height
            frame = Image.new("RGB", (width, height), (24, 17, 12))
            frame.paste(ImageOps.fit(picture, (width, tall), Image.LANCZOS), (0, 0))
            if tall < height:
                ImageDraw.Draw(frame).line([(0, tall), (width, tall)], (120, 88, 44), 2)
            self._png(f"ui/frontend UI/campaign_images/{self.key}{end}.png", frame)
        # the small square beside the name of the mod, in the launcher: it stays out of the pack
        ImageOps.fit(picture, (256, 256), Image.LANCZOS).save(os.path.join(self.export, "launcher.png"), optimize=True)

    def _png(self, path, image):
        data = io.BytesIO()
        image.save(data, "PNG", optimize=True)
        self.write(path, data.getvalue())

    # ---- water
    def water(self):
        """The water of this map. The game reads where the rivers run on a picture of its own map: ours needs its own picture."""
        text = self.theirs(WATER).decode("utf-8")
        name = f"{self.word}_campaign_water_plane.xml"
        mask, flow = f"sea/{self.word}_a_mask.dds", f"sea/{self.word}_combined_flow_mask.dds"
        for old, new in (
            ("wh3_main_combi_campaign_water_plane.xml", name),
            ("Sea/combi_A_mask.dds", mask),
            ("Sea/combi_combined_flow_mask.dds", flow),
        ):
            if text.count(old) != 1:
                raise game.Missing("The water of the game is written in a new way: The Cartographer needs an update.")
            text = text.replace(old, new)
        for param in [*RIVERS, *REPEATED]:

            def value(found, param=param):
                new = RIVERS.get(param) or f"{float(found[2]) * self.wide / THEIR_WORLD[0]:.2f}"
                return found[1] + new + found[3]

            text, count = re.subn(rf"(<name>{param}</name>\s*<type>float</type>\s*<value>)([^<]*)(</value>)", value, text)
            if count != 1:
                raise game.Missing("The water of the game is written in a new way: The Cartographer needs an update.")
        ours = f"materials/environment/campaign_sea/{name}.material"
        self.write(ours, text.encode())
        cover, east, north = self._rivers()
        noise = self._noise("sea/combi_a_mask.dds", (0, 1))
        sea = self._sea()
        self.write(mask, dds(Image.merge("RGBA", [*noise, _grey(cover * 255), _grey(sea * 255)])))
        phase = self._noise("sea/combi_combined_flow_mask.dds", (2, 3))
        run = [_grey(STILL[i] + axis * FLOW) for i, axis in enumerate((east, north))]
        self.write(flow, dds(Image.merge("RGBA", [*run, *phase])))
        for path, _, files in os.walk(os.path.join(self.out, *self.ground.split("/"), "models")):
            for file in files:  # the rivers were made with the water of the game: they take ours
                if file.endswith(".wsmodel"):
                    with open(os.path.join(path, file), "rb+") as model:
                        text = model.read().replace(WATER.encode(), ours.encode())
                        model.seek(0)
                        model.truncate()
                        model.write(text)

    def _rivers(self):
        """How much of each point is river, and where its water goes: towards the east, towards the north."""
        big = MASK * 2
        cover = Image.new("L", (big, big))
        draw = ImageDraw.Draw(cover)
        east, north = (Image.new("F", (MASK, MASK)) for _ in range(2))
        at = lambda x, z, size: (x / self.wide * size, (1 - z / self.high) * size)  # noqa: E731
        for river in self.land["rivers"]:
            x, z, half = (np.asarray(river[k], float) for k in ("x", "z", "half_width"))
            if len(x) < 2:
                continue
            dx, dz = np.gradient(x), np.gradient(z)
            long = np.maximum(np.hypot(dx, dz), 1e-9)
            dx, dz, half = dx / long, dz / long, half + 0.25  # the water runs a little under its banks
            left, right = (x - half * dz, z + half * dx), (x + half * dz, z - half * dx)
            for i in range(len(x) - 1):
                sides = [(left, i), (left, i + 1), (right, i + 1), (right, i)]
                draw.polygon([at(side[0][n], side[1][n], big) for side, n in sides], fill=255)
                wide = [
                    (x[n] + s * 3 * half[n] * dz[n], z[n] - s * 3 * half[n] * dx[n])
                    for s, n in ((-1, i), (-1, i + 1), (1, i + 1), (1, i))
                ]
                patch = [at(*p, MASK) for p in wide]
                ImageDraw.Draw(east).polygon(patch, fill=float(dx[i]))
                ImageDraw.Draw(north).polygon(patch, fill=float(dz[i]))
        cover = np.asarray(cover.resize((MASK, MASK), Image.BOX), float) / 255
        # the run fades beside the bed, as on the map of the game, over a unit and a half
        near = Image.fromarray((np.clip(cover * 2, 0, 1) * 255).astype(np.uint8)).filter(
            ImageFilter.GaussianBlur(1.5 * MASK / self.wide)
        )
        near = np.maximum(np.clip(cover * 2, 0, 1), np.asarray(near, float) / 255)
        return cover, np.asarray(east) * near, np.asarray(north) * near

    def _sea(self):
        """Where the open sea lies. Lakes are still water, drawn on their own."""
        terrain = np.asarray(Image.open(os.path.join(self.export, "output", F.TERRAIN)))
        sea = [number for name, number in self.land["terrain"].items() if name in ("mer", "fleuve_navigable")]
        return (
            np.asarray(Image.fromarray(np.isin(terrain, sea).astype(np.uint8) * 255).resize((MASK, MASK), Image.BOX), float) / 255
        )

    def _noise(self, path, bands):
        """The grain of the game's own water, at its true size: a window of its picture as large as our map."""
        picture = Image.open(io.BytesIO(self.theirs(path))).convert("RGBA")
        wide, high = (min(1, a / b) for a, b in zip((self.wide, self.high), THEIR_WORLD, strict=True))
        wide, high = int(wide * picture.width), int(high * picture.height)
        x, y = (picture.width - wide) // 2, (picture.height - high) // 2
        window = picture.crop((x, y, x + wide, y + high)).resize((MASK, MASK), Image.BILINEAR).split()
        return [window[b] for b in bands]

    def sea_colour(self):
        """Clear water is dark on the game's own maps, wherever a river runs ; a grey tint makes it milk."""
        path = f"{self.ground}lf_sea_colour.dds"
        data = self.written(path)
        if data and data[84:88] == b"DX10" and struct.unpack_from("<I", data, 128)[0] == 71:
            colour = (24 >> 3) << 11 | (38 >> 2) << 5 | 38 >> 3
            self.write(path, data[:148] + struct.pack("<HHI", colour, colour, 0) * ((len(data) - 148) // 8))

    # ---- light
    def lights(self):
        """The lights chosen on the map, or the clear day of Bretonnia over the whole land."""
        path = os.path.join(self.export, "output", "light.json")
        chosen = None
        if os.path.exists(path):
            with open(path, encoding="utf-8") as file:
                chosen = json.load(file)
        reach = float(np.hypot(self.wide, self.high))
        day = {
            "env": "Weather/campaign/combi/bretonnia.environment",
            "x": self.wide / 2,
            "z": self.high / 2,
            "r0": reach,
            "r1": reach + 40,
        }
        chosen = chosen or {"global": "Weather/campaign/combi/default.environment", "zones": [day]}
        rounds, kept = [], {}
        for zone in chosen["zones"]:
            light = zone["env"]
            if zone.get("change"):
                light = kept.get(zone["nom"]) or self._light(zone, kept)
                kept[zone["nom"]] = light
            x, z, inner, outer = (f"{zone[k]:.6f}" for k in ("x", "z", "r0", "r1"))
            size = f"x='{x}' y='1.000000' z='{z}' inner_radius='{inner}' outer_radius='{outer}'"
            rounds.append(f"\t\t<CYLINDER serialise_version='1' lighting='{light}' {size}/>\r\n")
        theirs = self.theirs("terrain/campaigns/wh3_main_combi_map_1/environment_collection.xml").decode("utf-8")
        block = re.search(r"[ \t]*<ENVIRONMENT_DEVASTATIONS>.*?</ENVIRONMENT_DEVASTATIONS>\r?\n", theirs, re.S)
        text = (
            f"<ENVIRONMENT_COLLECTION serialise_version='4' global_lighting='{chosen['global']}'>\r\n"
            "\t<ENVIRONMENT_SPHERES/>\r\n\t<ENVIRONMENT_CYLINDERS>\r\n"
            + "".join(rounds)
            + "\t</ENVIRONMENT_CYLINDERS>\r\n"
            + (block[0] if block else "")  # without it, nothing casts a shadow
            + "</ENVIRONMENT_COLLECTION>\r\n"
        )
        self.write(f"{self.ground}environment_collection.xml", text.encode())

    def _light(self, zone, kept):
        """One light of ours, called after what it is: vale_of_ash_golden, then vale_of_ash_golden_02 where the same one lies on higher ground."""
        text = self.theirs(zone["env"].lower()).decode("utf-8")
        for old, new in zone["change"]:
            text, count = re.subn(old, lambda _, new=new: new, text)
            if count != 1:
                raise game.Missing("The lights of the game are written in a new way: The Cartographer needs an update.")
        name = f"{self.word}_{re.sub('[^a-z0-9]+', '_', str(zone.get('light') or 'light').lower())}"
        same = sum(re.fullmatch(rf".*/{re.escape(name)}(_\d+)?\.environment", path) is not None for path in kept.values())
        path = f"{self.ground}lighting/{name}{f'_{same + 1:02d}' if same else ''}.environment"
        self.write(path, text.encode())
        return path

    def scripts(self):
        for path, text in self.made["files"].items():
            self.write(path, text.encode())


# ---- the pictures of the game
def _raster(region, width, height):
    """The hexes drawn as CAIME draws them: four points across for each column."""
    rows, columns = region.shape
    x, y = np.meshgrid((np.arange(width) + 0.5) / width * columns, (np.arange(height) + 0.5) / height * rows + 0.58)
    best, out = np.full((height, width), 1e9), np.zeros((height, width), int)
    for right in (-1, 0, 1):
        c = np.clip(np.floor(x).astype(int) + right, 0, columns - 1)
        lower = np.where(c % 2, 0.0, 0.5)
        for down in (-1, 0, 1):
            r = np.clip(np.floor(y - lower).astype(int) + down, 0, rows - 1)
            far = 0.75 * (x - c - 0.5) ** 2 + (y - r - 0.5 - lower) ** 2
            nearer = far < best
            best[nearer], out[nearer] = far[nearer], region[r, c][nearer]
    return out


def _tga(picture, colours):
    """A picture of numbers on two bytes and its list of colours, from the north, as the game writes its own."""
    head = bytearray(18)
    head[1], head[2], head[7], head[16], head[17] = 1, 1, 32, 16, 0x10
    struct.pack_into("<H", head, 5, len(colours))
    struct.pack_into("<HH", head, 12, picture.shape[1], picture.shape[0])
    listed = b"".join(bytes((c & 255, c >> 8 & 255, c >> 16, 255)) for c in colours)
    return bytes(head) + listed + picture.astype("<u2").tobytes()


def _head(width, height, flags, pitch, mips, kind, caps):
    head = bytearray(128)
    head[:4] = b"DDS "
    struct.pack_into("<7I", head, 4, 124, flags, height, width, pitch, 1, mips)
    struct.pack_into("<II", head, 76, 32, 4)
    head[84:88] = b"DX10"
    struct.pack_into("<I", head, 108, caps)
    return bytes(head) + struct.pack("<5I", kind, 3, 0, 1, 0)


def _dds16(picture):
    height, width = picture.shape
    return _head(width, height, 0x2100F, width * 2, 1, 56, 0x1000) + picture.astype("<u2").tobytes()


def dds(image):
    """A picture with all its smaller sizes, a byte for each point (BC3)."""
    width, height = image.size
    sizes, data = [], image.convert("RGBA")
    while True:
        sizes.append(_blocks(data))
        if data.size == (1, 1):
            break
        data = data.resize((max(1, data.width // 2), max(1, data.height // 2)), Image.BOX)
    pitch = ((width + 3) // 4) * ((height + 3) // 4) * 16
    return _head(width, height, 0xA1007, pitch, len(sizes), 77, 0x401008) + b"".join(sizes)


def _blocks(image):
    values = np.asarray(image)
    values = np.pad(values, ((0, -values.shape[0] % 4), (0, -values.shape[1] % 4), (0, 0)), mode="edge")
    data = io.BytesIO()
    Image.fromarray(values).save(data, "DDS", pixel_format="DXT5")
    return data.getvalue()[128:]


def _grey(values):
    return Image.fromarray(np.clip(np.round(values), 0, 255).astype(np.uint8))
