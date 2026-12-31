// code.test.mjs - the map made by code alone : the command line, the map in letters and numbers, the rehearsal, the repairs. No picture is asked for.     node tests/code.test.mjs
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { Carte, centreDe, hexDe } from "../app/noyau.js";
import { charge } from "../server/charger.mjs";
import { GUIDE, REMEDES } from "../server/guide.mjs";
const D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = await new Promise((r) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => r(port));
    });
  });
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
const env = { ...process.env, CARTOGRAPHE_CARTES: D, CARTOGRAPHE_PORT: String(PORT) };
let rates = 0;
const ok = (t, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", t, d);
};
const cmd = (mots, entree) =>
  new Promise((bon) => {
    const p = spawn(process.execPath, [join(ICI, "mcp.mjs"), ...mots], { env, stdio: ["pipe", "pipe", "pipe"] });
    let o = "",
      e = "";
    p.stdout.on("data", (d) => (o += d));
    p.stderr.on("data", (d) => (e += d));
    p.stdin.end(entree || "");
    p.on("close", (code) => bon({ code, o, e }));
  });
const dit = async (outil, args = {}) => {
  const r = await cmd([outil, "-", "--json"], JSON.stringify({ map: "example", ...args }));
  try {
    return { ...r, j: JSON.parse(r.o) };
  } catch {
    return { ...r, j: { text: r.o + r.e } };
  }
};
const TOUS = (await cmd(["tools"])).o.split("\n").map((l) => l.split(" ")[0]);
try {
  let r = await cmd(["tools"]);
  ok("every tool in one line", r.code === 0 && /^draw_river /m.test(r.o) && /^read_area /m.test(r.o));
  r = await cmd(["help", "draw_river"]);
  ok("the parameters of one tool", r.code === 0 && /points \*/.test(r.o));
  r = await cmd(["list_factions"]);
  ok("the factions are listed, or their absence is said", r.code === 0 && /factions/.test(r.o), r.o.split("\n")[0]);
  r = await cmd(["guide"]);
  ok("the guide opens without a map", r.code === 0 && r.o.includes("read_area"), r.e);
  ok(
    "the guide only names tools that exist",
    (() => {
      const T = new Set(TOUS),
        m = [...Object.values(GUIDE), ...Object.values(REMEDES)]
          .join(" ")
          .match(/\b[a-z]+_[a-z_]+\b/g)
          .filter(
            (q) => !T.has(q) && !["dry_run", "find_the_way", "place_name"].includes(q) && !Object.hasOwn(REMEDES, q),
          );
      m.length && console.log("      ", m.join(" "));
      return !m.length;
    })(),
  );
  r = await dit("read_area", { frame: [0, 0, 60, 40] });
  ok("a frame in letters", r.j.rows?.length === 40 && r.j.rows.every((l) => l.length === 60 && !l.includes("?")));
  r = await dit("read_area", { frame: [10, 10, 8, 6], layer: "height" });
  ok("a frame in heights", r.j.rows?.length === 6 && r.j.rows.flat().every(Number.isFinite));
  r = await dit("read_area", { frame: [0, 0, 120, 90] });
  ok("too large says what to do", r.code === 1 && /every = 2/.test(r.j.text), r.j.text);
  {
    const { sc, b } = await charge("example", D),
      c = new Carte(sc, b);
    let n = 0;
    for (const [q, l] of [
      [10, 10],
      [11, 10],
      [57, 40],
      [58, 41],
      [119, 89],
      [1, 0],
    ]) {
      const [x, z] = centreDe(c, q, l),
        i = await dit("inspect", { at: [q, l] }),
        h = hexDe(c, x, z);
      if (h[0] === q && h[1] === l && i.j.text.startsWith(`Hex ${q}, ${l}:`)) n++;
      else console.log("      ", q, l, "->", i.j.text.split("\n")[0]);
    }
    ok("the hex asked for is the hex that answers, odd columns too", n === 6, n + " of 6");
  }
  r = await dit("read_line", { points: ["Aubercourt", "Vieux-Moulin"] });
  ok(
    "a line hex by hex",
    Array.isArray(r.j) && r.j.length > 20 && r.j.every((q) => q.hex && Number.isFinite(q.height) && q.terrain),
    r.j.length + " hexes",
  );
  r = await dit("find_places", { frame: [0, 0, 120, 90], limit: 3 });
  const P = r.j;
  ok("places for a town", Array.isArray(P) && P.length === 3, JSON.stringify(P[0]));
  const G = [
    { tool: "place_town", args: { name: "Codeville", at: P[0].hex } },
    { tool: "draw_road", args: { points: ["Codeville", "Aubercourt"], find_the_way: true } },
  ];
  const avant = (await dit("history")).j.text;
  r = await dit("draw_many", {
    gestures: [
      ...G,
      { tool: "place_town", args: { name: "Lost", at: P[0].hex } },
      { tool: "place_town", args: { name: "Away", at: [900, 2] } },
    ],
    dry_run: true,
  });
  ok(
    "a rehearsal says what holds and what does not",
    r.code === 0 &&
      /1\. place_town would be accepted/.test(r.j.text) &&
      /4\. place_town would be REFUSED/.test(r.j.text) &&
      /\[overlap\][^]*-> move_object/.test(r.j.text),
    r.j.text.split("\n").slice(0, 4).join(" / "),
  );
  ok(
    "and keeps nothing",
    (await dit("history")).j.text === avant && !(await dit("map_overview")).j.text.includes("Codeville"),
  );
  await writeFile(join(D, "build.json"), JSON.stringify(G.map((g) => ({ ...g, args: { map: "example", ...g.args } }))));
  r = await cmd(["run", join(D, "build.json")]);
  ok("a file of gestures", r.code === 0 && /Codeville|gesture g/.test(r.o), r.e || r.o.split("\n").slice(-2).join(" "));
  {
    const f = join(D, "refused.json");
    await writeFile(
      f,
      JSON.stringify([
        { tool: "place_town", args: { name: "Lost", at: [9000, 3] } },
        { tool: "place_town", args: { name: "Never", at: [10, 10] } },
        { tool: "check", args: {} },
      ]),
    );
    const q = await cmd(["run", f, "--map", "example"]);
    ok(
      "a refused gesture stops the file, and says what was left",
      q.code === 1 && /off the map/.test(q.o) && /Step 3 of the file was not run/.test(q.e) && !/Never done/.test(q.o),
      q.e,
    );
  }
  r = await dit("measure_march", { from: "Codeville", to: "Aubercourt" });
  ok("an army walks there", /turns/.test(r.j.text), r.j.text);
  r = await dit("draw_road", { points: ["Codeville", "Aubercourt"], widht: 1 });
  ok("a misspelt parameter is refused, with the good ones", r.code === 1 && /widht.*width/s.test(r.j.text));
  r = await cmd(["draw_road", "{points:[1]}"]);
  ok("bad JSON says how to do", r.code === 1 && /"@file/.test(r.e), r.e.trim());
  r = await cmd(["help", "run"]);
  ok("help knows the commands too", r.code === 0 && !/Unknown/.test(r.e), r.e);
  {
    const n = async () => ((await dit("check")).j.text.match(/\[repeated\]/g) || []).length,
      a = await n();
    await dit("fix_warnings", { type: "repeated" });
    const b = await n();
    ok("twin peaks are turned", a > 0 && b === 0, a + " then " + b);
  }
  r = await dit("fix_warnings", { type: "nothing" });
  ok("nothing to mend is said", r.code === 0 && /No warning/.test(r.j.text));
  r = await dit("share_land");
  r = await dit("undo", { count: 1 });
  ok("undo by code", /Taken back/.test(r.j.text), r.j.text);
  // ---- what a new AI stumbled on, on the 24th of December : the map in use, names made in the same list, every refusal at once, a whole region in one go, a clean stop
  const { RECETTE } = await import("../server/guide.mjs"),
    m = "my-map",
    gestures = RECETTE.gestures.map(([tool, args]) => ({ tool, args }));
  r = await cmd(["new_map", "-"], JSON.stringify(RECETTE.map));
  ok("a new map says how to name it", r.code === 0 && /"map": "my-map" in every call/.test(r.o), r.o || r.e);
  r = await cmd(["new_map", "-"], JSON.stringify({ name: "third", width: 40, height: 40 }));
  ok("a map can begin whatever is on the table", r.code === 0, r.o + r.e);
  r = await cmd(["read_area", "-"], JSON.stringify({ frame: [0, 0, 10, 10] }));
  ok("with two maps, a call that names none is refused", r.code === 1 && /Which map/.test(r.o + r.e), r.o);
  r = await cmd(["read_area", "-", "--map", m], JSON.stringify({ frame: [90, 70, 10, 10] }));
  ok("--map names it", r.code === 0, r.o.split("\n")[0]);
  r = await dit("draw_many", { map: m, gestures, dry_run: true });
  ok(
    "the recipe of the guide rehearses without a refusal, provinces included",
    r.code === 0 && !/REFUSED/.test(r.j.text),
    r.j.text
      .split("\n")
      .filter((l) => /REFUSED|^!/.test(l))
      .join(" / "),
  );
  ok("and without a serious warning", !/^! /m.test(r.j.text));
  r = await dit("draw_many", {
    map: m,
    dry_run: true,
    gestures: [
      { tool: "shape_land", args: { points: [[40, 60]], radius: 3 } },
      gestures.find((g) => g.args.name === "Oakford"),
      { tool: "draw_road", args: { points: ["Nowhere", [20, 20]] } },
      { tool: "set_province", args: { regions: ["Oakford"], province: "X" } },
      { tool: "share_land", args: {} },
      { tool: "set_province", args: { regions: ["Oakford"], province: "X" } },
    ],
  });
  ok(
    "a rehearsal says every refusal",
    /1\. .*REFUSED[^]*2\. .*accepted[^]*3\. .*REFUSED[^]*4\. .*REFUSED: This map has no region yet[^]*5\. .*accepted[^]*6\. .*accepted[^]*3 of 6/.test(
      r.j.text,
    ),
    r.j.text.split("\n").slice(0, 8).join(" / "),
  );
  r = await dit("draw_many", { map: m, gestures });
  ok(
    "the recipe is drawn whole",
    r.code === 0 && !/refused/.test(r.j.text) && /crossing|cross only by/.test(r.j.text),
    r.j.text
      .split("\n")
      .filter((l) => /draw_river|refused/.test(l))
      .join(" / "),
  );
  r = await dit("fix_warnings", { map: m });
  r = await dit("check", { map: m });
  ok("no serious warning at the end", /^0 serious/.test(r.j.text), r.j.text);
  r = await dit("list_regions", { map: m });
  ok("its provinces", /Silver Vale[^]*Westhaven \(capital\)[^]*East March/.test(r.j.text), r.j.text);
  r = await dit("read_line", { map: m, from: [36, 36], to: [36, 30] });
  ok("a line from a place to another", Array.isArray(r.j) && r.j.length === 7);
  r = await dit("read_area", { map: m, frame: [30, 28, 12, 10] });
  ok(
    "a road over a river has its letter",
    r.j.rows?.some((l) => l.includes("B")),
    r.j.rows?.join(" "),
  );
  r = await dit("draw_many", {
    map: m,
    gestures: [
      { tool: "name_landmark", args: { name: "Old Stone", at: [20, 40] } },
      { tool: "draw_road", args: { points: ["Nowhere", [2, 2]] } },
      { tool: "forest", args: { points: [[20, 40]], radius: 2 } },
    ],
  });
  ok(
    "a refusal says what is left to do",
    r.code === 1 || /NOT DONE, because of it: forest/.test(r.j.text),
    r.j.text.split("\n").slice(0, 5).join(" / "),
  );
  r = await cmd(["guide"]);
  ok(
    "one page holds everything",
    r.o.length < 18000 && /EVERY TOOL/.test(r.o) && /RECIPE/.test(r.o),
    r.o.length + " letters",
  );
  r = await cmd(["guide", "water"]);
  ok("one subject", r.code === 0 && r.o.length < 1500);
  r = await cmd(["help", "forest", "dress"]);
  ok("help on several tools", /FOREST[^]*DRESS/.test(r.o));
  r = await cmd(["stop"]);
  ok("a clean stop", r.code === 0 && /is stopped/.test(r.o), r.o + r.e);
  await new Promise((q) => setTimeout(q, 800));
  r = await cmd(["stop"]);
  ok("nothing left running", /not running/.test(r.o), r.o + r.e);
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
  await new Promise((r) => setTimeout(r, 400));
  await rm(D, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
