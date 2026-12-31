// taille.js - how large a map can be, and what its size costs. The only place for these numbers : the window, the server and the AI all read them here.
//   measured  seen on one computer (RTX 3080 Ti laptop, game 9.0.6, 23.12.2026), on land that was nearly bare
//   estimated a straight line drawn through what was measured
//   advised   the documentation of CAIME, the community's own map tool
/** the longest side. The grounds are a picture of 8 points to a hex, and DirectX 11 holds none wider than 16384 points : proven for this window, deduced for the game */
export const COTE = 2048,
  HAUT = 2047,
  MINI = 40; // the picture of the grounds has four lines more than its hexes : 2048 high would make 16388
/** above this many hexes CAIME itself warns that everything becomes slow ; the largest map that was built, loaded and played for two turns */
export const CONSEIL = 731520,
  VU = 1600 * 2040,
  CONNU = 2048 * 1774; // the last : The Old World, a mod that people play
const M = 1e6,
  arr = (v, p) => Math.round(v / p) * p,
  duree = (s) => (s < 90 ? `${arr(s, 5)} seconds` : `${Math.round(s / 60)} minutes`),
  poids = (m) => (m < 950 ? `${arr(m, 10)} MB` : `${(m / 1000).toFixed(1)} GB`);
/** why this size cannot be, or null */
export const refus = (w, h) => {
  const r = REFUS(w, h);
  return r && [r.dit, r.pourquoi].filter(Boolean).join(" ");
};
/** the same, in pieces : k the side that is wrong, prends the value to take instead */
export function REFUS(w, h) {
  const faux = (v) => !(Number.isInteger(v) && v >= MINI),
    n = (v) => v.toLocaleString("en-US"),
    image =
      "The ground is one picture, 8 points to a hex, and graphics cards hold no picture wider or higher than 16,384 points.";
  if (faux(w) || faux(h))
    return {
      k: faux(w) ? "l" : "h",
      dit: `At least ${MINI} hexes each way.`,
      prends: MINI,
      mot: `Use the minimum, ${MINI}`,
    };
  if (w > COTE)
    return {
      k: "l",
      dit: `${n(COTE)} is the widest a map can be.`,
      pourquoi: image,
      prends: COTE,
      mot: `Use the maximum, ${n(COTE)}`,
    };
  if (h > HAUT)
    return {
      k: "h",
      dit: `${n(HAUT)} is the highest a map can be.`,
      pourquoi: image,
      prends: HAUT,
      mot: `Use the maximum, ${n(HAUT)}`,
    };
  if (w % 2)
    return {
      k: "l",
      dit: `The width must be an even number, the game asks for it: ${w - 1} or ${w + 1}.`,
      prends: w - 1,
      mot: `Use ${n(w - 1)}`,
    };
  return null;
}
/** what this size means for the one who draws it. More is said as the map grows. The regions : as dense as the Realm of Chaos, then as Immortal Empires, counted in their files */
export function faits(w, h) {
  const n = w * h,
    m = n / M,
    J = jauge(w, h),
    peu = (v) => (v < 100 ? Math.max(1, Math.round(v)) : arr(v, 10)).toLocaleString("en-US"),
    t = Math.max(1, Math.round(w / 20)),
    a = peu(n / 3450),
    b = peu(n / 2340);
  const L = [
    ["To cross it", `about ${t} turn${t > 1 ? "s" : ""}, by road`],
    [
      "Regions",
      J.niveau
        ? `${a} to ${b} to match the maps of the game. Fewer leaves it empty.`
        : a === b
          ? `${a}, as dense as the maps of the game`
          : `${a} to ${b}, as dense as the maps of the game`,
    ],
  ];
  if (J.niveau)
    L.push(["Building the land", `about ${duree(17 + 83.4 * m)} each time, against half a minute for a small map`]);
  L.push(["Weight", `about ${poids(35 + 541 * m)}, before the towns and the forests`]);
  if (J.niveau)
    L.push(
      ["Graphics memory", `about ${J.lignes.find((q) => q[0] === "Graphics memory in game")[1]}, on nearly bare land`],
      ["Between two turns", "it follows the number of factions, hardly the size"],
    );
  return L;
}
/** what a map of this size asks for. niveau : 0 at ease, 1 slow to prepare, 2 larger than anything seen running. factions : how many play on it, 0 when nobody knows yet */
export function jauge(w, h, factions = 0) {
  const n = w * h,
    m = n / M,
    niveau = n > CONNU ? 2 : n > CONSEIL ? 1 : 0,
    vu = n >= 906400 && n <= VU ? "measured" : "estimated";
  return {
    hexes: n,
    niveau,
    part: Math.min(1, Math.sqrt(n / VU)),
    mot: ["At ease", "Large", "Never tried"][niveau],
    dit:
      niveau === 2
        ? "Larger than any map known to run. It may refuse to build, take hours, or crash the game."
        : n > 1440 * 970
          ? "Larger than Immortal Empires. The game holds it, but know this first:"
          : niveau === 1
            ? "The game holds it, but know this first:"
            : "The game holds this size without trouble.",
    lignes: [
      ["Weight of the pack", poids(35 + 541 * m), vu, "before compression, land only"],
      [
        "Graphics memory in game",
        `${(5.8 + 0.467 * m).toFixed(1)} GB`,
        vu,
        "on nearly bare land; forests and towns add to it",
      ],
      [
        "Between two turns",
        factions
          ? `${Math.max(2, Math.round(3.2 + 0.153 * (factions - 36)))} seconds`
          : "3 seconds with 36 factions, 40 with 280",
        factions ? "estimated" : "measured",
        factions
          ? `${factions} faction${factions > 1 ? "s" : ""} on this map; it follows the factions, hardly the size`
          : "it follows the factions, hardly the size",
      ],
    ],
    secondes: n < 2e5 ? 6 : n < 8e5 ? 30 : 60,
    creation: n < 2e5 ? "a few seconds" : n < 8e5 ? "about half a minute" : "about a minute",
  };
}
