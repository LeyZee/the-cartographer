// rempart.js - a wall in one stroke : the line of the hand becomes straight runs, each run is filled with whole pieces drawn in or out by a hair so that they fall exactly on its ends, a tower stands at each corner, and everything follows the ground in steps.
import { borne } from "./noyau.js";
import { COTES, assise, bouts, cotes, joint, long, monde, touche } from "./accroche.js";
const net = (v) => +v.toFixed(4),
  degre = (v) => net((((((v * 180) / Math.PI + 180) % 360) + 360) % 360) - 180),
  TAU = Math.PI * 2;
/** the line, less its trembling : only the points where it really turns are kept */
export function epure(P, tol) {
  const Q = P.filter((p, i) => !i || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 1e-6);
  if (Q.length < 3) return Q;
  const garde = new Uint8Array(Q.length);
  garde[0] = garde[Q.length - 1] = 1;
  const pile = [[0, Q.length - 1]];
  while (pile.length) {
    const [a, b] = pile.pop(),
      dx = Q[b][0] - Q[a][0],
      dz = Q[b][1] - Q[a][1],
      L = dx * dx + dz * dz;
    let m = 0,
      k = 0;
    for (let i = a + 1; i < b; i++) {
      const t = L ? borne(((Q[i][0] - Q[a][0]) * dx + (Q[i][1] - Q[a][1]) * dz) / L, 0, 1) : 0,
        d = Math.hypot(Q[a][0] + dx * t - Q[i][0], Q[a][1] + dz * t - Q[i][1]);
      if (d > m) {
        m = d;
        k = i;
      }
    }
    if (m > tol) {
      garde[k] = 1;
      pile.push([a, k], [k, b]);
    }
  }
  return Q.filter((_, i) => garde[i]);
}
/** what stands above its own ground : the pieces of the game go down below their origin, and that part is buried */
const dehors = (C) => Math.max(C.hi[1] - Math.max(C.lo[1], 0), 0.01),
  RAPPORT = 2.5;
/** the tower of a wall's own family : in the same folder, as wide as it is long, and that the wall really meets. null when the family has none on this map */
export function tourDe(c, b, wall) {
  const mW = c.sc.modeles[wall];
  if (!mW?.n) return null;
  const dos = wall.slice(0, wall.lastIndexOf("/")),
    W = cotes(b, mW),
    l = long(W, [1, 1, 1]);
  if (l < 0) return null;
  const h = W.hi[1] - W.lo[1],
    mots = new Set(wall.slice(dos.length + 1).split(/[_.]/));
  let best = null;
  for (const k in c.sc.modeles) {
    const m = c.sc.modeles[k];
    if (
      !m.n ||
      !/tower/.test(k.slice(k.lastIndexOf("/"))) ||
      /house/.test(k.slice(k.lastIndexOf("/"))) ||
      !k.startsWith(dos + "/") ||
      m.sorte === "mont" ||
      m.sorte === "ville"
    )
      continue;
    const T = cotes(b, m);
    if (long(T, [1, 1, 1]) >= 0 || T.hi[1] - T.lo[1] > h * 5) continue;
    const q = touche(W, l, [1, 1, 1], T, 2, [1, 1, 1]);
    if (!q || q.plein < 0.12) continue;
    let n =
      k
        .slice(dos.length + 1)
        .split(/[_.]/)
        .filter((w) => mots.has(w)).length -
      k.length * 0.001;
    const haute = dehors(T) / dehors(W);
    if (haute < 0.9) continue;
    n -= 3 * Math.abs(Math.log(haute > RAPPORT ? haute / RAPPORT : haute < 0.95 ? haute / 0.95 : 1));
    if (!best || n > best.n) best = { k, n };
  }
  return best?.k || null;
}
/** can this piece make a wall by itself : longer than it is wide, and its two ends meet */
export const faitMur = (c, b, wall) => {
  const m = c.sc.modeles[wall];
  if (!m?.n || m.sorte === "mont" || m.sorte === "ville" || !joint(wall) || /bridge/.test(wall)) return false;
  const W = cotes(b, m),
    l = long(W, [1, 1, 1]);
  return l >= 0 && !!touche(W, l, [1, 1, 1], W, l + 2, [1, 1, 1]);
};
/** g : { wall, tower (or none), size, points [[x, z]...], closed } -> { pieces [{ model, x, z, yaw, size, lift }], runs, short } ; or { why } when the line cannot carry a wall */
export function rempart(c, b, g) {
  const mW = c.sc.modeles[g.wall],
    mT = g.tower && c.sc.modeles[g.tower],
    s = [].concat(g.size ?? 1),
    k = s.length === 3 ? s : [s[0], s[0], s[0]];
  if (!mW?.n) return { why: "This wall is not on the map yet" };
  const W = cotes(b, mW),
    T = mT?.n ? cotes(b, mT) : null,
    l = long(W, k);
  if (l < 0) return { why: "This piece is as wide as it is long: it cannot make a wall" };
  const ax = l ? 2 : 0,
    taille = (f) => {
      const q = [...k];
      q[ax] *= f;
      return q;
    },
    demi = ((W.hi[ax] - W.lo[ax]) * k[ax]) / 2,
    large = (W.hi[2 - ax] - W.lo[2 - ax]) * k[2 - ax],
    avant = l,
    arriere = l + 2;
  const pas = (f) => touche(W, avant, taille(f), W, arriere, taille(f))?.d,
    un = pas(1);
  if (!un) return { why: "The two ends of this piece do not meet" };
  /** some families of the game keep towers made for a much larger wall : a tower rises to two and a half times its wall at most, and stays a little thicker than it */
  const rT = T
      ? Math.min(
          1,
          Math.max(
            (RAPPORT * dehors(W)) / dehors(T),
            (1.3 * large) / k[0] / Math.min(T.hi[0] - T.lo[0], T.hi[2] - T.lo[2]),
          ),
        )
      : 1,
    kT = k.map((q) => q * rT);
  /** from the middle of a tower to the foot of the wall that leaves it, or that comes to it */
  const cT = T ? bouts(T, kT)[0] : 0,
    part = (f) => (T ? touche(T, cT, kT, W, arriere, taille(f))?.d : null),
    vient = (f) => (T ? touche(W, avant, taille(f), T, (cT + 2) % 4, kT)?.d : null),
    tours = T && part(1) && vient(1);
  if (T && !tours) return { why: "This tower and this wall do not meet" };
  let P = epure(g.points, Math.max(large * 0.7, demi * 0.35));
  const ferme = g.closed ?? (P.length > 3 && Math.hypot(P[0][0] - P.at(-1)[0], P[0][1] - P.at(-1)[1]) < demi * 1.6);
  if (ferme && Math.hypot(P[0][0] - P.at(-1)[0], P[0][1] - P.at(-1)[1]) < demi * 1.6) P = P.slice(0, -1);
  // a run too short for one piece joins the next one
  const min = tours ? (part(1) + vient(1)) * 0.8 : un * 0.8;
  for (let i = 1; i < P.length;)
    if (Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) < min && P.length > 2)
      P.splice(i === P.length - 1 ? i - 1 : i, 1);
    else i++;
  if (P.length < 2 || Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) < min * 0.6)
    return { why: "Draw a longer line" };
  const n = P.length,
    R = Array.from({ length: ferme ? n : n - 1 }, (_, i) => {
      const p = P[i],
        q = P[(i + 1) % n],
        L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      return { p, q, L, u: [(q[0] - p[0]) / L, (q[1] - p[1]) / L] };
    }),
    virage = (i) => {
      const a = R[(i - 1 + R.length) % R.length].u,
        z = R[i % R.length].u;
      return Math.atan2(a[0] * z[1] - a[1] * z[0], a[0] * z[0] + a[1] * z[1]);
    },
    coude = (i) => ferme || (i > 0 && i < n - 1),
    tour = (i) => tours && (!coude(i) || Math.abs(virage(i)) > 0.2);
  const pieces = [],
    sol = (C, t, yaw, x, z, y) => assise(c, C, t, yaw, x, z, y),
    pose = (C, model, x, z, yaw, size, y) => {
      const h = sol(C, size, yaw, x, z, y ?? c.haut(borne(x, 0, c.LX), borne(z, 0, c.LZ)));
      pieces.push({ model, x: net(x), z: net(z), yaw: degre(yaw), size: size.map(net), lift: net(h - c.haut(x, z)) });
      return h;
    },
    cap = (a, u) => Math.atan2(COTES[a][1], COTES[a][0]) - Math.atan2(u[1], u[0]);
  let pire = 0;
  const hT = Array(n).fill(null);
  R.forEach((r, i) => {
    const j = (i + 1) % n,
      A = tour(i),
      Z = tour(j),
      serre = (q) => (!coude(q) || tour(q) ? 0 : (large / 2) * Math.tan(Math.min(Math.abs(virage(q)), 2.4) / 2)),
      tete = (f) => (A ? part(f) : -W.lo[ax] * k[ax] * f - serre(i)),
      queue = (f) => (Z ? vient(f) : W.hi[ax] * k[ax] * f - serre(j)),
      total = (N, f) => tete(f) + (N - 1) * pas(f) + queue(f);
    const N = Math.max(1, Math.round((r.L - tete(1) - queue(1)) / un) + 1);
    let bas = 0.5,
      haut = 2;
    for (let q = 0; q < 24; q++) {
      const f = (bas + haut) / 2;
      total(N, f) > r.L ? (haut = f) : (bas = f);
    }
    const f = (bas + haut) / 2;
    pire = Math.max(pire, Math.abs(f - 1));
    const yaw = cap(avant, r.u),
      t = taille(f),
      lat = monde(l ? [1, 0] : [0, 1], yaw),
      m = ((W.lo[2 - ax] + W.hi[2 - ax]) / 2) * k[2 - ax];
    if (A && hT[i] == null) hT[i] = pose(T, g.tower, ...r.p, cap(cT, r.u), kT);
    let y = null,
      s0 = tete(f);
    for (let q = 0; q < N; q++, s0 += pas(f))
      y = pose(W, g.wall, r.p[0] + r.u[0] * s0 - lat[0] * m, r.p[1] + r.u[1] * s0 - lat[1] * m, yaw, t, y);
    if (Z && hT[j] == null) hT[j] = pose(T, g.tower, ...r.q, cap(cT, r.u), kT);
  });
  return { pieces, runs: R.length, closed: ferme, stretch: net(pire), line: P };
}
