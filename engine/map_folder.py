"""The folder of an exported map: what export.py writes, and what extract.py and zone.py read back.

map.json                       size, towns, landmarks, rivers, lakes, armies, trees, snow, terrain classes
heights_8px_per_hex.png        16 bits, 2000 per unit of height
heights_exact.png              the same, on the points of the window and counted from one unit lower, for the river beds under
                               zero: opening the map again takes nothing off the cliffs. It is set aside as soon as the
                               picture above has been retouched
ground_8px_per_hex.png         numbers of the ground textures, as in Terry's blend
terrain_4px_per_hex.png        terrain classes, named in map.json
roads_2px_per_hex.png          roads in the brown of the tile map
roads_exact.png                the same at 4 points per hex, as the window draws them ; set aside too when the picture above changes
objects.layer                  a Terry layer: mountains, houses, bridges, rocks
color_overlay_8px_per_hex.png  the tint of the ground, for Terry's ColorOverlay. Only when the map has one
snow_2px_per_hex.png           Terry's SnowMask: 255 is deep snow
corruption_2px_per_hex.png     Terry's CorruptionMask, brightest where a corrupted land shows it first
climate_per_hex.png            one number per hex, row 0 at the north, odd columns half a hex further north. Named in map.json
losses_per_hex.png             the same for the attrition of the ground ; 0 is none
shores_per_hex.png             where one lands: 1 a beach, 2 a cliff, on the hexes of land that touch the sea ; 0 is not decided
battles/                       the three catchment pictures of the battle terrain: 2 points per hex and one row more, in the
                               colours of the game's own zones

painted.json                   what was laid by hand and that the pictures above cannot give back: tint, snow, land rules, lights, the
                               sheet of the campaign, the map of each siege. Only The Cartographer reads it, to open the map again

In map.json, land_rules names those numbers and zones, says which town is besieged on which map, and which of the five was
painted by hand. Seen in the game: losses, corruption, climates. Not yet: battlefields and sieges.

In map.json, a town that is a harbour has a quay: three hexes of its outer ring in a row, the first two in the water, the last on
the beach. A harbour on a river has river_port instead. A region of the sea says so, and has no town.

In map.json, ship_bridges lists the bridges over rivers that ships sail: the water hexes of each one and the file its road takes,
as [column, row from the north]. They belong in the Bridges layer of the campaign map, every water hex of the block and not only
the road: the game's own have 6 or more. Read on the Immortal Empires, not yet tried in game with a map made here.

One unit is the game's own. x grows to the east, z to the north ; row 0 of every picture is the north edge."""

import json
import math
import os
import re

import numpy as np
from PIL import Image

import pictures

# units between two columns, and between two rows : the game sets a row at the height of a column times 2 / sqrt(3)
UX = 266.53 / 400
UZ = UX * 2 / math.sqrt(3)
HEIGHT_STEPS = 2000
ROAD, NO_ROAD = (93, 66, 24), (223, 180, 145)
MAP, HEIGHTS, GROUND = "map.json", "heights_8px_per_hex.png", "ground_8px_per_hex.png"
EXACT_ROADS = "roads_exact.png"
TINT, SNOW, CORRUPTION = "color_overlay_8px_per_hex.png", "snow_2px_per_hex.png", "corruption_2px_per_hex.png"
CLIMATES, LOSSES = "climate_per_hex.png", "losses_per_hex.png"
PAINTED = "painted.json"
EXACT, LOWEST = "heights_exact.png", 2000  # steps : no ground of the window goes deeper
SHORES = "shores_per_hex.png"  # on the hexes of the coast: 1 a beach, 2 a cliff
TERRAIN, ROADS, LAYER = "terrain_4px_per_hex.png", "roads_2px_per_hex.png", "objects.layer"

# first number of each family in Terry's blend ; read on maps of the game, one family at a time
FAMILIES = {
    "grass_dry": 42,
    "grass_flowers": 46,
    "grass_tundra": 50,
    "grass_wet": 54,
    "marsh": 65,
    "mud_dry": 73,
    "mud_wet": 84,
    "sand_rocky": 94,
    "sand_tropical": 98,
    "scree_flowers": 106,
    "scree_mountain": 110,
    "scree_sandy": 114,
    "snow": 122,
    "underlay_forest": 126,
    "underlay_forest_flowers": 128,
    "wasteland_badlands": 136,
    "wasteland_chaos": 140,
    # the grounds of far lands ; their numbers follow the order of the names, checked against where Immortal Empires uses them
    "ice": 58,
    "jungle": 62,
    "marsh_blood": 69,
    "mud_lava": 77,
    "mud_lava_ash": 81,
    "sand_chaos": 90,
    "sand_tropical_blend": 102,
    "scree_chaos": 103,
}
FEWER = {
    "jungle": 3,
    "mud_lava_ash": 3,
    "sand_tropical_blend": 1,
    "scree_chaos": 3,
    "underlay_forest": 2,
    "underlay_forest_flowers": 2,
}
GROUNDS = {f"{n}{i}": first + i for n, first in FAMILIES.items() for i in range(FEWER.get(n, 4))}


def heights_per_hex(exact, columns, rows):
    """The relief of the window, in steps, brought to 8 points per hex."""
    heights = Image.fromarray(exact.astype(np.float32)).resize((columns * 8, rows * 8), Image.BILINEAR)
    return np.rint(np.array(heights)).clip(0, 65535).astype(np.uint16)


def roads_per_hex(exact):
    """The roads of the window, 4 points per hex, in the picture of the tile map, which has 2."""
    h, w = exact.shape
    roads = exact.reshape(h // 2, 2, w // 2, 2).max((1, 3)) > 0
    return np.where(roads[..., None], np.uint8(ROAD), np.uint8(NO_ROAD))


def to_game(state, drawn):
    """The state of a map, whose rows were drawn `drawn` units high, brought to the rows of the game. Heights do not change."""
    ratio = UZ / drawn
    if abs(ratio - 1) < 1e-9:
        return state
    for item in state["objects"]:
        item["p"][2] *= ratio
        if item.get("fixe"):  # the still waters that came with the map: the sheet itself is stretched
            item["M"] = [v * ratio if i % 3 == 2 else v for i, v in enumerate(item["M"])]
    for tree in state["trees"]:
        tree[1] *= ratio
    for place in state["towns"] + state["landmarks"] + state["armies"]:
        place["z"] *= ratio
    for road in state.get("roads", []):
        road["P"] = [[x, z * ratio, *rest] for x, z, *rest in road["P"]]
    for river in state["rivers"]:
        river["z"] = [z * ratio for z in river["z"]]
        for fall in river.get("chutes") or []:
            fall["z"] *= ratio
    return state


def rotation(rx, ry, rz):
    """Terry's angles, in degrees, as a matrix whose lines are the axes."""
    (ca, sa), (cb, sb), (cc, sc) = ((math.cos(a), math.sin(a)) for a in (math.radians(-v) for v in (rx, ry, rz)))
    x = np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]])
    y = np.array([[cb, 0, sb], [0, 1, 0], [-sb, 0, cb]])
    z = np.array([[cc, -sc, 0], [sc, cc, 0], [0, 0, 1]])
    return x @ y @ z


def angles(m):
    """The way back: Terry's angles of a matrix whose lines have a length of one."""
    if m[1, 1] > 0.999999:  # standing upright: one angle is enough
        return 0.0, math.degrees(math.atan2(-m[0, 2], m[0, 0])), 0.0
    ry = math.asin(max(-1.0, min(1.0, -m[0, 2])))
    return tuple(math.degrees(v) for v in (math.atan2(m[1, 2], m[2, 2]), ry, math.atan2(m[0, 1], m[0, 0])))


def entity(number, model, matrix, place, mountain):
    size, yes = np.linalg.norm(matrix, axis=1), str(mountain).lower()  # a compiler that reads "True" takes it for a no
    turn = angles(matrix / size[:, None])
    three = lambda values: " ".join(f"{v:.5f}" for v in values)  # noqa: E731
    shown = " ".join(
        f'{name}="{str(value).lower()}"'
        for name, value in {
            "visible_inside_snow_region": True,
            "visible_outside_snow_region": True,
            "visible_inside_destruction_region": True,
            "visible_outside_destruction_region": True,
            "visible_in_shroud": mountain,
            "visible_in_shroud_only": False,
            "no_culling": False,
            "culture_mask": "",
        }.items()
    )
    return f"""\t\t<entity id="7c{number:014x}">
\t\t\t<ECPropMesh/>
\t\t\t<ECMesh model_path="{model}" opacity="1"/>
\t\t\t<ECMeshRenderSettings receive_decals="true"/>
\t\t\t<ECVisibilitySettingsCampaign visible_in_tactical_view="{yes}" visible_in_tactical_view_only="false"/>
\t\t\t<ECPropHeightPatch apply_height_patch="{yes}" for_camera_height_map_only="false"/>
\t\t\t<ECCampaignProperties {shown}/>
\t\t\t<ECTransform position="{three(place)}" rotation="{three(turn)}" scale="{three(size)}" pivot="0 0 0"/>
\t\t</entity>"""


def decal(number, model, matrix, place):
    """A mark on the ground, with the settings that the 24,852 of the game's own great map all share."""
    size = np.linalg.norm(matrix, axis=1)
    turn = math.degrees(math.atan2(-matrix[0, 2], matrix[0, 0]))
    three = lambda values: " ".join(f"{v:.5f}" for v in values)  # noqa: E731
    how = 'parallax_scale="0" tiling="0" normal_mode="DNM_BLEND" apply_to_terrain="true" apply_to_objects="false"'
    shown = " ".join(
        f'{name}="{str(value).lower()}"'
        for name, value in {
            "visible_inside_snow_region": True,
            "visible_outside_snow_region": True,
            "visible_inside_destruction_region": True,
            "visible_outside_destruction_region": True,
            "visible_in_shroud": False,
            "visible_in_shroud_only": False,
            "no_culling": False,
            "culture_mask": "",
        }.items()
    )
    spread = three((size[0], max(size[1], 1), size[2]))
    return f"""\t\t<entity id="7c{number:014x}">
\t\t\t<ECDecal model_path="{model}" {how} render_above_snow="false"/>
\t\t\t<ECVisibilitySettingsCampaign visible_in_tactical_view="false" visible_in_tactical_view_only="false"/>
\t\t\t<ECPropHeightPatch apply_height_patch="false" for_camera_height_map_only="false"/>
\t\t\t<ECCampaignProperties {shown}/>
\t\t\t<ECTransform position="{three(place)}" rotation="{three((0, turn, 0))}" scale="{spread}" pivot="0 0 0"/>
\t\t</entity>"""


# A waterfall, the way the game's own map builds them, read on 410 of them: the lip of the model stands 9.864 times its
# scale above its origin and the water falls towards its -z. Two models share one place, three effects stand at the lip and
# seven at the pool: (name, how far upstream, at the lip, scale, how far to the side), all in scales of the model. With two
# splashes and one mist the foot was too faint in the game ; the four splashes, the spray and the two mists were not seen yet.
FALL_MODELS = (("vfx_campaign_waterfall_test", 0.0), ("vfx_campaign_waterfall_foam_test", 0.024))
FALL_EFFECTS = (
    ("wh_main_campaign_waterfall_falling_forward", 2.619, True, 0.167, 0.0),
    ("wh_main_enviro_waterfall_splash", 0.63, True, 0.64, 0.0),
    ("wh_main_campaign_waterfall_drop", 0.0, True, 0.238, 0.0),
    ("wh3_campaign_waterfall_splashes", -0.664, False, 1.15, 0.0),
    ("wh3_campaign_waterfall_splashes", -1.5, False, 0.95, 0.0),
    ("wh3_campaign_waterfall_splashes", -0.9, False, 0.8, 0.8),
    ("wh3_campaign_waterfall_splashes", -0.9, False, 0.8, -0.8),
    ("wh_main_enviro_waterfall_splash", -1.1, False, 0.64, 0.0),
    ("wh_main_campaign_enviro_mist", -1.2, False, 2.6, 0.0),
    ("wh_main_campaign_enviro_mist", -3.29, False, 3.42, 0.0),
)


def waterfall(number, fall):
    """The entities of one waterfall."""
    scale = max(fall["demi"] * 0.76, (fall["y"] - fall["bas"]) / 17)
    turn = math.atan2(-fall["dx"], -fall["dz"])
    c, s = math.cos(turn), math.sin(turn)
    upright = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])
    out = []
    for model, higher in FALL_MODELS:
        place = [fall["x"], fall["y"] + (higher - 9.864) * scale, fall["z"]]
        out.append(entity(number + len(out), f"RigidModels/campaign/water_fall/{model}.wsmodel", upright * scale, place, False))
    for effect, upstream, lip, size, side in FALL_EFFECTS:
        x = fall["x"] - (fall["dx"] * upstream + fall["dz"] * side) * scale
        z = fall["z"] - (fall["dz"] * upstream - fall["dx"] * side) * scale
        size = f"{size * scale:.5f}"
        out.append(f"""\t\t<entity id="7c{number + len(out):014x}">
\t\t\t<ECVisibilitySettingsCampaign visible_in_tactical_view="false" visible_in_tactical_view_only="false"/>
\t\t\t<ECVFX vfx="{effect}" autoplay="true" scale="1" instance_name=""/>
\t\t\t<ECCampaignProperties visible_in_shroud="false" visible_in_shroud_only="false" culture_mask=""/>
\t\t\t<ECTransform position="{x:.5f} {fall["y" if lip else "bas"]:.5f} {z:.5f}" rotation="0.00000 {math.degrees(turn):.5f} 0.00000" scale="{size} {size} {size}" pivot="0 0 0"/>
\t\t</entity>""")
    return out


def write_layer(path, title, entities):
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        f"<!-- {title}, written by The Cartographer -->",
        '<layer version="41">',
        "\t<entities>",
        *entities,
        "\t</entities>",
        "\t<associations>",
        "\t\t<Logical/>",
        "\t\t<Transform/>",
        "\t</associations>",
        "</layer>",
        "",
    ]
    with open(path, "w", encoding="utf-8", newline="\n") as file:
        file.write("\n".join(lines))


ENTITY = re.compile(r'<entity id="[^"]*">.*?</entity>', re.S)
PLACE = re.compile(r'position="(\S+) (\S+) (\S+)" rotation="(\S+) (\S+) (\S+)" scale="(\S+) (\S+) (\S+)"')


class MapFolder:
    def __init__(self, path):
        self.path = path
        if not os.path.exists(os.path.join(path, MAP)):
            raise SystemExit(f"There is no {MAP} in {path}: this folder was not written by The Cartographer")
        with open(os.path.join(path, MAP), encoding="utf-8") as file:
            self.data = json.load(file)
        self.columns, self.rows = self.data["hexes"]
        self.unit = self.data["unit"]
        self.size = self.columns * self.unit[0], self.rows * self.unit[1]

    def picture(self, name, width, height, nearest=True):
        """One layer, brought to the size asked for."""
        image = np.array(Image.open(os.path.join(self.path, name)))
        if name == HEIGHTS:
            image = self.untouched(image).astype(np.float32) / HEIGHT_STEPS
        return pictures.resize(image, width, height, nearest)

    def untouched(self, heights):
        """The exact relief, as long as the picture beside it still says the same ; else that picture, which somebody retouched."""
        path = os.path.join(self.path, EXACT)
        if not os.path.exists(path):
            return heights
        exact = np.array(Image.open(path)).astype(int) - LOWEST
        said = heights_per_hex(exact, self.columns, self.rows)
        same = heights.shape == said.shape and np.abs(heights.astype(int) - said).max() <= 2
        return exact if same else heights

    def roads(self):
        """1 where a road passes, 4 points per hex."""
        shown = np.array(Image.open(os.path.join(self.path, ROADS)))[..., :3]
        path = os.path.join(self.path, EXACT_ROADS)
        if os.path.exists(path):
            exact = np.array(Image.open(path))
            if exact.shape == (self.rows * 4, self.columns * 4) and np.array_equal(roads_per_hex(exact), shown):
                return (exact > 0).astype(np.uint8)
        return (np.abs(self.picture(ROADS, self.columns * 4, self.rows * 4)[..., :3].astype(int) - ROAD).sum(-1) < 12).astype(
            np.uint8
        )

    def objects(self):
        """(model, matrix, place, mountain) for each object of the layer."""
        with open(os.path.join(self.path, LAYER), encoding="utf-8") as file:
            text = file.read()
        for found in ENTITY.finditer(text):
            place, model = PLACE.search(found[0]), re.search(r'<EC(?:Mesh|Decal) model_path="([^"]+)"', found[0])
            if place and model and "/water_fall/" not in model[1]:  # waterfalls are in map.json, with their river
                v = [float(q) for q in place.groups()]
                mountain = 'apply_height_patch="true"' in found[0].lower()
                yield model[1], np.diag(v[6:9]) @ rotation(*v[3:6]), np.array(v[:3]), mountain

    def water(self):
        """(name, points, triangles) of every still water: what came with the map, then the lakes painted by hand."""
        for sheet in self.data["waters"]:
            points = np.array(sheet["points"], float).reshape(-1, 3)
            yield sheet["name"], points, np.arange(len(points)).reshape(-1, 3)
        ux, uz = self.unit
        for lake in self.data["lakes"]:
            corners = []
            for row, first, last in lake["cells"]:  # cells of a quarter of a hex, line by line
                west, east = first * ux / 4, (last + 1) * ux / 4
                north, south = self.size[1] - row * uz / 4, self.size[1] - (row + 1) * uz / 4
                corners += [(west, south), (east, south), (east, north), (west, north)]
            points = np.array([(x, lake["level"], z) for x, z in corners], float).reshape(-1, 3)
            first = np.arange(0, len(points), 4)[:, None]
            yield lake["name"], points, np.concatenate([first + [0, 1, 2], first + [0, 2, 3]])


def ribbon(river, wider=1.0):
    """The sheet of water of a river: (points, triangles)."""
    centre = np.stack([river["x"], river["z"]], 1)
    along = np.gradient(centre, axis=0)
    along /= np.maximum(np.linalg.norm(along, axis=1), 1e-9)[:, None]
    side = np.stack([-along[:, 1], along[:, 0]], 1) * (np.array(river["half_width"])[:, None] * wider)
    level, count = np.array(river["y"]), len(centre)
    left, right = centre + side, centre - side
    points = np.concatenate([np.c_[left[:, 0], level, left[:, 1]], np.c_[right[:, 0], level, right[:, 1]]])
    i = np.arange(count - 1)
    return points, np.concatenate([np.stack([i, i + 1, i + count], 1), np.stack([i + 1, i + count + 1, i + count], 1)])
