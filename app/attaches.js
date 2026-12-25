// attaches.js - the places a road or a river can be tied to : what already lies there calls the line under the hand. The tie is real, never only drawn :
// a stream enters another one downstream, at the level of its water ; a road ends in the middle of another road, on its hexes, and armies turn there.
import { prise } from "./adapte.js";
import { courbe, lacEn } from "./noyau.js";
import { cases, noeuds, surLeSol } from "./voies.js";
import { grille } from "./fils.js";
import { joints } from "./raccords.js";
import { portes } from "./sentiers.js";
const nomE = (r) => (/^(new )?river$/i.test(r.nom || "river") ? "this river" : "the " + r.nom.replace(/^the /i, "")),
  aval = (r) => (r.y.at(-1) > r.y[0] + 0.01 ? -1 : 1);
const surLaRoute = (c, x, z) => x > 0 && z > 0 && x < c.LX && z < c.LZ && c.val("R", x, z);
/** the middle of the road near a place, or null */
function milieu(c, x, z, r) {
  const px = c.LX / c.C.R.w;
  let m = r,
    o = null;
  for (let b = -r; b <= r; b += px)
    for (let a = -r; a <= r; a += px) {
      const d = Math.hypot(a, b);
      if (d < m && surLaRoute(c, x + a, z + b)) {
        m = d;
        o = [x + a, z + b];
      }
    }
  if (!o) return null;
  let [X, Z] = o;
  for (let t = 0; t < 2; t++) {
    let n = 0,
      sx = 0,
      sz = 0;
    for (let b = -0.6; b <= 0.6; b += px)
      for (let a = -0.6; a <= 0.6; a += px)
        if (a * a + b * b < 0.36 && surLaRoute(c, X + a, Z + b)) {
          n++;
          sx += a;
          sz += b;
        }
    if (n) {
      X += sx / n;
      Z += sz / n;
    }
  }
  return [X, Z];
}
let memo = {};
/** what a line can be tied to around a place. -> { best, points } : best is null when nothing is near enough. r : how far the hand reaches */
export function accroches(c, type, [x, z], r, sauf) {
  const o = [],
    met = (k, X, Z, d, dit, poids = 0, plus) => o.push({ kind: k, x: X, z: Z, d, prix: d - poids, dit, ...plus }),
    loin = r * 3.2;
  if (type === "river") {
    for (const e of c.eau) {
      if (e.id === sauf) continue;
      const n = e.x.length,
        v = aval(e),
        src = v > 0 ? 0 : n - 1;
      let m = 1e9,
        k = -1,
        s = 0;
      for (let i = 0; i < n; i++) {
        const d = Math.hypot(e.x[i] - x, e.z[i] - z);
        if (i) s += Math.hypot(e.x[i] - e.x[i - 1], e.z[i] - e.z[i - 1]);
        if (d < m) {
          m = d;
          k = i;
        }
        if (s > 2.6 && d < loin && i > 6 && i < n - 7) {
          s = 0;
          o.push({ kind: "dot", x: e.x[i], z: e.z[i], d, prix: 1e9 });
        }
      }
      for (const i of [0, n - 1]) {
        const d = Math.hypot(e.x[i] - x, e.z[i] - z);
        if (
          d > loin ||
          prise(c, e.x[i], e.z[i], e.id) ||
          lacEn(c, e.x[i], e.z[i]) ||
          Math.min(e.x[i], e.z[i], c.LX - e.x[i], c.LZ - e.z[i]) < 1.2
        )
          continue;
        met(
          i === src ? "source" : "mouth",
          e.x[i],
          e.z[i],
          d,
          i === src ? `Flows into the spring of ${nomE(e)}` : `Carries ${nomE(e)} on`,
          r * 0.45,
          { id: e.id },
        );
      }
      if (m < loin && k > 1 && k < n - 2)
        met("course", e.x[k], e.z[k], Math.max(0, m - e.demi[k] * 0.8), `Meets ${nomE(e)}`, 0, { id: e.id });
    }
    let m = r,
      L = null;
    const pas = 0.36;
    for (let b = -r; b <= r; b += pas)
      for (let a = -r; a <= r; a += pas) {
        const d = Math.hypot(a, b);
        if (
          d < m &&
          x + a > 0 &&
          z + b > 0 &&
          x + a < c.LX &&
          z + b < c.LZ &&
          [c.cl.lac, c.cl.mer].includes(c.val("T", x + a, z + b))
        ) {
          m = d;
          L = [a, b];
        }
      }
    if (L) {
      const q = m > 0.05 ? 1 + 0.7 / m : 1,
        X = x + L[0] * q,
        Z = z + L[1] * q,
        l = lacEn(c, X, Z),
        mer = c.val("T", x + L[0], z + L[1]) === c.cl.mer;
      met(mer ? "sea" : "lake", X, Z, m, mer ? "Runs into the sea" : `Runs into ${l?.nom || "the lake"}`, r * 0.1);
    }
    const B = [
      [x, 0, z],
      [c.LX - x, c.LX, z],
      [z, x, 0],
      [c.LZ - z, x, c.LZ],
    ].sort((p, q) => p[0] - q[0])[0];
    if (B[0] < Math.min(r, 1.6)) met("edge", B[1], B[2], B[0], "Runs off the map");
  } else {
    if (type === "foot")
      for (const j of portes(c, x, z, loin)) {
        const d = Math.hypot(j.x - x, j.z - z);
        met("gate", j.x, j.z, d, `Reaches the ${j.name} of ${j.town}`, r * 0.8);
      }
    for (const v of c.villes) {
      const d = Math.hypot(v.x - x, v.z - z);
      if (d < loin && !(type === "foot" && joints(c, v).length))
        met("town", v.x, v.z, Math.max(0, d - 1.4), `Leads to ${v.en || v.nom}`, r * 0.3);
    }
    for (const l of c.lieux) {
      const d = Math.hypot(l.x - x, l.z - z);
      if (d < r) met("place", l.x, l.z, d, `Leads to ${l.en || l.nom}`);
    }
    const cle = [c.sc.u, c.passe.length, c.passe.at(-1)?.op.id, Math.round(x / 8), Math.round(z / 8)].join();
    if (memo.cle !== cle || memo.c !== c)
      memo = { cle, c, l: noeuds(c, Math.round(x / 8) * 8, Math.round(z / 8) * 8, 16) };
    for (const q of memo.l) {
      const d = Math.hypot(q.x - x, q.z - z);
      if (d < loin && !c.villes.some((v) => Math.hypot(v.x - q.x, v.z - q.z) < 2))
        q.kind === "dot"
          ? o.push({ ...q, d, prix: 1e9 })
          : met(q.kind, q.x, q.z, d, q.kind === "end" ? "Carries this road on" : "Joins this crossroads", r * 0.4);
    }
    const p = milieu(c, x, z, r);
    if (p) met("course", ...p, Math.hypot(p[0] - x, p[1] - z), "Makes a crossroads here");
    const B = [
      [x, 0.2, z],
      [c.LX - x, c.LX - 0.2, z],
      [z, x, 0.2],
      [c.LZ - z, x, c.LZ - 0.2],
    ].sort((p, q) => p[0] - q[0])[0];
    if (B[0] < Math.min(r, 1.2)) met("edge", B[1], B[2], B[0], "Runs off the map");
  }
  if (Array.isArray(sauf))
    for (let i = o.length; i--;) if (sauf.some((p) => Math.hypot(p[0] - o[i].x, p[1] - o[i].z) < 0.9)) o.splice(i, 1); // a road is not tied to itself
  o.sort((p, q) => p.prix - q.prix);
  const best = o.find((q) => q.kind !== "dot" && q.d <= r) || null;
  return { best, points: o.filter((q) => q !== best && q.kind !== "course").slice(0, 60) };
}
/** the last steps before a confluence : the stream comes in from its side, turned the way the water goes */
export function arrive(c, V, a, demi, sort) {
  const { r, k } = a,
    v = aval(r) * (sort ? -1 : 1),
    n = r.x.length;
  if (k < 2 || k > n - 3) return V;
  let i = k,
    l = 0;
  const but = r.demi[k] + demi * 1.2 + 0.4;
  while (l < but && i + v > 1 && i + v < n - 2) {
    l += Math.hypot(r.x[i + v] - r.x[i], r.z[i + v] - r.z[i]);
    i += v;
  }
  const j = Math.max(0, Math.min(n - 1, i - 2 * v)),
    fx = r.x[i] - r.x[j],
    fz = r.z[i] - r.z[j],
    f = Math.hypot(fx, fz) || 1,
    ux = fx / f,
    uz = fz / f,
    P = V.slice(0, -1),
    tour = 1.3 * (r.demi[k] + demi) + 1.1;
  while (P.length > 1 && Math.hypot(P.at(-1)[0] - r.x[k], P.at(-1)[1] - r.z[k]) < tour) P.pop();
  const q = P.at(-1),
    s = (q[0] - r.x[i]) * -uz + (q[1] - r.z[i]) * ux >= 0 ? 1 : -1,
    g = r.demi[k] + demi + 0.5,
    h = r.demi[k] * 0.9 + demi + 0.7;
  if (Math.hypot(q[0] - r.x[i], q[1] - r.z[i]) > tour * 1.2)
    P.push([r.x[i] - ux * h - uz * s * g, r.z[i] - uz * h + ux * s * g]);
  P.push([r.x[i], r.z[i]]);
  return P;
}
/** a river about to be laid : its points from its higher end to its lower one, and what each end is tied to. Water never climbs, whatever it is tied to */
export function raccorde(c, pts, demi, garde) {
  let P = pts.map((p) => [p[0], p[1]]);
  const tient = (p) => {
      const a = prise(c, ...p, null, 0);
      return (
        a && {
          ...a,
          demi: a.r.demi[a.k],
          bout: a.k < 2 || a.k > a.r.x.length - 3 ? (a.k < 2 === aval(a.r) > 0 ? "source" : "mouth") : null,
        }
      );
    },
    niv = (p, a) => (a ? a.y : (lacEn(c, ...p)?.y ?? c.haut(...p) - 0.14));
  let A = tient(P[0]),
    B = tient(P.at(-1));
  const mer = (p) => c.val("T", ...p) === c.cl.mer,
    sm = mer(P[0]),
    em = mer(P.at(-1));
  const force =
    B?.bout === "source" || A?.bout === "mouth"
      ? 1
      : A?.bout === "source" || B?.bout === "mouth"
        ? -1
        : em && !sm
          ? 1
          : sm && !em
            ? -1
            : 0;
  let yA = niv(P[0], A),
    yB = niv(P.at(-1), B);
  if (force ? force < 0 : !garde && yA < yB - (B && !A ? -0.25 : A && !B ? 0.25 : 0)) {
    P.reverse();
    [A, B, yA, yB] = [B, A, yB, yA];
  }
  if (B && yA < yB - 0.3)
    throw Error(
      B.bout === "source"
        ? "Water never climbs: this spring lies higher than the other end. Start the new river on higher ground"
        : "Water never climbs: this end lies too low for it",
    );
  if (B && !B.bout) P = arrive(c, P, B, demi);
  if (A && !A.bout) P = arrive(c, [...P].reverse(), A, demi, true).reverse();
  const la = (p, a) => (a && !a.bout ? { ...a, y: prise(c, ...p, null, 0)?.y ?? a.y } : a);
  A = la(P[0], A);
  B = la(P.at(-1), B);
  return { P, tete: A, pied: B };
}
/** which stream ends lie in the bed of another one, and in which */
export const lies = (c) =>
  c.eau.flatMap((q) =>
    [0, q.x.length - 1].flatMap((b) => {
      const a = prise(c, q.x[b], q.z[b], q.id);
      return a ? [{ id: q.id, b, dans: a.r.id }] : [];
    }),
  );
/** a river has moved : the streams that fell into it, or left it, come after it */
export function suit(c, L, plie) {
  for (const l of L) {
    const q = c.eau.find((r) => r.id === l.id),
      r = c.eau.find((r) => r.id === l.dans);
    if (!q || !r) continue;
    const b = l.b ? q.x.length - 1 : 0,
      x = q.x[b],
      z = q.z[b],
      a = prise(c, x, z, q.id);
    if (a?.r.id === l.dans) continue;
    const s = b ? -1 : 1,
      R = r.x.map((v, i) => [v, r.z[i]]);
    let j = b,
      i = b ? 0 : q.x.length - 1;
    for (; i !== b; i -= s) {
      const [d, k] = c.pres(R, q.x[i], q.z[i]);
      if (d < r.demi[k]) {
        j = i;
        break;
      }
    } // the other one came across it : the stream stops where they meet now
    const [d, k] = c.pres(R, q.x[j], q.z[j]);
    let w = 0;
    i = j;
    while (w < Math.max(3.5, 1.3 * d) && q.x[i + s] != null) {
      w += Math.hypot(q.x[i + s] - q.x[i], q.z[i + s] - q.z[i]);
      i += s;
    }
    try {
      plie({
        op: "bend",
        target: q.id,
        points: [
          [q.x[i], q.z[i]],
          [r.x[k], r.z[k]],
        ],
        end: (b === 0) === aval(q) > 0 ? "source" : "mouth",
        join: true,
        calm: true,
      });
    } catch {}
  }
}
/** a line given by code : both its ends go to what lies within `snap`. What they were tied to is told in the answer */
export function noue(c, type, op) {
  const P = op.points.map((p) => [...p]),
    dit = [];
  for (const i of [0, P.length - 1]) {
    const b = accroches(c, type, P[i], op.snap).best;
    if (b) {
      P[i] = [b.x, b.z];
      dit.push({ kind: "tied", nom: b.dit, x: b.x, z: b.z });
    }
  }
  if (Math.hypot(P[0][0] - P.at(-1)[0], P[0][1] - P.at(-1)[1]) < 0.5 && P.length < 3) return op;
  if (c.rec) c.rec.noue = dit;
  return { ...op, points: P };
}
/** a town is about to move : the roads that reach it. -> what to do once it stands in its new place : each one leaves its old bed a little way out and leads there */
/** the same road, pulled at one end : each bend keeps its shape, less and less moved towards the far end. null when it would fold, or meet water or closed rock */
function entraine(c, P, dx, dz) {
  const S = [0];
  for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const l = S.at(-1);
  if (l < 1.25 * Math.hypot(dx, dz)) return null;
  const e = c.cl,
    non = new Set([
      e.lac,
      e.mer,
      e.riviere,
      e.riviere_infranchissable,
      e.fleuve_navigable,
      e.infranchissable,
      e.montagne,
    ]),
    U = P.map(([x, z], i) => [x + dx * (1 - S[i] / l), z + dz * (1 - S[i] / l)]);
  for (let i = 0; i + 1 < U.length; i++)
    for (let k = 0; k < 4; k++) {
      const X = U[i][0] + ((U[i + 1][0] - U[i][0]) * k) / 4,
        Z = U[i][1] + ((U[i + 1][1] - U[i][1]) * k) / 4;
      if (X < 0.3 || Z < 0.3 || X > c.LX - 0.3 || Z > c.LZ - 0.3 || non.has(c.val("T", X, Z))) return null;
    }
  return U.reverse();
}
export function routesSuivent(c, v, op) {
  // a road of the relief is a thin ribbon ; one painted here is a wider band of earth
  const terre = new Set(
      Object.entries(c.sc.noms_sols)
        .filter(([n]) => n.startsWith("mud_dry"))
        .map((q) => q[1]),
    ),
    larges = new Map(),
    large = (P) => larges.get(P);
  const S = cases(c, [v.x, v.z, 24]),
    G = grille(c.W, c.H),
    x = op.x ?? v.x,
    z = op.z ?? v.z,
    loin = Math.min(16, Math.max(4, 1.4 * Math.hypot(x - v.x, z - v.z))),
    au = (k) => surLeSol(c, k),
    d0 = (k) => {
      const [X, Z] = au(k);
      return Math.hypot(X - v.x, Z - v.z);
    },
    dans = new Set([...S].filter((k) => d0(k) < 2.3)),
    vus = new Set(dans),
    L = [];
  for (const s of [...dans].flatMap((k) => G.dans(k, S)).filter((k) => !dans.has(k))) {
    if (vus.has(s)) continue;
    vus.add(s);
    const P = [s];
    let k = s,
      l = 0;
    while (l < loin) {
      const q = G.dans(k, S).filter((q) => !vus.has(q));
      if (q.length !== 1) break;
      const [a, b] = au(k),
        [e, f] = au(q[0]);
      l += Math.hypot(e - a, f - b);
      vus.add((k = q[0]));
      P.push(k);
    }
    const de = [...dans].find((q) => G.dans(s, S).includes(q));
    const Q = [au(de), ...P.map(au)];
    larges.set(Q, Q.filter((q) => terre.has(c.val("S", ...q))).length > Q.length / 2 ? 0.3 : 0.2);
    L.push(Q);
  }
  const libres = new Set([...S].filter((k) => !vus.has(k) && G.dans(k, S).length < 2));
  return (ote, pose) => {
    const dedans = [...dans].map(au);
    for (const P of L) if (P.length > 1) ote(P, [1, 0]);
    for (const [a, b] of dedans)
      if (surLaRoute(c, a, b))
        ote(
          [
            [a - 0.2, b],
            [a + 0.2, b],
          ],
          [1, 1],
        );
    for (const P of L)
      try {
        const U = entraine(c, P, x - v.x, z - v.z);
        if (U) pose([...U, [x, z]], large(P), true);
        else pose([P.at(-1), [x, z]], large(P));
      } catch {
        try {
          pose([P.at(-1), P[0]], 0.3);
        } catch {}
      }
    const pres = new Set(
      [...vus].flatMap((k) => [k, ...G.vois(k), ...G.vois(k).flatMap((q) => G.vois(q))]).filter((k) => !libres.has(k)),
    );
    for (let t = 0; t < 8; t++) {
      const N = cases(c, [v.x, v.z, 24]);
      let n = 0;
      for (const k of pres)
        if (N.has(k) && G.dans(k, N).length < 2) {
          const [a, b] = au(k);
          if (Math.hypot(a - x, b - z) < 2.3) continue;
          ote(
            [
              [a - 0.4, b],
              [a + 0.4, b],
            ],
            [1, 1],
          );
          if (t > 1)
            ote(
              [
                [a, b - 0.45],
                [a, b + 0.45],
              ],
              [1, 1],
            );
          n++;
        }
      if (!n) break;
    }
  }; // no crumb of the old bed is left
}
