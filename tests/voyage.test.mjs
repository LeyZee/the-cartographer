// voyage.test.mjs - what the page "Play my map" asks and gets : the trip, the pack kept, the game opened, the mod put in the launcher and taken out. The trip and the game are made here.     node tests/voyage.test.mjs
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { voyages } from "../server/voyage.mjs";
let bad = 0;
const ok = (n, v, m = "") => {
    if (!v) bad++;
    console.log(v ? "  ok  " : "FAILED", n, v ? "" : typeof m === "string" ? m : JSON.stringify(m));
  },
  D = mkdtempSync(join(tmpdir(), "Élodie's Łódź ")),
  C = join(D, "maps"),
  J = join(D, "game"),
  data = join(J, "data");
mkdirSync(join(C, "vale"), { recursive: true });
mkdirSync(data, { recursive: true });
writeFileSync(join(data, "theirs.pack"), "theirs");
let dessin = 1,
  dits = 0,
  casse = null,
  ouvert = [],
  demande = null,
  vus = [];
const PRET = { state: "ready", path: J },
  machine = {
    existe: () => true,
    liste: () => ["AtlasWH3-1.2.1", "rpfm-v5.3.4"],
    lit: () => "<version>1.3.0</version>",
    env: { LOCALAPPDATA: "x" },
    libre: () => 3e10,
    taches: () => "",
    jeu: () => ({ game: PRET, kit: PRET }),
  },
  H = {
    maps: C,
    helpers: join(D, "helpers"),
    game: () => J,
    python: () => "python",
    engine: "engine",
    export: async () => {
      vus.push("export");
    },
    sheet: () => ({ name: "The vale" }),
    print: () => "g" + dessin,
    tell: () => {
      dits++;
    },
    title: () => "The vale",
    show: (p) => {
      vus.push(p);
    },
    M: machine,
  };
const M = {
  back: () => false,
  trip: async (q) => {
    demande = q;
    for (const s of [
      "The hexes, the regions and the armies",
      "The ground, the woods and the water (AtlasWH3)",
      "The pack",
      "The game computes the first turn",
    ]) {
      if (q.stop.asked) throw Error("You stopped it");
      q.step(s);
      await new Promise((r) => setTimeout(r, 15));
    }
    q.note("one word");
    if (casse) throw Error(casse);
    const f = join(q.folder, "play", q.choices.file || "vale.pack");
    mkdirSync(join(q.folder, "play"), { recursive: true });
    writeFileSync(f, "pack " + dessin);
    writeFileSync(join(q.folder, "export", "launcher.png"), "png");
    return q.choices.until === "pack"
      ? { pack: f, inside: { files: 3, shelves: [], problems: [] } }
      : { pack: f, inside: { files: 3, shelves: [], problems: [] }, campaign: "vale_campaign", area: "12" };
  },
  openGame: async (q) => {
    ouvert.push(q);
    q.opened();
    await new Promise((r) => setTimeout(r, 15));
    return { seconds: 1 };
  },
};
const V = voyages(H, M),
  k = { nom: "vale" },
  fin = async () => {
    await k.voyage.end;
    return V.page(k);
  },
  refus = async (b) => {
    try {
      await V.act(k, b);
      return "";
    } catch (e) {
      return e.message;
    }
  };
let p = V.page(k);
ok("a new map: nothing played, no mod", !p.played && !p.mod.made && !p.mod.soon && !p.run, p);
p = await V.act(k, { go: "play" });
ok("the trip starts, and the page shows where it is", p.run?.now === "read", p.run);
ok("one trip at a time", /already on its way/.test(await refus({ go: "play" })));
p = await fin();
ok(
  "the drawing is exported first, then the trip gets its tools",
  vus[0] === "export" && /RPFM|rpfm/.test(demande.tools.rpfm) && demande.choices.until === "game",
  demande,
);
ok(
  "the game opens on this campaign",
  ouvert.length === 1 && ouvert[0].campaign === "vale_campaign" && ouvert[0].area === "12",
  ouvert,
);
ok("afterwards: played, and up to date", p.played && !p.played.stale && !p.run, p);
ok(
  "the report keeps the steps and the words",
  p.report.length === 6 && p.report[4].notes[0] === "one word" && p.report.every((s) => s.ok),
  p.report,
);
await V.act(k, { go: "play" });
await fin();
ok(
  "nothing changed: the game opens straight away",
  vus.filter((q) => q === "export").length === 1 && ouvert.length === 2,
);
dessin = 2;
ok("the drawing changed: said", V.page(k).played.stale);
await V.act(k, { go: "again" });
await fin();
ok("the older one can still be played", vus.filter((q) => q === "export").length === 1 && ouvert.length === 3);
await V.act(k, { go: "play" });
await fin();
ok("play makes it anew", vus.filter((q) => q === "export").length === 2 && !V.page(k).played.stale);
casse = "Ashford is too close to the edge of the map: move it four hexes inside.";
dessin = 3;
await V.act(k, { go: "play" });
p = await fin();
ok(
  "a trip that stops says why, in two parts",
  p.run?.stopped?.what === "Ashford is too close to the edge of the map:" && /move it/.test(p.run.stopped.then),
  p.run,
);
ok("the last good one stays", !!p.played);
casse = null;
{
  const { copyFolder } = await import("../server/pack-make.mjs"),
    a = join(D, "Pâtés"),
    b = join(D, "ça", "là");
  mkdirSync(join(a, "é", "vide"), { recursive: true });
  writeFileSync(join(a, "é", "ñ.txt"), "x");
  copyFolder(a, b);
  ok(
    "a folder whose names bear accents is copied whole",
    readFileSync(join(b, "é", "ñ.txt"), "utf8") === "x" && existsSync(join(b, "é", "vide")),
  );
  const { readdirSync } = await import("node:fs"),
    R = join(import.meta.dirname, ".."),
    pris = readdirSync(R).filter(
      (f) => /\.mjs$/.test(f) && f !== "export-window.mjs" && /\bcpSync\(/.test(readFileSync(join(R, f), "utf8")),
    );
  ok("nothing we run copies with cpSync, which kills the program on such a folder", !pris.length, pris);
}
{
  const { main } = await import("../server/trip.mjs"),
    { mkdtempSync, mkdirSync, writeFileSync } = await import("node:fs"),
    { tmpdir } = await import("node:os"),
    { join } = await import("node:path"),
    P = mkdtempSync(join(tmpdir(), "cartographe-main-")),
    d = join(P, "caime");
  mkdirSync(join(d, "sub"), { recursive: true });
  writeFileSync(join(d, "map.hex"), "one");
  const s = main(P);
  ok("a project from before counts as the person's", s.touche("hexes", d));
  s.note("hexes", d);
  ok("the one we have just made is ours, and is made again", !main(P).touche("hexes", d));
  writeFileSync(join(d, "sub", "note.txt"), "by hand");
  ok("changed by hand, it is kept", main(P).touche("hexes", d));
}
{
  const { NOUS, fauteNous } = await import("../server/trip.mjs"),
    dit = fauteNous(
      "Traceback (most recent call last):\r\n  File \"C:\\Users\\someone\\engine\\play.py\", line 56, in <module>\r\n    made()\r\n    ^^^^^^\r\nKeyError: 'brt'\r\n",
    );
  ok(
    "a fault of ours is said without code, and the report says where, without the folder",
    !/[{}^_]/.test(NOUS) && dit === "KeyError: 'brt' (play.py:56 <module>)",
    dit,
  );
}
await V.act(k, { go: "play" });
await V.act(k, { stop: true });
p = await fin();
ok("stopped by the person: the page is calm again", !p.run, p.run);
await V.act(k, { go: "mod" });
p = await fin();
ok(
  "make my mod: the pack and its picture stand in the launcher",
  p.mod.made &&
    !p.mod.stale &&
    readFileSync(join(data, "vale.pack"), "utf8") === "pack 3" &&
    existsSync(join(data, "vale.png")),
  p.mod,
);
dessin = 4;
ok("a change: the mod is an old one", V.page(k).mod.stale);
await V.act(k, { set: { file: "vale_of_ash" } });
await V.act(k, { go: "mod" });
p = await fin();
ok(
  "another name: the old file leaves with its picture",
  existsSync(join(data, "vale_of_ash.pack")) &&
    !existsSync(join(data, "vale.pack")) &&
    !existsSync(join(data, "vale.png")) &&
    !existsSync(join(C, "vale", "play", "vale.pack")),
  p.mod,
);
await V.act(k, { set: { file: "theirs" } });
await V.act(k, { go: "mod" });
p = await fin();
ok(
  "the pack of somebody else is never replaced",
  readFileSync(join(data, "theirs.pack"), "utf8") === "theirs" && /not ours/.test(p.wrong || ""),
  p.wrong,
);
await V.act(k, { set: { file: "" } });
await V.act(k, { go: "mod" });
await fin();
await V.act(k, { out: true });
ok(
  "taken out of the game",
  !existsSync(join(data, "vale.pack")) &&
    !existsSync(join(data, "vale_of_ash.pack")) &&
    !V.page(k).mod.made &&
    existsSync(join(data, "theirs.pack")),
);
await V.act(k, { set: { until: "pack" } });
dessin = 5;
const n = ouvert.length;
await V.act(k, { go: "play" });
await fin();
ok("somebody who stops at the pack: the game is not opened", demande.choices.until === "pack" && ouvert.length === n);
ok("and a pack without its first turn is not made a mod", !V.page(k).played);
await V.act(k, { set: { until: "" } }).catch(() => {});
{
  await V.act(k, { set: { until: "game" } });
  dessin = 40;
  const avant = H.export;
  let coupe = 0;
  H.export = (k, step, stop) =>
    new Promise((_, non) => {
      stop.cut = () => {
        coupe++;
        non(Error("You stopped it"));
      };
    });
  await V.act(k, { go: "play" });
  await new Promise((r) => setTimeout(r, 60));
  const t = Date.now();
  await V.act(k, { stop: true });
  p = await fin();
  ok(
    "Stop ends the reading of the map at once, instead of waiting for its end",
    coupe === 1 && Date.now() - t < 1500 && !p.run,
    [coupe, p.run],
  );
  H.export = avant;
}
{
  let pret = 0;
  M.ready = async () => {
    pret++;
    throw Error("Steam did not open. Open it yourself, then press again.");
  };
  await V.act(k, { set: { until: "game" } });
  dessin = 50;
  const n = vus.length;
  await V.act(k, { go: "play" });
  p = await fin();
  ok(
    "Steam is looked at before the drawing is exported",
    pret === 1 && vus.length === n && /Steam did not open/.test(p.run?.stopped?.what || ""),
    p.run,
  );
  M.ready = async () => {
    pret++;
  };
  await V.act(k, { go: "play" });
  p = V.page(k);
  ok(
    "on the way: what each stop takes, for the rings",
    p.run?.pace?.expect.read > 1 && p.run.pace.stops.length === 6 && p.run.pace.spent.read >= 0,
    p.run,
  );
  await fin();
  ok("the times of this computer are kept for the next trip", existsSync(join(C, ".times.json")));
  const mis = {};
  H.tools = () => mis;
  H.keepTool = (q, d) => {
    mis[q] = d;
  };
  H.keepCaime = (d) => {
    mis.caime = d;
  };
  p = await V.act(k, { tool: { key: "rpfm", path: join(D, "my rpfm") } });
  ok(
    "a tool shown by hand is kept, and the page says so",
    mis.rpfm === join(D, "my rpfm") && p.tools.find((q) => q.key === "rpfm").by === "hand" && p.tools.length === 6,
    p.tools,
  );
  p = await V.act(k, { tool: { key: "rpfm", path: "" } });
  ok("and given back to the search", mis.rpfm === "" && p.tools.find((q) => q.key === "rpfm").by === null);
  ok("nonsense about tools is refused", /Which tool/.test(await refus({ tool: { key: "../x", path: "a" } })));
}
machine.lit = () => "<version>1.1.0</version>";
dessin = 6;
ok("an old CAIME stops before anything is done", /CAIME/.test(await refus({ go: "play" })));
ok("nonsense is refused", /Say what to do/.test(await refus({})));
ok("the page was told at each step", dits > 40, dits);
rmSync(D, { recursive: true, force: true });
console.log(bad ? `${bad} FAILED` : "Everything is good");
process.exit(bad ? 1 : 0);
