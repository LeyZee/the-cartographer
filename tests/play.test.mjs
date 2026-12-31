// play.test.mjs - what "Play my map" says and offers, for a computer that has nothing, one that has everything, and a road that stops. No game, no browser.
import { assez, caime, helpers, memory, needsOf, together, WANTED } from "../server/needs.mjs";
import { join } from "node:path";
let mal = 0;
const ok = (n, v, d = "") => {
  mal += !v;
  console.log(v ? "  ok  " : "FAILED", n, v ? "" : d);
};
ok(
  "versions are compared as numbers",
  assez("1.10.0", "1.9.3") && assez("5.3", "5.3.0") && !assez("5.0.6", "5.3.0") && !assez("", "1.0"),
);
const G = 2 ** 30,
  F = new Set(),
  T = {},
  M = {
    existe: (f) => F.has(f),
    liste: (d) => [...F].filter((f) => f.startsWith(d)).map((f) => f.slice(d.length + 1).split(/[\\/]/)[0]),
    lit: (f) => T[f] || "",
    env: { LOCALAPPDATA: "L" },
    libre: () => 9.8 * G,
    taches: () =>
      `"msedge.exe","1","Console","1","2\u202f000\u202f000 K"\r\n"msedge.exe","2","Console","1","1,700,000 K"\r\n"ChatGPT.exe","3","Console","1","2.100.000 K"\r\n"svchost.exe","4","Services","0","900,000 K"\r\n"notepad.exe","5","Console","1","20,000 K"`,
    jeu: () => ({ game: { state: "ready" }, kit: { state: "missing" } }),
  };
ok("no CAIME: missing", caime("", M).state === "missing");
const C = join("L", "CampaignMapToolkit", "current");
F.add(join(C, "CAIME.exe"));
T[join(C, "sq.version")] = "<package><metadata><version>1.1.0</version></metadata></package>";
ok("an old CAIME is said, with its version", caime("", M).state === "old" && caime("", M).version === "1.1.0");
T[join(C, "sq.version")] = "<version>1.3.0</version>";
ok(
  "the right CAIME is found where its installer puts it",
  caime("", M).state === "ready" && caime("", M).path === join(C, "CAIME.exe"),
);
F.add(join("H", "AtlasWH3-1.2.1", "AtlasWH3.Cli.exe")).add(join("H", "rpfm-v5.0.6", "rpfm_server.exe"));
ok("a helper too old does not count", helpers("H", M).state === "missing");
F.add(join("H", "rpfm-v5.4.0", "rpfm_server.exe")).add(join("H", "rpfm-v5.3.0", "rpfm_server.exe"));
ok(
  "the newest helper is taken",
  helpers("H", M).state === "ready" && helpers("H", M).rpfm.includes("5.4.0"),
  helpers("H", M),
);
{
  let n = 0,
    t = 0;
  const f = together(
      () => ++n,
      3000,
      () => t,
    ),
    a = [f(), f()];
  t = 2900;
  a.push(f());
  t = 3100;
  a.push(f());
  ok("a slow question is asked once for all who ask at the same moment", a.join() === "1,1,1,2", a.join());
  let lu = 0;
  const q = memory(
    {
      libre: () => 1e9,
      taches: () => {
        lu++;
        return "";
      },
    },
    true,
  );
  ok(
    "on the way to the game, the programs of the computer are not listed again and again",
    lu === 0 && q.free === 1e9 && !q.top.length,
    lu,
  );
}
const m = memory(M);
ok(
  "the programs that take the most, added up by name, whatever the thousands look like",
  m.top.length === 2 &&
    m.top[0].name === "Edge" &&
    Math.round(m.top[0].size / 1024) === 3700000 &&
    m.top[1].name === "ChatGPT",
  JSON.stringify(m),
);
ok("with enough memory, nobody is named", memory({ ...M, libre: () => 20 * G }).top.length === 0);
ok(
  "everything together",
  needsOf({ helpers: "H" }, M).kit.state === "missing" && needsOf({ helpers: "H" }, M).memory.wanted === WANTED.memory,
);
// the page, drawn on a paper of our own
const un = (t) => {
  const e = {
    t,
    a: {},
    f: [],
    className: "",
    dataset: {},
    append(...x) {
      this.f.push(...x);
    },
    replaceChildren(...x) {
      this.f = x;
    },
    setAttribute(k, v) {
      this.a[k] = String(v);
    },
    style: {},
  };
  return e;
};
globalThis.document = {
  createElement: un,
  createElementNS: (_, t) => un(t),
  querySelector: () => null,
  body: un("body"),
  documentElement: { style: { setProperty() {} }, dataset: {}, lang: "en" },
};
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { playPage, STEPS } = await import("../app/play-view.js"),
  mots = (e) => (e == null ? "" : typeof e === "string" ? e : (e.f || []).map(mots).join(" ")),
  tous = (e, q, L = []) => {
    if (e && typeof e === "object") {
      q(e) && L.push(e);
      (e.f || []).forEach((x) => tous(x, q, L));
    }
    return L;
  };
let tab = "play";
const pret = {
    game: { state: "ready" },
    kit: { state: "ready" },
    caime: { state: "ready", version: "1.3.0" },
    helpers: { state: "ready" },
    memory: { free: 18 * G, wanted: 14.5 * G },
  },
  o = {
    card: { title: "Ash", facts: "", lord: "Bretonnia" },
    needs: pret,
    run: null,
    played: null,
    mod: { name: "Ash", author: "", file: "ash.pack", size: 9e7 },
    expert: { until: "game", keep: "", prefix: "ash", mods: [], extras: 0, map: "ash" },
  };
const page = (x = {}) => {
  const dit = [],
    P = { f: playPage({ ...o, tab, ...x }, (...a) => dit.push(a)) };
  return {
    P,
    dit,
    mots: mots(P),
    gros: tous(P, (e) => e.className === "gros")[0],
    bouton: (t) => tous(P, (e) => e.t === "button" && mots(e).trim() === t)[0],
  };
};
let p = page();
ok(
  "ready: the red button plays",
  mots(p.gros).trim() === "Play my map" && !("disabled" in p.gros.a) && (p.gros.onclick(), p.dit[0][0] === "play"),
);
p = page({ needs: { ...pret, caime: { state: "missing" }, helpers: { state: "missing", size: WANTED.size } } });
ok(
  "something is missing: the red button gets it, and is never grey",
  mots(p.gros).trim() === "Get ready to play" &&
    !("disabled" in p.gros.a) &&
    (p.gros.onclick(), p.dit[0][0] === "prepare"),
);
ok(
  "what is missing has its own button, what is there is only stamped",
  p.bouton("Open its page") &&
    p.bouton("Fetch them (365 MB)") &&
    /2 of 4/.test(p.mots) &&
    tous(p.P, (e) => /besoin fini/.test(e.className)).length === 2,
  p.mots,
);
p = page({ tab: "mod", needs: { ...pret, caime: { state: "missing" } } });
ok(
  "no mod can be made yet: the button leads to what is missing",
  p.bouton("Get ready first") && !p.bouton("Make my mod"),
);
p = page({ tab: "play", needs: { ...pret, memory: m } });
ok(
  "little memory is said, and does not forbid",
  /Edge \(3\.5 GB\), ChatGPT \(2\.0 GB\)/.test(p.mots) &&
    mots(p.gros).trim() === "Play my map" &&
    !("disabled" in p.gros.a),
  p.mots,
);
p = page({ run: { now: "land", steps: { read: { ok: true, seconds: 2 }, hexes: { ok: true, seconds: 21 } } } });
ok(
  "on the way: six steps, and a button to stop",
  tous(p.P, (e) => e.a?.["data-step"]).length === Object.keys(STEPS).length && p.bouton("Stop") && !p.gros,
);
p = page({
  run: {
    stopped: { what: "No army can walk there.", then: "Open a pass.", show: "Show me where" },
    steps: { hexes: { ok: false, why: "Here." } },
  },
});
ok(
  "stopped: why, what to do, where, and play again",
  /No army can walk there/.test(p.mots) && mots(p.gros).trim() === "Show me where" && p.bouton("Try again"),
);
p = page({ tab: "mod", mod: { ...o.mod, made: true } });
ok(
  "a mod that is made says where it is and what to do with it",
  /It is a mod now/.test(p.mots) &&
    p.bouton("Show me the file") &&
    /Mod Manager/.test(p.mots) &&
    p.bouton("Open the launcher") &&
    p.bouton("Take it out of the game"),
);
const lords = [
  { key: "a", faction: "A", home: "Ashford", on: true },
  { key: "b", faction: "B", home: "Birchwood" },
];
p = page({ tab: "play", card: { ...o.card, lords } });
tous(p.P, (e) => e.t === "button" && /Birchwood/.test(mots(e)))[0].onclick();
ok("a click on a shield chooses who one plays", p.dit[0]?.[0] === "lord" && p.dit[0][1] === "b", p.dit);
p = page({ busy: "Steam is closed: start it first" });
ok(
  "when the game cannot start, it is said and the button waits",
  /Not now: steam is closed/.test(p.mots) && "disabled" in p.gros.a,
);
p = page({ needs: { ...pret, helpers: { state: "missing", size: 1, error: "GitHub does not answer." } } });
ok("a fetch that failed says why", /GitHub does not answer/.test(p.mots) && p.bouton("Try again"));
// what the map table keeps, and where a trip stands
const { choose, choices, halteDe, runOf } = await import("../server/play.mjs"),
  { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } = await import("node:fs"),
  { tmpdir } = await import("node:os"),
  D = mkdtempSync(join(tmpdir(), "Élodie's Łódź ")),
  refuse = (q) => {
    try {
      choose(D, q);
      return null;
    } catch (e) {
      return e.message;
    }
  };
choose(D, { name: " The  Vale ", author: "Leo", file: "vale.pack", keep: "land" }, D);
ok(
  "the choices are kept, and tidied",
  JSON.stringify(choices(D)) === '{"name":"The Vale","author":"Leo","file":"vale.pack","keep":"land"}',
  JSON.stringify(choices(D)),
);
choose(D, { keep: "", name: "" });
ok("an empty one is given back to the map", !("keep" in choices(D)) && !("name" in choices(D)));
ok(
  "what is wrong is refused with a reason",
  /Small letters/.test(refuse({ file: "Mon Pack" })) &&
    /already/.test(refuse({ prefix: "wh3_x" })) &&
    /Nothing called/.test(refuse({ evil: 1 })),
);
ok("a prefix of one's own is taken", !refuse({ prefix: "ash" }));
const noms = [
  "Export",
  "Minimap",
  "Every road can be marched",
  "Hexes, regions and roads",
  "No army inside the rock",
  "Terry project",
  "Rehearsal of the steps of the game",
  "The pilot is kept",
  "Compile the terrain (BOB)",
  "Game map (CAIME)",
  "Both packs",
  "The game computes the start (25 s)",
  "The start comes home",
  "Both packs, with the start",
  "Kept beside your map, ready to be played again",
  "The game opens on your map",
];
let la = "read";
const vues = noms.map((n) => (la = halteDe(n, la)));
ok(
  "each step of the workshop has its stop, and one never walks back",
  vues.join(" ") === "read read read hexes hexes land land land land land pack start start start open open",
  vues,
);
let r = runOf({
  running: {
    steps: [
      { step: "Export", ok: true, seconds: 2 },
      { step: "Terry project", ok: null },
    ],
  },
});
ok("a stop that was jumped over is done", r.now === "land" && r.steps.hexes.ok && r.steps.read.ok);
r = runOf({
  error: "No army can walk there. Open a pass",
  last: {
    steps: [
      { step: "Export", ok: true },
      { step: "No army inside the rock", ok: false },
    ],
  },
});
ok(
  "a stop says what, then what to do",
  r.stopped.what === "No army can walk there." && r.stopped.then === "Open a pass" && r.steps.hexes.ok === false,
  r,
);
ok("stopped by hand is not a fault", runOf({ play: { error: "You stopped it", steps: [] } }) === null);
ok("nothing on its way: nothing to show", runOf({ last: { ok: true, steps: [] } }) === null);
r = runOf({
  play: {
    error: "The game has no piece for the shore here: hex 12, 34",
    steps: [{ step: "Compile the terrain (BOB)", ok: false }],
  },
  last: { ok: true, steps: [] },
});
ok("a place is shown on the map", r.stopped.at?.join() === "12,34" && r.stopped.show, r);
// the two helpers : the seal of each file, a file that lies, and what is there already is left alone
const { fetchHelpers } = await import("../server/needs.mjs"),
  { createHash } = await import("node:crypto"),
  { spawnSync } = await import("node:child_process"),
  z = join(D, "a.zip");
if (process.platform !== "win32" && spawnSync("zip", ["-v"]).status === 0) {
  mkdirSync(join(D, "in"));
  writeFileSync(join(D, "in", "tool.exe"), "x");
  writeFileSync(join(D, "in", "big.pdb"), "y");
  spawnSync("zip", ["-qj", z, join(D, "in", "tool.exe"), join(D, "in", "big.pdb")]);
  const b = readFileSync(z),
    S = [
      {
        dossier: "tool-1",
        exe: "tool.exe",
        size: b.length,
        url: "u",
        sha256: createHash("sha256").update(b).digest("hex"),
      },
    ],
    H = join(D, "helpers");
  let n = 0,
    p100 = 0;
  const web = async () => {
    n++;
    return new Response(b);
  };
  let e = null;
  await fetchHelpers(H, () => {}, [{ ...S[0], sha256: "0" }], web).catch((x) => {
    e = x.message;
  });
  ok(
    "a file without its seal is thrown away",
    /did not arrive whole/.test(e) && !existsSync(join(H, "tool-1")) && !existsSync(join(H, "tool-1.zip.part")),
    e,
  );
  await fetchHelpers(
    H,
    (p) => {
      p100 = p;
    },
    S,
    web,
  );
  ok(
    "a good one is unpacked, without what is useless",
    existsSync(join(H, "tool-1", "tool.exe")) && !existsSync(join(H, "tool-1", "big.pdb")) && p100 === 100,
  );
  await fetchHelpers(H, () => {}, S, web);
  ok("and is never fetched twice", n === 2, n);
}
{
  const { part, left } = await import("../app/play-view.js"),
    { shown } = await import("../server/needs.mjs"),
    P = { stops: ["read", "hexes", "land"], expect: { read: 40, hexes: 20, land: 30 }, spent: { read: 20 } },
    dit = (k, d, M) => {
      try {
        return shown(k, d, M);
      } catch (e) {
        return e.message;
      }
    };
  ok(
    "the ring fills with the time, and never closes by itself",
    part(P, "read") === 0.5 && part({ ...P, spent: { read: 400 } }, "read") < 1 && part(null, "read") === 0,
  );
  ok(
    "the time that is left is the stop in hand and those that follow",
    left(P, "read") === "About 1 min left." &&
      left(P, "land") === "About 30 s left." &&
      /still working/.test(left({ ...P, spent: { read: 90 } }, "read")),
    [left(P, "read"), left(P, "land")],
  );
  const F = new Set([
      join("T", "RPFM", "rpfm_server.exe"),
      join("Old", "rpfm_ui.exe"),
      join("C", "current", "CAIME.exe"),
      join("H", "AtlasWH3-1.2.1", "AtlasWH3.Cli.exe"),
    ]),
    M = {
      existe: (f) => F.has(f),
      liste: (d) => (d === "T" ? ["other", "RPFM"] : d === "H" ? ["AtlasWH3-1.2.1"] : []),
      lit: () => "<version>1.3.0</version>",
      env: {},
      version: () => "5.3.4",
    };
  ok(
    "a tool in a folder of one's own is found, itself or just inside",
    dit("rpfm", join("T", "RPFM"), M) === join("T", "RPFM") &&
      dit("rpfm", '"T"', M) === join("T", "RPFM") &&
      dit("caime", "C", M) === "C",
  );
  ok(
    "the wrong folder, and a tool too old, are told apart",
    /rpfm_server\.exe is not in/.test(dit("rpfm", "C", M)) &&
      /older than 5\.3/.test(dit("rpfm", "Old", M)) &&
      /version 5\.1\.0, and we need 5\.3 or later/.test(dit("rpfm", "T", { ...M, version: () => "5.1.0" })),
    dit("rpfm", "Old", M),
  );
  const a = helpers("H", M),
    b = helpers("H", M, { rpfm: join("T", "RPFM") });
  ok(
    "one's own RPFM serves, and is not fetched again",
    a.state === "missing" &&
      a.lacks.join() === "RPFM" &&
      a.size < WANTED.size &&
      b.state === "ready" &&
      b.rpfm === join("T", "RPFM", "rpfm_server.exe"),
    a,
  );
  ok("a folder that is gone gives the search back", helpers("H", M, { rpfm: "Gone" }).lacks.join() === "RPFM");
}
console.log(mal ? mal + " FAILED" : "all good");
process.exit(mal ? 1 : 0);
