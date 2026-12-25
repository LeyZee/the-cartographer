// mers.js - the sea has its regions too : a name, no town, no province, no owner. A sea may be in several pieces, a land may not.
// The numbers sit in the layer P, on the hexes of open sea, beside those of the lands. Lakes belong to nobody.
import { caseP, classeP, lieuP } from "./regions.js";
/** the neighbours of a hex, as `autour` of regions.js gives them, without a closure for each : the open sea is a million hexes */
function autour(c, k, o) {
  const W = c.W,
    N = W * c.H,
    q = k % W,
    d = q & 1 ? k - W : k;
  let n = 0,
    j;
  if ((j = k - W) >= 0) o[n++] = j;
  if ((j = k + W) < N) o[n++] = j;
  if (q) {
    if (d >= 0) o[n++] = d - 1;
    if (d + W < N) o[n++] = d + W - 1;
  }
  if (q + 1 < W) {
    if (d >= 0) o[n++] = d + 1;
    if (d + W < N) o[n++] = d + W + 1;
  }
  o.length = n;
  return o;
}
/** the lands a sea may touch : five is comfortable, more than nine is too many (what the modders of campaign maps advise) */
export const AISE = 5,
  TROP = 9,
  MIETTE = 57;
export const lesMers = (c) => new Set((c.regions || []).filter((r) => r.sea).map((r) => r.id));
/** 1 on every hex of open sea */
export function large(c) {
  const N = c.W * c.H,
    o = new Uint8Array(N),
    m = c.cl.mer;
  if (m != null) for (let k = 0; k < N; k++) if (classeP(c, k) === m) o[k] = 1;
  return o;
}
/** walks a sea hex by hex from `d`, among the hexes numbered `n` in `L` : the order met, the farthest last */
function marche(c, L, n, d, vu, t) {
  const p = [d],
    v = [];
  vu[d] = t;
  for (let i = 0; i < p.length; i++)
    for (const j of autour(c, p[i], v))
      if (L[j] === n && vu[j] !== t) {
        vu[j] = t;
        p.push(j);
      }
  return p;
}
const cotes = (c, l, eau, terres) => {
  const a = c.C.P.a,
    s = new Set(),
    v = [];
  for (const k of l) for (const j of autour(c, k, v)) if (!eau[j] && terres.has(a[j])) s.add(a[j]);
  return s;
};
const nomDe = (c, x, z, pris, terre, rond) => {
  if (terre) {
    const q = `Waters of ${terre}`;
    if (!pris.has(q)) {
      pris.add(q);
      return q;
    }
  }
  const u = x / c.LX - 0.5,
    w = z / c.LZ - 0.5,
    n = rond
      ? "Outer"
      : Math.hypot(u, w) < 0.14
        ? "Inner"
        : (w > 0.19 ? "North" : w < -0.19 ? "South" : "") +
            (u > 0.19
              ? Math.abs(w) > 0.19
                ? "east"
                : "East"
              : u < -0.19
                ? Math.abs(w) > 0.19
                  ? "west"
                  : "West"
                : "") || (Math.abs(u) > Math.abs(w) ? (u > 0 ? "East" : "West") : w > 0 ? "North" : "South"),
    b = n === "Inner" || n === "Outer" ? n + " Sea" : n + "ern Sea";
  for (let i = 1; ; i++) {
    const q = i > 1 ? `${b} ${i}` : b;
    if (!pris.has(q)) {
      pris.add(q);
      return q;
    }
  }
};
/** shares the open sea. What is named stays as it is, unless `all` ; a sea too wide, or that touches too many lands, is cut across its length */
export function partageMers(c, op) {
  if (!c.regions.some((r) => !r.sea)) throw Error("Share the land first: a sea is measured by the coasts it touches");
  const N = c.W * c.H,
    eau = large(c),
    a = c.C.P.a,
    v = [];
  let reste = 0;
  for (let k = 0; k < N; k++) reste += eau[k];
  if (!reste) throw Error("There is no open sea on this map: paint one first, with Lakes and seas");
  if (op.all) c.regions = c.regions.filter((r) => !r.sea);
  c.touche("P", 0, 0, c.W, c.H);
  const mers = lesMers(c),
    terres = new Set(c.regions.filter((r) => !r.sea).map((r) => r.id));
  for (let k = 0; k < N; k++)
    if (!mers.has(a[k]) && eau[k]) a[k] = 0;
    else if (!eau[k] && a[k] && !terres.has(a[k])) a[k] = 0;
  if (mers.size) {
    const p = [];
    for (let k = 0; k < N; k++) if (eau[k] && a[k]) p.push(k);
    for (let i = 0; i < p.length; i++)
      for (const j of autour(c, p[i], v))
        if (eau[j] && !a[j]) {
          a[j] = a[p[i]];
          p.push(j);
        }
  } // water painted since then joins the sea it touches
  // the bodies of water nobody named, one number each
  const L = new Int32Array(N),
    vu = new Int32Array(N),
    corps = [];
  let n = 0,
    t = 0;
  for (let k = 0; k < N; k++) if (eau[k] && !a[k]) L[k] = -1;
  for (let k = 0; k < N; k++)
    if (L[k] === -1) {
      const l = marche(c, L, -1, k, vu, ++t);
      n++;
      for (const j of l) L[j] = n;
      corps.push({ n, l });
    }
  if (!corps.length) return;
  let gros = corps.filter((q) => q.l.length >= MIETTE);
  if (!gros.length && !mers.size) gros = [corps.reduce((p, q) => (q.l.length > p.l.length ? q : p))];
  const par = new Map();
  for (let k = 0; k < N; k++) if (terres.has(a[k])) par.set(a[k], (par.get(a[k]) || 0) + 1);
  const T = [...par.values()].sort((p, q) => p - q),
    med = T[T.length >> 1] || N / 8,
    mini = Math.max(MIETTE, med / 4),
    maxi = Math.max(4 * MIETTE, med * 12, reste / 12),
    faits = [],
    file = [...gros];
  while (file.length) {
    const q = file.pop(),
      s = cotes(c, q.l, eau, terres).size;
    if (q.l.length < 2 * mini || (s <= AISE && q.l.length <= maxi) || faits.length + file.length > 900) {
      faits.push(q);
      continue;
    }
    const b = marche(c, L, q.n, marche(c, L, q.n, q.l[0], vu, ++t).at(-1), vu, ++t),
      d = b[0],
      e = b.at(-1),
      F = [d, e],
      m = ++n;
    const deja = -++n;
    for (const k of q.l) L[k] = deja;
    L[d] = q.n;
    L[e] = m; // the two ends of the water, and each hex goes to the nearer one
    for (let i = 0; i < F.length; i++)
      for (const j of autour(c, F[i], v))
        if (L[j] === deja) {
          L[j] = L[F[i]];
          F.push(j);
        }
    const A = [],
      B = [];
    for (const k of F) (L[k] === m ? B : A).push(k);
    const x = { n: q.n, l: A },
      y = { n: m, l: B };
    if (Math.min(A.length, B.length) < mini) {
      for (const k of B) L[k] = q.n;
      faits.push(q);
    } else file.push(x, y);
  }
  let id = c.regions.reduce((m, r) => Math.max(m, r.id), 0);
  if (id + faits.length > 65000) throw Error("Too many regions");
  const pris = new Set(c.regions.map((r) => r.name)),
    neuves = [];
  for (const q of faits.sort((p, q) => q.l.length - p.l.length)) {
    let x = 0,
      z = 0;
    for (const k of q.l) {
      const [X, Z] = lieuP(c, k);
      x += X;
      z += Z;
    }
    let b = null;
    if (q.l.length < maxi / 4) {
      const M = new Map();
      for (const k of q.l)
        for (const j of autour(c, k, v)) if (!eau[j] && terres.has(a[j])) M.set(a[j], (M.get(a[j]) || 0) + 1);
      b = [...M].sort((p, q) => q[1] - p[1] || p[0] - q[0])[0]?.[0];
    }
    neuves.push({
      id: ++id,
      name: nomDe(
        c,
        x / q.l.length,
        z / q.l.length,
        pris,
        b && c.regions.find((r) => r.id === b && !r.void)?.name,
        !eau[Math.max(0, caseP(c, x / q.l.length, z / q.l.length))],
      ),
      town: "",
      province: "",
      owner: "",
      sea: 1,
    });
    for (const k of q.l) a[k] = id;
  }
  c.regions = [...c.regions, ...neuves];
  // the crumbs, ponds and creeks cut off from the open water, go to the nearest sea
  const F = [];
  vu.fill(0);
  for (let k = 0; k < N; k++)
    if (eau[k] && a[k]) {
      vu[k] = a[k];
      F.push(k);
    }
  let manque = 0;
  for (const q of corps) if (!a[q.l[0]]) manque += q.l.length;
  for (let i = 0; i < F.length && manque; i++)
    for (const j of autour(c, F[i], v))
      if (!vu[j]) {
        vu[j] = vu[F[i]];
        F.push(j);
        if (eau[j] && !a[j]) {
          a[j] = vu[j];
          manque--;
        }
      }
}
/** every sea : its hexes, its middle, a hex of its own near that middle, the lands and the seas it touches. And the open sea without a name */
export function mesureMers(c) {
  const eau = large(c),
    a = c.C.P.a,
    v = [],
    I = new Map(
      c.regions
        .filter((r) => r.sea)
        .map((r) => [r.id, { r, n: 0, x: 0, z: 0, terres: new Set(), mers: new Set(), ici: null }]),
    ),
    nue = { n: 0, k: -1 },
    terres = new Set(c.regions.filter((r) => !r.sea && !r.void).map((r) => r.id));
  for (let k = 0; k < eau.length; k++) {
    if (!eau[k]) continue;
    const g = I.get(a[k]);
    if (!g) {
      nue.n++;
      if (nue.k < 0) nue.k = k;
      continue;
    }
    const [x, z] = lieuP(c, k);
    g.n++;
    g.x += x;
    g.z += z;
    for (const j of autour(c, k, v))
      if (a[j] !== a[k]) {
        if (eau[j]) {
          if (I.has(a[j])) g.mers.add(a[j]);
        } else if (terres.has(a[j])) g.terres.add(a[j]);
      }
  }
  for (const g of I.values())
    if (g.n) {
      g.x /= g.n;
      g.z /= g.n;
      g.d = Infinity;
    }
  if (I.size)
    for (let k = 0; k < eau.length; k++) {
      const g = eau[k] && I.get(a[k]);
      if (!g) continue;
      const [x, z] = lieuP(c, k),
        d = (x - g.x) ** 2 + (z - g.z) ** 2;
      if (d < g.d) {
        g.d = d;
        g.ici = [x, z];
      }
    }
  return { mers: I, nue };
}
/** where the name of each sea is written : the place of its own the farthest from its shores, from the other seas and from the rim of the map */
export function placesMers(c) {
  const I = new Set(c.regions.filter((r) => r.sea).map((r) => r.id)),
    o = new Map();
  if (!I.size) return o;
  const a = c.C.P.a,
    s = Math.max(1, Math.round(Math.sqrt((c.W * c.H) / 5e4))),
    w = Math.ceil(c.W / s),
    h = Math.ceil(c.H / s),
    g = new Uint16Array(w * h),
    D = new Float32Array(w * h),
    en = (q, l) => Math.min(c.H - 1, l * s + (s >> 1)) * c.W + Math.min(c.W - 1, q * s + (s >> 1));
  for (let l = 0; l < h; l++)
    for (let q = 0; q < w; q++) {
      const v = a[en(q, l)];
      g[l * w + q] = I.has(v) ? v : 0;
    }
  const vu = (k, j, p) => {
    const d = j < 0 || g[j] !== g[k] ? 0 : D[j] + p;
    if (d < D[k]) D[k] = d;
  };
  for (let k = 0; k < g.length; k++) D[k] = g[k] ? 1e6 : 0; // the distance to anything else, in two sweeps
  for (let l = 0; l < h; l++)
    for (let q = 0; q < w; q++) {
      const k = l * w + q;
      if (!g[k]) continue;
      vu(k, q ? k - 1 : -1, 1);
      vu(k, l ? k - w : -1, 1);
      vu(k, q && l ? k - w - 1 : -1, 1.4);
      vu(k, l && q < w - 1 ? k - w + 1 : -1, 1.4);
    }
  for (let l = h - 1; l >= 0; l--)
    for (let q = w - 1; q >= 0; q--) {
      const k = l * w + q;
      if (!g[k]) continue;
      vu(k, q < w - 1 ? k + 1 : -1, 1);
      vu(k, l < h - 1 ? k + w : -1, 1);
      vu(k, q < w - 1 && l < h - 1 ? k + w + 1 : -1, 1.4);
      vu(k, q && l < h - 1 ? k + w - 1 : -1, 1.4);
    }
  const mieux = new Map();
  for (let l = 0; l < h; l++)
    for (let q = 0; q < w; q++) {
      const k = l * w + q;
      if (g[k] && D[k] > (mieux.get(g[k]) ?? -1)) {
        mieux.set(g[k], D[k]);
        o.set(g[k], lieuP(c, en(q, l)));
      }
    }
  return o;
}
/** what the checks say of the sea, on a map whose land is shared */
export function alertesMers(c, dit) {
  if (!c.regions.some((r) => !r.sea)) return;
  const { mers, nue } = mesureMers(c);
  if (nue.n >= 12)
    dit(
      "sea_bare",
      1,
      ...lieuP(c, nue.k),
      mers.size
        ? `${nue.n} hexes of open sea have no name: the game wants a region under them too`
        : "The sea has no region yet: the game wants one under the water too",
      { op: "seas", note: { title: "Named the seas" } },
    );
  for (const g of mers.values())
    if (g.n && g.terres.size > AISE)
      dit(
        "sea_coasts",
        g.terres.size > TROP ? 2 : 1,
        ...g.ici,
        `${g.r.name} touches ${g.terres.size} regions: ${g.terres.size > TROP ? "more than nine is too many" : "five is comfortable"}, give a part of it to another sea`,
      );
}
