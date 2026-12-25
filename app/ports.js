// ports.js - a harbour : 16 hexes of dry land and 3 hexes of quay side by side on the outer ring, two of them in the water and one on the beach.
// So are 258 of the 264 harbours of the two great maps of the game. Two hexes the ships reach already, never dug for it ; the few others that are wet are filled by the ground of the town.
import { autour, caseP, classeP, lieuP } from "./regions.js";
/** how far from the place asked a quay is looked for, how much water may be filled, how much must stay free in front, and the least water a ship is worth building for */
export const LOIN = 8,
  COMBLE = 4,
  DEVANT = 3,
  LARGE = 60;
const navigue = (c) => new Set([c.cl.mer, c.cl.fleuve_navigable].filter((v) => v != null)),
  autreEau = (c) => new Set([c.cl.riviere, c.cl.riviere_infranchissable, c.cl.lac].filter((v) => v != null));
/** the 19 hexes of a town : its middle, the 6 around, then the 12 of the outer ring in the order one walks them. null when it leaves the map */
export function disque19(c, k) {
  const un = [...autour(c, k)];
  if (un.length !== 6) return null;
  const s = new Set([k, ...un]),
    r = new Set();
  for (const j of un) {
    const v = autour(c, j);
    if (v.length !== 6) return null;
    for (const q of v) if (!s.has(q)) r.add(q);
  }
  if (r.size !== 12) return null;
  const O = [...r],
    o = [O[0]];
  r.delete(O[0]);
  while (r.size) {
    const v = autour(c, o.at(-1)).find((q) => r.has(q));
    if (v == null) return null;
    r.delete(v);
    o.push(v);
  }
  return { k, un, anneau: o };
}
const morceaux = (l) => {
  const s = new Set(l.k);
  let n = 0;
  for (const d of l.k) {
    if (!s.has(d)) continue;
    n++;
    s.delete(d);
    const p = [d];
    while (p.length)
      for (const j of autour(l.c, p.pop()))
        if (s.has(j)) {
          s.delete(j);
          p.push(j);
        }
  }
  return n;
};
/** the best quay of a town whose middle is the hex k, or null. { k, x, z, eau: the two hexes in the water, plage, comble: the hexes to fill, cap: where it looks, prix } */
export function quaiIci(c, k, N = navigue(c), A = autreEau(c)) {
  const D = disque19(c, k);
  if (!D || N.has(classeP(c, k))) return null;
  const tout = [k, ...D.un, ...D.anneau],
    T = tout.map((j) => classeP(c, j));
  if (T.some((v) => A.has(v)) || D.un.some((j) => N.has(classeP(c, j)))) return null;
  const m = D.anneau.map((j) => N.has(classeP(c, j))),
    nb = m.filter(Boolean).length;
  if (nb < 2 || nb - 2 > COMBLE) return null;
  const dur = T.filter((v) => v === c.cl.infranchissable).length,
    dans = new Set(tout),
    [x, z] = lieuP(c, k);
  let mieux = null;
  for (let i = 0; i < 12; i++)
    for (const s of [1, 11]) {
      // the pair, then the beach on one side of it or on the other
      const a = i,
        b = (i + s) % 12,
        p = (i + 2 * s) % 12;
      if (!m[a] || !m[b]) continue;
      const eau = [D.anneau[a], D.anneau[b]],
        comble = D.anneau.filter((j, q) => m[q] && q !== a && q !== b),
        libre = new Set(eau.flatMap((j) => [...autour(c, j)]).filter((j) => !dans.has(j) && N.has(classeP(c, j))));
      if (libre.size < DEVANT) continue;
      const prix = comble.length + dur * 0.5 + (m[p] ? 0.4 : 0) - 0.2 * Math.min(6, libre.size);
      if (mieux && mieux.prix <= prix) continue;
      const [X, Z] = eau.map((j) => lieuP(c, j)).reduce((u, v) => [u[0] + v[0] / 2, u[1] + v[1] / 2], [0, 0]);
      mieux = { k, x, z, eau, plage: D.anneau[p], comble, libre: libre.size, cap: Math.atan2(X - x, Z - z), prix };
    }
  if (!mieux) return null;
  const v = new Set([k]);
  let f = [k];
  for (let q = 0; q < 6; q++) {
    const g = [];
    for (const j of f)
      for (const n of autour(c, j))
        if (!v.has(n)) {
          v.add(n);
          g.push(n);
        }
    f = g;
  }
  const avant = [...v].filter((j) => N.has(classeP(c, j))),
    s = new Set(mieux.comble);
  if (s.size && morceaux({ c, k: avant.filter((j) => !s.has(j)) }) > morceaux({ c, k: avant })) return null; // what is filled must not cut the way of the ships
  const vu = new Set([mieux.eau[0]]),
    F = [mieux.eau[0]];
  for (let q = 0; q < F.length && F.length < LARGE; q++)
    for (const j of autour(c, F[q]))
      if (!vu.has(j) && N.has(classeP(c, j)) && !s.has(j)) {
        vu.add(j);
        F.push(j);
      }
  if (F.length < LARGE) return null; // a pond is no place for ships
  mieux.fleuve = classeP(c, mieux.eau[0]) !== c.cl.mer;
  return mieux;
}
/** the best quay near a place : not too far, little to fill, a town not too high above the water, no other town in the way */
export function quaiProche(c, x, z, sauf, loin = LOIN) {
  const k0 = caseP(c, x, z);
  if (k0 < 0) return null;
  const N = navigue(c),
    A = autreEau(c),
    vu = new Set([k0]);
  let f = [k0],
    mieux = null;
  for (let r = 0; r <= loin; r++) {
    for (const k of f) {
      const q = quaiIci(c, k, N, A);
      if (!q || c.villes.some((v) => v.nom !== sauf && Math.hypot(v.x - q.x, v.z - q.z) < 4.2)) continue;
      const [ex, ez] = lieuP(c, q.eau[0]),
        haut = c.haut(q.x, q.z) - c.haut(ex, ez),
        prix = q.prix + r * 1.1 + Math.max(0, haut - 0.7) * 3;
      if (!mieux || prix < mieux.total) mieux = { ...q, total: prix, loin: r };
    }
    if (mieux && r * 1.1 - 1.2 > mieux.total) break;
    const g = [];
    for (const k of f)
      for (const j of autour(c, k))
        if (!vu.has(j)) {
          vu.add(j);
          g.push(j);
        }
    f = g;
  }
  return mieux;
}
/** what is wrong with a harbour as the map stands now, or null */
export function malPose(c, v) {
  const N = navigue(c),
    h = ([q, l]) => l * c.W + q,
    k = caseP(c, v.x, v.z),
    D = k < 0 ? null : disque19(c, k);
  if (!D) return "stands too near the rim of the map";
  const P = v.port.hex.map(h),
    eau = P.slice(0, 2),
    dans = new Set([k, ...D.un, ...D.anneau]);
  if (P.some((j) => !D.anneau.includes(j))) return "has left its quay";
  if (eau.some((j) => !N.has(classeP(c, j)))) return "has no water at its quay any more";
  if ([...dans].some((j) => !eau.includes(j) && (N.has(classeP(c, j)) || autreEau(c).has(classeP(c, j)))))
    return "has water under its houses";
  if (new Set(eau.flatMap((j) => [...autour(c, j)]).filter((j) => !dans.has(j) && N.has(classeP(c, j)))).size < DEVANT)
    return "leaves no room for a fleet in front of its quay";
  return null;
}
/** how the game writes the harbour of each of its towns : the end of the name, its level, stays. Read in its table of settlements */
const PORTS = [
  ["bretonnia_major_level_", "bretonnia_port_major_level_"],
  ["bretonnia_minor_level_", "bretonnia_port_minor_level_"],
  ["empire_town_", "empire_port_major_"],
  ["empire_minor_", "empire_port_"],
  ["dwarf_major_", "dwarf_port_major_"],
  ["dwarf_minor_", "dwarf_port_minor_"],
  ["greenskins_major_settlement_", "greenskins_port_major_"],
  ["greenskins_minor_settlement_", "greenskins_port_minor_"],
  ["vampire_major_level_", "vampire_port_major_"],
  ["vampire_minor_level_", "vampire_minor_port_"],
  ["norsca_minor_", "norsca_minor_port_"],
  ["tmb_major_", "tmb_major_port_"],
  ["tmb_minor_", "tmb_minor_port_"],
  ["tmb_blackpyramid_", "tmb_major_port_"],
  ["tmb_settra_", "tmb_major_port_"],
  ["ksl_ice_palace_", "ksl_port_major_"],
  ["chs_major_nurgle_garden_", "chs_major_nurgle_garden_port_"],
  ["chs_minor_nurgle_garden_", "chs_minor_nurgle_garden_port_"],
  ["pro_norsca_minor_", "norsca_minor_port_"],
  ["human_settlement_ruin", "human_settlement_port_ruin"],
  ...["ksl", "cth", "hef", "def", "lzd", "ogr", "chs"].flatMap((p) =>
    ["major_", "minor_"].map((r) => [`${p}_${r}`, `${p}_port_${r}`]),
  ),
];
/** the model of a town turned into its harbour, or null when its people has none ; a harbour stays what it is */
export const estPort = (m) => /_port_|_port$/.test(m || "");
export const modeleDePort = (m) => {
  if (estPort(m)) return m;
  const p = PORTS.find(
    ([a]) => (m || "").startsWith(a) && (a.endsWith("ruin") || /^(?:[a-z]{3}_)?\d+$/.test(m.slice(a.length))),
  );
  return p ? p[1] + m.slice(p[0].length) : null;
};
