// depart.js - where a new map is land and where it is sea. The window draws it before the map exists, the server builds the map from it : one calculation, so what is shown is what is made.
import { bruit, hasard } from "./noyau.js";
export const UX = 0.666325,
  UZ = (UX * 2) / Math.sqrt(3);
/** every name gives another ground */
export function hasardDe(nom) {
  const g = hasard(nom);
  return { dx: g() * 900, dz: g() * 900 };
}
/** how far inside the land, below 0 the sea. x east, z north. bords : any of n, e, s, w, the sides where the sea lies. The coast is broken by three sizes of noise, never a circle */
export function terreDe(nom, W, H, depart, bords = "") {
  const LX = W * UX,
    LZ = H * UZ,
    { dx, dz } = hasardDe(nom),
    br = (x, z, q) => bruit(x + dx, z + dz, q),
    t = Math.min(LX, LZ);
  if (bords) {
    const ampleur = Math.max(7, 0.15 * t),
      large = Math.max(ampleur, Math.min(13, 0.2 * t)); // wide enough for a harbour to stand clear of the storm the game lays along the edge
    return (x, z) => {
      const k = 0.8 * br((x / t) * 4.2, (z / t) * 4.2, 81) + 0.3 * br((x / t) * 13, (z / t) * 13, 82);
      let d = 9;
      for (const c of bords)
        d = Math.min(d, (c === "w" ? x : c === "e" ? LX - x : c === "s" ? z : LZ - z) - large - ampleur * k);
      return d + 0.55 * br(x / 1.6, z / 1.6, 83);
    };
  }
  if (depart === "sea") return () => -9;
  if (depart !== "island") return () => 9;
  return (x, z) => {
    const a = (x / LX - 0.5) * 2,
      b = (z / LZ - 0.5) * 2;
    return (
      (0.7 -
        Math.hypot(a, b) +
        0.3 * br((x / t) * 5.5, (z / t) * 5.5, 81) +
        0.13 * br((x / t) * 14, (z / t) * 14, 82)) *
        t *
        0.5 +
      0.55 * br(x / 1.6, z / 1.6, 83) +
      Math.min(0, Math.min(x, z, LX - x, LZ - z) - 3) * 9
    );
  };
}
/** the land of a new map, as the window shows it and as the server makes it */
export const coteDe = (nom, W, H, depart, bords = "") => {
  const t = terreDe(nom, W, H, depart, bords);
  return depart === "island" || (depart === "land" && bords) ? sansPointes(t, W, H) : t;
};
/** the same land, without its points one hex thin : the game leaves a square hole in the shore there (see pointes in cotes.js). The sea takes them, one after the other */
export function sansPointes(terre, W, H) {
  const g = new Uint8Array(W * H),
    centre = (q, l) => [(q + 0.5) * UX, (H - l - (q & 1 ? 0 : 0.5)) * UZ],
    prises = new Map();
  for (let l = 0; l < H; l++)
    for (let q = 0; q < W; q++)
      g[l * W + q] =
        terre(((q * 4 + 2.5) / 4) * UX, (H - (Math.min(H * 4 - 1, l * 4 + (q & 1 ? 0 : 2)) + 0.5) / 4) * UZ) < 0
          ? 1
          : 0; // read where the checks read it : classeP, in regions.js
  const autour = (q, l) => {
      const h = q % 2 ? -1 : 0;
      return [
        [q, l - 1],
        [q + 1, l + h],
        [q + 1, l + h + 1],
        [q, l + 1],
        [q - 1, l + h + 1],
        [q - 1, l + h],
      ];
    },
    dans = ([q, l]) => q >= 0 && l >= 0 && q < W && l < H,
    mer = (p) => dans(p) && g[p[1] * W + p[0]] === 1;
  const mince = (q, l) => {
    if (g[l * W + q]) return false;
    const m = autour(q, l).map(mer);
    return m.filter(Boolean).length > 3 || m.filter((v, i) => v && !m[(i + 5) % 6]).length > 1;
  };
  const file = [];
  for (let l = 0; l < H; l++) for (let q = 0; q < W; q++) if (mince(q, l)) file.push([q, l]);
  while (file.length) {
    const [q, l] = file.pop();
    if (!mince(q, l)) continue;
    g[l * W + q] = 1;
    prises.set(l * W + q, centre(q, l));
    for (const p of autour(q, l)) if (dans(p)) file.push(p);
  }
  if (!prises.size) return terre;
  const R = UX * 0.72; // a little more than the hex itself : no crumb of land is left at its corners
  return (x, z) => {
    let d = terre(x, z);
    if (d < -R) return d;
    const q = Math.floor(x / UX),
      l = Math.floor(H - z / UZ);
    for (let j = l - 1; j < l + 3; j++)
      for (let i = q - 1; i < q + 2; i++) {
        const p = prises.get(j * W + i);
        if (p && i >= 0 && i < W) d = Math.min(d, Math.hypot(x - p[0], z - p[1]) - R);
      }
    return d;
  };
}
