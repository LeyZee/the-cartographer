// the languages of the window: the translator alone, then every sentence of the French file against the rules a translation must keep
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { traducteur } from "../app/langue.js";
const ICI = dirname(fileURLToPath(import.meta.url));
let n = 0,
  mal = 0;
const vrai = (q, t, x = "") => {
  n++;
  if (!q) {
    mal++;
    console.log("BAD ", t, x);
  }
};
{
  const { tr, manque } = traducteur({
    "roads that lead nowhere": "routes qui ne mènent nulle part",
    "Turn it": "La tourner",
    ", in one gesture": ", en un geste",
    ", everywhere, in one gesture": ", partout, en un geste",
  });
  vrai(
    tr("8 roads that lead nowhere") === "8 routes qui ne mènent nulle part" &&
      tr("Turn it, in one gesture") === "La tourner, en un geste" &&
      tr("Turn it, everywhere, in one gesture") === "La tourner, partout, en un geste" &&
      !manque.size,
    "a count, and a known end",
    [...manque].join(),
  );
}
{
  const s = readFileSync(new URL("../app/interface.js", import.meta.url), "utf8"),
    outils = [...s.match(/TOUCHES0 = \[([^\]]*)\]/)[1].matchAll(/"Key([A-Z])"/g)].map((q) => q[1].toLowerCase()),
    autres = new Set([...s.matchAll(/\bk === "([a-z])"/g)].map((q) => q[1]));
  const deux = outils.filter((k) => autres.has(k) && !["z", "g", "d", "s"].includes(k));
  vrai(!deux.length, "no tool takes a key that already does something else", deux.join());
  vrai(!/[^.\w]parle\("/.test(s.replace(/parle\("(en|fr)"\)/g, "")), "nothing asks the window to speak a sentence");
}
const { tr, manque } = traducteur({
  Undo: "Annuler",
  "Undo: {}": "Annuler : {}",
  "a road": "une route",
  "{} of {}": "{2} : {1}",
  Remove: "Retirer",
  "Hex {}": "Hexagone {}",
  "It is wet.": "C'est mouill\u00e9.",
  "{} hexes": "{} hexagones",
});
vrai(tr("Undo") === "Annuler", "a whole sentence");
vrai(tr("  Undo ") === "  Annuler ", "the spaces around it stay");
vrai(tr("Undo: a road") === "Annuler : une route", "what fills a hole is translated too", tr("Undo: a road"));
vrai(tr("3 of 7") === "7 : 3", "the holes can change places");
vrai(tr("It is wet. Remove") === "C'est mouill\u00e9. Retirer", "two sentences side by side", tr("It is wet. Remove"));
vrai(tr("Hex 12 $& $1") === "Hexagone 12 $& $1", "a name with signs in it goes through whole");
vrai(
  tr("Nothing known here") === "Nothing known here" && manque.has("Nothing known here"),
  "a missing sentence stays in English and is reported",
);
vrai(tr("1,240") === "1,240" && !manque.has("1,240"), "a number is not a missing sentence");
{
  const { tr } = traducteur({ "Draw a line. It holds.": "Trace une ligne. Elle tient." });
  vrai(
    tr("Draw a line. It holds. Really.") === "Trace une ligne. Elle tient. Really.",
    "a known help with one sentence more",
    tr("Draw a line. It holds. Really."),
  );
}
{
  const { tr } = traducteur(
    {
      "{} hexes": "{} hexagones",
      "{} on the map.": "{} sur la carte.",
      "A wood would do.": "Un bois suffirait.",
      size: "taille",
    },
    { decimal: ",", thousands: " ", percent: " %" },
  );
  vrai(
    tr("5.6 hexes") === "5,6 hexagones" && tr("1,440 hexes") === "1 440 hexagones" && tr("33%") === "33 %",
    "numbers are written as in the language",
  );
  vrai(
    tr("A wood would do. 8 on the map.") === "Un bois suffirait. 8 sur la carte.",
    "a hole does not swallow a sentence",
    tr("A wood would do. 8 on the map."),
  );
  vrai(tr("size \u00b7 5.6 hexes") === "taille \u00b7 5,6 hexagones", "a list joined by dots");
}
{
  const { tr } = traducteur(
    { Forest: "For\u00eat", "{} removed": "{} retir\u00e9", Road: "Route" },
    null,
    (n) => n === "Forest",
  );
  vrai(
    tr("Forest removed") === "Forest retir\u00e9" &&
      tr("Road removed") === "Route retir\u00e9" &&
      tr("Forest") === "For\u00eat",
    "a town called Forest keeps its name in a sentence",
  );
}
const F = join(ICI, "../app/langues/fr.json");
if (existsSync(F)) {
  const P = JSON.parse(readFileSync(F, "utf8")).phrases,
    L = Object.entries(P),
    trous = (s) => (s.match(/\{\d*\}/g) || []).length;
  for (const [en, fr] of L) {
    vrai(typeof fr === "string" && fr.trim(), "empty", en);
    vrai(trous(en) === trous(fr), "a value is lost or invented", en);
    vrai(!/\u2014|\bvous\b|\bvotre\b|\bvos\b/i.test(fr), "tone", fr);
    vrai(!/^\s|\s$/.test(en), "a key with spaces around it is never met", en);
  }
  const t = traducteur(P),
    t0 = performance.now();
  for (const [en] of L) t.tr(en.replaceAll("{}", "42"));
  const d = performance.now() - t0;
  vrai(d < 4000, "slow", d);
  console.log(L.length, "sentences in French,", (d / L.length).toFixed(3), "ms each the first time");
}
console.log(mal ? `${mal} of ${n} wrong` : `langue: ${n} checks, all good`);
process.exit(mal ? 1 : 0);
