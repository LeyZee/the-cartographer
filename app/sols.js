// sols.js - the ground of a map, from the meadow to the rock : natural steps on a chosen place, soft borders, and the borders that are too hard.
// The steps, their widths and the grain of the borders are those measured on the Grey Mountains of the Immortal Empires.
import { borne, bruit, lisse } from "./noyau.js";
/** how far a ground stands from the meadow : 0 meadow, 1 dry grass, 2 earth and undergrowth, 3 stones in the grass, 4 rock */
const RANGS = {
  grass_wet: 0,
  grass_flowers: 0,
  grass_dry: 1,
  grass_tundra: 1,
  underlay_forest: 2,
  underlay_forest_flowers: 2,
  mud_dry: 2,
  mud_wet: 2,
  scree_flowers: 3,
  sand_rocky: 3,
  scree_sandy: 3,
  scree_mountain: 4,
};
const ETAGES = [
  [-1.3, null],
  [
    -0.55,
    [
      ["grass_dry1", 4],
      ["grass_dry0", 2],
      ["underlay_forest1", 3],
      ["grass_tundra3", 1],
    ],
  ],
  [
    0.1,
    [
      ["underlay_forest1", 4],
      ["underlay_forest0", 3],
      ["grass_dry1", 2],
      ["grass_tundra3", 1],
    ],
  ],
  [
    0.75,
    [
      ["underlay_forest0", 4],
      ["scree_mountain2", 2],
      ["underlay_forest1", 2],
      ["scree_sandy0", 1],
    ],
  ],
  [
    1e9,
    [
      ["scree_mountain3", 4],
      ["underlay_forest0", 3],
      ["scree_mountain2", 4],
    ],
  ],
];
const DEFAUT = ["grass_wet1", "grass_dry0", "underlay_forest0", "scree_flowers2", "scree_mountain3"],
  fam = (n) => n.replace(/\d$/, "");
const caches = new WeakMap();
function savoir(c) {
  let s = caches.get(c.sc);
  if (s) return s;
  const N = c.sc.noms_sols,
    id = (n) => N[n] ?? N[fam(n) + "0"] ?? N[fam(n)],
    rang = new Int8Array(256).fill(-1);
  for (const n in N) rang[N[n]] = RANGS[fam(n)] ?? -1;
  // the noise is cut into the wanted shares by its own quantiles, read once
  const q = new Float32Array(6000).map((_, i) => plaque((i % 80) * 0.73, ((i / 80) | 0) * 0.71)).sort(),
    part = (l) => {
      const g = l.map(([n, p]) => [id(n), p]).filter(([i]) => i != null);
      if (!g.length) return null;
      const t = g.reduce((s, p) => s + p[1], 0);
      let a = 0;
      return g.map(([i, p]) => [q[Math.min(5999, Math.floor(((a += p) / t) * 6000))], i]);
    };
  const e = c.cl,
    dans = (l) => {
      const s = new Uint8Array(256);
      for (const n of l) if (e[n] != null) s[e[n]] = 1;
      return s;
    };
  const fige = new Uint8Array(256);
  for (const n in N) if (FIGE.test(n)) fige[N[n]] = 1;
  s = {
    rang,
    fige,
    etages: ETAGES.map(([h, l]) => [h, l && part(l)]),
    defaut: DEFAUT.map(id),
    calme: DEFAUT.map((n, k) => id(k === 3 ? "scree_sandy0" : n)),
    clos: dans(["montagne", "infranchissable"]),
    eau: dans(["riviere", "riviere_infranchissable", "fleuve_navigable", "lac", "mer"]),
    bois: dans(["bois", "foret_dense", "foret_infranchissable", "bois_infranchissable", "collines_boisees"]),
  };
  caches.set(c.sc, s);
  return s;
}
const ET = 0.37,
  plaque = (x, z) => bruit(x / 1.7, z / 1.7, 143) + 0.16 * bruit(x / 0.5, z / 0.5, 144); // ET : how much this noise spreads, where the measures were made with a noise of 1
const grain = (x, z, s) => bruit(x * 6, z * 6, s); // two pixels wide, like the brush of the game's own maps
/** the grounds a hand may cover : never a road, water, its bank, a town, or a ground laid on purpose (mud, sand, snow, marsh) */
const FIGE = /^(mud|marsh|sand|snow|wasteland)/,
  libre = (c, s, X, Z) => {
    if (c.val("R", X, Z) || s.eau[c.val("T", X, Z)]) return false;
    for (const [u, v] of [
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ])
      if (s.eau[c.val("T", X + u, Z + v)]) return false;
    for (const v of c.villes) if ((v.x - X) ** 2 + (v.z - Z) ** 2 < (v.unique ? 20 : 5.8)) return false;
    return true;
  };
/** distance to the rock, seen around one dab : below 0 in the open, above 0 in the rock. Rock is closed ground that is steep, or that a mountain stands on : a soft top no army can reach is still a meadow */
function passage(c, s, x, z, r) {
  const C = c.C.T,
    kx = C.w / c.LX,
    kz = C.h / c.LZ,
    m = r + 4.4,
    x0 = Math.max(0, Math.floor((x - m) * kx)),
    x1 = Math.min(C.w, Math.ceil((x + m) * kx)),
    y0 = Math.max(0, Math.floor((c.LZ - z - m) * kz)),
    y1 = Math.min(C.h, Math.ceil((c.LZ - z + m) * kz)),
    w = Math.max(1, x1 - x0),
    h = Math.max(1, y1 - y0),
    A = new Float32Array(w * h),
    B = new Float32Array(w * h),
    D2 = Math.SQRT2,
    monts = [...c.inst.values()]
      .filter((i) => i.s === "mont" && Math.hypot(i.p[0] - x, i.p[2] - z) < m * 1.42 + c.rayon(i))
      .map((i) => [i.p[0], i.p[2], (c.rayon(i) * 0.72) ** 2]),
    roc = (X, Z) => penteDe(c, X, Z) > 0.55 || monts.some((q) => (q[0] - X) ** 2 + (q[1] - Z) ** 2 < q[2]);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const v = s.clos[C.a[(j + y0) * C.w + i + x0]] && roc((i + x0 + 0.5) / kx, c.LZ - (j + y0 + 0.5) / kz);
      A[j * w + i] = v ? 0 : 99;
      B[j * w + i] = v ? 99 : 0;
    }
  for (const T of [A, B]) {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const k = j * w + i;
        let v = T[k];
        if (i) v = Math.min(v, T[k - 1] + 1);
        if (j) {
          v = Math.min(v, T[k - w] + 1);
          if (i) v = Math.min(v, T[k - w - 1] + D2);
          if (i < w - 1) v = Math.min(v, T[k - w + 1] + D2);
        }
        T[k] = v;
      }
    for (let j = h - 1; j >= 0; j--)
      for (let i = w - 1; i >= 0; i--) {
        const k = j * w + i;
        let v = T[k];
        if (i < w - 1) v = Math.min(v, T[k + 1] + 1);
        if (j < h - 1) {
          v = Math.min(v, T[k + w] + 1);
          if (i) v = Math.min(v, T[k + w - 1] + D2);
          if (i < w - 1) v = Math.min(v, T[k + w + 1] + D2);
        }
        T[k] = v;
      }
  }
  return (X, Z) => {
    const k = borne(Math.floor((c.LZ - Z) * kz) - y0, 0, h - 1) * w + borne(Math.floor(X * kx) - x0, 0, w - 1);
    return (B[k] - A[k]) / kx;
  };
}
const penteDe = (c, X, Z) => {
  const d = 0.25;
  return Math.hypot(c.haut(X + d, Z) - c.haut(X - d, Z), c.haut(X, Z + d) - c.haut(X, Z - d)) / (2 * d);
};
/** true the first time a place is seen by this gesture : a dab never works twice on the same ground */
function neuf(op, i) {
  const m = (op.m ??= new Map()),
    t = i >> 12;
  let q = m.get(t);
  if (!q) m.set(t, (q = new Uint8Array(4096)));
  if (q[i & 4095]) return false;
  q[i & 4095] = 1;
  return true;
}
const dedans = (op, d, X, Z) =>
  (op.radius - d) / Math.min(1.1, op.radius * 0.4) > 0.5 + 0.5 * bruit(X * 1.3, Z * 1.3, 61);
/** meadow, dry grass, earth, stones, rock : each where the slope and the rock beside it ask for it */
export function naturel(c, op, x, z) {
  const s = savoir(c),
    a = c.C.S.a,
    D = passage(c, s, x, z, op.radius),
    larg = 1.25 * (op.width || 1),
    plus = op.rock || 0;
  c.disque("S", x, z, op.radius, (i, d, X, Z) => {
    if (!dedans(op, d, X, Z) || !neuf(op, i)) return;
    const moi = s.rang[a[i]];
    if (moi < 0 || s.fige[a[i]] || !libre(c, s, X, Z) || (moi === 2 && s.bois[c.val("T", X, Z)])) return;
    let u = X,
      v = Z;
    if (grain(X, Z, 71) > 0.08) {
      u += 0.32 * grain(X, Z, 72);
      v += 0.32 * grain(X, Z, 73);
    } // the grain of a border : nearly half its places take what stands beside them
    const p = penteDe(c, u, v),
      e = borne(D(u + 0.3 * bruit(u / 0.8, v / 0.8, 74), v + 0.3 * bruit(u / 0.8, v / 0.8, 75)), -4, 2.2),
      t =
        e / larg +
        1.1 * borne((p - 0.38) / 0.5, -0.55, 1.6) +
        (0.34 * bruit(u / 3.2, v / 3.2, 2) +
          0.26 * bruit(u / 0.9, v / 0.9, 141) +
          0.1 * bruit(u / 0.28, v / 0.28, 142)) /
          ET +
        plus;
    const g = s.etages.findIndex((q) => t <= q[0]),
      l = s.etages[g][1];
    if (moi > 2 && moi > g) {
      if (g > 1) return;
      if (!g && t > -1.9) {
        a[i] = s.defaut[2] ?? a[i];
        return;
      }
    } // the stones that already lie at the foot of a cliff are at home ; further out they end in earth, never straight in the meadow
    if (!l) {
      if (moi > 2) a[i] = s.defaut[bruit(X / 3, Z / 3, 21) > 0 ? 1 : 0] ?? a[i];
      return;
    }
    const b = plaque(u, v);
    a[i] = (l.find((q) => b <= q[0]) || l.at(-1))[1];
  });
}
const AUTOUR = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.7, 0.7],
  [-0.7, 0.7],
  [0.7, -0.7],
  [-0.7, -0.7],
  [0.5, 0],
  [-0.5, 0],
  [0, 0.5],
  [0, -0.5],
];
/** a border becomes a passage : between two grounds far apart the ones in between come in, between two that are close the edge frays */
export function adoucit(c, op, x, z) {
  const s = savoir(c),
    a = c.C.S.a,
    w = 0.95 * (op.width || 1),
    n = [],
    v = [],
    avant = (X, Z) => c.val("S", X, Z);
  c.disque("S", x, z, op.radius, (i, d, X, Z) => {
    if (!dedans(op, d, X, Z) || !neuf(op, i) || !libre(c, s, X, Z)) return;
    const moi = a[i],
      r = s.rang[moi];
    let som = 0,
      nb = 0,
      autre = -1;
    const bx = 0.25 * w * grain(X, Z, 81),
      bz = 0.25 * w * grain(X, Z, 82);
    for (const [p, q] of AUTOUR) {
      const m = avant(X + p * w + bx, Z + q * w + bz),
        k = s.rang[m];
      if (m !== moi) autre = m;
      if (k >= 0) {
        som += k;
        nb++;
      }
    }
    if (autre < 0) return;
    if (r >= 0 && nb) {
      const but = borne(Math.round(som / nb + 0.55 * grain(X, Z, 83) + 0.5 * bruit(X / 0.9, Z / 0.9, 84)), 0, 4);
      if (but !== r) {
        let m = null;
        for (const [p, q] of AUTOUR) {
          const k = avant(X + p * w, Z + q * w);
          if (s.rang[k] === but) {
            m = k;
            break;
          }
        }
        n.push(i);
        v.push(m ?? (op.calm ? s.calme : s.defaut)[but] ?? moi);
      }
      return;
    }
    if (r < 0 && grain(X, Z, 85) > 0.1) {
      const m = avant(X + 0.45 * w * grain(X, Z, 86), Z + 0.45 * w * grain(X, Z, 87));
      if (m !== moi) {
        n.push(i);
        v.push(m);
      }
    }
  });
  for (let k = 0; k < n.length; k++) a[n[k]] = v[k];
}
/** one ground, by its name : a full stroke, or sprayed when it is asked softer */
export function peint(c, op, x, z) {
  const a = c.C.S.a,
    r = op.radius;
  if (op.edge == null && op.strength == null)
    return c.disque("S", x, z, r * 1.25, (i, d, X, Z) => {
      if (d < r * (1 + 0.22 * bruit(X * 1.7, Z * 1.7, 9))) a[i] = c.sol(op.texture, X, Z);
    });
  const f = op.strength ?? 1,
    dur = Math.max(0.12, op.edge ?? 0.5);
  c.disque("S", x, z, r, (i, d, X, Z) => {
    if (
      f * lisse((1 - d / r) / dur) > 0.5 + 0.5 * (0.7 * grain(X, Z, 91) + 0.3 * bruit(X * 1.6, Z * 1.6, 92)) &&
      !c.val("R", X, Z)
    )
      a[i] = c.sol(op.texture, X, Z);
  });
}
/** where meadow and rock meet with nothing in between, over at least three hexes. In the game's own mountains, 8 % of the edge of the rock ; here more than half of it, in one place */
export function limites(c) {
  if (c.sc.royaume) return [];
  const s = savoir(c),
    { a, w, h } = c.C.S,
    kx = w / c.LX,
    kz = h / c.LZ,
    M = 24,
    W = Math.ceil(w / M),
    net = new Uint16Array(W * Math.ceil(h / M)),
    bord = new Uint16Array(net.length),
    o = [],
    vu = new Set();
  for (let j = 0; j < h - 1; j++)
    for (let i = 0, k = j * w; i < w - 1; i++, k++) {
      const r = s.rang[a[k]];
      for (const q of [k + 1, k + w]) {
        const p = s.rang[a[q]];
        if ((r === 4) === (p === 4)) continue;
        const g = ((j / M) | 0) * W + ((i / M) | 0);
        bord[g]++;
        if (Math.min(r, p) === 0) net[g]++;
      }
    }
  const dur = (g) => net[g] >= 14 && net[g] > 0.5 * bord[g];
  for (let g = 0; g < net.length; g++) {
    if (vu.has(g) || !dur(g)) continue;
    const l = [g];
    vu.add(g);
    for (let i = 0; i < l.length; i++)
      for (const d of [1, -1, W, -W, W + 1, W - 1, 1 - W, -W - 1]) {
        const q = l[i] + d;
        if (q >= 0 && q < net.length && Math.abs((q % W) - (l[i] % W)) < 2 && !vu.has(q) && dur(q)) {
          vu.add(q);
          l.push(q);
        }
      }
    const n = l.reduce((t, q) => t + net[q], 0) / 8;
    if (n < 3) continue;
    const P = l.map((q) => [
      +((((q % W) + 0.5) * M) / kx).toFixed(2),
      +(c.LZ - ((((q / W) | 0) + 0.5) * M) / kz).toFixed(2),
    ]);
    o.push({ hexes: Math.round(n), points: P, x: P[0][0], z: P[0][1] });
  }
  return o
    .sort((p, q) => q.hexes - p.hexes)
    .slice(0, 40)
    .map(({ hexes, points, x, z }) => ({
      x,
      z,
      hexes,
      fix: { op: "ground", mode: "blend", exact: true, radius: 1.9, points },
    }));
}
/** what each kind of land is made of : the grounds of the game are never one texture, several live together. The grounds of one family (third number) gather in wide drifts, a few hexes long, inside which the spots are finer : scattered evenly they made a camouflage */
const MELANGES = {
  herbe: [
    ["grass_wet1", 50],
    ["grass_wet2", 12],
    ["grass_dry0", 16, 1],
    ["grass_dry1", 6, 1],
    ["grass_flowers0", 14, 2],
    ["grass_flowers2", 2, 2],
  ],
  fleurs: [
    ["grass_flowers0", 62],
    ["grass_flowers2", 8],
    ["grass_wet1", 30],
  ],
  sec: [
    ["grass_dry1", 40],
    ["grass_dry0", 38],
    ["grass_dry2", 12],
    ["grass_wet1", 10],
  ],
  sable: [
    ["sand_rocky1", 40],
    ["sand_rocky2", 34],
    ["sand_rocky3", 14],
    ["mud_dry1", 12],
  ],
  roc: [
    ["scree_mountain1", 36],
    ["scree_mountain2", 38],
    ["scree_mountain3", 26],
  ],
  pierre: [
    ["scree_mountain1", 26],
    ["scree_mountain2", 18],
    ["grass_dry1", 34],
    ["grass_dry0", 22],
  ],
  bois: [
    ["underlay_forest0", 50],
    ["underlay_forest1", 50],
  ],
  marais: [
    ["marsh1", 45],
    ["mud_wet1", 25],
    ["grass_wet2", 30],
  ],
};
/** the ground of one kind of land at one place, as the game mixes it : natural spots, never squares. noms : the names of the grounds of the map ; a ground it does not have leaves its share to the others */
export function tacheter(noms, sorte) {
  let L = MELANGES[sorte].filter(([n]) => noms[n] != null);
  if (!L.length)
    L = MELANGES[sorte]
      .map(([n, w]) => [n.replace(/\d$/, ""), w])
      .filter(([n]) => noms[n] != null || noms[n + "0"] != null)
      .map(([n, w]) => [noms[n] != null ? n : n + "0", w]);
  if (!L.length) L = [[Object.keys(noms)[0], 1]];
  const s = L.reduce((q, [, w]) => q + w, 0),
    G = L.map(([n, w, f], k) => [noms[n], 0.42 * Math.log(w / s), 300 + k * 17, f || 0]);
  return (x, z) => {
    const a = x + 0.16 * bruit(x * 3.1, z * 3.1, 291),
      b = z + 0.16 * bruit(x * 3.1, z * 3.1, 292);
    const F = [0, 1.5 * bruit(a / 4.6, b / 4.6, 511), 1.7 * bruit(a / 3.4, b / 3.4, 523)];
    let m = -1e9,
      o = G[0][0];
    for (const [id, w, q, f] of G) {
      const v = w + F[f] + 0.7 * bruit(a / 0.95, b / 0.95, q);
      if (v > m) {
        m = v;
        o = id;
      }
    }
    return o;
  };
}
