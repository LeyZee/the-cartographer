// exemple.mjs - the example map : a small Bretonnian vale, drawn from nothing. No file of the game is read, everything here is made by this script :
// the ground textures, the mountains, the trees, the castle. Then the vale itself is composed with the application's own gestures, as anyone would with the mouse.
//   node server/exemple.mjs [folder]      (default : cartes\example\base ; about ten seconds)
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Carte, controles, bruit, hasard, lisse, borne } from "../app/noyau.js";
import { tacheter } from "../app/sols.js";
const T = 512,
  melange = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t),
  TAU = Math.PI * 2;

// ================================================================ textures, 512 x 512, all of them repeat without a seam
function nuage(per, oct, graine, rude = 0.5) {
  // smooth noise in octaves, stretched to 0..1
  const o = new Float32Array(T * T);
  let amp = 1;
  for (let q = 0, p = per; q < oct && p <= 256; q++, p *= 2, amp *= rude) {
    const g = hasard(graine + ":" + q),
      L = Float32Array.from({ length: p * p }, g),
      pas = p / T;
    for (let y = 0; y < T; y++) {
      const v = y * pas,
        j = v | 0,
        b = lisse(v - j),
        J = j * p,
        J1 = ((j + 1) % p) * p;
      for (let x = 0; x < T; x++) {
        const u = x * pas,
          i = u | 0,
          a = lisse(u - i),
          i1 = (i + 1) % p;
        o[y * T + x] +=
          amp * ((L[J + i] * (1 - a) + L[J + i1] * a) * (1 - b) + (L[J1 + i] * (1 - a) + L[J1 + i1] * a) * b);
      }
    }
  }
  let m = 1e9,
    M = -1e9;
  for (const v of o) {
    m = Math.min(m, v);
    M = Math.max(M, v);
  }
  return o.map((v) => (v - m) / (M - m));
}
function cailloux(per, graine) {
  // stones : how far inside its stone each pixel is, and which stone
  const g = hasard(graine),
    P = Array.from({ length: per * per }, () => [g(), g(), g()]),
    d = new Float32Array(T * T),
    id = new Float32Array(T * T);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const u = (x / T) * per,
        v = (y / T) * per,
        i = u | 0,
        j = v | 0;
      let a = 9,
        b = 9,
        k = 0;
      for (let n = -1; n < 2; n++)
        for (let m = -1; m < 2; m++) {
          const p = P[((j + n + per) % per) * per + ((i + m + per) % per)],
            q = Math.hypot(i + m + p[0] - u, j + n + p[1] - v);
          if (q < a) {
            b = a;
            a = q;
            k = p[2];
          } else if (q < b) b = q;
        }
      d[y * T + x] = borne((b - a) * 2.2, 0, 1);
      id[y * T + x] = k;
    }
  return { d, id };
}
const N = {
    gros: nuage(3, 6, "wide"),
    moyen: nuage(7, 6, "mid"),
    fin: nuage(40, 3, "fine", 0.7),
    herbe: nuage(90, 2, "grass", 0.8),
    autre: nuage(5, 6, "other"),
  },
  PIERRES = cailloux(26, "pebbles"),
  FLEURS = cailloux(72, "flowers");
const couches = [],
  teinte = (f) => {
    const o = new Uint8Array(T * T * 4);
    for (let i = 0; i < T * T; i++) {
      const c = f(i, i % T, (i / T) | 0);
      o[4 * i] = borne(c[0], 0, 255);
      o[4 * i + 1] = borne(c[1], 0, 255);
      o[4 * i + 2] = borne(c[2], 0, 255);
      o[4 * i + 3] = c[3] ?? 255;
    }
    couches.push(o);
    return couches.length - 1;
  };
const creux = (a, i, d = 2) => a[i] - a[(i + d + d * T) % (T * T)]; // light from one side, baked in
const herbe =
  (a, b, fleurs, k = 1) =>
  (i, x, y) => {
    const h = N.herbe[i],
      g = N.gros[i] * 0.6 + N.moyen[i] * 0.4,
      c = melange(a, b, borne((g - 0.5) * 2 + 0.5, 0, 1)),
      s = 0.8 + 0.34 * h + creux(N.herbe, i, 1) * 0.5 * k + creux(N.moyen, i, 3) * 1.6;
    if (fleurs) {
      const q = FLEURS.id[i];
      if (q > 0.76 && FLEURS.d[i] > 0.72 && N.autre[i] > 0.46)
        return fleurs[((q * 997) | 0) % fleurs.length].map((v) => v * (0.85 + 0.3 * h));
    }
    return c.map((v) => v * s);
  };
const pierre =
  (a, b, S, fond, part = 0) =>
  (i) => {
    const d = S.d[i],
      q = S.id[i];
    if (q < part || d < 0.1) return fond.map((v) => v * (0.72 + 0.4 * N.fin[i] + 0.2 * N.moyen[i]));
    const c = melange(a, b, q);
    return c.map((v) => v * (0.74 + 0.3 * lisse(d * 1.8) + 0.24 * (N.fin[i] - 0.5) + creux(S.d, i, 3) * 0.55));
  };
const terre =
  (a, b, k = 1) =>
  (i) =>
    melange(a, b, N.gros[i]).map(
      (v) =>
        v *
        (0.82 +
          0.3 * N.fin[i] +
          creux(N.moyen, i, 3) * 2.4 * k +
          (PIERRES.id[i] > 0.9 && PIERRES.d[i] > 0.5 ? 0.13 : 0)),
    );
const SOLS = {
  // the names are those of the game, the pictures are ours : two pictures each
  grass_dry: (s) => herbe([100 + s, 102, 48], [122, 116, 60]),
  grass_flowers: (s) =>
    herbe(
      [68 + s, 84, 34],
      [98, 106, 48],
      [
        [222, 196, 92],
        [214, 210, 196],
        [168, 96, 116],
      ],
    ),
  grass_tundra: (s) => herbe([96 + s, 104, 60], [122, 118, 78]),
  grass_wet: (s) => herbe([64 + s, 82, 34], [92, 102, 46]),
  marsh: (s) => herbe([54 + s, 66, 36], [44, 46, 30]),
  mud_dry: (s) => terre([134 + s, 112, 76], [112, 88, 56]),
  mud_wet: (s) => terre([92 + s, 74, 50], [70, 54, 38]),
  sand_rocky: (s) => pierre([146 + s, 138, 118], [118, 110, 92], PIERRES, [140, 126, 92], 0.55),
  sand_tropical: (s) => terre([190 + s, 174, 128], [170, 150, 104], 0.6),
  scree_flowers: (s) => pierre([122 + s, 118, 106], [98, 94, 84], PIERRES, [84, 98, 44], 0.5),
  scree_mountain: (s) => pierre([118 + s, 114, 106], [90, 87, 82], PIERRES, [86, 82, 70], 0.22),
  scree_sandy: (s) => pierre([142 + s, 130, 104], [116, 104, 82], PIERRES, [130, 114, 82], 0.35),
  snow: (s) => (i) => [214, 221, 232].map((v) => v * (0.94 + 0.08 * N.gros[i] + creux(N.moyen, i, 3) * 0.8)),
  underlay_forest: (s) => herbe([56 + s, 60, 26], [72, 58, 32]),
  underlay_forest_flowers: (s) =>
    herbe(
      [54 + s, 66, 26],
      [70, 62, 32],
      [
        [190, 180, 200],
        [150, 120, 170],
      ],
    ),
  wasteland_badlands: (s) => terre([138 + s, 92, 60], [112, 70, 46]),
  wasteland_chaos: (s) => terre([78 + s, 62, 66], [56, 44, 50]),
};
/** the number each ground has in the game : a map drawn on these can go there as it is */
const NUMERO = {
  grass_dry: 42,
  grass_flowers: 46,
  grass_tundra: 50,
  grass_wet: 54,
  marsh: 65,
  mud_dry: 73,
  mud_wet: 84,
  sand_rocky: 94,
  sand_tropical: 98,
  scree_flowers: 106,
  scree_mountain: 110,
  scree_sandy: 114,
  snow: 122,
  underlay_forest: 126,
  underlay_forest_flowers: 128,
  wasteland_badlands: 136,
  wasteland_chaos: 140,
};
/** how light the game's own ground, rock and stone are on average (linear light, thousandths) : numbers measured, the pictures are ours. Without them the example looked twice as bright here as in the game (photographs of 26 December 2026) */
const JUSTE = {
  grass_dry: [
    [113, 88, 11],
    [171, 122, 35],
  ],
  grass_flowers: [
    [123, 110, 24],
    [100, 89, 24],
  ],
  grass_tundra: [
    [67, 33, 13],
    [71, 42, 16],
  ],
  grass_wet: [
    [61, 66, 15],
    [64, 65, 14],
  ],
  marsh: [
    [60, 53, 31],
    [52, 49, 23],
  ],
  mud_dry: [
    [183, 111, 49],
    [214, 125, 52],
  ],
  mud_wet: [
    [47, 41, 25],
    [55, 50, 25],
  ],
  sand_rocky: [
    [48, 36, 26],
    [62, 44, 27],
  ],
  sand_tropical: [
    [297, 195, 87],
    [304, 199, 91],
  ],
  scree_flowers: [
    [96, 81, 59],
    [102, 82, 60],
  ],
  scree_mountain: [
    [78, 68, 53],
    [71, 63, 49],
  ],
  scree_sandy: [
    [135, 98, 50],
    [183, 128, 63],
  ],
  snow: [
    [570, 549, 529],
    [681, 671, 661],
  ],
  underlay_forest: [
    [71, 60, 32],
    [65, 66, 15],
  ],
  underlay_forest_flowers: [
    [127, 108, 59],
    [112, 102, 41],
  ],
  wasteland_badlands: [
    [186, 124, 55],
    [186, 124, 55],
  ],
  wasteland_chaos: [
    [54, 47, 37],
    [89, 75, 56],
  ],
};
const LIN = Float64Array.from({ length: 256 }, (_, v) =>
    v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
  ),
  ENC = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
/** brings the picture k to that mean, channel by channel */
function juste(k, cible) {
  const o = couches[k];
  for (let j = 0; j < 3; j++) {
    let g = 1;
    for (let t = 0; t < 8; t++) {
      let m = 0;
      for (let i = j; i < o.length; i += 4) m += Math.min(1, LIN[o[i]] * g);
      g *= cible[j] / 1000 / (m / (T * T));
    }
    const L = Uint8Array.from(LIN, (v) => Math.round(ENC(Math.min(1, v * g))));
    for (let i = j; i < o.length; i += 4) o[i] = L[o[i]];
  }
  return k;
}
const noms_sols = {},
  sols = {};
for (const [n, f] of Object.entries(SOLS)) {
  const a = juste(teinte(f(0)), JUSTE[n][0]),
    b = juste(teinte(f(7)), JUSTE[n][1]),
    id = NUMERO[n];
  if (id == null) throw Error("no number for the ground " + n);
  for (let v = 0; v < (n.startsWith("underlay") ? 2 : 4); v++) {
    noms_sols[n + v] = id + v;
    sols[id + v] = v % 2 ? b : a;
  }
}

// ---- what things are made of
const matieres = [],
  mat = (tex, o = {}) => {
    matieres.push({ tex, alpha: 0, teinte: [1, 1, 1], sat: 1, feuille: 0, sous: 0, mont: 0, gain: [1, 1, 1], ...o });
    return matieres.length - 1;
  };
const roc = (a, b) => (i) => {
  const f = N.moyen[i],
    s = Math.abs(N.gros[i] * 2 - 1),
    l = 0.5 + 0.5 * Math.sin((((i / T) | 0) / T) * TAU * 9 + N.autre[i] * 9);
  return melange(a, b, borne(f * 0.8 + l * 0.25, 0, 1)).map(
    (v) => v * (0.72 + 0.22 * N.fin[i] + 0.3 * lisse(s * 3.2) + creux(N.moyen, i, 4) * 3.2),
  );
};
const tRoc = juste(teinte(roc([136, 132, 124], [96, 92, 90])), [80, 73, 57]),
  tRoc2 = juste(teinte(roc([112, 106, 98], [74, 72, 74])), [60, 54, 44]);
const tPierre = juste(
  teinte((i, x, y) => {
    const r = y >> 5,
      u = (x + (r % 2) * 32) % 64,
      v = y % 32,
      joint = u < 3 || v < 3,
      q = (((r * 7 + (((x + (r % 2) * 32) % T) >> 6) * 13) * 37) % 100) / 100;
    return (joint ? [120, 112, 96] : melange([196, 188, 168], [168, 160, 142], q)).map(
      (w) => w * (0.82 + 0.24 * N.fin[i] + 0.1 * N.moyen[i]),
    );
  }),
  [204, 190, 158],
);
const tuile = (a, b) => (i, x, y) => {
  const r = y >> 5,
    u = ((x + (r % 2) * 16) % 32) - 16,
    v = y % 32,
    bord = v > 22 + Math.sqrt(Math.max(0, 256 - u * u)) * 0.55 - 3 ? 0.62 : 1,
    q = (((r * 11 + (((x + (r % 2) * 16) % T) >> 5) * 17) * 29) % 100) / 100;
  return melange(a, b, q).map((w) => w * bord * (0.76 + 0.01 * v + 0.2 * N.fin[i]));
};
const tArdoise = teinte(tuile([58, 82, 128], [44, 62, 104])),
  tTuile = teinte(tuile([146, 78, 52], [116, 58, 42]));
const tChaume = teinte((i, x, y) =>
  melange([168, 138, 82], [126, 100, 60], N.moyen[i]).map(
    (w) => w * (0.7 + 0.5 * N.herbe[(y >> 3) * T + x] - (y % 128 < 6 ? 0.25 : 0)),
  ),
);
const tColomb = teinte((i, x, y) => {
  const X = x % 256,
    Y = y % 256,
    p = X < 20 || Y < 18 || Y > 244 || X > 240 || (Math.abs(X - Y) < 11 && X < 128 && Y < 128) || Math.abs(X - 128) < 9;
  return (p ? [82, 58, 40] : [206, 192, 158]).map((w) => w * (0.82 + 0.22 * N.fin[i] + 0.1 * N.gros[i]));
});
const tBois = teinte((i, x, y) =>
  melange([116, 88, 60], [80, 58, 40], N.herbe[(y >> 5) * T + x] * 0.6 + N.gros[i] * 0.4).map(
    (w) => w * (x % 64 < 4 ? 0.55 : 1) * (0.85 + 0.25 * N.fin[i]),
  ),
);
const tBle = teinte((i, x, y) =>
    melange([112, 108, 66], [92, 86, 50], N.herbe[i]).map(
      (w) => w * (y % 64 < 12 ? 0.62 : 1) * (0.85 + 0.2 * N.moyen[i]),
    ),
  ),
  tVigne = teinte((i, x, y) =>
    (y % 96 < 40 ? melange([64, 92, 38], [88, 112, 46], N.herbe[i]) : [120, 98, 66]).map(
      (w) => w * (0.8 + 0.3 * N.fin[i]),
    ),
  );
const uni = (r, g, b) => teinte((i) => [r, g, b].map((v) => v * (0.9 + 0.16 * N.fin[i])));
/** leaves painted one by one on nothing : [x, y, length, width, angle] */
function feuillage(liste, coul) {
  const o = new Uint8Array(T * T * 4);
  for (const c of [coul(0.5, 0.3)])
    for (let i = 0; i < T * T; i++) {
      o[4 * i] = c[0];
      o[4 * i + 1] = c[1];
      o[4 * i + 2] = c[2];
    }
  for (const [cx, cy, l, w, an, t] of liste) {
    const C = Math.cos(an),
      S = Math.sin(an),
      R = Math.ceil(l);
    for (let y = Math.max(0, (cy - R) | 0); y < Math.min(T, cy + R); y++)
      for (let x = Math.max(0, (cx - R) | 0); x < Math.min(T, cx + R); x++) {
        const u = ((x - cx) * C + (y - cy) * S) / l,
          v = ((y - cy) * C - (x - cx) * S) / w;
        if (Math.abs(u) > 1 || Math.abs(v) > 1 - u * u) continue;
        const c = coul(t, 0.62 + 0.38 * (1 - Math.abs(v)) + 0.16 * u + (v > 0 ? -0.1 : 0.06)),
          k = (y * T + x) * 4;
        o[k] = c[0];
        o[k + 1] = c[1];
        o[k + 2] = c[2];
        o[k + 3] = 255;
      }
  }
  couches.push(o);
  return couches.length - 1;
}
const gF = hasard("leaves"),
  rameau = [];
for (let k = 0; k < 520; k++) {
  const a = gF() * TAU,
    r = Math.sqrt(gF()) * 205;
  rameau.push([
    256 + r * Math.cos(a),
    256 + r * Math.sin(a) * 0.92,
    17 + 13 * gF(),
    8 + 6 * gF(),
    gF() * TAU,
    (k / 520) * 0.8 + 0.2 * gF(),
  ]);
}
const tFeuille = feuillage(rameau, (t, s) => melange([42, 58, 20], [122, 140, 56], t).map((v) => v * s));
const aiguilles = [];
for (let k = 0; k < 900; k++) {
  const q = gF(),
    c = gF() < 0.5 ? 1 : -1,
    w = (1 - q) * 190 + 26,
    d = gF();
  aiguilles.push([
    256 + c * d * w,
    26 + q * 440 + d * 46,
    24,
    5.5,
    c * (0.95 - 0.35 * q) + (c < 0 ? Math.PI : 0),
    gF() * 0.7 + 0.3 * (1 - q),
  ]);
}
const tAiguille = feuillage(aiguilles, (t, s) => melange([24, 44, 26], [70, 96, 52], t).map((v) => v * s));
const M_ = {
  roc: mat(tRoc, { mont: 1 }),
  roc2: mat(tRoc2, { mont: 1 }),
  pied: mat(tRoc, { mont: 1, sous: 1 }),
  falaise: mat(tRoc, { teinte: [0.92, 0.9, 0.86] }),
  pierre: mat(tPierre),
  pierre2: mat(tPierre, { teinte: [0.8, 0.79, 0.8] }),
  ardoise: mat(tArdoise),
  tuile: mat(tTuile),
  chaume: mat(tChaume),
  colomb: mat(tColomb),
  bois: mat(tBois),
  ble: mat(tBle),
  vigne: mat(tVigne),
  rouge: mat(uni(168, 40, 32)),
  azur: mat(uni(44, 78, 150)),
  or: mat(uni(216, 168, 62)),
  nuit: mat(uni(38, 32, 30)),
  terre: mat(noms_sols.mud_dry1 != null ? sols[noms_sols.mud_dry1] : 0),
  eau: 0,
};
matieres.push({ eau: 1 });
M_.eau = matieres.length - 1;
const feuille = (t, r, g, b) => mat(t, { alpha: 1, feuille: 1, teinte: [r, g, b] }),
  F_ = {
    chene: feuille(tFeuille, 1, 1, 1),
    hetre: feuille(tFeuille, 1.18, 1.1, 0.9),
    or: feuille(tFeuille, 1.5, 1.15, 0.7),
    sombre: feuille(tFeuille, 0.76, 0.86, 0.82),
    pin: feuille(tAiguille, 1, 1, 1),
    pin2: feuille(tAiguille, 0.84, 0.92, 1.06),
    neige: feuille(tAiguille, 2.6, 2.3, 2.9),
  };

// ================================================================ shapes
const V = [],
  I = [],
  modeles = {};
let depart = 0;
const demi = new Float32Array(1),
  bits = new Uint32Array(demi.buffer),
  moitie = (v) => {
    demi[0] = v;
    const b = bits[0],
      s = (b >>> 16) & 0x8000,
      e = ((b >>> 23) & 255) - 112;
    return e <= 0 ? s : e > 30 ? s | 0x7bff : s | (e << 10) | ((b >>> 13) & 1023);
  };
const som = (p, uv, n, m) => {
  const l = Math.hypot(...n) || 1;
  V.push([...p, ...uv, n[0] / l, n[1] / l, n[2] / l, m]);
  return V.length - 1;
};
const model = (cle, sorte, f) => {
  const d = I.length,
    v = V.length;
  f();
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (let i = v; i < V.length; i++)
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], V[i][k]);
      hi[k] = Math.max(hi[k], V[i][k]);
    }
  modeles[cle] = { d, n: I.length - d, lo: lo.map((q) => +q.toFixed(3)), hi: hi.map((q) => +q.toFixed(3)), sorte };
};
/** a flat face, its texture laid at `e` repeats per unit (or stretched once over it when e is 0) */
function face(P, m, e = 1, vers) {
  const a = P[0],
    u = P[1].map((v, i) => v - a[i]),
    w = P.at(-1).map((v, i) => v - a[i]);
  let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  if (vers && n[0] * vers[0] + n[1] * vers[1] + n[2] * vers[2] < 0) n = n.map((v) => -v);
  const L = Math.hypot(...u) || 1,
    W = Math.hypot(...w) || 1,
    k = P.map((p, i) => {
      const q = p.map((v, j) => v - a[j]),
        s = (q[0] * u[0] + q[1] * u[1] + q[2] * u[2]) / L,
        t = (q[0] * w[0] + q[1] * w[1] + q[2] * w[2]) / W;
      return som(p, e ? [s * e, -t * e] : [s / L, 1 - t / W], n, m);
    });
  for (let i = 1; i + 1 < k.length; i++) I.push(k[0], k[i], k[i + 1]);
}
const tourne = (x, z, a, p) => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [x + p[0] * c + p[2] * s, p[1], z - p[0] * s + p[2] * c];
};
function boite(x, z, a, l, p, y0, y1, m, e = 1, haut = m) {
  const c = [
      [-l, -p],
      [l, -p],
      [l, p],
      [-l, p],
    ],
    q = (i, y) => tourne(x, z, a, [c[i][0], y, c[i][1]]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4,
      v = tourne(0, 0, a, [c[i][0] + c[j][0], 0, c[i][1] + c[j][1]]);
    face([q(i, y0), q(j, y0), q(j, y1), q(i, y1)], m, e, v);
  }
  face(
    [0, 1, 2, 3].map((i) => q(i, y1)),
    haut,
    e,
    [0, 1, 0],
  );
}
function maison(x, z, a, l, p, h, t, mur, toit) {
  // l along the ridge
  boite(x, z, a, l, p, -0.12, h, mur, mur === M_.colomb ? 0 : 1.6);
  const d = 0.05,
    q = (u, y, v) => tourne(x, z, a, [u, y, v]),
    y0 = h - (d * t) / p;
  for (const s of [-1, 1]) {
    face(
      [q(-l - d, y0, s * (p + d)), q(l + d, y0, s * (p + d)), q(l + d, h + t, 0), q(-l - d, h + t, 0)],
      toit,
      1.5,
      tourne(0, 0, a, [0, p, s * t]),
    );
    face([q(s * l, h, -p), q(s * l, h, p), q(s * l, h + t, 0)], mur, 1.6, tourne(0, 0, a, [s, 0, 0]));
  }
}
function rond(x, z, r0, r1, y0, y1, m, k = 12, e = 1.6) {
  const L = [];
  for (let i = 0; i <= k; i++) {
    const a = (i / k) * TAU,
      c = Math.cos(a),
      s = Math.sin(a),
      n = [c * (y1 - y0), r0 - r1, s * (y1 - y0)],
      u = (i / k) * Math.max(1, Math.round(TAU * Math.max(r0, r1) * e));
    L.push(
      som([x + c * r0, y0, z + s * r0], [u, -y0 * e], n, m),
      som([x + c * r1, y1, z + s * r1], [u, -(y0 + Math.hypot(y1 - y0, r0 - r1)) * e], n, m),
    );
  }
  for (let i = 0; i < k; i++) I.push(L[2 * i], L[2 * i + 2], L[2 * i + 3], L[2 * i], L[2 * i + 3], L[2 * i + 1]);
}
function creneaux(P, y, m, t = 0.045) {
  for (let i = 0; i + 1 < P.length; i++) {
    const [a, b] = [P[i], P[i + 1]],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(L / 0.16)),
      an = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    for (let k = 0; k < n; k++) {
      const q = (k + 0.5) / n;
      boite(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, an, 0.042, t * 0.8, y, y + 0.075, m, 1.6);
    }
  }
}
/** a round tower under its blue slate cone, with a gilded tip and, now and then, a banner */
function tour(x, z, r, h, cone, o = {}) {
  const m = o.mur ?? M_.pierre,
    y = o.y ?? -0.3;
  rond(x, z, r * 1.1, r, y, h, m);
  rond(x, z, r, r * 1.22, h, h + r * 0.35, m);
  rond(x, z, r * 1.22, r * 1.22, h + r * 0.35, h + r * 0.75, m);
  for (let k = 0; k < 4; k++) {
    const a = (k * TAU) / 4 + r * 9;
    for (const q of [0.45, 0.8]) {
      const Y = Math.max(y, 0) + (h - Math.max(y, 0)) * q;
      boite(x + Math.cos(a) * r * 0.99, z + Math.sin(a) * r * 0.99, -a, 0.012, 0.014, Y, Y + 0.07, M_.nuit);
    }
  }
  const b = h + r * 0.75;
  rond(x, z, r * 1.42, r * 0.5, b, b + cone * 0.55, o.toit ?? M_.ardoise, 14);
  rond(x, z, r * 0.5, 0.004, b + cone * 0.55, b + cone, o.toit ?? M_.ardoise, 14);
  rond(x, z, 0.012, 0.008, b + cone * 0.97, b + cone + 0.13, M_.or, 5);
  if (o.drapeau) {
    const Y = b + cone + 0.3,
      c = o.drapeau;
    rond(x, z, 0.008, 0.006, b + cone, Y, M_.bois, 4);
    for (const [i, [u, v]] of [
      [0, 0.16],
      [0.16, 0.3],
    ].entries())
      face(
        [
          [x + u, Y - 0.15 + i * 0.01, z + i * 0.03],
          [x + v, Y - 0.13 + i * 0.02, z + 0.03 + i * 0.02],
          [x + v, Y - 0.01, z + 0.03 + i * 0.02],
          [x + u, Y, z + i * 0.03],
        ],
        i ? M_.or : c,
        1,
      );
  }
}
function mur(a, b, h, m = M_.pierre, t = 0.055, y = -0.3) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
    an = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  boite((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, an, L / 2, t, y, h, m, 1.6);
  creneaux([a, b], h, m, t);
}

// ---- mountains : a height field with crests and gullies, grass at the foot where it is gentle
const MONTS = [
  [11.6, 11.3, 8.8],
  [8.1, 8.2, 5.3],
  [11, 4.2, 4.5],
  [7.7, 6, 4.25],
  [6.4, 4.1, 3.4],
  [5.4, 5.2, 4.25],
  [5.7, 3.4, 3.1],
  [3.9, 4.1, 3.5],
  [3.8, 2.3, 2.3],
];
MONTS.forEach(([X, Z, H], k) =>
  model(`rigidmodels/campaign/generic_props/mountains/empire/empire_mountain_0${k + 1}.wsmodel`, "mont", () => {
    const n = X > 7 ? 84 : 60,
      s = 50 + k * 17,
      g = hasard("mount" + k),
      pics = [
        [0, 0, 1, 1],
        ...Array.from({ length: X / Z > 1.6 ? 4 : 3 }, (_, i) => {
          const a = i * 2.3 + g() * 1.4,
            r = 0.34 + 0.2 * g();
          return [r * Math.cos(a) * (X / Z > 1.6 ? 1.35 : 1), r * Math.sin(a), 0.55 + 0.25 * g(), 0.62];
        }),
      ];
    const crete = (x, z) => {
      let v = 0,
        a = 1,
        w = 1;
      for (let q = 0, f = 0.42; q < 5; q++, f *= 2.05, a *= 0.52) {
        const b = 1 - Math.abs(bruit(x * f + 7 * q, z * f, s + q));
        v += a * b * b * w;
        w = borne(b * b * 1.3, 0, 1);
      }
      return v / 1.75;
    };
    const h = (u, v) => {
        const x = u * X,
          z = v * Z,
          wx = u + 0.1 * bruit(x * 0.5, z * 0.5, s + 11),
          wz = v + 0.1 * bruit(x * 0.5, z * 0.5, s + 12),
          r = Math.hypot(wx, wz),
          pied = lisse((1 - r) * 2.4);
        let y = 0;
        for (const [a, b, q, R] of pics) {
          const d = Math.hypot(wx - a, wz - b) / R;
          if (d < 1) y = Math.max(y, q * (1 - d) ** 1.12);
        }
        y = y * 0.82 + 0.18 * pied * (1 - r);
        return H * pied * (y * (0.42 + 0.78 * crete(x, z)) + 0.035 * crete(x * 2.4, z * 2.4)) - 0.12 * (1 - pied);
      },
      G = [],
      e = 1 / n;
    let haut = 0;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) haut = Math.max(haut, h((i / n) * 2 - 1, (j / n) * 2 - 1));
    const K = H / haut,
      y = (u, v) => {
        const q = h(u, v);
        return q > 0 ? q * K : q;
      };
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * 2 - 1,
          v = (j / n) * 2 - 1,
          Y = y(u, v),
          dx = (y(u + e, v) - y(u - e, v)) / (2 * e * X),
          dz = (y(u, v + e) - y(u, v - e)) / (2 * e * Z),
          pente = 1 / Math.hypot(dx, 1, dz),
          x = u * X,
          z = v * Z;
        G.push(
          Math.hypot(u, v) > 1.02
            ? -1
            : som(
                [x, Y, z],
                [(x + Y * 0.5) / 3.4, (z * 0.75 - Y * 0.85) / 3.4],
                [-dx, 1, -dz],
                (Y < H * 0.3 + 0.25 * bruit(x, z, s) && pente > 0.72) || Y < 0.1
                  ? M_.pied
                  : bruit(x * 0.6, z * 0.6 + Y, s + 5) > 0.25
                    ? M_.roc2
                    : M_.roc,
              ),
        );
      }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = G[j * (n + 1) + i],
          b = G[j * (n + 1) + i + 1],
          c = G[(j + 1) * (n + 1) + i],
          d = G[(j + 1) * (n + 1) + i + 1];
        if (a >= 0 && b >= 0 && d >= 0) I.push(a, b, d);
        if (a >= 0 && d >= 0 && c >= 0) I.push(a, d, c);
      }
  }),
);
/** a weathered block : a swollen box, cut by cracks */
function bloc(X, Y, Z, graine, m, n = 16) {
  const L = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n * 2; i++) {
      const p = (j / n) * Math.PI,
        a = (i / (n * 2)) * TAU,
        f = (v, q) => Math.sign(v) * Math.abs(v) ** q,
        x = f(Math.cos(a), 0.5) * f(Math.sin(p), 0.45),
        z = f(Math.sin(a), 0.5) * f(Math.sin(p), 0.45),
        y = f(Math.cos(p), 0.5),
        A = i === n * 2 ? 0 : a,
        r =
          1 +
          0.13 * bruit(Math.cos(A) * 2.6 + 9, y * 2 + Math.sin(A) * 2.6, graine) +
          0.06 * bruit(Math.cos(A) * 7, y * 5 + Math.sin(A) * 7, graine + 1);
      L.push([x * X * r, (y * 0.5 + 0.5) * Y * (0.94 + 0.06 * r), z * Z * r]);
    }
  const w = n * 2 + 1,
    id = L.map((p, k) => {
      const j = (k / w) | 0,
        i = k % w,
        q = (a, b) => L[borne(j + b, 0, n) * w + ((i + a + n * 2) % (n * 2))],
        [A, B, C, D] = [q(1, 0), q(-1, 0), q(0, 1), q(0, -1)],
        u = A.map((v, t) => v - B[t]),
        v = C.map((v, t) => v - D[t]);
      let N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (Math.hypot(...N) < 1e-9) N = [0, p[1] > Y / 2 ? 1 : -1, 0];
      if (N[0] * p[0] + N[1] * (p[1] - Y / 2) + N[2] * p[2] < 0) N = N.map((t) => -t);
      return som(p, [(p[0] + p[2]) * 0.5, -p[1] * 0.5], N, m);
    });
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n * 2; i++) {
      const a = id[j * w + i],
        b = id[j * w + i + 1],
        c = id[(j + 1) * w + i],
        d = id[(j + 1) * w + i + 1];
      I.push(a, b, d, a, d, c);
    }
}
const FAL = "rigidmodels/campaign/generic_props/gen_cliffs_tall/gen_cliff_tall_";
for (const [k, X, s] of [
  ["large_01", 1.85, 3],
  ["large_02", 1.7, 8],
  ["medium", 1.3, 15],
  ["small", 0.72, 22],
  ["end", 0.56, 29],
])
  model(FAL + k + ".rigid_model_v2", "objet", () => bloc(X, 2.45, 0.7, s, M_.falaise));

// ---- trees : crowns made of many small sprays of leaves
function carte(c, n, t, m, an) {
  const N = Math.hypot(...n),
    k = n.map((v) => v / N),
    a = Math.abs(k[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let u = [a[1] * k[2] - a[2] * k[1], a[2] * k[0] - a[0] * k[2], a[0] * k[1] - a[1] * k[0]];
  const l = Math.hypot(...u);
  u = u.map((v) => v / l);
  const w = [k[1] * u[2] - k[2] * u[1], k[2] * u[0] - k[0] * u[2], k[0] * u[1] - k[1] * u[0]],
    C = Math.cos(an),
    S = Math.sin(an),
    q = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([i, j]) => {
      const x = (i * C - j * S) * t,
        y = (i * S + j * C) * t;
      return som(
        c.map((v, d) => v + u[d] * x + w[d] * y),
        [(i + 1) / 2, (1 - j) / 2],
        n,
        m,
      );
    });
  I.push(q[0], q[1], q[2], q[0], q[2], q[3]);
}
const V_ = "rigidmodels/campaign/vegetation/",
  essences = {},
  arbre = (n, f) => {
    const m = `${V_}example/${n}.wsmodel`;
    model(m, "arbre", f);
    essences[n] = { m, d: 0, n: 0 };
  };
const feuillu = (n, H, R, m, s) =>
  arbre(n, () => {
    const g = hasard(n + s);
    rond(0, 0, 0.15, 0.08, -0.2, H * 0.55, M_.bois, 6);
    const houppes = [
      [0, H * 0.66, 0, R],
      ...Array.from({ length: 5 }, (_, i) => {
        const a = i * 1.257 + g(),
          r = R * (0.5 + 0.2 * g());
        return [r * Math.cos(a), H * (0.42 + 0.22 * g()), r * Math.sin(a), R * (0.55 + 0.16 * g())];
      }),
    ];
    for (const [x, y, z, r] of houppes)
      for (let k = 0; k < (r === R ? 15 : 8); k++) {
        const v = g() * 1.5 - 0.5,
          a = g() * TAU,
          q = Math.sqrt(1 - Math.min(1, v * v)),
          d = [q * Math.cos(a), v, q * Math.sin(a)];
        carte(
          [x + d[0] * r * 0.62, y + d[1] * r * 0.56, z + d[2] * r * 0.62],
          [d[0] + 0.5 * (g() - 0.5), d[1] + 0.35, d[2] + 0.5 * (g() - 0.5)],
          r * 0.62,
          m,
          g() * TAU,
        );
      }
  });
feuillu("tree_large_01", 3.4, 1.15, F_.chene, 1);
feuillu("tree_large_02", 3.7, 1.05, F_.hetre, 2);
feuillu("tree_large_03", 3.1, 1.25, F_.sombre, 3);
feuillu("tree_large_04", 3.3, 1.1, F_.or, 4);
feuillu("tree_small_01", 2.3, 0.82, F_.hetre, 5);
feuillu("tree_small_02", 2.1, 0.86, F_.chene, 6);
const pin = (n, H, R, m, s) =>
  arbre(n, () => {
    const g = hasard(n + s);
    rond(0, 0, 0.1, 0.03, -0.2, H * 0.9, M_.bois, 5);
    const et = 7;
    for (let j = 0; j < et; j++) {
      const q = j / et,
        r = R * (1 - q) ** 0.85 + 0.1,
        y = H * (0.2 + 0.74 * q),
        k = 7 - (j >> 1);
      for (let i = 0; i < k; i++) {
        const a = ((i + j * 0.5 + 0.25 * g()) / k) * TAU,
          c = Math.cos(a),
          t = Math.sin(a),
          b = r * 0.62,
          dy = -r * 0.5,
          h = 0.14 * H * (1 - q * 0.5),
          A = [0, y + h, 0],
          B = [c * r, y + dy, t * r],
          n_ = [c * 0.7, 0.8, t * 0.7],
          id = [
            [A, -b * 0.35, 0, 0],
            [A, b * 0.35, 1, 0],
            [B, b, 1, 1],
            [B, -b, 0, 1],
          ].map(([p, w, u, v]) => som([p[0] - t * w, p[1], p[2] + c * w], [u, v], n_, m));
        I.push(id[0], id[1], id[2], id[0], id[2], id[3]);
      }
    }
    carte([0, H * 0.95, 0], [1, 0, 0.2], 0.2, m, Math.PI);
    carte([0, H * 0.95, 0], [-0.2, 0, 1], 0.2, m, Math.PI);
  });
pin("tree_small_03", 2.6, 0.72, F_.pin, 1);
pin("tree_large_mtn_01", 4, 0.95, F_.pin, 2);
pin("tree_large_mtn_02", 3.6, 0.85, F_.pin2, 3);
pin("tree_large_mtn_04", 3.1, 0.9, F_.pin, 4);
[2.9, 2.6, 3.2, 2.2].forEach((h, i) => pin(`tree_small_snow_0${i + 1}`, h, 0.75, F_.neige, i));
[F_.chene, F_.hetre, F_.sombre, F_.or].forEach((m, i) =>
  arbre(`shrubs_0${i + 1}`, () => {
    const g = hasard("shrub" + i);
    for (let k = 0; k < 9; k++) {
      const a = g() * TAU;
      carte(
        [0.3 * Math.cos(a), 0.22 + 0.2 * g(), 0.3 * Math.sin(a)],
        [Math.cos(a), 0.9, Math.sin(a)],
        0.32,
        m,
        g() * TAU,
      );
    }
  }),
);

// ---- what people built
const B_ = "rigidmodels/campaign/settlements/bretonnia/",
  MUR = [M_.colomb, M_.colomb, M_.pierre],
  TOIT = [M_.chaume, M_.tuile, M_.ardoise];
[
  [0.26, 0.17, 0.24, 0.22, 0, 0],
  [0.3, 0.19, 0.3, 0.26, 0, 1],
  [0.34, 0.2, 0.26, 0.25, 2, 2],
  [0.24, 0.2, 0.34, 0.3, 0, 0],
].forEach(([l, p, h, t, m, r], i) =>
  model(`${B_}brt_house_${i + 1}.rigid_model_v2`, "objet", () => {
    maison(0, 0, 0, l, p, h, t, MUR[m], TOIT[r]);
    boite(l * 0.5, 0, 0, 0.03, 0.03, h, h + t + 0.08, M_.pierre2, 1.6);
    if (i === 1) maison(-l * 0.4, p * 1.2, Math.PI / 2, 0.16, 0.12, h * 0.7, 0.16, M_.colomb, M_.tuile);
  }),
);
model("rigidmodels/campaign/generic_props/bridges/bridge_stone.rigid_model_v2", "objet", () => {
  const n = 24,
    dos = (x) => 3.1 + 1.5 * (1 - (x / 7) ** 2),
    arche = (x) => (Math.abs(x) < 4.9 ? 0.9 + 2.9 * Math.sqrt(1 - (x / 4.9) ** 2) : -1.5);
  for (let i = 0; i < n; i++) {
    const a = -7 + (14 * i) / n,
      b = -7 + (14 * (i + 1)) / n;
    face(
      [
        [a, dos(a), -2.4],
        [b, dos(b), -2.4],
        [b, dos(b), 2.4],
        [a, dos(a), 2.4],
      ],
      M_.terre,
      0.2,
      [0, 1, 0],
    );
    for (const s of [-1, 1]) {
      const z = 2.9 * s,
        zi = 2.4 * s;
      face(
        [
          [a, Math.min(arche(a), dos(a) - 0.5), z],
          [b, Math.min(arche(b), dos(b) - 0.5), z],
          [b, dos(b) + 0.75, z],
          [a, dos(a) + 0.75, z],
        ],
        M_.pierre,
        0.3,
        [0, 0, s],
      );
      face(
        [
          [a, dos(a) + 0.75, z],
          [b, dos(b) + 0.75, z],
          [b, dos(b) + 0.75, zi],
          [a, dos(a) + 0.75, zi],
        ],
        M_.pierre,
        0.3,
        [0, 1, 0],
      );
      face(
        [
          [a, dos(a), zi],
          [b, dos(b), zi],
          [b, dos(b) + 0.75, zi],
          [a, dos(a) + 0.75, zi],
        ],
        M_.pierre2,
        0.3,
        [0, 0, -s],
      );
    }
  }
});
const champ = (n, m, h) =>
  model(`${B_}brt_farm_${n}.rigid_model_v2`, "objet", () => {
    for (let k = 0; k < 5; k++) boite(0, -0.52 + k * 0.26, 0, 0.78, 0.1, -0.1, h, m, 1.1);
    for (const [x, z, a, l] of [
      [0, -0.7, 0, 0.86],
      [0, 0.7, 0, 0.86],
      [-0.86, 0, Math.PI / 2, 0.7],
      [0.86, 0, Math.PI / 2, 0.7],
    ])
      boite(x, z, a, l, 0.012, 0.04, 0.07, M_.bois);
  });
champ("wheat", M_.ble, 0.09);
champ("vineyard", M_.vigne, 0.12);
champ("crop", M_.vigne, 0.05);
model(`${B_}example_windmill.rigid_model_v2`, "objet", () => {
  rond(0, 0, 0.2, 0.15, -0.2, 0.62, M_.pierre, 12);
  rond(0, 0, 0.2, 0.01, 0.62, 0.92, M_.ardoise, 12);
  for (let k = 0; k < 4; k++) {
    const a = (k * TAU) / 4 + 0.5,
      c = Math.cos(a),
      s = Math.sin(a),
      q = (r, w) => [r * c - w * s, 0.66 + r * s + w * c, -0.23];
    face([q(0.05, -0.01), q(0.52, -0.01), q(0.52, 0.11), q(0.05, 0.11)], k % 2 ? M_.rouge : M_.colomb, 1);
  }
});
const chapelle = (x, z, a, e = 1) => {
  maison(x, z, a, 0.34 * e, 0.17 * e, 0.3 * e, 0.3 * e, M_.pierre, M_.ardoise);
  const p = tourne(x, z, a, [-0.4 * e, 0, 0]);
  tour(p[0], p[2], 0.1 * e, 0.62 * e, 0.5 * e, { y: -0.2 });
};
model(`${B_}example_grail_chapel.rigid_model_v2`, "objet", () => chapelle(0, 0, 0));
model(`${B_}example_menhirs.rigid_model_v2`, "objet", () => {
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU,
      x = 0.7 * Math.cos(a),
      z = 0.7 * Math.sin(a),
      n = V.length;
    bloc(0.07, 0.42 + 0.16 * (k % 3), 0.05, 60 + k, M_.falaise, 6);
    for (let i = n; i < V.length; i++) {
      V[i][0] += x;
      V[i][2] += z;
      V[i][1] -= 0.06;
    }
  }
});
for (const [i, r] of [
  [1, 0.42],
  [2, 0.28],
])
  model(`rigidmodels/campaign/generic_props/rocks/example_rock_${i}.rigid_model_v2`, "objet", () =>
    bloc(r, r * 1.1, r * 0.8, 70 + i, M_.falaise, 10),
  );
/** houses all around, their gables to the lanes, never one in another */
function bourg(g, n, r0, r1, libre) {
  const P = [];
  for (let k = 0; k < n * 30 && P.length < n; k++) {
    const a = g() * TAU,
      r = r0 + (r1 - r0) * Math.sqrt(g()),
      x = r * Math.cos(a),
      z = r * Math.sin(a);
    if (!libre(x, z) || P.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.36)) continue;
    P.push([x, z]);
    const q = (g() * 6) | 0;
    maison(
      x,
      z,
      -a + Math.PI / 2 + 0.5 * (g() - 0.5),
      0.13 + 0.06 * g(),
      0.09 + 0.03 * g(),
      0.14 + 0.1 * g(),
      0.14 + 0.05 * g(),
      MUR[q % 3 ? 0 : 2],
      TOIT[[1, 1, 0, 2, 1, 0][q]],
    );
  }
}
model("ville:bretonnia_minor_level_2", "ville", () => {
  const g = hasard("village"),
    n = 9,
    P = Array.from({ length: n + 1 }, (_, i) => {
      const a = ((i % n) / n) * TAU + 0.35;
      return [1.55 * Math.cos(a), 1.45 * Math.sin(a)];
    });
  for (let i = 0; i < n; i++) if (i !== 6) mur(P[i], P[i + 1], 0.24, M_.pierre2, 0.04);
  P.slice(0, n).forEach(([x, z], i) =>
    tour(x, z, 0.1, i === 6 || i === 7 ? 0.5 : 0.34, 0.3, { drapeau: i === 6 ? M_.azur : i === 7 ? M_.rouge : 0 }),
  );
  chapelle(0.1, 0.15, 0.5, 1.25);
  tour(-0.45, 0.55, 0.2, 1, 0.6, { drapeau: M_.rouge });
  maison(-0.12, 0.72, 0.25, 0.3, 0.17, 0.5, 0.3, M_.pierre, M_.ardoise);
  bourg(
    g,
    20,
    0.5,
    1.3,
    (x, z) => Math.hypot(x - 0.1, z - 0.15) > 0.5 && Math.hypot(x + 0.3, z - 0.6) > 0.48 && Math.abs(x) > 0.1,
  );
  bourg(g, 14, 1.85, 2.6, (x, z) => Math.abs(x) > 0.28 && Math.abs(z) > 0.22);
});
model("ville:bretonnia_major_level_3", "ville", () => {
  const g = hasard("castle"),
    terrasse = (r0, r1, y0, y1) => rond(0, 0.25, r0, r1, y0, y1, M_.falaise, 26, 0.5),
    anneau = (n, r, dec, z0 = 0.25) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = ((i % n) / n) * TAU + dec;
        return [r * Math.cos(a), z0 + r * Math.sin(a)];
      });
  const E = anneau(12, 2.02, 0.262, 0);
  for (let i = 0; i < 12; i++) if (i !== 8) mur(E[i], E[i + 1], 0.42);
  E.slice(0, 12).forEach(([x, z], i) => {
    const porte = i === 8 || i === 9;
    tour(x, z, porte ? 0.17 : 0.14, porte ? 0.86 : 0.58, porte ? 0.62 : 0.46, {
      drapeau: porte ? M_.azur : i % 3 ? 0 : M_.rouge,
    });
  });
  mur(E[8], E[9], 0.72, M_.pierre, 0.1);
  face(
    [
      [-0.15, -0.1, -2.08],
      [0.15, -0.1, -2.08],
      [0.15, 0.36, -2.08],
      [0, 0.48, -2.08],
      [-0.15, 0.36, -2.08],
    ],
    M_.nuit,
    1,
    [0, 0, -1],
  );
  terrasse(1.18, 1.02, -0.2, 0.55);
  rond(0, 0.25, 1.02, 0.002, 0.55, 0.56, M_.terre, 26, 1);
  const H = anneau(8, 0.98, 0.39);
  for (let i = 0; i < 8; i++) mur(H[i], H[i + 1], 0.98, M_.pierre, 0.05, 0.45);
  H.slice(0, 8).forEach(([x, z], i) =>
    tour(x, z, 0.13, 1.32 + 0.12 * (i % 2), 0.56, { y: 0.35, drapeau: i === 5 ? M_.rouge : i === 2 ? M_.azur : 0 }),
  );
  terrasse(0.66, 0.56, 0.5, 1.05);
  rond(0, 0.25, 0.56, 0.002, 1.05, 1.06, M_.terre, 20, 1);
  boite(0, 0.3, 0, 0.36, 0.27, 1, 1.85, M_.pierre, 1.6);
  maison(0, 0.3, 0, 0.36, 0.27, 1.85, 0.5, M_.pierre, M_.ardoise);
  boite(0.34, 0.02, 0, 0.13, 0.16, 1, 1.6, M_.pierre, 1.6);
  maison(0.34, 0.02, Math.PI / 2, 0.16, 0.13, 1.6, 0.32, M_.pierre, M_.ardoise);
  tour(-0.36, 0.02, 0.14, 2.05, 0.72, { y: 0.9, drapeau: M_.rouge });
  tour(0.38, 0.54, 0.13, 2.25, 0.7, { y: 0.9 });
  tour(-0.36, 0.56, 0.12, 1.95, 0.62, { y: 0.9 });
  tour(0.04, 0.36, 0.2, 2.95, 0.98, { y: 0.9, drapeau: M_.azur });
  tour(0.21, 0.2, 0.07, 2.7, 0.5, { y: 1.8 });
  chapelle(-0.72, -0.92, 0.3, 1.1);
  bourg(
    g,
    46,
    1.28,
    1.86,
    (x, z) => Math.abs(x) > 0.16 && Math.hypot(x + 0.8, z + 0.9) > 0.5 && Math.hypot(x, z - 0.25) > 1.34,
  );
  bourg(g, 22, 2.3, 2.85, (x, z) => Math.abs(x) > 0.3 && Math.abs(z) > 0.25);
});

// ================================================================ the land, before anything is drawn on it
const HEX = [120, 90],
  UX = 0.666325,
  UZ = (UX * 2) / Math.sqrt(3),
  U = [HEX[0] * UX, HEX[1] * UZ],
  [LX, LZ] = U,
  RW = Math.round(LX * 8),
  RH = Math.round(LZ * 8),
  relief = new Float32Array(RW * RH),
  LAC = { x: 58.5, z: 39.5, rx: 5.6, rz: 3.6, y: 0.62 };
const auLac = (x, z) => Math.hypot((x - LAC.x) / LAC.rx, (z - LAC.z) / LAC.rz) + 0.13 * bruit(x / 1.8, z / 1.8, 90);
for (let j = 0; j < RH; j++)
  for (let i = 0; i < RW; i++) {
    const x = ((i + 0.5) / RW) * LX,
      z = LZ - ((j + 0.5) / RH) * LZ;
    let y =
      0.75 +
      0.28 * bruit(x / 11, z / 11, 1) +
      0.13 * bruit(x / 4.5, z / 4.5, 2) +
      0.03 * bruit(x / 1.4, z / 1.4, 3) +
      0.55 * lisse((z - 26) / 26) +
      0.25 * lisse((x - 30) / 40) -
      0.35 * lisse((26 - x) / 26);
    const l = auLac(x, z);
    y += (LAC.y + 0.1 - y) * lisse((1.75 - l) / 0.7);
    y -= 0.55 * lisse((1.02 - l) / 0.22);
    relief[j * RW + i] = y;
  }
const classesN = {
  plaine: 0,
  prairie: 1,
  collines: 2,
  bois: 3,
  foret_dense: 4,
  marais: 5,
  montagne: 6,
  infranchissable: 7,
  vallee_ou_passe: 8,
  riviere: 9,
  fleuve_navigable: 10,
  lac: 11,
  mer: 12,
  foret_infranchissable: 13,
  collines_boisees: 14,
  bois_infranchissable: 15,
  riviere_infranchissable: 16,
  ether: 17,
};
const SW = HEX[0] * 8,
  SH = HEX[1] * 8,
  tapis = new Uint8Array(SW * SH),
  CW = HEX[0] * 4,
  CH = HEX[1] * 4,
  classes = new Uint8Array(CW * CH).fill(1),
  routes = new Uint8Array(CW * CH);
const MEL = Object.fromEntries(["sable", "fleurs", "sec", "herbe"].map((k) => [k, tacheter(noms_sols, k)]));
for (let j = 0; j < SH; j++)
  for (let i = 0; i < SW; i++) {
    const x = ((i + 0.5) / SW) * LX,
      z = LZ - ((j + 0.5) / SH) * LZ,
      a = bruit(x / 5, z / 5, 41) + 0.4 * bruit(x / 1.7, z / 1.7, 42),
      l = auLac(x, z),
      n =
        l < 1.22
          ? l < 1.08
            ? "sand_rocky"
            : "grass_wet"
          : a > 0.5
            ? "grass_flowers"
            : a < -0.62
              ? "grass_dry"
              : z > 58
                ? "grass_tundra"
                : "grass_wet";
    tapis[j * SW + i] = (
      n === "sand_rocky" ? MEL.sable : n === "grass_flowers" ? MEL.fleurs : n === "grass_dry" ? MEL.sec : MEL.herbe
    )(x, z);
  }
for (let j = 0; j < CH; j++)
  for (let i = 0; i < CW; i++)
    if (auLac(((i + 0.5) / CW) * LX, LZ - ((j + 0.5) / CH) * LZ) < 1.02) classes[j * CW + i] = 11;
model("water:lake", "eau", () =>
  face(
    Array.from({ length: 40 }, (_, i) => [
      1.32 * LAC.rx * Math.cos((i / 40) * TAU),
      0,
      1.32 * LAC.rz * Math.sin((i / 40) * TAU),
    ]),
    M_.eau,
    1,
    [0, 1, 0],
  ),
);
const sc = {
  nom: "example",
  source: "example",
  hex: HEX,
  origine_hex: [0, 0],
  origine: [0, 0],
  u: U,
  UX,
  UZ,
  relief: [RW, RH],
  sols,
  noms_sols,
  classes: classesN,
  matieres,
  modeles,
  couches: couches.length,
  instances: [
    { id: "lake", m: "water:lake", M: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [LAC.x, LAC.y, LAC.z], s: "eau", fixe: 1 },
  ],
  arbres: essences,
  eau: [],
  villes: [],
  lieux: [],
  neige: 5.6,
  prefabs: { bretonnia_major_level_3: "Bretonnian city", bretonnia_minor_level_2: "Bretonnian town" },
  cree: "example",
  invente: "Every name on this map is made up.",
};

// ================================================================ the vale, composed with the tools of the window
const c = new Carte(sc, { relief, sols: tapis, classes, routes, arbres: new Float32Array(0) });
let rang = 0;
const fait = (op, o) => c.applique({ id: "v" + rang++, by: "you", op, ...o }),
  bois = (species, radius, density, ...points) => fait("forest", { mode: "plant", species, radius, density, points }),
  obj = (model, x, z, yaw = 0, scale = 1) => fait("place", { model, x, z, yaw, scale });
fait("town", {
  x: 40,
  z: 27.5,
  name: "Aubercourt",
  prefab: "bretonnia_major_level_3",
  dukedom: "Aubercourt",
  rank: "majeure",
});
fait("ridge", {
  points: [
    [-3, 47],
    [9, 51],
    [21, 49],
    [31, 53],
    [42, 51],
  ],
  height: 6.2,
  width: 10,
  mountains: true,
});
fait("ridge", {
  points: [
    [42, 52],
    [52, 52],
    [63, 50],
    [73, 53],
    [84, 50],
  ],
  height: 7.4,
  width: 11,
  mountains: true,
});
fait("ridge", {
  points: [
    [74, 44],
    [77, 36],
    [82, 30],
  ],
  height: 3.6,
  width: 6,
  mountains: true,
});
fait("pass", {
  points: [
    [41, 41.5],
    [40.6, 47],
    [43, 52],
    [42.4, 57],
    [44, 61],
  ],
  width: 4.2,
  rise: 0.5,
  cliffs: true,
  road: true,
});
fait("river", {
  points: [
    [53.6, 38.4],
    [48, 35.6],
    [41, 34.8],
    [34, 34.2],
    [30, 29.5],
    [27.5, 23],
    [20, 19],
    [12, 16.5],
    [5, 11],
    [-2, 9],
  ],
  width: 0.8,
  name: "Clairelle",
  crossable: false,
  source: false,
});
fait("town", {
  x: 47,
  z: 63.5,
  name: "Hautepierre",
  prefab: "bretonnia_minor_level_2",
  dukedom: "Aubercourt",
  yaw: 200,
});
fait("town", { x: 16, z: 26, name: "Vieux-Moulin", prefab: "bretonnia_minor_level_2", dukedom: "Aubercourt", yaw: 60 });
fait("town", { x: 64, z: 18, name: "Sainte-Aude", prefab: "bretonnia_minor_level_2", dukedom: "Aubercourt", yaw: 310 });
fait("road", {
  points: [
    [40, 28.6],
    [40.4, 33],
    [40.9, 37],
    [41, 41.6],
  ],
  name: "The King's Road",
  width: 0.6,
});
fait("road", {
  points: [
    [43.9, 60.8],
    [45, 62.2],
    [46.6, 63.3],
  ],
  width: 0.6,
});
fait("road", {
  points: [
    [39, 27.6],
    [33, 26.6],
    [28.6, 26],
    [22, 26.6],
    [16.8, 26.1],
  ],
  name: "The Miller's Way",
  width: 0.6,
});
fait("road", {
  points: [
    [41, 27.3],
    [48, 24.6],
    [55, 22.4],
    [60, 19],
    [63.2, 18.1],
  ],
  name: "The Pilgrims' Way",
  width: 0.6,
});
fait("road", {
  points: [
    [39.9, 26.6],
    [38.6, 18],
    [41, 10],
    [40, -1],
  ],
  width: 0.6,
});
for (let n = 0; n < 40; n++) {
  const w = controles(c).warnings.find((w) => (w.type === "bridge_off" || w.type === "hard_edge") && w.fix);
  if (!w) break;
  const { op, ...o } = w.fix;
  fait(op, o);
} // the first map somebody sees opens without a red seal : its bridges are laid on their roads, as "Fix it" does
bois("mountain", 2.1, 1.1, [2, 41], [8, 43.6], [15, 43], [22, 42.6]);
bois("mountain", 1.8, 1.1, [25, 45], [31, 46.4], [36, 45]);
bois("mountain", 1.9, 1.1, [47, 44.4], [53, 45], [60, 45.6], [67, 44.6]);
bois("mountain", 1.7, 1, [20, 58], [30, 60.5], [36, 62]);
bois("mountain", 1.7, 1, [54, 60], [64, 60], [74, 61]);
bois("lowland", 3.6, 1, [3, 34], [8, 31.5], [9, 36.5]);
bois("lowland", 3, 1, [70, 32], [72, 26], [76, 20]);
bois("lowland", 3.1, 1, [47, 13], [54, 10], [60, 8]);
bois("lowland", 2.6, 1, [24, 10], [30, 13], [31, 7]);
bois("lowland", 1.5, 0.8, [51, 30.5], [54, 32]);
bois("lowland", 1.4, 0.8, [23.5, 34], [26, 37]);
bois("shrubs", 1.4, 0.5, [45, 32], [36, 31]);
bois("shrubs", 1.6, 0.4, [60, 27], [66, 27]);
for (const [x, z, r] of [
  [44, 17, 1.2],
  [33, 19, 1.1],
  [51, 17.6, 0.9],
  [57, 28.4, 1.3],
  [63, 31, 1.2],
  [70, 12, 1.5],
  [76, 8, 2],
  [68, 5, 1.4],
  [12, 8, 1.7],
  [4, 4, 1.8],
  [17, 5, 1.1],
  [8, 24, 1.2],
  [6, 17, 1.1],
  [15, 38, 1.4],
  [33, 39.6, 1.2],
  [49, 38.8, 1.1],
  [46, 5, 1.3],
  [35, 4, 1.2],
  [23.4, 21, 1],
  [74, 40, 1.2],
  [68, 39, 1.3],
  [10, 57, 1.7],
  [4, 62, 2],
  [15, 64, 1.6],
  [25, 66, 1.5],
  [36, 67, 1.1],
  [56, 66, 1.5],
  [67, 66, 1.8],
  [77, 66, 1.4],
  [51, 57.5, 1.1],
  [29, 33, 0.9],
  [20, 32.6, 0.9],
  [44.5, 11, 0.9],
  [57, 15, 0.9],
])
  bois(z > 56 ? "mountain" : "lowland", r, 0.9, [x, z]);
for (const l of [
  [
    [43, 32],
    [48, 31],
  ],
  [
    [34, 21.6],
    [37, 20],
  ],
  [
    [57, 24],
    [63, 24.4],
  ],
  [
    [20, 15],
    [27, 16.6],
  ],
  [
    [66, 24],
    [70, 21],
  ],
  [
    [10, 20],
    [16, 19.4],
  ],
])
  bois("shrubs", 0.5, 0.7, ...l);
const F = B_ + "brt_farm_",
  M2 = [
    ["wheat", 44.6, 30, 12],
    ["wheat", 46.6, 28.6, 20],
    ["crop", 45.4, 24, -20],
    ["wheat", 35.6, 23.6, 30],
    ["vineyard", 34, 30.4, -12],
    ["vineyard", 35.6, 29.4, -10],
    ["wheat", 12.6, 23, 40],
    ["crop", 14.6, 21.8, 30],
    ["wheat", 19, 29.6, -10],
    ["wheat", 66.4, 21.4, 25],
    ["vineyard", 61, 15, 60],
    ["crop", 67.4, 15, 0],
  ];
for (const [m, x, z, a] of M2) obj(`${F}${m}.rigid_model_v2`, x, z, a, 1.15);
[
  [44, 21.6, 1],
  [47.6, 26.6, 2],
  [36.4, 21.6, 3],
  [32.6, 28.4, 4],
  [13, 28.8, 2],
  [19.8, 23.6, 1],
  [60.4, 21.6, 4],
  [66.8, 17, 3],
  [43.6, 31.4, 1],
  [28.4, 12, 1],
  [50, 62, 4],
].forEach(([x, z, k], i) => obj(`${B_}brt_house_${k}.rigid_model_v2`, x, z, i * 47, 1));
obj(B_ + "example_windmill.rigid_model_v2", 12.6, 26.4, 30, 1.5);
obj(B_ + "example_windmill.rigid_model_v2", 48.6, 21, -20, 1.4);
obj(B_ + "example_grail_chapel.rigid_model_v2", 52.4, 42.2, 40, 1.4);
obj(B_ + "example_menhirs.rigid_model_v2", 27.4, 39.4, 0, 1.3);
for (const [x, z, k] of [
  [37, 40, 1],
  [45.6, 40.4, 1],
  [44.8, 39.4, 2],
  [65, 36, 1],
  [66, 37, 2],
  [21, 38, 1],
  [5, 20, 2],
])
  obj(`rigidmodels/campaign/generic_props/rocks/example_rock_${k}.rigid_model_v2`, x, z, x * 31, 1);
for (const [name, x, z] of [
  ["The Lady's Mirror", LAC.x, LAC.z],
  ["The Wyvern's Stair", 42.8, 51.5],
  ["The Singing Stones", 27.4, 39.4],
  ["Chapel of the Last Vow", 52.4, 42.2],
])
  fait("landmark", { name, x, z });

// ================================================================ laid down for good : the vale becomes the base of the map, with an empty history
sc.instances = [...c.inst.values()].map((i, k) => ({
  ...i,
  id: i.fixe ? i.id : "b" + k,
  dy: undefined,
  M: i.M.map((v) => +v.toFixed(5)),
  p: [i.p[0], c.yDe(i) - (i.s === "mont" ? c.haut(i.p[0], i.p[2]) : 0), i.p[2]].map((v) => +v.toFixed(4)),
}));
sc.villes = c.villes.map(({ neuf, ...v }) => v);
sc.lieux = c.lieux.map(({ id, ...l }) => l);
sc.eau = c.eau.map(({ id, ...e }) => ({
  ...e,
  x: e.x.map((v) => +v.toFixed(3)),
  z: e.z.map((v) => +v.toFixed(3)),
  demi: e.demi.map((v) => +v.toFixed(3)),
  y: e.y.map((v) => +v.toFixed(3)),
}));
const semis = [];
c.essences.forEach((n, e) => {
  const l = c.arb.filter((a) => !a.mort && a.e === e);
  essences[n].d = semis.length / 4;
  essences[n].n = l.length;
  for (const a of l) semis.push(a.x, a.z, a.l, a.t);
});
const sommets = Buffer.alloc(V.length * 20);
V.forEach((v, i) => {
  const o = i * 20;
  for (let k = 0; k < 3; k++) sommets.writeFloatLE(v[k], o + 4 * k);
  sommets.writeUInt16LE(moitie(v[3]), o + 12);
  sommets.writeUInt16LE(moitie(v[4]), o + 14);
  for (let k = 0; k < 3; k++) sommets.writeInt8(Math.round(borne(v[5 + k], -1, 1) * 127), o + 16 + k);
  sommets.writeUInt8(v[8], o + 19);
});
const octets = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength),
  dossier = process.argv[2] || join(dirname(dirname(fileURLToPath(import.meta.url))), "maps", "example", "base");
await mkdir(dossier, { recursive: true });
for (const m of Object.keys(sc.modeles)) if (m.startsWith("life:")) delete sc.modeles[m]; // fires and lights are added when a map opens, never written in it
for (const [f, d] of Object.entries({
  "relief.bin": octets(c.C.H.a),
  "sols.bin": octets(c.C.S.a),
  "classes.bin": octets(c.C.T.a),
  "routes.bin": octets(c.C.R.a),
  "arbres.bin": octets(new Float32Array(semis)),
  "sommets.bin": sommets,
  "indices.bin": octets(new Uint32Array(I)),
  "textures.bin": Buffer.concat(couches.map(octets)),
  "scene.json": JSON.stringify(sc),
}))
  await writeFile(join(dossier, f), d);
console.log(
  `The example map is drawn: ${HEX.join(" x ")} hexes, ${sc.villes.length} towns, ${semis.length / 4} trees, ${V.length} vertices, ${couches.length} textures`,
);
