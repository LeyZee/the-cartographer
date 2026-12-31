// pack-make.mjs - makes one pack from files, rows of tables and words. The shelves and the names come from app/pack.js : one file by subject, the same name in every table, nothing useless, nothing of the game replaced.
import { createHash } from "node:crypto";
import {
  closeSync,
  copyFileSync,
  existsSync,
  fstatSync,
  mkdirSync,
  openSync,
  readSync,
  writeSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { inspect } from "../app/pack.js";
/** which subject a table belongs to : the end of the name of its file */
const SUJETS = [
  ["start", /^start_pos_/],
  ["ai", /^cai_/],
  ["factions", /^(factions|frontend_faction|faction_)/],
  ["characters", /^(character|agent|names|fame_|campaign_to_agent)/],
  ["effects", /^(effect|campaign_difficulty)/],
  ["events", /^(incidents|dilemmas|missions|message_events)/],
  ["map", /^(campaign_map_|regions|provinces|region_|campaign_camera|campaign_battle|battle)/],
  ["campaign", /./],
];
export const subject = (t) => SUJETS.find(([, r]) => r.test(t))[0];
/** every file under a folder, as { from, path, size } */
export const under = (d) => {
    const L = [],
      va = (p) => {
        for (const e of readdirSync(p, { withFileTypes: true })) {
          const f = join(p, e.name);
          e.isDirectory()
            ? va(f)
            : L.push({ from: f, path: relative(d, f).replaceAll("\\", "/"), size: statSync(f).size });
        }
      };
    if (existsSync(d)) va(d);
    return L;
  },
  somme = (f) => createHash("sha1").update(readFileSync(f)).digest("hex");
/** copies a folder whole. Not cpSync : on Windows, Node 22 dies with the whole program when a name on the way bears an accent, as in C:\\Users\\Élodie */
export function copyFolder(d, to) {
  mkdirSync(to, { recursive: true });
  for (const e of readdirSync(d, { withFileTypes: true }))
    (e.isDirectory() ? copyFolder : copyFileSync)(join(d, e.name), join(to, e.name));
}
/**
 * q : { api, name, out, prefix, campaign, map, folders: [folders whose files go in, as they stand], tables: { table: rows }, words: { key: text }, extras: a folder of the author, versions: { table: the version the game reads }, loose: a pack for the compilers, that nobody else sees, game(path): whether the game has this file, say(text) }
 * Gives { file, size, inside }. The pack is written beside its place, then put there : a trip that stops leaves the last good one
 */
export async function makePack({
  api,
  name,
  out,
  prefix,
  campaign,
  map,
  folders = [],
  tables = {},
  words = {},
  extras = null,
  versions = {},
  loose = false,
  game = () => false,
  say = () => {},
}) {
  const F = new Map();
  for (const d of folders) for (const f of under(d)) F.set(f.path.toLowerCase(), f);
  const siens = extras ? under(extras).filter((f) => f.path !== "READ ME.txt") : [];
  const T = Object.entries(tables)
      .filter(([, r]) => r.length)
      .map(([t, rows]) => ({ table: t + "_tables", path: `db/${t}_tables/${prefix}_${subject(t)}`, rows })),
    W = Object.entries(words).filter(([, v]) => v != null && v !== "");
  const vus = inspect(
    [
      ...[...F.values()].map((f) => ({ path: f.path, size: f.size, sum: f.size > 65536 ? somme(f.from) : null })),
      ...T.map((t) => ({ path: t.path, size: t.rows.length * 60 })),
      ...(W.length
        ? [
            {
              path: `text/db/${prefix}_campaign.loc`,
              size: W.reduce((s, [k, v]) => s + 2 * (k.length + v.length) + 5, 0),
            },
          ]
        : []),
      ...siens.map((f) => ({ path: f.path, size: f.size })),
    ],
    { campaign, map, prefix, game, extras: siens.map((f) => f.path) },
  );
  const pris = loose ? [] : vus.problems.filter((p) => !vus.out.includes(p.path) || p.what === "It stands on no shelf");
  if (pris.length)
    throw Error(`${pris[0].path}: ${pris[0].what[0].toLowerCase() + pris[0].what.slice(1)}. ${pris[0].then}`);
  for (const p of vus.out) F.delete(p.toLowerCase());
  say("A new pack");
  const { key: pack } = await api.call("pack.new", { name });
  try {
    const L = [...F.values()].filter((f) => !siens.some((s) => s.path.toLowerCase() === f.path.toLowerCase())),
      pose = async (L) => {
        for (let i = 0; i < L.length; i += 400) {
          const q = L.slice(i, i + 400),
            r = await api.call("files.add_from_disk", {
              pack,
              paths: q.map((f) => f.from),
              pack_paths: q.map((f) => f.path),
            });
          if (r.not_added?.length)
            throw Error(`${r.not_added[0]} could not go into the pack${r.error ? ": " + r.error : ""}`);
        }
      };
    say(`${L.length} files`);
    await pose(L);
    for (const t of T) {
      say(t.table);
      await api.call("files.create", {
        pack,
        path: t.path,
        kind: { type: "db", table_name: t.table, ...(versions[t.table] == null ? {} : { version: versions[t.table] }) },
      });
      const { columns } = await api.call("table.info", { file: { source: { pack }, path: t.path } }),
        C = new Map(columns.map((c) => [c.name, /String/.test(JSON.stringify(c.field_type))])); // a number left empty in the kit takes the value the game gives by itself
      const teinte = columns.find((c) => /colour/i.test(JSON.stringify(c.field_type)))?.name,
        R = teinte
          ? t.rows.map((r) =>
              "r" in r
                ? {
                    ...r,
                    [teinte]: ["r", "g", "b"]
                      .map((k) => (+r[k] || 0).toString(16).padStart(2, "0"))
                      .join("")
                      .toUpperCase(),
                  }
                : r,
            )
          : t.rows; // RPFM shows red, green and blue as one colour
      for (let i = 0; i < R.length; i += 500)
        await api.call("table.edit", {
          pack,
          path: t.path,
          edits: R.slice(i, i + 500).map(({ $from, ...v }) => ({
            op: "insert",
            ...($from ? { copy_from: $from } : {}),
            values: Object.fromEntries(Object.entries(v).filter(([k, v]) => C.has(k) && (v !== "" || C.get(k)))),
          })),
        });
    }
    if (W.length) {
      say("Words");
      const path = `text/db/${prefix}_campaign.loc`;
      await api.call("files.create", { pack, path, kind: { type: "loc" } });
      await api.call("table.edit", {
        pack,
        path,
        edits: W.map(([key, text]) => ({ op: "insert", values: { key, text, tooltip: false } })),
      });
    }
    if (siens.length) {
      say("Your own files");
      await pose(siens);
    }
    say("Closing it");
    mkdirSync(dirname(out), { recursive: true });
    const neuf = out + ".new.pack";
    await api.call("pack.save", { pack, path: neuf });
    withoutNotes(neuf);
    rmSync(out, { force: true });
    renameSync(neuf, out);
    return { file: out, size: statSync(out).size, inside: { ...vus, size: statSync(out).size } };
  } finally {
    await api.call("pack.close", { pack }).catch(() => {});
  }
}
/** RPFM leaves three small papers of its own at the root of each pack : the settings, the notes and the links of its window. A finished mod does without them. The rest is copied as it is */
export function withoutNotes(file) {
  const f = openSync(file, "r");
  try {
    const H = Buffer.alloc(28);
    readSync(f, H, 0, 28, 0);
    if (H.toString("latin1", 0, 4) !== "PFH5" || H.readUInt32LE(4) & ~15) return false;
    const refs = H.readUInt32LE(12),
      n = H.readUInt32LE(16),
      taille = H.readUInt32LE(20),
      I = Buffer.alloc(taille);
    readSync(f, I, 0, taille, 28 + refs);
    const L = [];
    let i = 0,
      d = 28 + refs + taille;
    for (let k = 0; k < n; k++) {
      const z = I.indexOf(0, i + 5),
        size = I.readUInt32LE(i);
      L.push({
        e: I.subarray(i, z + 1),
        size,
        at: d,
        note: /^[^\\]*\.rpfm_reserved$/i.test(I.toString("latin1", i + 5, z)),
      });
      d += size;
      i = z + 1;
    }
    if (d !== fstatSync(f).size || !L.some((q) => q.note)) return false;
    const garde = L.filter((q) => !q.note),
      J = Buffer.concat(garde.map((q) => q.e)),
      h = Buffer.from(H),
      R = Buffer.alloc(refs);
    readSync(f, R, 0, refs, 28);
    h.writeUInt32LE(garde.length, 16);
    h.writeUInt32LE(J.length, 20);
    const g = openSync(file + ".clean", "w");
    try {
      for (const b of [h, R, J]) writeSync(g, b);
      const B = Buffer.alloc(1 << 22);
      for (const q of garde)
        for (let k = 0; k < q.size;) {
          const m = readSync(f, B, 0, Math.min(B.length, q.size - k), q.at + k);
          if (!m) throw Error("The pack ends too soon");
          writeSync(g, B, 0, m);
          k += m;
        }
    } finally {
      closeSync(g);
    }
  } finally {
    closeSync(f);
  }
  rmSync(file);
  renameSync(file + ".clean", file);
  return true;
}
/** how the game of today writes each of these tables, read in its own pack of tables. A table it does not carry, like those of a start, is left to RPFM */
export async function versionsOf(api, pack, tables) {
  const o = {};
  if (!existsSync(pack)) return o;
  const { key } = await api.call("pack.open", { paths: [pack], lazy_loading: true });
  try {
    for (const t of tables) {
      const n = t + "_tables",
        { files } = await api.call("files.list", { source: { pack: key }, path_prefix: `db/${n}/`, limit: 1 });
      if (files[0])
        o[n] = (await api.call("table.info", { file: { source: { pack: key }, path: files[0].path } })).version;
    }
  } finally {
    await api.call("pack.close", { pack: key }).catch(() => {});
  }
  return o;
}
