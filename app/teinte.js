// teinte.js - the tint of the ground : one more picture over the grounds, lighter here, darker there. Measured on the game's own great map (24.12.2026) : three quarters of it keep one neutral grey, the rest is wide soft patches of light and dark, with next to no colour, and never a hard edge.
// The compiler of the game keeps half of it over the grey. How the game lays it on the ground is a supposition, not seen in game yet : ground x 2 x tint.
import { borne, lisse } from "./noyau.js";
export const NEUTRE = 0x808080,
  CLAIR = 0xd7d7d7,
  SOMBRE = 0x282828;
const R = (v) => v & 255,
  V = (v) => (v >> 8) & 255,
  B = (v) => (v >> 16) & 255,
  colle = (r, g, b) => (Math.round(r) | (Math.round(g) << 8) | (Math.round(b) << 16)) >>> 0;
/** the layer is made the first time it is needed : a map without a tint carries nothing. One number per pixel, red first */
export function couche(c) {
  if (!c.C.K) {
    const f = c.W * c.H > 4e5 ? 2 : 4,
      w = c.W * f,
      h = c.H * f;
    c.C.K = { a: new Uint32Array(w * h).fill(NEUTRE), w, h };
    c.sale.K = [0, 0, w, h];
  }
  return c.C.K;
}
export const peinte = (c) => !!c.C.K && c.C.K.a.some((v) => v !== NEUTRE);
const deHexa = (t) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(t || "");
  if (!m) throw Error("The colour is written #rrggbb");
  const n = parseInt(m[1], 16);
  return colle(n >> 16, (n >> 8) & 255, n & 255);
};
/** what the land itself asks for, at one place : damp ground is darker and greener, a hollow darker, a back lighter and warm, a height paler, the side of a road worn and dusty. No chance in it : the same land gives the same tint */
export function conseil(c, x, z) {
  const e = c.cl,
    eau = [e.riviere, e.riviere_infranchissable, e.fleuve_navigable, e.lac, e.mer],
    d = (a, b) => [borne(x + a, 0.05, c.LX - 0.05), borne(z + b, 0.05, c.LZ - 0.05)],
    h = c.haut(x, z);
  let som = 0,
    n = 0,
    pluie = 0,
    pas = 0;
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6,
      C = Math.cos(a),
      S = Math.sin(a);
    for (const r of [1.6, 3.4]) {
      som += c.haut(...d(C * r, S * r));
      n++;
    }
    for (const [r, w] of [
      [0.6, 1],
      [1.3, 0.7],
      [2.2, 0.4],
    ])
      if (eau.includes(c.val("T", ...d(C * r, S * r)))) pluie = Math.max(pluie, w);
    for (const [r, w] of [
      [0.35, 1],
      [0.8, 0.6],
      [1.3, 0.25],
    ])
      if (c.val("R", ...d(C * r, S * r))) pas = Math.max(pas, w);
  }
  const dos = borne((h - som / n) / 1.1, -1, 1),
    sommet = lisse((h - 5) / 8),
    D = Math.max(dos, 0),
    Cx = Math.max(-dos, 0);
  return [
    128 - 30 * pluie + 26 * D - 20 * Cx + 12 * sommet + 12 * pas,
    128 - 16 * pluie + 22 * D - 14 * Cx + 14 * sommet + 2 * pas,
    128 - 26 * pluie + 8 * D - 16 * Cx + 18 * sommet - 16 * pas,
  ];
}
/** one dab. A stroke never goes twice over the same ground : each pixel keeps the strongest dab, counted from what lay there before the stroke */
export function teint(c, op, x, z) {
  const q = couche(c),
    a = q.a,
    r = op.radius,
    f = op.strength ?? 0.5,
    bord = Math.max(0.35, op.edge ?? 0.8),
    m = (op.v ??= new Map()),
    g = (op.g ??= new Map()),
    P = 0.6,
    but =
      op.mode === "land"
        ? null
        : op.mode === "clear"
          ? NEUTRE
          : op.mode === "dark"
            ? SOMBRE
            : op.mode === "colour"
              ? deHexa(op.colour)
              : CLAIR;
  if (g.d && Math.hypot(x - g.d[0], z - g.d[1]) < r * 0.12) return;
  g.d = [x, z]; // two dabs that nearly cover each other are one : a wide brush stays light
  const noeud = (i, j) => {
      const k = i * 65536 + j;
      let v = g.get(k);
      if (!v) g.set(k, (v = conseil(c, i * P, j * P)));
      return v;
    },
    ici = (X, Z) => {
      const u = X / P,
        v = Z / P,
        i = u | 0,
        j = v | 0,
        s = u - i,
        t = v - j,
        A = noeud(i, j),
        E = noeud(i + 1, j),
        F = noeud(i, j + 1),
        H = noeud(i + 1, j + 1);
      return [0, 1, 2].map((k) => (A[k] * (1 - s) + E[k] * s) * (1 - t) + (F[k] * (1 - s) + H[k] * s) * t);
    };
  c.disque("K", x, z, r, (i, d, X, Z) => {
    const w = f * lisse((1 - d / r) / bord);
    if (w <= 0) return;
    const o = m.get(i);
    if (o && o[1] >= w) return;
    const v = o ? o[0] : a[i];
    m.set(i, [v, w]);
    const [p, s, t] = but == null ? ici(X, Z) : [R(but), V(but), B(but)];
    a[i] = colle(R(v) + (p - R(v)) * w, V(v) + (s - V(v)) * w, B(v) + (t - B(v)) * w);
  });
}
