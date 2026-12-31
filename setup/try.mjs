// try.mjs - installs, updates, breaks and removes The Cartographer for real, in a new folder. Nothing is written in the registry nor in the Start menu.
//   node setup/try.mjs <folder made by build.mjs> <new folder> [round]
// With a round, 2 and more, it works again in the same folder: a fault that comes once in thirty is found by repeating. Everything it saw is in trace-<round>.txt.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join, resolve } from "node:path";

const [MADE, T] = process.argv.slice(2, 4).map((d) => resolve(d)),
  ROUND = +process.argv[4] || 1;
if (!T || (ROUND === 1 && existsSync(T))) throw Error("node setup/try.mjs <folder made by build.mjs> <new folder>");
mkdirSync(T, { recursive: true });
const SETUP = join(MADE, "The-Cartographer-Setup.exe"),
  DIR = join(T, "é & Co", "The Cartographer"),
  DATA = join(T, "data-" + ROUND),
  TRACE = join(T, `trace-${ROUND}.txt`),
  DOCS = join(T, "documents"),
  EXE = join(DIR, "The Cartographer.exe"),
  WHOLE = "The Cartographer.exe app installed.json runtime",
  W = process.env.SystemRoot,
  // a computer with nothing on it: neither Node nor Python can be found by chance
  BARE = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(path|pythonpath|pythonhome|node_|cartograph|prettier)/i.test(k)));
Object.assign(BARE, { Path: `${W}\\System32;${W}`, CARTOGRAPHER_NO_WINDOW: "1", CARTOGRAPHE_PORT: "4577", CARTOGRAPHE_DOCUMENTS: DOCS });
let bad = 0;
const t00 = Date.now(),
  note = (m) => appendFileSync(TRACE, `${((Date.now() - t00) / 1000).toFixed(2)}  ${m}\n`);
const ok = (c, m, more = "") => {
  if (!c) bad++;
  note(`${c ? "ok" : "FAILED"} - ${m}${c ? "" : "  " + more}`);
  console.log(`${c ? "ok" : "FAILED"} - ${m}${c ? "" : "  " + more}`);
};
// a copy of our own: the one of Node.js breaks on a folder with accents
const copy = (a, b, take = () => true) => {
  if (!take(a)) return;
  if (!statSync(a).isDirectory()) return copyFileSync(a, b);
  mkdirSync(b, { recursive: true });
  for (const n of readdirSync(a)) copy(join(a, n), join(b, n), take);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let last;
const go = (exe, a, env = {}) =>
  new Promise((r) => {
    const p = (last = spawn(exe, a, { env: { ...BARE, ...env }, windowsHide: true }));
    let out = "",
      err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    const t0 = Date.now();
    p.on("exit", (code) =>
      setTimeout(() => {
        p.stdout.destroy();
        p.stderr.destroy();
        note(`   ${a.join(" ").slice(0, 60)} -> ${code}  ${out.trim()}  ${err.trim()}  [${inside()}]`);
        r({ code, out: out.trim(), err: err.trim(), s: (Date.now() - t0) / 1000 });
      }, 150),
    );
  });
const install = (more = [], env) => go(SETUP, ["/silent", `/dir=${DIR}`, `/data=${DATA}`, "/trial", ...more], env);
const start = (env) => go(EXE, ["/silent"], env);
const sheet = () => JSON.parse(readFileSync(join(DIR, "installed.json"), "utf8"));
// the starter that runs cannot remove itself: its former file goes at the next start
const inside = () =>
  existsSync(DIR)
    ? readdirSync(DIR)
        .filter((n) => !n.endsWith(".exe.old"))
        .sort()
        .join(" ")
    : "nothing";
const base = () => `http://127.0.0.1:${JSON.parse(readFileSync(join(DATA, "maps", ".open.json"), "utf8")).port}`;
const alive = async () => {
  try {
    return (await (await fetch(base() + "/api/ping", { signal: AbortSignal.timeout(8000) })).json()).ok; // a loaded computer is slow, not dead
  } catch (e) {
    note("   no answer: " + e.message);
    return false;
  }
};
const sleep = async () => {
  try {
    await fetch(base() + "/api/arret", { method: "POST", headers: { "x-cartographe": "1" } });
  } catch {}
  for (let i = 0; i < 40 && (await alive()); i++) await wait(100);
};
const person = async () => {
  const c = new AbortController();
  const s = await fetch(base() + "/api/carte/example/flux?client=person", { signal: c.signal });
  s.body.getReader().read().catch(() => {});
  await wait(300);
  return c;
};

// ---- what must be refused, and leave nothing
let r = await install([], { CARTOGRAPHER_FREE_BYTES: "50000000" });
ok(r.code === 1 && /too full/.test(r.err) && !existsSync(DIR), "a full disk is said before anything is written", r.err + inside());
mkdirSync(DIR, { recursive: true });
writeFileSync(join(DIR, "my thesis.txt"), "mine");
r = await install();
ok(r.code === 1 && /already holds/.test(r.err) && inside() === "my thesis.txt", "a folder that holds something else is left alone", r.err + inside());
rmSync(join(DIR, "my thesis.txt"));
r = await go(SETUP, ["/silent", `/dir=${process.env.ProgramFiles}\\The Cartographer`, `/data=${DATA}`, "/trial"]);
ok(r.code === 1 && /administrator/.test(r.err), "Program Files is refused with its reason", r.err);
const hurt = Buffer.from(readFileSync(SETUP));
for (let i = 0; i < 64; i++) hurt[Math.floor(hurt.length * 0.6) + i] ^= 0x5a;
const HURT = join(T, "hurt.exe");
writeFileSync(HURT, hurt);
r = await go(HURT, ["/silent", `/dir=${DIR}`, `/data=${DATA}`, "/trial"]);
ok(
  r.code === 1 && /not whole/.test(r.err) && !existsSync(join(DIR, "app")) && !existsSync(join(DIR, "app.new")),
  "a damaged download is recognised, and leaves nothing",
  r.err + inside(),
);

// ---- cut in the middle, then for good
const cut = install();
for (let i = 0; i < 1500 && !existsSync(join(DIR, "runtime.new", "python")); i++) await wait(20);
last.kill();
await cut;
ok(!existsSync(join(DIR, "installed.json")), "cut in the middle: it does not pass for installed", inside());
r = await install();
ok(r.code === 0 && inside() === WHOLE, `installed after the cut, in ${r.s.toFixed(0)} s, in a folder with accents`, r.err + inside());
if (r.code) process.exit(1);
const V = sheet().version;
r = await start();
ok(r.code === 0 && r.out.endsWith("started " + V) && (await alive()), `it starts without Node nor Python on the computer (${r.s.toFixed(1)} s)`, r.out + r.err);
ok(/<canvas/.test(await (await fetch(base())).text()), "the page of the table comes");
await wait(1500);
ok(await alive(), "it stays there once the starter has left");
const maps = JSON.stringify(await (await fetch(base() + "/api/cartes")).json());
ok(maps.includes("example"), "the example map is drawn", maps.slice(0, 200));
// the Python of the setup looks nowhere but in its own folder: 0.2.0 left with an export that could not find its own files
const out = await (await fetch(base() + "/api/carte/example/exporter", { method: "POST", headers: { "x-cartographe": "1" }, body: "{}" })).json();
ok(out.folder && existsSync(join(out.folder, "painted.json")), "the installed copy exports a map with its own Python", JSON.stringify(out).slice(0, 300));
for (const n of ["extract", "library", "prepare_render"]) {
  r = await go(join(DIR, "runtime", "python", "python.exe"), ["-B", join(DIR, "app", "engine", n + ".py")]);
  ok(!/ModuleNotFoundError|ImportError/.test(r.out + r.err), `${n}.py finds its own files`, (r.out + r.err).slice(-300));
}
r = await go(join(DIR, "runtime", "node", "node.exe"), [join(DIR, "app", "mcp.mjs"), "list_maps", "{}"]);
ok(r.code === 0 && /example/.test(r.out), "an AI reaches the same maps through the installed copy", r.out + r.err);
r = await start();
ok(r.code === 0, "a second click finds the table already open", r.out + r.err);

// ---- installed again while the window is open
let open = await person();
const again = install();
await wait(9000);
ok((await alive()) && existsSync(join(DIR, "app")), "installing again waits while the window is open, and closes nothing by force");
open.abort();
r = await again;
ok(r.code === 0 && inside() === WHOLE, "it goes on by itself once the window is closed", r.err + inside());

// ---- updates, from a feed on this computer
const FEED = join(T, "feed");
mkdirSync(FEED, { recursive: true });
let asked = 0;
const feed = createServer((q, a) => {
  asked++;
  const f = join(FEED, q.url.slice(1));
  if (!existsSync(f)) return a.writeHead(404).end();
  a.writeHead(200);
  a.end(readFileSync(f));
}).listen(0, "127.0.0.1");
await new Promise((good) => feed.on("listening", good));
const NET = { CARTOGRAPHER_FEED: `http://127.0.0.1:${feed.address().port}/` },
  look = () => go(EXE, ["/silent", "/look"], NET),
  label = JSON.parse(readFileSync(join(MADE, "update.json"), "utf8"));
const publish = (version, change, sum) => {
  const d = join(T, "app-" + version),
    f = `app-${version}.zip`;
  copy(join(DIR, "app"), d);
  change(d);
  const z = spawnSync(join(W, "System32", "tar.exe"), ["-a", "-c", "-f", join(FEED, f), "-C", d, ...readdirSync(d)]);
  if (z.status) throw Error("" + z.stderr);
  const app_sha256 = sum || createHash("sha256").update(readFileSync(join(FEED, f))).digest("hex");
  writeFileSync(join(FEED, "update.json"), JSON.stringify({ ...label, version, app_file: f, app_sha256 }));
};
r = await go(EXE, ["/silent", "/look"], { CARTOGRAPHER_FEED: "http://127.0.0.1:9/" });
ok(r.code === 0 && r.out === "none", "without internet it says nothing and goes on", r.out + r.err);
publish("8.0.0", () => {}, "0".repeat(64));
r = await look();
ok(r.out === "none" && !existsSync(join(DIR, "ready.json")) && !existsSync(join(DIR, "coming.zip")), "an update that is not whole is thrown away", r.out + inside());
publish("9.0.0", (d) => writeFileSync(join(d, "new.txt"), "9"));
r = await look();
ok(r.out === "9.0.0" && existsSync(join(DIR, "ready.json")), "a new version is brought beside", r.out + inside());
ok(!existsSync(join(DIR, "app", "new.txt")), "the version in use is not touched before the next start");
r = await start();
ok(
  r.out.endsWith("started 9.0.0, new") && existsSync(join(DIR, "app", "new.txt")) && inside() === WHOLE,
  "the next start takes it, and clears the former one",
  r.out + r.err + inside(),
);
await sleep();
publish("9.1.0", (d) => writeFileSync(join(d, "serveur.mjs"), "throw Error('this version is broken')"));
r = await look();
ok(r.out === "9.1.0", "a broken version is brought like another", r.out);
r = await start();
ok(
  r.code === 0 && /went back to 9\.0\.0/.test(r.out) && (await alive()) && sheet().version === "9.0.0" && inside() === WHOLE,
  "it does not start: the former one comes back and opens",
  r.out + r.err + inside(),
);
r = await look();
ok(r.out === "none", "and it is not proposed again", r.out);
writeFileSync(join(DIR, "installed.json"), JSON.stringify({ ...sheet(), updates: false }));
publish("9.2.0", () => {});
asked = 0;
r = await look();
ok(r.out === "none" && asked === 0, "updates switched off: not one question is sent", r.out + asked);
await sleep();

// ---- installed again with another folder for the maps
r = await go(SETUP, ["/silent", `/dir=${DIR}`, `/data=${join(T, "elsewhere")}`, "/trial"]);
const kept = r.code;
r = await start();
ok(kept === 0 && r.code === 0 && (await alive()), "installed again with another folder: it opens on the maps it already had", r.out + r.err);
await sleep();

// ---- cut between two versions
for (let i = 1; ; i++)
  try {
    renameSync(join(DIR, "app"), join(DIR, "app.old"));
    break;
  } catch (e) {
    note("   " + e.message); // the table has said goodbye, and Windows still holds its folder for a moment
    if (i > 50) throw e;
    await wait(200);
  }
r = await start();
ok(r.code === 0 && (await alive()), "a power cut between two versions mends itself", r.out + r.err + inside());

// ---- removed
const OTHER = join(T, "maps of somebody"),
  DRAWN = join(DATA, "maps", "mine");
mkdirSync(OTHER, { recursive: true });
writeFileSync(join(OTHER, "work.json"), "{}");
symlinkSync(OTHER, join(DATA, "maps", "linked"), "junction");
mkdirSync(DRAWN);
writeFileSync(join(DRAWN, "journal.json"), "[]");
open = await person();
r = await go(EXE, ["/uninstall", "/silent"]);
ok(r.code === 1 && /Close The Cartographer/.test(r.err) && existsSync(join(DIR, "app")), "removing waits for the window to be closed", r.err + inside());
open.abort();
await wait(500);
r = await go(EXE, ["/uninstall", "/silent"]);
ok(r.code === 0 && !existsSync(join(DIR, "app")) && !existsSync(join(DIR, "runtime")), "removed", r.err + inside());
for (let i = 0; i < 60 && existsSync(DIR); i++) await wait(100);
ok(!existsSync(DIR), "the program itself and its folder are gone too", inside());
ok(existsSync(join(OTHER, "work.json")) && existsSync(join(DRAWN, "journal.json")), "the maps are all there, and a link was never followed");

// ---- the version without an installer: no program of ours in it, and it finds the maps drawn with the installed one
const ZIP = readdirSync(MADE).find((n) => n.endsWith("-without-installer.zip")),
  LOOSE = join(T, "bare & é " + ROUND),
  HOME = join(T, "home-" + ROUND);
mkdirSync(LOOSE);
mkdirSync(join(HOME, "The Cartographer"), { recursive: true });
copy(join(DATA, "maps"), join(HOME, "The Cartographer", "maps"));
const opened = spawnSync(join(W, "System32", "tar.exe"), ["-x", "-f", join(MADE, ZIP), "-C", LOOSE], { windowsHide: true }),
  TOOL = join(LOOSE, "The Cartographer");
ok(opened.status === 0 && readdirSync(TOOL).sort().join() === "READ ME FIRST.txt,The Cartographer.cmd,app,runtime", "the version without an installer opens as one folder", existsSync(TOOL) ? readdirSync(TOOL).join() : "nothing");
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : /\.exe$/i.test(e.name) ? [e.name] : []));
ok(walk(TOOL).sort().join() === "node.exe,python.exe", "only Node.js and Python run there", walk(TOOL).join());
const table = spawn(join(TOOL, "runtime", "node", "node.exe"), ["serveur.mjs"], { cwd: join(TOOL, "app"), env: { ...BARE, LOCALAPPDATA: HOME }, windowsHide: true, stdio: "ignore" });
let there = null;
for (let i = 0; i < 100 && !there; i++) {
  await wait(300);
  there = await fetch("http://127.0.0.1:4577/api/cartes").then((r) => r.json()).catch(() => null);
}
ok(!!there, "it starts");
ok(existsSync(join(HOME, "The Cartographer", "maps", ".open.json")) && there?.some((m) => m.name === "example"), "it finds the maps of the installed one", JSON.stringify(there).slice(0, 200));
table.kill();
feed.close();
feed.closeAllConnections();
console.log(bad ? `${bad} FAILED` : "all good");
process.exit(bad ? 1 : 0);
