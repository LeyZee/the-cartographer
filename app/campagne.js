// campagne.js - the campaign sheet : what a player reads and chooses in the menu of the game. Filled from the map ; only what the author changes is kept, so the rest goes on following the map.
import { fichier } from "./fiches.js";
import { ouverture } from "./ouverture.js";
import { FORCES, sceauDe } from "./minicarte.js";
export const MAXNOM = 60,
  MAXDIT = 400,
  LONG = 200,
  PETITE = 20;
const mot = (s, m, ligne) =>
    typeof s === "string"
      ? s
          .replace(/\r/g, "")
          .replace(ligne ? /\s+/g : /[ \t]+/g, " ")
          .trim()
          .slice(0, m)
      : "",
  liste = (l) => (l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " and " + l.at(-1)),
  n_ = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
/** a small land is taken whole, a great one by half : [short, long] in regions */
export const victoires = (n) =>
  n < 1 ? [0, 0] : n <= PETITE ? [Math.ceil(n / 2), n] : [Math.ceil(n / 4), Math.ceil(n / 2)];

/** the page of one lord, in the menu and on the first turn : what each field may hold */
export const LEVELS = { easy: "Easy", normal: "Normal", hard: "Hard" },
  PAGE = { text: 600, tale: 900, title: 60, hello: 600 };
function page(avant, q) {
  if (q === null) return null;
  if (!q || typeof q !== "object" || Array.isArray(q))
    throw Error("The page of a lord gives text, level, star, gold, tale, title or hello");
  const o = { ...avant };
  for (const [k, v] of Object.entries(q)) {
    if (v == null || v === "" || v === false) {
      delete o[k];
      continue;
    }
    if (k in PAGE) {
      if (typeof v !== "string") throw Error(`"${k}" is a text`);
      const t = mot(v, PAGE[k], k === "title");
      t ? (o[k] = t) : delete o[k];
    } else if (k === "level") {
      if (!(v in LEVELS)) throw Error('"level" is easy, normal or hard');
      o.level = v;
    } else if (k === "star") {
      if (v !== true) throw Error('"star" is true or false');
      o.star = true;
    } else if (k === "gold") {
      if (!(Number.isInteger(v) && v >= 0 && v <= 1e6)) throw Error('"gold" is a whole number, from 0 to 1,000,000');
      o.gold = v;
    } else throw Error(`The page of a lord has no "${k}"`);
  }
  return Object.keys(o).length ? o : null;
}

/** the gesture : each field given takes the place of the one before ; null, or an empty text, gives the field back to the map */
export function pose(c, op) {
  const o = { ...c.campagne },
    met = (k, v) => {
      if (v == null || v === "") delete o[k];
      else o[k] = v;
    };
  let touche = false;
  for (const [k, m, l] of [
    ["name", MAXNOM, true],
    ["text", MAXDIT, false],
  ])
    if (k in op) {
      if (op[k] != null && typeof op[k] !== "string") throw Error(`"${k}" is a text`);
      met(k, mot(op[k], m, l));
      touche = true;
    }
  for (const k of ["short", "long"])
    if (k in op) {
      if (op[k] != null && !(Number.isInteger(op[k]) && op[k] >= 1 && op[k] <= 2000))
        throw Error(`"${k}" is a number of regions, 1 or more`);
      met(k, op[k]);
      touche = true;
    }
  if (o.short && o.long && o.short > o.long)
    throw Error("The short victory cannot ask for more regions than the long one");
  if ("picture" in op) {
    if (op.picture && !fichier(op.picture)) throw Error("This picture is not on the map table");
    met("picture", op.picture);
    touche = true;
  }
  if ("art" in op) {
    // the pictures of the game drawn or touched up by hand, and how strongly ours is drawn : null gives a line back to the map
    if (!op.art || typeof op.art !== "object" || Array.isArray(op.art))
      throw Error('"art" says what to change: minimap, zoomed, colours, woods, mountains or borders');
    const a = { ...c.campagne.art };
    for (const [k, v] of Object.entries(op.art)) {
      if (v == null) delete a[k];
      else if (k === "colours") {
        if (typeof v !== "object" || Array.isArray(v))
          throw Error('"colours" gives, for each faction, a colour like #a03020, or null');
        const q = { ...a.colours };
        for (const [n, t] of Object.entries(v))
          if (t == null) delete q[n];
          else if (/^#[0-9a-f]{6}$/i.test(t)) q[n] = t.toLowerCase();
          else throw Error(`The colour of ${n} is written like #a03020`);
        if (Object.keys(q).length) a.colours = q;
        else delete a.colours;
      } else if (FORCES.includes(k)) {
        if (!(Number.isFinite(v) && v >= 0 && v <= 2)) throw Error(`"${k}" goes from 0 to 2, and 1 is as drawn`);
        if (v === 1) delete a[k];
        else a[k] = v;
      } else if (["minimap", "zoomed"].includes(k)) {
        if (!fichier(v.image) || !["over", "whole"].includes(v.how))
          throw Error("This picture is not on the map table");
        v.seal ||= v.how === "whole" ? sceauDe(c) : undefined;
        a[k] = { image: v.image, how: v.how, ...(v.seal ? { seal: v.seal } : {}) };
      } else throw Error(`Nothing called "${k}" among the pictures`);
    }
    met("art", Object.keys(a).length ? a : null);
    touche = true;
  }
  if ("lords" in op) {
    if (!op.lords || typeof op.lords !== "object" || Array.isArray(op.lords))
      throw Error('"lords" says, for each faction, true or false');
    const h = new Set(o.hidden || []);
    for (const [k, v] of Object.entries(op.lords)) {
      if (typeof v !== "boolean") throw Error(`Say true or false for ${k}`);
      v ? h.delete(k) : h.add(k);
    }
    met("hidden", h.size ? [...h].sort() : null);
    touche = true;
  }
  if ("pages" in op) {
    if (!op.pages || typeof op.pages !== "object" || Array.isArray(op.pages))
      throw Error('"pages" gives, for each faction, the page of its lord, or null');
    const P = { ...c.campagne.pages };
    for (const [k, v] of Object.entries(op.pages)) {
      const p = page(P[k], v);
      if (p?.star)
        for (const n in P)
          if (n !== k && P[n].star) {
            P[n] = { ...P[n] };
            delete P[n].star;
            if (!Object.keys(P[n]).length) delete P[n];
          }
      p ? (P[k] = p) : delete P[k];
    }
    met("pages", Object.keys(P).length ? P : null);
    touche = true;
  }
  if ("hello" in op) {
    const p = op.hello === null ? null : page(c.campagne.hello, op.hello);
    if (p && Object.keys(p).some((k) => k !== "title" && k !== "hello"))
      throw Error("The first message has a title and a text (hello)");
    met("hello", p);
    touche = true;
  }
  if (!touche)
    throw Error(
      "Nothing to change on the campaign sheet: give a name, a text, lords, pages, hello, short, long or a picture",
    );
  c.campagne = o;
}

/** what the land is made of, for the first words : mountains, sea, the longest named rivers */
export const paysage = (c) => ({
  mountains: [...c.inst.values()].filter((i) => i.s === "mont").length,
  sea: c.lacs.some((l) => l.mer) || c.regions.some((r) => r.sea),
  rivers: [...c.eau]
    .filter((e) => e.nom)
    .sort((a, b) => b.x.length - a.x.length)
    .map((e) => e.nom),
});
const LE = (n) => (/^(the|la|le|les|river|lake)\b|^l'/i.test(n) ? n : "the " + n);
/** one plain sentence or two : who is there, and on what land. Nothing is said that the map does not show */
export function phrase(F, land = {}, ruins = 0) {
  const a = land.mountains > 2,
    s = land.sea,
    v = land.rivers?.[0],
    ou =
      (a && s
        ? " between the mountains and the sea"
        : a
          ? " in the shadow of the mountains"
          : s
            ? " beside the sea"
            : "") + (v ? `, where ${LE(v)} runs` : ""),
    qui = F.length > 4 ? `${liste(F.slice(0, 3))} and ${F.length - 3} others` : liste(F),
    pays = `a land${ou}`;
  return !F.length
    ? `${pays[0].toUpperCase() + pays.slice(1)}${v ? "," : ""} waits for its masters.`
    : F.length === 1
      ? `${F[0]} holds ${pays}${v ? "," : ""} ${ruins ? "and its ruins wait for a new master" : "and has no rival yet"}.`
      : F.length === 2
        ? `${F[0]} and ${F[1]} face each other in ${pays}.`
        : `${qui} fight over ${pays}.`;
}

/** who holds no town as the game begins : theirs start in ruins, and their army stands beside them. The kit says it for each faction ; without it, these peoples are known */
const SANS_VILLE = new Set(["Beastmen", "Daemons of Chaos"]);
/** the whole sheet, ready to read. written : what the author changed ; the rest as for ouverture() ; title : the name of the map */
export function campagne({ written = {}, title = "", regions, towns, armies, factions = [], land, stale = {} }) {
  const terres = regions.filter((r) => !r.sea && !r.void),
    ruine = (r) => /^ruins?$/i.test((r.owner || "").trim()),
    O = ouverture({
      regions: regions.filter((r) => !ruine(r)),
      towns: towns.filter((t) => !terres.some((r) => ruine(r) && [t.nom, t.en].includes(r.town))),
      armies,
      factions,
    }),
    tous = O.factions.filter((f) => f.regions.length),
    cache = new Set(written.hidden || []),
    de = (k) => factions.find((f) => f.key === k),
    n = terres.length,
    V = victoires(n),
    w = written;
  const lords = O.factions
    .filter((f) => f.regions.length || f.lords.length)
    .map((f) => {
      const q = f.key ? de(f.key) : null,
        why = !f.regions.length
          ? "holds no town"
          : !f.key
            ? "not a faction of the game"
            : !(q?.playable ?? f.start)
              ? "the game has no start screen for it"
              : "";
      return {
        key: f.key || f.name,
        name: f.lords[0]?.name || null,
        faction: f.name,
        people: q?.people || "Others",
        home: f.capital,
        holds: f.regions.length,
        can: !why,
        why,
        roams: q?.roams ?? SANS_VILLE.has(q?.people),
        shown: !why && !cache.has(f.key),
        first: f.lords.some((l) => l.played),
      };
    })
    .sort(
      (a, b) =>
        b.can - a.can ||
        a.people.localeCompare(b.people, "en") ||
        b.holds - a.holds ||
        a.faction.localeCompare(b.faction, "en"),
    );
  const F = tous.map((f) => f.name),
    moyen = tous.length ? tous.reduce((s, f) => s + f.regions.length, 0) / tous.length : 1;
  for (const l of lords) {
    const p = w.pages?.[l.key] || {},
      rivaux = tous.filter((f) => f.name !== l.faction).map((f) => f.name),
      a = {
        text:
          l.holds && l.roams
            ? `${l.name || l.faction} roams the land around ${l.home}.`
            : l.holds
              ? `${l.name || l.faction} begins in ${l.home} and holds ${n_(l.holds, "region")}.${rivaux.length ? ` Rivals on this land: ${rivaux.length > 3 ? `${liste(rivaux.slice(0, 2))}, and ${rivaux.length - 2} more` : liste(rivaux)}.` : ""}`
              : "",
        level: l.holds >= 1.4 * moyen ? "easy" : l.holds <= 0.6 * moyen ? "hard" : "normal",
      };
    l.page = {
      text: p.text || a.text,
      level: p.level || a.level,
      star: !!p.star,
      gold: p.gold ?? null,
      tale: p.tale || "",
      title: p.title || w.hello?.title || "",
      hello: p.hello || w.hello?.hello || "",
      yours: Object.keys(p),
      auto: a,
    };
  }
  const auto = {
      name: mot(title, MAXNOM, true) || "A new land",
      text: phrase(F, land, O.ruins.length),
      short: V[0],
      long: V[1],
    },
    montres = lords.filter((l) => l.shown),
    favori = montres.some((l) => l.page.star)
      ? null
      : montres.find((l) => l.first) || [...montres].sort((a, b) => b.holds - a.holds)[0],
    H = [],
    dis = (level, what, then, fix) => H.push({ level, what, then, ...(fix ? { fix } : {}) });
  const s = {
    name: w.name || auto.name,
    text: w.text || auto.text,
    picture: w.picture || null,
    hello: { title: w.hello?.title || "", hello: w.hello?.hello || "" },
    lords,
    victory: {
      short: Math.min(w.short || Math.min(auto.short, w.long || auto.short), n),
      long: Math.min(w.long || Math.max(auto.long, w.short || 0), n),
      regions: n,
    },
    yours: Object.keys(w)
      .filter((k) => k !== "hidden")
      .concat(w.hidden?.length ? ["lords"] : []),
    auto,
  };
  if (favori) favori.page.star = true; // the menu of the game always opens on somebody
  // ---- what stops the campaign
  const vraies = towns.filter((t) => !t.sans),
    fleuve = vraies.filter((t) => t.port?.fleuve).map((t) => t.en || t.nom);
  if (!vraies.length) dis("stops", "There is no town", "The game has nowhere to start.", { tool: "town" });
  if (fleuve.length)
    dis(
      "stops",
      `${liste(fleuve)} ${fleuve.length > 1 ? "have their harbours" : "has its harbour"} on a river`,
      "The game cannot receive it from here yet. Set the quay on the sea, or take it back from the shore.",
      { place: fleuve[0] },
    );
  if (n && terres.every(ruine))
    dis("stops", "Every town is a ruin", "Somebody must hold a town to be played.", { tool: "claim" });
  if (lords.some((l) => l.can) && !montres.length)
    dis("stops", "Every lord is hidden", "Nobody can be chosen in the menu. Show at least one.", { sheet: "lords" });
  // ---- what is good to know
  const tenus = lords.filter((l) => l.holds);
  if (n && tenus.length && !lords.some((l) => l.can))
    tenus.every((l) => /start screen/.test(l.why)) && !O.ruins.length
      ? dis(
          "stops",
          "No lord of this map can be chosen",
          "The menu of the game has no page for the factions that hold these towns. Give one town to a faction it knows, like Bretonnia or Reikland.",
          { tool: "claim" },
        )
      : dis(
          "know",
          "Nobody here has a page in the menu of the game",
          "The tool puts a faction of the same people that the menu can show in the first town.",
          { tool: "claim" },
        );
  if (vraies.length && !n)
    dis("know", "No region is drawn", "Each town takes the land nearest on foot.", { tool: "claim" });
  if (n && tous.length > 1 && (n <= 6 || tous.length === 2))
    dis(
      "know",
      "This campaign will be short",
      `${n_(n, "region")}, ${n_(tous.length, "faction")}: all can be won in a few turns, and the others play theirs in a blink. More towns and more rivals make it last.`,
      { tool: "town" },
    );
  if (O.ruins.length)
    dis(
      "know",
      `${O.ruins.length > 3 ? n_(O.ruins.length, "region") : liste(O.ruins)} ${O.ruins.length > 1 ? "belong" : "belongs"} to nobody`,
      "A faction of the same people takes it, a free one if there is one. Write Ruins as its owner to leave it empty.",
      { region: O.ruins[0] },
    );
  for (const l of lords.filter((l) => l.holds && l.roams))
    dis(
      "know",
      `${l.faction} holds no town as the game begins`,
      "In the game, it begins as a horde. Its towns start in ruins, and its army stands beside them.",
      { tool: "claim" },
    );
  for (const l of lords.filter((l) => !l.holds))
    dis(
      "know",
      `${l.name || l.faction} holds no town`,
      `${l.faction} is left out of the game. Give it a town to bring it in.`,
      { tool: "claim" },
    );
  const inconnus = lords.filter((l) => l.holds && l.why === "not a faction of the game").map((l) => l.faction);
  if (inconnus.length)
    dis(
      "know",
      `${inconnus.length > 3 ? n_(inconnus.length, "name") : liste(inconnus)} ${inconnus.length > 1 ? "are not factions" : "is not a faction"} of the game`,
      "A faction of the same people plays in its place.",
      { tool: "claim" },
    );
  const seuls = lords.filter((l) => l.shown && !l.name).map((l) => l.faction);
  if (seuls.length)
    dis(
      "know",
      `${seuls.length > 3 ? n_(seuls.length, "faction") : liste(seuls)} ${seuls.length > 1 ? "have" : "has"} no lord on the map`,
      "The game puts its own lord near the capital.",
      { tool: "army" },
    );
  for (const [u, l] of Object.entries(stale))
    dis(
      "know",
      `Your ${u === "zoomed" ? "zoomed-out map" : "minimap"} is older than the map`,
      `The ${liste(l.map((q) => (q === "ground" ? "coasts and woods" : q)))} changed since you brought this picture in.`,
      { sheet: "art" },
    );
  if (s.text.length > LONG)
    dis("know", "The description is long", `Beyond about ${LONG} letters, the menu may cut it.`, { sheet: "text" });
  s.happens = H;
  s.ready = !H.some((h) => h.level === "stops");
  return s;
}
