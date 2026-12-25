// detours.js - four faults the game shows and a map hides, each found too late in a real compilation (23.12.2026) :
// a peak whose foot is on the road, trees on ground too steep for their clump, water that climbs where one river becomes another, a bridge over more than one hex of water.
import { centreDe, lacEn } from "./noyau.js";
import { grille } from "./fils.js";
const GR = 40;
/** the upper side of a model, seen from above : the highest point over each cell of a grid laid on its own box, NaN where there is nothing */
export function dessus(m, sommets, I) {
  const F = new Float32Array(sommets.buffer, sommets.byteOffset, sommets.byteLength >> 2),
    a = new Float32Array(GR * GR).fill(NaN),
    [x0, , z0] = m.lo,
    px = (m.hi[0] - x0) / GR || 1,
    pz = (m.hi[2] - z0) / GR || 1,
    met = (i, j, y) => {
      if (i < 0 || j < 0 || i >= GR || j >= GR) return;
      const k = j * GR + i;
      if (!(a[k] >= y)) a[k] = y;
    };
  for (let k = m.d; k < m.d + m.n; k += 3) {
    const [A, B, C] = [0, 1, 2].map((q) => {
        const o = I[k + q] * 5;
        return [(F[o] - x0) / px, F[o + 1], (F[o + 2] - z0) / pz];
      }),
      D = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]);
    for (const p of [A, B, C]) met(Math.min(GR - 1, p[0] | 0), Math.min(GR - 1, p[2] | 0), p[1]);
    if (Math.abs(D) < 1e-9) continue;
    for (
      let j = Math.max(0, Math.floor(Math.min(A[2], B[2], C[2])));
      j <= Math.min(GR - 1, Math.max(A[2], B[2], C[2]));
      j++
    )
      for (
        let i = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0])));
        i <= Math.min(GR - 1, Math.max(A[0], B[0], C[0]));
        i++
      ) {
        const X = i + 0.5 - C[0],
          Z = j + 0.5 - C[2],
          u = ((B[2] - C[2]) * X + (C[0] - B[0]) * Z) / D,
          v = ((C[2] - A[2]) * X + (A[0] - C[0]) * Z) / D;
        if (u >= 0 && v >= 0 && u + v <= 1) met(i, j, u * A[1] + v * B[1] + (1 - u - v) * C[1]);
      }
  }
  return a;
}
/** the same for a model of this map, kept once made. Null when the shapes are not at hand : the check then goes by the width alone */
const dessusDe = (c, n) => {
  const b = c.base,
    m = c.sc.modeles[n];
  if (!b || !m) return null;
  const D = (b.dessus ||= new Map());
  if (!D.has(n) && b.sommets && b.indices) D.set(n, dessus(m, b.sommets, b.indices));
  return D.get(n) || null;
};
/** where a mountain stands out of the ground over a road : { x, z, de }, or null when all it has there is buried. The game lays a mountain over the land like a cloth : each of its points stands on the ground under that point, not on the ground at its middle */
function sort(c, i, a, S, seuil = 0.05) {
  const m = c.sc.modeles[i.m],
    M = i.M,
    px = (m.hi[0] - m.lo[0]) / GR,
    pz = (m.hi[2] - m.lo[2]) / GR;
  let o = null;
  for (let j = 0; j < GR; j++)
    for (let e = 0; e < GR; e++) {
      const y = a[j * GR + e];
      if (y !== y) continue;
      const x = m.lo[0] + (e + 0.5) * px,
        z = m.lo[2] + (j + 0.5) * pz,
        X = x * M[0] + y * M[3] + z * M[6] + i.p[0],
        Z = x * M[2] + y * M[5] + z * M[8] + i.p[2];
      if (X < 0 || Z < 0 || X >= c.LX || Z >= c.LZ) continue;
      if (!c.val("R", X, Z)) {
        const [q, l] = c.hex(X, Z);
        let pres = false;
        for (let v = -1; v <= 1 && !pres; v++)
          for (let u = -1; u <= 1 && !pres; u++)
            if (S.has((l + v) * c.W + q + u)) {
              const [cx, cz] = centreDe(c, q + u, l + v);
              pres = Math.hypot(cx - X, cz - Z) < 0.25;
            }
        if (!pres) continue;
      }
      const de = x * M[1] + y * M[4] + z * M[7] + i.p[1];
      if (de > seuil && (!o || de > o.de)) o = { x: X, z: Z, de };
    }
  return o;
}
/** the peaks whose foot comes within `marge` of a road and shows above the ground there : { i, x, z } where it is worst */
export function picsSurRoute(c, S, marge = 0.25) {
  const P = [...S].map((k) => centreDe(c, k % c.W, (k / c.W) | 0)),
    o = [];
  for (const i of c.inst.values()) {
    if (i.fixe || i.s !== "mont") continue;
    const r = c.rayon(i) + marge;
    let d = 99,
      p = null;
    for (const q of P) {
      if (Math.abs(q[0] - i.p[0]) > r || Math.abs(q[1] - i.p[2]) > r) continue;
      const e = Math.hypot(q[0] - i.p[0], q[1] - i.p[2]);
      if (e < d) {
        d = e;
        p = q;
      }
    }
    if (!p || d >= r) continue;
    const a = dessusDe(c, i.m);
    if (!a) {
      o.push({ i, x: p[0], z: p[1] });
      continue;
    }
    const q = sort(c, i, a, S);
    if (q) o.push({ i, ...q });
  }
  return o;
}
/** how much smaller a mountain must be to leave the road alone : a factor, or null when even half its size is in the way */
function rapetisse(c, i, S) {
  if (i.t?.lock) return null;
  const a = dessusDe(c, i.m);
  if (!a) return null;
  for (const g of [0.9, 0.8, 0.7, 0.6, 0.5]) if (!sort(c, { ...i, M: i.M.map((v) => v * g) }, a, S)) return g;
  return null;
}
/** trees whose ground climbs more than `haut` from one side of the clump to the other, gathered place by place */
export function arbresRaides(c, haut = 0.6, r = 0.4) {
  const G = new Map();
  for (const a of c.arb) {
    if (a.mort) continue;
    let lo = 1e9,
      hi = -1e9;
    for (let k = 0; k < 8; k++) {
      const y = c.haut(a.x + r * Math.cos(k * 0.7854), a.z + r * Math.sin(k * 0.7854));
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
    if (hi - lo <= haut) continue;
    const k = Math.floor(a.x / 5) + ":" + Math.floor(a.z / 5),
      g = G.get(k);
    if (g) {
      g.n++;
      if (hi - lo > g.de) Object.assign(g, { de: hi - lo, x: a.x, z: a.z });
    } else G.set(k, { n: 1, de: hi - lo, x: a.x, z: a.z });
  }
  return [...G.values()].sort((a, b) => b.n - a.n);
}
/** where a river ends in another whose water stands higher : { r, s, x, z, de } */
export function jonctionsQuiMontent(c, seuil = 0.15) {
  const o = [];
  for (const r of c.eau) {
    const n = r.x.length - 1;
    if (n < 1) continue;
    const b = r.y[n] <= r.y[0] ? n : 0,
      x = r.x[b],
      z = r.z[b];
    let m = null;
    for (const s of c.eau) {
      if (s === r) continue;
      for (let k = 0; k < s.x.length; k++) {
        const d = Math.hypot(s.x[k] - x, s.z[k] - z);
        if (d < s.demi[k] + 0.3 && (!m || d < m.d)) m = { d, s, de: s.y[k] - r.y[b] };
      }
    }
    if (m && m.de > seuil) o.push({ r, s: m.s, x, z, de: m.de });
  }
  return o;
}
/** crossings where the road has two hexes of river or more under it. Rivers that ships sail have their own rule */
export function pontsLongs(c, S) {
  const eau = new Set(
    [...S].filter((k) => {
      const v = c.val("T", ...centreDe(c, k % c.W, (k / c.W) | 0));
      return v === c.cl.riviere || v === c.cl.riviere_infranchissable;
    }),
  );
  return grille(c.W, c.H)
    .morceaux(eau)
    .map((g) => [...g])
    .filter((g) => g.length > 1)
    .map((g) => {
      const [x, z] = centreDe(c, g[0] % c.W, (g[0] / c.W) | 0);
      return { n: g.length, x, z };
    });
}
/** the rivers whose water goes nowhere : their low end meets neither the sea, a lake, a marsh, another river nor the edge of the map. On flat ground the water does not say which end is the low one : an end that arrives is enough, the other is its spring */
export function sansFin(c) {
  const bas = (r) => {
    let m = 0;
    for (let i = 1; i < r.y.length; i++) if (r.y[i] < r.y[m]) m = i;
    return m;
  }; // two springs that run down to one river between them : the lowest point is what must arrive
  const eaux = new Set(
      ["mer", "lac", "ether", "fleuve_navigable", "marais"].map((n) => c.cl[n]).filter((v) => v != null),
    ),
    o = [];
  for (const r of c.eau) {
    const n = r.x.length - 1;
    if (n < 2) continue;
    const arrive = (e) => {
        const x = r.x[e],
          z = r.z[e];
        if (Math.min(x, z, c.LX - x, c.LZ - z) < 1.6) return true;
        let bon = lacEn(c, x, z) != null;
        for (let k = 0; k < 72 && !bon; k++) {
          const a = (k * Math.PI) / 12,
            d = [0.5, 1, 1.6][(k / 24) | 0];
          bon =
            eaux.has(c.val("T", x + d * Math.cos(a), z + d * Math.sin(a))) ||
            lacEn(c, x + d * Math.cos(a), z + d * Math.sin(a)) != null;
        }
        if (!bon)
          bon = c.eau.some(
            (s) => s !== r && s.x.some((X, i) => Math.hypot(X - x, s.z[i] - z) < (s.demi[i] || 0.5) + 1),
          );
        return bon;
      },
      e = r.y[n] <= r.y[0] ? n : 0;
    if (!arrive(e) && !(Math.abs(r.y[n] - r.y[0]) < 0.05 && arrive(n - e)) && !arrive(bas(r)))
      o.push({ r, x: r.x[e], z: r.z[e] });
  }
  return o;
}
/** the shortest honest way from the low end of a river to water or to the edge of the map : never uphill by more than `monte`, never through a town, a mountain or closed ground. -> the gesture that leads it there, or null when the author has to choose */
export function achemine(c, r, x, z, loin = 26, monte = 0.5) {
  const n = r.x.length - 1,
    bout = Math.hypot(r.x[n] - x, r.z[n] - z) < Math.hypot(r.x[0] - x, r.z[0] - z) ? n : 0;
  if (Math.hypot(r.x[bout] - x, r.z[bout] - z) > 0.01 || r.y[bout] > r.y[n - bout] + 0.01) return null; // the low point is not an end : two springs, nothing to prolong
  const y = r.y[bout],
    pas = bout ? -1 : 1;
  let k = bout;
  while (k + pas >= 0 && k + pas <= n && Math.hypot(r.x[k] - x, r.z[k] - z) < 1.2) k += pas;
  if (Math.abs(k - bout) < 2) k = bout + 2 * pas;
  if (k < 0 || k > n) return null;
  const E = c.cl,
    eaux = new Set(["mer", "lac", "ether", "fleuve_navigable"].map((q) => E[q]).filter((v) => v != null)),
    clos = new Set(
      Object.keys(E)
        .filter((q) => /infranchissable|montagne|falaise|gouffre/.test(q) && !/riviere/.test(q))
        .map((q) => E[q]),
    ),
    dx = x - r.x[k],
    dz = z - r.z[k],
    l = Math.hypot(dx, dz) || 1;
  const V = c.villes.filter((v) => Math.hypot(v.x - x, v.z - z) < loin + 4),
    M = [...c.inst.values()].filter((i) => i.s === "mont" && Math.hypot(i.p[0] - x, i.p[2] - z) < loin + 8),
    A = c.eau
      .filter((s) => s !== r)
      .flatMap((s) => s.x.map((X, i) => [X, s.z[i], s.y[i], s.demi[i] || 0.5]))
      .filter((q) => Math.hypot(q[0] - x, q[1] - z) < loin + 1),
    L = [];
  for (let a = 0; a < 72; a++) {
    const u = Math.cos((a * Math.PI) / 36),
      v = Math.sin((a * Math.PI) / 36),
      droit = (u * dx + v * dz) / l;
    if (droit < -0.35) continue;
    let haut = 0; // a river does not turn back on itself
    for (let d = 0.4; d <= loin; d += 0.4) {
      const X = x + u * d,
        Z = z + v * d;
      if (X < 0.1 || Z < 0.1 || X > c.LX - 0.1 || Z > c.LZ - 0.1) {
        const p = [Math.min(Math.max(X, 0.1), c.LX - 0.1), Math.min(Math.max(Z, 0.1), c.LZ - 0.1)];
        note(p, d);
        break;
      }
      const t = c.val("T", X, Z);
      if (eaux.has(t) || lacEn(c, X, Z) != null) {
        note([X + u * 0.8, Z + v * 0.8], d);
        break;
      }
      const q = A.find((q) => Math.hypot(q[0] - X, q[1] - Z) < q[3] + 0.2);
      if (q) {
        if (q[2] <= y + 0.12) note([q[0], q[1]], d);
        break;
      }
      if (
        clos.has(t) ||
        V.some((w) => Math.hypot(w.x - X, w.z - Z) < 2.6) ||
        M.some((i) => Math.hypot(i.p[0] - X, i.p[2] - Z) < c.rayon(i) * 0.7)
      )
        break;
      haut = Math.max(haut, c.haut(X, Z) - y);
      if (haut > monte + 0.14) break;
    }
    function note(p, d) {
      const prix = d * (1 + 0.5 * (1 - droit)) + 6 * Math.max(0, haut - 0.14);
      L.push({ prix, p, d });
    }
  }
  // it leaves in the direction it came with, then bends towards the water : the bend too stays clear of the towns
  const trait = ({ p, d }) => [
      [r.x[k], r.z[k]],
      ...(d > 2.5 ? [[x + (dx / l) * 0.28 * d, z + (dz / l) * 0.28 * d]] : []),
      p,
    ],
    large = (r.demi[bout] || 0.5) + 2,
    loinDe = (P, w) => {
      let m = 99;
      for (let i = 1; i < P.length; i++)
        for (let t = 0; t <= 1; t += 0.05)
          m = Math.min(
            m,
            Math.hypot(
              P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t - w.x,
              P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t - w.z,
            ),
          );
      return m;
    };
  const mieux = L.sort((a, b) => a.prix - b.prix).find((q) => {
    const P = trait(q);
    return P.every(([X, Z]) => X >= 0 && Z >= 0 && X <= c.LX && Z <= c.LZ) && V.every((w) => loinDe(P, w) > large);
  });
  if (!mieux) return null;
  return {
    op: "bend",
    follow: true,
    join: true,
    target: r.id,
    end: "mouth",
    points: trait(mieux).map((p) => p.map((w) => +w.toFixed(3))),
  };
}
export function alertesDetours(c, dit, S) {
  for (const { r, x, z } of sansFin(c))
    dit(
      "river_end",
      2,
      x,
      z,
      `${r.nom || "A river"} stops on dry land: lead it to the sea, to a lake, to another river or to the edge of the map`,
      achemine(c, r, x, z),
    );
  for (const { i, x, z } of picsSurRoute(c, S)) {
    const g = rapetisse(c, i, S);
    dit(
      "peak_road",
      2,
      x,
      z,
      "The foot of a mountain reaches the road here: move the mountain back, or make it smaller",
      g && { op: "move", target: i.id, grow: g },
    );
  }
  for (const g of arbresRaides(c)
    .filter((g) => g.n > 2)
    .slice(0, 8))
    dit(
      "tree_slope",
      1,
      g.x,
      g.z,
      `${g.n} clumps of trees stand on a slope too steep for them: some will hang in the air. Wipe them off with the forest brush, or soften the ground`,
    );
  for (const { r, s, x, z, de } of jonctionsQuiMontent(c))
    dit(
      "river_join",
      2,
      x,
      z,
      `The water climbs ${de.toFixed(1)} units where ${r.nom || "a river"} meets ${s.nom || "the next one"}: bring both to the same height`,
    );
  for (const p of pontsLongs(c, S))
    dit(
      "bridge_long",
      2,
      p.x,
      p.z,
      `This road crosses ${p.n} hexes of river: the game lays its bridge over one. Cross where the river is narrow, or straight across it`,
    );
}
