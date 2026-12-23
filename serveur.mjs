// serveur.mjs - keeps the maps, the journal of gestures and the checks ; serves the window ; talks to the MCP bridge.
// node serveur.mjs [--ouvrir] [--port 4520]      Local only (127.0.0.1). Nothing is ever written into the game or its Assembly Kit.
import http from "node:http";
import { spawn } from "node:child_process";
import { createReadStream, existsSync } from "node:fs";
import { copyFile, mkdir, open, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { tmpdir } from "node:os";
import { createHash, randomBytes } from "node:crypto";
import { ICI, PREMIERE, charge, exemple } from "./charger.mjs";
import { zones } from "./zones.mjs";
import { departs, phrase, touchees } from "./app/zones.js";
import { manque, programme, projets } from "./reglages.mjs";
import { balaie, fermeProfil } from "./fermer.mjs";
import { factions } from "./factions.mjs";
import { fichier as fichierImage, propre } from "./app/fiches.js";
import { raconteEau } from "./app/adapte.js";
import { CLIMATS, mesureRegions, regionEn } from "./app/regions.js";
import {
  CALMES,
  Carte,
  GESTES_CONNUS,
  borne,
  controles,
  routeEn,
  trajet,
  traversee,
  pontsDeNavires,
  bandes,
} from "./app/noyau.js";
import { redresse, tronconEn } from "./app/voies.js";
import { rejoue, releve, temoin } from "./app/calque.js";

const arg = (n) => {
    const i = process.argv.indexOf(n);
    return i < 0 ? null : process.argv[i + 1] || true;
  },
  PORT = +(arg("--port") || process.env.CARTOGRAPHE_PORT || 4520),
  CARTES = process.env.CARTOGRAPHE_CARTES || join(ICI, "maps"),
  ENGINE = join(ICI, "engine"),
  EDGE = programme("browser");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".bin": "application/octet-stream",
};
const RUN = randomBytes(5).toString("hex"),
  travaux = new Map(),
  ouvertes = new Map(),
  nomBon = (n) => /^[a-z0-9_-]{1,60}$/i.test(n),
  erreur = (m, c = 400) => Object.assign(Error(m), { code: c });

/** the journal, or its copy from the last opening when it cannot be read ; nothing is thrown away */
async function lisJournal(d, nom) {
  const f = join(d, "journal.json");
  if (!existsSync(f)) return { ops: [] };
  try {
    const l = JSON.parse(await readFile(f, "utf8"));
    if (!Array.isArray(l.ops)) throw Error("no list of gestures");
    await copyFile(f, f + ".bak");
    return l;
  } catch (e) {
    console.error(nom, ": the journal cannot be read,", e.message);
    await rename(f, join(d, `journal-unreadable-${Date.now()}.json`));
    const avis = "The last save of this map could not be read, and is kept beside it. ";
    try {
      const l = JSON.parse(await readFile(f + ".bak", "utf8"));
      if (!Array.isArray(l.ops)) throw Error("no list of gestures");
      await copyFile(f + ".bak", f);
      return { ...l, avis: avis + "This is the map as it was the time before" };
    } catch {
      return { ops: [], avis: avis + "The copy could not be read either: only the land is left" };
    }
  }
}
async function ouvre(nom) {
  if (travaux.has(nom)) await travaux.get(nom).catch(() => {});
  if (!nomBon(nom) || !existsSync(join(CARTES, nom, "base", "scene.json")))
    throw erreur(`There is no map called "${nom}"`, 404);
  if (ouvertes.has(nom)) return ouvertes.get(nom);
  const p = (async () => {
    const d = join(CARTES, nom),
      av = join(d, "base-avant");
    let sc, b, c;
    try {
      ({ sc, b } = await charge(nom, CARTES));
      c = new Carte(sc, b);
    } catch (e) {
      if (!existsSync(av)) throw e;
      console.error(nom, ": the new terrain cannot be opened, back to the one before.", e.message);
      await rm(join(d, "base"), { recursive: true, force: true });
      await rename(av, join(d, "base"));
      if (existsSync(join(d, "journal-avant.json")))
        await rename(join(d, "journal-avant.json"), join(d, "journal.json"));
      ({ sc, b } = await charge(nom, CARTES));
      c = new Carte(sc, b);
    }
    const k = { nom, sc, c, clients: new Map(), seq: 0, attente: new Map(), apart: await lisApart(nom) },
      j = await lisJournal(d, nom),
      _a = (k.avis = j.avis),
      _ = (k.faits = Array.isArray(j.done) ? j.done.slice(-40) : []),
      neuf = !!j.base && j.base !== sc.cree,
      l = rejoue(c, j.ops, { neuf, adopte: sc.adopte });
    if (l.length)
      (console.log(nom, ":", l.length, "gestures no longer fit this terrain, set aside"), await ecarte(k, l));
    if (neuf || l.length) await pose(k);
    await rm(av, { recursive: true, force: true });
    await rm(join(d, "journal-avant.json"), { force: true });
    k.seq = k.c.passe.length;
    return k;
  })();
  ouvertes.set(nom, p);
  p.catch(() => ouvertes.delete(nom));
  return p;
}
const ops = (k) => k.c.passe.map((r) => r.op);
/** gestures that no longer fit are added to the ones already set aside, never written over them */
const lisApart = async (nom) => {
    try {
      return JSON.parse(await readFile(join(CARTES, nom, "journal-ecartes.json"), "utf8"));
    } catch {
      return [];
    }
  },
  enBref = (l) =>
    l.map(({ op, why, taken }) => ({
      op: {
        id: op.id,
        op: op.op,
        mode: op.mode,
        name: op.name,
        by: op.by,
        at: op.at,
        species: op.species,
        texture: op.texture,
        model: op.model,
        amount: op.amount,
        sea: op.sea,
        x: op.x,
        z: op.z,
        points: op.points?.slice(0, 1),
      },
      why,
      taken,
    }));
async function ecarte(k, l) {
  const ids = new Set(k.apart.map((q) => q.op.id)),
    n = l.filter((q) => !ids.has(q.op.id));
  if (n.length) {
    k.apart.push(...n);
    await rangeApart(k);
  }
}
function rangeApart(k) {
  const t = JSON.stringify(k.apart, null, 1);
  dis(k, { type: "aside", seq: k.seq, aside: enBref(k.apart) });
  return (k.ecritApart = (k.ecritApart || Promise.resolve())
    .catch(() => {})
    .then(() => writeFile(join(CARTES, k.nom, "journal-ecartes.json"), t)));
}
/** a gesture the new terrain disagrees with : keep it as it is, make it again at the new height, or set it aside */
async function regle(k, id, quoi) {
  if (k.clos) throw erreur("This map is being prepared again: wait a moment", 409);
  if (quoi === "back") {
    const i = k.apart.findIndex((q) => q.op.id === id);
    if (i < 0) throw erreur("There is no such gesture set aside", 404);
    const { was, alert, ...op } = k.apart[i].op,
      by = op.by,
      n = fais(k, op, by);
    k.apart.splice(i, 1);
    await rangeApart(k);
    await k.ecriture;
    return { ok: true, id: n.id };
  }
  const r = k.c.passe.find((r) => r.op.id === id),
    op = r?.op;
  if (!op) throw erreur("There is no such gesture on the map", 404);
  if (quoi === "aside") {
    const seul = structuredClone(op);
    enleve(k, id);
    await ecarte(k, [{ op: seul, why: op.alert?.why || "Set aside by hand" }]);
    await k.ecriture;
    return { ok: true };
  }
  if (!op.alert) throw erreur("Nothing to settle here: this gesture fits the land");
  if (quoi === "keep") {
    op.was = op.alert.now;
    delete op.alert;
    dis(k, { type: "settled", seq: k.seq, id });
  } else if (quoi === "redo") {
    const n = releve(op);
    if (!n) throw erreur("This gesture follows the ground by itself: keep it or set it aside");
    n.was = op.alert.now;
    delete n.alert;
    delete n.now;
    const e = structuredClone(n),
      { lost } = k.c.remplace(id, n);
    k.seq++;
    dis(k, { type: "replace", seq: k.seq, id, op: e });
    await ecarte(k, lost);
  } else throw erreur('"how" is keep, redo, aside or back');
  await ecris(k);
  return { ok: true };
}
/** one writing at a time, at once ; whoever asks while it runs gets the next one. The answer to a gesture waits for it */
function ecris(k) {
  if (k.suivante) return k.suivante;
  const avant = k.ecriture || Promise.resolve();
  const p = avant
    .catch(() => {})
    .then(() => {
      k.suivante = null;
      return pose(k);
    });
  k.suivante = k.ecriture = p;
  p.catch((e) => {
    console.error("The journal could not be written:", e.message);
    dis(k, { type: "unsaved", why: e.message });
    clearTimeout(k.reprise);
    k.reprise = setTimeout(
      () =>
        ecris(k).then(
          () => dis(k, { type: "saved" }),
          () => {},
        ),
      1500,
    );
  });
  return p;
}
async function pose(k) {
  const f = join(CARTES, k.nom, "journal.json"),
    t = f + "." + randomBytes(4).toString("hex"),
    h = await open(t, "w");
  try {
    await h.writeFile(JSON.stringify({ base: k.sc.cree, source: k.sc.source, done: k.faits, ops: ops(k) }));
    await h.sync();
  } finally {
    await h.close();
  }
  for (let i = 0; ; i++)
    try {
      return await rename(t, f);
    } catch (e) {
      if (i > 7) {
        await rm(t, { force: true });
        throw e;
      }
      await new Promise((r) => setTimeout(r, 40 * (i + 1)));
    }
}
const garde = (k) => {
  ecris(k).catch(() => {});
};
const dis = (k, m) => {
  const s = `data: ${JSON.stringify({ ...m, redo: k.c.futur.length })}\n\n`;
  for (const c of k.clients.values()) c.rep.write(s);
};
/** tight loop guard for what comes from outside */
const MODES = {
    ground: { mode: ["paint", "natural", "blend"] },
    sculpt: {
      mode: ["raise", "lower", "smooth", "level", "roughen", "slope", "erode"],
      water: ["auto", "gorge", "around", "cut"],
    },
    shape: { water: ["auto", "gorge", "around", "cut"] },
    forest: { mode: ["plant", "clear"], species: ["auto", "lowland", "mountain", "snow", "shrubs"] },
    dress: { mode: ["fields", "rocks", "flowers", "clear"] },
    terrain: { mode: ["block", "open"] },
    water: { mode: ["paint", "fill", "ford", "dry", "fall"], shore: ["beach", "cliff", "marsh"] },
    army: { kind: ["start", "invasion"] },
    bend: { end: ["source", "mouth"] },
    current: { kind: ["ford", "deep", "ships"] },
    road: { kind: ["great", "road", "path"] },
  },
  LIGNE = (n, P, { LX, LZ }) => {
    if (
      !Array.isArray(P) ||
      P.length < 2 ||
      P.length > 2000 ||
      !P.every(
        (p) =>
          Array.isArray(p) &&
          Number.isFinite(p[0]) &&
          Number.isFinite(p[1]) &&
          p[0] > -30 &&
          p[1] > -30 &&
          p[0] < LX + 30 &&
          p[1] < LZ + 30,
      )
    )
      throw erreur(`"${n}" must be a line of positions on the map`);
  };
/** what somebody says of a gesture : its name, why it was made, and whether it is still to be decided. Null when they say nothing */
const note = (n) => {
  if (n == null) return null;
  if (typeof n !== "object") throw erreur("A note is a name, a reason, and whether it is proposed");
  const t = (s, m) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, m) : ""),
    title = t(n.title, 80),
    why = t(n.why, 300);
  return title || why
    ? { ...(title ? { title } : {}), ...(why ? { why } : {}), ...(n.proposed ? { proposed: true } : {}) }
    : null;
};
function verifie(k, op) {
  if (k.clos) throw erreur("This map is being prepared again: wait a moment", 409);
  if (!op || typeof op !== "object" || !GESTES_CONNUS.includes(op.op))
    throw erreur("Unknown gesture. Known: " + GESTES_CONNUS.join(", "));
  const { LX, LZ } = k.c,
    num = (n, a, b) => {
      if (op[n] != null && !(Number.isFinite(op[n]) && op[n] >= a && op[n] <= b))
        throw erreur(`"${n}" must be a number between ${a} and ${b}`);
    };
  num("radius", 0.1, 40);
  num("strength", 0, 5);
  num("edge", 0, 1);
  num("angle", 3, 60);
  num("depth", 0.05, 6);
  num("amount", -20, 20);
  op.op === "shape" && num("target", -1, 30);
  num("height", 0.2, 20);
  num("width", 0.1, 40);
  num("rise", -5, 10);
  num("density", 0.05, 4);
  num("grow", 0.2, 5);
  num("x", 0, LX);
  num("z", 0, LZ);
  num("yaw", -720, 720);
  num("turn", -720, 720);
  num("flat", 0, 10);
  num("dy", -5, 5);
  num("level", -1, 30);
  for (const v of [op.scale].flat())
    if (v != null && !(Number.isFinite(v) && v >= 0.02 && v <= 20))
      throw erreur('"scale" must be a number between 0.02 and 20');
  if (op.ids && !(Array.isArray(op.ids) && op.ids.every((i) => typeof i === "string")))
    throw erreur('"ids" is a list of names');
  for (const [n, l] of Object.entries(MODES[op.op] || {}))
    if (op[n] != null && !l.includes(op[n])) throw erreur(`"${n}" must be one of: ${l.join(", ")}`);
  if (op.op === "claim" && !(Number.isInteger(op.region) && op.region >= 0 && op.region < 65536))
    throw erreur('This gesture needs "region", the number of a region');
  if (op.op === "holding") {
    if (typeof op.town !== "string" || typeof op.land !== "boolean")
      throw erreur('This gesture needs "town", a name, and "land", true or false');
  }
  if (op.op === "province") {
    if (!(
      Array.isArray(op.regions) &&
      op.regions.length &&
      op.regions.length < 400 &&
      op.regions.every(Number.isInteger)
    ))
      throw erreur('This gesture needs "regions", a list of numbers');
    if (["province", "name", "owner", "faction", "climate", "rgb"].every((n) => op[n] == null))
      throw erreur('This gesture needs "province", "name", "owner", "faction", "climate" or "rgb"');
    if (op.faction && !(typeof op.faction === "string" && /^[a-z0-9_]{3,90}$/i.test(op.faction)))
      throw erreur('"faction" is the key of a faction of the game');
    if (op.climate && !(typeof op.climate === "string" && Object.hasOwn(CLIMATS, op.climate)))
      throw erreur(`"climate" is one of ${Object.keys(CLIMATS).join(", ")}`);
    if (
      op.rgb != null &&
      !(Array.isArray(op.rgb) && op.rgb.length === 3 && op.rgb.every((v) => Number.isInteger(v) && v >= 0 && v < 256))
    )
      throw erreur('"rgb" is three whole numbers from 0 to 255');
    for (const n of ["province", "owner"]) if (op[n] != null) op[n] = String(op[n]).trim().slice(0, 60);
  }
  if (op.op === "reroute") LIGNE("old", op.old, k.c);
  if (op.op === "unroad" && op.stretch) LIGNE("points", op.points, k.c);
  if (
    [
      "shape",
      "ridge",
      "pass",
      "ramp",
      "banks",
      "river",
      "bend",
      "road",
      "reroute",
      "unroad",
      "sculpt",
      "forest",
      "dress",
      "ground",
      "terrain",
      "water",
      "claim",
    ].includes(op.op) &&
    op.points == null
  )
    throw erreur('This gesture needs "points"');
  if (op.points != null) {
    if (!Array.isArray(op.points) || !op.points.length || !op.points.every(Array.isArray))
      throw erreur("points must be a list of positions");
    if (op.points.length > 6000) throw erreur("Too many points");
    for (const p of op.points)
      if (
        !Number.isFinite(p[0]) ||
        !Number.isFinite(p[1]) ||
        p[0] < -30 ||
        p[1] < -30 ||
        p[0] > LX + 30 ||
        p[1] > LZ + 30
      )
        throw erreur("A point falls outside the map");
  }
  if (
    op.op === "banks" &&
    !(
      op.points.length >= 2 &&
      op.points.length <= 40 &&
      Array.isArray(op.deltas) &&
      op.deltas.length === op.points.length &&
      op.deltas.every((v) => Number.isFinite(v) && Math.abs(v) <= 6)
    )
  )
    throw erreur('This gesture needs "deltas": one height, 6 at most, for each of its 2 to 40 points');
  if (op.op === "unroad" && !op.stretch && op.radius == null)
    throw erreur('This gesture needs "radius", or "stretch" with the line of the road');
  if (
    ["shape", "ridge", "pass", "ramp", "river", "bend", "road", "reroute"].includes(op.op) &&
    op.points?.length < (op.op === "shape" ? 1 : 2)
  )
    throw erreur("This gesture needs at least two points");
  for (const [g, l] of Object.entries({
    shape: ["radius"],
    ridge: ["height", "width"],
    pass: ["width"],
    river: ["width"],
    sculpt: ["radius", "mode"],
    forest: ["radius", "mode"],
    dress: ["radius", "mode"],
    ground: ["radius", ...((op.mode || "paint") === "paint" ? ["texture"] : [])],
    terrain: ["radius", "mode"],
    claim: ["radius"],
    water: ["radius"],
    town: ["name", "x", "z"],
    landmark: ["name", "x", "z"],
    place: ["model", "x", "z"],
    army: ["x", "z"],
    move: ["target"],
    current: ["target", "kind"],
  }))
    if (g === op.op) for (const n of l) if (op[n] == null) throw erreur(`This gesture needs "${n}"`);
  if (op.op === "sheet") {
    if (typeof op.name !== "string" || !op.name.trim())
      throw erreur('This gesture needs "name", the town or the landmark');
    if (op.image && !(fichierImage(op.image) && existsSync(join(CARTES, k.nom, "images", op.image))))
      throw erreur("This picture is not on the map table");
    const f = propre(op);
    for (const n of ["text", "fields", "image"]) delete op[n];
    Object.assign(op, f);
  }
  if (op.op === "region") throw erreur("There is no kingdom map in this version");
  if (op.op === "shape" && op.amount == null && op.target == null)
    throw erreur('This gesture needs "amount" or "target"');
  num("rock", -2, 2);
  if (
    op.op === "ground" &&
    op.texture != null &&
    !Object.keys(k.sc.noms_sols).some((n) => n.replace(/\d$/, "") === op.texture)
  )
    throw erreur("Unknown ground texture");
  if (op.name != null) op.name = String(op.name).trim().slice(0, 80);
  if (op.faction != null) op.faction = String(op.faction).trim().slice(0, 60);
  if (["town", "landmark"].includes(op.op) && !op.name) throw erreur("It needs a name");
}
function fais(k, op, auteur, client) {
  verifie(k, op);
  if (op.at == null && CALMES.has(op.op)) op.calm = true;
  op = {
    ...op,
    id: typeof op.id === "string" && /^[\w-]{1,24}$/.test(op.id) ? op.id : "g" + randomBytes(5).toString("hex"),
    by: String(auteur || "you").slice(0, 24),
    at: Date.now(),
  };
  if (ops(k).some((o) => o.id === op.id)) throw erreur("This gesture is already on the map", 409);
  delete op.alert;
  delete op.was;
  const envoi = structuredClone(op);
  op.was = temoin(k.c, op);
  const fu = k.c.futur;
  try {
    k.c.applique(op);
  } catch (e) {
    throw e.constructor === Error ? erreur(e.message) : e;
  }
  const tenus = [...(k.zones || []), ...departs(k.c)];
  if (tenus.length) {
    const z = touchees(k.c, k.c.passe.at(-1), tenus);
    if (z.refuse.size && op.op !== "region") {
      k.c.annule();
      k.c.futur = fu;
      throw erreur("Protected: this would change " + phrase(z.refuse) + ". Work around it, or with a smaller brush");
    }
    const l = new Set([...z.refuse, ...z.warn]);
    if (l.size) op.touches = phrase(l);
  }
  k.seq++;
  dis(k, { type: "op", seq: k.seq, op: envoi, client });
  garde(k);
  return op;
}
/** each takes back their own : the last gesture of this author goes, what others did since stays */
/** undo, redo, take back : the answer waits for the disk, and a request sent again after a cut (same rid) is not played twice */
async function tient(k, rid, mot, f) {
  rid = typeof rid === "string" ? rid.slice(0, 40) : null;
  if (rid && k.faits.includes(rid)) {
    await k.ecriture?.catch(() => {});
    return { [mot]: [{ again: true }], seq: k.seq };
  }
  const o = f();
  if (rid && o.length) {
    k.faits.push(rid);
    k.faits = k.faits.slice(-40);
  }
  if (o.length) await k.ecriture?.catch(() => {});
  return { [mot]: o.map((o) => ({ gesture: o.op, by: o.by })), seq: k.seq };
}
function recule(k, n, auteur, force) {
  if (k.clos) throw erreur("This map is being prepared again: wait a moment", 409);
  const o = [];
  for (let i = 0; i < n; i++) {
    const der = auteur && !force ? k.c.passe.findLast((r) => r.op.by === auteur) : k.c.passe.at(-1);
    if (!der) break;
    if (der === k.c.passe.at(-1)) {
      o.push(k.c.annule());
      k.seq++;
      dis(k, { type: "undo", seq: k.seq });
    } else o.push(enleve(k, der.op.id));
  }
  if (o.length) garde(k);
  return o;
}
function enleve(k, id) {
  if (k.clos) throw erreur("This map is being prepared again: wait a moment", 409);
  const r = k.c.sans(id);
  if (!r) throw erreur("There is no such gesture on the map", 404);
  k.seq++;
  dis(k, { type: "without", seq: k.seq, id, lost: r.lost.map((l) => l.op.op) });
  ecarte(k, r.lost).catch(console.error);
  garde(k);
  return r.op;
}
function avance(k, n) {
  const o = [];
  if (k.clos) throw erreur("This map is being prepared again: wait a moment", 409);
  for (let i = 0; i < n; i++) {
    const op = k.c.refait();
    if (!op) break;
    o.push(op);
    k.seq++;
    dis(k, { type: "redo", seq: k.seq, op });
  }
  garde(k);
  return o;
}

// ---- pictures : an open window draws them ; otherwise a hidden one is started, and closed after five quiet minutes
let oeil = null;
function fermeOeil() {
  if (!oeil) return;
  const o = oeil;
  oeil = null;
  clearTimeout(o.t);
  fermeProfil(o.d);
}
async function regard(k) {
  const pret = () => [...k.clients.values()].find((c) => c.voit);
  if (pret()) {
    oeil && (clearTimeout(oeil.t), (oeil.t = setTimeout(fermeOeil, 300000)));
    return pret();
  }
  if (!EDGE) throw erreur(manque("browser") + " You can also open the window yourself first.", 503);
  if (oeil && oeil.nom !== k.nom) fermeOeil();
  if (!oeil) {
    const d = join(tmpdir(), `cartographe-eye-${process.pid}-${randomBytes(4).toString("hex")}`);
    await mkdir(d);
    oeil = {
      nom: k.nom,
      d,
      p: spawn(
        EDGE,
        [
          "--headless=new",
          "--no-first-run",
          "--disable-extensions",
          "--force_high_performance_gpu",
          "--user-data-dir=" + d,
          "--window-size=640,360",
          `http://127.0.0.1:${PORT}/oeil.html?carte=${k.nom}`,
        ],
        { stdio: "ignore" },
      ),
    };
    oeil.t = setTimeout(fermeOeil, 300000);
  }
  for (let i = 0; i < 300; i++) {
    if (pret()) return pret();
    await new Promise((r) => setTimeout(r, 100));
  }
  fermeOeil();
  throw erreur("The hidden window did not start in time", 504);
}
async function image(k, dem) {
  const c = await regard(k),
    id = randomBytes(6).toString("hex");
  return new Promise((bon, non) => {
    const t = setTimeout(() => {
      k.attente.delete(id);
      non(erreur("The picture did not come back in time", 504));
    }, 30000);
    k.attente.set(id, {
      client: c.id,
      bon: (b) => {
        clearTimeout(t);
        k.attente.delete(id);
        bon(b);
      },
      non: (m) => {
        clearTimeout(t);
        k.attente.delete(id);
        non(erreur(m, 500));
      },
    });
    c.rep.write(`data: ${JSON.stringify({ type: "image", id, seq: k.seq, dem })}\n\n`);
  });
}

// ---- the engine : export, then the picture made by Blender
const lance = (quoi, a, cwd, max = 6000) =>
  new Promise((bon, non) => {
    const cmd = quoi === "node" ? process.execPath : programme(quoi);
    if (!cmd) return non(erreur(manque(quoi), 503));
    const p = spawn(cmd, a, { cwd, windowsHide: true });
    let s = "";
    const l = (d) => {
      s = (s + d).slice(-max);
    };
    p.stdout.on("data", l);
    p.stderr.on("data", l);
    p.on("error", (e) => non(erreur(e.code === "ENOENT" ? manque(quoi) : e.message, 503)));
    p.on("close", (c) => (c ? non(erreur(s.slice(-900) || "failed", 500)) : bon(s)));
  });
let file = Promise.resolve();
async function exporte(k) {
  await ecris(k);
  const d = join(CARTES, k.nom, "export");
  await verse(k, join(d, "raw"));
  const s = await lance("python", ["-u", join(ENGINE, "export.py"), k.nom], ICI);
  return { folder: join(d, "output"), log: s.trim() };
}
/** the present state of a map, layer by layer, for the Python steps */
/** the bridges over ships a new road has just made */
function pontsDits(c, op) {
  const L = pontsDeNavires(c).filter((p) =>
    op.points.some((a, i) => {
      const b = op.points[i + 1] || a,
        x = b[0] - a[0],
        z = b[1] - a[1],
        t = borne(((p.x - a[0]) * x + (p.z - a[1]) * z) / (x * x + z * z || 1), 0, 1);
      return Math.hypot(a[0] + t * x - p.x, a[1] + t * z - p.z) < 4;
    }),
  );
  return L.length
    ? {
        bridges_over_ships: L.map((p) => ({
          at: [+p.x.toFixed(1), +p.z.toFixed(1)],
          water_hexes: p.cells.length,
          reaches_both_banks: p.banks > 1,
        })),
      }
    : {};
}
async function verse(k, t) {
  await rm(t, { recursive: true, force: true });
  await mkdir(t, { recursive: true });
  const c = k.c,
    B = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  await Promise.all([
    ...Object.entries(c.C).map(([n, q]) => writeFile(join(t, n + ".bin"), B(q.a))),
    writeFile(
      join(t, "state.json"),
      JSON.stringify({
        objects: [...c.inst.values()].map((i) => ({ ...i, y: c.yDe(i) })),
        trees: c.arb.filter((a) => !a.mort).map((a) => [a.x, a.z, c.essences[a.e], a.l, a.t]),
        towns: c.villes,
        landmarks: c.lieux,
        armies: c.armees,
        regions: c.regions,
        rivers: c.eau,
        lakes: c.lacs.map((l) => ({ nom: l.nom, y: l.y, bandes: bandes(c, l) })),
        ship_bridges: pontsDeNavires(c).filter((p) => p.banks > 1),
      }),
    ),
  ]);
}
async function blender(k, cams) {
  if (!programme("blender")) throw erreur(manque("blender"), 503);
  for (const c of cams) if (!nomBon(String(c.nom))) throw erreur("A picture is named with letters, digits and dashes");
  const { folder } = await exporte(k),
    d = join(CARTES, k.nom, "renders");
  await lance("python", ["-u", join(ENGINE, "prepare_render.py"), k.nom], ICI);
  await writeFile(join(d, "cameras.json"), JSON.stringify(cams));
  await lance(
    "blender",
    [
      "-b",
      "--factory-startup",
      "--python-exit-code",
      "1",
      "-P",
      join(ENGINE, "render.py"),
      "--",
      d,
      join(d, "cameras.json"),
    ],
    ICI,
  );
  return { folder, files: cams.map((c) => join(d, `render_${c.nom}.jpg`)) };
}

/** the campaign objects of the game that are not on a map yet : their list, their pictures, and one of them brought to a map */
const BIB = join(CARTES, ".library"),
  nomVue = (m) => join(BIB, createHash("sha1").update(m).digest("hex").slice(0, 20) + ".jpg");
let catalogue_ = null,
  vues = Promise.resolve(),
  aVoir = new Set();
const catalogue = () =>
  (catalogue_ ||= lance("python", [join(ENGINE, "library.py"), "list", BIB], ICI)
    .then(async () => JSON.parse(await readFile(join(BIB, "objects.json"), "utf8")))
    .catch((e) => {
      catalogue_ = null;
      throw e;
    }));
async function vueObjet(m) {
  if (!(await catalogue()).some((q) => q[0] === m)) throw erreur("The game has no such object", 404);
  const f = nomVue(m);
  if (!existsSync(f)) {
    aVoir.add(m);
    const t = vues.then(async () => {
      if (existsSync(f)) return;
      const l = [...aVoir].slice(-16);
      l.includes(m) || l.push(m);
      l.forEach((q) => aVoir.delete(q));
      await lance("python", [join(ENGINE, "library.py"), "pictures", BIB, ...l], ICI);
    });
    vues = t.catch(() => {});
    await t;
  }
  return f;
}
async function apporte(k, m) {
  if (k.sc.modeles[m]) return { model: m, there: true };
  if (!(await catalogue()).some((q) => q[0] === m)) throw erreur("The game has no such object", 404);
  if (travaux.has(k.nom)) throw erreur("This map is already being prepared", 409);
  const t = lance("python", [join(ENGINE, "library.py"), "add", k.nom, m], ICI);
  travaux.set(k.nom, t);
  let r;
  try {
    r = JSON.parse((await t).trim().split("\n").at(-1));
  } finally {
    travaux.delete(k.nom);
  }
  if (!r.models[m]) throw erreur("This object " + (r.refused[0]?.[1] || "could not be brought"));
  Object.assign(k.sc.modeles, r.models);
  dis(k, { type: "reload" });
  return { model: m };
}

// ---- web
const corps = (q, max = 6e7) =>
  new Promise((bon, non) => {
    const l = [];
    let n = 0;
    q.on("data", (d) => {
      n += d.length;
      if (n > max) {
        non(erreur("Too large", 413));
        q.destroy();
      } else l.push(d);
    });
    q.on("end", () => bon(Buffer.concat(l)));
    q.on("error", non);
  });
const json = (r, o, c = 200) => {
  r.writeHead(c, { "content-type": MIME[".json"], "cache-control": "no-store" });
  r.end(JSON.stringify(o));
};
async function fichier(q, r, racine, chemin, cache) {
  const f = normalize(join(racine, decodeURIComponent(chemin)));
  if (!f.startsWith(normalize(racine) + sep) || !existsSync(f)) return json(r, { error: "Not found" }, 404);
  const s = await stat(f),
    e = `"${s.size}-${s.mtimeMs | 0}"`;
  if (!s.isFile()) return json(r, { error: "Not found" }, 404);
  if (q.headers["if-none-match"] === e) {
    r.writeHead(304);
    return r.end();
  }
  r.writeHead(200, {
    "content-type": MIME[extname(f)] || "application/octet-stream",
    "content-length": s.size,
    etag: e,
    "cache-control": cache || "no-cache",
  });
  createReadStream(f).pipe(r);
}
async function traite(q, r) {
  const h = (q.headers.host || "").split(":")[0];
  if (!["127.0.0.1", "localhost"].includes(h)) return json(r, { error: "Local only" }, 403);
  if (q.method === "POST" && !q.headers["x-cartographe"]) return json(r, { error: "Missing header" }, 403);
  const u = new URL(q.url, "http://x"),
    p = u.pathname.split("/").filter(Boolean);
  if (p[0] === "cartes" && nomBon(p[1] || "") && ["base", "renders", "images"].includes(p[2]))
    return fichier(q, r, join(CARTES, p[1], p[2]), p.slice(3).join("/"));
  if (p[0] !== "api") return fichier(q, r, join(ICI, "app"), u.pathname === "/" ? "index.html" : u.pathname.slice(1));
  if (p[1] === "ping") return json(r, { ok: true, app: "cartographe", pid: process.pid });
  if (p[1] === "cartes") {
    const o = [];
    for (const n of existsSync(CARTES) ? await readdir(CARTES) : []) {
      const f = join(CARTES, n, "base", "scene.json");
      if (!existsSync(f)) continue;
      const k = ouvertes.has(n) ? await ouvertes.get(n) : null;
      let g = k ? k.c.passe.length : 0;
      if (!k && existsSync(join(CARTES, n, "journal.json")))
        g = JSON.parse(await readFile(join(CARTES, n, "journal.json"), "utf8")).ops.length;
      const s = k?.sc || JSON.parse(await readFile(f, "utf8"));
      o.push({
        name: n,
        ...(s.titre ? { title: s.titre } : {}),
        hexes: s.hex,
        source: s.source,
        made: s.cree,
        gestures: g,
        towns: s.villes.map((v) => v.en),
      });
    }
    return json(
      r,
      o.sort((a, b) => (b.name === PREMIERE) - (a.name === PREMIERE)),
    );
  }
  if (p[1] === "factions") return json(r, factions() || []);
  if (p[1] === "objets") return json(r, await catalogue());
  if (p[1] === "objet") {
    const f = await vueObjet(u.searchParams.get("m") || "");
    if (!(await stat(f)).size) return json(r, { error: "This object cannot be shown" }, 404);
    return fichier(q, r, BIB, f.slice(BIB.length + 1), "max-age=86400");
  }
  if (p[1] === "projets") return json(r, projets());
  if (p[1] === "projet" && q.method === "POST") {
    const b = JSON.parse(await corps(q));
    if (typeof b.path !== "string" || !b.path.trim()) throw erreur("Which folder?");
    return json(
      r,
      JSON.parse(
        await lance("node", [join(ICI, "ouvrir.mjs"), "--see", b.path.trim().replace(/^"|"$/g, "")], ICI, 4e5).catch(
          (e) => {
            throw erreur(e.message.trim(), 400);
          },
        ),
      ),
    );
  }
  if (p[1] === "nouvelle" && q.method === "POST") {
    const b = JSON.parse(await corps(q));
    if (!nomBon(b.name || "")) throw erreur("A map name uses letters, digits and dashes");
    if (existsSync(join(CARTES, b.name)) && !b.refresh) throw erreur("A map with this name already exists", 409);
    if (b.source === "project") {
      if (b.refresh) throw erreur("This map is a copy: open the project again, under another name, to read it anew");
      if (typeof b.path !== "string" || !b.path.trim()) throw erreur("Which folder?");
      if (b.frame && !(Array.isArray(b.frame) && b.frame.length === 4 && b.frame.every(Number.isInteger)))
        throw erreur("A frame is column, row, width, height, in whole hexes");
      const l = b.look || "example";
      if (!nomBon(l)) throw erreur("There is no map called " + l);
      if (travaux.has(b.name)) throw erreur("This map is already being prepared", 409);
      const t = lance(
        "node",
        [join(ICI, "ouvrir.mjs"), b.name, l, b.frame ? b.frame.join() : "all", b.path.trim().replace(/^"|"$/g, "")],
        ICI,
      ).catch((e) => {
        throw erreur(e.message.trim(), 400);
      });
      travaux.set(b.name, t);
      try {
        return json(r, { ok: true, ...JSON.parse((await t).trim().split("\n").at(-1)) });
      } finally {
        travaux.delete(b.name);
        if (!existsSync(join(CARTES, b.name, "base", "scene.json")))
          await rm(join(CARTES, b.name), { recursive: true, force: true });
      }
    }
    if (b.source === "new") {
      if (b.refresh) throw erreur("A map drawn from nothing has no source to read again");
      if (![b.width, b.height].every((v) => Number.isInteger(v) && v >= 40 && v <= 400))
        throw erreur("A new map is 40 to 400 hexes wide and high");
      if (!["land", "island", "sea", "heights"].includes(b.start || "land"))
        throw erreur("A new map starts as land, island or sea, or from a picture of heights");
      const re =
        b.start === "heights"
          ? [typeof b.path === "string" ? b.path.trim().replace(/^"|"$/g, "") : "", b.summit ?? 6, b.sea ?? 0]
          : [];
      if (re.length) {
        if (!re[0]) throw erreur("Which picture of heights?");
        if (!(re[1] >= 1 && re[1] <= 14)) throw erreur("The highest summit is 1 to 14 units high");
        if (!(re[2] >= 0 && re[2] <= 90)) throw erreur("The sea takes 0 to 90 % of the heights");
      }
      const l = b.look || "example";
      if (!nomBon(l) || (l !== "example" && !existsSync(join(CARTES, l, "base", "scene.json"))))
        throw erreur("There is no map called " + l + " to take the grounds and models from");
      if (travaux.has(b.name)) throw erreur("This map is already being prepared", 409);
      const t = lance(
        "node",
        [
          join(ICI, "nouvelle.mjs"),
          b.name,
          b.width,
          b.height,
          b.start || "land",
          l,
          typeof b.title === "string" ? b.title.replace(/[\r\n"]/g, " ").trim() : "",
          ...re,
        ].map(String),
        ICI,
      ).catch((e) => {
        throw erreur(e.message.trim(), 400);
      });
      travaux.set(b.name, t);
      try {
        return json(r, { ok: true, log: await t });
      } finally {
        travaux.delete(b.name);
        if (!existsSync(join(CARTES, b.name, "base", "scene.json")))
          await rm(join(CARTES, b.name), { recursive: true, force: true });
      }
    }
    throw erreur("Unknown source");
  }
  if (p[1] !== "carte") return json(r, { error: "Not found" }, 404);
  const k = await ouvre(p[2] || ""),
    c = k.c,
    a = p[3];
  if (a === "objets" && q.method === "POST") {
    const { model } = JSON.parse(await corps(q));
    if (typeof model !== "string") throw erreur("Which object?");
    return json(r, await apporte(k, model));
  }
  if (q.method === "GET") {
    if (a === "journal")
      return json(r, {
        run: RUN,
        seq: k.seq,
        ops: ops(k),
        redo: c.futur.length,
        aside: enBref(k.apart),
        notice: k.avis,
        terrain: null,
        zones: (k.zones = await zones(k.sc, join(CARTES, k.nom))),
      });
    if (a === "regions")
      return json(
        r,
        [...mesureRegions(c).regions.values()].map((g) => ({
          ...g.r,
          hexes: g.n,
          pieces: g.pieces.length,
          middle: g.n ? [g.x, g.z] : null,
          neighbours: [...g.voisins].sort((p, q) => q[1] - p[1]).map((q) => q[0]),
        })),
      );
    if (a === "controles") return json(r, await controle(k));
    if (a === "etat")
      return json(r, {
        u: k.sc.u,
        hex: k.sc.hex,
        seq: k.seq,
        towns: c.villes,
        landmarks: c.lieux,
        regions: c.regions,
        sheets: Object.values(c.fiches),
        armies: c.armees,
        lakes: c.lacs.map((l) => ({ id: l.id, name: l.nom, level: l.y, cells: l.s.size })),
        rivers: c.eau.map((e) => ({
          id: e.id,
          name: e.nom,
          from: [e.x[0], e.z[0]],
          to: [e.x.at(-1), e.z.at(-1)],
          width: 2 * Math.max(...e.demi),
          crossing: traversee(c, e).text,
          ...(e.chutes?.length
            ? { waterfalls: e.chutes.map((q) => ({ at: [q.x, q.z], height: +(q.y - q.bas).toFixed(2) })) }
            : {}),
        })),
        roads: c.chemins.length,
        models: Object.entries(k.sc.modeles)
          .filter(([, m]) => m.sorte !== "eau" && m.sorte !== "arbre")
          .map(([n, m]) => ({
            model: n,
            kind: m.sorte,
            size: [m.hi[0] - m.lo[0], m.hi[1], m.hi[2] - m.lo[2]].map((v) => +v.toFixed(1)),
          })),
        prefabs: k.sc.prefabs,
        textures: [...new Set(Object.keys(k.sc.noms_sols).map((n) => n.replace(/\d$/, "")))],
        objects: c.inst.size,
        trees: c.arb.filter((t) => !t.mort).length,
        last: ops(k)
          .slice(-12)
          .map((o) => ({ id: o.id, gesture: o.op, by: o.by, name: o.name })),
      });
    if (a === "road") {
      const road = routeEn(c, +u.searchParams.get("x"), +u.searchParams.get("z"), 1.5, 400),
        f = +u.searchParams.get("smooth");
      return json(r, {
        road,
        ...(road && f
          ? {
              smooth: (() => {
                const t = tronconEn(c, +u.searchParams.get("x"), +u.searchParams.get("z")),
                  P = t?.P || road.P,
                  q = redresse(c, P, { force: borne(f, 0.5, 12), S: t?.S });
                return q && { ...q, old: t?.sol || P };
              })(),
            }
          : {}),
      });
    }
    if (a === "point") {
      const x = +u.searchParams.get("x"),
        z = +u.searchParams.get("z"),
        R = +(u.searchParams.get("r") || 4),
        inv = Object.fromEntries(Object.entries(k.sc.noms_sols).map(([n, v]) => [v, n]));
      return json(r, {
        x,
        z,
        hex: c.hex(x, z),
        height: +c.haut(x, z).toFixed(2),
        terrain: c.classe(x, z),
        ground: inv[c.val("S", x, z)],
        road: !!c.val("R", x, z),
        ...(c.regions.length
          ? { region: regionEn(c, x, z)?.name || null, province: regionEn(c, x, z)?.province || null }
          : {}),
        slope_degrees: Math.round(
          Math.atan(Math.hypot(c.haut(x + 0.5, z) - c.haut(x - 0.5, z), c.haut(x, z + 0.5) - c.haut(x, z - 0.5))) *
            57.3,
        ),
        objects: [...c.inst.values()]
          .filter((i) => !i.fixe && Math.hypot(i.p[0] - x, i.p[2] - z) < R + (i.s === "mont" ? c.rayon(i) * 0.6 : 0))
          .map((i) => ({
            id: i.id,
            model: i.m,
            town: i.ville,
            distance: +Math.hypot(i.p[0] - x, i.p[2] - z).toFixed(1),
            x: +i.p[0].toFixed(2),
            z: +i.p[2].toFixed(2),
          }))
          .sort((a, b) => a.distance - b.distance)
          .slice(0, 30),
      });
    }
    if (a === "flux") {
      const id = u.searchParams.get("client") || randomBytes(4).toString("hex");
      r.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
      r.write(
        `data: ${JSON.stringify({ type: "hello", run: RUN, seq: k.seq, n: k.c.passe.length, last: k.c.passe.at(-1)?.op.id || null, redo: k.c.futur.length })}\n\n`,
      );
      k.clients.set(id, { id, rep: r, voit: false });
      const t = setInterval(() => r.write(": .\n\n"), 20000);
      q.on("close", () => {
        clearInterval(t);
        if (k.clients.get(id)?.rep === r) k.clients.delete(id);
        const o = oeil;
        if (o && id.startsWith("oeil"))
          setTimeout(() => {
            if (oeil === o && ![...k.clients.keys()].some((c) => c.startsWith("oeil"))) fermeOeil();
          }, 4000);
      });
      return;
    }
  } else if (q.method === "POST") {
    if (a === "reponse") {
      const w = k.attente.get(p[4]),
        b = await corps(q);
      if (w) q.headers["content-type"] === "image/png" ? w.bon(b) : w.non(b.toString().slice(0, 400));
      return json(r, { ok: !!w });
    }
    if (a === "picture") {
      const b = await corps(q, 1e7),
        t =
          b.subarray(0, 4).toString("hex") === "89504e47"
            ? "png"
            : b.subarray(0, 3).toString("hex") === "ffd8ff"
              ? "jpg"
              : b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP"
                ? "webp"
                : null;
      if (!t) throw erreur("A picture is a PNG, a JPEG or a WebP file");
      const n = createHash("sha256").update(b).digest("hex").slice(0, 16) + "." + t,
        d = join(CARTES, k.nom, "images");
      await mkdir(d, { recursive: true });
      if (!existsSync(join(d, n))) await writeFile(join(d, n), b);
      return json(r, { ok: true, image: n });
    }
    const b = JSON.parse((await corps(q)).toString() || "{}");
    if (a === "voit") {
      const w = k.clients.get(b.client);
      if (w) w.voit = true;
      return json(r, { ok: !!w });
    }
    if (a === "op") {
      k.zones = await zones(k.sc, join(CARTES, k.nom));
      if (b.op?.note != null) b.op.note = note(b.op.note);
      const op = fais(k, b.op, b.by, b.client);
      await k.ecriture.catch(() => {});
      const v =
        ["river", "bend", "current"].includes(op.op) &&
        k.c.eau.find((q) => q.id === (op.op === "river" ? op.id : op.target));
      return json(r, {
        ok: true,
        seq: k.seq,
        id: op.id,
        ...(op.touches ? { touches: op.touches } : {}),
        ...(v ? { crossing: traversee(k.c, v).text } : {}),
        ...(k.c.passe.at(-1)?.op.id === op.id && (k.c.passe.at(-1).dit || k.c.passe.at(-1).noue)?.length
          ? {
              water: [
                ...new Set([...(k.c.passe.at(-1).noue || []), ...(k.c.passe.at(-1).dit || [])].map(raconteEau)),
              ].join(". "),
            }
          : {}),
        ...(op.op === "road" ? pontsDits(k.c, op) : {}),
      });
    }
    if (a === "annuler") return json(r, await tient(k, b.rid, "undone", () => recule(k, borne1(b.n), b.by, b.force)));
    if (a === "refaire") return json(r, await tient(k, b.rid, "redone", () => avance(k, borne1(b.n))));
    if (a === "noter") {
      const o = c.passe.find((q) => q.op.id === b.id)?.op;
      if (!o) throw erreur("This gesture is no longer on the map", 404);
      const n = note(b.note);
      if (n) o.note = n;
      else delete o.note;
      await ecris(k);
      dis(k, { type: "noted", id: o.id, note: n });
      return json(r, { ok: true, note: n });
    }
    if (a === "regler") return json(r, await regle(k, String(b.id), b.how));
    if (a === "enlever") return json(r, await tient(k, b.rid, "undone", () => [enleve(k, String(b.id))]));
    if (a === "trajet") {
      for (const q of [b.from, b.to])
        if (!Number.isFinite(q?.x) || !Number.isFinite(q?.z)) throw erreur("from and to need x and z");
      const t = trajet(c, b.from, b.to);
      if (!b.path && t.path) t.path = undefined;
      return json(r, t);
    }
    if (a === "image") {
      const im = await image(k, b);
      r.writeHead(200, { "content-type": "image/png", "content-length": im.length });
      return r.end(im);
    }
    if (a === "exporter") {
      const t = file.then(() => exporte(k));
      file = t.catch(() => {});
      return json(r, await t);
    }
    if (a === "rendu") {
      const t = file.then(() => blender(k, b.cams));
      file = t.catch(() => {});
      return json(r, await t);
    }
  }
  return json(r, { error: "Not found" }, 404);
}
const controle = (k) => controles(k.c);
const borne1 = (n) => Math.max(1, Math.min(500, n | 0 || 1));
let vu = Date.now();
if (arg("--repos"))
  setInterval(() => {
    if ([...ouvertes.values()].length && Date.now() - vu < 1200000) return;
    Promise.all(ouvertes.values()).then((l) => {
      if (Date.now() - vu > 1200000 && !l.some((k) => [...k.clients.keys()].some((c) => !c.startsWith("oeil")))) fin();
    });
  }, 60000).unref(); // started by a click or by the AI : goes to bed after twenty idle minutes
const S = http.createServer((q, r) =>
  ((vu = Date.now()), traite(q, r)).catch((e) => {
    if (!e.code || typeof e.code !== "number") console.error(e);
    r.headersSent
      ? r.end()
      : json(
          r,
          { error: e.message },
          typeof e.code === "number"
            ? e.code
            : e.message?.startsWith("Unknown") || /need|already|Nothing/.test(e.message)
              ? 400
              : 500,
        );
  }),
);
S.on("error", (e) => {
  if (e.code === "EADDRINUSE") {
    console.log(`Already running on http://127.0.0.1:${PORT}`);
    arg("--ouvrir") && fenetre();
    setTimeout(() => process.exit(0), 300);
  } else throw e;
});
// its own profile, so that Windows gives this window the strong graphics card
const fenetre = () =>
  !EDGE
    ? console.log(manque("browser") + ` You can also open http://127.0.0.1:${PORT} in the browser of your choice.`)
    : spawn(
        EDGE,
        [
          `--app=http://127.0.0.1:${PORT}/${arg("--map") ? "?map=" + encodeURIComponent(arg("--map")) : ""}`,
          "--window-size=1680,1000",
          "--force_high_performance_gpu",
          "--no-first-run",
          "--no-default-browser-check",
          "--user-data-dir=" + join(tmpdir(), "cartographe-window"),
        ],
        { detached: true, stdio: "ignore" },
      ).unref();
if (!(existsSync(CARTES) && (await readdir(CARTES)).some((n) => existsSync(join(CARTES, n, "base", "scene.json")))))
  await exemple(CARTES);
S.listen(PORT, "127.0.0.1", () => {
  setTimeout(balaie, 1500);
  console.log(`The map table is ready: http://127.0.0.1:${PORT}`);
  arg("--ouvrir") && fenetre();
});
const fin = async () => {
  fermeOeil();
  for (const p of ouvertes.values()) {
    const k = await p;
    await k.ecriture?.catch(() => {});
  }
  process.exit(0);
};
for (const s of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) process.on(s, fin);
process.on("unhandledRejection", (e) => console.error("Unhandled:", e));
process.on("exit", fermeOeil);
