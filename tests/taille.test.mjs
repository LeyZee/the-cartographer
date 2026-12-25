// taille.test.mjs - how large a map may be : what is refused, what is only warned about.     node tests/taille.test.mjs
import { CONNU, CONSEIL, COTE, HAUT, REFUS, VU, faits, jauge, refus } from "../app/taille.js";
let rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, d);
};
ok(
  "the sizes of the page all pass",
  [
    [100, 75],
    [160, 120],
    [300, 220],
    [1440, 970],
    [COTE, HAUT],
  ].every(([w, h]) => !refus(w, h)),
);
ok("an odd width is refused, and says which to take", /1600 or 1602/.test(refus(1601, 900)));
ok("an odd height is fine", !refus(1600, 901));
ok(
  "too small, too large, not a number",
  refus(38, 90) &&
    refus(COTE + 2, 90) &&
    /2,047 is the highest/.test(refus(100, HAUT + 1)) &&
    /2,048 is the widest/.test(refus(COTE + 2, 90)) &&
    refus(NaN, 90) &&
    refus(100.5, 90),
);
ok("at ease up to what CAIME advises", jauge(1016, 720).niveau === 0 && 1016 * 720 === CONSEIL);
ok(
  "then large, up to what was seen running",
  jauge(1440, 970).niveau === 1 &&
    jauge(1600, 2040).niveau === 1 &&
    1600 * 2040 === VU &&
    jauge(2048, 1774).niveau === 1 &&
    2048 * 1774 === CONNU,
);
ok(
  "a refusal says which side, and what to take",
  [
    [2600, 900, "l", 2048],
    [900, 2600, "h", 2047],
    [1601, 900, "l", 1600],
    [10, 900, "l", 40],
    [100, 12, "h", 40],
  ].every(([w, h, k, p]) => {
    const r = REFUS(w, h);
    return r.k === k && r.prends === p && !refus(k === "l" ? p : w, k === "h" ? p : h);
  }),
);
ok(
  "a small map says three things, a large one six",
  faits(320, 240).length === 3 &&
    faits(1600, 1200).length === 6 &&
    /22 to 33/.test(faits(320, 240)[1][1]) &&
    /16 turns/.test(faits(320, 240)[0][1]) &&
    /1\.1 GB/.test(faits(1600, 1200)[3][1]) &&
    /\d GB, on nearly bare land/.test(faits(1600, 1200)[4][1]),
  JSON.stringify(faits(1600, 1200)),
);
ok("beyond, a strong warning but no refusal", jauge(COTE, HAUT).niveau === 2 && !refus(COTE, HAUT));
const RANGS = { 1: "Weight of the pack", 2: "Graphics memory in game" },
  mesure = (w, h, i) => jauge(w, h).lignes.find((q) => q[0] === RANGS[i]);
ok(
  "what was measured comes out as it was measured",
  mesure(1600, 2040, 1)[1] === "1.8 GB" &&
    mesure(1030, 880, 1)[1] === "530 MB" &&
    mesure(1600, 2040, 2)[1] === "7.3 GB" &&
    mesure(1030, 880, 2)[1] === "6.2 GB",
  [mesure(1600, 2040, 1)[1], mesure(1030, 880, 1)[1], mesure(1600, 2040, 2)[1], mesure(1030, 880, 2)[1]].join(", "),
);
ok(
  "and is told apart from what is reckoned",
  mesure(1600, 2040, 1)[2] === "measured" &&
    mesure(160, 120, 1)[2] === "estimated" &&
    mesure(COTE, COTE, 1)[2] === "estimated",
);
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
