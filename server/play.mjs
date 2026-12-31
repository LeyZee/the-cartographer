// play.mjs - what "Play my map" keeps with a map, and the state of its page : what this computer has, where the trip is, the last time it was played, the mod. The trip itself is run by the server.
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { checkName, slug } from "../app/pack.js";
import { needsOf } from "./needs.mjs";
/** what a person may choose, and what is accepted. An empty value gives the choice back to the map */
const CHOIX = {
  name: (v) => txt(v, 60),
  author: (v) => txt(v, 40),
  file: (v) => {
    const n = String(v || "")
      .trim()
      .replace(/\.pack$/i, "");
    if (!n) return null;
    const w = checkName(n);
    if (w?.stop) throw Error(w.say);
    return n + ".pack";
  },
  lord: (v) => txt(v, 120),
  until: (v) => un(v, ["game", "pack", "files"]),
  keep: (v) => un(v, ["", "hexes", "land", "both"]),
  prefix: (v) => {
    const p = String(v || "")
      .trim()
      .toLowerCase();
    if (!p) return null;
    if (!/^[a-z][a-z0-9_]{1,23}$/.test(p) || p.endsWith("_"))
      throw Error("Two to twenty-four small letters, numbers and _, and a letter first");
    if (/^(wh\d?|cr|mixer|ovn)(_|$)/.test(p))
      throw Error("The game or another mod uses this word already. Take one of your own");
    return p;
  },
};
const txt = (v, m) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, m) || null : null),
  un = (v, L) => {
    if (!L.includes(v)) throw Error(`One of: ${L.map((q) => q || "nothing").join(", ")}`);
    return v === L[0] ? null : v;
  };
const F = (d) => join(d, "play.json"),
  json = (f) => {
    try {
      return JSON.parse(readFileSync(f, "utf8"));
    } catch {
      return {};
    }
  };
/** the choices of this map */
export const choices = (d) => json(F(d));
/** keeps what is given, and leaves the rest. The name of an author is kept for the next maps too : home, the folder of all maps */
export function choose(d, q, home = null) {
  const o = choices(d);
  for (const [k, v] of Object.entries(q)) {
    if (!CHOIX[k]) throw Error(`Nothing called "${k}" to choose here`);
    const n = CHOIX[k](v);
    n == null ? delete o[k] : (o[k] = n);
  }
  mkdirSync(d, { recursive: true });
  writeFileSync(F(d), JSON.stringify(o, null, 1));
  if (home && "author" in q) writeFileSync(join(home, ".author.json"), JSON.stringify({ author: o.author || "" }));
  return o;
}
/** the folder where someone puts files of their own, that go into the pack last */
export const extrasOf = (d) => join(d, "my files"),
  compte = (d) => {
    let n = 0;
    const va = (p) => {
      for (const e of readdirSync(p, { withFileTypes: true }))
        e.isDirectory() ? va(join(p, e.name)) : e.name !== "READ ME.txt" && n++;
    };
    try {
      va(d);
    } catch {}
    return n;
  };
export function openExtras(d) {
  const x = extrasOf(d);
  mkdirSync(x, { recursive: true });
  const r = join(x, "READ ME.txt");
  if (!existsSync(r))
    writeFileSync(
      r,
      "Your own files, for the pack of this map.\r\n\r\nPut them here as they stand in a pack, folders included. For example:\r\n  script\\campaign\\mod\\my_script.lua\r\n  db\\units_custom_battle_permissions_tables\\my_units\r\n\r\nThey go in last, over ours. The Cartographer never changes nor erases them.\r\nThis note stays out of the pack.\r\n",
    );
  return x;
}

/** the steps of the workshop, sorted under the six stops of the road. The order counts : the first that fits */
const HALTES = [
    ["start", /computes the first turn|computes the start|start comes home|with the start/i],
    ["open", /^Kept beside|^The game opens|taken out of the game|pilot comes back/i],
    ["pack", /^Both packs|^The pack$/i],
    [
      "land",
      /Terry|terrain|\(BOB\)|bridge|road hex has|road tiles|fog of war|pass is closed|Trade routes|Game map|pilot is kept|Assembly Kit learns|Old start|Rehearsal|^The ground, the woods/i,
    ],
    ["hexes", /hex|army inside|round the rock|regions/i],
    ["read", /./],
  ],
  ORDRE = ["read", "hexes", "land", "pack", "start", "open"];
/** where a step belongs ; one never walks back : a step that would, stays at the last stop reached */
export const halteDe = (nom, avant = "read") => {
  const h = HALTES.find(([, r]) => r.test(nom))[0];
  return ORDRE.indexOf(h) < ORDRE.indexOf(avant) ? avant : h;
};
/** the run that the page shows, from the state of the trial (essai, in serveur.mjs), or null when nothing is on its way and nothing stopped */
export function runOf(e) {
  const J = e.play,
    court = !!(e.running || J?.running),
    rate = e.error || J?.stuck || J?.error;
  if (!court && !rate) return null;
  if (J?.playing) return null;
  const L = [
      ...(e.running ? e.running.steps : e.error ? e.last?.steps || [] : e.last?.ok ? e.last.steps : []),
      ...(e.running ? [] : J?.steps || []),
    ],
    S = {};
  let la = "read";
  for (const s of L) {
    la = halteDe(s.step, la);
    const q = (S[la] ||= { seconds: 0 });
    q.seconds += s.seconds || 0;
    if (s.ok === false) {
      q.ok = false;
      q.why = s.step;
    }
  }
  for (const k of ORDRE) if (ORDRE.indexOf(k) < ORDRE.indexOf(la)) S[k] = { seconds: 0, ...S[k], ok: S[k]?.ok ?? true };
  if (court) return { now: la, steps: S };
  for (const k of ORDRE) if (S[k]?.ok === false && k !== la) S[k].ok = true;
  S[la] = { ...S[la], ok: false };
  const m = String(rate).replace(/\s+/g, " ");
  if (/You stopped it/.test(m)) return null;
  const i = m.search(/[.:] /),
    d = J?.stuck
      ? { what: "Your game is not back as it was", then: "Close the game, then press the button: we put it back." }
      : {
          what: i > 0 && i < 110 ? m.slice(0, i + 1) : m.length < 130 ? m : "The trip stopped on the way.",
          then: i > 0 && i < 110 ? m.slice(i + 2) : m.length < 130 ? "Change what it says, then press Play again." : m,
        };
  return {
    stopped: {
      ...d,
      ...(J?.stuck
        ? { show: "Put my game back", act: "back" }
        : /hex (\d+), (\d+)/.test(m)
          ? {
              show: "Show me where",
              at: m
                .match(/hex (\d+), (\d+)/)
                .slice(1)
                .map(Number),
            }
          : {}),
    },
    steps: S,
  };
}
/** the whole page, but the picture and the lords, which the window knows best. o : { dossier, home, title, trial, tools, taken } */
export function playState(o, M) {
  const c = choices(o.dossier),
    e = o.trial,
    titre = c.name || o.title || "My map",
    quand = (w) => {
      const d = new Date(w);
      return isNaN(d)
        ? w
        : d.toLocaleDateString("en-GB", { day: "numeric", month: "long" }) +
            ", " +
            d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    },
    nom = o.nom;
  return {
    needs: needsOf(o.tools || {}, M, !!e.play?.running),
    run: runOf(e),
    busy: e.play?.running || e.running ? null : e.busy || null,
    playing: !!e.play?.playing,
    kept: !!e.kept && !e.play?.running,
    played: e.ready ? { when: quand(e.ready.when), stale: e.ready.stale } : null,
    lord: c.lord || null,
    mod: {
      name: titre,
      author: c.author ?? json(join(o.home, ".author.json")).author ?? "",
      file: c.file || "",
      taken: o.taken || [],
      made: false,
      soon: true,
      ...(o.mod || {}),
    },
    expert: {
      until: c.until || "game",
      keep: c.keep || "",
      prefix: c.prefix || slug(titre),
      mods: c.mods || null,
      extras: compte(extrasOf(o.dossier)),
      map: nom,
    },
    report: e.play?.steps?.map(({ step, ok, seconds, notes }) => ({ step, ok, seconds, notes: notes || [] })) || [],
    wrong: e.play?.error || null,
  };
}
