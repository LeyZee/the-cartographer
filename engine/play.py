"""A map on its way to the game: what Python does, between the window and the compilers.

    python engine/play.py example hexes      the hexes, their owners, the campaign ; writes export/campaign.json and export/caime
    python engine/play.py example finish     once the compilers have worked: every file of the pack in export/files

trip.mjs calls both, and the compilers between them. A line that begins with STOP says why the map cannot go, and what to change."""

import json
import os
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # the Python of the setup never looks beside a script by itself
import numpy as np
from PIL import Image

import campaign
import finish
import game
import hexes
import map_folder as F
import prepare_render
import rock
import sea
import terry

RESOURCES = 2.5417, 2.4  # points for each hex, as on the maps of the game
RESOURCE_LIST = "dynamic_resources_database.xml"


class Trip:
    def __init__(self, name):
        maps = os.environ.get("CARTOGRAPHE_CARTES") or os.path.join(os.path.dirname(game.HERE), "maps")
        self.name, self.folder = name, os.path.join(maps, name)
        self.export = os.path.join(self.folder, "export")

    def path(self, *parts):
        return os.path.join(self.export, *parts)

    def read(self, name, otherwise=None):
        if otherwise is not None and not os.path.exists(self.path(name)):
            return otherwise
        with open(self.path(name), encoding="utf-8") as file:
            return json.load(file)

    def write(self, name, what):
        with open(self.path(name), "w", encoding="utf-8") as file:
            json.dump(what, file, ensure_ascii=False)

    def hexes(self):
        taken = rock.closed(prepare_render.Map(self.folder))
        np.save(self.path("rock.npy"), taken)
        land = hexes.Hexes(self.path("output"), taken)
        sheet, chosen = self.read("sheet.json", {}), self.read("choices.json", {})  # written by the window, just before
        prefix = chosen.get("prefix") or campaign.slug(sheet.get("name") or self.name)
        made = campaign.Campaign(land, sheet, prefix, chosen.get("lord"), campaign.peoples()).out()
        self.write("campaign.json", {**made, "picture": sheet.get("picture")})
        self._for_caime(land, made)
        self._for_atlas(land, made)
        for line in [*land.said, *made["said"]]:
            print("NOTE", line)
        rows = sum(len(r) for r in made["tables"].values())
        print(f"{len(made['towns'])} towns, {len(made['playable'])} lords to choose from, {rows} rows, {len(made['words'])} texts")

    def _for_caime(self, land, made):
        """The layers CAIME brings in, and the names behind their numbers, in the same order."""
        rules = land.map["land_rules"]
        climates = list(rules["climates"].values())
        grounds = {*hexes.GROUNDS.values(), "grassland", "plains"}
        for climate in climates:  # CAIME counts each name once: a name written twice would shift all those after it
            grounds |= {*climate["ground"].values(), *climate["ground"]}
        known = {
            "Land ground types": sorted(grounds),
            "Climates": list(dict.fromkeys([hexes.CLOSED_CLIMATE, *(c["hexes"] for c in climates)])),
            "Attritions": list(dict.fromkeys(rules["losses"].values())),
            "Land regions": [t["key"] for t in made["towns"]],
        }
        if made["seas"]:
            known["Sea regions"] = [s["key"] for s in made["seas"]]
            known["Sea ground types"] = ["sea_ocean", "sea_coast"]
        shutil.rmtree(self.path("caime"), ignore_errors=True)
        os.makedirs(self.path("caime", "layers"))
        for name, data in land.layers(known).items():
            with open(self.path("caime", "layers", name + ".hex_layer"), "wb") as file:
                file.write(data)
        # CAIME also wants the crops and the mines of the land, even if there are none, and the game's own list of them
        size = round(land.w * RESOURCES[0]), round(land.h * RESOURCES[1])
        Image.new("RGBA", size, (0, 0, 0, 0)).save(self.path("caime", "dynamic_resources.png"))
        model = os.path.join(
            game.folder(), "assembly_kit", "raw_data", "EmpireDesignData", "campaign_maps", "wh3_main_prologue_map"
        )
        shutil.copyfile(os.path.join(model, RESOURCE_LIST), self.path("caime", RESOURCE_LIST))
        self.write(os.path.join("caime", "known.json"), {"size": [land.w, land.h], **known})

    def _for_atlas(self, land, made):
        """The land as a Terry project, under the name of this campaign. Its roads and its coasts are those of the hexes, two points wide."""
        drawn = np.asarray(Image.open(self.path("output", F.ROADS)).convert("RGB"))
        bare = np.array(terry.NO_ROAD, np.uint8)
        painted = drawn[(drawn != bare).any(-1)]
        tiles = np.tile(bare, (land.h * 2 + 1, land.w * 2, 1))
        columns = (
            np.arange(land.w * 2) // 2 % 2
        )  # half a hex that no hex fills, north of the even columns and south of the odd ones
        tiles[0, columns == 0] = tiles[-1, columns == 1] = 0
        coast = {sea.SEA: terry.SEA, sea.BEACH: terry.BEACH, sea.CLIFF: terry.CLIFF}
        kinds = land.sea.tiles()
        ground = np.asarray(Image.open(self.path("output", F.GROUND)))
        pale = terry.pale_roads(land.road, ground) if ground.shape == (land.h * 8, land.w * 8) else np.zeros_like(land.road)
        for row, column in zip(*np.nonzero(land.road | (kinds > 0)), strict=True):
            top = row * 2 + (1 if column % 2 == 0 else 0)  # the odd columns stand half a hex further north
            road = land.road[row, column] and kinds[row, column] in (0, sea.BEACH)  # a road goes over a beach, not over a cliff
            colour = (
                (terry.PALE_ROAD if pale[row, column] else painted[0] if len(painted) else terry.ROAD)
                if road
                else coast[kinds[row, column]]
            )
            tiles[top : top + 2, column * 2 : column * 2 + 2] = colour
        packs = game.Packs()
        shutil.rmtree(self.path("terry"), ignore_errors=True)
        light, river = packs.read("weather/campaign/combi/default.environment"), packs.read(terry.RIVER_MODEL)
        project = terry.Project(self.path("output"), self.path("terry"), made["map"], terry.grounds(packs), river, light)
        project.write(tiles)

    def finish(self):
        made = self.read("campaign.json")
        work = finish.Finish(self.export, self.path("files"), made, game.Packs())
        count = work.compiled(self.path("compiled"))
        land = hexes.Hexes(self.path("output"), np.load(self.path("rock.npy")))
        work.shared()
        work.battles()
        work.pictures(work.lookups(land.whose()), made.get("picture"))
        work.water()
        work.sea_colour()
        work.lights()
        work.scripts()
        print(f"{count} files from the compilers, and the last ones laid beside them")


def main():
    if len(sys.argv) != 3 or sys.argv[2] not in ("hexes", "finish"):
        sys.exit(__doc__)
    try:
        getattr(Trip(sys.argv[1]), sys.argv[2])()
    except hexes.Stop as problem:
        sys.exit(f"STOP {problem}")


if __name__ == "__main__":
    game.run(main)
