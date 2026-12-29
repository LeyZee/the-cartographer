// painted.js - what a hand laid over the land and that no picture of an export can give back : the tint, the snow, the rules of the land, the lights, the sheet of the campaign, the map of each siege.
// It goes out in one small file, painted.json, beside the other pictures, and comes back with them : a map opened again from its export keeps its paint. The layers are squeezed (zlib, then base 64) ; nothing else reads them.
import { COUCHES } from "./rules.js";
import { NEUTRE } from "./teinte.js";
const vides = () => ({ K: NEUTRE, ...Object.fromEntries(Object.values(COUCHES).map((q) => [q.k, q.L ? 0 : 128])) }),
  parHex = (k) => Object.values(COUCHES).some((q) => q.k === k && q.L),
  SOIT = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
/** what goes out. serre : bytes -> text */
export function peinture(c, serre) {
  const VIDE = vides(),
    layers = {};
  for (const k in VIDE) {
    const q = c.C[k];
    if (q && q.a.some((v) => v !== VIDE[k]))
      layers[k] = { w: q.w, h: q.h, data: serre(new Uint8Array(q.a.buffer, q.a.byteOffset, q.a.byteLength)) };
  }
  const { picture, ...campaign } = c.campagne || {},
    sieges = Object.fromEntries(c.villes.filter((v) => v.siege).map((v) => [v.nom, v.siege])),
    lights = Object.fromEntries(c.regions.filter((r) => r.light).map((r) => [r.id, r.light])); // the picture of the sheet is a file of its own, it stays behind
  return { hexes: [c.W, c.H], layers, campaign, sieges, lights };
}
/** what came back, ready for Carte ; null when it was made for another size. ouvre : text -> bytes, now or later */
export async function lisPeinture(j, [W, H], ouvre) {
  if (j?.hexes?.[0] !== W || j.hexes[1] !== H) return null;
  const VIDE = vides(),
    L = {};
  for (const [k, q] of Object.entries(SOIT(j.layers))) {
    if (!Object.hasOwn(VIDE, k) || q.w % W || q.h % H || (parHex(k) && q.w !== W)) continue;
    const b = await ouvre(q.data),
      n = q.w * q.h;
    if (b.length !== n * (k === "K" ? 4 : 1)) continue;
    L[k] = { a: k === "K" ? new Uint32Array(b.slice().buffer) : b, w: q.w, h: q.h, ...(parHex(k) ? { hex: 1 } : {}) };
  }
  return { layers: L, campaign: SOIT(j.campaign), sieges: SOIT(j.sieges), lights: SOIT(j.lights) };
}
/** laid on a map that has just been made */
export function depeint(c, p) {
  if (!p) return;
  for (const k in p.layers) c.C[k] = { ...p.layers[k], a: p.layers[k].a.slice() };
  c.campagne = structuredClone(p.campaign);
  c.villes = c.villes.map((v) => (p.sieges[v.nom] ? { ...v, siege: p.sieges[v.nom] } : v));
  c.regions = c.regions.map((r) => (p.lights[r.id] ? { ...r, light: p.lights[r.id] } : r));
}
