// serveur.mjs - keeps the maps, the journal of gestures and the checks ; serves the window ; talks to the MCP bridge.
// node serveur.mjs [--ouvrir] [--port 4530]      Local only (127.0.0.1). Nothing is ever written into the game or its Assembly Kit.
import http from "node:http";
import { execFile, spawn } from "node:child_process";
import { Worker } from "node:worker_threads";
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { copyFile, mkdir, open, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { tmpdir } from "node:os";
import { createHash, randomBytes } from "node:crypto";
import { ICI, PREMIERE, charge, dessine, dessusMonts } from "./charger.mjs";
import { pathToFileURL } from "node:url";
import { voyages } from "./voyage.mjs";
import { zones } from "./zones.mjs";
import { departs, phrase, touchees } from "../app/zones.js";
import {
  POSE,
  manque,
  marqueDe,
  tableOuverte,
  programme,
  projets,
  jeuDuKit,
  machine,
  choisitJeu,
  caimeDit,
  retientCaime,
  jeuDit,
  montreDossiers,
  outilsDits,
  retientOutil,
} from "./reglages.mjs";
import { versions } from "./versions.mjs";
import { balaie, fermeProfil } from "./fermer.mjs";
import {
  adopte,
  copie,
  installe,
  juge,
  maison,
  perdues,
  renomme,
  retire,
  pointDe,
  points,
  propose,
  racine,
  reviens,
} from "./dossier-carte.mjs";
import { mesureMurs } from "../app/murs.js";
import { lienDe } from "../app/jumeaux.js";
import { routeDessinee } from "../app/noyau.js";
import { faitMur, rempart, tourDe } from "../app/rempart.js";
import { accroche } from "../app/accroche.js";
import { refus } from "../app/taille.js";
import { factions } from "./factions.mjs";
import { campagne, paysage } from "../app/campagne.js";
import { fichierJeu, lisCiel } from "../app/ciels.js";
import { perimes } from "../app/minicarte.js";
import { rapporte } from "./minicarte.mjs";
import { USES as IMAGES_DU_JEU } from "./retouches.mjs";
import { feuxDe } from "../app/objets.js";
import { pourLeJeu, vie } from "../app/vie.js";
import { VILLES_DU_JEU } from "../app/peuples.js";
import { BOIS } from "../app/bois.js";
import { APPORTE, BIOMES, boisDuBiome, modelesDuBiome, paysEn } from "../app/biomes.js";
import { SCENES, piece, piecesDe, sceneLue } from "../app/scenes.js";
import { fichier as fichierImage, propre } from "../app/fiches.js";
import { raconteEau } from "../app/adapte.js";
import { CLIMATS, climatsPeints } from "../app/climats.js";
import { mesureMers } from "../app/mers.js";
import { estPort, modeleDePort } from "../app/ports.js";
import { capitaleDe, mesureRegions, partageSeul, regionEn } from "../app/regions.js";
import {
  CROQUIS,
  Carte,
  marqueNeuve,
  EMERGENT,
  GESTES_CONNUS,
  RASE,
  bilanRase,
  borne,
  controles,
  routeEn,
  trajet,
  traversee,
  pontsDeNavires,
  bandes,
  nappe,
  solDuJeu,
  tenueDe,
  place,
} from "../app/noyau.js";
import { redresse, tronconEn } from "../app/voies.js";
import { cases, ligne, places } from "../app/lecture.js";
import { rejoue, releve, temoin } from "../app/calque.js";
import { plan } from "../app/sentiers.js";
import { SEMES } from "../app/marques.js";
import { peinture } from "../app/painted.js";
import { deflateSync } from "node:zlib";
import { COUCHES, SIEGES, finale, images, legendes, terrainsDeBataille } from "../app/rules.js";
import { contient, decale, ecart, pareil } from "../app/porte.js";

let PORT = +(process.argv[process.argv.indexOf("--port") + 1 || 1e9] || process.env.CARTOGRAPHE_PORT || 4530),
  essaisPort = 0;
const arg = (n) => {
    const i = process.argv.indexOf(n);
    return i < 0 ? null : process.argv[i + 1] || true;
  },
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
/** what stops the start is said in a sentence, for the person who only double-clicked */
const panne = (e) => {
  const la = e?.path || ICI;
  console.error(
    ["EPERM", "EACCES", "EROFS"].includes(e?.code)
      ? `The Cartographer may not write in this folder: ${la}\nMove the whole folder of The Cartographer to a place of yours, such as Documents, then start it again.`
      : e?.code === "ENOSPC"
        ? "The disk is full. Free some space, then start The Cartographer again."
        : `The Cartographer could not start: ${e?.message || e}`,
  );
  if (process.env.CARTOGRAPHE_TRACE) console.error(e?.stack);
  process.exit(1);
};
process.on("uncaughtException", panne);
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
/** the example, while it is being drawn for the first time ; what went wrong if it could not */
let dessin = null,
  dessinRate = null;
async function ouvre(nom) {
  if (nom === "example") await dessin?.catch(() => {});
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
    repere(k);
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
  if (id === "all") {
    if (quoi !== "keep") throw erreur("All at once, they can only be kept");
    const l = k.c.passe.map((r) => r.op).filter((o) => o.alert);
    for (const op of l) {
      op.was = op.alert.now;
      delete op.alert;
      dis(k, { type: "settled", seq: k.seq, id: op.id });
    }
    if (l.length) await ecris(k);
    return { ok: true, kept: l.length };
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
    await h.writeFile(
      JSON.stringify({
        base: k.sc.cree,
        source: k.sc.source,
        done: k.faits,
        towns: k.c.villes.map((v) => v.en),
        ops: ops(k),
      }),
    );
    await h.sync();
  } finally {
    await h.close();
  }
  for (let i = 0; ; i++)
    try {
      await rename(t, f);
      repere(k);
      return;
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
/** a return point now and then while one draws : never waited for, never two at once */
const TOUS = 10 * 6e4,
  journalDe = (k) => ({ base: k.sc.cree, source: k.sc.source, done: k.faits, ops: ops(k) });
function repere(k, j = journalDe(k)) {
  if (k.repereEn || Date.now() - (k.repereLe || 0) < TOUS || !j.ops.length) return;
  k.repereLe = Date.now();
  k.repereEn = pointDe(join(CARTES, k.nom), { journal: structuredClone(j) })
    .catch((e) => console.error(k.nom, ": no return point,", e.message))
    .finally(() => {
      k.repereEn = null;
    });
}
/** a trial table keeps its folders beside it ; that of the person puts them in Documents */
const SIENNE =
    (!!POSE && normalize(CARTES) === normalize(POSE.maps)) || normalize(CARTES) === normalize(join(ICI, "maps")),
  RACINE = process.env.CARTOGRAPHE_DOCUMENTS || SIENNE ? racine() : join(CARTES, ".folders");
if (!SIENNE) process.env.CARTOGRAPHE_TABLE_ESSAI = "1";
const jugeIci = (p) => juge(p, { jeu: machine().game?.path, ici: ICI, cartes: CARTES });
/** makes the folder of a new map when one is asked : a path, or "auto" for the usual place. Gives back what undoes it */
async function loge(b) {
  if (b.folder == null || b.folder === "") return null;
  const t = (typeof b.title === "string" && b.title.trim()) || b.name,
    v = jugeIci(b.folder === "auto" ? propose(t, RACINE) : b.folder);
  if (v.why) throw erreur(v.why);
  const defait = await installe(CARTES, b.name, v.path, t).catch((e) => {
    throw erreur(
      /EACCES|EPERM/.test(e.code) ? "Windows does not let anything be written there. Choose another place." : e.message,
      409,
    );
  });
  return {
    path: v.path,
    defait: async () => {
      await rm(join(v.path, "Map", "base"), { recursive: true, force: true });
      await defait();
    },
  };
}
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
    forest: {
      mode: ["plant", "change", "clear"],
      species: ["auto", "lowland", "mountain", "snow", "shrubs", ...Object.keys(BOIS)],
    },
    dress: { mode: ["fields", "rocks", "marks", "flowers", "clear"] },
    biome: { mode: ["paint", "clear"], land: Object.keys(BIOMES) },
    ridge: { land: Object.keys(BIOMES) },
    scene: { scene: Object.keys(SCENES) },
    terrain: { mode: ["block", "open"] },
    coast: { mode: ["beach", "cliff", "free"] },
    water: { mode: ["paint", "fill", "ford", "dry", "fall"], shore: ["beach", "cliff", "marsh"] },
    army: { kind: ["start", "invasion"] },
    bend: { end: ["source", "mouth"] },
    current: { kind: ["ford", "deep", "ships"] },
    road: { kind: ["great", "road", "path", "foot"] },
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
  if (op.op === "scene") num("size", 0.3, 3);
  if (op.op === "scene" && op.parts)
    try {
      op.parts = sceneLue({ name: op.title, parts: op.parts }).parts;
    } catch (e) {
      throw erreur(e.message);
    }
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
  if (op.op === "harbour" && (typeof op.town !== "string" || (op.on != null && typeof op.on !== "boolean")))
    throw erreur('This gesture needs "town", a name ; "on" is true or false');
  if (op.op === "holding") {
    if (typeof op.town !== "string" || typeof op.land !== "boolean")
      throw erreur('This gesture needs "town", a name, and "land", true or false');
  }
  if (op.op === "light") {
    if (
      !op.all &&
      !(
        Array.isArray(op.regions) &&
        op.regions.length &&
        op.regions.length <= 2000 &&
        op.regions.every(Number.isInteger)
      )
    )
      throw erreur('This gesture needs "regions", a list of numbers, or "all": true for the whole map');
    try {
      op.light = lisCiel(op.light);
    } catch (e) {
      throw erreur(e.message);
    }
  }
  if (op.op === "province") {
    if (!(
      Array.isArray(op.regions) &&
      op.regions.length &&
      op.regions.length < 400 &&
      op.regions.every(Number.isInteger)
    ))
      throw erreur('This gesture needs "regions", a list of numbers');
    if (
      ["province", "name", "owner", "faction", "climate", "rgb", "capital", "secret", "play"].every(
        (n) => op[n] == null,
      )
    )
      throw erreur(
        'This gesture needs "province", "name", "owner", "faction", "climate", "rgb", "capital", "secret" or "play"',
      );
    if (op.play != null && !["", "yes", "no"].includes(op.play))
      throw erreur('"play" is "yes", "no", or "" to let the map decide');
    if (op.secret != null && typeof op.secret !== "boolean") throw erreur('"secret" is true or false');
    if (op.capital != null && typeof op.capital !== "boolean") throw erreur('"capital" is true or false');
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
      "biome",
      "dress",
      "ground",
      "tint",
      "mark",
      "terrain",
      "water",
      "claim",
      "coast",
      "bulldoze",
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
  if (op.op === "bulldoze") {
    if (op.kinds != null && !(Array.isArray(op.kinds) && op.kinds.every((q) => RASE.includes(q))))
      throw erreur(`"kinds" is a list among: ${RASE.join(", ")}`);
    for (const n of ["towns", "armies"])
      if (op[n] != null && !(Array.isArray(op[n]) && op[n].length < 200 && op[n].every((q) => typeof q === "string")))
        throw erreur(`"${n}" is a list of names`);
    if (!(op.kinds || RASE).length && !op.towns?.length && !op.armies?.length)
      throw erreur("Say what goes: a family, or the name of a town");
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
    biome: ["radius", ...(op.mode === "clear" ? [] : ["land"])],
    ground: ["radius", ...((op.mode || "paint") === "paint" ? ["texture"] : [])],
    terrain: ["radius", "mode"],
    claim: ["radius"],
    coast: ["radius", "mode"],
    mark: ["what", ...(op.whole ? [] : ["radius"])],
    water: ["radius"],
    bulldoze: ["radius"],
    town: ["name", "x", "z"],
    landmark: ["name", "x", "z"],
    scene: ["scene", "x", "z"],
    place: ["model", "x", "z"],
    army: ["x", "z"],
    move: op.inside && Array.isArray(op.targets) ? ["targets"] : ["target"],
    current: ["target", "kind"],
  }))
    if (g === op.op) for (const n of l) if (op[n] == null) throw erreur(`This gesture needs "${n}"`);
  if (
    op.op === "campaign" &&
    op.picture &&
    !(fichierImage(op.picture) && existsSync(join(CARTES, k.nom, "images", op.picture)))
  )
    throw erreur("This picture is not on the map table");
  if (op.op === "campaign" && op.art)
    for (const v of Object.values(op.art))
      if (v?.image && !(fichierImage(v.image) && existsSync(join(CARTES, k.nom, "images", v.image))))
        throw erreur("This picture is not on the map table");
  if (op.op === "sheet") {
    if (typeof op.name !== "string" || !op.name.trim())
      throw erreur('This gesture needs "name", the town or the landmark');
    if (op.image && !(fichierImage(op.image) && existsSync(join(CARTES, k.nom, "images", op.image))))
      throw erreur("This picture is not on the map table");
    const f = propre(op);
    for (const n of ["text", "fields", "image"]) delete op[n];
    Object.assign(op, f);
  }
  if (op.op === "mark") {
    const m = COUCHES[op.what];
    if (!m) throw erreur(`"what" must be one of: ${Object.keys(COUCHES).join(", ")}`);
    if (m.L) {
      if (op.value != null && op.value !== "" && !Object.hasOwn(m.L, op.value))
        throw erreur(`"value" must be one of: ${Object.keys(m.L).join(", ")}, or empty for what the land says`);
    } else {
      const l = op.what === "snow" ? ["lay", "melt", "clear"] : ["spread", "guard", "clear"];
      if (!l.includes(op.mode)) throw erreur(`"mode" must be one of: ${l.join(", ")}`);
    }
    if (op.whole != null && typeof op.whole !== "boolean") throw erreur('"whole" is true or false');
  }
  if (op.op === "biome") {
    if (op.whole != null && typeof op.whole !== "boolean") throw erreur('"whole" is true or false');
    if (
      op.bring != null &&
      !(Array.isArray(op.bring) && op.bring.length && op.bring.every((q) => Object.hasOwn(APPORTE, q)))
    )
      throw erreur(`"bring" is a list among: ${Object.keys(APPORTE).join(", ")}`);
  }
  if (
    op.op === "siege" &&
    (typeof op.town !== "string" || (op.map != null && op.map !== "" && !Object.hasOwn(SIEGES, op.map)))
  )
    throw erreur(
      `This gesture needs "town", a name, and "map", one of: ${Object.keys(SIEGES).join(", ")}, or empty for the map of its people`,
    );
  if (op.op === "land") {
    LIGNE("zone", op.zone, k.c);
    if (op.zone.length < 3) throw erreur('"zone" is the outline of the land: three positions at least');
    num("dx", -2 * LX, 2 * LX);
    num("dz", -2 * LZ, 2 * LZ);
    num("turn", -360, 720);
    num("fade", 0.2, 12);
  }
  if (op.op === "region") throw erreur("There is no kingdom map in this version");
  if (op.op === "shape" && op.amount == null && op.target == null)
    throw erreur('This gesture needs "amount" or "target"');
  num("rock", -2, 2);
  if (op.op === "swap") num("scale", 0.01, 40);
  if (op.op === "tint") {
    if (!["land", "light", "dark", "colour", "clear"].includes(op.mode))
      throw erreur('The mode of a tint is "land", "light", "dark", "colour" or "clear"');
    if (op.mode === "colour" && !/^#[0-9a-f]{6}$/i.test(op.colour || ""))
      throw erreur('This tint needs "colour", written #rrggbb');
  }
  if (
    op.op === "ground" &&
    op.texture != null &&
    !Object.keys(k.sc.noms_sols).some((n) => n.replace(/\d$/, "") === op.texture)
  )
    throw erreur(
      "Unknown ground texture. This map has " +
        [...new Set(Object.keys(k.sc.noms_sols).map((n) => n.replace(/\d$/, "")))].join(", "),
    );
  if (op.name != null) op.name = String(op.name).trim().slice(0, 80);
  if (op.faction != null) op.faction = String(op.faction).trim().slice(0, 60);
  if (["town", "landmark"].includes(op.op) && !op.name) throw erreur("It needs a name");
}
/** what a gesture made today takes with it. One read again from an older map stays as it was */
function frais(k, op) {
  marqueNeuve(k.c, op);
  if (EMERGENT.has(op.op)) op.emerge ??= true;
  if (op.op === "ridge") {
    op.alone ??= true;
    if (op.land === undefined && op.points?.length) {
      const q = paysEn(k.c, ...op.points[op.points.length >> 1]);
      if (q) op.land = q;
    }
  }
  if (
    op.op === "remove" &&
    op.ids?.length &&
    !op.ids.some((id) => {
      const i = k.c.inst.get(id);
      return (i && !i.fixe) || k.c.lieux.some((l) => l.id === id) || k.c.armees.some((a) => a.id === id);
    })
  )
    throw erreur(
      "Nothing to remove under " + (op.ids.length > 1 ? "these names" : "this name") + ": inspect gives the ids",
    );
}
/** encore : what this gesture needed came from the game after the hand had drawn it, so its own window plays it again */
function fais(k, op, auteur, client, encore) {
  verifie(k, op);
  if (op.at == null) frais(k, op);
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
  const sien = op.op === "harbour" && k.c.villes.find((v) => v.nom === op.town),
    tenus = [...(k.zones || []).filter((z) => !sien || (z.name !== sien.nom && z.name !== sien.en)), ...departs(k.c)];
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
  dis(k, { type: "op", seq: k.seq, op: envoi, client, ...(encore ? { again: true } : {}) });
  garde(k);
  return op;
}
/** a rehearsal : these gestures are made and taken back in one breath, before anyone can see them. What they would bring comes back : for each one, null or why it is refused, then the warnings after them. One refused is left out and the next are tried */
async function repete(k, L, auteur) {
  if (!Array.isArray(L) || !L.length || L.length > 60) throw erreur("A rehearsal takes 1 to 60 gestures");
  if (k.clos) throw erreur("This map is being prepared again: wait a moment", 409);
  k.zones = await zones(k.sc, join(CARTES, k.nom));
  const manque = new Map();
  for (const [i, op] of L.entries())
    try {
      await villeVoulue(k, op);
    } catch (e) {
      if (e.constructor !== Error) throw e;
      manque.set(i, e.message);
    } // a town or an object that cannot be brought refuses its own gesture, not the whole list
  const c = k.c,
    fu = c.futur,
    n = c.passe.length,
    results = [],
    quais = new Map();
  let faits = 0,
    vues = null,
    bon = n;
  /** a region shared a moment ago, in this same list, has a name before it has a number for whoever asks */
  const num = (v) => {
    if (typeof v !== "string") return v;
    const s = v.toLowerCase(),
      g = c.regions.find((g) => [g.name, g.town].some((t) => t?.toLowerCase() === s));
    if (!g)
      throw erreur(
        c.regions.length
          ? `No region called "${v}". There are: ${c.regions
              .map((g) => g.name)
              .slice(0, 40)
              .join(", ")}`
          : "This map has no region yet: share_land draws them",
      );
    return g.id;
  };
  try {
    for (const [i, q] of L.entries())
      try {
        if (manque.has(i)) throw erreur(manque.get(i));
        const op = {
          ...structuredClone(q),
          id: "g" + randomBytes(5).toString("hex"),
          by: auteur || "you",
          at: Date.now(),
        };
        if (op.op === "claim") op.region = num(op.region);
        if (["province", "light"].includes(op.op) && Array.isArray(op.regions)) op.regions = op.regions.map(num);
        if (Array.isArray(op.points)) op.points = op.points.map((p) => quais.get(String(p)) || p); // a harbour went to its quay : the roads of the list go there too
        verifie(k, op);
        frais(k, op);
        c.applique(op);
        if (op.op === "town") {
          const v = c.villes.findLast((v) => v.nom === op.name);
          if (v && (v.x !== op.x || v.z !== op.z)) quais.set(String([op.x, op.z]), [v.x, v.z]);
        }
        const sien = op.op === "harbour" && c.villes.find((v) => v.nom === op.town),
          t = [...(k.zones || []).filter((z) => !sien || (z.name !== sien.nom && z.name !== sien.en)), ...departs(c)],
          z = t.length && touchees(c, c.passe.at(-1), t);
        if (z && z.refuse.size && op.op !== "region")
          throw erreur(
            "Protected: this would change " + phrase(z.refuse) + ". Work around it, or with a smaller brush",
          );
        faits++;
        results.push(null);
      } catch (e) {
        if (e.constructor !== Error) throw e;
        while (c.passe.length > bon) c.annule();
        results.push(e.message);
      } finally {
        bon = c.passe.length;
      }
    if (faits && !k.sc.royaume) vues = verdict(c); // a large map is copied for its worker here and now, before the gestures are taken back
  } finally {
    while (c.passe.length > n) c.annule();
    c.futur = fu;
  }
  return { accepted: faits, refused: results.find(Boolean) || null, results, warnings: vues && (await vues).warnings };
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
const lance = (quoi, a, cwd, max = 6000, stop = null) =>
  new Promise((bon, non) => {
    const cmd = quoi === "node" ? process.execPath : programme(quoi);
    if (!cmd) return non(erreur(manque(quoi), 503));
    const p = spawn(cmd, a, {
      cwd,
      windowsHide: true,
      env: { ...process.env, CARTOGRAPHE_GAME: machine().game.path || "" },
    });
    let s = "";
    const l = (d) => {
      s = (s + d).slice(-max);
    };
    p.stdout.on("data", l);
    p.stderr.on("data", l);
    p.on("error", (e) => non(erreur(e.code === "ENOENT" ? manque(quoi) : e.message, 503)));
    if (stop) stop.cut = () => p.kill();
    p.on("close", (c) => {
      if (stop) {
        stop.cut = null;
        if (stop.asked) return non(erreur("You stopped it", 409));
      }
      c ? non(sansPython(quoi, s) || erreur(enClair(s) || "failed", 500)) : bon(s);
    });
  });
/** Python says in its own way that it is not there (the shortcut of Windows to its store), or that a piece is missing : said here in plain words */
const enClair = (s) => {
  if (!/^Traceback \(most recent call last\)/m.test(s)) return s.slice(-900);
  console.error(s);
  return s
    .trim()
    .split(/\r?\n/)
    .at(-1)
    .slice(0, 300)
    .replace(/['"]?[A-Za-z]:[\\/][^'"\n]*[\\/]([^\\/'"\n]+)['"]?/g, "$1");
}; // a program that fell says it in one line : its whole journal, with the folders of this computer, stays in the terminal
const sansPython = (quoi, s) => {
  if (quoi !== "python") return null;
  const tenu = /PermissionError: \[Errno 13\][^\n]*[\\/]([^\\/'\n]+)'/.exec(s);
  if (tenu) return erreur(`${tenu[1]} is held by another program: close it there, then try again`, 409);
  if (/^Python was not found/m.test(s)) return erreur(manque(quoi), 503);
  const m = /ModuleNotFoundError: No module named '([\w.]+)'/.exec(s);
  return m && !existsSync(join(ICI, m[1] + ".py"))
    ? erreur(
        `Python is here, but it lacks some of its modules (${m[1]}). Open a terminal in the folder of The Cartographer and type: python -m pip install -r requirements.txt`,
        503,
      )
    : null;
};
const TOUT = 1 << 24; // an answer to read whole : a log is cut to its end, a list never
let file = Promise.resolve();
// ---- towards the game
const DOUBLE = process.env.CARTOGRAPHE_STAND_IN ? await import(pathToFileURL(process.env.CARTOGRAPHE_STAND_IN)) : null; // for the tests: a trip and a computer made by hand
const JEU = voyages(
  {
    maps: CARTES,
    helpers: process.env.CARTOGRAPHE_HELPERS || join(ICI, ...(POSE ? [".."] : []), "helpers"),
    caime: caimeDit,
    keepCaime: retientCaime,
    tools: outilsDits,
    keepTool: retientOutil,
    keepGame: choisitJeu,
    gameShown: jeuDit,
    browse: montreDossiers,
    blender: () => programme("blender"),
    hexes: (k) => k.c.W * k.c.H,
    game: () => (DOUBLE?.machine.jeu() || machine()).game?.path || null,
    python: () => programme("python") || "python",
    engine: ENGINE,
    export: async (k, step, stop) => {
      await exporte(k, stop);
      step("The picture of your land");
      await lance("node", [join(ICI, "server/minicarte.mjs"), k.nom, "", CARTES], ICI, 6000, stop);
    },
    sheet: (k) => {
      const s = feuilleEntiere(k);
      return { ...s, picture: s.picture ? join(CARTES, k.nom, "images", s.picture) : null };
    },
    print: (k) => k.c.passe.map((r) => r.op.id).join(" "),
    tell: (k) => dis(k, { type: "trial", seq: k.seq }),
    title: (k) => k.c.campagne?.name || titreDe(k),
    show: (p) => {
      if (process.platform === "win32") spawn("explorer.exe", [p], { detached: true, stdio: "ignore" }).unref();
    },
    M: DOUBLE?.machine,
  },
  DOUBLE?.M,
);
JEU.reveil().then((l) => l && console.log("A trip was cut short: the folder of the game is clean again."));
async function exporte(k, stop) {
  await ecris(k);
  const d = join(CARTES, k.nom, "export");
  await verse(k, join(d, "raw"));
  const s = await lance("python", ["-u", join(ENGINE, "export.py"), k.nom], ICI, 6000, stop),
    lum = fichierJeu(k.c, k.nom),
    fl = join(d, "output", "light.json");
  if (lum) await writeFile(fl, JSON.stringify(lum, null, 1));
  else await rm(fl, { force: true });
  return { folder: join(d, "output"), log: s.trim() };
}
/** the grounds, trees, mountains and houses of the game itself, for a map drawn from nothing : a small piece of the kingdom, cut out once and kept out of the list of maps. The richest place is taken, whatever the kingdom */
const LOOK = ".game-look",
  unRoyaume = async () => {
    for (const n of existsSync(CARTES) ? await readdir(CARTES) : [])
      if (n[0] !== ".")
        try {
          if (JSON.parse(await readFile(join(CARTES, n, "base", "scene.json"), "utf8")).royaume) return n;
        } catch {}
    return null;
  };
/** the game and its kit are both here : what is drawn can wear the pictures of the game */
const LOOKS = 1,
  jeuEntier = () => machine().game.state !== "missing" && !!jeuDuKit();
let look_ = null;
function allureDuJeu() {
  return (look_ ||= (async () => {
    const D = join(CARTES, LOOK),
      sc = join(D, "base", "scene.json"),
      vu = existsSync(sc)
        ? await readFile(sc, "utf8").then(
            (q) => JSON.parse(q).look ?? 0,
            () => -1,
          )
        : -1,
      n = await unRoyaume();
    if (vu === 0 || vu === LOOKS) return LOOK;
    if (!n) {
      if (!jeuEntier())
        throw erreur("The grounds of the game come from the game and its Assembly Kit: they were not found here");
      const neuf = LOOK + "-new";
      await rm(join(CARTES, neuf), { recursive: true, force: true });
      try {
        await lance(
          "python",
          [join(ENGINE, "library.py"), "look", neuf, join(await dessine(CARTES), "scene.json")],
          ICI,
          TOUT,
        );
        await rm(D, { recursive: true, force: true });
        await rename(join(CARTES, neuf), D);
      } finally {
        await rm(join(CARTES, neuf), { recursive: true, force: true });
      }
      return LOOK;
    }
    const g = await ouvre(n),
      c = g.c,
      w = Math.min(70, c.W),
      h = Math.min(70, c.H),
      O = [...c.inst.values()];
    let m = null;
    for (const v of c.villes) {
      const x = Math.max(0, Math.min(c.W - w, Math.round(v.x / c.UX - w / 2))) & ~1,
        l = Math.max(0, Math.min(c.H - h, Math.round(c.H - v.z / c.UZ - h / 2))),
        q = new Set(
          O.filter(
            (i) =>
              i.p[0] > x * c.UX && i.p[0] < (x + w) * c.UX && c.H - i.p[2] / c.UZ > l && c.H - i.p[2] / c.UZ < l + h,
          ).map((i) => i.m),
        ).size;
      if (!m || q > m.q) m = { q, f: [x, l, w, h] };
    }
    if (!m) throw erreur("This kingdom has no town yet: choose another look");
    await mkdir(D, { recursive: true });
    try {
      await verse(g, join(D, "brut"));
      await lance("python", ["-u", join(ICI, "extraire.py"), LOOK, "morceau", n, ...m.f.map(String)], ICI);
    } finally {
      await rm(join(D, "brut"), { recursive: true, force: true });
      if (!existsSync(join(D, "base", "scene.json"))) await rm(D, { recursive: true, force: true });
    }
    return LOOK;
  })().finally(() => {
    look_ = null;
  }));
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
    B = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength),
    seul =
      !c.regions.length && !/^neuf:/.test(k.sc.source || "") && c.villes.some((v) => !v.sans) ? partageSeul(c) : null;
  const regle = images(c),
    bat = terrainsDeBataille(c);
  await Promise.all(
    [
      ["snow", regle.snow],
      ["corruption", regle.corruption],
      ["climate", finale(c, "climate")],
      ["losses", finale(c, "losses")],
      ["battles", bat.champ],
      ["sieges", bat.siege],
    ].map(([n, a]) => writeFile(join(t, n + ".bin"), a)),
  );
  await writeFile(join(t, "rules.json"), JSON.stringify(legendes(c)));
  await writeFile(join(t, "painted.json"), JSON.stringify(peinture(c, (b) => deflateSync(b).toString("base64"))));
  await Promise.all([
    ...Object.entries(c.C).map(([n, q]) =>
      writeFile(join(t, n + ".bin"), B(n === "S" ? solDuJeu(c) : n === "P" && seul ? seul.a : q.a)),
    ),
    writeFile(
      join(t, "state.json"),
      JSON.stringify({
        objects: [...c.inst.values()].map((i) => ({
          ...i,
          M: c.mDe(i),
          y: c.yDe(i),
          ...(i.t?.fire ? { feux: feuxDe(i.m, c.mDe(i), i.p[0], c.yDe(i), i.p[2]) } : {}),
        })),
        trees: c.arb.filter((a) => !a.mort).map((a) => [a.x, a.z, c.essences[a.e], a.l, a.t]),
        towns: c.villes,
        landmarks: c.lieux,
        armies: c.armees,
        regions: c.regions,
        rivers: c.eau,
        roads: c.chemins.map((r) => ({ nom: r.nom, P: r.P })),
        lakes: c.lacs.map((l) => ({ nom: l.nom, y: l.y, bandes: bandes(c, l), nappe: nappe(c, l) })),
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
const VERSIONS = versions();
const BIB = join(CARTES, ".library"),
  nomVue = (m) => join(BIB, createHash("sha1").update(m).digest("hex").slice(0, 20) + ".jpg");
let catalogue_ = null,
  vues = Promise.resolve(),
  aVoir = new Set();
const catalogue = async () =>
  machine().game.state === "missing"
    ? Promise.reject(
        erreur("Total War: WARHAMMER III was not found on this computer. The game's own objects need it.", 503),
      )
    : (catalogue_ ||= lance("python", [join(ENGINE, "library.py"), "list", BIB], ICI)
        .then(async () => JSON.parse(await readFile(join(BIB, "objects.json"), "utf8")))
        .catch((e) => {
          catalogue_ = null;
          throw e;
        }));
const duJeu = async (m) =>
  m.startsWith("ville:") && estPort(m)
    ? !!jeuDuKit() && VILLES_DU_JEU.some((v) => "ville:" + modeleDePort(v) === m)
    : m.startsWith("bois:")
      ? Object.hasOwn(BOIS, m.slice(5)) && !!jeuDuKit()
      : m.startsWith("ville:")
        ? VILLES_DU_JEU.includes(m.slice(6)) && !!jeuDuKit()
        : (await catalogue()).some((q) => q[0] === m);
/** the picture of a scene is made of its pieces : its name bears the mark of what it holds, so that a scene that changes is drawn again */
/** the scenes a person composed : one file beside the maps */
const MIENNES = join(CARTES, ".my-scenes.json"),
  tiroir = async () => {
    try {
      const q = JSON.parse(await readFile(MIENNES, "utf8"));
      return { scenes: q.scenes || {}, removed: q.removed || {} };
    } catch {
      return { scenes: {}, removed: {} };
    }
  },
  mesScenes = async () => (await tiroir()).scenes;
let ecritS = Promise.resolve();
const changeScenes = (f) =>
  (ecritS = ecritS
    .catch(() => {})
    .then(async () => {
      const { scenes: L, removed } = await tiroir(),
        r = f(L, removed),
        t = MIENNES + ".new";
      await writeFile(t, JSON.stringify({ cartographer: "scenes", scenes: L, removed }, null, 1));
      await rename(t, MIENNES);
      return r;
    }));
async function vueObjet(m) {
  if (m.startsWith("scene:")) {
    const s = m.slice(6),
      S = { ...SCENES, ...(await mesScenes()) },
      nomS = (k) =>
        "scene:" + k + ":" + createHash("sha1").update(JSON.stringify(S[k].parts)).digest("hex").slice(0, 8);
    if (!Object.hasOwn(S, s) || !jeuDuKit()) throw erreur("There is no such scene", 404);
    m = nomS(s);
    await mkdir(BIB, { recursive: true });
    await writeFile(
      join(BIB, "scenes.json"),
      JSON.stringify(
        Object.fromEntries(
          Object.keys(S).map((k) => [nomS(k), S[k].parts.map(([q, x, z, t, e, y = 0]) => [piece(q), x, z, t, e, y])]),
        ),
      ),
    );
  } else if (!(await duJeu(m))) throw erreur("The game has no such object", 404);
  const f = nomVue(m);
  if (!existsSync(f)) {
    await mkdir(BIB, { recursive: true });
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
const titreDe = (k) => k.sc.titre || k.nom[0].toUpperCase() + k.nom.slice(1).replaceAll("-", " ");
/** the campaign sheet as the game must receive it : what the author wrote, and the rest filled from the map */
/** the lands of Immortal Empires seen from afar, read in the kit of this computer. Nothing of the game is given with the tool : without the kit there is no outline */
let ombre = null;
const silhouette = () =>
  (ombre ||= (async () => {
    const K = jeuDuKit();
    if (!K) return {};
    const d = join(K, "raw_data/EmpireDesignData/campaign_maps"),
      n = (await readdir(d).catch(() => []))
        .filter((q) => /^wh3_main_combi_map_\d+$/.test(q))
        .sort()
        .at(-1);
    if (!n) return {};
    try {
      const { litHex } = await import("./projet.mjs"),
        m = litHex(await readFile(join(d, n, "map.hex"))),
        w = 360,
        h = Math.round((w * m.H) / m.W);
      let bits = "";
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++)
          bits +=
            m.genre[Math.floor(((h - 1 - j + 0.5) / h) * m.H) * m.W + Math.floor(((i + 0.5) / w) * m.W)] === 1 ? 0 : 1;
      return { w, h, bits };
    } catch {
      return {};
    }
  })());
const dateDe = (f) =>
  stat(f).then(
    (s) => s.mtimeMs,
    () => 0,
  );
const feuilleEntiere = (k) => {
    const c = k.c;
    return campagne({
      written: c.campagne,
      title: titreDe(k),
      land: paysage(c),
      stale: perimes(c),
      regions: c.regions,
      towns: c.villes,
      armies: c.armees,
      factions: factions() || [],
    });
  },
  feuilleDe = (k) => {
    const c = k.c,
      s = feuilleEntiere(k);
    return {
      name: s.name,
      text: s.text,
      short: s.victory.short,
      long: s.victory.long,
      hidden: c.campagne.hidden || [],
      picture: s.picture ? join(CARTES, k.nom, "images", s.picture) : null,
    };
  };
const leBois = async (k) => {
  const s = JSON.parse(await readFile(join(CARTES, k.nom, "base", "scene.json"), "utf8"));
  return { models: s.modeles, trees: s.arbres, woods: s.bois || [] };
}; // too long for the last line of a program
async function apporte(k, m) {
  const foret = m.startsWith("bois:") && m.slice(5);
  if (foret ? k.sc.bois?.includes(foret) : k.sc.modeles[m]) return { model: m, there: true };
  if (foret && k.sc.royaume) throw erreur("The woods of the other lands belong to a region: open one in detail first");
  if (!(await duJeu(m))) throw erreur("The game has no such object", 404);
  if (travaux.has(k.nom)) throw erreur("This map is already being prepared", 409);
  const t = lance("python", [join(ENGINE, "library.py"), "add", k.nom, m], ICI, TOUT);
  travaux.set(k.nom, t);
  let r;
  try {
    r = JSON.parse((await t).trim().split("\n").at(-1));
  } finally {
    travaux.delete(k.nom);
  }
  if (foret ? !(r = { ...r, ...(await leBois(k)) }).woods.includes(foret) : !r.models[m])
    throw erreur(
      (foret
        ? "These trees "
        : m.startsWith("ville:")
          ? `The town "${m.slice(6)}" of the game `
          : `The object "${m.split("/").at(-1)}" `) + (r.refused[0]?.[1] || "could not be brought"),
    );
  Object.assign(k.sc.modeles, r.models);
  await dessusMonts(k.sc, join(CARTES, k.nom, "base"), k.c.base.dessus);
  if (foret) {
    k.sc.bois = r.woods;
    for (const n in r.trees)
      if (!k.sc.arbres[n]) {
        k.sc.arbres[n] = r.trees[n];
        k.c.essences.push(n);
      }
  }
  dis(k, { type: "models", models: foret ? [m] : Object.keys(r.models) });
  return { model: m };
}

/** all that a land is made of, in one go : what the game does not have, or what cannot be read, is left out and the brush does without */
const paysVus = new WeakMap();
async function apporteScene(k, s, parts) {
  const mienne = parts || Object.hasOwn(SCENES, s) ? null : (await mesScenes())[s];
  parts ||= mienne?.parts;
  if (parts) s = "own:" + createHash("sha1").update(JSON.stringify(parts)).digest("hex").slice(0, 10);
  if (!parts && !Object.hasOwn(SCENES, s)) throw erreur("There is no such scene", 404);
  if (k.sc.royaume) throw erreur("Objects belong to a region: open one in detail first");
  const vus = paysVus.get(k) || paysVus.set(k, new Set()).get(k),
    P = piecesDe([parts ? { parts } : s]),
    sait = () => P.filter((m) => k.sc.modeles[m]),
    L = [];
  if (!vus.has("scene:" + s)) for (const m of P) if (!k.sc.modeles[m] && (await duJeu(m))) L.push(m);
  vus.add("scene:" + s);
  if (!L.length) return { model: "scene:" + s, models: sait(), there: true };
  if (travaux.has(k.nom)) throw erreur("This map is already being prepared", 409);
  const t = lance("python", [join(ENGINE, "library.py"), "add", k.nom, ...L], ICI, TOUT);
  travaux.set(k.nom, t);
  let r;
  try {
    r = JSON.parse((await t).trim().split("\n").at(-1));
  } finally {
    travaux.delete(k.nom);
  }
  Object.assign(k.sc.modeles, r.models);
  dis(k, { type: "models", models: Object.keys(r.models) });
  return { model: "scene:" + s, models: sait(), ...(r.refused?.length ? { without: r.refused } : {}) };
}
async function apportePays(k, land) {
  const vus = paysVus.get(k) || paysVus.set(k, new Set()).get(k),
    sait = () => [
      ...boisDuBiome(land)
        .filter((q) => k.sc.bois?.includes(q))
        .map((q) => "bois:" + q),
      ...modelesDuBiome(land).filter((m) => k.sc.modeles[m]),
    ];
  if (!Object.hasOwn(BIOMES, land)) throw erreur("There is no such land", 404);
  if (k.sc.royaume) throw erreur("A land is painted on a region: open one in detail first");
  if (vus.has(land)) return { model: "pays:" + land, models: sait(), there: true };
  const L = [];
  for (const m of [
    ...boisDuBiome(land)
      .filter((q) => !k.sc.bois?.includes(q))
      .map((q) => "bois:" + q),
    ...modelesDuBiome(land).filter((m) => !k.sc.modeles[m]),
  ])
    if (await duJeu(m)) L.push(m);
  if (!L.length) {
    vus.add(land);
    return { model: "pays:" + land, models: sait(), there: true };
  }
  if (travaux.has(k.nom)) throw erreur("This map is already being prepared", 409);
  const t = lance("python", [join(ENGINE, "library.py"), "add", k.nom, ...L], ICI, TOUT);
  travaux.set(k.nom, t);
  let r;
  try {
    r = JSON.parse((await t).trim().split("\n").at(-1));
  } finally {
    travaux.delete(k.nom);
  }
  const f = await leBois(k);
  Object.assign(k.sc.modeles, f.models);
  await dessusMonts(k.sc, join(CARTES, k.nom, "base"), k.c.base.dessus);
  k.sc.bois = f.woods;
  for (const n in f.trees)
    if (!k.sc.arbres[n]) {
      k.sc.arbres[n] = f.trees[n];
      k.c.essences.push(n);
    }
  vus.add(land);
  const models = sait();
  dis(k, { type: "models", models: L.filter((m) => models.includes(m)) });
  return { model: "pays:" + land, models, ...(r.refused?.length ? { without: r.refused } : {}) };
}

/** the town of the game a gesture asks for, when this map has never had one */
const villeVoulue = async (k, op) => {
  let venu = false;
  if (op?.op === "scene" && (op.parts || Object.hasOwn(SCENES, String(op.scene))) && !k.sc.royaume) {
    const P = op.parts && sceneLue({ name: op.title, parts: op.parts }).parts;
    return machine().game.state !== "missing" && jeuDuKit() && !(await apporteScene(k, op.scene, P)).there;
  }
  if (op?.op === "biome" && op.mode !== "clear" && Object.hasOwn(BIOMES, String(op.land)) && !k.sc.royaume)
    return machine().game.state !== "missing" && jeuDuKit() && !(await apportePays(k, op.land)).there;
  if (op?.op === "dress" && op.mode === "marks")
    for (const m of SEMES)
      if (!k.sc.modeles[m] && (await duJeu(m).catch(() => false)))
        await apporte(k, m)
          .then(() => {
            venu = true;
          })
          .catch(() => {});
  if (op?.op === "dress" && (op.mode === "fields" || op.mode === "rocks"))
    for (const [m] of Object.values(CROQUIS))
      if (
        (op.mode === "rocks" ? /gen_rocks\// : /farm_/).test(m) &&
        !k.sc.modeles[m] &&
        (await duJeu(m).catch(() => false))
      )
        await apporte(k, m)
          .then(() => {
            venu = true;
          })
          .catch(() => {});
  if (venu) return true;
  if (
    op?.op === "forest" &&
    op.mode !== "clear" &&
    Object.hasOwn(BOIS, String(op.species)) &&
    !k.sc.bois?.includes(op.species)
  )
    return void (await apporte(k, "bois:" + op.species));
  const m = op?.op === "town" && !op.unique && op.prefab ? "ville:" + op.prefab : op?.op === "model" ? op.model : null;
  if ((op?.op === "harbour" && op.on !== false) || (op?.op === "town" && op.harbour)) {
    const v = op.op === "town" ? op.prefab : k.c.villes.find((v) => v.nom === op.town || v.en === op.town)?.prefab,
      p = v && !op.unique && modeleDePort(v);
    if (p && !k.sc.modeles["ville:" + p] && (await duJeu("ville:" + p))) await apporte(k, "ville:" + p).catch(() => {});
  }
  if (m && String(m).startsWith("ville:") && !k.sc.modeles[m] && (await duJeu(m))) await apporte(k, m);
  else if (op?.op === "swap" && typeof op.model === "string" && !k.sc.modeles[op.model] && (await duJeu(op.model)))
    await apporte(k, op.model);
};
/** the towns made by hand, in the folder of the towns, and one of them brought to a map */
const villesANous = async () => [];
async function apporteVille(k, cle) {
  const f = (await villesANous()).find((q) => q.key === cle);
  if (!f) throw erreur("There is no such town", 404);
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
  const de = +/^bytes=(\d+)-$/.exec(q.headers.range || "")?.[1];
  if (de >= s.size) {
    r.writeHead(416, { "content-range": `bytes */${s.size}` });
    return r.end();
  }
  if (de >= 0) {
    r.writeHead(206, {
      "content-type": "application/octet-stream",
      "content-length": s.size - de,
      "content-range": `bytes ${de}-${s.size - 1}/${s.size}`,
      "cache-control": "no-store",
    });
    return createReadStream(f, { start: de }).pipe(r);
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
  if (p[1] === "arret" && q.method === "POST") return json(r, await arret());
  if (p[1] === "version") {
    if (q.method !== "POST") return json(r, { ...VERSIONS.etat(), trouble: dernierEnnui() });
    const b = JSON.parse(await corps(q));
    if (b.look) return json(r, await VERSIONS.regarde());
    if (b.restart) {
      for (const l of ouvertes.values()) {
        const k = await l;
        if (k.voyage?.running || k.partie?.running)
          throw erreur("A map is on its way to the game: wait for its end", 409);
      }
      partir = Date.now() + 9e4;
      return json(r, VERSIONS.repart());
    }
    if (typeof b.automatic === "boolean") return json(r, VERSIONS.auto(b.automatic));
    throw erreur("look, automatic or restart");
  }
  if (p[1] === "browse" && q.method === "POST") {
    const { title, kind } = JSON.parse(await corps(q));
    return json(r, {
      path: await montreDossiers(
        String(title || "")
          .replace(/[\r\n]/g, " ")
          .slice(0, 80),
        kind === "picture" ? "picture" : "folder",
      ).catch((e) => {
        throw erreur(e.message);
      }),
    });
  }
  if (p[1] === "map" && q.method === "POST") {
    // what one does with a map from outside it. Nothing here erases one
    const b = JSON.parse(await corps(q)),
      n = String(b.name || "");
    if (!nomBon(n) || !existsSync(join(CARTES, n, "base", "scene.json"))) throw erreur("There is no such map", 404);
    const k = ouvertes.has(n) ? await ouvertes.get(n) : null,
      pris = k && [...k.clients.keys()].some((c) => !c.startsWith("oeil")),
      chez = () => maison(CARTES, n) || join(CARTES, n);
    if (b.do === "show") {
      if (process.platform === "win32") spawn("explorer.exe", [chez()], { detached: true, stdio: "ignore" }).unref();
      return json(r, { ok: true, folder: chez() });
    }
    if (n === "example" && b.do !== "copy") throw erreur("The example stays as it is");
    if (k?.voyage?.running) throw erreur("This map is on its way to the game: wait for its end", 409);
    if (b.do === "rename") {
      const t = String(b.title || "")
        .replace(/[\r\n\t"]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 60);
      if (!t) throw erreur("Give it a name");
      if (k) k.sc.titre = t;
      await renomme(CARTES, n, t);
      return json(r, { ok: true, title: t });
    }
    if (b.do === "copy") {
      if (k) await ecris(k);
      return json(r, {
        ok: true,
        ...(await copie(CARTES, n, RACINE).catch((e) => {
          throw erreur(/ENOSPC/.test(e.code) ? "The disk is full: nothing was copied." : e.message);
        })),
      });
    }
    if (b.do === "off") {
      if (pris) throw erreur("This map is open in a window: close it first", 409);
      if (k) {
        await ecris(k);
        k.clos = true;
        ouvertes.delete(n);
      }
      return json(r, { ok: true, folder: await retire(CARTES, n) });
    }
    throw erreur("show, rename, copy or off");
  }
  if (p[1] === "ping") return json(r, { ok: true, app: "cartographe", pid: process.pid, maps: marqueDe(CARTES) });
  if (p[1] === "cartes") {
    const o = [],
      mal = [];
    if (!u.searchParams.has("lost")) await dessin?.catch(() => {});
    for (const n of existsSync(CARTES) ? await readdir(CARTES) : []) {
      const f = join(CARTES, n, "base", "scene.json");
      if (n[0] === "." || !existsSync(f)) continue;
      try {
        const k = ouvertes.has(n) ? await ouvertes.get(n) : null;
        let g = k ? k.c.passe.length : 0,
          vl = null;
        if (!k && existsSync(join(CARTES, n, "journal.json")))
          try {
            const j = JSON.parse(await readFile(join(CARTES, n, "journal.json"), "utf8"));
            g = j.ops.length;
            vl = j.towns;
          } catch {
            /* opening it says what happened, and takes its copy back */
          }
        const s = k?.sc || JSON.parse(await readFile(f, "utf8"));
        o.push({
          name: n,
          ...(n === "example" ? { sample: true } : {}),
          ...(s.titre ? { title: s.titre } : {}),
          hexes: s.hex,
          source: s.source,
          made: s.cree,
          gestures: g,
          towns: k ? k.c.villes.map((v) => v.en) : Array.isArray(vl) ? vl : s.villes.map((v) => v.en),
          changed: Math.max(await dateDe(f), await dateDe(join(CARTES, n, "journal.json"))),
          picture: Math.round(await dateDe(join(CARTES, n, "images", "card.jpg"))),
          ...((h) => (h ? { folder: h } : {}))(maison(CARTES, n)),
        });
      } catch (e) {
        console.error(n, ": this map cannot be read,", e.message);
        mal.push(n);
      }
    }
    if (u.searchParams.has("lost"))
      return json(r, {
        maps: o,
        lost: perdues(CARTES),
        ...(mal.length ? { broken: mal } : {}),
        ...(dessin ? { drawing: true } : {}),
        ...(dessinRate ? { failed: dessinRate } : {}),
      });
    return json(
      r,
      o.sort((a, b) => (b.name === PREMIERE) - (a.name === PREMIERE)),
    );
  }
  if (p[1] === "dossier") {
    const t = u.searchParams.get("title"),
      c = u.searchParams.get("path");
    if (c != null) return json(r, jugeIci(c));
    const v = jugeIci(propose(t || "My map", RACINE));
    return json(r, v);
  }
  if (p[1] === "adopte" && q.method === "POST") {
    const { path } = JSON.parse(await corps(q));
    if (typeof path !== "string" || !path.trim()) throw erreur("Which folder?");
    return json(
      r,
      await adopte(CARTES, path).catch((e) => {
        throw erreur(e.message);
      }),
    );
  }
  if (p[1] === "lights") {
    const f = join(CARTES, ".my-lights.json"),
      lit = async () => {
        try {
          return JSON.parse(await readFile(f, "utf8"))
            .map(lisCiel)
            .filter(Boolean);
        } catch {
          return [];
        }
      };
    if (q.method !== "POST") return json(r, await lit());
    const { lights } = JSON.parse(await corps(q));
    if (!Array.isArray(lights) || lights.length > 60)
      throw erreur("A person keeps 60 lights at most: take one away first");
    const L = lights.map(lisCiel);
    if (L.some((l) => !l?.name)) throw erreur("Each light that is kept has a name");
    const t = f + "." + randomBytes(4).toString("hex");
    await writeFile(t, JSON.stringify(L, null, 1));
    await rename(t, f);
    return json(r, L);
  }
  if (p[1] === "towns") return json(r, await villesANous());
  if (p[1] === "factions") return json(r, factions() || []);
  if (p[1] === "machine") {
    if (q.method !== "POST") return json(r, machine());
    const { game } = JSON.parse(await corps(q));
    if (typeof game !== "string") throw erreur("Which folder?");
    const m = choisitJeu(game);
    if (m.why) throw erreur(m.why);
    return json(r, m);
  }
  if (p[1] === "silhouette") return json(r, await silhouette());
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
        await lance(
          "node",
          [join(ICI, "server/ouvrir.mjs"), "--see", b.path.trim().replace(/^"|"$/g, "")],
          ICI,
          4e5,
        ).catch((e) => {
          throw erreur(e.message.trim(), 400);
        }),
      ),
    );
  }
  if (p[1] === "nouvelle" && q.method === "POST") {
    const b = JSON.parse(await corps(q));
    await dessin?.catch(() => {});
    /* a new map takes its grounds from the example */ if (!nomBon(b.name || ""))
      throw erreur("A map name uses letters, digits and dashes");
    if ((existsSync(join(CARTES, b.name)) || perdues(CARTES).includes(b.name)) && !b.refresh)
      throw erreur("A map with this name already exists", 409);
    let chez = null;
    if (b.source === "project") {
      if (b.refresh) throw erreur("This map is a copy: open the project again, under another name, to read it anew");
      if (typeof b.path !== "string" || !b.path.trim()) throw erreur("Which folder?");
      if (b.frame && !(Array.isArray(b.frame) && b.frame.length === 4 && b.frame.every(Number.isInteger)))
        throw erreur("A frame is column, row, width, height, in whole hexes");
      const l = b.look === "game" || (!b.look && (await unRoyaume())) ? await allureDuJeu() : b.look || "example";
      if (l !== LOOK && !nomBon(l)) throw erreur("There is no map called " + l);
      if (travaux.has(b.name)) throw erreur("This map is already being prepared", 409);
      chez = await loge(b);
      const t = lance(
        "node",
        [
          join(ICI, "server/ouvrir.mjs"),
          b.name,
          l,
          b.frame ? b.frame.join() : "all",
          b.path.trim().replace(/^"|"$/g, ""),
        ],
        ICI,
        TOUT,
      ).catch((e) => {
        throw erreur(e.message.trim(), 400);
      });
      travaux.set(b.name, t);
      try {
        return json(r, {
          ok: true,
          ...JSON.parse((await t).trim().split("\n").at(-1)),
          ...(chez ? { folder: chez.path } : {}),
        });
      } finally {
        travaux.delete(b.name);
        if (!existsSync(join(CARTES, b.name, "base", "scene.json")))
          await (chez ? chez.defait() : rm(join(CARTES, b.name), { recursive: true, force: true }));
      }
    }
    if (b.source === "new") {
      if (b.refresh) throw erreur("A map drawn from nothing has no source to read again");
      {
        const m = refus(b.width, b.height);
        if (m) throw erreur(m);
      }
      if (!["land", "island", "sea", "heights"].includes(b.start || "land"))
        throw erreur("A new map starts as land, island or sea, or from a picture of heights");
      if (b.coast != null && !/^[nesw]{0,4}$/.test(b.coast))
        throw erreur('"coast" says on which sides of a land the sea lies: n, e, s, w, or several of them');
      const re =
        b.start === "heights"
          ? [typeof b.path === "string" ? b.path.trim().replace(/^"|"$/g, "") : "", b.summit ?? 6, b.sea ?? 0]
          : [];
      if (re.length) {
        if (!re[0]) throw erreur("Which picture of heights?");
        if (!(re[1] >= 1 && re[1] <= 14)) throw erreur("The highest summit is 1 to 14 units high");
        if (!(re[2] >= 0 && re[2] <= 90)) throw erreur("The sea takes 0 to 90 % of the heights");
      }
      const l =
        b.look === "game" || (!b.look && (await unRoyaume()))
          ? await allureDuJeu()
          : b.look ||
            (jeuEntier()
              ? await allureDuJeu().catch((e) => {
                  console.error("The grounds of the game could not be read:", e.message.trim().split("\n").pop());
                  return "example";
                })
              : "example");
      if ((l !== LOOK && !nomBon(l)) || (l !== "example" && !existsSync(join(CARTES, l, "base", "scene.json"))))
        throw erreur("There is no map called " + l + " to take the grounds and models from");
      if (travaux.has(b.name)) throw erreur("This map is already being prepared", 409);
      chez = await loge(b);
      const t = lance(
        "node",
        [
          join(ICI, "server/nouvelle.mjs"),
          b.name,
          b.width,
          b.height,
          (b.start || "land") + ((b.start || "land") === "land" && b.coast ? "-" + b.coast : ""),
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
        return json(r, { ok: true, log: await t, ...(chez ? { folder: chez.path } : {}) });
      } finally {
        travaux.delete(b.name);
        if (!existsSync(join(CARTES, b.name, "base", "scene.json")))
          await (chez ? chez.defait() : rm(join(CARTES, b.name), { recursive: true, force: true }));
      }
    }
    throw erreur("Unknown source");
  }
  if (p[1] === "scenes") {
    // those composed by hand : read, kept, put away. One put away stays in the file, under another list, until it is taken out by hand
    if (q.method === "GET") return json(r, await mesScenes());
    const b = JSON.parse(await corps(q));
    if (b.remove)
      return json(
        r,
        await changeScenes((L, R) => {
          if (!Object.hasOwn(L, b.remove)) throw erreur("There is no such scene", 404);
          R[b.remove] = L[b.remove];
          delete L[b.remove];
          return { ok: true };
        }),
      );
    let S;
    try {
      S = sceneLue(b);
    } catch (e) {
      throw erreur(e.message);
    }
    return json(
      r,
      await changeScenes((L) => {
        if (Object.keys(L).length >= 200) throw erreur("Two hundred scenes are kept at most");
        const meme = Object.keys(L).find((k) => JSON.stringify(L[k].parts) === JSON.stringify(S.parts)),
          racine =
            "my-" +
            (S.name
              .toLowerCase()
              .normalize("NFD")
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-|-$/g, "")
              .slice(0, 30) || "scene");
        let cle = meme || racine;
        for (let n = 2; !meme && Object.hasOwn(L, cle); n++) cle = racine + "-" + n;
        L[cle] = S;
        return { key: cle, ...S };
      }),
    );
  }
  /* a long journal is played again by the window and by the server at the same time, not one after the other : this is what the file says, before anyone has checked it */
  if (p[1] === "carte" && p[3] === "early" && q.method === "GET") {
    const f = join(CARTES, p[2] || "", "journal.json");
    let j = null;
    if (nomBon(p[2] || "") && !ouvertes.has(p[2]) && !travaux.has(p[2]) && existsSync(f)) {
      try {
        j = JSON.parse(await readFile(f, "utf8"));
      } catch {}
    }
    return json(r, { base: j?.base || null, ops: Array.isArray(j?.ops) ? j.ops : [] });
  }
  if (p[1] !== "carte") return json(r, { error: "Not found" }, 404);
  const k = await ouvre(p[2] || ""),
    c = k.c,
    a = p[3];
  if (a === "towns" && q.method === "POST") {
    const { key } = JSON.parse(await corps(q));
    if (typeof key !== "string") throw erreur("Which town?");
    return json(r, await apporteVille(k, key));
  }
  if (a === "objets" && q.method === "POST") {
    const { model } = JSON.parse(await corps(q));
    if (typeof model !== "string") throw erreur("Which object?");
    return json(
      r,
      model.startsWith("pays:")
        ? await apportePays(k, model.slice(5))
        : model.startsWith("scene:")
          ? await apporteScene(k, model.slice(6))
          : await apporte(k, model),
    );
  }
  if (q.method === "GET") {
    if (a === "points")
      return json(r, {
        points: await points(join(CARTES, k.nom)),
        gestures: k.c.passe.length,
        folder: maison(CARTES, k.nom),
      });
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
        game: true,
      });
    if (a === "regions")
      return json(
        r,
        [...mesureRegions(c).regions.values()]
          .map((g) => ({
            ...g.r,
            hexes: g.n,
            pieces: g.pieces.length,
            middle: g.n ? [g.x, g.z] : null,
            neighbours: [...g.voisins].sort((p, q) => q[1] - p[1]).map((q) => q[0]),
            ...(g.r.province && capitaleDe(c, g.r.province) === g.r ? { capital: 1 } : {}),
          }))
          .concat(
            [...mesureMers(c).mers.values()].map((g) => ({
              ...g.r,
              hexes: g.n,
              pieces: 1,
              middle: g.ici,
              neighbours: [...g.terres, ...g.mers],
            })),
          ),
      );
    if (a === "play") return json(r, JEU.page(k));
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
        campaign: c.campagne,
        stale: perimes(c),
        title: titreDe(k),
        land: paysage(c),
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
        ...(road
          ? {
              drawn:
                routeDessinee(
                  c,
                  ...road.P.reduce(
                    (m, p) => {
                      const d = Math.hypot(p[0] - u.searchParams.get("x"), p[1] - u.searchParams.get("z"));
                      return d < m[0] ? [d, p] : m;
                    },
                    [1e9, road.P[0]],
                  )[1],
                ) || "",
            }
          : {}),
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
    if (a === "objet") {
      const i = c.inst.get(u.searchParams.get("id"));
      if (!i || i.fixe) throw Error("No object under this name");
      const t = tenueDe(c, i);
      return json(r, {
        id: i.id,
        model: i.m,
        town: i.ville,
        x: i.p[0],
        z: i.p[2],
        rot: t.rot,
        size: t.size,
        lift: t.lift,
        hold: t.hold,
        ...(t.on ? { on: t.on } : {}),
        lean: t.lean || 0,
        group: t.group,
        lock: !!t.lock,
        lit: !!t.fire,
      });
    }
    if (a === "rampart") {
      const d = join(CARTES, k.nom, "base"),
        lit = async (f, T) => {
          const q = await readFile(join(d, f));
          return new T(q.buffer.slice(q.byteOffset, q.byteOffset + q.byteLength));
        },
        g = u.searchParams,
        G = { sommets: await lit("sommets.bin", Uint8Array), indices: await lit("indices.bin", Uint32Array) },
        wall = g.get("wall");
      if (!c.sc.modeles[wall]) throw Error("Unknown model: " + wall);
      if (!faitMur(c, G, wall))
        throw Error(
          "This piece cannot make a wall: take one that is longer than it is wide and whose two ends meet (list_library, group wall)",
        );
      const mur = rempart(c, G, {
        wall,
        tower: g.get("tower") === "no" ? null : g.get("tower") || tourDe(c, G, wall),
        size: +(g.get("scale") || 1),
        points: JSON.parse(g.get("points")),
        ...(g.get("closed") ? { closed: g.get("closed") === "1" } : {}),
      });
      if (mur.why) throw Error(mur.why);
      return json(r, mur);
    }
    if (a === "joint") {
      const d = join(CARTES, k.nom, "base"),
        lit = async (f, T) => {
          const q = await readFile(join(d, f));
          return new T(q.buffer.slice(q.byteOffset, q.byteOffset + q.byteLength));
        },
        g = u.searchParams,
        id = g.get("id"),
        i = id && c.inst.get(id),
        t = i && tenueDe(c, i),
        m = i ? i.m : g.get("model"),
        size = i ? t.size : JSON.parse(g.get("size") || "[1,1,1]");
      if (id && !i) throw Error("No object under this name");
      const q = accroche(
        c,
        { sommets: await lit("sommets.bin", Uint8Array), indices: await lit("indices.bin", Uint32Array) },
        { m, x: +g.get("x"), z: +g.get("z"), yaw: i ? t.rot[1] : +(g.get("yaw") || 0), size },
        { portee: 1.5, vise: true, sauf: i ? new Set([id]) : null },
      );
      if (!q)
        throw Error(
          "Nothing near this place that this piece can join: walls, towers, fences and bridges join each other, within about one length. Put it closer to the end of one",
        );
      return json(r, q);
    }
    if (a === "murs") {
      const d = join(CARTES, k.nom, "base"),
        lit = async (f, T) => {
          const q = await readFile(join(d, f));
          return new T(q.buffer, q.byteOffset, q.byteLength / T.BYTES_PER_ELEMENT);
        };
      return json(
        r,
        mesureMurs(
          c,
          { sommets: await lit("sommets.bin", Uint8Array), indices: await lit("indices.bin", Uint32Array) },
          u.searchParams.get("town"),
        ),
      );
    }
    if (a === "cases" || a === "places") {
      const F = (u.searchParams.get("frame") || "").split(",").map(Number),
        n = (q) => (u.searchParams.has(q) ? Number(u.searchParams.get(q)) : undefined);
      if (F.length !== 4 || !F.every(Number.isFinite)) throw erreur("A frame is column, row, width, height, in hexes");
      try {
        return json(
          r,
          a === "cases"
            ? cases(c, F, u.searchParams.get("layer") || "terrain", n("every"))
            : places(c, F, { apart: n("apart"), limit: n("limit") }),
        );
      } catch (e) {
        throw e.constructor === Error ? erreur(e.message) : e;
      }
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
            held: i.t
              ? [
                  i.t.hold === "fixed"
                    ? "hung at " + i.t.lift
                    : i.t.hold === "on"
                      ? "on " + i.t.on
                      : i.t.lift
                        ? "raised " + i.t.lift
                        : "",
                  i.t.group ? "group " + i.t.group : "",
                  i.t.set
                    ? ((l) => `linked set ${l.set}, ${l.copies} ${l.copies > 1 ? "copies" : "copy"}`)(lienDe(c, i))
                    : "",
                  i.t.lock ? "locked" : "",
                  i.t.fire ? "lit" : "",
                ]
                  .filter(Boolean)
                  .join(", ") || undefined
              : undefined,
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
    if (a === "return") {
      const { id } = JSON.parse(await corps(q));
      if (k.clos) throw erreur("This map is being prepared again: wait a moment", 409);
      k.clos = true;
      try {
        await ecris(k);
        await k.repereEn;
        const n = await reviens(join(CARTES, k.nom), String(id), k.sc.cree, journalDe(k)).catch((e) => {
          throw erreur(e.message, 409);
        });
        clearTimeout(k.reprise);
        ouvertes.delete(k.nom);
        dis(k, { type: "reload" });
        return json(r, { ok: true, gestures: n.gestures });
      } catch (e) {
        k.clos = false;
        throw e;
      }
    }
    if (a === "card") {
      const b = await corps(q, 2e6),
        d = join(CARTES, k.nom, "images");
      if (b.subarray(0, 3).toString("hex") !== "ffd8ff") throw erreur("The picture of a map is a JPEG");
      await mkdir(d, { recursive: true });
      await writeFile(join(d, "card.jpg"), b);
      return json(r, { ok: true });
    }
    if (a === "art") {
      // a picture for the game, brought by its author : raw from the window, by its path from an AI
      let use = u.searchParams.get("use"),
        how = u.searchParams.get("how"),
        b = await corps(q, 1e8);
      if (/json/.test(q.headers["content-type"] || "")) {
        const d = JSON.parse(b.toString() || "{}");
        use = d.use;
        how = d.how;
        if (typeof d.path !== "string" || !d.path.trim()) throw erreur("Which picture? Give its path");
        b = await readFile(d.path.trim().replace(/^"|"$/g, "")).catch(() => {
          throw erreur("This picture was not found");
        });
      }
      if (!Object.hasOwn(IMAGES_DU_JEU, use || "")) throw erreur('"use" is minimap or zoomed');
      if (!["over", "whole"].includes(how))
        throw erreur('"how" is over, your strokes on the drawing, or whole, your picture in its place');
      const d = join(CARTES, k.nom, "images");
      let p;
      try {
        p = await rapporte(c, use, b, how, join(CARTES, k.nom, "export", "minimap", use + "-layers"), d);
      } catch (e) {
        throw e.code === 400 ? erreur(e.message) : e;
      }
      const n = createHash("sha256").update(p.picture).digest("hex").slice(0, 16) + ".png";
      await mkdir(d, { recursive: true });
      if (!existsSync(join(d, n))) await writeFile(join(d, n), p.picture);
      return json(r, { ok: true, image: n, how: p.how, notes: p.notes, ...(p.changed ? { changed: p.changed } : {}) });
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
    if (a === "layers") {
      if (!Object.hasOwn(IMAGES_DU_JEU, b.use || "")) throw erreur('"use" is minimap or zoomed');
      await ecris(k);
      return json(r, {
        ok: true,
        ...JSON.parse(
          (await lance("node", [join(ICI, "server/minicarte.mjs"), k.nom, "", CARTES, "--layers", b.use], ICI))
            .trim()
            .split("\n")
            .at(-1),
        ),
      });
    }
    if (a === "voit") {
      const w = k.clients.get(b.client);
      if (w) w.voit = true;
      return json(r, { ok: !!w });
    }
    if (a === "op") {
      k.zones = await zones(k.sc, join(CARTES, k.nom));
      if (b.op?.note != null) b.op.note = note(b.op.note);
      const encore = (await villeVoulue(k, b.op)) === true,
        sol =
          b.op?.op === "town" && !encore && Number.isFinite(b.op.x) && Number.isFinite(b.op.z)
            ? place(k.c, b.op.x, b.op.z, true)
            : null,
        op = fais(k, b.op, b.by, b.client, encore);
      await k.ecriture.catch(() => {});
      const v =
        ["river", "bend", "current"].includes(op.op) &&
        k.c.eau.find((q) => q.id === (op.op === "river" ? op.id : op.target));
      const rase =
        op.op === "bulldoze" &&
        bilanRase(
          k.c,
          k.c.passe.find((r) => r.op.id === op.id),
        );
      return json(r, {
        ok: true,
        seq: k.seq,
        id: op.id,
        ...(k.c.passe.at(-1)?.op.id === op.id && k.c.passe.at(-1).suivi
          ? { followed: k.c.passe.at(-1).suivi.join(". ") }
          : {}),
        ...(sol && sol.ok < 1 ? { place: sol.why } : {}),
        ...(rase
          ? {
              gone: rase.gone,
              ...(rase.towns.length ? { towns_left: rase.towns } : {}),
              ...(rase.armies.length ? { armies_left: rase.armies } : {}),
            }
          : {}),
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
    if (a === "repete") return json(r, await repete(k, b.ops, b.by));
    if (a === "ligne") {
      if (
        !Array.isArray(b.points) ||
        !b.points.length ||
        b.points.length > 400 ||
        !b.points.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))
      )
        throw erreur("points must be a list of positions");
      try {
        return json(r, ligne(c, b.points));
      } catch (e) {
        throw e.constructor === Error ? erreur(e.message) : e;
      }
    }
    if (a === "play")
      return json(
        r,
        await JEU.act(k, b).catch((e) => {
          throw erreur(e.message, e.code === 409 ? 409 : 400);
        }),
      );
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
const fil = (d) =>
  new Promise((bon, non) => {
    const w = new Worker(new URL("./controleur.mjs", import.meta.url), { workerData: d });
    w.once("message", bon);
    w.once("error", non);
  });
/** the checks of a region as it stands at this instant : at once when it is small, else on a copy, in a worker */
const verdict = (c) => {
  if (c.W * c.H < 12000) return controles(c);
  const { passe, futur, rec, sale, marchable, ...tout } = c;
  return fil({ carte: tout });
};
/** a large map takes seconds : another thread works it out, once per state, while the map keeps answering */
function controle(k) {
  const n = k.seq,
    c = k.c;
  if (c.W * c.H < 12000) return controles(c);
  if (k.vu?.seq === n) return k.vu.p; // a small map is checked at once ; a large one beside, so that its gestures never wait
  const p = verdict(c);
  p.catch(() => {
    if (k.vu?.p === p) k.vu = null;
  });
  k.vu = { seq: n, p };
  return p;
}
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
S.keepAliveTimeout = 75000; // longer than any browser keeps a quiet line, so that a gesture never leaves on one that is being closed
S.on("error", (e) => {
  if (e.code !== "EADDRINUSE") throw e;
  fetch(`http://127.0.0.1:${PORT}/api/ping`, { signal: AbortSignal.timeout(2500) })
    .then((r) => r.json())
    .catch(() => ({}))
    .then((r) => {
      if (r.maps !== marqueDe(CARTES) && essaisPort++ < 40) {
        PORT++;
        return ecoute();
      } // the place is taken by other maps, or by another program : the next one
      console.log(`Already running on http://127.0.0.1:${PORT}`);
      arg("--ouvrir") && fenetre();
      setTimeout(() => process.exit(0), 300);
    });
});
// its own profile, so that Windows gives this window the strong graphics card
const adresse = (port) =>
    `http://127.0.0.1:${port}/${arg("--map") ? "?map=" + encodeURIComponent(arg("--map")) : "home.html"}`,
  fenetre = (port = PORT) =>
    !EDGE
      ? (console.log(
          `Neither Microsoft Edge nor Google Chrome was found: The Cartographer opens in your own browser. Its address is ${adresse(port)}`,
        ),
        spawn("rundll32.exe", ["url.dll,FileProtocolHandler", adresse(port)], { detached: true, stdio: "ignore" })
          .on("error", () => {})
          .unref())
      : spawn(
          EDGE,
          [
            `--app=${adresse(port)}`,
            "--window-size=1680,1000",
            "--force_high_performance_gpu",
            "--no-first-run",
            "--no-default-browser-check",
            "--user-data-dir=" + join(tmpdir(), "cartographe-window"),
          ],
          { detached: true, stdio: "ignore" },
        ).unref();
if (!(
  existsSync(CARTES) &&
  (await readdir(CARTES)).some((n) => n[0] !== "." && existsSync(join(CARTES, n, "base", "scene.json")))
))
  dessin = dessine(CARTES)
    .catch((e) => {
      dessinRate = e.message;
      console.error(e.message);
    })
    .finally(() => {
      dessin = null;
    }); // beside the window, which opens at once
const CLE = join(CARTES, ".open.json"),
  autre = await tableOuverte(CARTES);
if (autre) {
  console.log(`These maps are already open: http://127.0.0.1:${autre.port}`);
  arg("--ouvrir") && fenetre(autre.port);
  await new Promise((r) => setTimeout(r, 300));
  process.exit(0);
}
const ENNUIS = join(CARTES, ".trouble.txt");
/** an error that nobody caught : it is written down, and the map table lives on. The page "Tell us" adds the last one to what it sends */
function ennui(e) {
  console.error("Unexpected:", e);
  try {
    writeFileSync(
      ENNUIS,
      `${new Date().toISOString()} ${String(e?.stack || e)
        .split("\n")
        .slice(0, 4)
        .map((l) => l.trim().replace(/\(?file:.*[\\/]/, "("))
        .join(" | ")
        .slice(0, 600)}\n`,
    );
  } catch {}
}
function dernierEnnui() {
  try {
    const t = readFileSync(ENNUIS, "utf8").trim();
    return Date.now() - Date.parse(t.slice(0, 24)) < 3 * 864e5 ? t : null;
  } catch {
    return null;
  }
}
const ecoute = () => S.listen(PORT, "127.0.0.1");
S.once("listening", () => {
  mkdirSync(CARTES, { recursive: true });
  writeFileSync(CLE, JSON.stringify({ port: PORT, pid: process.pid }));
  process.off("uncaughtException", panne);
  process.on("uncaughtException", (e) => ennui(e));
  setTimeout(balaie, 1500);
  VERSIONS.veille();
  if (!process.env.CARTOGRAPHE_WITHOUT_LOOK)
    setTimeout(() => {
      if (jeuEntier())
        allureDuJeu().catch((e) =>
          console.error("The grounds of the game could not be read:", e.message.trim().split("\n").pop()),
        );
    }, 6000); // made once, ahead of the first new map if (existsSync(join(ICI, "ecus.py"))) lance("python", [join(ICI, "ecus.py"), "--if-old"], ICI).catch(e => console.error("The banners were not refreshed:", e.message.trim().split("\n").pop()));      // the workshop's own table of banners : what it changed is copied at each start
  console.log(`The map table is ready: http://127.0.0.1:${PORT}`);
  arg("--ouvrir") && fenetre();
});
ecoute();
/** asked by whoever started it, from the command line. A person who has the window open keeps it */
let partir = 0;
const arret = async () => {
  const l = await Promise.all(ouvertes.values());
  if (Date.now() > partir && l.some((k) => [...k.clients.keys()].some((c) => !c.startsWith("oeil"))))
    throw erreur("The window is open on these maps: close it first. Nothing was stopped", 409);
  setTimeout(fin, 60);
  return { text: "The map server is stopped, with its hidden browser. Every map is saved." };
};
const fin = async () => {
  fermeOeil();
  for (const p of ouvertes.values()) {
    const k = await p;
    await k.ecriture?.catch(() => {});
  }
  process.exit(0);
};
for (const s of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) process.on(s, fin);
process.on("unhandledRejection", (e) => ennui(e));
process.on("exit", () => {
  fermeOeil();
  try {
    if (JSON.parse(readFileSync(CLE, "utf8")).pid === process.pid) unlinkSync(CLE);
  } catch {}
});
