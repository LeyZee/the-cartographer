// outils.test.mjs - every tool offered to an AI is called once, for real, on a copy of the example ; those that need more than this computer's own means are named with their reason.     node tests/outils.test.mjs
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { createInterface } from "node:readline";
import { cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
const D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = await new Promise((r) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => r(port));
    });
  });
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
const p = spawn(process.execPath, [join(ICI, "mcp.mjs")], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D, CARTOGRAPHE_PORT: String(PORT) },
    stdio: ["pipe", "pipe", "inherit"],
  }),
  att = new Map();
let n = 0,
  rates = 0;
createInterface({ input: p.stdout }).on("line", (l) => {
  const m = JSON.parse(l);
  att.get(m.id)?.(m);
  att.delete(m.id);
});
const rpc = (method, params) =>
    new Promise((r) => {
      const id = ++n;
      att.set(id, r);
      p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    }),
  ok = (t, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", t, d);
  },
  faits = new Set();
const va = async (name, args = {}, bon = () => true) => {
  faits.add(name);
  const t0 = Date.now(),
    r = (await rpc("tools/call", { name, arguments: args })).result,
    t = r.content
      .filter((c) => c.text)
      .map((c) => c.text)
      .join("\n");
  ok(name, !r.isError && bon(t), `${Date.now() - t0} ms  ${t.split("\n")[0].slice(0, 110)}`);
  return t;
};
/** what cannot be tried here, and why */
const AILLEURS = {
    place_scene: "needs the game (biomes.test.mjs)",
    play_map: "play.test.mjs",
    draw_wall: "needs a straight piece of wall (rempart.test.mjs)",
    open_project: "needs a CAIME or Terry project (ouvrir.test.mjs)",
    open_region: "needs a whole kingdom (pertes.test.mjs)",
    send_home: "needs a whole kingdom (pertes.test.mjs)",
    settle_gesture: "needs a new terrain (calque.test.mjs)",
    final_render: "needs Blender",
    prepare_trial: "minutes of work (pret.test.mjs)",
    check_walls: "needs a town that holds a pass (murs.test.mjs)",
    lore_card: "needs a table of the lore (lore.test.mjs)",
    look: "draws a picture (mcp.test.mjs)",
    see_objects: "draws a picture with the game (bibliotheque.test.mjs)",
  },
  S = { picture: false };
try {
  await rpc("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "test", version: "1" },
  });
  const TOUS = (await rpc("tools/list")).result.tools.map((t) => t.name);
  await va("guide");
  await va("list_maps", {}, (t) => t.includes("example"));
  await va("map_overview", { map: "example" });
  await va("list_factions", { search: "a" }, (t) => /faction/i.test(t));
  await va("list_library", { search: "mountain" });
  await va("read_area", { frame: [0, 0, 20, 10] });
  await va("read_line", {
    points: [
      [40, 30],
      [60, 34],
    ],
  });
  await va("find_places", { frame: [0, 0, 120, 90], limit: 1 });
  await va("check");
  await va("inspect", { at: [60, 40] });
  await va("start_sheet", {}, (t) => /No region is drawn yet/.test(t));
  if (TOUS.includes("trial_status")) await va("trial_status");
  await va("shape_land", { points: [[60, 36]], radius: 4, amount: 0.8, ...S });
  await va("smooth_land", { points: [[60, 36]], radius: 5, ...S });
  await va("raise_mountains", {
    points: [
      [4, 70],
      [14, 76],
      [22, 74],
    ],
    height: 4,
    width: 9,
    ...S,
  });
  await va("carve_pass", {
    points: [
      [14, 68],
      [13, 76],
      [14, 84],
    ],
    width: 5,
    ...S,
  });
  await va("build_ramp", {
    points: [
      [62, 40],
      [60, 34],
    ],
    ...S,
  });
  await va("draw_river", {
    points: [
      [100, 70],
      [106, 78],
      [104, 89],
    ],
    name: "Testwater",
    width: 1.2,
    ...S,
  });
  await va("bend_river", {
    points: [
      [101, 72],
      [108, 76],
      [105, 84],
    ],
    ...S,
  });
  await va("set_river", { river: "Testwater", crossing: "ford", ...S });
  await va("draw_water", { points: [[90, 80]], radius: 3, ...S });
  await va("place_town", { name: "Testburg", at: [69, 62], people: "The Empire", ...S });
  await va("draw_road", { points: ["Testburg", [69, 72]], ...S });
  await va("move_road", {
    points: [
      [69, 65],
      [71, 68],
      [69, 71],
    ],
    ...S,
  });
  await va("smooth_road", { points: [[69, 68]], ...S });
  await va("erase_road", { points: [[69, 68]], ...S });
  await va("minimap_layers", {});
  await va("set_minimap", { use: "minimap", woods: 1.2 });
  await va("forest", { points: [[50, 75]], radius: 4, ...S });
  await va("tint_ground", {
    points: [
      [50, 75],
      [62, 70],
    ],
    radius: 6,
    ...S,
  });
  await va("dress", { points: [[40, 78]], radius: 3, mode: "rocks", ...S });
  await va("natural_ground", { points: [[14, 76]], radius: 6, ...S });
  await va("soften_border", { points: [[14, 70]], radius: 4, ...S });
  await va("paint_ground", { points: [[50, 82]], radius: 2, texture: "grass_dry", ...S });
  await va("paint_land", { points: [[24, 78]], radius: 5, land: "bretonnia", ...S });
  await va("set_passable", { points: [[50, 82]], radius: 1, open: false, ...S });
  await va("set_town_model", { town: "Testburg", model: "empire_town_3", ...S });
  await va("share_land", S);
  await va("claim_land", { region: "Testburg", points: [[69, 70]], radius: 3, ...S });
  await va("set_province", { name: "Test Reach", regions: ["Testburg"], ...S });
  await va("list_regions", {}, (t) => t.includes("Test Reach"));
  await va("set_light", { regions: ["Testburg"], light: "steel", ...S });
  await va("paint_snow", { points: [[40, 78]], radius: 3, ...S });
  await va("set_land_rule", { rule: "losses", value: "swamp", points: [[50, 75]], radius: 2, ...S });
  await va("set_land_rule", { rule: "climate", value: "marsh", points: [[69, 70]], whole_region: true, ...S });
  await va("set_siege_map", { town: "Testburg", siege_map: "emp_fort", ...S });
  await va("set_holding", { town: "Testburg", holds_a_region: true, ...S });
  await va("name_landmark", { name: "Test Stone", at: [50, 60], ...S });
  if (TOUS.includes("campaign_sheet")) {
    await va("campaign_sheet");
    await va("edit_campaign", { name: "The Test Vale", short_victory: 1 });
    await va("campaign_sheet", {}, (t) => t.includes("The Test Vale"));
  }
  await va("write_sheet", { name: "Testburg", text: "A test.", ...S });
  await va("read_sheet", { name: "Testburg" }, (t) => t.includes("A test."));
  await va("place_army", { name: "Testers", at: [60, 62], ...S });
  await va("measure_march", { from: "Testburg", to: "Aubercourt" }, (t) => /turns/.test(t));
  {
    const r = (await rpc("tools/call", { name: "remove_objects", arguments: { ids: ["nothing.1"], ...S } })).result;
    ok("taking away nothing is said", r.isError && /inspect/.test(r.content[0].text), r.content[0].text);
  }
  const o = await va("place_object", { model: "empire_mountain_05.wsmodel", at: [20, 60], ...S }),
    id = /gesture (\w+)/.exec(o)?.[1] + ".0";
  await va("move_object", { id, turn: 30, ...S });
  await va("copy_objects", { ids: [id], by: [6, 0], ...S });
  {
    const r = (await rpc("tools/call", { name: "ground_to_object", arguments: { ids: [id], ...S } })).result;
    ok(
      "a mountain keeps its own ground, and it is said",
      r.isError && /mountain/.test(r.content[0].text),
      r.content[0].text,
    );
  }
  faits.add("ground_to_object");
  await va("replace_objects", { ids: [id], model: "empire_mountain_07.wsmodel", ...S });
  {
    const pose = async (x) =>
        /gesture (\w+)/.exec(await va("place_object", { model: "life:smoke_heavy", at: [x, 60], ...S }))?.[1] + ".0",
      f = await pose(30),
      g = await pose(31);
    await va("link_objects", { ids: [f, g], ...S });
    await va("place_copy", { like: f, at: [34, 60], turn: 90, ...S });
  }
  await va("remove_objects", { ids: [id], ...S });
  await va("bulldoze", { points: [[40, 78]], radius: 3, ...S });
  await va("draw_many", { gestures: [{ tool: "forest", args: { points: [[30, 80]], radius: 3 } }], ...S });
  await va("fix_warnings", { limit: 3, ...S });
  await va("history");
  await va("this_computer");
  await va("return_points");
  await va("undo", { count: 1 });
  await va("redo");
  {
    await va("draw_road", {
      points: [
        [92, 66],
        [112, 72],
      ],
      ...S,
    });
    const t = await va("map_overview"),
      r = (await rpc("tools/call", { name: "fix_bridge", arguments: { bridge: [104, 70], ...S } })).result;
    faits.add("fix_bridge");
    ok("fix_bridge", !r.isError || /bridge/i.test(r.content[0].text), r.content[0].text.split("\n")[0].slice(0, 110));
  }
  await va("parchment");
  await va("export_map");
  await va("new_map", { name: "isle", width: 60, height: 50, start: "sea", look: "example", ...S });
  await va("shape_land", { points: [[30, 25]], radius: 16, level: 0.8, flat: 1, ...S });
  await va("place_town", { name: "Islehold", at: [30, 33], ...S });
  await va("shape_coast", S);
  await va("set_harbour", { town: "Islehold", ...S });
  await va("move_land", {
    outline: [
      [30, 4],
      [48, 12],
      [50, 25],
      [48, 38],
      [30, 45],
      [12, 38],
      [10, 25],
      [12, 12],
    ],
    by: [2, -2],
    ...S,
  });
  const non = TOUS.filter((t) => !faits.has(t) && !AILLEURS[t]);
  ok("every tool has been called, or says why not", !non.length, non.join(" "));
  const faux = Object.keys(AILLEURS).filter((t) => !TOUS.includes(t));
  if (faux.length) console.log("       not offered here: " + faux.join(" "));
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  const g = await fetch(`http://127.0.0.1:${PORT}/api/ping`)
    .then((r) => r.json())
    .catch(() => null);
  if (g?.app === "cartographe")
    try {
      process.kill(g.pid);
    } catch {}
  p.kill();
  await new Promise((r) => setTimeout(r, 400));
  await rm(D, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
