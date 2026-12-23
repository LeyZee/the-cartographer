// marches.js - march times that move under the hand : the towns a gesture stands between, and the turns from one to the other, before and now.
import { HEX_U, POINTS_PAR_TOUR, marche, terrainDeMarche } from "./noyau.js";
/** the pairs of towns whose way goes, or could go, through this place : [town, town], the closest first */
export function entre(c, x, z, n = 3) {
  const V = c.villes
      .map((v) => [Math.hypot(v.x - x, v.z - z), v])
      .sort((a, b) => a[0] - b[0])
      .slice(0, 7),
    o = [];
  for (let i = 0; i < V.length; i++)
    for (let j = i + 1; j < V.length; j++) {
      const [a, A] = V[i],
        [b, B] = V[j],
        d = Math.hypot(A.x - B.x, A.z - B.z);
      if (d > 5 * HEX_U && a + b < 1.5 * d) o.push([((a + b) * (a + b)) / d, A, B]);
    }
  return o
    .sort((a, b) => a[0] - b[0])
    .slice(0, n)
    .map((q) => q.slice(1));
}
/** the turns between each pair, null when no way is open. P : a road not built yet, taken as if it stood */
export function temps(c, paires, P, m = terrainDeMarche(c)) {
  const g = new Map();
  if (P)
    for (let i = 1; i < P.length; i++) {
      const [a, b] = P[i - 1],
        [x, z] = P[i],
        n = Math.ceil(Math.hypot(x - a, z - b) / (0.35 * m.kx)) || 1;
      for (let k = 0; k <= n; k++) {
        const j = m.ou(a + ((x - a) * k) / n, b + ((z - b) * k) / n);
        m.cout[j] = 80;
        m.gue[j] = 0;
      }
    }
  paires.forEach(([a, b], i) => {
    const l = g.get(a) || [];
    l.push([b, i]);
    g.set(a, l);
  });
  const o = [];
  for (const [a, l] of g) {
    const fin = (Math.max(...l.map(([b]) => Math.hypot(a.x - b.x, a.z - b.z))) / HEX_U) * 80 * 5 + 5 * POINTS_PAR_TOUR,
      r = marche(
        m,
        a.x,
        a.z,
        l.map((q) => q[0]),
        fin,
      );
    for (const [b, i] of l) {
      const t = r.tours(b.x, b.z);
      o[i] = Number.isFinite(t) ? t : null;
    }
  }
  return o;
}
const t1 = (t) => (t == null ? "no way" : t.toFixed(1) + (t.toFixed(1) === "1.0" ? " turn" : " turns"));
/** what has changed, in words : a longer march and a shorter one do not look the same. tous : also what has not moved */
export function ecarts(paires, avant, apres, tous = false) {
  return paires
    .map(([a, b], i) => {
      const x = avant[i],
        y = apres[i],
        d = x == null || y == null ? (x === y ? 0 : y == null ? 99 : -99) : y - x;
      return {
        from: a.en,
        to: b.en,
        before: x,
        after: y,
        change: d,
        text: Math.abs(d) < 0.05 ? t1(y) : `${x == null ? "no way" : x.toFixed(1)} \u2192 ${t1(y)}`,
      };
    })
    .filter((q) => tous || Math.abs(q.change) >= 0.05);
}
