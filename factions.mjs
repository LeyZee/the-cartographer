// factions.mjs - every faction of the game, read in the tables of the Assembly Kit installed on this computer. Nothing of the game is kept here.
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { jeuDuKit } from "./reglages.mjs";
const EMPIRES = "wh3_main_combi",
  BALISES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const PEUPLES = {
  brt: "Bretonnia",
  emp: "The Empire",
  dwf: "Dwarfs",
  grn: "Greenskins",
  vmp: "Vampire Counts",
  wef: "Wood Elves",
  hef: "High Elves",
  def: "Dark Elves",
  skv: "Skaven",
  nor: "Norsca",
  bst: "Beastmen",
  chs: "Warriors of Chaos",
  ksl: "Kislev",
  lzd: "Lizardmen",
  tmb: "Tomb Kings",
  ogr: "Ogre Kingdoms",
  cst: "Vampire Coast",
  chd: "Chaos Dwarfs",
  cth: "Grand Cathay",
  teb: "Southern Realms",
  kho: "Khorne",
  nur: "Nurgle",
  sla: "Slaanesh",
  tze: "Tzeentch",
  dae: "Daemons of Chaos",
  rogue: "Rogue armies",
};
/** the rows of a table of the kit, with only the columns asked for */
export function lignes(xml, table, colonnes) {
  const o = [],
    R = new RegExp(`<${table}[ >][^]*?</${table}>`, "g"),
    C = colonnes.map((c) => [c, new RegExp(`<${c}(?: [^>]*)?>([^<]*)</${c}>`)]);
  for (const [l] of xml.matchAll(R))
    o.push(
      Object.fromEntries(
        C.map(([c, r]) => [c, (l.match(r)?.[1] ?? "").replace(/&(\w+);/g, (t, n) => BALISES[n] ?? t)]),
      ),
    );
  return o;
}
export const peupleDe = (cle) => PEUPLES[Object.keys(PEUPLES).find((p) => cle.split("_").includes(p))] || "Others";
/** [{ key, name, people, colour, start, playable }] : start says that the Immortal Empires give it a lord, which a new campaign can copy */
export function factionsDe(F, D, P) {
  const camp = new Map(D.filter((r) => r.campaign === EMPIRES).map((r) => [r.ID, r])),
    chefs = new Set(P.filter((r) => r.Type === "general").map((r) => r.faction)),
    vus = new Map(),
    o = [];
  for (const [id, r] of camp) vus.set(r.faction, { start: chefs.has(id), playable: r.playable === "1" });
  for (const f of F)
    if (f.key && f.is_rebel !== "1" && f.is_quest_faction !== "1")
      o.push({
        key: f.key,
        name: f.screen_name.trim() || f.key,
        people: peupleDe(f.key),
        colour: ["r", "g", "b"].map((c) => Math.min(255, +f["primary_colour_" + c] || 0)),
        start: false,
        playable: false,
        ...vus.get(f.key),
      });
  const n = new Map();
  for (const f of o) n.set(f.name.toLowerCase(), (n.get(f.name.toLowerCase()) || 0) + 1);
  for (const f of o) if (n.get(f.name.toLowerCase()) > 1) f.twin = true; // two factions of one name : the window then shows the key too
  return o.sort(
    (a, b) => b.start - a.start || a.people.localeCompare(b.people, "en") || a.name.localeCompare(b.name, "en"),
  );
}
let garde = null;
/** the list for this computer, read again when the kit changes ; null without an Assembly Kit */
export function factions(base = jeuDuKit()) {
  if (!base) return null;
  const f = (n) => join(base, "raw_data", "db", n + ".xml"),
    N = ["factions", "start_pos_factions", "start_pos_characters"];
  if (!N.every((n) => existsSync(f(n)))) return null;
  const t = base + N.map((n) => statSync(f(n)).mtimeMs).join();
  if (garde?.t === t) return garde.l;
  const lit = (n, c) => lignes(readFileSync(f(n), "utf8"), n, c);
  const l = factionsDe(
    lit(N[0], [
      "key",
      "screen_name",
      "is_rebel",
      "is_quest_faction",
      "primary_colour_r",
      "primary_colour_g",
      "primary_colour_b",
    ]),
    lit(N[1], ["ID", "campaign", "faction", "playable"]),
    lit(N[2], ["faction", "Type"]),
  );
  garde = { t, l };
  return l;
}
