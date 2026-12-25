// voies.js - roads as they run on the game's own maps : what is wrong with a road, hex by hex, and the hexes that put it right.
// Read on the three maps of the game (22.12.2026) : one hex wide ; never a turn of 120 degrees between two steps ; no three road hexes that touch each other ;
// 16 to 32 % longer than a straight line over eight steps ; two roads stay 6 hexes apart or more, away from the crossroads they share.
import { bruit, centreDe, hexDe, lisse } from "./noyau.js";
import { fil, grille } from "./fils.js";
const LOIN = 6,
  PRES = 12,
  SERPENTE = 1.75;
const pas = (q) => {
  const d = q & 1 ? -1 : 0;
  return [
    [0, -1],
    [1, d],
    [1, d + 1],
    [0, 1],
    [-1, d + 1],
    [-1, d],
  ];
}; // the six ways out of a hex, turning
export const cap = (W, a, b) => {
    const q = a % W,
      dq = (b % W) - q,
      dr = ((b / W) | 0) - ((a / W) | 0);
    return pas(q).findIndex(([u, v]) => u === dq && v === dr);
  },
  virage = (W, a, b, c) => Math.abs(((cap(W, b, c) - cap(W, a, b) + 9) % 6) - 3);
const lieuDe = (c) => (k) => centreDe(c, k % c.W, (k / c.W) | 0),
  ici = (c, x, z) => {
    const [q, r] = hexDe(c, x, z);
    return q < 0 || r < 0 || q >= c.W || r >= c.H ? null : r * c.W + q;
  },
  px = (W, k) => {
    const q = k % W,
      r = (k / W) | 0;
    return (r * 4 + (q & 1 ? 0 : 2)) * W * 4 + q * 4 + 2;
  };
/** the road hexes of the map as it stands */
export function cases(c, cadre) {
  const { W, H } = c,
    R = c.C.R.a,
    w = W * 4,
    S = new Map(),
    a = 1 / 4,
    [x, z, m] = cadre || [],
    j0 = cadre ? Math.max(0, Math.floor((c.LZ - z - m) / c.UZ) * 4) : 0,
    j1 = cadre ? Math.min(H * 4, Math.ceil((c.LZ - z + m) / c.UZ) * 4) : H * 4,
    q0 = cadre ? Math.max(0, Math.floor((x - m) / c.UX) * 4) : 0,
    q1 = cadre ? Math.min(w, Math.ceil((x + m) / c.UX) * 4) : w;
  for (let j = j0; j < j1; j++)
    for (let q = q0, i = j * w + q0; q < q1; q++, i++)
      if (R[i]) {
        const x = q >> 2,
          r = Math.floor((j + 0.5) * a + (x & 1 ? 0.5 : 0));
        if (r < H) {
          const k = r * W + x;
          S.set(k, (S.get(k) || 0) + 1);
        }
      } // every hex the band touches : a narrow road that slants misses the middle of some
  return mince(c, new Set(S.keys()), S);
}
/** the hexes a deck covers : the road the game lays must be there and not on the hex beside it, painted water or not */
const sousTablier = (c) => {
  const o = new Set();
  for (const i of c.inst?.values?.() || [])
    if (/\/bridges\//.test(i.m) && i.p && i.M) {
      const l = Math.hypot(i.M[0], i.M[2]) || 1,
        u = [i.M[0] / l, i.M[2] / l],
        n = Math.ceil((5.7 * l) / 0.2),
        x = i.p[0] + 0.3 * i.M[6],
        z = i.p[2] + 0.3 * i.M[8];
      for (let s = -n; s <= n; s++) {
        const X = x + u[0] * s * 0.2,
          Z = z + u[1] * s * 0.2,
          k = ici(c, X, Z);
        if (k == null) continue;
        const [a, b] = centreDe(c, k % c.W, (k / c.W) | 0);
        if (Math.abs((a - x) * u[1] - (b - z) * u[0]) < 0.2) o.add(k);
      }
    }
  return o;
};
/** a painted band read hex by hex is thick here and there : what joins nothing goes, the least covered first, and the network is never cut (the rule of the relief's own amincir.py) */
function mince(c, S, plein) {
  const { W, H } = c,
    G = grille(W, H),
    eau = mouillee(c),
    pont = sousTablier(c);
  let F = [...S].filter((k) => G.dans(k, S).length > 1);
  while (F.length) {
    const suite = new Set();
    F = F.map((k) => [k, plein.get(k) + (pont.has(k) ? 200 : eau(k) ? 100 : 0)])
      .sort((a, b) => a[1] - b[1] || a[0] - b[0])
      .map((p) => p[0]);
    for (const k of F) {
      if (!S.has(k)) continue;
      const N = G.dans(k, S);
      if (N.length > 1 && N.length < 6 && G.arcs(k, S).length === 1) {
        S.delete(k);
        for (const n of N) suite.add(n);
      }
    }
    F = [...suite].filter((k) => S.has(k));
  }
  return S;
}
/** the stretches between two crossroads or ends : lists of hexes */
export function troncons(G, S) {
  const D = new Map(),
    d = (k) => {
      let v = D.get(k);
      if (!v) D.set(k, (v = G.dans(k, S)));
      return v;
    },
    vu = new Set(),
    o = [];
  for (const k of S)
    if (d(k).length !== 2)
      for (const n of d(k)) {
        if (vu.has(k + ":" + n)) continue;
        const l = [k, n];
        while (d(l.at(-1)).length === 2 && l.at(-1) !== k) l.push(d(l.at(-1)).find((q) => q !== l.at(-2)));
        vu.add(k + ":" + n);
        vu.add(l.at(-1) + ":" + l.at(-2));
        o.push(l);
      }
  return o;
}
/** the stretch of road under a place, hex by hex, as a line through their middles ; null when there is none within r */
export function tronconEn(c, x, z, r = 1.5) {
  const S = cases(c, [x, z, 50]),
    lieu = lieuDe(c),
    d = (k) => {
      const [u, v] = lieu(k);
      return Math.hypot(u - x, v - z);
    };
  let l = null,
    m = r;
  for (const t of troncons(grille(c.W, c.H), S)) {
    const e = Math.min(...t.map(d));
    if (e < m - 0.1 || (e < m + 0.4 && e < r && t.length > (l?.length || 0))) {
      m = e;
      l = t;
    }
  }
  return l && l.length > 3 ? { P: l.map(lieu), S, sol: l.map((k) => surLeSol(c, k)) } : null;
}
/** where the road really runs in a hex : the middle of its painted pixels. What wipes a road off follows this, or it leaves its bends behind */
export function surLeSol(c, k) {
  const q = k % c.W,
    r = (k / c.W) | 0,
    w = c.W * 4,
    R = c.C.R.a,
    h = q & 1 ? -2 : 0;
  let n = 0,
    x = 0,
    z = 0;
  for (let v = 0; v < 4; v++)
    for (let u = 0; u < 4; u++) {
      const j = r * 4 + h + v,
        i = q * 4 + u;
      if (j >= 0 && j < c.H * 4 && R[j * w + i]) {
        n++;
        x += i + 0.5;
        z += j + 0.5;
      }
    }
  return n ? [((x / n) * c.UX) / 4, c.LZ - ((z / n) * c.UZ) / 4] : centreDe(c, q, r);
}
/** from hex a to hex b, the hexes nearest to the line P, with no sharp turn. autres : the other roads, kept at arm's length */
export function doux(G, W, lieu, P, a, b, libre, autres = new Set(), large = 5, cher = () => 0) {
  const L = P.map((p) => p),
    dist = new Map(),
    ecart = (k) => {
      let v = dist.get(k);
      if (v == null) {
        const [x, z] = lieu(k);
        let m = 1e9;
        for (let i = 0; i + 1 < L.length; i++) {
          const [ax, az] = L[i],
            ux = L[i + 1][0] - ax,
            uz = L[i + 1][1] - az,
            t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)));
          m = Math.min(m, Math.hypot(ax + t * ux - x, az + t * uz - z));
        }
        dist.set(k, (v = m / 0.7165));
      }
      return v;
    };
  const autour = new Set();
  for (const k of autres) for (const n of G.vois(k)) autour.add(n);
  const bouts = new Set([a, b, ...G.vois(a), ...G.vois(b)]),
    prix = (k) => 0.35 + ecart(k) ** 2 + (bouts.has(k) ? 0 : autres.has(k) ? 8 : autour.has(k) ? 1.6 : 0) + cher(k);
  const D = new Map([[a * 7 + 6, 0]]),
    V = new Map(),
    T = [[0, a, 6]],
    pousse = (v) => {
      let i = T.length;
      T.push(v);
      while (i) {
        const p = (i - 1) >> 1;
        if (T[p][0] <= v[0]) break;
        T[i] = T[p];
        i = p;
      }
      T[i] = v;
    },
    tire = () => {
      const r = T[0],
        v = T.pop();
      if (T.length) {
        let i = 0;
        for (;;) {
          let j = 2 * i + 1;
          if (j >= T.length) break;
          if (j + 1 < T.length && T[j + 1][0] < T[j][0]) j++;
          if (T[j][0] >= v[0]) break;
          T[i] = T[j];
          i = j;
        }
        T[i] = v;
      }
      return r;
    };
  while (T.length) {
    const [f, k, s] = tire(),
      e = k * 7 + s;
    if (f > D.get(e)) continue;
    if (k === b) {
      const o = [k];
      let q = e;
      while (V.has(q)) {
        q = V.get(q);
        o.unshift((q / 7) | 0);
      }
      return new Set(o).size === o.length ? o : null;
    }
    const v = G.vois(k);
    for (const n of v) {
      const m = cap(W, k, n);
      if ((s < 6 && Math.abs(((m - s + 9) % 6) - 3) > 1) || (n !== b && !libre(n)) || ecart(n) > large) continue;
      const g = f + prix(n),
        q = n * 7 + m;
      if (g < (D.get(q) ?? 1e9) - 1e-9) {
        D.set(q, g);
        V.set(q, e);
        pousse([g, n, m]);
      }
    }
  }
  return null;
}
const long = (P) => P.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0);
/** the same line, its small bends gone : its ends stay, where it crosses water it keeps its way straight, and it does not move where `fixe` says so */
function detend(P, force, mouille, fixe) {
  const n = Math.max(8, Math.round(long(P) / 0.25)),
    Q = [];
  {
    let i = 0,
      s = 0;
    const l = long(P);
    for (let k = 0; k <= n; k++) {
      const t = (l * k) / n;
      while (i < P.length - 2 && s + Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) < t) {
        s += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
        i++;
      }
      const m = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) || 1,
        u = Math.min(1, (t - s) / m);
      Q.push([P[i][0] + u * (P[i + 1][0] - P[i][0]), P[i][1] + u * (P[i + 1][1] - P[i][1])]);
    }
  }
  const eau = Q.map((p) => mouille(...p)),
    prox = Q.map((_, i) => {
      for (let d = 0; d < 9; d++) if (eau[i - d] || eau[i + d]) return lisse(1 - Math.max(0, d - 3) / 6);
      return 0;
    });
  Q.forEach((p, i) => {
    if (fixe(...p)) prox[i] = 1;
  });
  let A = Q;
  for (let t = 0; t < 18 * force; t++)
    A = A.map((p, i) => {
      if (!i || i === A.length - 1) return p;
      const w = 1 - prox[i],
        q = [(A[i - 1][0] + 2 * p[0] + A[i + 1][0]) / 4, (A[i - 1][1] + 2 * p[1] + A[i + 1][1]) / 4];
      return [p[0] + w * (q[0] - p[0]), p[1] + w * (q[1] - p[1])];
    });
  return A;
}
const mouillee = (c) => {
    const e = c.cl,
      s = new Set([e.riviere, e.riviere_infranchissable, e.fleuve_navigable]);
    return (k) => s.has(c.C.T.a[px(c.W, k)]);
  },
  fermee = (c) => {
    const e = c.cl,
      s = new Set(
        [e.lac, e.mer, e.montagne, e.infranchissable, e.foret_infranchissable, e.bois_infranchissable].filter(
          (v) => v != null,
        ),
      );
    return (k) => s.has(c.C.T.a[px(c.W, k)]);
  };
/** where a road stays as it is : at a town, a camp or a landmark. One hex off the road costs three times the march in a pass */
function tenu(c, pres = () => true) {
  const l = [
    ...c.villes.map((v) => [v.x, v.z, 2.4]),
    ...c.armees.map((a) => [a.x, a.z, 1.3]),
    ...c.lieux.map((v) => [v.x, v.z, 1.3]),
  ].filter((v) => Number.isFinite(v[0]) && Number.isFinite(v[1]) && pres(v[0], v[1]));
  return (x, z) => l.some((v) => Math.hypot(v[0] - x, v[1] - z) < v[2]);
}
/** a road put right : { P, hexes, avant, apres }, P the line to lay, through the middle of its hexes. null when nothing better fits here. S : the road hexes of the map, if they are known already */
export function redresse(c, P, { force = 2, S = null } = {}) {
  const { W, H } = c,
    G = grille(W, H),
    lieu = lieuDe(c),
    hex = (x, z) => ici(c, x, z),
    eau = mouillee(c),
    clos = fermee(c),
    vieux = fil(G, W, hex, P);
  if (vieux.length < 4) return null;
  const a = vieux[0],
    b = vieux.at(-1);
  if (a === b) return null;
  S ??= cases(c);
  const siens = new Set(vieux),
    autres = new Set(),
    x0 = Math.min(...P.map((p) => p[0])) - 4,
    x1 = Math.max(...P.map((p) => p[0])) + 4,
    z0 = Math.min(...P.map((p) => p[1])) - 4,
    z1 = Math.max(...P.map((p) => p[1])) + 4;
  for (const k of S) {
    if (siens.has(k)) continue;
    const [x, z] = lieu(k);
    if (
      x > x0 &&
      x < x1 &&
      z > z0 &&
      z < z1 &&
      Math.min(
        ...vieux.map((v) => {
          const [u, w] = lieu(v);
          return Math.hypot(u - x, w - z);
        }),
      ) > 0.8
    )
      autres.add(k);
  }
  const pres = (x, z) => x > x0 - 10 && x < x1 + 10 && z > z0 - 10 && z < z1 + 10,
    V = c.villes.filter((v) => pres(v.x, v.z)),
    fixe = tenu(c, pres),
    ville = (k) => {
      const [x, z] = lieu(k);
      return V.some((v) => Math.hypot(v.x - x, v.z - z) < 1.5);
    },
    libre = (k) => siens.has(k) || (!clos(k) && !eau(k) && !ville(k)),
    L = detend(
      P,
      force,
      (x, z) => {
        const k = hex(x, z);
        return k != null && eau(k);
      },
      fixe,
    ),
    l = doux(G, W, lieu, L, a, b, libre, autres, 5, (k) => (!siens.has(k) && fixe(...lieu(k)) ? 20 : 0));
  if (!l) return null;
  const Q = l.map(lieu),
    D = Q.map((p, i) =>
      i && i < Q.length - 1 && !eau(l[i])
        ? [(Q[i - 1][0] + 2 * p[0] + Q[i + 1][0]) / 4, (Q[i - 1][1] + 2 * p[1] + Q[i + 1][1]) / 4]
        : p,
    );
  D[0] = P[0];
  D[D.length - 1] = P.at(-1);
  return { P: D, hexes: l, avant: etat(W, vieux, lieu), apres: etat(W, l, lieu) };
}
/** sharp turns, and the worst eight steps against a straight line */
export function etat(W, l, lieu) {
  let secs = 0,
    pire = 1;
  for (let i = 2; i < l.length; i++) if (virage(W, l[i - 2], l[i - 1], l[i]) > 1) secs++;
  for (let i = 8; i < l.length; i++) {
    const [x, z] = lieu(l[i - 8]),
      [u, v] = lieu(l[i]);
    pire = Math.max(pire, (8 * 0.7694) / Math.max(0.3, Math.hypot(u - x, v - z)));
  }
  return { steps: l.length - 1, sharp: secs, wander: +pire.toFixed(2) };
}
/** what a road does that no road of the game does. -> [{ kind, k, l?, n? }] : knot, sharp, wander, close */
export function defauts(c, S = cases(c)) {
  const { W, H } = c,
    G = grille(W, H),
    lieu = lieuDe(c),
    o = [],
    pris = [],
    loin = (k, d) => {
      const [x, z] = lieu(k);
      if (pris.some((p) => Math.hypot(p[0] - x, p[1] - z) < d)) return false;
      pris.push([x, z]);
      return true;
    },
    ville = (k) => {
      const [x, z] = lieu(k);
      return c.villes.some((v) => Math.hypot(v.x - x, v.z - z) < 3.2);
    };
  // three hexes that touch at a crossroads are only the band seen hex by hex : the export makes a clean fork of them (fils.js). More than three is a real tangle
  for (const m of G.morceaux(new Set(G.triangles(S).flat()))) {
    if (m.length < 5) continue;
    const k = m.find((k) => !ville(k));
    if (k != null) {
      pris.push(lieu(k));
      o.push({ kind: "knot", k, n: m.length });
    }
  }
  const T = troncons(G, S);
  for (const l of T) {
    if (l.length < 4) continue;
    const s = l.findIndex((k, i) => i > 1 && virage(W, l[i - 2], l[i - 1], k) > 1),
      e = etat(W, l, lieu);
    if (s > 0 && loin(l[s - 1], 2.5)) o.push({ kind: "sharp", k: l[s - 1], l, n: e.sharp });
    else if (e.wander > SERPENTE) {
      let i = 8,
        m = 0;
      for (let j = 8; j < l.length; j++) {
        const [x, z] = lieu(l[j - 8]),
          [u, v] = lieu(l[j]),
          w = 1 / Math.max(0.3, Math.hypot(u - x, v - z));
        if (w > m) {
          m = w;
          i = j;
        }
      }
      if (loin(l[i - 4], 2.5)) o.push({ kind: "wander", k: l[i - 4], l, n: e.wander });
    }
  }
  // two roads side by side : near on the map, far along the road
  const de = new Map();
  T.forEach((l, i) => l.slice(1, -1).forEach((k) => de.set(k, i)));
  const nb = new Map(),
    ou = new Map();
  for (const [k, i] of de) {
    if (ville(k)) continue;
    let proche = null,
      vu = new Set([k]),
      f = [k];
    for (let n = 1; n < LOIN && proche == null; n++) {
      const g = [];
      for (const q of f)
        for (const v of G.vois(q))
          if (!vu.has(v)) {
            vu.add(v);
            g.push(v);
            const j = de.get(v);
            if (proche == null && j != null && j !== i && !ville(v)) proche = v;
          }
      f = g;
    }
    if (proche == null) continue;
    vu = new Set([k]);
    f = [k];
    let meme = false;
    for (let n = 0; n < PRES && !meme && f.length; n++) {
      const g = [];
      for (const q of f)
        for (const v of G.dans(q, S))
          if (!vu.has(v)) {
            vu.add(v);
            g.push(v);
            if (v === proche) meme = true;
          }
      f = g;
    }
    if (meme) continue;
    const j = de.get(proche),
      q = i < j ? i + ":" + j : j + ":" + i;
    nb.set(q, (nb.get(q) || 0) + 1);
    if (!ou.has(q)) ou.set(q, []);
    ou.get(q).push(k);
  }
  for (const [q, n] of nb) {
    if (n < 8) continue;
    const l = ou.get(q);
    o.push({ kind: "close", k: l[l.length >> 1], n: Math.round(n / 2) });
  }
  return o;
}
/** the same as warnings, with the gesture that repairs a bend. fautes.mjs and the checks of a region both read them here */
export function alertesRoutes(c, dit, S = cases(c)) {
  const lieu = lieuDe(c),
    r3 = (p) => p.map((v) => +v.toFixed(3));
  for (const d of defauts(c, S)) {
    const [x, z] = lieu(d.k);
    let fix;
    if (d.l) {
      const P = d.l.map(lieu);
      let r = null;
      for (const force of [2, 5, 12]) {
        const q = redresse(c, P, { S, force });
        if (
          !q ||
          q.apres.sharp >= Math.max(1, q.avant.sharp) ||
          (!q.avant.sharp && q.apres.wander > q.avant.wander - 0.1)
        )
          continue;
        r = q;
        if (!q.apres.sharp && q.apres.wander <= SERPENTE) break;
      }
      if (r)
        fix = {
          op: "reroute",
          old: d.l.map((k) => r3(surLeSol(c, k))),
          points: r.P.map(r3),
          width: 0.6,
          free: true,
          clean: true,
          square: true,
        };
    }
    dit(
      "road_" + d.kind,
      1,
      x,
      z,
      {
        knot: "These roads meet in a knot: the game's own crossroads are a clean fork, three roads and no triangle",
        sharp: `This road turns back on itself${d.n > 1 ? ` ${d.n} times` : ""}: no road of the game takes so sharp a bend`,
        wander: `This road wanders: up to ${d.n?.toFixed?.(1)} times the straight way over eight hexes, against 1.2 on the game's own maps`,
        close: `Two roads run side by side here, less than ${LOIN} hexes apart over about ${d.n} hexes: join them, or part them`,
      }[d.kind],
      fix,
    );
  }
}
/** the ground of a road, by its rank : a great road is wide and beaten, a path is a trace in the grass */
export const RANGS_ROUTE = {
    great: { width: 0.95 },
    road: { width: 0.6 },
    path: { width: 0.42 },
    foot: { width: 0.2 },
  },
  trace = (rang, x, z) => rang !== "path" || bruit(x * 2.3, z * 2.3, 19) > -0.25;
/** the ends and the crossroads of the roads around a place, and marks along them */
export function noeuds(c, x, z, m) {
  const S = cases(c, [x, z, m]),
    G = grille(c.W, c.H),
    voies = (k) => {
      const N = G.dans(k, S),
        t = new Set([k, ...N]);
      return G.morceaux(new Set(N.flatMap((q) => G.dans(q, S)).filter((q) => !t.has(q)))).length;
    },
    o = [],
    bord = (k) => {
      const [X, Z] = centreDe(c, k % c.W, (k / c.W) | 0);
      return Math.abs(X - x) > m - 1.5 || Math.abs(Z - z) > m - 1.5 || Math.min(X, Z, c.LX - X, c.LZ - Z) < 1;
    };
  for (const k of S) {
    const n = G.dans(k, S).length;
    if (n === 2) {
      if ((k * 7919) % 5 === 0) {
        const [X, Z] = surLeSol(c, k);
        o.push({ kind: "dot", x: X, z: Z });
      }
      continue;
    }
    if ((n < 2 && bord(k)) || (n > 2 && G.arcs(k, S).length < 3 && voies(k) < 3)) continue;
    const [X, Z] = surLeSol(c, k);
    if (n > 2 && o.some((q) => q.kind === "cross" && Math.hypot(q.x - X, q.z - Z) < 1.6)) continue;
    o.push({ kind: n > 2 ? "cross" : "end", x: X, z: Z });
  }
  return o;
}
