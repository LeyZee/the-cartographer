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
    const large = Math.max(7, 0.15 * t);
    return (x, z) => {
      const k = 0.8 * br((x / t) * 4.2, (z / t) * 4.2, 81) + 0.3 * br((x / t) * 13, (z / t) * 13, 82);
      let d = 9;
      for (const c of bords)
        d = Math.min(d, (c === "w" ? x : c === "e" ? LX - x : c === "s" ? z : LZ - z) - large * (1 + k));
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
