"""The campaign of a small land made here: its tables, its first turn, its words, and the last files of the pack.
The kit and the packs of the game are small ones too, made here.  python tests/campaign.test.py"""

import io
import json
import os
import struct
import sys
import tempfile

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "engine"))
import campaign as C
import finish as Z
import hexes as X
import map_folder as F

bad, W, H = 0, 60, 48
THEIRS = C.THEIRS
PEOPLES = {"brt": ["bretonnia"], "emp": ["empire"], "bst": ["beastmen"]}


def ok(name, value, note=""):
    global bad
    bad += not value
    print("  ok  " if value else "FAILED", name, "" if value else note)


def middle(c, r):
    return (c + 0.5) * F.UX, (H - r - 0.5 + (0.5 if c % 2 else 0)) * F.UZ


# ---- a kit of a few rows
def faction(number, key, playable):
    row = {"ID": number, "faction": key, "campaign": THEIRS, "playable": playable, "treasury": "5000"}
    return {**row, "description": f"About {key}", "long_description": ""}


def general(number, holder, **more):
    row = {"ID": number, "faction": holder, "Type": "general", "startx": "9", "starty": "9", "subtype": "s" + number}
    return {**row, "ministerial_position": "faction_leader", **more}


FACTIONS = (
    ("1", "wh_main_brt_bretonnia", "1"),
    ("2", "wh_main_brt_artois", "0"),
    ("3", "wh_main_emp_empire", "1"),
    ("4", "wh_dlc03_bst_beastmen", "1"),
)
KIT = {
    "factions": [
        {"key": k, "screen_name": k.split("_")[-1].title(), "subculture": f"wh_main_sc_{k.split('_')[2]}", "is_rebel": "0"}
        for _, k, _ in FACTIONS
    ]
    + [
        {"key": f"wh_main_{p}_rebels", "screen_name": "Rebels", "subculture": f"wh_main_sc_{p}", "is_rebel": "1"}
        for p in ("brt", "emp")
    ],
    "campaigns": [{"campaign_name": THEIRS, "map_name": "theirs", "battle_path": "their_battles", "onscreen_name": "Theirs"}],
    "battle_catchment_override_areas": [
        {"area": a, "red": str(r), "green": "0", "blue": "9"}
        for a, r in (("vale_fields", 10), ("far_fields", 20), ("vale_towns", 30))
    ],
    "battle_catchment_override_battle_mappings": [
        {"area": a, "attacker": "*", "defender": "*", "battle_type": t, "battle_path": p, "battle_group": f"{a}_group"}
        for a, t, p in (
            ("vale_fields", "land_normal", "their_battles"),
            ("vale_fields", "land_normal", "another"),
            ("far_fields", "land_normal", "their_battles"),
            ("vale_towns", "settlement_standard", "their_battles"),
        )
    ],
    "campaign_map_playable_areas": [{"campaign_key": THEIRS, "mapname": "theirs", "index": "7", "terrain_folder": "battles"}],
    "campaign_camera_map_bounds": [{"campaign": THEIRS, "min_x": "0", "max_x": "900"}],
    "resources_to_campaign_junctions": [{"campaign": THEIRS, "resource": "iron"}, {"campaign": "other", "resource": "salt"}],
    "campaigns_campaign_variables_junctions": [
        {"campaign_name": THEIRS, "variable_key": "a", "value": "1"},
        {"campaign_name": THEIRS, "variable_key": "vortex_b", "value": "1"},
    ],
    "fame_levels": [{"campaign": THEIRS, "key": "50", "level": "1"}, {"campaign": "other", "key": "51", "level": "1"}],
    "fame_level_agent_record_junctions": [{"fame_level": "50", "agent": "champion"}, {"fame_level": "51", "agent": "spy"}],
    "building_levels": [
        {"level_name": f"wh_main_{p}_settlement_{r}_{level}", "chain": f"{p}_{r}"}
        for p in ("brt", "emp")
        for r in ("major", "minor")
        for level in ("3", "ruin")
    ]
    + [{"level_name": n, "chain": "wh_main_EMPIRE_port"} for n in ("wh_main_emp_port_1", "wh_main_human_port_ruin")],
    "start_pos_calendars": [{"campaign": THEIRS, "start_year": "1"}],
    "start_pos_factions": [faction(*f) for f in FACTIONS],
    "start_pos_characters": [
        general("11", "1"),
        general("12", "2", startx="0", starty="0"),
        general("13", "3"),
        general("15", "4", startx="0", starty="0"),
        {**general("14", "1"), "Type": "champion"},
    ],
    "start_pos_land_units": [
        {"id": "1", "unit_type": "knights", "general": "11"},
        {"id": "2", "unit_type": "guns", "general": "13"},
    ],
    "start_pos_starting_general_options": [{"id": "1", "general": "11", "frontend_faction_leader": "king"}],
    "frontend_faction_leaders": [
        {"key": "king", "difficulty": "normal", "localised_description": "A king", "loading_screen_text": "."}
    ],
    "political_parties_frontend_leaders_junctions": [{"frontend_leader": "king", "political_party": "crown"}],
}
REGIONS = [
    ("a", "1", "brt", "major", ""),
    ("b", "2", "brt", "minor", ""),
    ("c", "3", "emp", "major", ""),
    ("d", "3", "emp", "major", "wh_main_emp_port_1"),
]
for number, (key, holder, people, rank, port) in enumerate(REGIONS, 100):
    region = {"id": str(number), "region": key, "campaign": THEIRS, "owning_faction": holder, "cultural_originator": "somebody"}
    KIT.setdefault("start_pos_regions", []).append({**region, "rebel_faction": "wh_main_brt_artois", "slot_cap": "8"})
    building = f"wh_main_{people}_settlement_{rank}_3"
    place = {"settlement_id": f"settlement:{key}", "region": str(number), "id": str(number + 50), "building1": "wall"}
    KIT.setdefault("start_pos_settlements", []).append({**place, "primary_building": building, "port_building": port})
    slot = {"id": str(number), "campaign": THEIRS, "region": key, "slot_type": "primary"}
    KIT.setdefault("start_pos_region_slot_templates", []).append({**slot, "slot_template": f"wh_main_human_{rank}_primary"})
    if port:
        KIT["start_pos_region_slot_templates"].append(
            {**slot, "id": f"{number}9", "slot_type": "port", "slot_template": "wh_main_port"}
        )


def table(name):
    return KIT.get(name, [])


def land(folder, towns, armies=()):
    """A plain, a river across it, four towns, and who holds them."""
    terrain = np.zeros((H * 4, W * 4), np.uint8)
    terrain[H * 4 - 20 :, 20:60] = 5
    Image.fromarray(terrain).save(os.path.join(folder, F.TERRAIN))
    climates = np.ones((H, W), np.uint8)
    climates[:, W // 2 :] = 2
    Image.fromarray(climates).save(os.path.join(folder, F.CLIMATES))
    Image.fromarray(np.zeros((H, W), np.uint8)).save(os.path.join(folder, F.LOSSES))
    os.makedirs(os.path.join(folder, "battles"), exist_ok=True)
    for end, colour in (("", (10, 0, 9)), ("_settlement_standard", (30, 0, 9)), ("_settlement_unfortified", (30, 0, 9))):
        Image.new("RGB", (W * 2, H * 2 + 1), colour).save(os.path.join(folder, "battles", f"blm_catchment_override{end}.png"))
    places, regions = [], []
    for number, (name, (at, owner, key)) in enumerate(towns.items(), 1):
        x, z = middle(*at)
        rank = "majeure" if number < 3 else "mineure"
        places.append({"name": name, "english": name, "x": x, "z": z, "rank": rank, "prefab": "bretonnia_town"})
        regions.append(
            {"id": number, "name": f"Land of {name}", "town": name, "owner": owner, "faction": key, "province": "The vale"}
        )
    x = np.linspace(4, 36, 30)
    data = {
        "hexes": [W, H],
        "terrain": {"plaine": 0, "mer": 5},
        "towns": places,
        "regions": regions,
        "region_hexes": [],
        "armies": list(armies),
        "rivers": [{"name": "Reik", "x": x.tolist(), "z": [18.0] * 30, "y": [0.0] * 30, "half_width": [0.6] * 30}],
        "roads": [],
        "lakes": [],
        "ship_bridges": [],
        "waters": [],
        "land_rules": {
            "climates": {
                "1": {"hexes": "moor", "town": "climate_temperate", "ground": {}},
                "2": {"hexes": "snowy", "town": "climate_frozen", "ground": {}},
            },
            "losses": {},
        },
    }
    with open(os.path.join(folder, F.MAP), "w", encoding="utf-8") as file:
        json.dump(data, file)
    return X.Hexes(folder)


BRT, EMP = "wh_main_brt_bretonnia", "wh_main_emp_empire"
TOWNS = {
    "Ashford": ((14, 14), "Bretonnia", BRT),
    "Birchwood": ((44, 14), "The Reik lords", ""),
    "Cold Hollow": ((44, 34), "Ruins", ""),
    "Dunmoor": ((14, 34), "", ""),
}
PAGE = {"yours": ["text", "tale", "gold", "level", "hello"], "text": "First line\nsecond", "tale": "Once.", "gold": 7777}
SHEET = {
    "name": "The Vale",
    "text": "Four towns.",
    "lords": [{"key": BRT, "shown": True, "first": True, "page": {**PAGE, "level": "hard", "title": "Hail", "hello": "Welcome."}}],
    "victory": {"short": 2, "long": 9},
}


def make(folder, towns=TOWNS, armies=(), sheet=SHEET, prefix="vale", lord=None):
    return C.Campaign(land(folder, towns, armies), sheet, prefix, lord, PEOPLES, table)


def stopped(call, *given, **more):
    try:
        call(*given, **more)
    except X.Stop as problem:
        return str(problem)
    return ""


with tempfile.TemporaryDirectory() as f:  # a faction that builds towns of its own never borrows those of its people, nor lends hers
    wild, mine = {"level_name": "wild_town_1", "chain": "wild_settlement_minor"}, KIT["start_pos_settlements"][1]
    was = mine["primary_building"]
    KIT["building_levels"].append(wild)
    KIT["building_chain_availability_sets"] = [{"id": "wild", "building_chain": "wild_settlement_minor"}]
    KIT["building_chain_availabilities"] = [{"set_id": "wild", "faction": "wh_main_brt_artois"}]
    mine["primary_building"] = "wild_town_1"
    held = make(f, towns={"Ashford": ((14, 14), "", BRT), "Dunmoor": ((14, 34), "", "wh_main_brt_artois")}).start[
        "start_pos_settlements"
    ]
    built = {r["onscreen_name"]: r["primary_building"] for r in held}
    ok("towns made for one faction go to it", built["Dunmoor"] == "wild_town_1", str(built))
    ok("and to nobody else", built["Ashford"] == "wh_main_brt_settlement_major_3", str(built))
    mine["primary_building"] = was
    KIT["building_levels"].remove(wild)
    del KIT["building_chain_availability_sets"], KIT["building_chain_availabilities"]

with tempfile.TemporaryDirectory() as f:
    made = make(f, armies=[{"faction": BRT, "hex": [20, 16], "kind": "start"}])
    out, tables, start, words = made.out(), made.tables, made.start, made.words
    text = json.dumps([tables, start])
    ok("no key of the game is written again", all(r["key"].startswith("vale_") for r in tables["regions"] + tables["provinces"]))
    ok("nothing still names their campaign", f'"{THEIRS}"' not in text, text[:200])
    ok(
        "the rules of their campaign, not those of another",
        [r["resource"] for r in tables["resources_to_campaign_junctions"]] == ["iron"],
    )
    ok(
        "what belongs to the vortex stays there",
        [r["variable_key"] for r in tables["campaigns_campaign_variables_junctions"]] == ["a"],
    )
    lines = [(r["area"], r["battle_path"]) for r in tables["battle_catchment_override_battle_mappings"]]
    ok(
        "the battlefields of the zones painted here, and of no other",
        lines == [("vale_fields", made.map), ("vale_towns", made.map)],
        lines,
    )
    paths = tables["campaigns"][0]["battle_path"], tables["campaign_map_playable_areas"][0]["terrain_folder"]
    ok("the battles are looked for on our own land", paths == (made.map, f"terrain/battles/{made.map}/"), paths)
    fame = tables["fame_levels"][0]["key"]
    ok("a rank and what it opens go together", [r["fame_level"] for r in tables["fame_level_agent_record_junctions"]] == [fame])
    ids = [r[k] for rows in start.values() for r in rows for k in ("ID", "id") if k in r]
    ok("each number is used once", len(ids) == len(set(ids)) and all(1_200_000_000 <= int(i) < 2**31 for i in ids), ids)
    with tempfile.TemporaryDirectory() as other:
        ok(
            "another mod has other numbers",
            not set(ids) & {r["ID"] for r in make(other, prefix="marches").start["start_pos_factions"]},
        )

    holders = {t["name"]: t["holder"] for t in out["towns"]}
    ok("who was named holds his town", holders["Ashford"] == BRT)
    ok("a name the game does not know: a free faction of the same people", holders["Birchwood"] == "wh_main_brt_artois", holders)
    ok("nobody named, nobody free: the nearest of the same people", holders["Dunmoor"] == BRT, holders)
    ok("a ruin stays a ruin", holders["Cold Hollow"] is None)
    ok("each of these choices is said", len(made.said) == 2, made.said)
    towns = {r["settlement_id"].split("_")[-1]: r for r in start["start_pos_settlements"]}
    ok(
        "a town starts like one of its people and rank",
        towns["ashford"]["primary_building"] == "wh_main_brt_settlement_major_3",
        towns,
    )
    ok("a small one like a small one", towns["dunmoor"]["primary_building"] == "wh_main_brt_settlement_minor_3")
    ok("and a ruin like a ruin", towns["hollow"]["primary_building"].endswith("_ruin"), towns["hollow"])
    ok("no wall comes along from their town", towns["ashford"]["building1"] == "")
    regions = {r["region"]: r for r in start["start_pos_regions"]}
    rebels = {r["key"] for r in table("factions") if r["is_rebel"] == "1"} | {r["faction"] for r in start["start_pos_factions"]}
    ok("whoever rises exists in this campaign", {r["rebel_faction"] for r in regions.values()} <= rebels)
    ok("nobody rises against himself", regions["vale_region_ashford"]["rebel_faction"] != BRT)
    capitals = [r for r in tables["region_to_province_junctions"] if r["is_capital"] == "1"]
    ok("one province, one capital", len(tables["provinces"]) == 1 and len(capitals) == 1)
    climates = {r["settlement_id"].split("_")[-1]: r["climate_type"] for r in tables["campaign_map_settlements"]}
    ok(
        "a town has the climate of its land",
        (climates["ashford"], climates["birchwood"]) == ("climate_temperate", "climate_frozen"),
        climates,
    )

    king, duke = start["start_pos_characters"]
    ok("a lord starts where he was placed", (king["startx"], king["starty"]) == ("20", str(H - 1 - 16)), king)
    ok("his army comes along, and nobody else's", [u["unit_type"] for u in start["start_pos_land_units"]] == ["knights"])
    ok("one who starts inside his town, there too", duke["startx"] == "0" and len(start["start_pos_character_to_settlements"]) == 1)
    ok("the gold of the sheet", start["start_pos_factions"][0]["treasury"] == "7777")
    ok("only the lords the menu can show", out["playable"] == [BRT] and out["lord"] == BRT, out["playable"])
    face = tables["frontend_faction_leaders"][0]
    ok(
        "his card is a copy under our name",
        (face["key"], face["difficulty"]) == ("vale_wh_main_brt_bretonnia_leader", "easy"),
        face,
    )
    ok("and the menu finds it", start["start_pos_starting_general_options"][0]["frontend_faction_leader"] == face["key"])
    ok(
        "a new line is written as the game does",
        words[f"frontend_faction_leaders_frontend_description_{face['key']}"] == r"First line\nsecond\nA hard start.",
    )
    letters = next(v for k, v in made.files.items() if k.endswith("letters.lua"))
    ok("the first message is his alone", f'["{BRT}"] = "vale_letter_wh_main_brt_bretonnia"' in letters, letters[:200])
    wins = next(v for k, v in made.files.items() if k.endswith("victories.lua"))
    ok("a victory never asks for more than the land holds", "total = 2}" in wins and "total = 4}" in wins)

    plain = {**SHEET, "lords": [{"key": BRT, "shown": True, "page": {"yours": [], "text": "Ours", "level": "easy"}}]}
    quiet = make(f, sheet=plain)
    banners = {
        f"start_pos_settlements_onscreen_name_{q['settlement_id']}{q['region']}" for q in quiet.start["start_pos_settlements"]
    }
    ok("each town bears its name on its banner", len(banners) == 4 and banners <= set(quiet.words), banners)
    first = quiet.tables["frontend_faction_leaders"]
    ok(
        "the menu opens on one lord, with his laurel",
        [(q["difficulty"], q["localised_description"]) for q in first]
        == [("easy", "{{tr:frontend_faction_leaders_localised_description_king}}")],
    )
    scripts = {k.rsplit("/", 1)[1] for k in quiet.files if k.endswith(".lua")}
    ok(
        "each people starts with its corruption, and the menu makes room",
        {"vale_corruption.lua", "vale_menu.lua"} <= scripts,
        scripts,
    )
    ok("and nobody gets a message", not any(k.endswith("letters.lua") for k in quiet.files))
    BST = "wh_dlc03_bst_beastmen"
    wild = make(f, {**TOWNS, "Birchwood": ((44, 14), "Beastmen", BST)}, armies=[])
    seats = {r["region"]: r["owning_faction"] for r in wild.start["start_pos_regions"]}
    herd = next(r for r in wild.start["start_pos_factions"] if r["faction"] == BST)
    chief = next(r for r in wild.start["start_pos_characters"] if r["faction"] == herd["ID"])
    begins = {r["settlement_id"].split("_")[-1]: r["primary_building"] for r in wild.start["start_pos_settlements"]}
    inside = [r["character"] for r in wild.start.get("start_pos_character_to_settlements", [])]
    ok("a people without towns holds none", seats["vale_region_birchwood"] == "", seats)
    ok("what was drawn for it is a ruin, made of a town of the game", begins["birchwood"].endswith("_ruin"), begins)
    ok("its army stands on the ground, not in a town", chief["startx"] != "0" and chief["ID"] not in inside, chief)
    ok("it can still be played", herd["playable"] == "1" and BST in wild.playable)
    ok("and it is said", any("In ruins at first: Birchwood" in q for q in wild.said), wild.said)
    ok("nobody but them: refused", "give one of them" in stopped(make, f, {n: (at, "", BST) for n, (at, _, _) in TOWNS.items()}))
    KIT["start_pos_factions"].append(faction("5", "wh_main_emp_golden_order", "1"))
    KIT["start_pos_characters"].append(general("16", "5"))
    KIT["factions"].append(
        {"key": "wh_main_emp_golden_order", "screen_name": "Gelt", "subculture": "wh_main_sc_emp", "is_rebel": "0"}
    )
    gelt = make(f, {**TOWNS, "Birchwood": ((44, 14), "Gelt", "wh_main_emp_golden_order")})
    ok("one faction can be a horde among a people that holds towns", list(gelt.roams) == ["wh_main_emp_golden_order"], gelt.roams)
    free = make(f, {**TOWNS, "Birchwood": ((44, 14), "The Reik lords", "wh_main_emp_nobody")})
    ok("nobody named: a faction that holds towns comes first", {t["holder"] for t in free.out()["towns"]} >= {EMP}, free.said)
    for rows in ("start_pos_factions", "start_pos_characters", "factions"):
        KIT[rows].pop()
    ruins = {n: (at, "Ruins", "") for n, (at, _, _) in TOWNS.items()}
    ok("a land of ruins is refused, with what to do", "give one of them" in stopped(make, f, towns=ruins))
    two = {**TOWNS, "Birchwood": ((44, 14), "Empire", EMP)}
    water = [r for r in tables["regions"] if r["is_sea"] == "1"]
    ok("the sea is a region of its own", [(r["key"], r["onscreen"]) for r in water] == [("vale_sea_open_sea", "Open sea")], water)
    ok("the map knows it, no first turn does", len(tables["campaign_map_regions"]) == 5 and "_sea_" not in json.dumps(start))
    shore = land(f, two, [])
    shore.sea.quays = {2: []}
    coast = C.Campaign(shore, SHEET, "vale", None, PEOPLES, table).start
    ports = {r["settlement_id"].split("_")[-1]: r["port_building"] for r in coast["start_pos_settlements"]}
    kinds = sorted(r["slot_type"] for r in coast["start_pos_region_slot_templates"] if r["region"].endswith("birchwood"))
    ok(
        "a harbour starts like a harbour",
        (ports["birchwood"], ports["ashford"], kinds) == ("wh_main_emp_port_1", "", ["port", "primary"]),
        ports,
    )
    lost = land(f, {**two, "Birchwood": ((44, 14), "Ruins", ""), "Dunmoor": ((14, 34), "Empire", EMP)}, [])
    lost.sea.quays = {2: []}
    places = C.Campaign(lost, SHEET, "vale", None, PEOPLES, table).start["start_pos_settlements"]
    quay = next(r["port_building"] for r in places if r["settlement_id"].endswith("birchwood"))
    ok("a harbour in ruins has its quay in ruins", quay == "wh_main_human_port_ruin", quay)
    ours = {**two, "Birchwood": ((44, 14), "Bretonnia", BRT), "Dunmoor": ((14, 34), "Ruins", "")}
    lost = land(f, ours, [])
    lost.sea.quays = {4: []}
    alone = stopped(C.Campaign, lost, SHEET, "vale", None, PEOPLES, table)
    ok("nobody of this campaign could raise that harbour again: it is said", "could raise again" in alone, alone)
    empire = {n: (at, *(("Ruins", "") if n == "Dunmoor" else ("Empire", EMP))) for n, (at, _, _) in two.items()}
    fell = {r["primary_building"] for r in make(f, towns=empire).start["start_pos_settlements"]}
    ok("a ruin comes from a people of this campaign", not any("_brt_" in b for b in fell) and any("_ruin" in b for b in fell), fell)
    bare = land(f, {n: (at, EMP, "") for n, (at, _, _) in TOWNS.items()}, [])
    for region in bare.map["regions"]:
        region["province"] = ""
    crown = next(r for r in KIT["factions"] if r["key"] == EMP)
    crown["screen_name"] = "The Empire"
    named = C.Campaign(bare, SHEET, "vale", None, PEOPLES, table).tables["provinces"]
    crown["screen_name"] = "Empire"
    ok(
        "a province without a name takes the one players read, not a key",
        [r["onscreen"] for r in named] == ["Lands of the Empire"],
        named,
    )
    ok("the lord one chose opens the game", make(f, towns=two, lord=EMP).lord == EMP)

# ---- the last files
with tempfile.TemporaryDirectory() as f:
    folder = os.path.join(f, "output")
    os.makedirs(folder)
    made = make(folder, armies=[])
    params = "".join(f"<name>{n}</name>\n<type>float</type>\n<value>8</value>" for n in [*Z.RIVERS, *Z.REPEATED])
    noise = io.BytesIO()
    Image.effect_noise((256, 200), 40).convert("RGBA").save(noise, "PNG")

    class Packs:
        files = {Z.FROM + p: b"wh3_main_prologue_map" for p in Z.SHARED}

        def read(self, path):
            return self.files.get(path)

    Packs.files[Z.WATER] = (
        "<name>wh3_main_combi_campaign_water_plane.xml</name>Sea/combi_A_mask.dds Sea/combi_combined_flow_mask.dds" + params
    ).encode()
    Packs.files["sea/combi_a_mask.dds"] = Packs.files["sea/combi_combined_flow_mask.dds"] = noise.getvalue()
    shadows = b"\t<ENVIRONMENT_DEVASTATIONS>shadows</ENVIRONMENT_DEVASTATIONS>\r\n"
    Packs.files["terrain/campaigns/wh3_main_combi_map_1/environment_collection.xml"] = shadows

    compiled = os.path.join(f, "compiled")
    ground, here = f"terrain/campaigns/{made.map}", f"campaign_maps/{made.map}"
    sea = bytearray(148 + 64)
    sea[84:88] = b"DX10"
    struct.pack_into("<I", sea, 128, 71)
    for path, data in {
        f"{here}/map_data.esf": b"map",
        f"{here}/pathfinding.ppd": b"paths",
        f"{here}/lookup.bmp": b"theirs",
        f"{ground}/tile_list.bin": b"tiles",
        f"{ground}/full_height_map.dds": b"heights",
        f"{ground}/lf_sea_colour.dds": bytes(sea),
        f"{ground}/tile_map.index": b"theirs",
        f"{ground}/models/river_1.wsmodel": Z.WATER.encode() + b" and more words after it",
    }.items():
        full = os.path.join(compiled, *path.split("/"))
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, "wb") as file:
            file.write(data)
    os.makedirs(os.path.join(f, "minimap"))
    for name in ("parchment-zoomed-out", "parchment-minimap", "minimap"):
        Image.new("RGBA", (410, 330), (200, 180, 140, 255)).save(os.path.join(f, "minimap", name + ".png"))

    work = Z.Finish(f, os.path.join(f, "files"), made.out(), Packs())
    count = work.compiled(compiled)
    ok("what the compilers keep for themselves stays out", count == 6 and not work.written(f"{ground}/tile_map.index"), count)
    work.shared()
    ok(
        "a shared drawing takes the name of our map",
        work.written(f"{here}/display/skybox/campaign_skybox.wsmodel") == made.map.encode(),
    )
    Packs.files["terrain/battles/wh3_main_combi_map/tile_map.bmd"] = b"empty"
    work.battles()
    ok("the twelve files that choose the battles", len(os.listdir(os.path.join(f, "files", "terrain", "battles", made.map))) == 12)
    size = work.lookups(made.land.whose())
    data = work.written(f"{here}/{made.key}_lookup.tga")
    colours, wide, high = struct.unpack_from("<H", data, 5)[0], *struct.unpack_from("<HH", data, 12)
    picture = np.frombuffer(data, "<u2", wide * high, 18 + colours * 4).reshape(high, wide)
    listed = [tuple(data[18 + i * 4 + b] for b in (2, 1, 0)) for i in range(colours)]
    ok("one colour for each region, one for the sea", (colours, (wide, high)) == (5, size), (colours, size))
    for town in made.towns:
        c, r = town["hex"]
        there = picture[int((r + 0.5 + (0 if c % 2 else 0.5) - 0.58) / H * high), int((c + 0.5) / W * wide)]
        ok(f"{town['name']} stands on its own colour", listed[there] == tuple(town["rgb"]))
    work.pictures(size)
    sizes = {
        end: Image.open(io.BytesIO(work.written(f"ui/frontend UI/campaign_images/{made.key}{end}.png"))).size for end in Z.MENU
    }
    ok("three pictures for the menu, at the size of the game", sizes == Z.MENU, sizes)
    ok("and one for the launcher, out of the pack", Image.open(os.path.join(f, "launcher.png")).size == (256, 256))
    work.water()
    ours = f"materials/environment/campaign_sea/{made.map[:-4]}_campaign_water_plane.xml.material"
    ok(
        "the rivers take our water, and lose no word",
        work.written(f"{ground}/models/river_1.wsmodel") == ours.encode() + b" and more words after it",
    )
    ok("the water reads our pictures", b"combi_" not in work.written(ours))
    mask = np.asarray(Image.open(io.BytesIO(work.written(f"sea/{made.map[:-4]}_a_mask.dds"))).convert("RGBA"))
    flow = np.asarray(Image.open(io.BytesIO(work.written(f"sea/{made.map[:-4]}_combined_flow_mask.dds"))).convert("RGBA"))
    x, y = int(20 / work.wide * Z.MASK), int((1 - 18 / work.high) * Z.MASK)
    ok("the river is where it was drawn", mask[y, x, 2] > 200 and mask[y - 60, x, 2] < 30, mask[y - 60 : y + 60 : 20, x, 2])
    ok("and runs towards the east", flow[y, x, 0] > 170 and abs(int(flow[y, x, 1]) - 128) < 12, flow[y, x])
    ok("the sea is where the map says", mask[-20, int(10 / 60 * Z.MASK), 3] > 200 and mask[100, 100, 3] < 30)
    work.sea_colour()
    ok("clear water is dark, not milk", work.written(f"{ground}/lf_sea_colour.dds")[148:156] != bytes(8))
    work.lights()
    lights = work.written(f"{ground}/environment_collection.xml")
    ok("a day over the whole land, with its shadows", lights.count(b"<CYLINDER") == 1 and b"shadows" in lights)
    Packs.files["weather/campaign/combi/bretonnia.environment"] = b"<light/>"
    kept, zone = {}, {"env": "Weather/campaign/combi/bretonnia.environment", "change": [], "light": "Golden dusk"}
    for n in ("a_0", "a_1"):
        kept[n] = work._light(zone, kept)
    word = f"{ground}/lighting/{made.map[:-4]}_golden_dusk"
    ok("each light is called after what it is", list(kept.values()) == [word + ".environment", word + "_02.environment"], kept)
    os.remove(os.path.join(compiled, *here.split("/"), "map_data.esf"))
    ok(
        "a file that was not made stops the trip",
        "map_data.esf" in stopped(Z.Finish(f, os.path.join(f, "two"), made.out(), Packs()).compiled, compiled),
    )

import game

with tempfile.TemporaryDirectory() as f:  # the tables of the window are laid out one way at home, another once published
    os.makedirs(os.path.join(f, "app"))
    with open(os.path.join(f, "app", "t.js"), "w", encoding="utf-8") as file:
        file.write(
            '// one\nexport const T = {\n  brt: {\n    people: "A, b: c",\n    words: ["x_1", "y"],\n    ok: true,\n  },\n  "emp": { "people": "E" }\n};\nconst U = 1;\n'
        )
    was, game.HERE = game.HERE, os.path.join(f, "engine")
    want = {"brt": {"people": "A, b: c", "words": ["x_1", "y"], "ok": True}, "emp": {"people": "E"}}
    try:
        read = game.js_table("t.js", "T")
    except ValueError as e:
        read = e
    game.HERE = was
    ok("a table of the window is read, however it is laid out", read == want, read)
if os.path.exists(os.path.join(os.path.dirname(game.HERE), "app", "peuples.js")):
    ok("the peoples of the window reach the campaign", "bretonnia" in C.peoples()["brt"], C.peoples())

print(f"{bad} FAILED" if bad else "Everything is good")
sys.exit(bad > 0)
