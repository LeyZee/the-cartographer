// dossier-carte.mjs - every map has its own folder, wherever its author wants it :
//   The Iron Vale\   The Iron Vale.cartographer (what one opens) ; Map\ (the map and its return points) ; My files\ ; Mod\ (ready to publish)
// The table of the tool (cartes/) only holds a link to Map\ : every program goes on reading cartes/<name>. No absolute path is written in the folder : it moves and is shared whole.
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statfsSync, statSync } from "node:fs";
import {
  copyFile,
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  rmdir,
  stat,
  symlink,
  unlink,
  writeFile,
} from "node:fs/promises";
import { basename, dirname, extname, isAbsolute, join, normalize, parse, sep } from "node:path";
import { homedir, tmpdir } from "node:os";
const E = process.env,
  bas = (p) =>
    normalize(p)
      .replace(/[\\/]+$/, "")
      .toLowerCase(),
  dans = (p, d) => !!d && (bas(p) === bas(d) || bas(p).startsWith(bas(d) + sep)),
  NUAGE = (p) => /[\\/](OneDrive[^\\/]*|Dropbox|Google Drive|iCloudDrive)([\\/]|$)/i.exec(p)?.[1] || null;
/** a name that Windows takes for a folder */
export const nomDeDossier = (t) =>
  String(t || "")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/, "")
    .slice(0, 60)
    .replace(/^(con|prn|aux|nul|com\d|lpt\d)$/i, "$1 map") || "My map";
/** where the maps of this person go when nothing is said : Documents, unless a cloud keeps it */
export function racine(M = { documents: E.CARTOGRAPHE_DOCUMENTS || join(homedir(), "Documents"), maison: homedir() }) {
  let d = M.documents;
  try {
    d = realpathSync(d);
  } catch {}
  return join(NUAGE(d) || !existsSync(d) ? M.maison : d, "Cartographer Maps");
}
export const propose = (titre, r = racine()) => {
  const n = nomDeDossier(titre);
  for (let i = 1; ; i++) {
    const p = join(r, i === 1 ? n : `${n} ${i}`);
    if (!existsSync(p)) return p;
  }
};
/** is this a good place ? { why } stops, { careful } only says it. jeu : the folder of the game ; ici : that of this program */
export function juge(p, { jeu = null, ici = null, cartes = null } = {}) {
  p = String(p || "")
    .trim()
    .replace(/^"(.*)"$/, "$1");
  if (!p) return { why: "Say which folder." };
  if (/^[\\/]{2}/.test(p))
    return { why: "A folder on the network cannot hold a map: choose one on a disk of this computer." };
  if (!isAbsolute(p) || (process.platform === "win32" && !/^[a-z]:[\\/]/i.test(p)))
    return { why: "Write the whole path, from the letter of the disk." };
  p = normalize(p).replace(/[\\/]+$/, "");
  const disque = parse(p).root;
  if (p.length <= disque.length) return { why: "A disk is not a folder: add a name after it." };
  if (!existsSync(disque)) return { why: `There is no disk ${disque.slice(0, 2)}.` };
  if (/[<>"|?*]/.test(p.slice(2)) || p.slice(2).includes(":"))
    return { why: 'Windows refuses these signs in a folder: < > " | ? * :' };
  if (p.length > 150) return { why: "This path is too long for Windows: choose a shorter one." };
  if (dans(p, jeu)) return { why: "This is the folder of the game: Steam may empty it. Choose another place." };
  if ([E.ProgramFiles, E["ProgramFiles(x86)"], E.SystemRoot].some((d) => dans(p, d)))
    return { why: "Windows keeps this folder for programs. Choose another place, in Documents for instance." };
  if (!E.CARTOGRAPHE_TABLE_ESSAI && dans(p, tmpdir()))
    return { why: "Windows empties this folder by itself. Choose another place." };
  if (dans(p, ici))
    return { why: "This is the folder of The Cartographer: an update may replace it. Choose another place." };
  if (
    cartes &&
    normalize(dirname(p)).toLowerCase() ===
      normalize(cartes)
        .toLowerCase()
        .replace(/[\\/]+$/, "")
  )
    return {
      why: "The Cartographer keeps its own list of maps in this folder. Choose another place, in Documents for instance.",
    };
  if (existsSync(p)) {
    try {
      if (!statSync(p).isDirectory()) return { why: "This is a file, not a folder." };
      if (readdirSync(p).length)
        return { why: "This folder already holds something. Choose an empty one, or a new name." };
    } catch {
      return { why: "Windows does not let this folder be read. Choose another place." };
    }
  }
  let libre = null;
  try {
    const f = statfsSync(disque);
    libre = (f.bavail * f.bsize) / 1e9;
  } catch {}
  if (libre != null && libre < 0.3) return { why: `Only ${Math.round(libre * 1000)} MB are free on this disk.` };
  const c = NUAGE(p);
  return {
    path: p,
    ...(c
      ? { careful: `${c} copies this folder while you draw: it may slow the map down, or lock a file.` }
      : libre != null && libre < 3
        ? { careful: `Only ${libre.toFixed(1)} GB are free on this disk.` }
        : {}),
  };
}
const FICHE = ".cartographer",
  ecritFiche = (p, o) =>
    writeFile(
      join(p, nomDeDossier(o.title) + FICHE),
      JSON.stringify({ app: "The Cartographer", format: 1, ...o }, null, 2) + "\n",
    );
/** the folder of the author for a map of the table, or null when the map lives in the table itself */
export function maison(cartes, nom) {
  const l = join(cartes, nom);
  try {
    if (!lstatSync(l).isSymbolicLink()) return null;
  } catch {
    return null;
  }
  try {
    return dirname(realpathSync(l));
  } catch {
    return null;
  }
}
/** the links that lead nowhere any more : the folder was moved, or its disk is away */
export function perdues(cartes) {
  const o = [];
  for (const n of existsSync(cartes) ? readdirSync(cartes) : [])
    try {
      if (lstatSync(join(cartes, n)).isSymbolicLink() && !existsSync(join(cartes, n))) o.push(n);
    } catch {}
  return o;
}
/** make the folder, and put its link on the table. Gives back what undoes it, for a map that could not be made */
export async function installe(cartes, nom, p, titre) {
  const l = join(cartes, nom),
    neuf = !existsSync(p);
  if (existsSync(l) || perdues(cartes).includes(nom)) throw Error("A map with this name already exists");
  let lie = false;
  const defait = async () => {
    if (lie) await unlink(l).catch(() => {});
    await unlink(join(p, nomDeDossier(titre) + FICHE)).catch(() => {});
    for (const d of ["Map", "My files", "Mod"]) await rmdir(join(p, d)).catch(() => {});
    if (neuf) await rmdir(p).catch(() => {});
  }; // only what is empty goes : rmdir never takes a file with it
  try {
    for (const d of ["Map", "My files", "Mod"]) await mkdir(join(p, d), { recursive: true });
    await ecritFiche(p, { name: nom, title: titre });
    await symlink(join(p, "Map"), l, "junction");
    lie = true;
    return defait;
  } catch (e) {
    await defait();
    throw e;
  }
}
/** a folder of map shown by hand, copied from elsewhere or moved : { name, title }. libre(name) : a name nobody has on this table */
export async function adopte(cartes, chemin) {
  let p = String(chemin || "")
    .trim()
    .replace(/^"(.*)"$/, "$1");
  if (!p || !existsSync(p)) throw Error("There is nothing at this place.");
  if (extname(p) === FICHE) p = dirname(p);
  if (basename(p) === "Map" && !readdirSync(p).some((f) => extname(f) === FICHE)) p = dirname(p);
  const f = readdirSync(p).find((f) => extname(f) === FICHE);
  if (!f || !existsSync(join(p, "Map", "base", "scene.json")))
    throw Error(
      "This is not the folder of a map: it is the one that holds a .cartographer file and a folder named Map.",
    );
  let o;
  try {
    o = JSON.parse(readFileSync(join(p, f), "utf8"));
  } catch {
    throw Error(`${f} cannot be read.`);
  }
  if (o.format > 1)
    throw Error("This map was made with a newer version of The Cartographer. Update it, then open the map again.");
  const vrai = realpathSync(join(p, "Map")),
    mort = perdues(cartes);
  for (const n of readdirSync(cartes))
    if (!mort.includes(n) && existsSync(join(cartes, n)) && bas(realpathSync(join(cartes, n))) === bas(vrai))
      return { name: n, title: o.title };
  const b = /^[a-z0-9][a-z0-9-]{0,39}$/i.test(o.name || "") ? o.name : "map";
  let n = b;
  if (mort.includes(b)) await unlink(join(cartes, b));
  else for (let i = 2; existsSync(join(cartes, n)) || mort.includes(n); i++) n = `${b}-${i}`;
  await symlink(vrai, join(cartes, n), "junction");
  return { name: n, title: o.title };
}
/** the title of a map, in the map itself and on the paper that opens it. Its folder keeps its name : the person may have put it anywhere */
export async function renomme(cartes, nom, titre) {
  const f = join(cartes, nom, "base", "scene.json"),
    t = f + ".new",
    s = JSON.parse(await readFile(f, "utf8"));
  await writeFile(t, JSON.stringify({ ...s, titre }));
  await rename(t, f);
  const p = maison(cartes, nom);
  if (!p) return;
  const v = readdirSync(p).find((q) => extname(q) === FICHE);
  let o = { name: nom };
  if (v)
    try {
      o = JSON.parse(await readFile(join(p, v), "utf8"));
    } catch {}
  await ecritFiche(p, { ...o, title: titre });
  if (v && v.toLowerCase() !== (nomDeDossier(titre) + FICHE).toLowerCase()) await unlink(join(p, v)).catch(() => {});
}
/** another map, the same as this one : its land, its gestures and its campaign. What is made from it, the export and the pack, is made again when it is asked */
export async function copie(cartes, nom, r = racine()) {
  const s = JSON.parse(await readFile(join(cartes, nom, "base", "scene.json"), "utf8")),
    t0 = (s.titre || nom[0].toUpperCase() + nom.slice(1).replaceAll("-", " ")).replace(/, copy( \d+)?$/, ""),
    pris = new Set([...readdirSync(cartes)].map((n) => n.toLowerCase())),
    id = (t) =>
      t
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40)
        .replace(/-$/, "") || "map";
  let titre, n;
  for (let i = 1; ; i++) {
    titre = `${t0.slice(0, 48)}, copy${i > 1 ? " " + i : ""}`;
    n = id(titre);
    if (!pris.has(n)) break;
  }
  const p = propose(titre, r),
    defait = await installe(cartes, n, p, titre),
    de = join(cartes, nom),
    a = join(cartes, n),
    PAS = new Set(["export", "play", "rendus", "points"]),
    va = async (x, y, haut) => {
      await mkdir(y, { recursive: true });
      for (const e of await readdir(x, { withFileTypes: true })) {
        if (haut && (PAS.has(e.name) || /\.(bak|new|tmp|retour)$/.test(e.name))) continue;
        e.isDirectory()
          ? await va(join(x, e.name), join(y, e.name))
          : e.isFile() && (await copyFile(join(x, e.name), join(y, e.name)));
      }
    };
  try {
    await va(de, a, true);
    await renomme(cartes, n, titre);
    const im = join(a, "images", "card.jpg"),
      ex = join(join(import.meta.dirname, ".."), "app", "example-card.jpg");
    if (nom === "example" && !existsSync(im) && existsSync(ex)) {
      await mkdir(join(a, "images"), { recursive: true });
      await copyFile(ex, im);
    }
    return { name: n, title: titre };
  } catch (e) {
    await rm(a + sep, { recursive: true, force: true }).catch(() => {});
    await defait().catch(() => {});
    throw e;
  }
}
/** takes a map off the list. In a folder of its own, only its link goes. One that lives in the table itself is moved beside the others, whole : gives where it is */
export async function retire(cartes, nom, r = racine()) {
  const p = maison(cartes, nom),
    l = join(cartes, nom);
  if (p) {
    await unlink(l);
    return p;
  }
  const s = JSON.parse(await readFile(join(l, "base", "scene.json"), "utf8")),
    t = s.titre || nom[0].toUpperCase() + nom.slice(1).replaceAll("-", " "),
    q = propose(t, r);
  for (const d of ["My files", "Mod"]) await mkdir(join(q, d), { recursive: true });
  await ecritFiche(q, { name: nom, title: t });
  try {
    await rename(l, join(q, "Map"));
  } catch (e) {
    throw Error(
      e.code === "EXDEV"
        ? "This map is on another disk than your Documents: move its folder by hand."
        : "Windows holds a file of this map: close what uses it, then try again.",
    );
  }
  return q;
}
// ---- the return points : the list of the gestures, as it was. A map is its land and its gestures, so a point weighs a few kilobytes
//   2026-12-24 16h10m00, 111 gestures.json : the name says all that a list needs. "kept" at its end : it stood before a return, and is never thinned out
const POINTS = "points",
  deux = (v) => String(v).padStart(2, "0"),
  NOM = (d, n, garde) =>
    `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())} ${deux(d.getHours())}h${deux(d.getMinutes())}m${deux(d.getSeconds())}, ${n} gestures${garde ? ", kept" : ""}`,
  LU = /^(\d+)-(\d+)-(\d+) (\d+)h(\d+)m(\d+), (\d+) gestures(, kept)?\.json$/;
export async function points(d) {
  const D = join(d, POINTS);
  return (existsSync(D) ? await readdir(D) : [])
    .map((f) => [f, f.match(LU)])
    .filter((q) => q[1])
    .map(([f, m]) => ({
      id: f.slice(0, -5),
      at: new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime(),
      gestures: +m[7],
      ...(m[8] ? { kept: true } : {}),
      ...(existsSync(join(d, "images", "points", f.slice(0, -5) + ".jpg"))
        ? { picture: `/cartes/${encodeURIComponent(basename(d))}/images/points/${f.slice(0, -5)}.jpg` }
        : {}),
    }))
    .sort((a, b) => b.at - a.at);
}
// Windows may scan a file that was just written before it lets it be read again, for seconds : every reading here waits without stopping the program
const litPoint = async (d, id) => JSON.parse(await readFile(join(d, POINTS, id + ".json"), "utf8")),
  litJournal = async (d) => {
    const f = join(d, "journal.json");
    return existsSync(f) ? JSON.parse(await readFile(f, "utf8")) : null;
  };
/** keeps the gestures as they stand (journal : those in memory, so that the file is not read), unless the last point already says the same. Then thins the old ones : all of today, one a day for a month, one a month */
export async function pointDe(d, { garde = false, ici = new Date(), journal = null } = {}) {
  const j = journal || (await litJournal(d));
  if (!j?.ops?.length) return null;
  const L = await points(d),
    dit = JSON.stringify(j.ops);
  for (const p of L.filter((p, i) => p.gestures === j.ops.length && (!garde || !i || p.kept))) {
    const v = await litPoint(d, p.id).catch(() => null);
    if (v && v.base === j.base && JSON.stringify(v.ops) === dit) return p;
  } // any point, not the last alone : after a return, the last one is what stood before it
  await mkdir(join(d, POINTS), { recursive: true });
  let t = ici;
  while (L.some((p) => Math.floor(p.at / 1000) === Math.floor(t / 1000))) t = new Date(t.getTime() + 1000);
  const n = NOM(t, j.ops.length, garde),
    tmp = join(d, POINTS, n + ".tmp");
  await writeFile(tmp, JSON.stringify(j));
  await rename(tmp, join(d, POINTS, n + ".json"));
  const vu = join(d, "images", "card.jpg");
  if (existsSync(vu))
    await mkdir(join(d, "images", "points"), { recursive: true })
      .then(() => copyFile(vu, join(d, "images", "points", n + ".jpg")))
      .catch(() => {}); // what the map looked like : the last picture of its card
  const vus = new Set();
  for (const p of L) {
    if (p.kept) continue;
    const age = (ici - p.at) / 864e5,
      k = age < 1 ? p.id : age < 31 ? p.id.slice(0, 10) : p.id.slice(0, 7);
    if (vus.has(k)) {
      await unlink(join(d, POINTS, p.id + ".json")).catch(() => {});
      await unlink(join(d, "images", "points", p.id + ".jpg")).catch(() => {});
    } else vus.add(k);
  }
  return { id: n, at: t.getTime(), gestures: j.ops.length };
}
/** back to a point. What stood there becomes a point of its own first : nothing is lost by coming back */
export async function reviens(d, id, base, journal = null) {
  const p = (await points(d)).find((q) => q.id === id);
  if (!p) throw Error("There is no return point of that date");
  const j = await litPoint(d, id);
  if (base && j.base && j.base !== base)
    throw Error("The land under this map was replaced since: this point no longer fits it");
  await pointDe(d, { garde: true, journal });
  const f = join(d, "journal.json"),
    t = f + ".retour";
  await writeFile(t, JSON.stringify(j));
  await copyFile(f, f + ".bak");
  await rename(t, f);
  return p;
}
export const taille = async (p) => {
  let n = 0;
  for (const f of await readdir(p, { withFileTypes: true }))
    n += f.isDirectory() ? await taille(join(p, f.name)) : f.isFile() ? (await stat(join(p, f.name))).size : 0;
  return n;
};
