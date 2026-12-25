// cotes.js - where one lands : an army goes from the sea to the land by a hex of beach, or by a harbour, and nowhere else. A cliff is closed on both sides.
// The layer B keeps one number per hex of coast, on the side of the land : 0 undecided, 1 a beach, 2 a cliff. The game's own great map has a beach on a quarter of its coast, a cliff on the rest, nothing bare.
import { DU, bruit, lacEn, lisse } from "./noyau.js";
import { autour, caseP, classeP, lieuP } from "./regions.js";
export const PLAGE = 1,
  FALAISE = 2,
  PART = 0.25;
/** by class of terrain : 1 the ships go there, 2 another water, 3 land no army enters, 0 land */
export function genres(c) {
  const s = new Uint8Array(256);
  for (const n of ["riviere", "riviere_infranchissable", "lac", "ether"]) if (c.cl[n] != null) s[c.cl[n]] = 2;
  for (const n of ["mer", "fleuve_navigable"]) if (c.cl[n] != null) s[c.cl[n]] = 1;
  for (const n of ["infranchissable", "foret_infranchissable", "bois_infranchissable"])
    if (c.cl[n] != null) s[c.cl[n]] = 3;
  return s;
}
const terre = (v) => v !== 1 && v !== 2;
/** is this hex land with ships beside it ? */
export function estCote(c, k, G = genres(c), v = []) {
  if (!terre(G[classeP(c, k)])) return false;
  for (const j of autour(c, k, v)) if (G[classeP(c, j)] === 1) return true;
  return false;
}
/** every hex of coast, in the order of the map */
export function lesCotes(c, G = genres(c)) {
  const N = c.W * c.H,
    g = new Uint8Array(N),
    o = [],
    v = [];
  for (let k = 0; k < N; k++) g[k] = G[classeP(c, k)];
  for (let k = 0; k < N; k++)
    if (g[k] === 1)
      for (const j of autour(c, k, v))
        if (terre(g[j]) && g[j] < 9) {
          o.push(j);
          g[j] |= 16;
        }
  for (const k of o) g[k] &= 15;
  return { L: o.sort((a, b) => a - b), g };
}
/** gives the shore the look of what it is : sand that rises gently, or rock that stands above the water. M : hex → beach or cliff. Roads and towns are left alone */
export function faconne(c, M) {
  const G = genres(c),
    v = [],
    B = new Map();
  for (const [k, m] of M) {
    const q = (k % c.W) >> 4,
      l = ((k / c.W) | 0) >> 4,
      n = l * 4096 + q;
    (B.get(n) || B.set(n, []).get(n)).push([k, m]);
  }
  const T = c.C.T,
    kx = c.LX / T.w,
    kz = c.LZ / T.h,
    H = c.C.H,
    S = c.C.S,
    N = c.sc.noms_sols,
    sable = new Set(),
    roche = new Set(),
    gras = new Set(),
    grain = ["sand_tropical", "scree_sandy", "sand_rocky"].find((n) => n + "0" in N) || "sand_rocky";
  for (const n in N) {
    if (/^sand_/.test(n)) sable.add(N[n]);
    if (/^scree_mountain/.test(n)) roche.add(N[n]);
    if (/^grass_(wet|flowers)/.test(n)) gras.add(N[n]);
  }
  for (const l of B.values()) {
    // each block of 16 by 16 hexes alone : its marks, and the water within reach of them
    const P = [];
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (const [k, m] of l) {
      const [x, z] = lieuP(c, k);
      let y = null;
      for (const j of autour(c, k, v))
        if (G[classeP(c, j)] === 1) {
          y = lacEn(c, ...lieuP(c, j))?.y ?? y;
        }
      if (y == null) continue;
      P.push([x, z, m, y]);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    if (!P.length) continue;
    const R = 2.7,
      ici = new Set(l.map((q) => q[0]));
    // the marks laid before, all around : a beach beside a cliff meets it gently, whoever came first
    for (
      let r = Math.max(0, Math.floor(c.H - (z1 + R) / c.UZ));
      r <= Math.min(c.H - 1, Math.ceil(c.H - (z0 - R) / c.UZ));
      r++
    )
      for (let q = Math.max(0, Math.floor((x0 - R) / c.UX)); q <= Math.min(c.W - 1, Math.ceil((x1 + R) / c.UX)); q++) {
        const k = r * c.W + q,
          m = M.get(k) || c.C.B.a[k];
        if (!m || ici.has(k) || !estCote(c, k, G, v)) continue;
        let y = null;
        for (const j of autour(c, k, v)) if (G[classeP(c, j)] === 1) y = lacEn(c, ...lieuP(c, j))?.y ?? y;
        if (y != null) P.push([...lieuP(c, k), m, y, 1]);
      }
    const a0 = Math.max(0, Math.floor((x0 - R - 1) / kx)),
      a1 = Math.min(T.w, Math.ceil((x1 + R + 1) / kx)),
      b0 = Math.max(0, Math.floor((c.LZ - z1 - R - 1) / kz)),
      b1 = Math.min(T.h, Math.ceil((c.LZ - z0 + R + 1) / kz)),
      w = a1 - a0,
      h = b1 - b0,
      E = [];
    for (let b = b0; b < b1; b++)
      for (let a = a0; a < a1; a++) {
        const mer = (q) => q >= 0 && G[T.a[q]] === 1,
          q = b * T.w + a;
        if (
          mer(q) &&
          ((a > 0 && !mer(q - 1)) ||
            (a < T.w - 1 && !mer(q + 1)) ||
            (b > 0 && !mer(q - T.w)) ||
            (b < T.h - 1 && !mer(q + T.w)))
        )
          E.push([(a + 0.5) * kx, c.LZ - (b + 0.5) * kz]);
      }
    if (!E.length) continue;
    // the shore in boxes of one unit : the distance to it is asked for thousands of times
    const nx = Math.ceil(w * kx) + 1,
      nz = Math.ceil(h * kz) + 1,
      X0 = a0 * kx,
      Z0 = c.LZ - b1 * kz,
      C = Array.from({ length: nx * nz }, () => null);
    for (const p of E) {
      const i = Math.min(nz - 1, (p[1] - Z0) | 0) * nx + Math.min(nx - 1, (p[0] - X0) | 0);
      (C[i] ||= []).push(p);
    }
    const rive = (x, z) => {
      const i = (x - X0) | 0,
        j = (z - Z0) | 0;
      let d = 9;
      for (let r = 0; r < 4 && d > (r - 1) * (r - 1); r++)
        for (let q = Math.max(0, j - r); q <= Math.min(nz - 1, j + r); q++)
          for (let p = Math.max(0, i - r); p <= Math.min(nx - 1, i + r); p++) {
            if (Math.max(Math.abs(p - i), Math.abs(q - j)) !== r) continue;
            const s = C[q * nx + p];
            if (s)
              for (const e of s) {
                const t = (e[0] - x) ** 2 + (e[1] - z) ** 2;
                if (t < d) d = t;
              }
          }
      return Math.max(0, Math.sqrt(d) - 0.5 * kx);
    };
    // what the marks around say of a place : how much beach, how much cliff, and the level of the water
    const dit = (x, z) => {
      let p = 0,
        f = 0,
        m = 9,
        y = 0;
      for (const q of P) {
        const d = (q[0] - x) ** 2 + (q[1] - z) ** 2;
        if (d > R * R) continue;
        const s = 1 / (0.3 + d) ** 2;
        if (q[2] === PLAGE) p += s;
        else f += s;
        if (d < m && !q[4]) {
          m = d;
          y = q[3];
        }
      }
      return m === 9 ? null : { s: lisse((p / (p + f) - 0.18) / 0.64), y, d: Math.sqrt(m) };
    };
    const garde = (x, z) => {
      if (c.val("R", x, z)) return 0;
      let g = 1;
      for (const V of c.villes) {
        const d = Math.hypot(V.x - x, V.z - z);
        if (d < 3.4) g = Math.min(g, lisse((d - 2.5) / 0.9));
      }
      for (const [a, b] of [
        [0.45, 0],
        [-0.45, 0],
        [0, 0.45],
        [0, -0.45],
      ])
        if (c.val("R", x + a, z + b)) g *= 0.45;
      return g;
    };
    const pour = (k, f, eau = 0) => {
      const q = c.C[k],
        ux = q.w / c.LX,
        uz = q.h / c.LZ,
        b = c.touche(
          k,
          Math.floor((x0 - R) * ux),
          Math.floor((c.LZ - z1 - R) * uz),
          Math.ceil((x1 + R) * ux),
          Math.ceil((c.LZ - z0 + R) * uz),
        );
      if (b)
        for (let j = b[1]; j < b[3]; j++)
          for (let i = b[0]; i < b[2]; i++) {
            const x = (i + 0.5) / ux,
              z = c.LZ - (j + 0.5) / uz;
            if (eau ? G[c.val("T", x, z)] !== 1 : !terre(G[c.val("T", x, z)])) continue;
            const d = rive(x, z);
            if (d > 2.5) continue;
            const m = dit(x, z);
            if (!m) continue;
            f(j * q.w + i, d, m, x, z);
          }
    };
    pour("H", (i, d, m, x, z) => {
      const g = garde(x, z) * (1 - lisse((m.d - 1.7) / 0.9));
      if (!g) return;
      const v = H.a[i],
        u = x - DU[0],
        w = z - DU[1];
      // laid twice, it is the same : a floor under the cliff, a ceiling over the beach, never a push
      const roc = g * (1 - m.s) * (1 - lisse((d - 0.9) / 1.4)),
        haut =
          (0.72 + 0.5 * bruit(u / 1.9, w / 1.9, 51)) * lisse((d - 0.08 - 0.22 * bruit(u / 0.55, w / 0.55, 52)) / 0.34) -
          0.1 * bruit(u / 0.4, w / 0.4, 53) * (d < 0.8 ? 1 : 0),
        plafond = m.y - 0.16 + 0.21 * d + 0.07 * d * d + (d > 1.7 ? (d - 1.7) * 2.4 : 0) + 3 * (1 - g * m.s);
      H.a[i] = Math.max(Math.min(v, plafond), m.y - 0.16 * g * m.s + haut * roc);
    });
    // the bed goes on from there without a bar in front of the beach
    pour(
      "H",
      (i, d, m, x, z) => {
        const g = garde(x, z) * m.s * (1 - lisse((m.d - 1.7) / 0.9));
        if (g) H.a[i] = Math.max(0, Math.min(H.a[i], m.y - 0.16 - 0.14 * d + 3 * (1 - g)));
      },
      1,
    );
    pour("S", (i, d, m, x, z) => {
      if (garde(x, z) < 0.5 || m.d > 1.6) return;
      const u = x - DU[0],
        w = z - DU[1],
        n = 0.35 * bruit(u * 1.6, w * 1.6, 54),
        v = S.a[i];
      if (m.s > 0.5) {
        if (d < 0.85 + n) S.a[i] = c.sol(d < 0.16 + 0.3 * n ? "sand_rocky" : grain, x, z);
        else if (roche.has(v)) S.a[i] = c.sol("grass_dry", x, z);
      } else if (d < 0.42 + 0.5 * n) S.a[i] = c.sol("scree_mountain", x, z);
      else if (sable.has(v) || (d < 0.95 + 0.7 * n && gras.has(v))) S.a[i] = c.sol("grass_dry", x, z);
    });
    c.coupe(
      (x, z) => x > x0 - 2 && x < x1 + 2 && z > z0 - 2 && z < z1 + 2 && rive(x, z) < 0.6 && (dit(x, z)?.s || 0) > 0.5,
    );
  }
}
const marque = (c, k, m) => {
  const q = k % c.W,
    l = (k / c.W) | 0;
  c.touche("B", q, l, q + 1, l + 1);
  c.C.B.a[k] = m;
};
/** the brush : the coast under it becomes a beach or a cliff. A hand that passes a little beside the shore still means it */
export function peintCote(c, op, x, z) {
  const G = (op.g ??= genres(c)),
    m = op.mode === "cliff" ? FALAISE : op.mode === "free" ? 0 : PLAGE,
    r = op.radius || 1.5,
    nx = Math.ceil((r + 1) / c.UX),
    nz = Math.ceil((r + 1) / c.UZ),
    k0 = caseP(c, x, z);
  if (k0 < 0) return;
  const q0 = k0 % c.W,
    l0 = (k0 / c.W) | 0,
    M = new Map(),
    v = [];
  let pres = null,
    dp = r + 0.9;
  for (let l = Math.max(0, l0 - nz); l <= Math.min(c.H - 1, l0 + nz); l++)
    for (let q = Math.max(0, q0 - nx); q <= Math.min(c.W - 1, q0 + nx); q++) {
      const k = l * c.W + q,
        [X, Z] = lieuP(c, k),
        d = Math.hypot(X - x, Z - z);
      if (d > r + 0.9 || !estCote(c, k, G, v)) continue;
      if (d <= r) M.set(k, m);
      else if (d < dp) {
        dp = d;
        pres = k;
      }
    }
  if (!M.size && pres != null) M.set(pres, m);
  if (!M.size) return;
  op.m = 1;
  for (const k of M.keys()) marque(c, k, m);
  if (m && op.shape !== false && !c.sc.royaume) faconne(c, M); // the relief of the whole kingdom comes from elsewhere
}
/** the pieces of land that ships could join : each one with its hexes of coast, its towns and its way in */
export function lesTerres(c, Q = lesCotes(c)) {
  const { L, g } = Q,
    a = c.C.B.a,
    vu = new Int32Array(c.W * c.H),
    v = [],
    o = [];
  for (const d of L) {
    if (vu[d] || g[d] === 3) continue;
    const n = o.length + 1,
      p = [d],
      t = { n: 0, cotes: [], portes: 0, k: d };
    vu[d] = n;
    for (let i = 0; i < p.length; i++) {
      t.n++;
      for (const j of autour(c, p[i], v))
        if (!vu[j] && g[j] === 0) {
          vu[j] = n;
          p.push(j);
        }
    }
    o.push(t);
  }
  for (const k of L)
    if (vu[k]) {
      const t = o[vu[k] - 1];
      t.cotes.push(k);
      if (a[k] === PLAGE) t.portes++;
    }
  for (const w of c.villes) {
    const k = caseP(c, w.x, w.z),
      t = k >= 0 && o[vu[k] - 1];
    if (t) {
      (t.villes ||= []).push(w);
      if (w.port) t.portes++;
    }
  }
  return { T: o, vu };
}
/** decides the coasts nobody has decided, by reading the shore : low open ground becomes a beach, here and there, never at the gates of a town ; the rest is a cliff. `all` begins again from nothing */
export function choisitCotes(c, op) {
  const Q = lesCotes(c),
    { L, g } = Q;
  if (!L.length) throw Error("There is no coast on this map: paint a sea first, with Lakes and seas");
  const a = c.C.B.a,
    v = [],
    w = [];
  c.touche("B", 0, 0, c.W, c.H);
  if (op.all) a.fill(0);
  else {
    const s = new Set(L);
    for (let k = 0; k < a.length; k++) if (a[k] && !s.has(k)) a[k] = 0;
  }
  // how good a beach each hex would make : 0 none
  const bon = new Map(),
    loin = (x, z) => c.villes.every((q) => Math.hypot(q.x - x, q.z - z) > 4.6);
  for (const k of L) {
    if (a[k]) continue;
    const [x, z] = lieuP(c, k);
    if (g[k] === 3 || c.val("R", x, z) || !loin(x, z)) continue;
    let fond = 0,
      y = null;
    for (const j of autour(c, k, v)) {
      if (g[j] === 0 && !autour(c, j, w).some((i) => g[i] === 1)) fond++;
      if (g[j] === 1) y = lacEn(c, ...lieuP(c, j))?.y ?? c.haut(...lieuP(c, j));
    }
    if (!fond || y == null) continue;
    const h =
      Math.max(c.haut(x, z), c.haut(x + 0.4, z), c.haut(x - 0.4, z), c.haut(x, z + 0.4), c.haut(x, z - 0.4)) - y;
    if (h < 1.3) bon.set(k, 1.5 - h + 0.12 * fond);
  }
  // stretches of four to nine hexes side by side, not two alike, the best first, far enough from one another
  const { T, vu } = lesTerres(c, Q),
    plages = [],
    ecart = 9,
    choisis = [];
  for (const k of L) if (a[k] === PLAGE) choisis.push(lieuP(c, k));
  let n = choisis.length;
  const max = L.length * PART,
    ordre = [...bon].sort((p, q) => q[1] - p[1] || p[0] - q[0]);
  const pose = (k, serre) => {
    const [x, z] = lieuP(c, k);
    if (a[k] || choisis.some((p) => Math.hypot(p[0] - x, p[1] - z) < ecart * serre)) return 0;
    const l = [k],
      vus = new Set(l),
      long = 4 + Math.floor(5.99 * bruit(x * 7.3 + 0.5, z * 5.7 + 0.5, 55));
    for (let i = 0; i < l.length && l.length < long; i++)
      for (const j of autour(c, l[i], v))
        if (!vus.has(j) && bon.has(j) && !a[j] && l.length < long) {
          vus.add(j);
          l.push(j);
        }
    if (l.length < 3) return 0;
    for (const j of l) {
      a[j] = PLAGE;
      choisis.push(lieuP(c, j));
    }
    n += l.length;
    plages.push(l);
    const t = vu[k] && T[vu[k] - 1];
    if (t) t.portes += l.length;
    return l.length;
  };
  for (const t of T)
    if (t.villes && !t.portes)
      for (const [k] of ordre) if (vu[k] === T.indexOf(t) + 1 && (pose(k, 1) || pose(k, 0.4))) break;
  for (const [k] of ordre) {
    if (n + 5 > max) break;
    pose(k, 1);
  }
  const M = new Map();
  for (const k of L) {
    if (!a[k]) {
      a[k] = FALAISE;
      M.set(k, FALAISE);
    }
  }
  for (const l of plages) for (const k of l) M.set(k, PLAGE);
  if (op.shape && !c.sc.royaume) faconne(c, M);
  c.rec.dit = [
    plages.length
      ? `${plages.length} new landing${plages.length > 1 ? "s" : ""}: ${Math.round((100 * n) / L.length)}% of the coast is beach, the rest is cliff`
      : "The coast is closed: no low open shore was left for a landing",
  ];
}
/** the shore of the marks near a place, as lines to draw : { P, m } */
export function traitsDeCote(c, x, z, r) {
  const quais = c.villes.filter((w) => w.port);
  const G = genres(c),
    a = c.C.B.a,
    o = [],
    v = [],
    q0 = Math.max(0, Math.floor((x - r) / c.UX)),
    q1 = Math.min(c.W - 1, Math.ceil((x + r) / c.UX)),
    l0 = Math.max(0, Math.floor(c.H - (z + r) / c.UZ)),
    l1 = Math.min(c.H - 1, Math.ceil(c.H - (z - r) / c.UZ)),
    S = [new Map(), new Map(), new Map()],
    cle = (p) => Math.round(p[0] * 12) + "," + Math.round(p[1] * 12),
    e = c.UZ / Math.sqrt(3) / 2;
  for (let l = l0; l <= l1; l++)
    for (let q = q0; q <= q1; q++) {
      const k = l * c.W + q;
      if (!terre(G[classeP(c, k)])) continue;
      const [X, Z] = lieuP(c, k);
      if (quais.some((q) => Math.hypot(q.x - X, q.z - Z) < 1.7)) continue;
      for (const j of autour(c, k, v)) {
        if (G[classeP(c, j)] !== 1) continue;
        const [u, w] = lieuP(c, j),
          d = Math.hypot(u - X, w - Z),
          nx = ((w - Z) / d) * e,
          nz = (-(u - X) / d) * e,
          mx = (X + u) / 2,
          mz = (Z + w) / 2,
          A = [mx - nx, mz - nz],
          B = [mx + nx, mz + nz],
          M = S[a[k]],
          s = { A, B };
        for (const p of [A, B]) {
          const n = cle(p);
          (M.get(n) || M.set(n, []).get(n)).push(s);
        }
      }
    }
  S.forEach((M, m) => {
    for (const l of M.values())
      for (const s of l) {
        if (s.vu) continue;
        s.vu = 1;
        const P = [s.A, s.B];
        for (const bout of [0, 1])
          for (;;) {
            const p = bout ? P.at(-1) : P[0],
              t = (M.get(cle(p)) || []).find((q) => !q.vu);
            if (!t) break;
            t.vu = 1;
            const n = cle(t.A) === cle(p) ? t.B : t.A;
            bout ? P.push(n) : P.unshift(n);
          }
        o.push({ P, m });
      }
  });
  return o;
}
/** the share of the coast that is beach, cliff, undecided */
export function compteCotes(c, Q = lesCotes(c)) {
  const n = [0, 0, 0];
  for (const k of Q.L) n[c.C.B.a[k]]++;
  return { n: Q.L.length, nue: n[0], plage: n[PLAGE], falaise: n[FALAISE] };
}
/** what the checks say of the coasts */
export function alertesCotes(c, dit) {
  if (!c.C.B || !(c.lacs.some((l) => l.mer) || c.sc.royaume)) return;
  const Q = lesCotes(c),
    { L, g } = Q;
  if (L.length < 12) return;
  const a = c.C.B.a,
    v = [],
    n = compteCotes(c, Q),
    k0 = L.find((k) => !a[k]);
  if (n.nue)
    dit(
      "coast_bare",
      1,
      ...lieuP(c, k0),
      n.nue === n.n
        ? "Nobody has decided where one lands: an army comes ashore by a beach or a harbour, and nowhere else"
        : `${n.nue} of the ${n.n} hexes of coast are neither beach nor cliff: nobody lands there, and nothing shows it`,
      { op: "coasts", note: { title: "Decide the coasts" } },
    );
  if (n.nue === n.n) return;
  const vu = new Set();
  for (const k of L) {
    if (a[k] !== PLAGE || vu.has(k)) continue;
    const l = [k];
    vu.add(k);
    let fond = 0;
    for (let i = 0; i < l.length; i++)
      for (const j of autour(c, l[i], v)) {
        if (g[j] === 0 && g[l[i]] === 0 && a[j] !== FALAISE) {
          if (a[j] === PLAGE && !vu.has(j)) {
            vu.add(j);
            l.push(j);
          } else if (a[j] !== PLAGE) fond++;
        }
      }
    const [x, z] = lieuP(c, k);
    if (!fond) dit("landing_shut", 2, x, z, "This beach leads nowhere: the land behind it is closed");
    const V = c.villes.find(
      (q) =>
        !q.port &&
        l.some((j) => {
          const [X, Z] = lieuP(c, j);
          return Math.hypot(X - q.x, Z - q.z) < 2.4;
        }),
    );
    if (V)
      dit(
        "landing_gate",
        1,
        x,
        z,
        `A fleet lands at the very gates of ${V.en || V.nom}: its lord has no turn to answer`,
      );
  }
  const { T } = lesTerres(c, Q),
    D = T.filter((t) => t.villes);
  if (D.length > 1)
    for (const t of D)
      if (!t.portes)
        dit(
          "landing_none",
          2,
          t.villes[0].x,
          t.villes[0].z,
          `Nobody can reach ${t.villes[0].en || t.villes[0].nom}, nor leave it: its land has neither a beach nor a harbour`,
        );
}
