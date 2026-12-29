"""The kit made of links, on a small kit made here. What matters most: the real one never changes.  python tests/kit.test.py"""

import os
import sys
import tempfile
import xml.dom.minidom

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "engine"))
import kit as K

bad = 0


def ok(name, value, note=""):
    global bad
    bad += not value
    print("  ok  " if value else "FAILED", name, "" if value else note)


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="") as file:
        file.write(text)


def read(path):
    with open(path, encoding="utf-8", newline="") as file:
        return file.read()


def state(folder):
    found = {}
    for path, _, files in os.walk(folder):
        found[os.path.relpath(path, folder)] = None
        for name in files:
            found[os.path.relpath(os.path.join(path, name), folder)] = read(os.path.join(path, name))
    return found


def refused(call, *given):
    try:
        call(*given)
    except (ValueError, KeyError, FileNotFoundError) as problem:
        return str(problem)
    return ""


with tempfile.TemporaryDirectory() as f:
    real, mine = os.path.join(f, "real"), os.path.join(f, "mine")
    for path in (
        "raw_data/art/oak.txt",
        "raw_data/terrain/tiles/grass.txt",
        "raw_data/terrain/campaigns/theirs/theirs.terry",
        "raw_data/EmpireDesignData/climates.txt",
        "raw_data/EmpireDesignData/campaign_maps/theirs/map.hex",
        "working_data/rigidmodels/oak.txt",
        "working_data/terrain/campaigns/theirs/tile_list.bin",
    ):
        write(os.path.join(real, path), "theirs")
    rows = "".join(f'<{{0}} record_uuid="{{{{1}}}}" record_key="{k}">\r\n<index>{k}</index>\r\n</{{0}}>\r\n' for k in ("7", "8"))
    for table in K.TABLES:
        write(os.path.join(real, f"raw_data/db/{table}.xml"), f"<dataroot>\r\n{rows.replace('{0}', table)}</dataroot>\r\n")
    before = state(real)

    k = K.Links(real, mine)
    ok("the real kit shows through", read(k.path("raw_data/art/oak.txt")) == read(k.path("raw_data/terrain/tiles/grass.txt")) == "theirs")
    ok("the maps of the kit are not there", os.listdir(k.path("raw_data/terrain/campaigns")) == [])
    ok("nor what was compiled of them", not os.path.exists(k.path("working_data/terrain/campaigns")))
    write(k.path("raw_data/terrain/campaigns/ours/ours.terry"), "ours")
    write(k.path("raw_data/EmpireDesignData/campaign_maps/ours/map.hex"), "ours")
    write(k.path("working_data/campaign_maps/ours/map_data.esf"), "ours")
    k.name({
        "campaign_maps": [("ours", {"mapname": "ours", "maxx": 60})],
        "campaign_map_playable_areas": [("99", {"mapname": "ours", "index": 99, "onscreen_name": "Wine & <Bread>"})],
    })
    ok("the real kit did not change", state(real) == before)
    table = read(k.path("raw_data/db/campaign_map_playable_areas.xml"))
    xml.dom.minidom.parseString(table)
    ok("our row is not the last of the playable areas", table.index('"99"') < table.index('record_key="8"'))
    ok("a text keeps its signs", "Wine &amp; &lt;Bread&gt;" in table)
    ok("a name already taken is refused", "7" in refused(k.name, {"campaign_maps": [("7", {})]}))
    ok("a column that does not exist is refused", "colour" in refused(k.name, {"campaign_maps": [("new", {"colour": 1})]}))
    k.clear()
    ok("the links are off", not os.path.exists(k.path("raw_data/art")) and os.path.exists(k.path("raw_data/terrain/campaigns/ours/ours.terry")))
    ok("and the real kit is whole", state(real) == before)

    k = K.Links(real, mine)
    again = read(k.path("raw_data/db/campaign_maps.xml"))
    ok("laid again, the tables start without our names", '"ours"' not in again)
    k = K.Links(real, mine)
    ok("laid twice, nothing breaks", read(k.path("raw_data/art/oak.txt")) == "theirs" and state(real) == before)
    ok("our kit cannot be inside the real one", "inside" in refused(K.Links, real, os.path.join(real, "ours")))
    ok("a kit that is not there is said", "Steam" in refused(K.Links, os.path.join(f, "nowhere"), mine))
    k.clear()

print("all good" if not bad else f"{bad} FAILED")
sys.exit(bad > 0)
