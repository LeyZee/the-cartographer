"""An Assembly Kit of our own, made of links: the tools find everything of the real one in it, and only our map is really there.

CAIME and AtlasWH3 must find a map inside a kit, and its names in the tables of that kit. Instead of writing in the real one, and
taking it all back afterwards, The Cartographer gives them a folder where each part is a link to the real kit, but for the folders of
maps, which hold ours alone, and for the few tables that name it, which are copies. The real kit is never written to.

    kit = Links(real, folder)      lays the links
    kit.name(sheet)                writes the names of the map in the copied tables
    kit.clear()                    takes the links off: the real kit keeps everything"""

import html
import os
import re
import shutil
import sys
import time
import uuid

OURS = ("raw_data/EmpireDesignData/campaign_maps", "raw_data/terrain/campaigns", "raw_data/db", "working_data")
WORKING = ("campaign_maps", "terrain")  # what the tools write: ours, and empty at the start
TABLES = {
    "campaign_maps": "mapname minx miny maxx maxy game_expansion_key",
    "campaigns": "campaign_name onscreen_name* description map_name exportable bullet_list display_location mask "
    "available_for_mp mp_sort_order game_expansion_key script_path battle_path terrain_location",
    "provinces": "key onscreen*",
    "regions": "key onscreen* r g b battle_name* in_encyclopedia owner_bundle is_sea faction_swapping_id "
    "hidden_settlement_override terrain_patch_area",
    "campaign_map_regions": "campaign_map region",
    "region_to_province_junctions": "region province is_capital",
    "campaign_map_roads": "campaign key movement_cost threshold turns_required_to_downgrade_from turns_required_to_upgrade_to",
    "campaign_map_playable_areas": "mapname index minx maxx sea_trade onscreen_name* map_file overlay_file radar_file "
    "meaningful_id preview_width preview_height preview_border minimap_lookup_file is_available_in_custom_battle terrain_folder "
    "maxy miny campaign_key frontend_image game_expansion_key onscreen_description* video is_mpc_available "
    "campaign_overlay_lookup campaign_overlay_map quadtree_margin sort_order campaign_overlay_map_text",
    "campaign_map_settlements": "settlement_id climate_type citybar_height_offset rotation",
}  # the columns in the order of the kit ; a star: a text the game translates


def link(real, here):
    """A folder that shows another one. Windows asks for no right to make a junction, as it does for its other links."""
    if sys.platform == "win32":
        from _winapi import CreateJunction

        CreateJunction(real, here)
    else:
        os.symlink(real, here, target_is_directory=True)


def is_link(path):
    return os.path.islink(path) or getattr(os.path, "isjunction", lambda _: False)(path)


def unlink(path):
    """Takes the link off, never what it shows: both calls refuse a real folder that holds something."""
    os.rmdir(path) if sys.platform == "win32" else os.unlink(path)


class Links:
    def __init__(self, real, folder):
        self.real, self.folder = os.path.abspath(real), os.path.abspath(folder)
        if not os.path.isdir(os.path.join(self.real, "raw_data", "db")):
            raise FileNotFoundError(f"The Assembly Kit was not found in {self.real}: install it from Steam, under Tools.")
        if os.path.commonpath([self.real, self.folder]) == self.real:
            raise ValueError("Our kit cannot live inside the real one.")
        self.clear()
        self._lay("")

    def _lay(self, inside):
        """Links for everything in this part of the kit, but for the folders on the way to what is ours."""
        os.makedirs(os.path.join(self.folder, inside), exist_ok=True)
        for name in sorted(os.listdir(os.path.join(self.real, inside))):
            path = f"{inside}/{name}" if inside else name
            real, here = os.path.join(self.real, path), os.path.join(self.folder, path)
            if not os.path.isdir(real):
                continue
            ours = next((o for o in OURS if o.lower() == path.lower()), None)
            if ours == "raw_data/db":
                self._tables(real, here)
            elif ours == "working_data":
                self._working(real, here)
            elif ours:
                os.makedirs(here, exist_ok=True)
            elif any(o.lower().startswith(path.lower() + "/") for o in OURS):
                self._lay(path)
            else:
                link(real, here)

    def _working(self, real, here):
        os.makedirs(here, exist_ok=True)
        for name in os.listdir(real):
            if name.lower() not in WORKING and os.path.isdir(os.path.join(real, name)):
                link(os.path.join(real, name), os.path.join(here, name))
        for name in WORKING:
            os.makedirs(os.path.join(here, name), exist_ok=True)

    def _tables(self, real, here):
        """The tables, copied: they are written again only when the kit changed, and always start without our names."""
        os.makedirs(here, exist_ok=True)
        for name in os.listdir(real):
            at, to = os.path.join(real, name), os.path.join(here, name)
            if not os.path.isfile(at):
                continue
            now, had = os.stat(at), os.stat(to) if os.path.exists(to) else None
            if not had or (had.st_size, int(had.st_mtime)) != (now.st_size, int(now.st_mtime)):
                shutil.copy2(at, to)

    def clear(self):
        """Every link off. What is really in our folder, our map and our tables, stays."""
        for path, folders, _ in os.walk(self.folder):
            for name in list(folders):
                at = os.path.join(path, name)
                if is_link(at):
                    unlink(at)
                    folders.remove(name)

    def path(self, *parts):
        return os.path.join(self.folder, *parts)

    # ---- the names of the map
    def name(self, sheet):
        """Writes the rows of the sheet, {table: [(key, {column: value})]}. A key the kit already has is refused."""
        for table, rows in sheet.items():
            path = self.path("raw_data", "db", table + ".xml")
            with open(path, encoding="utf-8-sig", newline="") as file:
                text = file.read()
            break_ = "\r\n" if "\r\n" in text else "\n"
            known = set(re.findall(rf'<{table} [^>]*record_key="([^"]*)"', text))
            fresh = []
            for key, row in rows:
                if html.escape(str(key)) in known:
                    raise ValueError(f"{key} is already in the table {table}: choose another name for the map.")
                fresh.append(record(table, key, row, break_))
            # MapDataBuilder stops when the row it wants is the last one of the playable areas: ours go before it
            at = text.rfind(f"<{table} ") if table == "campaign_map_playable_areas" else text.rfind("</dataroot>")
            if at < 0:
                raise ValueError(f"The table {table} of the Assembly Kit is not written as expected: was it updated?")
            with open(path, "w", encoding="utf-8", newline="") as file:
                file.write(text[:at] + "".join(fresh) + text[at:])


def record(table, key, row, break_="\n"):
    """One row, as the editor of the kit writes it. A column left out is empty ; one that the table does not have is a mistake."""
    columns = TABLES[table].split()
    unknown = set(row) - {c.rstrip("*") for c in columns}
    if unknown:
        raise KeyError(f"{table} has no column {', '.join(sorted(unknown))}")
    lines = [
        f'<{table} record_uuid="{{{uuid.uuid4()}}}" record_timestamp="{int(time.time() * 1000)}" record_key="{html.escape(str(key))}">'
    ]
    for column in columns:
        name, value = column.rstrip("*"), html.escape(str(row.get(column.rstrip("*"), "")))
        said = f' state="APPROVED" last_approved_text="{value}" last_edit_user="cartographer"' if column.endswith("*") else ""
        lines.append(f"<{name}{said}>{value}</{name}>")
    return break_.join([*lines, f"</{table}>"]) + break_
