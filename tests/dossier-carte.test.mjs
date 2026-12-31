// dossier-carte.test.mjs - the folder of a map, its link on the table, its return points.     node tests/dossier-carte.test.mjs
process.env.CARTOGRAPHE_TABLE_ESSAI = "1";
import { existsSync, readFileSync } from "node:fs";
import { cp, mkdir, mkdtemp, readdir, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { ICI } from "../server/charger.mjs";
const { adopte, installe, juge, maison, nomDeDossier, perdues, pointDe, points, propose, racine, reviens } =
  await import("../server/dossier-carte.mjs");
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  refuse = async (f, r) => {
    try {
      await f();
      return false;
    } catch (e) {
      return r.test(e.message);
    }
  };
const D = await mkdtemp(join(tmpdir(), "cartographe-dossier-")),
  T = join(D, "cartes"),
  G = join(D, "Games", "W3");
await mkdir(T);
await mkdir(G, { recursive: true });
try {
  ok(
    "names that Windows refuses are made good",
    nomDeDossier("Iron: <Vale>?") === "Iron Vale" &&
      nomDeDossier("  ... ") === "My map" &&
      nomDeDossier("CON") === "CON map" &&
      nomDeDossier("Vallée d’Été.") === "Vallée d’Été",
  );
  await mkdir(join(D, "OneDrive", "Documents"), { recursive: true });
  await mkdir(join(D, "Documents"));
  ok(
    "Documents, unless a cloud keeps it",
    racine({ documents: join(D, "Documents"), maison: D }) === join(D, "Documents", "Cartographer Maps") &&
      racine({ documents: join(D, "OneDrive", "Documents"), maison: D }) === join(D, "Cartographer Maps"),
  );
  const J = { jeu: G, ici: ICI },
    non = [
      ["", /which/],
      ["maps\\a", /whole path/],
      ["\\\\nas\\maps", /network/],
      ["C:\\", /not a folder/],
      ["Q:\\maps", /no disk Q:/],
      [join(G, "data", "x"), /folder of the game/],
      [join(process.env.ProgramFiles || "C:\\Program Files", "x"), /programs/],
      [join(ICI, "x"), /folder of The Cartographer/],
      [D, /already holds/],
      ["C:\\a?b", /signs/],
      ["C:\\" + "a".repeat(160), /too long/],
    ];
  for (const [p, r] of non) {
    const v = juge(p, J);
    ok("refused: " + (p.slice(0, 40) || "nothing"), r.test(v.why || ""), v.why || "ACCEPTED");
  }
  ok(
    "a new folder is fine, quotes or not",
    !juge(`"${join(D, "New One")}"`, J).why && !juge(join(D, "Games", "W3b"), J).why,
  );
  ok("a cloud is said, not refused", /OneDrive/.test(juge(join(D, "OneDrive", "m"), J).careful || ""));
  ok(
    "never among the maps of the table",
    /own list of maps/.test(juge(join(T, "land"), { ...J, cartes: T }).why || "") &&
      !juge(join(T, ".folders", "land"), { ...J, cartes: T }).why,
  );
  {
    const q = join(T, "twice");
    let dit = "";
    try {
      await installe(T, "twice", q, "Twice");
    } catch (e) {
      dit = e.message;
    }
    ok("a folder that fails leaves nothing behind", dit && !existsSync(q), dit.slice(0, 60));
  }
  const p = join(D, "The Iron Vale"),
    defait = await installe(T, "the-iron-vale", p, "The Iron Vale");
  ok("the folder is laid out", (await readdir(p)).sort().join("|") === "Map|Mod|My files|The Iron Vale.cartographer");
  ok("its file holds no path", !/[\\/]/.test(readFileSync(join(p, "The Iron Vale.cartographer"), "utf8")));
  await mkdir(join(T, "the-iron-vale", "base"));
  await writeFile(join(T, "the-iron-vale", "base", "scene.json"), "{}");
  ok("what the tool writes on its table lands in the folder", existsSync(join(p, "Map", "base", "scene.json")));
  ok("the table knows where the map lives", maison(T, "the-iron-vale").toLowerCase().endsWith("the iron vale"));
  ok(
    "the same name twice is refused",
    (await refuse(() => installe(T, "the-iron-vale", join(D, "Other"), "x"), /already/)) &&
      !existsSync(join(D, "Other")),
  );
  await defait();
  ok(
    "undoing never takes a file with it",
    existsSync(join(p, "Map", "base", "scene.json")) && !existsSync(join(T, "the-iron-vale")),
  );
  await writeFile(
    join(p, "The Iron Vale.cartographer"),
    JSON.stringify({ app: "The Cartographer", format: 1, name: "the-iron-vale", title: "The Iron Vale" }),
  );
  {
    const q = join(D, "Empty"),
      u = await installe(T, "empty", q, "Empty");
    await u();
    ok("a map that could not be made leaves nothing", !existsSync(q) && !existsSync(join(T, "empty")));
  }
  const a = await adopte(T, join(p, "The Iron Vale.cartographer"));
  ok("a folder is opened by its file", a.name === "the-iron-vale" && existsSync(join(T, a.name, "base", "scene.json")));
  ok(
    "twice the same is the same map",
    (await adopte(T, p)).name === "the-iron-vale" &&
      (await adopte(T, join(p, "Map"))).name === "the-iron-vale" &&
      (await readdir(T)).length === 1,
  );
  await rename(p, join(D, "Moved Vale"));
  ok("moved, the table says it is lost", perdues(T).join() === "the-iron-vale" && maison(T, "the-iron-vale") === null);
  const b = await adopte(T, join(D, "Moved Vale"));
  ok(
    "shown again, it is the same map, at its new place",
    b.name === "the-iron-vale" && !perdues(T).length && basename(maison(T, b.name)) === "Moved Vale",
  );
  await cp(join(D, "Moved Vale"), join(D, "Copy"), { recursive: true });
  ok("a copy is another map", (await adopte(T, join(D, "Copy"))).name === "the-iron-vale-2");
  ok(
    "another folder is refused with what to look for",
    (await refuse(() => adopte(T, G), /\.cartographer/)) &&
      (await refuse(() => adopte(T, join(D, "nowhere")), /nothing/)),
  );
  await rm(join(T, "the-iron-vale-2"), { recursive: true, force: true });
  ok(
    "clearing a link of the table never empties the folder",
    !existsSync(join(T, "the-iron-vale-2")) && existsSync(join(D, "Copy", "Map", "base", "scene.json")),
  );
  // return points
  const M = join(T, "the-iron-vale"),
    deN = (n) => ({ base: "b1", ops: Array.from({ length: n }, (_, i) => ({ id: "g" + i })) }),
    ecrit = (n) => writeFile(join(M, "journal.json"), JSON.stringify(deN(n))),
    le = (j, h = 12) => new Date(2026, 11, 24 - j, h);
  ok("no gesture, no point", (await pointDe(M)) === null);
  await ecrit(1);
  const t0 = performance.now();
  for (let j = 90; j >= 2; j--)
    for (const h of [9, 12, 18]) {
      await pointDe(M, { ici: le(j, h), journal: deN(100 - j + h) });
    }
  const L = await points(M);
  ok(
    "old points thin out : a day, then a month",
    L.length > 28 && L.length < 40,
    L.length + " kept of 267, " + Math.round((performance.now() - t0) / 267) + " ms each",
  );
  await ecrit(50);
  const p1 = await pointDe(M, { ici: le(0, 10) });
  ok("nothing new, no new point", (await pointDe(M, { ici: le(0, 11) })).id === p1.id);
  await ecrit(60);
  await reviens(M, p1.id, "b1");
  const n = () => JSON.parse(readFileSync(join(M, "journal.json"), "utf8")).ops.length;
  ok("back to a point", n() === 50);
  const av = (await points(M)).find((q) => q.kept);
  ok("what stood there is a point too", av?.gestures === 60, JSON.stringify(av));
  await reviens(M, av.id, "b1");
  ok("and one can come back from coming back", n() === 60);
  ok("on another land it is refused", await refuse(() => reviens(M, p1.id, "b2"), /land under/));
  ok("an unknown date too", await refuse(() => reviens(M, "../../x"), /no return point/));
  ok("they weigh nothing", existsSync(join(D, "Moved Vale", "Map", "points")));
  ok(
    "a second map of the same name gets another folder",
    (await mkdir(join(D, "r", "Vale"), { recursive: true }), basename(propose("Vale", join(D, "r"))) === "Vale 2"),
  );
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await rm(D, { recursive: true, force: true });
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
