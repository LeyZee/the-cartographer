// export.test.mjs - a map with roads, regions and holders goes out by the menu's own way, and the files say what the window said. Needs Python.     node tests/export.test.mjs
import { spawn, spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { jeuDuKit, programme } from "../server/reglages.mjs";
import { attend, debout } from "./navigateur.mjs";

const D = await mkdtemp(join(tmpdir(), "cartographe-copie-"));
const PORT = 4549;
const U = `http://127.0.0.1:${PORT}`;
const env = { ...process.env, CARTOGRAPHE_CARTES: D, PYTHONIOENCODING: "utf-8" };
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
let failed = 0;
const ok = (name, good, detail = "") => {
  if (!good) failed++;
  console.log(good ? "  ok  " : "FAILED", name, detail);
};
const server = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], { env, stdio: "inherit" });
const post = (what, body, name = "example") =>
  fetch(`${U}/api/carte/${name}/${what}`, {
    method: "POST",
    headers: { "x-cartographe": "1", "content-type": "application/json" },
    body: JSON.stringify(body),
  }).then((r) => r.json());

try {
  await debout(U);
  const { sc, b } = await charge("example", D);
  const map = new Carte(sc, b);
  const gesture = async (op) => {
    const full = { id: "t" + Math.random().toString(36).slice(2), by: "you", ...op };
    const r = await post("op", { op: full, by: "you" });
    if (r.error) throw Error(`${op.op}: ${r.error}`);
    map.applique(structuredClone(full));
  };
  await gesture({ op: "regions" });
  const [first, second] = map.regions;
  await gesture({ op: "province", regions: [first.id], province: "Test March" });
  // what the land does : a snow, a loss and a battlefield by hand, a siege chosen, a tint
  const town = map.villes[0];
  await gesture({ op: "mark", what: "snow", mode: "lay", points: [[20, 20]], radius: 4, strength: 1, edge: 0.3 });
  await gesture({ op: "mark", what: "losses", value: "swamp", points: [[30, 30]], radius: 3 });
  await gesture({ op: "mark", what: "battles", value: "mountain_pass", points: [[30, 30]], radius: 3 });
  await gesture({ op: "siege", town: town.nom, map: "emp_fort" });
  await gesture({ op: "tint", mode: "dark", points: [[40, 20]], radius: 4, strength: 1 });
  await gesture({ op: "light", all: true, light: { mood: "golden" } });

  const r = await post("exporter", {});
  ok("the export answers", !r.error && r.folder, r.error || r.log);
  const out = r.folder;
  const files = await readdir(out);
  for (const f of [
    "map.json",
    "heights_8px_per_hex.png",
    "ground_8px_per_hex.png",
    "terrain_4px_per_hex.png",
    "roads_2px_per_hex.png",
    "objects.layer",
    "snow_2px_per_hex.png",
    "corruption_2px_per_hex.png",
    "climate_per_hex.png",
    "losses_per_hex.png",
    "color_overlay_8px_per_hex.png",
  ])
    ok("written: " + f, files.includes(f) && (await stat(join(out, f))).size > 100);
  // the same places, read in the pictures by another program than the one that painted them
  const at = [map.W, map.H, map.LX, map.LZ, town.x, town.z].join();
  const seen = spawnSync(programme("python"), [join(ICI, "tests", "read_rules.py"), out, at], { env, encoding: "utf8" });
  const lines = seen.stdout.trim().split(/\r?\n/).filter(Boolean);
  ok("the pictures were read", !seen.status && lines.length > 6, seen.stderr.slice(-300));
  for (const line of lines) ok(line.slice(3), line.startsWith("ok"));

  const said = JSON.parse(await readFile(join(out, "map.json"), "utf8"));
  ok("as many towns as in the window", said.towns.length === map.villes.length, said.towns.length);
  ok("as many rivers", said.rivers.length === map.eau.length, said.rivers.length);
  ok("the trees are there", said.trees.length > 0, said.trees.length);
  ok("as many regions", said.regions.length === map.regions.filter((q) => !q.void).length, said.regions.length);
  ok("the province goes out", said.regions.find((q) => q.id === first.id)?.province === "Test March");
  ok("so does the name of the others", said.regions.find((q) => q.id === second.id)?.name === second.name, second.name);
  const owners = said.region_hexes.flatMap(([owner, n]) => Array(n).fill(owner));
  const mine = map.C.P.a;
  ok("every hex keeps its owner", owners.length === mine.length && owners.every((v, i) => v === mine[i]), owners.length);

  // an export is also what one modder gives another : read back, it is the same land
  const kit = jeuDuKit();
  if (kit && existsSync(join(kit, "..", "data"))) {
    const e = spawnSync(programme("python"), [join(ICI, "engine", "extract.py"), "again", out], {
      env,
      cwd: ICI,
      encoding: "utf8",
    });
    const last = (e.stderr || e.stdout || "").trim().split("\n").at(-1).slice(0, 200);
    if (/Python module/.test(last)) console.log("NOT CHECKED: the export was not opened again.", last);
    else ok("the export opens as a new map", !e.status, last);
    if (!e.status) {
      const again = await charge("again", D);
      const copy = new Carte(again.sc, again.b);
      ok("with the same towns", copy.villes.length === map.villes.length, copy.villes.length);
      // every point of the relief, not a few : the brink of a cliff is where a copy of a copy wears away
      const gap = (one, other) => one.C.H.a.reduce((most, v, i) => Math.max(most, Math.abs(v - other.C.H.a[i])), 0);
      ok("and the same relief", gap(map, copy) < 0.001, gap(map, copy).toFixed(5));
      const wider = map.C.R.a.reduce((n, v, i) => n + (v > 0 !== copy.C.R.a[i] > 0), 0);
      ok("and roads as wide as they left", !wider, wider);
      ok("and the same regions", copy.regions.length === map.regions.length, copy.regions.length);
      const kept = copy.regions.find((q) => q.id === first.id);
      ok("with their names and provinces", kept?.name === first.name && kept?.province === "Test March", kept?.province);
      ok("and every hex in its own", copy.C.P.a.every((v, i) => v === mine[i]));

      const paint = (m) => ["K", "N", "V", "D", "U", "G"].map((k) => Buffer.from(m.C[k]?.a.buffer || []).toString("base64")).join();
      ok("and the paint: tint, snow, losses, battlefields", paint(copy) === paint(map));
      ok("and the lights, the siege", copy.campagne.light?.mood === "golden" && copy.villes.find((v) => v.nom === town.nom)?.siege === "emp_fort");

      const open = (name, folder) => {
        const run = spawnSync(programme("python"), [join(ICI, "engine", "extract.py"), name, folder], { env, cwd: ICI, encoding: "utf8" });
        if (run.status) throw Error((run.stderr || run.stdout).slice(-300));
        return charge(name, D).then((q) => new Carte(q.sc, q.b));
      };
      const next = await post("exporter", {}, "again");
      const third = await open("third", next.folder);
      ok("a copy of the copy has not moved at all", gap(copy, third) === 0, gap(copy, third).toFixed(5));
      // a painter retouches the picture of the heights : their hand wins over the exact one
      const brush = join(ICI, "tests", "raise_picture.py");
      const painted = spawnSync(programme("python"), [brush, join(next.folder, "heights_8px_per_hex.png")], { env, encoding: "utf8" });
      const fourth = await open("fourth", next.folder);
      const rise = fourth.haut(map.LX / 2, map.LZ / 2) - copy.haut(map.LX / 2, map.LZ / 2);
      ok("a retouched picture of the heights is obeyed", !painted.status && Math.abs(rise - 0.5) < 0.02, rise.toFixed(3));
    }
  } else console.log("       ", "the game is not here: the export was not opened again");
} catch (e) {
  failed++;
  console.log("FAILED", e.stack);
} finally {
  server.kill();
  await attend(400);
  await rm(D, { recursive: true, force: true }).catch(() => {});
}
console.log(failed ? failed + " FAILED" : "all good");
process.exit(failed ? 1 : 0);
