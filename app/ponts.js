// ponts.js - a bridge and its road are one line. The game lays its road from the middle of a hex to the middle of the next, so a deck set on the drawn line falls up to half a hex beside it.
// The rule : the deck lies along one of the three ways the grid runs, over the middles of its hexes, and the road keeps that way for one more hex past each end. Seen in the photographs of 22.12.2026.
import { centreDe, courbe, hexDe } from "./noyau.js";
import { tronconEn } from "./voies.js";
import { grille } from "./fils.js";
export const PONT = "rigidmodels/campaign/generic_props/bridges/bridge_stone.rigid_model_v2";
const BOUT = 5.7,
  SEUIL = 1.38,
  TRAVERS = 0.3; // on the model : where its walkway ends, how high it is there, and how far its middle lies beside the origin
const AXES = [
    [0, 1],
    [0.866, 0.5],
    [0.866, -0.5],
  ],
  eaux = (c) => [c.cl.riviere, c.cl.riviere_infranchissable, c.cl.lac, c.cl.mer, c.cl.fleuve_navigable],
  unite = (x, z) => {
    const l = Math.hypot(x, z) || 1;
    return [x / l, z / l];
  };
export const estPont = (i) => /\/bridges\//.test(i.m);
/** where a line goes over a river : rank on the line, river, rank on the river, place */
function croisements(c, P) {
  const o = [];
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9;
  for (const [x, z] of P) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  for (const r of c.eau)
    for (let k = 0; k + 1 < r.x.length; k++)
      if (r.x[k] > x0 - 3 && r.x[k] < x1 + 3 && r.z[k] > z0 - 3 && r.z[k] < z1 + 3)
        for (let i = 0; i + 1 < P.length; i++) {
          const [ax, az] = P[i],
            cx = r.x[k],
            cz = r.z[k];
          if (Math.abs(ax - cx) > 3 || Math.abs(az - cz) > 3) continue;
          const ux = P[i + 1][0] - ax,
            uz = P[i + 1][1] - az,
            vx = r.x[k + 1] - cx,
            vz = r.z[k + 1] - cz,
            D = ux * vz - uz * vx;
          if (Math.abs(D) < 1e-9) continue;
          const s = ((cx - ax) * vz - (cz - az) * vx) / D,
            t = ((cx - ax) * uz - (cz - az) * ux) / D;
          if (s >= 0 && s < 1 && t >= 0 && t < 1) o.push({ i, r, k, x: ax + s * ux, z: az + s * uz, v: unite(vx, vz) });
        }
  return o.sort((a, b) => a.i - b.i);
}
/** the best deck near a crossing : { x, z, u, long, a1, a2, b1, b2 }, the bank hexes and the next ones, or null */
function tablier(c, q, dir) {
  const E = eaux(c),
    pas = c.UZ,
    [h, l] = hexDe(c, q.x, q.z),
    lit = [];
  q.r.x.forEach((x, k) => {
    if (Math.abs(x - q.x) < 6 && Math.abs(q.r.z[k] - q.z) < 6) lit.push([x, q.r.z[k], q.r.demi[k]]);
  });
  let m = null;
  for (const ax of AXES) {
    const u = ax[0] * dir[0] + ax[1] * dir[1] < 0 ? [-ax[0], -ax[1]] : ax,
      sin = Math.abs(u[0] * q.v[1] - u[1] * q.v[0]);
    if (sin < 0.5) continue;
    const vus = new Set();
    for (let a = -1; a < 2; a++)
      for (let b = -1; b < 2; b++) {
        const [x, z] = centreDe(c, h + a, l + b),
          t = (q.x - x) * u[0] + (q.z - z) * u[1],
          e = Math.abs((q.x - x) * u[1] - (q.z - z) * u[0]),
          cle = Math.round((x * u[1] - z * u[0]) * 20);
        if (vus.has(cle) || e > 0.75) continue;
        vus.add(cle);
        const sec = (s) => {
          const X = x + u[0] * s,
            Z = z + u[1] * s;
          return !E.includes(c.val("T", X, Z)) && lit.every(([a, b, d]) => Math.hypot(a - X, b - Z) > d);
        };
        let s0 = t,
          s1 = t;
        while (!sec(s0) && t - s0 < 5) s0 -= 0.06;
        while (!sec(s1) && s1 - t < 5) s1 += 0.06;
        if (t - s0 >= 5 || s1 - t >= 5) continue;
        const n0 = Math.floor((s0 - 0.1) / pas),
          n1 = Math.ceil((s1 + 0.1) / pas),
          en = (n) => [x + u[0] * n * pas, z + u[1] * n * pas];
        if (E.includes(c.val("T", ...en(n0 - 1))) || E.includes(c.val("T", ...en(n1 + 1)))) continue;
        const roc = [n0 - 1, n0, n1, n1 + 1].filter((n) =>
            [c.cl.montagne, c.cl.infranchissable].includes(c.val("T", ...en(n))),
          ).length,
          prix =
            e +
            1.6 * (1 - Math.abs(u[0] * dir[0] + u[1] * dir[1])) +
            1.2 * (1 - sin) +
            0.15 * (s1 - s0) +
            0.5 * roc +
            (ax[0] ? 0 : 0.12); // the game's own tiles draw a road that runs due north up to a quarter of a hex beside its middle, half as much on a slant
        if (!m || prix < m.prix)
          m = {
            prix,
            u,
            lit,
            long: s1 - s0 + 0.5,
            x: x + (u[0] * (s0 + s1)) / 2,
            z: z + (u[1] * (s0 + s1)) / 2,
            a2: en(n0 - 1),
            a1: en(n0),
            b1: en(n1),
            b2: en(n1 + 1),
            y: q.r.y[q.k],
          };
      }
  }
  return m;
}
/** the line of a road, straightened over every river it crosses, with the decks to lay. A crossing where nothing fits is left as it was drawn */
export function carre(c, P, tourne) {
  // tourne : a road that turns along the bank keeps its bends ; before, it leapt to its last point (asked for by square: 2, so that older gestures come back as they were drawn)
  const D = [];
  let fin = -1;
  for (const q of croisements(c, P)) {
    if (q.i <= fin) continue;
    const loin = (d, s) => {
        let i = s < 0 ? q.i : q.i + 1;
        while (P[i + s] && Math.hypot(P[i][0] - q.x, P[i][1] - q.z) < d) i += s;
        return P[i];
      },
      A = loin(1.6, -1),
      B = loin(1.6, 1),
      t = tablier(c, q, unite(B[0] - A[0], B[1] - A[1]));
    if (!t) continue;
    const d = (p) => (p[0] - t.x) * t.u[0] + (p[1] - t.z) * t.u[1],
      ra = d(t.a2) - 1.3,
      rb = d(t.b2) + 1.3;
    let i = q.i,
      j = q.i + 1;
    while (i > fin + 1 && i > 0 && d(P[i]) > ra) i--;
    while (j < P.length - 1 && d(P[j]) < rb) j++;
    let va = false,
      vb = false;
    if (tourne) {
      const bout = (sens, lim, hex) => {
          const k0 = sens < 0 ? q.i : q.i + 1,
            but = Math.abs(lim - d([q.x, q.z])),
            pres = Math.abs(d(hex) - d([q.x, q.z]));
          let s = Math.hypot(P[k0][0] - q.x, P[k0][1] - q.z),
            tot = null;
          for (let n = k0; P[n]; n += sens) {
            if (n !== k0) s += Math.hypot(P[n][0] - P[n - sens][0], P[n][1] - P[n - sens][1]);
            if ((d(P[n]) - lim) * sens >= 0) return null;
            if (tot === null && s > pres + 0.6 && Math.hypot(P[n][0] - hex[0], P[n][1] - hex[1]) > 0.8) tot = n;
            if (s > but * 1.6) return tot;
          }
          return tot;
        },
        x = bout(-1, ra, t.a2),
        y = bout(1, rb, t.b2);
      if (x !== null && x > fin) {
        i = x;
        va = true;
      }
      if (y !== null) {
        j = y;
        vb = true;
      }
    }
    D.push({ ...t, i, j, va, vb });
    fin = j;
  }
  if (!D.length) return { P, D };
  const o = [];
  let k = 0;
  D.forEach((t, n) => {
    const s = (p) => (p[0] - t.x) * t.u[0] + (p[1] - t.z) * t.u[1],
      avant = P.slice(k, t.i + 1),
      suite = P.slice(t.j, D[n + 1] ? D[n + 1].i + 1 : P.length);
    o.push(...avant.slice(0, -1));
    const a = avant.at(-1) || o.at(-1),
      b = suite[0];
    const L = [
        avant.at(-5) || null,
        a,
        t.va || s(a) < s(t.a2) - 0.3 ? t.a2 : null,
        t.va || s(a) < s(t.a1) - 0.3 ? t.a1 : null,
        t.vb || s(b) > s(t.b1) + 0.3 ? t.b1 : null,
        t.vb || s(b) > s(t.b2) + 0.3 ? t.b2 : null,
        b,
        suite[4] || null,
      ].filter(Boolean),
      C = courbe(L),
      i0 = avant.length > 4 ? C.findIndex((p) => Math.hypot(p[0] - a[0], p[1] - a[1]) < 1e-6) : 0,
      i1 = suite.length > 4 ? C.findIndex((p) => Math.hypot(p[0] - b[0], p[1] - b[1]) < 1e-6) : C.length - 1;
    o.push(...C.slice(Math.max(0, i0), i1 < 0 ? undefined : i1));
    k = t.j;
  });
  o.push(...P.slice(k));
  return { P: o.filter((p, i) => !i || Math.hypot(p[0] - o[i - 1][0], p[1] - o[i - 1][1]) > 1e-3), D };
}
/** the height a road must have where it meets a deck : its walkway, not the bed of the river */
export const seuil = (t) => t.y + 0.02 + SEUIL * 0.065,
  surTablier = (t, x, z) => {
    const s = (x - t.x) * t.u[0] + (z - t.z) * t.u[1],
      e = Math.abs((x - t.x) * t.u[1] - (z - t.z) * t.u[0]);
    return e < 0.5 && Math.abs(s) < t.long / 2 + 0.45;
  };
/** the bed under a deck : levelling the road must never bury it, and the painted water is narrower than the water one sees */
export const dansLit = (D, x, z) => D.some((t) => t.lit.some(([a, b, d]) => Math.hypot(a - x, b - z) < d + 0.12));
/** lays the decks. A bridge no road uses any more goes, and lends its width */
export function posePonts(c, D) {
  if (!c.sc.modeles[PONT]) return;
  for (const t of D) {
    let e = [0.065, 0.055];
    for (const i of [...c.inst.values()])
      if (estPont(i) && Math.hypot(i.p[0] - t.x, i.p[2] - t.z) < t.long / 2 + 0.5) {
        e = [Math.hypot(...i.M.slice(3, 6)), Math.hypot(...i.M.slice(6, 9))];
        c.ote(i.id);
      }
    for (const i of [...c.inst.values()]) {
      if (i.fixe || i.s === "ville" || estPont(i) || i.s === "mont") continue;
      const r = c.rayon(i) * 0.7,
        dx = i.p[0] - t.x,
        dz = i.p[2] - t.z;
      if (Math.abs(dx * t.u[0] + dz * t.u[1]) < t.long / 2 + r && Math.abs(dx * t.u[1] - dz * t.u[0]) < 0.3 + r)
        c.ote(i.id);
    }
    const o = c.pose(PONT, t.x, t.z, (Math.atan2(-t.u[1], t.u[0]) * 180) / Math.PI, [t.long / 13.9, ...e], "objet");
    o.p = [t.x - TRAVERS * o.M[6], t.y + 0.02 - c.ecart(t.x, t.z), t.z - TRAVERS * o.M[8]];
  }
}
/** every bridge against the road the game will draw : how far its ends lie from it, how far it is turned, how high the bank stands over the end of the walkway */
export function mesurePonts(c, S) {
  const W = c.W,
    o = [];
  for (const i of c.inst.values()) {
    if (!i.p || !estPont(i)) continue;
    const l = Math.hypot(i.M[0], i.M[2]),
      sy = Math.hypot(...i.M.slice(3, 6)),
      u = [i.M[0] / l, i.M[2] / l],
      x = i.p[0] + TRAVERS * i.M[6],
      z = i.p[2] + TRAVERS * i.M[8],
      demi = BOUT * l,
      [q, r] = hexDe(c, x, z),
      L = [],
      R = Math.ceil(demi / c.UX) + 3;
    for (let a = q - R; a <= q + R; a++)
      for (let b = r - R; b <= r + R; b++) {
        const k = b * W + a;
        if (!S.has(k)) continue;
        const p = centreDe(c, a, b),
          d = a & 1 ? -1 : 0;
        for (const [e, f] of [
          [a, b + 1],
          [a + 1, b + d],
          [a + 1, b + d + 1],
        ])
          if (S.has(f * W + e)) L.push([p, centreDe(c, e, f)]);
      }
    const pres = (X, Z) => {
      let m = [9];
      for (const [a, b] of L) {
        const vx = b[0] - a[0],
          vz = b[1] - a[1],
          t = Math.max(0, Math.min(1, ((X - a[0]) * vx + (Z - a[1]) * vz) / (vx * vx + vz * vz))),
          d = Math.hypot(a[0] + t * vx - X, a[1] + t * vz - Z);
        if (d < m[0]) m = [d, vx, vz];
      }
      return m;
    };
    const bouts = [-1, 1].map((s) => {
      const X = x + s * u[0] * demi,
        Z = z + s * u[1] * demi,
        [d, vx, vz] = pres(X + s * u[0] * 0.25, Z + s * u[1] * 0.25);
      return {
        d,
        angle: vx == null ? 90 : Math.acos(Math.min(1, Math.abs(vx * u[0] + vz * u[1]) / Math.hypot(vx, vz))) * 57.3,
        haut: c.haut(X + s * u[0] * 0.2, Z + s * u[1] * 0.2) - (i.p[1] + c.ecart(x, z) + SEUIL * sy),
      };
    });
    o.push({
      id: i.id,
      x,
      z,
      gap: Math.max(...bouts.map((b) => b.d)),
      turn: Math.max(...bouts.map((b) => b.angle)),
      step: bouts.map((b) => b.haut).sort((a, b) => Math.abs(b) - Math.abs(a))[0],
      road: L.length > 0,
    });
  }
  return o;
}
/** the bridges that do not carry on their road, with the gesture that mends them */
/** the places where a road runs through the water one sees, with no deck over it : one for each crossing */
export function sansPont(c, S) {
  const B = new Map(),
    cle = (x, z) => Math.floor(x / 2) * 65536 + Math.floor(z / 2);
  for (const r of c.eau)
    r.x.forEach((x, k) => {
      const q = [x, r.z[k], r.demi[k] * 0.9],
        n = Math.ceil(q[2] / 2);
      for (let a = -n; a <= n; a++)
        for (let b = -n; b <= n; b++) {
          const i = cle(x + 2 * a, r.z[k] + 2 * b);
          B.has(i) ? B.get(i).push(q) : B.set(i, [q]);
        }
    });
  if (!B.size) return [];
  const D = [...c.inst.values()].filter(estPont),
    G = grille(c.W, c.H),
    lieu = (k) => centreDe(c, k % c.W, (k / c.W) | 0),
    o = [];
  for (const k of S) {
    const a = lieu(k);
    if (!B.has(cle(...a))) continue;
    for (const n of G.dans(k, S)) {
      if (n < k) continue;
      const b = lieu(n);
      let m = 0,
        x = 0,
        z = 0;
      for (let s = 0; s <= 8; s++) {
        const X = a[0] + ((b[0] - a[0]) * s) / 8,
          Z = a[1] + ((b[1] - a[1]) * s) / 8;
        if (
          (B.get(cle(X, Z)) || []).some((q) => Math.hypot(q[0] - X, q[1] - Z) < q[2]) &&
          !D.some((i) => Math.hypot(i.p[0] - X, i.p[2] - Z) < 2)
        ) {
          m++;
          x += X;
          z += Z;
        }
      }
      if (m > 2 && !o.some((q) => Math.hypot(q[0] - x / m, q[1] - z / m) < 3)) o.push([x / m, z / m]);
    }
  }
  return o;
}
const recoud = (c, x, z, titre) => {
  const r3 = (p) => p.map((v) => +v.toFixed(3)),
    t = tronconEn(c, x, z, 2.2);
  if (!t) return;
  const n = t.sol.length,
    e = (k) => Math.hypot(t.P[k][0] - x, t.P[k][1] - z);
  let m = 0;
  for (let k = 1; k < n; k++) if (e(k) < e(m)) m = k;
  const i = Math.max(0, m - 6),
    j = Math.min(n, m + 7);
  if (j - i > 3)
    return {
      op: "reroute",
      old: t.sol.slice(i, j).map(r3),
      points: t.P.slice(i, j).map(r3),
      width: 0.6,
      free: true,
      clean: true,
      square: 2,
      note: { title: titre },
    };
};
export function alertesPonts(c, dit, S) {
  for (const [x, z] of sansPont(c, S))
    dit(
      "road_wet",
      1,
      x,
      z,
      "This road goes through the water without a bridge",
      recoud(c, x, z, "Built the bridge of a road"),
    );
  for (const b of mesurePonts(c, S)) {
    if (!b.road) {
      dit("bridge_off", 1, b.x, b.z, "No road leads onto this bridge: draw one over it, or take it away");
      continue;
    }
    const marche = Math.abs(b.step) > 0.2;
    if (b.gap <= 0.3 && b.turn <= 20 && !marche) continue;
    const fix = recoud(c, b.x, b.z, "Joined a road to its bridge");
    dit(
      "bridge_off",
      2,
      b.x,
      b.z,
      `This bridge does not carry on its road: ${[b.gap > 0.3 && `${(b.gap / 0.7165).toFixed(1)} hexes beside it`, b.turn > 20 && `turned ${Math.round(b.turn)} degrees away`, marche && `its bank stands too ${b.step > 0 ? "high" : "low"} at one end`].filter(Boolean).join(", ")}. The game lays its road from the middle of one hex to the next`,
      fix,
    );
  }
}
