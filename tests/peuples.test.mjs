// peuples.test.mjs - the peoples of the game: every town known once, every people complete, and a town of any of them founded by its people alone.
import assert from "node:assert/strict";
import {
  PEUPLES,
  VILLES_DU_JEU,
  nomDuModele,
  peupleDeCle,
  peupleDuModele,
  rangDuModele,
  villesDe,
} from "../app/peuples.js";
import { peupleDe } from "../server/factions.mjs";
assert.equal(new Set(VILLES_DU_JEU).size, VILLES_DU_JEU.length, "a town is listed twice");
const noms = Object.values(PEUPLES).map((p) => p.people);
assert.equal(new Set(noms).size, noms.length, "two peoples share a name");
for (const [k, p] of Object.entries(PEUPLES)) {
  assert(p.people && p.city?.[0] && p.town?.[0] && p.trees, k + " is not complete");
  const L = villesDe(k);
  assert(L.length >= 2, k + " has fewer than two towns");
  for (const [m] of L) {
    assert(VILLES_DU_JEU.includes(m), m + " is not in the list");
    assert(nomDuModele(m), m + " has no name");
    assert(["majeure", "mineure"].includes(rangDuModele(m)), m + " has no rank");
  }
  assert.equal(peupleDeCle("wh_main_" + k + "_somebody"), k);
  assert.equal(peupleDe("wh_main_" + k + "_somebody"), p.people);
}
for (const [m, k] of [
  ["ksl_major_03", "ksl"],
  ["cth_major_03", "cth"],
  ["def_minor_02", "def"],
  ["bretonnia_minor_level_2", "brt"],
  ["empire_town_3", "emp"],
  ["wef_major_03", "wef"],
])
  assert.equal(peupleDuModele(m), k, m);
assert.equal(peupleDe("wh3_dlc27_the_narj", "wh_dlc08_sc_nor_norsca"), "Norsca", "the subculture speaks first");
console.log(`all good, ${noms.length} peoples, ${VILLES_DU_JEU.length} towns`);
