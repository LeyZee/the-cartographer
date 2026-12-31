// factions.mjs - every faction of the game, read in the tables of the Assembly Kit installed on this computer. Nothing of the game is kept here.
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { jeuDuKit } from "./reglages.mjs";
import { PEUPLES, peupleDeCle } from "../app/peuples.js";
const EMPIRES = "wh3_main_combi",
  BALISES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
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
/** a faction belongs to the people of its subculture, which the game always names ; its own key does not always say it (the Narj are Norscans) */
export const peupleDe = (cle, sous) =>
  PEUPLES[peupleDeCle(sous) || peupleDeCle(cle)]?.people || (cle.includes("rogue") ? "Rogue armies" : "Others");
/** what the game keeps for its own machinery : doubles for the multiplayer mode, holders of vassals, armies of its quests and invasions. A faction without a name goes too, unless a lord starts with it */
const MACHINE = /_mp$|_vassal_owner$|_confederation_owner$|_summoned_|_qb\d*$|_invasion$/;
/** the colour of a faction : the column in hexadecimal is filled for all of them, the three others are black for some sixty. Which one the game reads is not proven yet */
const teinteDe = (f) => {
  const h = /^#?(?:[0-9a-f]{2})?([0-9a-f]{6})$/i.exec((f.primary_colour || "").trim());
  return h
    ? [0, 2, 4].map((i) => parseInt(h[1].slice(i, i + 2), 16))
    : ["r", "g", "b"].map((c) => Math.min(255, +f["primary_colour_" + c] || 0));
};
/** [{ key, name, people, colour, start, playable, roams }] : roams says that it begins without a town, as a horde ; start says that the Immortal Empires give it a lord, which a new campaign can copy */
export function factionsDe(F, D, P, L = null) {
  const tenues = new Set((L || []).filter((r) => r.campaign === EMPIRES).map((r) => r.owning_faction)),
    camp = new Map(D.filter((r) => r.campaign === EMPIRES).map((r) => [r.ID, r])),
    chefs = new Set(P.filter((r) => r.Type === "general").map((r) => r.faction)),
    vus = new Map(),
    o = [];
  for (const [id, r] of camp)
    vus.set(r.faction, {
      start: chefs.has(id),
      playable: r.playable === "1",
      ...(L && chefs.has(id) && !tenues.has(id) ? { roams: true } : {}),
    });
  for (const f of F)
    if (
      f.key &&
      (f.screen_name.trim() || vus.get(f.key)?.start) &&
      f.is_rebel !== "1" &&
      f.is_quest_faction !== "1" &&
      !MACHINE.test(f.key)
    )
      o.push({
        key: f.key,
        name: f.screen_name.trim() || f.key,
        people: peupleDe(f.key, f.subculture),
        colour: teinteDe(f),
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
    N = ["factions", "start_pos_factions", "start_pos_characters", "start_pos_regions"];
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
      "subculture",
      "primary_colour",
      "primary_colour_r",
      "primary_colour_g",
      "primary_colour_b",
    ]),
    lit(N[1], ["ID", "campaign", "faction", "playable"]),
    lit(N[2], ["faction", "Type"]),
    lit(N[3], ["campaign", "owning_faction"]),
  );
  garde = { t, l };
  return l;
}
