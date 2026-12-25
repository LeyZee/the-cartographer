// adapte.js - the land answers what one does to it : a river keeps its bed when the ground moves around it. The same work in the window, on the server and in what is exported.
// It is worked out dab by dab from the map as it stands, so that a stroke replayed gives the same land to the bit ; undo gives everything back.
import { borne, bruit, DU, lacEn, lisse } from "./noyau.js";
export const MARCHE = 0.6,
  GORGE = 3.2; // deeper than this between its two walls, nobody believes in the river any more
const lits = (c) => [c.cl.riviere, c.cl.riviere_infranchissable, c.cl.fleuve_navigable],
  retenue = (c, x, z) => [c.cl.lac, c.cl.mer].includes(c.val("T", x, z)),
  monteE = (e) => e.y.at(-1) > e.y[0] + 0.01;
const norme = (e, i) => {
  const p = Math.max(i - 1, 0),
    q = Math.min(i + 1, e.x.length - 1),
    dx = e.x[q] - e.x[p],
    dz = e.z[q] - e.z[p],
    l = Math.hypot(dx, dz) || 1;
  return [-dz / l, dx / l];
};
/** a river end that lies in the bed of another one : { r, k, y }. The tie is a fact of the map, nothing has to be remembered */
export function prise(c, x, z, sauf, marge = 0.35) {
  let m = marge,
    o = null;
  for (const r of c.eau) {
    if (r.id === sauf) continue;
    for (let i = 0; i < r.x.length; i++) {
      const d = Math.hypot(r.x[i] - x, r.z[i] - z) - r.demi[i];
      if (d < m) {
        m = d;
        o = { r, k: i, y: r.y[i] };
      }
    }
  }
  return o;
}
/** the beds under a brush, before it presses : what the ground does there tells the water what to do. rec.lits : how high every bed stood when the water last answered */
export function releve(c, x, z, r) {
  const B = (c.rec.lits ||= new Map());
  let n = 0;
  for (const e of c.eau) {
    let g = B.get(e.id);
    if (!g || g.h.length !== e.x.length) B.set(e.id, (g = { h: e.x.map((x, i) => c.haut(x, e.z[i])), a: 1e9, b: -1 }));
    for (let i = 0; i < e.x.length; i++) {
      const R = r + e.demi[i] + 0.3,
        dx = e.x[i] - x,
        dz = e.z[i] - z;
      if (dx * dx + dz * dz > R * R) continue;
      n++;
      if (i < g.a) g.a = i;
      if (i > g.b) g.b = i;
    }
  }
  return n;
}
/** every few dabs, and once more when the hand is lifted : the same count in the window and on the server */
const PAR = 6;
export function repond(c, fin) {
  const l = c.rec.lits;
  if (!l || (!fin && (c.rec.dabs = (c.rec.dabs || 0) + 1) % PAR)) return;
  const G = [];
  for (const [id, g] of l) if (g.b >= 0) G.push({ id, a: g.a, b: g.b, h: g.h.slice(g.a, g.b + 1) });
  if (!G.length) return;
  adapte(c, G);
  for (const e of c.eau) l.set(e.id, { h: e.x.map((x, i) => c.haut(x, e.z[i])), a: 1e9, b: -1 });
}
/** the bed and its walls between two places of a river. Bounds only, never a blend : done twice, it changes nothing more */
function creuse(c, e, i0, i1) {
  const a = Math.max(0, i0 - 2),
    b = Math.min(e.x.length - 1, i1 + 2),
    P = [];
  for (let i = a; i <= b; i++) P.push([e.x[i], e.z[i]]);
  if (P.length < 2) return;
  const H = c.C.H.a,
    L = lits(c),
    m = Math.max(...e.demi.slice(a, b + 1)),
    e_ = c.cl;
  c.long("H", P, m + 4, (i, d, t, x, z) => {
    const k = a + borne(Math.round(t), 0, P.length - 1),
      q = e.demi[k],
      y = e.y[k],
      u = d - q,
      v = c.val("T", x, z);
    if (v === e_.lac || v === e_.mer) return;
    if (u < 0) {
      const f = y + 0.14 - (0.3 + 0.5 * Math.min(q, 0.6)) * (1 - lisse((d - q * 0.55) / (q * 0.65)));
      H[i] = borne(H[i], y - 1.2, f);
      return;
    }
    const haut =
      y +
      0.14 +
      Math.max(0, u - 0.12) * 1.45 * (1 + 0.3 * bruit((x - DU[0]) / 1.3, (z - DU[1]) / 1.3, 61)) +
      (u > 2.8 ? (u - 2.8) * 9 : 0);
    if (H[i] > haut) H[i] = haut;
    else if (u < 1.6 && t > 0.02 && t < P.length - 1.02 && !L.includes(v)) {
      const bas = y + 0.05 - Math.max(0, u - 0.6) * 1.3;
      if (H[i] < bas) H[i] = bas;
    }
  });
}
/** the river at its new levels. A fall keeps its lip and its foot on the water, and goes away once the step is worn down (since adapt 2 : before, it stayed as high as it was born, even on flat water) */
const pose = (c, e, y) => {
  const n = { ...e, y };
  if (e.chutes)
    n.chutes = e.chutes
      .map((q) => {
        const k = e.x.findIndex((x, i) => Math.hypot(x - q.x, e.z[i] - q.z) < 0.05);
        if (k < 0) return q;
        const v = monteE(e) ? -1 : 1,
          j = borne(k + v, 0, y.length - 1);
        return {
          ...q,
          y: y[k],
          bas: c.rec?.op.adapt >= 2 ? Math.min(y[k], q.bas + y[j] - e.y[j]) : Math.min(y[j], q.bas + y[k] - q.y),
        };
      })
      .filter((q) => q.y - q.bas > 0.4);
  c.eau = c.eau.map((q) => (q === e ? n : q));
  c.sale.eau = true;
  return n;
};
/** the ground has moved under these beds : the water follows it as far as water can, never climbing, and cuts its way through the rest */
function adapte(c, G) {
  const suite = [];
  for (const g of G) {
    let e = c.eau.find((q) => q.id === g.id);
    if (!e) continue;
    const n = e.x.length,
      D = g.h.map((h, j) => {
        const i = g.a + j;
        return retenue(c, e.x[i], e.z[i]) ? 0 : c.haut(e.x[i], e.z[i]) - h;
      });
    const monte = monteE(e),
      y = [...e.y],
      v = monte ? -1 : 1,
      s = monte ? g.b : g.a,
      f = monte ? g.a : g.b,
      src = monte ? n - 1 : 0,
      bouche = n - 1 - src,
      tete = s === src ? prise(c, e.x[src], e.z[src], e.id) : null,
      pied = f === bouche ? prise(c, e.x[bouche], e.z[bouche], e.id) || lacEn(c, e.x[bouche], e.z[bouche]) : null;
    let p = s === src ? (tete ? tete.y : 1e9) : y[s - v];
    const bas = f === bouche ? (pied ? pied.y : -1e9) : y[f + v];
    for (let i = s; monte ? i >= f : i <= f; i += v)
      p = y[i] = Math.max(bas, Math.min(p, Math.max(Math.min(0.02, y[i]), y[i] + D[i - g.a])));
    e = pose(c, e, y);
    creuse(c, e, g.a, g.b);
    suite.push([e, g.a, g.b]);
    const T = (c.rec.riv ||= new Map()),
      t = T.get(e.id);
    T.set(e.id, t ? [Math.min(t[0], g.a), Math.max(t[1], g.b)] : [g.a, g.b]);
  }
  // the streams that fall into it, or leave it, keep its level where they meet
  for (const [e, a, b] of suite)
    for (const q of c.eau)
      for (const bout of [0, q.x.length - 1]) {
        if (q.id === e.id) continue;
        let m = 1e9,
          k = -1;
        for (let i = a; i <= b; i++) {
          const d = Math.hypot(e.x[i] - q.x[bout], e.z[i] - q.z[bout]) - e.demi[i];
          if (d < m) {
            m = d;
            k = i;
          }
        }
        if (m > 0.35 || Math.abs(q.y[bout] - e.y[k]) < 0.004) continue;
        const y = [...q.y],
          v = bout ? -1 : 1,
          mouth = (bout === 0) === monteE(q),
          n = y.length;
        let s = 0,
          der = bout;
        for (let i = bout; i >= 0 && i < n; i += v) {
          if (i !== bout) s += Math.hypot(q.x[i] - q.x[i - v], q.z[i] - q.z[i - v]);
          const w = lisse(1 - s / 3),
            av = y[i];
          y[i] += (e.y[k] - y[i]) * w;
          y[i] = mouth ? Math.max(y[i], e.y[k]) : Math.min(y[i], e.y[k]);
          if (Math.abs(av - y[i]) > 1e-4) der = i;
          else if (s > 3) break;
        }
        creuse(c, pose(c, q, y), Math.min(bout, der), Math.max(bout, der));
      }
}
/** the ground as it was before this gesture */
const ancien = (c, x, z) => {
  const C = c.C.H,
    i = borne(((x / c.LX) * C.w) | 0, 0, C.w - 1),
    j = borne((((c.LZ - z) / c.LZ) * C.h) | 0, 0, C.h - 1),
    t = c.rec.t.get("H:" + (i >> 6) + ":" + (j >> 6));
  return t ? t[(j & 63) * Math.min(64, C.w - (i >> 6) * 64) + (i & 63)] : C.a[j * C.w + i];
};
const parois = (c, e, i, h, d = 3.6) => {
    const [u, w] = norme(e, i),
      r = e.demi[i] + d,
      f = (s) => {
        const x = e.x[i] + s * u * r,
          z = e.z[i] + s * w * r;
        return x < 0 || z < 0 || x > c.LX || z > c.LZ ? 1e9 : h(c, x, z);
      };
    return [f(1), f(-1)];
  },
  ici = (c, x, z) => c.haut(x, z);
/** the empty bed is filled from one wall to the other */
function comble(c, e, i0, i1) {
  const O = [],
    V = [];
  for (let i = i0; i <= i1; i++) {
    O.push([e.x[i], e.z[i]]);
    const [a, b] = parois(c, e, i, ici, 4),
      g = a > 1e8 ? b : a,
      d = b > 1e8 ? a : b,
      [u, w] = norme(e, i),
      r = e.demi[i] + 4;
    V.push({ g, d, u, w, q: e.demi[i], s: c.val("S", borne(e.x[i] + u * r, 0, c.LX), borne(e.z[i] + w * r, 0, c.LZ)) });
  }
  const n = O.length,
    H = c.C.H.a,
    T = c.C.T.a,
    L = lits(c),
    m = Math.max(...V.map((v) => v.q)),
    autres = c.eau
      .flatMap((q) => q.x.map((x, i) => (q === e && i >= i0 && i <= i1 ? null : [x, q.z[i], q.demi[i]])))
      .filter((q) => q && O.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) < q[2] + m + 4)),
    libre = (x, z, g) => !autres.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + g);
  const lis = (k) => {
      let s = 0,
        t = 0,
        N = 0;
      for (let j = Math.max(0, k - 3); j <= Math.min(n - 1, k + 3); j++) {
        s += V[j].g;
        t += V[j].d;
        N++;
      }
      return [s / N, t / N];
    },
    B = O.map((_, k) => lis(k));
  c.long("H", O, m + 4, (i, d, t, x, z) => {
    const k = borne(Math.round(t), 0, n - 1),
      v = V[k],
      W = v.q + 4,
      q = d / W;
    if (q >= 1 || retenue(c, x, z)) return;
    const s = (x - O[k][0]) * v.u + (z - O[k][1]) * v.w >= 0 ? 1 : -1,
      h = B[k][1] + ((B[k][0] - B[k][1]) * (s * q + 1)) / 2 + 0.05 * bruit((x - DU[0]) * 1.4, (z - DU[1]) * 1.4, 41);
    if (h > H[i] && libre(x, z, 0.9)) H[i] += (h - H[i]) * (1 - lisse((q - 0.75) / 0.25));
  });
  c.long("T", O, m * 1.4 + 0.35, (i, d, t, x, z) => {
    if (L.includes(T[i]) && libre(x, z, 0.1)) T[i] = c.cl.collines;
  });
  c.long("S", O, m + 1.1, (i, d, t, x, z) => {
    if (libre(x, z, 0.4) && !c.val("R", x, z)) c.C.S.a[i] = V[borne(Math.round(t), 0, n - 1)].s;
  });
  for (const i of [...c.inst.values()])
    if (!i.fixe && i.m.includes("bridge") && c.pres(O, i.p[0], i.p[2])[0] < m + 0.5 && libre(i.p[0], i.p[2], 0.3))
      c.ote(i.id);
}
/** another way round the hill, close by : null when there is none */
function detours(c, e, i0, i1) {
  const n = e.x.length,
    S = [0];
  for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(e.x[i] - e.x[i - 1], e.z[i] - e.z[i - 1]));
  let a = i0,
    b = i1;
  while (a > 0 && S[i0] - S[a] < 4) a--;
  while (b < n - 1 && S[b] - S[i1] < 4) b++;
  if (a < 2 || b > n - 3) return [];
  const A = [e.x[a], e.z[a]],
    B = [e.x[b], e.z[b]],
    L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  if (L < 3) return [];
  const u = -(B[1] - A[1]) / L,
    w = (B[0] - A[0]) / L,
    o = [],
    N = Math.max(5, Math.round((S[b] - S[a]) / 1.5)),
    m = Math.max(...e.demi.slice(a, b + 1));
  for (let f = 2.5; f <= Math.min(14, L * 0.8 + 3); f += 1)
    for (const s of [1, -1]) {
      const P = [A];
      let ok = true,
        cout = 0;
      for (let j = 1; j < N && ok; j++) {
        const t = j / N,
          g = s * f * Math.sin(Math.PI * t) ** 0.75,
          x = A[0] + (B[0] - A[0]) * t + u * g,
          z = A[1] + (B[1] - A[1]) * t + w * g;
        if (x < 1 || z < 1 || x > c.LX - 1 || z > c.LZ - 1) {
          ok = false;
          break;
        }
        const y = e.y[a] + (e.y[b] - e.y[a]) * t,
          h = c.haut(x, z) - y,
          d0 = c.pres(e.x.map((v, i) => [v, e.z[i]]).slice(a, b + 1), x, z)[0];
        if (
          h > 1.5 ||
          c.villes.some((v) => Math.hypot(v.x - x, v.z - z) < m + 2.6) ||
          (d0 > m + 1 && (retenue(c, x, z) || lits(c).includes(c.val("T", x, z))))
        )
          ok = false;
        cout += Math.max(0, h);
        P.push([x, z]);
      }
      if (ok) {
        P.push(B);
        o.push({ P, prix: f + cout });
      }
    }
  return o
    .sort((p, q) => p.prix - q.prix)
    .slice(0, 4)
    .map((q) => q.P);
}
/** once the hand is lifted : where the walls stand too high the river goes round, or it stops there. op.water says otherwise : gorge, around, cut. -> what happened, for the one who paints */
export function conclut(c, plie) {
  repond(c, true);
  const { op } = c.rec,
    riv = c.rec.riv || new Map(),
    dit = [],
    mode = op.water || "auto";
  for (const [id, [a, b]] of riv) {
    const e = c.eau.find((q) => q.id === id);
    if (!e) continue;
    const nom = e.nom || "The river",
      haut = [];
    let creux = null;
    for (let i = Math.max(0, a - 2); i <= Math.min(e.x.length - 1, b + 2); i++) {
      if (retenue(c, e.x[i], e.z[i])) continue;
      const p = Math.min(...parois(c, e, i, ici)) - e.y[i],
        v = Math.min(...parois(c, e, i, ancien)) - e.y[i];
      if (p > GORGE && p < 1e8 && p - v > 0.8) haut.push(i);
      const [u, w] = norme(e, i);
      for (const s of [1, -1])
        for (const d of [1.5, 2.6]) {
          const x = e.x[i] + s * u * (e.demi[i] + d),
            z = e.z[i] + s * w * (e.demi[i] + d);
          if (x < 1 || z < 1 || x > c.LX - 1 || z > c.LZ - 1 || retenue(c, x, z) || lits(c).includes(c.val("T", x, z)))
            continue;
          const h = c.haut(x, z);
          if (h < e.y[i] - 0.4 && ancien(c, x, z) > h + 0.3 && h < (creux?.h ?? 1e9)) creux = { h, x, z, y: e.y[i] };
        }
    }
    if (creux) dit.push({ kind: "hollow", id, nom, x: creux.x, z: creux.z, level: creux.y - 0.02 });
    const L = [];
    for (const i of haut) L.length && i - L.at(-1)[1] < 9 ? (L.at(-1)[1] = i) : L.push([i, i]);
    if (mode === "gorge" && haut.length) {
      dit.push({ kind: "gorge", id, nom, x: e.x[haut[0]], z: e.z[haut[0]] });
      L.length = 0;
    }
    for (let [i, j] of L.reverse()) {
      // from the end, so that the places before keep their number
      const E = c.eau.find((q) => q.id === id);
      if (!E) break;
      const lieu = { id, nom, x: E.x[(i + j) >> 1], z: E.z[(i + j) >> 1] };
      let fait = false,
        N0 = E.x.length;
      if (mode !== "cut")
        for (const P of detours(c, E, i, j)) {
          const t = c.eau;
          try {
            plie({ op: "bend", target: id, points: P, calm: true });
            fait = c.eau !== t;
          } catch {}
          if (fait) {
            comble(c, E, i, j);
            break;
          }
        }
      if (fait) {
        const N = c.eau.find((q) => q.id === id);
        creuse(c, N, 0, N.x.length - 1);
        dit.push({ kind: "around", ...lieu });
        continue;
      }
      if (i < 8) i = 0;
      if (N0 - 1 - j < 8) j = N0 - 1;
      if (!i && j === N0 - 1) {
        dit.push({ kind: "gorge", ...lieu });
        continue;
      } // the whole river would be gone
      // the course is kept : it sleeps under the hill, and wakes when the ground comes down again
      const t0 = i ? i - 1 : j + 1,
        somme = {
          id: c.rec.op.id + "z" + c.rec.n++,
          x: E.x.slice(i, j + 1),
          z: E.z.slice(i, j + 1),
          y: E.y.slice(i, j + 1),
          demi: E.demi.slice(i, j + 1),
          t: c.val("T", E.x[t0], E.z[t0]),
        };
      comble(c, E, i, j);
      const part = (p, q, id) => ({
          ...E,
          id,
          x: E.x.slice(p, q),
          z: E.z.slice(p, q),
          y: E.y.slice(p, q),
          demi: E.demi.slice(p, q),
          ...(E.chutes
            ? {
                chutes: E.chutes.filter((f) =>
                  E.x.slice(p, q).some((x, k) => Math.hypot(x - f.x, E.z[p + k] - f.z) < 0.05),
                ),
              }
            : {}),
        }),
        M = [
          [0, i, E.id],
          [j + 1, E.x.length, `${E.id}-${c.rec.op.id}${c.rec.n++}`],
        ],
        G = M.filter(([p, q]) => q - p >= 8);
      for (const [p, q] of M) if (q - p > 1 && q - p < 8) comble(c, E, p, q - 1);
      c.eau = c.eau.flatMap((r) =>
        r === E
          ? G.map(([p, q, n]) => {
              const { avant, apres, ...s } = part(p, q, n);
              return p
                ? { ...s, avant: somme, ...(apres ? { apres } : {}) }
                : { ...s, apres: somme, ...(avant ? { avant } : {}) };
            })
          : [r],
      );
      c.sale.eau = c.sale.noms = true;
      for (const [p, q, n] of G) {
        const r = c.eau.find((r) => r.id === n);
        p ? creuse(c, r, 0, Math.min(24, r.x.length - 1)) : creuse(c, r, Math.max(0, r.x.length - 25), r.x.length - 1);
      }
      dit.push({ kind: "cut", ...lieu });
    }
    if (op.falls !== false) dit.push(...marches(c, id, a, b, plie));
  }
  dit.push(...reveil(c));
  return dit;
}
/** a stretch that sleeps under a hill wakes when the hill is gone */
function reveil(c) {
  const o = [];
  for (const S of c.eau
    .map((r) => r.apres)
    .concat(c.eau.map((r) => r.avant))
    .filter((s, i, l) => s && l.findIndex((q) => q?.id === s.id) === i)) {
    const A = c.eau.find((r) => r.apres?.id === S.id),
      B = c.eau.find((r) => r.avant?.id === S.id),
      n = S.x.length;
    if (S.x.some((x, k) => c.haut(x, S.z[k]) > S.y[k] + 1.2)) continue;
    if (
      (A && Math.hypot(A.x.at(-1) - S.x[0], A.z.at(-1) - S.z[0]) > 1.6) ||
      (B && Math.hypot(B.x[0] - S.x[n - 1], B.z[0] - S.z[n - 1]) > 1.6)
    )
      continue;
    const a = A?.y.at(-1),
      b = B?.y[0],
      lo = Math.min(a ?? b, b ?? a),
      hi = Math.max(a ?? b, b ?? a),
      descend = A && B ? a >= b : (A || B).y[0] >= (A || B).y.at(-1),
      y = S.y.map((v) =>
        A && B
          ? borne(v, lo, hi)
          : A
            ? descend
              ? Math.min(v, a)
              : Math.max(v, a)
            : descend
              ? Math.max(v, b)
              : Math.min(v, b),
      ),
      met = (k) => [...(A?.[k] || []), ...(k === "y" ? y : S[k]), ...(B?.[k] || [])],
      { apres: _, ...tete } = A || {},
      { avant: __, ...queue } = B || {},
      chutes = [...(A?.chutes || []), ...(B?.chutes || [])],
      { avant: ___, ...suite } = { ...queue };
    const r = {
      ...(A ? tete : queue),
      x: met("x"),
      z: met("z"),
      y: met("y"),
      demi: met("demi"),
      ...(chutes.length ? { chutes } : {}),
      ...(A && suite.apres ? { apres: suite.apres } : {}),
    };
    let e0 = 1e9,
      e1 = -1;
    {
      const Y = r.y,
        N = Y.length,
        up = Y[N - 1] > Y[0],
        d = up ? -1 : 1;
      for (let i = up ? N - 1 : 0, p = Y[i]; i >= 0 && i < N; i += d) {
        if (Y[i] > p) {
          Y[i] = p;
          e0 = Math.min(e0, i);
          e1 = Math.max(e1, i);
        }
        p = Y[i];
      }
    } // one side was worn while it slept : from the source on, the water never climbs back
    c.eau = c.eau.flatMap((q) => (q === (A || B) ? [r] : q === B ? [] : [q]));
    c.sale.eau = c.sale.noms = true;
    const P = S.x.map((x, k) => [x, S.z[k]]),
      m = Math.max(...S.demi),
      T = c.C.T.a,
      t = lits(c).includes(S.t) ? S.t : m > 0.55 ? c.cl.riviere_infranchissable : c.cl.riviere,
      d_ = (t) => S.demi[borne(Math.round(t), 0, n - 1)];
    if (P.length < 2) P.push([...P[0]]);
    c.long("T", P, m + 0.2, (i, d, t_, x, z) => {
      if (d < d_(t_) + 0.05 && !retenue(c, x, z)) T[i] = t;
    });
    c.long("S", P, m + 0.6, (i, d, t_, x, z) => {
      if (d < d_(t_) + 0.25 + 0.14 * bruit((x - DU[0]) * 2, (z - DU[1]) * 2, 12) && !c.val("R", x, z))
        c.C.S.a[i] = c.sol("sand_rocky", x, z);
    });
    c.coupe((x, z) => {
      const [d, k] = c.pres(P, x, z);
      return d < d_(k) + 0.35;
    });
    const k0 = A ? A.x.length : 0;
    creuse(c, r, Math.min(k0, e0), Math.max(k0 + n - 1, e1));
    o.push({ kind: "wake", id: r.id, nom: r.nom || "The river", x: S.x[n >> 1], z: S.z[n >> 1] });
  }
  return o;
}
/** while the hand still presses : what the water will do once it lifts, and what is missing for a fall */
export function presage(c) {
  let m = null;
  for (const [id, [a, b]] of c.rec?.riv || []) {
    const r = c.eau.find((q) => q.id === id);
    if (!r) continue;
    const v = monteE(r) ? -1 : 1,
      V = c.rec.e.find((q) => q.id === id);
    for (let i = Math.max(0, a - 2); i <= Math.min(r.x.length - 1, b + 2); i++) {
      if (retenue(c, r.x[i], r.z[i])) continue;
      const p = Math.min(...parois(c, r, i, ici)) - r.y[i];
      if (p > GORGE && p < 1e8 && p - Math.min(...parois(c, r, i, ancien)) + r.y[i] > 0.8)
        return "Too high for the river here: let go and it goes round, or stops";
      let l = 0,
        j = i;
      while (l < 1 && r.x[j + v] != null) {
        l += Math.hypot(r.x[j + v] - r.x[j], r.z[j + v] - r.z[j]);
        j += v;
      }
      const h = r.y[i] - r.y[j];
      if (
        h > (m?.h ?? 0.3) &&
        !(r.chutes || []).some((f) => Math.hypot(f.x - r.x[i], f.z - r.z[i]) < 2.2) &&
        !(V && V.y[i] - V.y[j] > 0.4)
      )
        m = { h };
    }
  }
  return !m
    ? null
    : m.h >= MARCHE
      ? `Let go: a waterfall ${m.h.toFixed(1)} high`
      : `${(MARCHE - m.h).toFixed(1)} more and the water falls here`;
}
/** where the ground leaves a step in the course, the water falls : the fall is the one of the Water tool, its pool dug below */
function marches(c, id, a, b, plie) {
  const o = [],
    vieux = c.rec.e,
    avant = (x, z) => {
      let m = 1,
        y = null;
      for (const r of vieux)
        for (let i = 0; i < r.x.length; i++) {
          const d = Math.hypot(r.x[i] - x, r.z[i] - z);
          if (d < m) {
            m = d;
            y = r.y[i];
          }
        }
      return y;
    };
  for (const id2 of [id, ...c.eau.filter((r) => r.id.startsWith(id + "-" + c.rec.op.id)).map((r) => r.id)])
    for (let tour = 0; tour < 4; tour++) {
      const r = c.eau.find((q) => q.id === id2);
      if (!r) break;
      const v = monteE(r) ? -1 : 1,
        n = r.x.length;
      let g = null;
      for (let i = v > 0 ? 0 : n - 1; i >= 0 && i < n; i += v) {
        let l = 0,
          j = i;
        while (l < 1 && r.x[j + v] != null) {
          l += Math.hypot(r.x[j + v] - r.x[j], r.z[j + v] - r.z[j]);
          j += v;
        }
        const h = r.y[i] - r.y[j];
        if (h < MARCHE || h < (g?.h ?? 0) + 0.02) continue;
        const p = avant(r.x[i], r.z[i]),
          q = avant(r.x[j], r.z[j]);
        if (
          (p != null && q != null && p - q > 0.4) ||
          [...(r.chutes || []), ...o].some((f) => Math.hypot(f.x - r.x[i], f.z - r.z[i]) < 2.2)
        )
          continue;
        g = { h, i, x: r.x[i], z: r.z[i] };
      }
      if (!g) break;
      try {
        plie({
          op: "water",
          mode: "fall",
          id: c.rec.op.id + "f" + c.rec.n++,
          points: [[g.x, g.z]],
          radius: 1,
          depth: +g.h.toFixed(3),
          calm: true,
        });
        o.push({ kind: "fall", id: id2, nom: r.nom || "The river", x: g.x, z: g.z, h: g.h });
      } catch {
        break;
      }
    }
  return o;
}
/** what the water did, in words : for the window and for the AI */
export const raconteEau = (q) => {
  if (typeof q === "string") return q;
  if (q.kind === "tied") return q.nom;
  if (q.kind === "steep") return `This way climbs at ${q.angle} degrees, too steep for a cart: give it bends`;
  const n = q.nom === "The river" ? "the river" : q.nom;
  return {
    around: `${q.nom} goes round the hill now`,
    cut: `The ground stands too high here: ${n} stops, and springs up again below`,
    gorge: `${q.nom} cuts a gorge through the hill`,
    fall: `A waterfall is born on ${n}`,
    hollow: `This hollow lies lower than ${n}, held back by its banks`,
    wake: `The hill is gone: ${n} flows again`,
  }[q.kind];
};
