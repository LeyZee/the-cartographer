// sentiers.js - footpaths : ways that are only drawn. A narrow, uneven trace of beaten earth from a road to a gate, a farm, a chapel or a quay. It takes a light bench in the slope and clears the trees ;
// no hex changes, no bridge is built, and armies march exactly as before.
import { bruit, courbe, lisse, moyenne } from "./noyau.js";
import { joints } from "./raccords.js";
export const PIED = 0.2,
  RAIDE = 37; // width in units of the game ; degrees from which a cart would not climb. The same as sentiers in the workshop, so that both draw one path
/** what is painted : trodden grass, scree on the rock, bare earth in the middle of a wide one */
const SOLS = (c) => {
  const n = c.sc.noms_sols,
    a = n.grass_dry3 ?? n.grass_dry1,
    b = n.scree_sandy3 ?? n.mud_dry1;
  return {
    herbe: a,
    terre: b,
    roc: new Set(
      Object.entries(n)
        .filter(([k]) => k.startsWith("scree_mountain"))
        .map((q) => q[1]),
    ),
    tous: new Set([a, b]),
  };
};
/** the gates of the towns made by hand, near a place */
export const portes = (c, x, z, r) =>
  c.villes
    .flatMap((v) => (Math.hypot(v.x - x, v.z - z) < r + 8 ? joints(c, v) : []))
    .filter((j) => Math.hypot(j.x - x, j.z - z) < r);
/** a line that ends at a gate comes to it straight, from the front, and carries on a little under the arch */
function dansLaxe(c, P) {
  for (const bout of [0, 1]) {
    const Q = bout ? P : [...P].reverse(),
      f = Q.at(-1),
      j = portes(c, ...f, 0.3)[0];
    if (j && Q.length > 1) {
      const [u, w] = j.dir,
        L = Q.slice(0, -1).filter((p) => Math.hypot(p[0] - j.x, p[1] - j.z) > 1.5);
      P = [
        ...(L.length ? L : [Q[0]]),
        [j.x + u * 1.2, j.z + w * 1.2],
        [j.x + u * 0.6, j.z + w * 0.6],
        [j.x, j.z],
        [j.x - u * 0.3, j.z - w * 0.3],
      ];
      if (!bout) P.reverse();
    }
  }
  return P;
}
export function sentier(c, points, op) {
  const demi = (op.width || PIED) / 2,
    P = courbe(dansLaxe(c, points)),
    e = c.cl,
    eau = [e.riviere, e.riviere_infranchissable, e.fleuve_navigable, e.lac, e.mer];
  if (P.length < 2) throw Error("A footpath needs at least two points");
  const noye = P.find((p) => eau.includes(c.val("T", ...p)) && !c.val("R", ...p));
  if (noye)
    throw Error(
      "A footpath builds no bridge and the water bars its way: stop at the bank, or draw a road, which crosses",
    );
  const [dx, dz] = op.du || [0, 0],
    y = moyenne(
      P.map((p) => c.haut(...p)),
      4,
    ),
    H = c.C.H.a,
    S = c.C.S.a,
    s = SOLS(c),
    pris = new Map(c.sentiers.flatMap((q) => q.X.map((i, k) => [i, q.V[k]]))),
    X = [],
    V = [];
  let raide = 0,
    ou = null;
  for (let i = 3; i < P.length; i++) {
    let l = 0;
    for (let k = i - 2; k <= i; k++) l += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]);
    const a = (Math.atan2(Math.abs(y[i] - y[i - 3]), Math.max(l, 0.05)) * 180) / Math.PI;
    if (a > raide) {
      raide = a;
      ou = P[i];
    }
  }
  c.long("H", P, demi + 0.4, (i, d, t, x, z) => {
    if (c.val("R", x, z) || eau.includes(c.val("T", x, z)) || c.villes.some((v) => Math.hypot(v.x - x, v.z - z) < 2))
      return;
    const f = lisse((d - demi) / 0.4),
      v = y[Math.round(t)];
    H[i] += Math.max(-0.35, Math.min(0.35, v - H[i])) * (1 - f);
  }); // a bench, never an embankment
  const bord = Math.max(0.04, (0.5 * c.LX) / c.C.S.w);
  c.long("S", P, demi + bord + 0.06, (i, d, t, x, z) => {
    if (c.val("R", x, z) || eau.includes(c.val("T", x, z)) || pris.has(i)) return;
    const e = d + 0.035 * bruit((x - dx) * 5, (z - dz) * 5, 33),
      r = s.roc.has(S[i]);
    if (e < demi + bord) {
      X.push(i);
      V.push(S[i]);
      S[i] = r || e < demi - 0.03 ? s.terre : s.herbe;
    }
  });
  c.coupe((x, z) => c.pres(P, x, z)[0] < demi + 0.18);
  c.sentiers = [...c.sentiers, { id: op.id, nom: op.name || "", P, large: demi * 2, X, V }];
  return raide > RAIDE ? { kind: "steep", x: ou[0], z: ou[1], angle: Math.round(raide) } : null;
}
/** the footpaths as the workshop's plan writes them, in units of the game : first point, the points on the way, last point, half of the width */
export const plan = (c) =>
  c.sentiers.map((s, i) => {
    const r = (p) => [+p[0].toFixed(3), +p[1].toFixed(3)],
      par = [];
    let l = 0;
    for (let k = 1; k < s.P.length - 1; k++) {
      l += Math.hypot(s.P[k][0] - s.P[k - 1][0], s.P[k][1] - s.P[k - 1][1]);
      if (l > 0.7) {
        par.push(r(s.P[k]));
        l = 0;
      }
    }
    return {
      nom: s.nom || "footpath " + (i + 1),
      de: r(s.P[0]),
      par,
      vers: r(s.P.at(-1)),
      sorte: s.large > 0.24 ? "char" : "pied",
      large: +(s.large / 2).toFixed(3),
    };
  });
/** is there a footpath under this place ? */
export const surSentier = (c, x, z, m = 0) =>
  c.sentiers.some((s) =>
    s.P.some((p, i) => {
      const q = s.P[Math.max(i - 1, 0)],
        a = p[0] - q[0],
        b = p[1] - q[1],
        l = a * a + b * b,
        k = l ? Math.max(0, Math.min(1, ((x - q[0]) * a + (z - q[1]) * b) / l)) : 0;
      return Math.hypot(q[0] + a * k - x, q[1] + b * k - z) < s.large / 2 + m;
    }),
  );
/** wiped off under the brush : the ground that lay there before comes back. -> how many stretches were touched */
export function effaceSentiers(c, x, z, r) {
  let n = 0;
  const L = [];
  for (const s of c.sentiers) {
    if (!s.P.some((p) => Math.hypot(p[0] - x, p[1] - z) < r)) {
      L.push(s);
      continue;
    }
    n++;
    const sous = new Map(s.X.map((i, k) => [i, s.V[k]])),
      { tous } = SOLS(c),
      B = [];
    let b = [];
    const clos = () => {
      if (b.length > 1) B.push(b);
      b = [];
    };
    s.P.forEach((p, k) => (Math.hypot(p[0] - x, p[1] - z) < r ? clos() : b.push(k)));
    clos();
    const a = new Int32Array(s.P.length).fill(-1),
      M = B.map(() => [[], []]);
    B.forEach((l, k) =>
      l.forEach((i) => {
        a[i] = k;
      }),
    );
    c.long("S", s.P, s.large * 1.2, (i, d, t, X, Z) => {
      if (!sous.has(i)) return;
      const k = a[Math.round(t)];
      if (k < 0 || Math.hypot(X - x, Z - z) < r) {
        if (tous.has(c.C.S.a[i])) c.C.S.a[i] = sous.get(i);
      } else {
        M[k][0].push(i);
        M[k][1].push(sous.get(i));
      }
    });
    B.forEach((l, k) =>
      L.push({ ...s, id: s.id + (k ? "-" + k : ""), P: l.map((i) => s.P[i]), X: M[k][0], V: M[k][1] }),
    );
  }
  if (n) c.sentiers = L;
  return n;
}
