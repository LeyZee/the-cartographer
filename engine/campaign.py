"""The campaign of a map, in the words of the game: its tables, the names it shows, the start of every faction, its scripts.

    python engine/play.py example hexes          writes it in maps/<name>/export/campaign.json

Every row is copied from a row of Immortal Empires, read in the Assembly Kit of this computer, then changed where our map differs:
a town starts like a town of the same people and rank, a lord like himself. Nothing here replaces a line of the game: each key bears
the prefix of the mod, and each number is taken in a block of its own.

campaign.json: {campaign, map, prefix, lord, playable, tables: {table: rows}, start: {table: rows}, words: {key: text},
files: {path: text}, towns, said}. tables, words and files go into the mod.
start is only there for the game to compute the start of the campaign, once."""

import functools
import html
import os
import re
import zlib

import battles
import game
import hexes
import map_folder as F
import numpy as np
from PIL import Image

THEIRS = "wh3_main_combi"
NEVER = re.compile("rebel|separatist|_qb|invasion|intervention")  # never the holder of a town
CROWDED = 25  # hexes that each town already held is worth, when a town looks for a master
EDGE = 12  # hexes under the dark fog of the edge: nobody starts there
# table: the column that names the campaign. Every row of Immortal Empires is taken for ours
AS_THEIRS = {
    "campaigns_campaign_variables_junctions": "campaign_name",
    "resources_to_campaign_junctions": "campaign",
    "campaign_difficulty_handicap_effects": "optional_campaign_key",
    "campaign_to_agent_subtypes": "campaign_type",
    "character_experience_skill_tiers": "optional_campaign_key",
    "cai_variables_overides": "campaign_key",
}
NOBODY = "{} is a ruin that nobody on your map could raise again: give it, or another one, to one more people."
NO_START = "The game has no start of its own for any faction: was the Assembly Kit updated?"


class Stop(hexes.Stop):
    pass


@functools.lru_cache(None)
def kit(name):
    """The rows of a table of the Assembly Kit, texts of the game included. Nothing for a table that this kit does not have."""
    path = os.path.join(game.folder() or "", "assembly_kit", "raw_data", "db")
    if not os.path.isdir(path):
        raise game.Missing("The Assembly Kit is not installed: get it from Steam, under Tools.")
    if not os.path.exists(os.path.join(path, name + ".xml")):
        return []
    with open(os.path.join(path, name + ".xml"), encoding="utf-8-sig") as file:
        rows = re.findall(rf"<{name} [^>]*>(.*?)</{name}>", file.read(), re.S)
    return [{k: html.unescape(v) for k, v in re.findall(r"<(\w+)(?: [^>]*)?>([^<]*)</\1>", row)} for row in rows]


def slug(text, taken=()):
    import unicodedata

    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    base = re.sub("[^a-z0-9]+", "_", plain).strip("_") or "place"
    out, n = base, 2
    while out in taken:
        out, n = f"{base}_{n}", n + 1
    return out


def ruin(text):
    return (text or "").strip().lower() in ("ruin", "ruins")


class Campaign:
    def __init__(self, land, sheet, prefix, lord=None, peoples=None, table=kit):
        """land: the Hexes of the map. sheet: the campaign sheet as the window fills it. lord: the faction to open with.
        peoples: {letters: how the names of their towns begin}"""
        self.land, self.sheet, self.table, self.peoples = land, sheet, table, peoples or {}
        self.prefix, self.key, self.map = prefix, f"{prefix}_campaign", f"{prefix}_map"
        self.said, self.tables, self.start, self.words, self.files = [], {}, {}, {}, {}
        # a block of a thousand numbers for each mod, far from those of the game
        self.block = 1_200_000_000 + zlib.crc32(prefix.encode()) % 400_000 * 1000
        self.used = 0
        self._places()
        self._who(lord)
        self._map()
        self._battles()
        self._rules()
        self._begin()
        self._pages()
        self._scripts()

    # ---- small tools
    def rows(self, name, **wanted):
        return [r for r in self.table(name) if all(r.get(k) == v for k, v in wanted.items())]

    def number(self):
        self.used += 1
        if self.used > 999:
            self.block, self.used = self.block + 1000, 1
        return str(self.block + self.used)

    def add(self, name, row):
        self.tables.setdefault(name, []).append(row)

    def begin(self, name, row):
        self.start.setdefault(name, []).append(row)

    def say(self, key, text):
        if str(text or "").strip():
            self.words[key] = re.sub(r"\s*\n\s*", r"\\n", str(text).strip())

    # ---- towns, provinces, and whose they are
    def _places(self):
        of = {r["town"]: r for r in self.land.map["regions"] if r.get("town")}
        self.towns, provinces, taken = [], {}, set()
        shown = {
            r["key"]: r.get("screen_name") for r in self.rows("factions")
        }  # the window writes the key of a faction of the game
        for number, town in enumerate(self.land.towns, 1):
            region = of.get(town["name"]) or of.get(town.get("english")) or {}
            name = town.get("english") or town["name"]
            owner = region.get("owner") if region else town.get("land")
            lands = name if ruin(owner) or not owner else shown.get(owner) or owner
            province = region.get("province") or "Lands of " + re.sub("^The ", "the ", lands)
            if province not in provinces:
                provinces[province] = slug(province, provinces.values())
            key = slug(name, taken)
            taken.add(key)
            self.towns.append(
                {
                    "number": number,
                    "name": name,
                    "key": f"{self.prefix}_region_{key}",
                    "land": region.get("name") or name,
                    "owner": owner or "",
                    "faction": region.get("faction") or "",
                    "province": province,
                    "capital": bool(region.get("capital")),
                    "great": town.get("rank") != "mineure",
                    "prefab": town.get("prefab") or "",
                    "port": number in self.land.sea.quays,
                    "climate": self._climate(number),
                    "rgb": region.get("rgb") or colour(number),
                    "hex": self.land.hex_at(town["x"], town["z"]),
                }
            )
        self.provinces = {name: f"{self.prefix}_province_{key}" for name, key in provinces.items()}
        for province in provinces:  # one capital in each, and only one: the game leaves at the start without it
            inside = [t for t in self.towns if t["province"] == province]
            chosen = next((t for t in inside if t["capital"]), None) or next((t for t in inside if t["great"]), inside[0])
            for town in inside:
                town["capital"] = town is chosen
        used = {tuple(t["rgb"]) for t in self.towns}
        self.seas = []  # nobody holds them: a name, a colour of deep water that no land has, and their hexes
        for number, name in enumerate(self.land.sea.names, 1):
            rgb = [12, 40 + number * 7 % 200, 120 + number * 13 % 130]
            while tuple(rgb) in used:
                rgb[0] += 1
            used.add(tuple(rgb))
            key = slug(name, taken)
            taken.add(key)
            self.seas.append({"key": f"{self.prefix}_sea_{key}", "name": name, "rgb": rgb})

    def _climate(self, number):
        """The climate of a town, the one its people likes or hates: that of most of its land."""
        known = self.land.map.get("land_rules", {}).get("climates", {})
        path = os.path.join(self.land.folder, F.CLIMATES)
        if not known or not os.path.exists(path):
            return "climate_temperate"
        painted = np.asarray(Image.open(path))[(self.land.region == number) & self.land.open]
        most = np.bincount(painted[painted > 0], minlength=1).argmax() if painted.size else 0
        return known.get(str(most), {}).get("town") or "climate_temperate"

    def _people(self, faction="", prefab=""):
        """The three letters of a people: those of the faction, by its subculture then its key ; else of the town that was drawn."""
        family = next((r.get("subculture", "") for r in self.rows("factions", key=faction)), "") if faction else ""
        for text in (family, faction):
            for word in text.split("_"):
                if word in self.peoples:
                    return word
        found = [(len(w), people) for people, begins in self.peoples.items() for w in begins if w and prefab.startswith(w)]
        return max(found)[1] if found else "brt"

    def _who(self, lord):
        """Who holds each town. A name the game does not know, or no name at all, goes to a free faction of the same people."""
        starts = {r["ID"]: r for r in self.rows("start_pos_factions", campaign=THEIRS)}
        lead = {r["faction"] for r in self.rows("start_pos_characters", Type="general")}
        self.theirs = {r["faction"]: r for i, r in starts.items() if i in lead}
        if not self.theirs:
            raise Stop(NO_START)
        names = {r.get("screen_name", "").lower(): r["key"] for r in self.rows("factions") if r["key"] in self.theirs}
        self.shown = {r["key"]: r.get("screen_name") or r["key"] for r in self.rows("factions")}

        def asked(town):
            return next((k for k in (town["faction"], names.get(town["owner"].lower()), town["owner"]) if k in self.theirs), None)

        busy = {asked(t) for t in self.towns} - {None}
        instead, nobody, self.holds, self.ruins = {}, [], {}, []
        for town in sorted(self.towns, key=lambda t: not t["great"]):
            if ruin(town["owner"]):
                self.ruins.append(town)
                continue
            faction = asked(town)
            if not faction:
                people, name = self._people(town["faction"], town["prefab"]), town["owner"]
                faction = instead.get(name) or self._free(people, busy) or self._near(town, people)
                if not faction:
                    self.ruins.append(town)
                    self.said.append(f"No faction of its people is free to hold {town['name']}: it starts as a ruin.")
                    continue
                busy.add(faction)
                if name and name not in instead:
                    instead[name] = faction
                    self.said.append(f"{name} is not a faction of the game: {self.shown[faction]} plays it.")
                elif not name:
                    nobody.append(town["name"])
            town["holder"] = faction
            self.holds.setdefault(faction, []).append(town)
        if nobody:
            who = nobody[0] if len(nobody) == 1 else f"{len(nobody)} towns"
            self.said.append(
                f"Nobody was named for {who}: factions of the same people hold {'it' if len(nobody) == 1 else 'them'}."
            )
        for towns in self.holds.values():  # the seat first: the province's capital, the great town
            towns.sort(key=lambda t: (not t["great"], not t["capital"], t["number"]))
        self._homeless()
        if not self.holds:
            raise Stop("Every town of this map is a ruin: give one of them to somebody.")
        for town in self.towns:
            town["people"] = self._people(town.get("holder", ""), town["prefab"])
        self._lords(lord)

    @functools.cached_property
    def census(self):
        """The towns of the game as it begins, by the people that holds them, harbours apart. A town that borrows the pieces of
        another people stops the game when it loads."""
        family = {r["key"]: r.get("subculture", "") for r in self.rows("factions")}
        holders = {r["ID"]: family.get(r["faction"], "") for r in self.rows("start_pos_factions", campaign=THEIRS)}
        slots, found = {}, {}
        for row in self.rows("start_pos_region_slot_templates", campaign=THEIRS):
            slots.setdefault(row["region"], []).append(row)
        places = {r["region"]: r for r in self.rows("start_pos_settlements")}
        for region in self.rows("start_pos_regions", campaign=THEIRS):
            place, holder = places.get(region["id"]), region.get("owning_faction")
            kinds = {r["slot_type"]: r["slot_template"] for r in slots.get(region["region"], [])}
            if not (place and holder and kinds.get("primary")):
                continue
            quay = place["port_building"]
            if bool(quay) == ("port" in kinds) and "_ruin" not in quay:
                model = region, place, slots[region["region"]], kinds["primary"]
                found.setdefault((holders.get(holder, ""), bool(quay)), []).append(model)
        return found

    @functools.cached_property
    def landed(self):
        """The factions that hold at least one town as the game begins. The others are hordes, and a town given to one stops the game."""
        name = {r["ID"]: r["faction"] for r in self.rows("start_pos_factions", campaign=THEIRS)}
        return {name.get(r.get("owning_faction")) for r in self.rows("start_pos_regions", campaign=THEIRS)} - {None}

    def _family(self, faction):
        return next((r.get("subculture", "") for r in self.rows("factions", key=faction)), "")

    def _homeless(self):
        """Some hold no town as the game begins, like the Beastmen or Archaon, and some no harbour: theirs is a ruin, and they stand by."""
        self.roams = {}
        for faction, towns in list(self.holds.items()):
            horde = faction not in self.landed
            lost = [t for t in towns if horde or not self._akin(faction, bool(t["port"]))]
            if not lost:
                continue
            for town in lost:
                del town["holder"]
                self.ruins.append(town)
            self.holds[faction] = [t for t in towns if t not in lost]
            if not self.holds[faction]:
                self.roams[faction] = towns[0]
                del self.holds[faction]
            what = "town" if horde or not self._akin(faction, False) else "harbour"
            names = ", ".join(t["name"] for t in lost)
            self.said.append(f"{self.shown[faction]} holds no {what} as the game begins. In ruins at first: {names}.")

    def _free(self, people, busy):
        """A faction of this people that holds nothing here. The first one of each people is one that the menu can show, so that a
        map where nobody was named already gives a choice of lords. The game knows best those it began with."""
        free = [k for k in self.theirs if f"_{people}_" in k and not NEVER.search(k) and k not in busy]
        shown = any(self.theirs[k].get("playable") == "1" for k in self.holds if f"_{people}_" in k)

        def rank(k):
            unseen = not shown and self.theirs[k].get("playable") != "1"
            return k not in self.landed, unseen, not k.startswith("wh_main_"), "_main_" not in k, len(k), k

        return min(free, key=rank, default=None)

    def _near(self, town, people):
        """A neighbour of the same people, when nobody is free: the nearest, or the next one when the nearest already holds a lot."""

        def price(faction):
            away = min(np.hypot(t["hex"][0] - town["hex"][0], t["hex"][1] - town["hex"][1]) for t in self.holds[faction])
            return away + CROWDED * (len(self.holds[faction]) - 1)

        same = sorted(k for k in self.holds if f"_{people}_" in k)
        return min(same, key=price, default=None)

    def _lords(self, lord):
        cards = {q["key"]: q for q in self.sheet.get("lords", [])}
        can = [k for k in (*self.holds, *self.roams) if self.theirs[k].get("playable") == "1"]
        if not can:
            raise Stop("The menu of the game can show no faction of this map: give a town to one it knows, like Bretonnia.")
        self.playable = [k for k in can if cards.get(k, {}).get("shown", True)] or can
        first = [k for k in self.playable if cards.get(k, {}).get("first")]
        largest = max(self.playable, key=lambda k: len(self.holds.get(k, ())))
        self.lord = lord if lord in self.playable else (first or [largest])[0]
        self.pages = {k: cards[k].get("page") or {} for k in self.playable if k in cards}

    # ---- the map, for the game
    def _map(self):
        name, text = self.sheet.get("name") or "My map", self.sheet.get("text") or ""
        wide, high = round(self.land.w * F.UX, 3), round((self.land.h + 0.5) * F.UZ, 3)
        campaign = self.rows("campaigns", campaign_name=THEIRS)[0]
        area = self.rows("campaign_map_playable_areas", campaign_key=THEIRS)[0]
        index = str(self.block)
        menu = {"onscreen_name": name, "description": text, "bullet_list": "", "mask": "", "available_for_mp": "0"}
        self.add(
            "campaigns",
            {
                **campaign,
                **menu,
                "campaign_name": self.key,
                "map_name": self.map,
                "display_location": self.map,
                "terrain_location": self.map,
                "script_path": f"script/campaign/{self.key}",
                "battle_path": self.map,
                "mp_sort_order": "0",
            },
        )
        across = 518
        self.add(
            "campaign_map_playable_areas",
            {
                **area,
                "mapname": self.map,
                "campaign_key": self.key,
                "terrain_folder": f"terrain/battles/{self.map}/",
                "index": index,
                "minx": "0",
                "miny": "0",
                "maxx": str(wide),
                "maxy": str(high),
                "sea_trade": area.get("sea_trade", "1") if self.land.sea.quays else "0",
                "onscreen_name": name,
                "onscreen_description": text,
                "map_file": f"{self.map}.png",
                "radar_file": f"{self.map}_minimap.png",
                "overlay_file": f"{self.key}_lookup.tga",
                "minimap_lookup_file": f"{self.key}_lookup_minimap.tga",
                "campaign_overlay_lookup": f"{self.key}_lookup.dds",
                "campaign_overlay_map": f"{self.map}.dds",
                "campaign_overlay_map_text": f"{self.map}_text.dds",
                "frontend_image": f"ui/frontend UI/campaign_images/{self.key}.png",
                "preview_width": str(across),
                "preview_height": str(round(across * high / wide)),
                "preview_border": "0",
                "is_available_in_custom_battle": "0",
                "is_mpc_available": "0",
                "sort_order": "0",
                "video": "",
            },
        )
        self.say(f"campaigns_onscreen_name_{self.key}", name)
        self.say(f"campaigns_description_{self.key}", text)
        self.say(f"campaign_map_playable_areas_onscreen_name_{index}", name)
        self.say(f"campaign_map_playable_areas_onscreen_description_{index}", text)
        bounds = self.rows("campaign_camera_map_bounds", campaign=THEIRS)[0]
        limits = {"min_x": "0", "min_y": "0", "max_x": str(int(wide)), "max_y": str(int(high))}
        self.add("campaign_camera_map_bounds", {**bounds, "campaign": self.key, **limits})
        road = {"campaign": self.key, "key": f"{self.prefix}_road", "movement_cost": "80", "threshold": "0"}
        self.add("campaign_map_roads", {**road, "turns_required_to_downgrade_from": "1", "turns_required_to_upgrade_to": "1"})
        for name, key in self.provinces.items():
            self.add("provinces", {"key": key, "onscreen": name})
            self.say(f"provinces_onscreen_{key}", name)
        for town in self.towns:
            key, colours = town["key"], dict(zip("rgb", map(str, town["rgb"]), strict=True))
            region = {"key": key, "onscreen": town["land"], "battle_name": town["name"], **colours, "in_encyclopedia": "0"}
            more = {"owner_bundle": "", "is_sea": "0", "faction_swapping_id": "emp", "hidden_settlement_override": "0"}
            self.add("regions", {**region, **more, "terrain_patch_area": ""})
            self.say(f"regions_onscreen_{key}", town["land"])
            self.say(f"regions_battle_name_{key}", town["name"])
            self.add("campaign_map_regions", {"campaign_map": self.map, "region": key})
            place = {"settlement_id": f"settlement:{key}", "climate_type": town["climate"]}
            self.add("campaign_map_settlements", {**place, "citybar_height_offset": "0", "rotation": "0"})
            capital = "1" if town["capital"] else "0"
            self.add(
                "region_to_province_junctions", {"region": key, "province": self.provinces[town["province"]], "is_capital": capital}
            )

        for sea in self.seas:
            colours = dict(zip("rgb", map(str, sea["rgb"]), strict=True))
            region = {"key": sea["key"], "onscreen": sea["name"], "battle_name": sea["name"], **colours, "in_encyclopedia": "0"}
            more = {"owner_bundle": "", "is_sea": "1", "faction_swapping_id": "emp", "hidden_settlement_override": "0"}
            self.add("regions", {**region, **more, "terrain_patch_area": ""})
            self.say(f"regions_onscreen_{sea['key']}", sea["name"])
            self.say(f"regions_battle_name_{sea['key']}", sea["name"])
            self.add("campaign_map_regions", {"campaign_map": self.map, "region": sea["key"]})

    def _battles(self):
        """Which battlefields open where: the lines of the great map for the zones that were painted here."""
        used = set()
        for end in battles.ENDS:
            path = os.path.join(self.land.folder, "battles", f"blm_catchment_override{end}.png")
            if os.path.exists(path):
                used |= {colour for _, colour in Image.open(path).convert("RGB").getcolors(1 << 24)}
        table = "battle_catchment_override_battle_mappings"
        theirs = self.rows(table, battle_path=self.rows("campaigns", campaign_name=THEIRS)[0]["battle_path"])
        lines, lost = battles.rows(theirs, self.rows("battle_catchment_override_areas"), self.map, used)
        for line in lines:
            self.add(table, line)
        if lost:
            self.said.append(f"{len(lost)} colours of the battlefields are not known by the game: it chooses there by itself.")

    def _rules(self):
        """The rules of Immortal Empires, for our campaign too: without them the game has no ranks, no traders, no fame."""
        for name, column in AS_THEIRS.items():
            for row in self.rows(name, **{column: THEIRS}):
                if name != "campaigns_campaign_variables_junctions" or "vortex" not in row["variable_key"]:
                    self.add(name, {**row, column: self.key})
        levels = {r["key"]: self.number() for r in self.rows("fame_levels", campaign=THEIRS)}
        for row in self.rows("fame_levels", campaign=THEIRS):
            self.add("fame_levels", {**row, "campaign": self.key, "key": levels[row["key"]]})
        for row in self.rows("fame_level_agent_record_junctions"):
            if row["fame_level"] in levels:
                self.add("fame_level_agent_record_junctions", {**row, "fame_level": levels[row["fame_level"]]})
        group = "wh3_main_corruption_campaigns"  # the campaigns where the land takes the colour of its corruption
        member = f"{group}_{self.key}"
        self.add("campaign_group_members", {"id": member, "group": group, "priority": "0"})
        self.add("campaign_group_member_criteria_campaigns", {"member": member, "campaign": self.key})

    # ---- the first turn
    @functools.cached_property
    def fallen(self):
        """A town of the game, and what it looks like in ruins: the ruin is a level of the same building."""
        levels = self.rows("building_levels")
        ruins = {r["chain"]: r["level_name"] for r in levels if r["level_name"].endswith("_ruin")}
        return {r["level_name"]: ruins[r["chain"]] for r in levels if r["chain"] in ruins}

    @functools.cached_property
    def reserved(self):
        """The towns that the game builds for one faction and no other: {the building in its towns: the factions}. The Tiger
        Warriors have theirs, and the game stops as it loads when they start with a town of common Cathay."""
        chain = {r["level_name"]: r["chain"] for r in self.rows("building_levels")}
        given = {}
        for row in self.rows("building_chain_availabilities"):
            given.setdefault(row["set_id"], set()).add(row.get("faction"))
        given = {k: who for k, who in given.items() if all(who)}  # a line without a faction opens it to a whole people
        theirs = {}
        for row in self.rows("building_chain_availability_sets"):
            if row["id"] in given and "_settlement" in row["building_chain"] and "special" not in row["building_chain"]:
                theirs.setdefault(row["building_chain"], set()).update(given[row["id"]])
        shared = {r["building_chain"] for r in self.rows("building_chain_availability_sets") if r["id"] not in given}
        return {level: theirs[c] for level, c in chain.items() if c in theirs and c not in shared}

    def _akin(self, faction, port):
        """The towns of the game that this faction may copy: those of its people. A faction with kinds of towns of its own, like
        Dechala, copies only its own, and nobody else copies them."""
        models = self.census.get((self._family(faction), port), [])
        name = {r["ID"]: r["faction"] for r in self.rows("start_pos_factions", campaign=THEIRS)}
        mine = [m for m in models if faction in self.reserved.get(m[1]["primary_building"], ())]
        if mine:
            return mine
        models = [m for m in models if m[1]["primary_building"] not in self.reserved]
        kinds = {}
        for region, place, *_ in models:
            kinds.setdefault(name[region["owning_faction"]], set()).add(place.get("settlement_type", ""))
        common = max((k for ks in kinds.values() for k in ks), key=lambda k: sum(k in ks for ks in kinds.values()), default="")
        apart = {f for f, ks in kinds.items() if common not in ks}
        if faction in apart:
            return [m for m in models if name[m[0]["owning_faction"]] == faction]
        return [m for m in models if name[m[0]["owning_faction"]] not in apart]

    def _models(self):
        """For each town, the town of the game it starts like: its people, its rank, a harbour for a harbour. A ruin too comes from
        a people of this campaign: when nobody there can raise it again, the game stops as it loads."""
        here = (*self.holds, *self.roams)
        for town in self.towns:
            port, own = bool(town["port"]), f"_{town['people']}_settlement_"
            if town.get("holder"):
                same = self._akin(town["holder"], port)
            else:
                alike = [m for f in here for m in self._akin(f, port) if m[1]["primary_building"] in self.fallen]
                alike = [m for m in alike if not port or m[1]["port_building"] in self.fallen]
                if not alike:
                    raise Stop(NOBODY.format(town["name"]))
                same = [m for m in alike if own in m[1]["primary_building"]]
                same = same or [m for m in alike if "_brt_settlement_" in m[1]["primary_building"]] or alike
            if not same:
                raise Stop(NO_START)
            rank = "major" if town["great"] else "minor"
            plain = f"wh3_dlc27_human_{rank}_primary_port" if town["port"] else f"wh_main_human_{rank}_primary"
            yield town, min(same, key=lambda m: self._far(m, town["great"], plain))

    @staticmethod
    def _far(model, great, plain):
        """How far a town of the game is from a plain one of this rank: nobody wants the wonders of another town."""
        region, place, slots, primary = model
        wonder = "special" in place["port_building"] or any("special" in s["slot_template"] for s in slots)
        return ("_major" in place["primary_building"]) != great, primary != plain, wonder, region["region"]

    def _begin(self):
        calendar = self.rows("start_pos_calendars", campaign=THEIRS)[0]
        self.begin("start_pos_calendars", {**calendar, "campaign": self.key})
        models = {town["key"]: model for town, model in self._models()}
        for faction, towns in (*self.holds.items(), *((k, [t]) for k, t in self.roams.items())):
            page, number, row = self.pages.get(faction, {}), self.number(), self.theirs[faction]
            gold = page.get("gold")
            fresh = {**row, "ID": number, "campaign": self.key, "playable": "1" if faction in self.playable else "0"}
            fresh["treasury"] = str(gold) if gold is not None else row["treasury"]
            if "text" in page.get("yours", []):
                fresh["description"] = page["text"]
            self.begin("start_pos_factions", fresh)
            if faction in self.playable:
                self.say(f"start_pos_factions_description_{number}", fresh.get("description"))
                self.say(f"start_pos_factions_long_description_{number}", fresh.get("long_description"))
            seats = {
                town["key"]: self._town(town, models[town["key"]], number, town is towns[0]) for town in towns if town.get("holder")
            }
            self._leader(faction, row["ID"], number, towns[0], seats)
        for town in self.ruins:
            self._town(town, models[town["key"]], "", False)
        self._rebels()

    def _town(self, town, model, holder, seat):
        region, place, slots, _ = model
        number, own = self.number(), self.number()
        clean = {"rebel_faction_name": "", "long_description": "", "faction_capital": "1" if seat else "0"}
        self.begin(
            "start_pos_regions",
            {**region, **clean, "id": number, "region": town["key"], "campaign": self.key, "owning_faction": holder},
        )
        building, quay = place["primary_building"], place["port_building"]
        if not holder:
            building, quay = self.fallen[building], self.fallen.get(quay, "")
        empty = {f"building{n}": "" for n in range(1, 6)}
        names = {"settlement_id": f"settlement:{town['key']}", "region": number, "id": own, "onscreen_name": town["name"]}
        # the banner over the town, and the messages. The game asks for it by the number of the region, not by that of the town
        self.say(f"start_pos_settlements_onscreen_name_settlement:{town['key']}{number}", town["name"])
        self.begin(
            "start_pos_settlements",
            {**place, **empty, **names, "primary_building": building, "port_building": quay, "primary_display_building": ""},
        )
        for slot in slots:
            self.begin(
                "start_pos_region_slot_templates", {**slot, "id": self.number(), "campaign": self.key, "region": town["key"]}
            )
        return own

    def _leader(self, faction, theirs, number, seat, seats):
        """The leader of the faction with the army he has in Immortal Empires: where he was placed, else near his town."""
        generals = self.rows("start_pos_characters", faction=theirs, Type="general")
        leader = min(generals, key=lambda c: c["ministerial_position"] != "faction_leader")
        placed = [a for a in self.land.map["armies"] if a.get("kind", "start") == "start" and self._is(a.get("faction"), faction)]
        own, place = self.number(), {"startx": "0", "starty": "0"}
        if not placed and int(leader["startx"] or 0) == 0 and seat["key"] in seats:  # he starts inside his town, there too
            self.begin("start_pos_character_to_settlements", {"character": own, "settlement": seats[seat["key"]], "unique": "0"})
        else:
            column, row = self._ground(seat, placed[0]["hex"] if placed else None)
            place = {"startx": str(column), "starty": str(self.land.h - 1 - row)}
        self.begin("start_pos_characters", {**leader, **place, "ID": own, "faction": number})
        for unit in self.rows("start_pos_land_units", general=leader["ID"]):
            self.begin("start_pos_land_units", {**unit, "id": self.number(), "general": own})
        for option in self.rows("start_pos_starting_general_options", general=leader["ID"]):
            face = self._face(faction, option["frontend_faction_leader"])
            fresh = {**option, "id": self.number(), "general": own, "frontend_faction_leader": face}
            self.begin("start_pos_starting_general_options", fresh)

    def _is(self, written, faction):
        return bool(written) and (written == faction or written.lower() == self.shown.get(faction, "").lower())

    def _ground(self, town, wanted):
        """Open ground for an army: the place that was chosen, or the nearest, out of the towns and out of the fog of the edge."""
        land = self.land
        free = land.open & (land.town == 0) & (land.sprawl == 0) & ~land.river
        rows, columns = np.nonzero(free)
        inside = (columns >= EDGE) & (columns < land.w - EDGE) & (rows >= EDGE) & (rows < land.h - EDGE)
        if inside.any():
            rows, columns = rows[inside], columns[inside]
        if wanted is None:  # in front of the town rather than behind it: the camera looks north
            column, row = town["hex"]
            mine = land.region[rows, columns] == town["number"]
            if mine.any():
                rows, columns = rows[mine], columns[mine]
            far = np.hypot((columns - column) * 0.866, rows - row)
            cost = np.where(far < 4, 1e6, far) + 1.5 * np.maximum(row - rows, 0) - 1.5 * land.road[rows, columns]
        else:
            cost = np.hypot((columns - wanted[0]) * 0.866, rows - wanted[1])
        cost = cost + np.where([(int(c), int(r)) in self.taken for c, r in zip(columns, rows, strict=True)], 1e9, 0)
        if not len(cost) or cost.min() >= 1e9:
            raise Stop(
                "No open ground is left near {} (hex {}, {}) for its lord: clear some land around it.".format(
                    town["name"], *town["hex"]
                )
            )
        best = int(cost.argmin())
        column, row = int(columns[best]), int(rows[best])
        self.taken |= {(column, row), *land.around((column, row))}
        return column, row

    taken = frozenset()

    def _rebels(self):
        """Who rises in each region: somebody of this campaign, or one of the game's own rebels. The game leaves otherwise."""
        family = {r["key"]: r.get("subculture", "") for r in self.rows("factions")}
        rebels = {}
        for row in self.rows("factions", is_rebel="1"):
            if row["key"].endswith("_rebels") and "labourer" not in row["key"] and "marienburg" not in row["key"]:
                rebels.setdefault(row["subculture"], row["key"])
        here = {r["ID"]: r["faction"] for r in self.start["start_pos_factions"]}
        for region in self.start["start_pos_regions"]:
            holder = here.get(region["owning_faction"])
            if holder:
                region["cultural_originator"] = family.get(holder) or region["cultural_originator"]
            if region["rebel_faction"] not in here.values() or region["rebel_faction"] == holder:
                people = family.get(holder) or region["cultural_originator"]
                region["rebel_faction"] = rebels.get(people) or next(iter(rebels.values()), region["rebel_faction"])

    # ---- what the player reads
    def _face(self, faction, face):
        """The card of a lord in the menu. His own is kept ; where the author wrote something, a copy under our name bears it."""
        page = self.pages.get(faction, {})
        yours = [k for k in ("text", "tale", "level") if k in page.get("yours", [])]
        card = next(iter(self.rows("frontend_faction_leaders", key=face)), None)
        if not card:
            return face
        # the game opens on the people whose lord is marked easy, and puts the laurel of a good first choice on him: one, always
        starred = [k for k in self.playable if "star" in self.pages.get(k, {}).get("yours", [])]
        level = "easy" if faction == (starred or [self.lord])[0] else "normal"
        if not yours and (card.get("difficulty") == "easy") == (level == "easy"):
            return face
        own = f"{self.prefix}_{slug(faction)}_leader"
        texts = {
            c: f"{{{{tr:frontend_faction_leaders_{c}_{face}}}}}" for c in card if c in LEADER_WORDS
        }  # his own, in any language
        if "text" in yours or "level" in yours:  # the menu of the game shows no level: his presentation says it
            start = STARTS.get(page.get("level")) if "level" in yours else ""
            for told in ("frontend_description", "localised_description"):  # the menu reads the first one
                texts[told] = "\n\n".join(q for q in (page["text"] if "text" in yours else texts.get(told, ""), start) if q)
        if "tale" in yours:
            texts["loading_screen_text"] = page["tale"]
        self.add("frontend_faction_leaders", {**card, "difficulty": level, "key": own, **texts})
        for column, text in texts.items():
            self.say(f"frontend_faction_leaders_{column}_{own}", text)
        for party in self.rows("political_parties_frontend_leaders_junctions", frontend_leader=face):
            self.add("political_parties_frontend_leaders_junctions", {**party, "frontend_leader": own})
        for effect in self.rows("frontend_faction_effect_groups", faction_leader=face):
            if effect.get("campaign") in ("", THEIRS):
                ours = {"faction_leader": own, "campaign": self.key if effect.get("campaign") else ""}
                self.add("frontend_faction_effect_groups", {**effect, **ours})
        return own

    def _pages(self):
        """The first message of each lord: its two texts, which the script shows on turn one."""
        self.letters = {}
        for faction in self.playable:
            page = self.pages.get(faction, {})
            if page.get("hello"):
                key = f"{self.prefix}_letter_{slug(faction)}"
                self.letters[faction] = key
                self.say(f"event_feed_strings_text_{key}_title", page.get("title") or self.sheet.get("name"))
                self.say(f"event_feed_strings_text_{key}_name", self.sheet.get("name") or "My map")
                self.say(f"event_feed_strings_text_{key}_text", page["hello"])

    def _scripts(self):
        here = f"script/campaign/{self.key}"
        self.files[f"{here}/scripting.lua"] = OPENING
        won = self.sheet.get("victory") or {}
        total = len(self.towns)
        long_ = max(1, min(int(won.get("long") or total), total))
        short = max(1, min(int(won.get("short") or -(-total // 2)), long_))
        keys = [t["key"] for t in self.towns]
        land = ",\n".join("\t" + ", ".join(f'"{k}"' for k in keys[i : i + 3]) for i in range(0, total, 3))
        text = VICTORIES.replace("@LAND", land).replace("@SHORT", str(short)).replace("@LONG", str(long_))
        self.files[f"{here}/mod/{self.prefix}_victories.lua"] = text
        self.files[f"{here}/mod/{self.prefix}_corruption.lua"] = CORRUPTION
        self.files[f"script/frontend/mod/{self.prefix}_menu.lua"] = MENU
        if self.letters:
            lines = ",\n".join(f'\t["{faction}"] = "{key}"' for faction, key in self.letters.items())
            self.files[f"{here}/mod/{self.prefix}_letters.lua"] = LETTERS.replace("@LETTERS", lines)

    def out(self):
        names = {"campaign": self.key, "map": self.map, "prefix": self.prefix, "lord": self.lord, "playable": self.playable}
        parts = {"tables": self.tables, "start": self.start, "words": self.words, "files": self.files}
        towns = [{k: t.get(k) for k in ("key", "name", "hex", "rgb", "holder", "people", "capital")} for t in self.towns]
        return {**names, **parts, "towns": towns, "seas": self.seas, "said": self.said}


STARTS = {"easy": "An easy start.", "hard": "A hard start."}
# the texts of a lord's card, as the kit and the words of the game call them
LEADER_WORDS = ("frontend_description", "localised_description", "localised_action_points", "loading_screen_text")

OPENING = """-- The start of this campaign, written by The Cartographer.
load_script_libraries();

cm:set_campaign_name(get_folder_name_and_shortform());
cm:require_path_to_campaign_folder();

-- three panels of the game read this name on the first tick
uim = cm:get_campaign_ui_manager();

-- as the game does in its own campaigns: never open on the map seen from afar
core:add_ui_created_callback(function() cm:set_camera_height(10); end);
"""

VICTORIES = """-- The two victories of this campaign, written by The Cartographer from its campaign sheet.
-- The game loads this file by itself, for this campaign only. Neither victory ends the game.
local LAND = {
@LAND
};
local VICTORIES = {{key = "wh_main_short_victory", total = @SHORT}, {key = "wh_main_long_victory", total = @LONG}};

local function give(faction)
	for i = 1, #VICTORIES do
		local v = VICTORIES[i];
		local ok, why = pcall(function()
			local mm = mission_manager:new(faction, v.key);
			mm:add_new_objective("CONTROL_N_REGIONS_FROM");
			mm:add_condition("total " .. v.total);
			for j = 1, #LAND do mm:add_condition("region " .. LAND[j]); end;
			mm:add_payload("money 5000");
			mm:set_victory_mission(true);
			mm:set_show_mission(false);
			mm:trigger();
		end);
		out("[CARTOGRAPHER] " .. v.key .. " for " .. faction .. (ok and ": given" or ": ERROR " .. tostring(why)));
	end;
end;

cm:add_first_tick_callback_new(function()
	if cm:is_multiplayer() then return; end;
	local humans = cm:get_human_factions();
	for i = 1, #humans do give(humans[i]); end;
end);
"""

CORRUPTION = """-- The corruption that each people brings to its own land, written by The Cartographer.
-- The game has this script for its own campaigns: without it, a vampire starts on clean land, and his army withers there.
package.path = "data/script/campaign/?.lua;" .. package.path;
local found, why = pcall(require, "wh3_campaign_corruption");
if not found or not is_function(add_starting_corruption) then
	out("[CARTOGRAPHER] no starting corruption: " .. tostring(why));
	return;
end;

cm:add_first_tick_callback(function() pcall(add_high_corruption_dummy_effect_listeners); end);
cm:add_first_tick_callback_new(function()
	local ok, why = pcall(add_starting_corruption);
	out("[CARTOGRAPHER] starting corruption" .. (ok and ": given" or ": ERROR " .. tostring(why)));
end);
"""

MENU = """-- The picture of this campaign in the menu, written by The Cartographer.
-- The menu of the game has room for its own campaigns: one more hangs over the right edge. This one slides them all to the left.
local MARGIN, SIDE = 28, 350;		-- free space on the right, and the end of the panel on the left
local tm = core:get_tm();

local function slide()
	local root = core:get_ui_root();
	local holder = find_uicomponent(root, "campaign_select_new", "tab_campaign", "campaign_button_holder");
	if not holder or not holder:VisibleFromRoot() then return; end;
	local list = find_uicomponent(holder, "list_parent");
	if not list then return; end;
	local left, right = 1e9, 0;
	for i = 0, list:ChildCount() - 1 do
		local tile = UIComponent(list:Find(i));
		if tile:Visible() then
			local x, _ = tile:Position();
			local w, _ = tile:Dimensions();
			left, right = math.min(left, x), math.max(right, x + w);
		end;
	end;
	local wide, _ = core:get_screen_resolution();
	local over = math.min(right + MARGIN - wide, left - SIDE);
	if over > 1 then
		local x, y = holder:Position();
		holder:MoveTo(x - over, y);
	end;
end;

core:add_ui_created_callback(function()
	tm:repeat_real_callback(function() pcall(slide); end, 400, "the_cartographer_menu");
end);
"""

LETTERS = """-- The first message of each lord, written by The Cartographer from its campaign sheet.
local LETTERS = {
@LETTERS
};

cm:add_first_tick_callback_new(function()
	local humans = cm:get_human_factions();
	for i = 1, #humans do
		local key = LETTERS[humans[i]];
		if key then
			local words = "event_feed_strings_text_" .. key;
			local ok, why = pcall(function()
				cm:show_message_event(humans[i], words .. "_title", words .. "_name", words .. "_text", true, 591);
			end);
			out("[CARTOGRAPHER] first message of " .. humans[i] .. (ok and ": shown" or ": ERROR " .. tostring(why)));
		end;
	end;
end);
"""


def colour(number):
    import colorsys

    red, green, blue = colorsys.hsv_to_rgb(
        (0.61803 * number + 0.02) % 1, 0.62 + 0.2 * (number % 2), 0.86 - 0.16 * (number // 2 % 3)
    )
    return [int(255 * red), int(255 * green), int(255 * blue)]


def peoples():
    """{three letters: how the names of their towns begin}, from the table the window reads too."""
    known = game.js_table("peuples.js", "PEUPLES")
    return {k: [*q["words"], *([q["city"][0], q["town"][0]] if q["words"] else [])] for k, q in known.items()}
