// minicarte.js - the map as an old parchment, for the corner of the window and for the game : one drawing, plain numbers, no canvas, so that a worker and the preparation give the same picture.
// What it shows : coasts, rivers, woods, hills, massifs, provinces. Never a town, a ship nor a name : the game writes and colours over it.
import { borne, bruit, hasard, lisse } from "./noyau.js";
import { autour, caseP, classeP, lieuP, mouille, teintes } from "./regions.js";
import { jouable } from "./jouable.js";
/** how strongly the game lays the colour of an owner on the parchment, measured on a capture of the Season */
export const FORCE = 0.42;
const PAPIER = [226, 201, 169],
  CLAIR = [240, 219, 184],
  ENCRE = [44, 33, 26],
  TRAIT = [30, 22, 18];

/** who holds a region, as the colours chosen by the author name them */
export const tenant = (r) => r.faction || r.owner || "";
/** the colours chosen by the author for the drawing : holder -> [r, g, b] */
export const choisies = (c) =>
  new Map(
    Object.entries(c.campagne?.art?.colours || {}).map(([k, v]) => [
      k,
      [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)),
    ]),
  );
/** region -> colour, 0..255. "owners" : what the game will show on the first turn ; "provinces" : one pigment for each, or the colour chosen by hand. A land nobody holds stays bare paper among the owners */
export function couleursDe(c, mode = "provinces", factions = []) {
  const auto = teintes(c),
    de = new Map(factions.flatMap((f) => [[f.key, f.colour], ...(f.twin ? [] : [[f.name, f.colour]])])),
    inconnus = new Map(),
    o = new Map(),
    main = choisies(c);
  for (const r of c.regions) {
    if (r.sea || r.void) continue;
    const t = r.rgb || (auto.get(r.id) || [0.5, 0.5, 0.5]).map((v) => Math.round(v * 255));
    if (mode !== "owners") {
      o.set(r.id, t);
      continue;
    }
    if ((!r.owner && !r.faction) || /^ruins?$/i.test(r.owner || "")) continue;
    const f = main.get(tenant(r)) || de.get(r.faction) || de.get(r.owner);
    if (f) o.set(r.id, f);
    else {
      if (!inconnus.has(r.owner)) inconnus.set(r.owner, t);
      o.set(r.id, inconnus.get(r.owner));
    }
  }
  return mode === "owners" ? ecarte(c, o, main) : o;
}
// ---- neighbours that look alike. What the eye sees is the colour laid on the parchment, so that is what is compared (CIE Lab)
const lab = ([r, v, b]) => {
  const f = (q) => {
      q /= 255;
      return q > 0.04045 ? ((q + 0.055) / 1.055) ** 2.4 : q / 12.92;
    },
    [R, V, B] = [f(r), f(v), f(b)],
    g = (q) => (q > 0.008856 ? Math.cbrt(q) : 7.787 * q + 16 / 116),
    x = g((0.4124 * R + 0.3576 * V + 0.1805 * B) / 0.9505),
    y = g(0.2126 * R + 0.7152 * V + 0.0722 * B),
    z = g((0.0193 * R + 0.1192 * V + 0.9505 * B) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
const deLab = ([L, a, b]) => {
  const y = (L + 16) / 116,
    g = (q) => (q ** 3 > 0.008856 ? q ** 3 : (q - 16 / 116) / 7.787),
    X = 0.9505 * g(y + a / 500),
    Y = g(y),
    Z = 1.089 * g(y - b / 200),
    f = (q) => (q <= 0.0031308 ? 12.92 * q : 1.055 * q ** (1 / 2.4) - 0.055),
    o = [
      3.2406 * X - 1.5372 * Y - 0.4986 * Z,
      -0.9689 * X + 1.8758 * Y + 0.0415 * Z,
      0.0557 * X - 0.204 * Y + 1.057 * Z,
    ].map((q) => 255 * f(q));
  return o.some((v) => v < -4 || v > 259) ? null : o.map((v) => Math.round(borne(v, 0, 255)));
};
const pose = (C) => lab(PAPIER.map((p, i) => p + (C[i] - p) * FORCE)),
  loin = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]),
  cotes = new WeakMap();
/** how far apart two neighbours must stand on the parchment to be told from one another */
export const DISTINCT = 9;
/** the pairs of owners that touch, a great river between them or not (nine hexes). A secret land is not told */
function voisinages(c) {
  if (cotes.has(c.regions)) return cotes.get(c.regions);
  const a = c.C.P.a,
    de = new Map(
      c.regions.filter((r) => !r.sea && !r.void && !r.secret).map((r) => [r.id, r.faction || r.owner || ""]),
    ),
    vus = new Set(),
    V = new Map(),
    lie = (p, q) => {
      if (p === q || !p || !q) return;
      const k = p < q ? p * 65536 + q : q * 65536 + p;
      if (vus.has(k)) return;
      vus.add(k);
      const m = de.get(p),
        n = de.get(q);
      if (m == null || n == null || m === n) return;
      for (const [x, y] of [
        [m, n],
        [n, m],
      ])
        (V.get(x) || V.set(x, new Set()).get(x)).add(y);
    };
  for (let j = 0, k = 0; j < c.H; j++)
    for (let i = 0; i < c.W; i++, k++)
      for (let d = 1; d < 10; d++) {
        if (i + d < c.W) lie(a[k], a[k + d]);
        if (j + d < c.H) lie(a[k], a[k + d * c.W]);
      }
  const o = { de, V };
  cotes.set(c.regions, o);
  return o;
}
/** the pairs of neighbours that still look alike : [owner, owner, distance] */
export function confondus(c, couleurs, seuil = DISTINCT) {
  const { de, V } = voisinages(c),
    C = new Map();
  for (const [i, n] of de) if (couleurs.has(i)) C.set(n, pose(couleurs.get(i)));
  const L = [];
  for (const [n, S] of V)
    for (const m of S)
      if (n < m) {
        const d = loin(C.get(n) || pose(PAPIER), C.get(m) || pose(PAPIER));
        if (d < seuil) L.push([n, m, d]);
      }
  return L;
}
/** parts the neighbours whose colours look alike, and deepens the near whites, which look like holes in the sheet : each keeps its family, a little lighter, deeper or warmer. Who has no such neighbour keeps its true colour, and so do the owners named in `fixes` */
export function ecarte(c, o, fixes = null) {
  const { de, V } = voisinages(c),
    G = new Map(),
    nu = pose(PAPIER);
  for (const [i, n] of de)
    if (o.has(i) && !G.has(n)) {
      const [L0, a, b] = lab(o.get(i)),
        L = Math.min(L0, 78),
        K = Math.hypot(a, b),
        t = Math.atan2(b, a),
        v0 = (L < L0 && deLab([L, a, b])) || o.get(i),
        l = [{ rvb: v0, p: pose(v0), prix: 0 }];
      if (fixes?.has(n)) {
        l[0] = { rvb: o.get(i), p: pose(o.get(i)), prix: 0 };
        G.set(n, { l, v: l[0] });
        continue;
      }
      for (const dl of [-36, -27, -18, -9, 0, 9, 18, 27, 36, 45, 54])
        for (const dt of K > 9 ? [-0.3, -0.15, 0, 0.15, 0.3] : [0])
          for (const dk of K > 9 ? [0.6, 1, 1.4] : K > 2 ? [1, 3, 5] : [1]) {
            if (L + dl < 14 || L + dl > 82 || (!dl && !dt && dk === 1)) continue;
            const q = deLab([L + dl, K * dk * Math.cos(t + dt), K * dk * Math.sin(t + dt)]);
            if (q) l.push({ rvb: q, p: pose(q), prix: (dl / 27) ** 2 + (dt / 0.3) ** 2 + ((dk - 1) / 0.4) ** 2 });
          }
      G.set(n, { l, v: l[0] });
    }
  const gene = (n, x) => {
    let s = x.prix * 0.25 + Math.max(0, 7 - loin(x.p, nu)) ** 2;
    for (const m of V.get(n) || []) {
      const d = loin(x.p, G.get(m)?.v.p || nu);
      if (d < DISTINCT + 1) s += (DISTINCT + 1 - d) ** 2;
    }
    return s;
  };
  for (let tour = 0; tour < 12; tour++) {
    let bouge = false;
    for (const [n, g] of G) {
      let s = gene(n, g.v);
      for (const x of g.l) {
        const t = gene(n, x);
        if (t < s - 1e-6) {
          s = t;
          g.v = x;
          bouge = true;
        }
      }
    }
    if (!bouge) break;
    if (tour > 2) continue;
    for (const [n, g] of G)
      for (const m of V.get(n) || []) {
        const h = G.get(m);
        if (!h || n > m || loin(g.v.p, h.v.p) >= DISTINCT) continue;
        const av = h.v;
        let s = 1e9,
          bon = null;
        for (const y of h.l) {
          h.v = y;
          const e = gene(m, y);
          for (const x of g.l) {
            const d = gene(n, x) + e - Math.max(0, DISTINCT + 1 - loin(g.v.p, y.p)) ** 2;
            if (d < s) {
              s = d;
              bon = [x, y];
            }
          }
        }
        h.v = av;
        if (bon) [g.v, h.v] = bon;
      } // two that hold each other move together
  }
  return new Map([...o].map(([i, q]) => [i, G.get(de.get(i))?.v.rvb || q]));
}
/** a soft blur : three passes of a sliding mean, or a short true one when it is thin */
function flou(a, w, h, s) {
  if (s < 2.2) {
    const r = Math.max(1, Math.ceil(s * 2.4)),
      K = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s))),
      t = K.reduce((p, q) => p + q, 0),
      b = new Float32Array(w * h),
      o = new Float32Array(w * h);
    K.forEach((v, i) => {
      K[i] = v / t;
    });
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let v = 0;
        for (let i = -r; i <= r; i++) v += K[i + r] * a[y * w + (x + i < 0 ? 0 : x + i >= w ? w - 1 : x + i)];
        b[y * w + x] = v;
      }
    for (let y = 0; y < h; y++)
      for (let i = -r; i <= r; i++) {
        const k = K[i + r],
          l = (y + i < 0 ? 0 : y + i >= h ? h - 1 : y + i) * w,
          m = y * w;
        for (let x = 0; x < w; x++) o[m + x] += k * b[l + x];
      }
    return o;
  }
  const r = Math.max(1, Math.round(s * 0.98)),
    n = 2 * r + 1;
  let p = Float32Array.from(a),
    q = new Float32Array(w * h);
  const passe = (L, pas, N, saut) => {
    for (let l = 0; l < L; l++) {
      const d = l * saut,
        f = d + (N - 1) * pas;
      let v = p[d] * r;
      for (let i = 0; i < r; i++) v += p[d + Math.min(i, N - 1) * pas];
      for (let i = 0; i < N; i++) {
        v += p[i + r < N ? d + (i + r) * pas : f];
        q[d + i * pas] = v / n;
        v -= p[i - r >= 0 ? d + (i - r) * pas : d];
      }
    }
    [p, q] = [q, p];
  };
  for (let i = 0; i < 3; i++) {
    passe(h, 1, w, w);
    passe(w, w, h, 1);
  }
  return p;
}
/** the owners of the land, hex by hex, without the regions kept secret : their land goes to whoever stands beside it, closed ground included, so that nothing shows on a picture. `sol`, when given, receives for each secret hex the hex beside it whose ground it wears */
export function sansSecret(c, sol = null) {
  const S = new Set(c.regions.filter((r) => r.secret).map((r) => r.id));
  if (!S.size) return c.C.P.a;
  const a = c.C.P.a.slice();
  let bord = [],
    o = [];
  const reste = [];
  for (let k = 0; k < a.length; k++) if (S.has(a[k])) reste.push(k);
  const m = mouille(c);
  for (const sec of [true, false]) {
    // the land beside it first, the sea only for an island
    for (const k of reste)
      if (S.has(a[k])) {
        autour(c, k, o).forEach((q) => {
          if (!S.has(a[q]) && !(sec && m[classeP(c, q)])) bord.push([k, a[q], q]);
        });
        o = [];
      }
    while (bord.length) {
      const n = [];
      for (const [k, v, s] of bord) {
        if (!S.has(a[k])) continue;
        a[k] = v;
        if (sec) sol?.set(k, s);
        for (const q of autour(c, k)) if (S.has(a[q])) n.push([q, v, s]);
      }
      bord = n;
    }
  }
  for (const k of reste) if (S.has(a[k])) a[k] = 0;
  return a;
}
/** the open land of a campaign, with some room around it : [west, south, east, north], for a picture that shows it and not the empty sea. The whole map when it fills it already */
export function cadreDe(c, marge = 0.06) {
  const S = new Set(c.regions.filter((r) => !r.sea && !r.void && !r.secret).map((r) => r.id)),
    m = mouille(c),
    a = c.C.P.a,
    joue = jouable(c).a;
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9;
  for (let k = 0; k < a.length; k++)
    if (joue[k] && S.has(a[k]) && !m[classeP(c, k)]) {
      const [x, z] = lieuP(c, k);
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
  if (x1 < x0) return [0, 0, c.LX, c.LZ];
  const d = Math.max(x1 - x0, z1 - z0) * marge + 2,
    C = [Math.max(0, x0 - d), Math.max(0, z0 - d), Math.min(c.LX, x1 + d), Math.min(c.LZ, z1 + d)];
  return (C[2] - C[0]) * (C[3] - C[1]) > 0.8 * c.LX * c.LZ ? [0, 0, c.LX, c.LZ] : C;
}
/** the same picture at another size : the mean of what each point covers when it shrinks, a soft step when it grows. What is transparent weighs nothing. `part` : only a piece of it, [left, top, right, bottom] from 0 to 1 */
export function mets(im, w, h, [g, t_, d, b_] = [0, 0, 1, 1]) {
  if (im.w === w && im.h === h && !g && !t_ && d === 1 && b_ === 1) return im;
  const o = new Uint8Array(w * h * 4),
    ax = (n, m, p, f) =>
      Array.from({ length: m }, (_, i) => {
        const s = (n * (f - p)) / m,
          o = n * p;
        if (s <= 1) {
          const x = Math.max(0, Math.min(n - 1, o + (i + 0.5) * s - 0.5)),
            a = Math.floor(x),
            f = x - a;
          return f && a + 1 < n
            ? [
                [a, 1 - f],
                [a + 1, f],
              ]
            : [[a, 1]];
        }
        const L = [];
        for (let k = Math.max(0, Math.floor(o + i * s)); k < Math.min(n, Math.ceil(o + (i + 1) * s - 1e-9)); k++)
          L.push([k, Math.min(k + 1, o + (i + 1) * s) - Math.max(k, o + i * s)]);
        const t = L.reduce((p, q) => p + q[1], 0);
        return L.map(([k, v]) => [k, v / t]);
      }),
    X = ax(im.w, w, g, d),
    Y = ax(im.h, h, t_, b_);
  for (let y = 0, q = 0; y < h; y++)
    for (let x = 0; x < w; x++, q += 4) {
      let r = 0,
        v = 0,
        b = 0,
        t = 0;
      for (const [j, f] of Y[y])
        for (const [i, g] of X[x]) {
          const p = (j * im.w + i) * 4,
            k = f * g * im.a[p + 3];
          r += k * im.a[p];
          v += k * im.a[p + 1];
          b += k * im.a[p + 2];
          t += k;
        }
      if (t > 0) {
        o[q] = Math.round(r / t);
        o[q + 1] = Math.round(v / t);
        o[q + 2] = Math.round(b / t);
        o[q + 3] = Math.round(t);
      }
    }
  return { w, h, a: o };
}
/** what a picture made by hand was drawn from : when one of these changes, a whole picture no longer tells the truth. Short marks, the same on every computer */
export function sceauDe(c) {
  const m = (a) => {
    let h = 2166136261;
    for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 16777619);
    return (h >>> 0).toString(36);
  };
  return {
    ground: m(c.C.T.a),
    borders: m(c.C.P.a),
    mountains: m(
      [...c.inst.values()]
        .filter((i) => i.s === "mont")
        .flatMap((i) => [i.p[0] * 8, i.p[2] * 8, c.rayon(i) * 8].map(Math.round))
        .sort((a, b) => a - b),
    ),
  };
}
/** for each whole picture of the author, what has changed on the map since : { minimap: ["borders"] } */
export function perimes(c) {
  const A = c.campagne?.art || {},
    L = ["minimap", "zoomed"].filter((u) => A[u]?.how === "whole" && A[u].seal);
  if (!L.length) return {};
  const s = sceauDe(c);
  return Object.fromEntries(
    L.map((u) => [u, Object.keys(s).filter((k) => A[u].seal[k] !== s[k])]).filter(([, l]) => l.length),
  );
}
/** how strongly the woods, the mountains and the borders are drawn, 1 by default */
export const FORCES = ["woods", "mountains", "borders"];
export const forcesDe = (c) => Object.fromEntries(FORCES.map((k) => [k, c.campagne?.art?.[k] ?? 1]));
/** the picture, w by h, four values a pixel. o.dessus : { w, h, a } a picture of the author laid over the drawing, for the whole map ; o.forces : { woods, mountains, borders }, from 0 to 2. o.couleurs : Map of region -> [r, g, b] 0..255, laid the way the game does ; without it the bare parchment, which is what the game wants. o.cadre : a part of the map only, as cadreDe gives it. o.gras : how many times wider the borders are, for a sheet the game will show much smaller. o.leger : for a small size on the screen, where close strokes would make stains : washes for the woods, the great summits alone, and faint */
export function dessine(c, w, h, o = {}) {
  const [ox, bas, est, top] = o.cadre || [0, 0, c.LX, c.LZ],
    N = w * h,
    { woods: fB = 1, mountains: fM = 1, borders: fF = 1 } = o.forces || {},
    u = (Math.sqrt(N) / 900) * borne(Math.sqrt(420 / ((est - ox) / c.UX)), 0.56, 1),
    T = c.C.T,
    k = c.cl,
    ex = (est - ox) / w,
    ez = (top - bas) / h,
    Tx = T.w / c.LX,
    Tz = T.h / c.LZ,
    g = hasard("minimap"),
    al = (a, b) => a + (b - a) * g(),
    F = () => new Float32Array(N);
  // ---- what stands where
  const eau = new Uint8Array(256),
    bois = new Uint8Array(256),
    mont = new Uint8Array(256),
    col = new Uint8Array(256),
    met = (s, ...n) =>
      n.forEach((q) => {
        if (k[q] != null) s[k[q]] = 1;
      });
  met(eau, "mer", "lac", "fleuve_navigable", "ether");
  met(bois, "bois", "foret_dense", "foret_infranchissable", "bois_infranchissable", "collines_boisees");
  met(col, "collines", "collines_boisees");
  const mE = F(),
    mB = F(),
    mR = F(),
    mC = F(),
    pas = Math.max(1, Math.min(4, Math.round((Tx * ex) / 2))); // a large map is read at several points for each pixel
  const sol = new Map(),
    a = sansSecret(c, sol),
    vetu = sol.size
      ? (x, z, v) => {
          const q = sol.get(caseP(c, borne(x, 0, c.LX - 1e-3), borne(z, 1e-3, c.LZ - 1e-3)));
          return q == null ? v : classeP(c, q);
        }
      : null;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let e = 0,
        b = 0,
        m = 0,
        l = 0;
      for (let j = 0; j < pas; j++)
        for (let i = 0; i < pas; i++) {
          let v =
            T.a[
              Math.min(T.h - 1, ((c.LZ - top + (y + (j + 0.5) / pas) * ez) * Tz) | 0) * T.w +
                Math.min(T.w - 1, ((ox + (x + (i + 0.5) / pas) * ex) * Tx) | 0)
            ];
          if (vetu) v = vetu(ox + (x + (i + 0.5) / pas) * ex, top - (y + (j + 0.5) / pas) * ez, v);
          e += eau[v];
          b += bois[v];
          l += col[v];
          if (v === k.montagne || (v === k.infranchissable && c.haut(ox + (x + 0.5) * ex, top - (y + 0.5) * ez) > 2.2))
            m++;
        }
      const q = y * w + x,
        n = pas * pas;
      mE[q] = e / n;
      mB[q] = b / n;
      mR[q] = m / n;
      mC[q] = l / n;
    }
  for (const i of c.inst.values())
    if (i.s === "mont") {
      const r = c.rayon(i) * 0.8,
        X = (i.p[0] - ox) / ex,
        Y = (top - i.p[2]) / ez,
        R = r / ex;
      if (R < 0.4) continue;
      for (let y = Math.max(0, (Y - R) | 0); y <= Math.min(h - 1, Y + R); y++)
        for (let x = Math.max(0, (X - R) | 0); x <= Math.min(w - 1, X + R); x++)
          if (Math.hypot(x - X, y - Y) < R) mR[y * w + x] = 1;
    }
  const n1 = (x, y, s, i) =>
    (bruit((x * 0.82 + y * 0.57) / (s * u) + 31.7 * i, (y * 0.82 - x * 0.57) / (s * u) + 17.3 * i, i) - 0.5) * 2; // turned, so that no trace of its grid runs along the sheet
  const E = flou(mE, w, h, Math.max(1.1 * u, 1.1 / Tx / ex)),
    B = flou(mB, w, h, 2.2 * u),
    M = flou(mR, w, h, 1.8 * u),
    voile = flou(mB, w, h, 4 * u),
    seche = F();
  for (let q = 0; q < N; q++) seche[q] = 1 - mE[q];
  const rive = flou(seche, w, h, 15 * u),
    large = flou(seche, w, h, 46 * u),
    roc = flou(mR, w, h, 4 * u);
  // the land that is not played stays bare paper : jouable.js
  const joue = c.regions.length ? o.jouable || jouable(c).a : null;
  // ---- ink : small strokes, drawn from north to south so that the nearest stands in front
  const I = F(),
    O = F(),
    L = F();
  const trait = (x0, y0, x1, y1, l, v) => {
    const dx = x1 - x0,
      dy = y1 - y0,
      n = dx * dx + dy * dy || 1e-6,
      m = l / 2 + 1;
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - m)); y <= Math.min(h - 1, Math.max(y0, y1) + m); y++)
      for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - m)); x <= Math.min(w - 1, Math.max(x0, x1) + m); x++) {
        const t = borne(((x - x0) * dx + (y - y0) * dy) / n, 0, 1),
          d = Math.hypot(x - x0 - t * dx, y - y0 - t * dy),
          f = borne(l / 2 + 0.5 - d, 0, 1) * Math.min(1, l) * v,
          q = y * w + x;
        if (f > I[q]) I[q] = f;
      }
  };
  const plein = (P, f) => {
    let a = 1e9,
      b = -1e9;
    for (const p of P) {
      a = Math.min(a, p[1]);
      b = Math.max(b, p[1]);
    }
    for (let y = Math.max(0, Math.ceil(a)); y <= Math.min(h - 1, b); y++) {
      let g_ = 1e9,
        d = -1e9;
      P.forEach((p, i) => {
        const r = P[(i + 1) % P.length];
        if (p[1] <= y !== r[1] <= y) {
          const x = p[0] + ((r[0] - p[0]) * (y - p[1])) / (r[1] - p[1]);
          g_ = Math.min(g_, x);
          d = Math.max(d, x);
        }
      });
      for (let x = Math.max(0, Math.ceil(g_)); x <= Math.min(w - 1, d); x++) f(y * w + x);
    }
  };
  const la = (x, y) => borne(y | 0, 0, h - 1) * w + borne(x | 0, 0, w - 1),
    brin = [];
  // a massif has its great summits, on the high ground and far from one another, then ordinary peaks, small ones in the hollows
  const haut = F(),
    hautM = F();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const q = y * w + x;
      if (M[q] > 0.3) {
        haut[q] = c.haut(ox + (x + 0.5) * ex, top - (y + 0.5) * ez);
        hautM[q] = 1;
      }
    }
  for (const i of c.inst.values())
    if (i.s === "mont") {
      const x = (i.p[0] - ox) / ex,
        y = (top - i.p[2]) / ez,
        R = c.rayon(i) / ex;
      if (R > 0.5)
        for (let b = Math.max(0, (y - R) | 0); b <= Math.min(h - 1, y + R); b++)
          for (let a = Math.max(0, (x - R) | 0); a <= Math.min(w - 1, x + R); a++) {
            const q = b * w + a,
              d = Math.hypot(a - x, b - y) / R;
            if (d < 1) {
              haut[q] = Math.max(haut[q], i.p[1] + c.hauteurObjet(i) * (1 - d));
              hautM[q] = 1;
            }
          }
    }
  const pH = flou(haut, w, h, 26 * u),
    pM = flou(hautM, w, h, 26 * u),
    proche = flou(haut, w, h, 3 * u),
    rel = (q) => {
      const m = pH[q] / (pM[q] + 1e-3);
      return borne((proche[q] - m) / (m * 0.45 + 0.6), -1, 1);
    },
    grands = [];
  for (let n = 0; n < 9; n++)
    for (let y = 12 * u; y < h - 2; y += 9 * u)
      for (let x = al(4, 13) * u; x < w; x += 11 * u) {
        const a = x + al(-3, 3) * u,
          b = y + al(-3, 3) * u,
          q = la(a, b),
          v = rel(q) + al(-0.25, 0.25);
        if (
          v > 0.8 - n * 0.1 &&
          M[q] > 0.6 &&
          roc[q] > 0.55 &&
          E[q] < 0.05 &&
          grands.every((p) => Math.hypot(p[0] - a, (p[1] - b) * 1.4) > 25 * u)
        )
          grands.push([a, b, u * (15 + 7 * borne(v, 0, 1) + al(-2, 2))]);
      }
  for (const [a, b, s] of grands) brin.push([b, a, s, 3]);
  const sous = (a, b) => grands.some(([x, y, s]) => Math.abs(a - x) < s * 0.4 && b < y + u && b > y - s * 0.85);
  for (let y = 4 * u; y < h; y += 5.6 * u)
    for (let x = al(0, 7) * u; x < w; x += al(5.2, 9) * u) {
      const a = x + al(-2, 2) * u,
        b = y + al(-2.4, 2.4) * u,
        q = la(a, b);
      if (M[q] > 0.5 && E[q] < 0.1 && !sous(a, b)) {
        const v = rel(q);
        if (g() < (roc[q] < 0.75 ? 0.85 : 0.5 + 0.35 * v)) brin.push([b, a, u * (8.2 + 3.2 * v + al(-1.2, 1.2)), 0]);
      }
    }
  for (let y = 3 * u; y < h; y += 3.7 * u)
    for (let x = al(0, 5) * u; x < w; x += 4.7 * u) {
      const a = x + al(-1.6, 1.6) * u,
        b = y + al(-1.3, 1.3) * u,
        q = la(a, b);
      if (B[q] > 0.42 && E[q] < 0.15 && M[q] < 0.35 && g() < 0.5 + 0.5 * voile[q])
        brin.push([b, a, u * al(2.5, 3.9), 1]);
    }
  for (let y = 6 * u; y < h; y += 8 * u)
    for (let x = al(0, 14) * u; x < w; x += al(10, 17) * u) {
      const a = x,
        b = y + al(-2, 2) * u,
        q = la(a, b);
      if (mC[q] > 0.5 && B[q] < 0.4 && E[q] < 0.05 && M[q] < 0.2 && g() < 0.6) brin.push([b, a, u * al(9, 14), 2]);
    }
  for (const [y, x, s, t] of brin.sort((a, b) => a[0] - b[0])) {
    if (o.leger && t !== 3) continue;
    if (t === 1) {
      const l = Math.max(0.7, 0.75 * u),
        v = al(0.45, 0.8) * fB;
      trait(x - s * 0.55, y, x - s * 0.3, y - s * 0.6, l, v);
      trait(x - s * 0.3, y - s * 0.6, x + s * 0.3, y - s * 0.58, l, v);
      trait(x + s * 0.3, y - s * 0.58, x + s * 0.58, y + s * 0.05, l, v);
      continue;
    }
    if (t === 2) {
      const v = al(0.3, 0.5) * fM;
      let p = null;
      for (let i = -3; i < 4; i++) {
        const a = i / 3,
          r = [x + s * 0.5 * a, y - s * 0.26 * (1 - Math.abs(a) ** 1.5)];
        if (p) trait(...p, ...r, Math.max(0.7, 0.7 * u), v);
        p = r;
      }
      continue;
    }
    const H = s * al(0.8, 1.15),
      S = [x + s * al(-0.1, 0.1), y - H],
      A = [x - s * al(0.42, 0.54), y + al(-0.6, 0.6) * u],
      D = [x + s * al(0.42, 0.56), y + al(-0.6, 0.8) * u],
      P = [x + s * al(-0.08, 0.12), y];
    if (fM > 0.02) {
      plein([A, S, D], (q) => {
        I[q] = 0;
        O[q] = 0;
        L[q] = 0.7 * Math.min(1, fM);
      });
      plein([S, D, P], (q) => {
        L[q] = 0;
        O[q] = Math.max(O[q], 0.5 * fM);
      });
    }
    trait(...A, ...S, Math.max(0.7, 0.6 * u), 0.62 * fM);
    trait(...S, ...D, Math.max(0.8, 1.05 * u), 0.88 * fM);
    for (let i = 0, n = t === 3 ? 7 : 3; i < n; i++) {
      const f = al(0.2, 0.85),
        a = S[0] + (D[0] - S[0]) * f,
        b = S[1] + (D[1] - S[1]) * f;
      trait(a, b, a - s * al(0.1, 0.24), b + s * al(0.1, 0.26), Math.max(0.6, 0.55 * u), 0.5 * fM);
    }
  }
  const R = F();
  for (const r of c.eau) {
    const l = (i) => Math.max(1.05 * u, 0.7, ((2 * (r.demi[i] || 0.3)) / ex) * 0.9);
    for (let i = 1; i < r.x.length; i++) {
      const x0 = (r.x[i - 1] - ox) / ex,
        y0 = (top - r.z[i - 1]) / ez,
        x1 = (r.x[i] - ox) / ex,
        y1 = (top - r.z[i]) / ez,
        m = l(i) / 2,
        dx = x1 - x0,
        dy = y1 - y0,
        n = dx * dx + dy * dy || 1e-6;
      for (
        let y = Math.max(0, Math.floor(Math.min(y0, y1) - m - 1));
        y <= Math.min(h - 1, Math.max(y0, y1) + m + 1);
        y++
      )
        for (
          let x = Math.max(0, Math.floor(Math.min(x0, x1) - m - 1));
          x <= Math.min(w - 1, Math.max(x0, x1) + m + 1);
          x++
        ) {
          const t = borne(((x - x0) * dx + (y - y0) * dy) / n, 0, 1),
            f = borne(m + 0.5 - Math.hypot(x - x0 - t * dx, y - y0 - t * dy), 0, 1),
            q = y * w + x;
          if (f > R[q]) R[q] = f;
        }
    }
  }
  // ---- whose land : the hexes around a point vote, so that a border runs like a hand and not like a saw
  const reg = new Uint16Array(N),
    prov = new Map(),
    num = new Map();
  c.regions.forEach((r) => {
    if (r.sea || r.void || r.secret) return;
    const n = r.province || " " + r.id;
    if (!num.has(n)) num.set(n, num.size + 1);
    prov.set(r.id, num.get(n));
  });
  if (prov.size) {
    const W = c.W,
      H = c.H,
      m = mouille(c),
      sec = new Int8Array(W * H).fill(-1),
      qui = (q) => {
        if (q < 0) return -1;
        if (sec[q] < 0) sec[q] = m[classeP(c, q)] ? 0 : 1;
        return sec[q] ? (prov.has(a[q]) && (joue[q] || (sol.has(q) && joue[sol.get(q)])) ? a[q] : 0) : -1;
      },
      fin = ex <= c.UX * 1.1,
      D = fin ? 2 : 1,
      g_ = Math.max(c.UX, ex) * 1.05,
      V = new Map();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const q = y * w + x;
        if (E[q] > 0.62) continue;
        const X = ox + (x + 0.5) * ex + n1(x, y, 7, 3) * 0.9 * u * ex,
          Z = top - ((y + 0.5) * ez + n1(x, y, 7, 4) * 0.9 * u * ez),
          v = qui(caseP(c, X, Z)),
          e = g_ * 2.4;
        if (
          v >= 0 &&
          qui(caseP(c, X - e, Z)) === v &&
          qui(caseP(c, X + e, Z)) === v &&
          qui(caseP(c, X, Z - e)) === v &&
          qui(caseP(c, X, Z + e)) === v
        ) {
          reg[q] = v;
          continue;
        }
        V.clear();
        if (fin) {
          const xx = borne(X, 0, c.LX - 1e-3),
            zz = borne(Z, 1e-3, c.LZ - 1e-3);
          let p = caseP(c, xx, zz);
          if (p < 0) p = caseP(c, xx, zz < c.LZ / 2 ? zz + c.UZ * 0.6 : zz - c.UZ * 0.6);
          if (p < 0) continue;
          const i = p % W,
            l = (p / W) | 0;
          for (let b = Math.max(0, l - D); b <= Math.min(H - 1, l + D); b++)
            for (let d = Math.max(0, i - D); d <= Math.min(W - 1, i + D); d++) {
              const s = qui(b * W + d);
              if (s < 0) continue;
              const [px, pz] = lieuP(c, b * W + d),
                t = ((px - X) / c.UX) ** 2 + ((pz - Z) / c.UZ) ** 2;
              V.set(s, (V.get(s) || 0) + Math.exp(-t / 1.7));
            }
        } else
          for (let b = -2; b < 3; b++)
            for (let d = -2; d < 3; d++) {
              const s = qui(caseP(c, X + d * g_ * 0.6, Z + b * g_ * 0.6));
              if (s >= 0) V.set(s, (V.get(s) || 0) + Math.exp(-(b * b + d * d) / 3));
            }
        let bon = 0,
          max = 0;
        for (const [s, t] of V)
          if (t > max) {
            max = t;
            bon = s;
          }
        reg[q] = bon;
      }
  }
  const tp = F(),
    tr = F();
  if (prov.size)
    for (let y = 1; y < h; y++)
      for (let x = 1; x < w; x++) {
        const q = y * w + x;
        if (E[q] > 0.5) continue;
        for (const p of [q - 1, q - w])
          if (reg[p] !== reg[q] && E[p] <= 0.5) {
            if (prov.get(reg[p]) === prov.get(reg[q])) tr[q] = 1;
            else tp[q] = 1;
          }
      }
  const gras = o.gras || 1,
    lp = Math.max(0.62, 1.05 * u) * gras,
    lr = Math.max(0.5, 0.6 * u) * gras,
    bp = prov.size ? flou(tp, w, h, lp) : tp,
    br = prov.size ? flou(tr, w, h, lr) : tr;
  // the coast : where the water is half, a line as wide everywhere, whatever the slope of the blur
  const trace = F(),
    lc = Math.max(0.8, 1.15 * u);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const q = y * w + x,
        d = Math.hypot(E[q + 1] - E[q - 1], E[q + w] - E[q - w]) / 2;
      if (d > 0.01) trace[q] = borne(lc / 2 + 0.6 - Math.abs(E[q] - 0.5) / d, 0, 1);
    }
  // ---- a step of the ground that runs the whole width is the seam of two sources, not a hill : the picture does not show it
  const pr = Math.max(0.7, 1.6 * ex),
    seuil = 0.03,
    couture = new Float32Array(h);
  {
    const l = [];
    for (let y = 0; y < h; y++) {
      l.length = 0;
      const Z = top - (y + 0.5) * ez,
        a = borne(Z + pr, 0, c.LZ),
        d = borne(Z - pr, 0, c.LZ);
      for (let x = 3; x < w; x += 7)
        if (E[y * w + x] < 0.5) {
          const X = ox + (x + 0.5) * ex;
          l.push(c.haut(X, d) - c.haut(X, a));
        }
      if (l.length < 12) continue;
      l.sort((p, q) => p - q);
      const m = l[l.length >> 1];
      if (Math.abs(m) > seuil) couture[y] = m;
    }
  }
  // ---- the paint
  const im = new Uint8ClampedArray(N * 4),
    dessus = o.dessus ? mets(o.dessus, w, h, [ox / c.LX, 1 - top / c.LZ, est / c.LX, 1 - bas / c.LZ]).a : null,
    C = o.couleurs,
    cou =
      C &&
      [...C].reduce((s, [i, v]) => {
        s[i] = v;
        return s;
      }, []);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const q = y * w + x,
        gr = n1(x, y, 2.2, 5),
        ta = n1(x, y, 62, 6),
        t2 = n1(x, y, 24, 7),
        fi = n1(x, y, 7, 8);
      let r = PAPIER[0] + ta * 7 + t2 * 5 + fi * 2 + gr * 3.4,
        v = PAPIER[1] + ta * 7.2 + t2 * 5.2 + fi * 2 + gr * 3.5,
        b = PAPIER[2] + ta * 7.5 + t2 * 5.4 + fi * 2 + gr * 3.6;
      const mul = (f, A) => {
          if (f <= 0) return;
          f = f > 1 ? 1 : f;
          r *= 1 - f * (1 - A[0] / 255);
          v *= 1 - f * (1 - A[1] / 255);
          b *= 1 - f * (1 - A[2] / 255);
        },
        vers = (f, A) => {
          r += (A[0] - r) * f;
          v += (A[1] - v) * f;
          b += (A[2] - b) * f;
        },
        e = lisse((E[q] - 0.3) / 0.4),
        t = Math.max(0, n1(x, y, 52, 9) + 0.45 * n1(x, y, 15, 10) - 0.62);
      if (t) mul(Math.min(0.16, t * 0.5), [190, 138, 106]); // stains of age
      vers((1 - e) * borne(1 - voile[q] - roc[q], 0, 1) * 0.3, CLAIR);
      mul(
        e * (0.05 + 0.58 * borne(rive[q] * 1.35, 0, 1) + 0.3 * borne(large[q] * 1.5, 0, 1)) * (0.93 + 0.1 * t2),
        [128, 104, 80],
      ); // the sea darkens towards the land
      mul((1 - e) * voile[q] * (0.44 + 0.1 * fi + 0.09 * gr) * fB, [122, 104, 82]);
      mul((1 - e) * roc[q] * (o.leger ? 0.34 : 0.22) * fM, [150, 122, 98]);
      mul(O[q] * (o.leger ? 0.5 : 0.62), [98, 78, 62]);
      vers(L[q] * 0.5 * (1 - e), CLAIR);
      if (e < 1) {
        const X = ox + (x + 0.5) * ex,
          Z = top - (y + 0.5) * ez,
          p = Math.max(0.7, 1.6 * ex),
          s =
            (c.haut(borne(X + p, 0, c.LX), Z) -
              c.haut(borne(X - p, 0, c.LX), Z) -
              c.haut(X, borne(Z + p, 0, c.LZ)) +
              c.haut(X, borne(Z - p, 0, c.LZ)) -
              couture[y]) /
            (2 * p);
        if (s < 0) mul(Math.min(0.3, -s * 0.34) * (1 - e) * (1 - 0.7 * roc[q]), [120, 98, 76]);
        else vers(Math.min(0.4, s * 0.4) * (1 - e) * (1 - 0.7 * roc[q]), CLAIR);
      } // the relief, lit from the north-west
      if (cou && reg[q])
        if (cou[reg[q]]) vers(FORCE * (1 - e), cou[reg[q]]);
        else mul(0.3 * (1 - e), [148, 142, 134]); // played but held by nobody : a veil of ash, so that a ruin is not taken for scenery
      mul(I[q] * (o.leger ? 0.5 : 0.82) * (1 - e), ENCRE);
      mul(R[q] * (1 - e) * 0.5, [96, 78, 62]);
      const c0 = trace[q];
      mul(c0 * 0.86, TRAIT);
      mul(borne(br[q] * lr * 2.5, 0, 1) * 0.5 * fF * (1 - e) * (1 - 0.3 * Math.abs(fi)), TRAIT);
      mul(borne(bp[q] * lp * 2.1, 0, 1) * 0.84 * fF * (1 - e), TRAIT);
      const d =
          Math.min(x, w - 1 - x, y, h - 1 - y) / u +
          15 * n1(x, y, 60, 11) +
          6 * n1(x, y, 19, 12) +
          1.4 * n1(x, y, 6, 13) +
          4,
        coin = Math.abs((2 * x) / w - 1) * Math.abs((2 * y) / h - 1),
        st = borne(1 - d / 34, 0, 1) ** 1.8 * borne(0.28 + 0.75 * coin + 0.8 * n1(x, y, 85, 15), 0.1, 1);
      mul(st * 0.55, [150, 104, 76]); // the worn edge of the sheet
      const p = q * 4,
        f = dessus ? dessus[p + 3] / 255 : 0;
      if (f) {
        const A = dessus.subarray(p, p + 3),
          k = cou && reg[q] && cou[reg[q]] ? FORCE * (1 - e) : 0,
          z = cou?.[reg[q]];
        for (let i = 0; i < 3; i++) {
          const t = k ? A[i] + (z[i] - A[i]) * k : A[i];
          if (i === 0) r += (t - r) * f;
          else if (i === 1) v += (t - v) * f;
          else b += (t - b) * f;
        }
      } // the hand of the author, coloured by the game like the rest
      im[p] = r;
      im[p + 1] = v;
      im[p + 2] = b;
      im[p + 3] = 255;
    }
  return im;
}
