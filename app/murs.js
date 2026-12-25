// murs.js - can the walls of a town be walked round ? Two questions kept apart : what the hexes let an army do, and what the eye believes. Between the road that comes and the road that leaves, on each side of the town, the gentlest way that does not cross a wall is looked for, on the ground and the mountains as they are seen ; its steepest step is the answer.
import { HEX_U, terrainDeMarche } from "./noyau.js";
export const PENTES = { open: 30, closed: 42 }; // under the first an eye sees a way ; over the second it sees a cliff
const PAS = 0.15,
  DEMI = 11,
  HAUT = 0.35;
/** the highest point of a model over each cell of a grid */
function couvre(c, b, i, G) {
  const m = c.sc.modeles[i.m],
    M = c.mDe(i),
    drape = i.s === "mont",
    y0 = drape ? i.p[1] : c.yDe(i),
    F = (b.sommetsF ||= new Float32Array(b.sommets.buffer, b.sommets.byteOffset, b.sommets.byteLength >> 2)),
    I = b.indices,
    P = [new Float64Array(3), new Float64Array(3), new Float64Array(3)],
    { n, x0, z0, a } = G;
  for (let k = m.d; k < m.d + m.n; k += 3) {
    for (let q = 0; q < 3; q++) {
      const o = I[k + q] * 5,
        x = F[o],
        y = F[o + 1],
        z = F[o + 2];
      P[q][0] = (x * M[0] + y * M[3] + z * M[6] + i.p[0] - x0) / PAS;
      P[q][1] = x * M[1] + y * M[4] + z * M[7] + y0;
      P[q][2] = (x * M[2] + y * M[5] + z * M[8] + i.p[2] - z0) / PAS;
      if (drape) P[q][1] += c.haut(P[q][0] * PAS + x0, P[q][2] * PAS + z0);
    }
    const [A, B, C] = P,
      i0 = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]) - 0.5)),
      i1 = Math.min(n - 1, Math.floor(Math.max(A[0], B[0], C[0]) + 0.5)),
      j0 = Math.max(0, Math.ceil(Math.min(A[2], B[2], C[2]) - 0.5)),
      j1 = Math.min(n - 1, Math.floor(Math.max(A[2], B[2], C[2]) + 0.5));
    if (i0 > i1 || j0 > j1) continue;
    const D = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]);
    for (let j = j0; j <= j1; j++)
      for (let e = i0; e <= i1; e++) {
        let y = null;
        if (Math.abs(D) > 1e-9) {
          const u = ((B[2] - C[2]) * (e - C[0]) + (C[0] - B[0]) * (j - C[2])) / D,
            v = ((C[2] - A[2]) * (e - C[0]) + (A[0] - C[0]) * (j - C[2])) / D;
          if (u > -0.02 && v > -0.02 && u + v < 1.02) y = u * A[1] + v * B[1] + (1 - u - v) * C[1];
        }
        if (y == null)
          for (const p of P) if (Math.abs(p[0] - e) <= 0.5 && Math.abs(p[2] - j) <= 0.5) y = Math.max(y ?? -1e9, p[1]); // a wall seen from above is a line : its corners count
        if (y == null)
          for (let q = 0; q < 3; q++) {
            const p = P[q],
              r = P[(q + 1) % 3],
              l = (r[0] - p[0]) ** 2 + (r[2] - p[2]) ** 2;
            if (l < 1e-9) continue;
            const t = ((e - p[0]) * (r[0] - p[0]) + (j - p[2]) * (r[2] - p[2])) / l;
            if (t >= 0 && t <= 1 && Math.hypot(p[0] + t * (r[0] - p[0]) - e, p[2] + t * (r[2] - p[2]) - j) < 0.5)
              y = Math.max(y ?? -1e9, p[1] + t * (r[1] - p[1]));
          }
        if (y != null && y > a[j * n + e]) a[j * n + e] = y;
      }
  }
}
/** the two roads that part the most, seen from the town : where one comes, where one leaves */
function deuxRoutes(c, v, r) {
  const N = 240,
    on = Array.from({ length: N }, (_, k) => {
      const t = (k / N) * 2 * Math.PI;
      return c.val("R", v.x + r * Math.cos(t), v.z + r * Math.sin(t)) > 0;
    }),
    L = [];
  let d = on.indexOf(false);
  if (d < 0) return null;
  for (let k = 1, s = -1; k <= N; k++) {
    const q = (d + k) % N;
    if (on[q] && s < 0) s = k;
    if (!on[q] && s >= 0) {
      L.push(((d + (s + k - 1) / 2) / N) * 2 * Math.PI);
      s = -1;
    }
  }
  let m = null;
  for (const a of L)
    for (const b of L) {
      const e = Math.abs(((((((a - b) * 180) / Math.PI) % 360) + 540) % 360) - 180);
      if (b > a && (!m || e > m[2])) m = [a, b, e];
    }
  return m && m[2] >= 90 ? m : null;
}
/** b : the models too (vertices and indices), which the map alone does not carry */
export function mesureMurs(c, b, nom) {
  const v = c.villes.find((v) => v.nom === nom || v.en === nom);
  if (!v) throw Error(`There is no town called ${nom}`);
  const i = [...c.inst.values()].find((i) => i.ville === v.nom);
  if (!i) throw Error(`${v.en} has no model on this map`);
  const n = 2 * Math.round(DEMI / PAS) + 1,
    x0 = v.x - DEMI,
    z0 = v.z - DEMI,
    G = { n, x0, z0, a: new Float32Array(n * n).fill(-1e9) },
    S = new Float32Array(n * n),
    dans = new Uint8Array(n * n);
  couvre(c, b, i, G);
  const mur = G.a;
  G.a = new Float32Array(n * n).fill(-1e9);
  for (const q of c.inst.values())
    if (
      q !== i &&
      (q.s === "mont" || /rock|cliff/.test(q.m)) &&
      Math.hypot(q.p[0] - v.x, q.p[2] - v.z) < DEMI * 1.5 + c.rayon(q)
    )
      couvre(c, b, q, G);
  for (let j = 0; j < n; j++)
    for (let e = 0; e < n; e++) {
      const x = x0 + e * PAS,
        z = z0 + j * PAS;
      if (x < 0.3 || z < 0.3 || x > c.LX - 0.3 || z > c.LZ - 0.3) continue;
      dans[j * n + e] = 1;
      S[j * n + e] = Math.max(c.haut(x, z), G.a[j * n + e]);
    }
  let R0 = 0;
  const bati = new Uint8Array(n * n);
  for (let k = 0; k < n * n; k++)
    if (mur[k] - S[k] > HAUT) {
      bati[k] = 1;
      R0 = Math.max(R0, Math.hypot((k % n) - (n - 1) / 2, ((k / n) | 0) - (n - 1) / 2) * PAS);
    }
  const ring = Math.min(DEMI - 1, R0 + 0.8),
    T = deuxRoutes(c, v, ring);
  if (!T)
    return {
      town: v.en,
      roads: false,
      why: "Fewer than two roads part from this town on opposite sides: it does not hold a way",
    };
  const [ta, tb] = T,
    ferme = bati.slice(),
    D = Math.round(0.3 / PAS);
  for (let j = 0; j < n; j++)
    for (let e = 0; e < n; e++) {
      const x = x0 + e * PAS,
        z = z0 + j * PAS,
        r = Math.hypot(x - v.x, z - v.z);
      if (bati[j * n + e])
        for (let q = -D; q <= D; q++)
          for (let p = -D; p <= D; p++)
            if (p * p + q * q <= D * D && e + p >= 0 && e + p < n && j + q >= 0 && j + q < n)
              ferme[(j + q) * n + e + p] = 1;
      if (r < ring - 0.4 && c.val("R", x, z)) ferme[j * n + e] = 1;
    } // the gate is a way through, not a way round
  const raide = new Float32Array(n * n).fill(90),
    w = 1;
  for (let j = w; j < n - w; j++)
    for (let e = w; e < n - w; e++) {
      const k = j * n + e;
      if (dans[k] && dans[k - w] && dans[k + w] && dans[k - w * n] && dans[k + w * n])
        raide[k] =
          (Math.atan(Math.hypot(S[k + w] - S[k - w], S[k + w * n] - S[k - w * n]) / (2 * w * PAS)) * 180) / Math.PI;
    }
  const en = (t) => {
      const e = Math.round((ring * Math.cos(t) + DEMI) / PAS),
        j = Math.round((ring * Math.sin(t) + DEMI) / PAS);
      return j * n + e;
    },
    A = en(ta),
    B = en(tb),
    lieu = (k) => [x0 + (k % n) * PAS, z0 + ((k / n) | 0) * PAS],
    mi = (ta + tb) / 2; // from ta to tb by growing angles is one side, the rest is the other
  const cotes = [0, 1].map((s) => {
    const t0 = mi + s * Math.PI,
      autre = t0 + Math.PI,
      barre = new Uint8Array(n * n);
    for (let r = 0; r < DEMI * 1.5; r += PAS / 2) {
      const e = Math.round((r * Math.cos(autre) + DEMI) / PAS),
        j = Math.round((r * Math.sin(autre) + DEMI) / PAS);
      for (let q = 0; q < 2; q++) if (e + q >= 0 && e + q < n && j >= 0 && j < n) barre[j * n + e + q] = 1;
    }
    const essai = (max, A_ = A, B_ = B, dans_ = null) => {
      const de = new Int32Array(n * n).fill(-1),
        F = [A_];
      de[A_] = A_;
      for (let h = 0; h < F.length; h++) {
        const k = F[h];
        if (Math.hypot((k % n) - (B_ % n), ((k / n) | 0) - ((B_ / n) | 0)) < 3) {
          const L = [];
          let q = k;
          while (q !== A_) {
            L.push(q);
            q = de[q];
          }
          return L.reverse();
        }
        for (const d of [1, -1, n, -n]) {
          const q = k + d;
          if (
            q < 0 ||
            q >= n * n ||
            de[q] >= 0 ||
            Math.abs((q % n) - (k % n)) > 1 ||
            !dans[q] ||
            ferme[q] ||
            (!dans_ && barre[q]) ||
            (dans_ && Math.hypot((q % n) - (dans_ % n), ((q / n) | 0) - ((dans_ / n) | 0)) * PAS > 2.6) ||
            (raide[q] > max && Math.hypot((q % n) - (A_ % n), ((q / n) | 0) - ((A_ / n) | 0)) > 3)
          )
            continue;
          de[q] = k;
          F.push(q);
        }
      }
      return null;
    };
    let angle = null,
      L = null;
    for (let a = 6; a <= 88; a += 2)
      if ((L = essai(a))) {
        angle = a;
        break;
      }
    // the end of the wall on that side, and what it leans on
    const u = [Math.cos(t0), Math.sin(t0)];
    let bout = -1,
      loin = -1e9;
    for (let k = 0; k < n * n; k++)
      if (mur[k] - S[k] > 0.6) {
        const [x, z] = lieu(k),
          l = (x - v.x) * u[0] + (z - v.z) * u[1];
        if (l > loin) {
          loin = l;
          bout = k;
        }
      }
    let cime = -1e9,
      roc = -1e9;
    if (bout >= 0) {
      const [bx, bz] = lieu(bout);
      for (let k = 0; k < n * n; k++) {
        const [x, z] = lieu(k),
          l = (x - bx) * u[0] + (z - bz) * u[1],
          p = Math.abs((z - bz) * u[0] - (x - bx) * u[1]);
        if (p > 0.8 || !dans[k]) continue;
        if (l > -0.8 && l <= 0.1 && bati[k]) cime = Math.max(cime, mur[k]);
        if (l > 0 && l < 1) roc = Math.max(roc, S[k]);
      }
    }
    // round the very end of the wall, from its face to its back, without going further than 2.6 units : what the eye tries first
    let coin = null;
    if (bout >= 0) {
      const [bx, bz] = lieu(bout),
        pose = (g) => {
          let m = -1,
            d0 = 1.2;
          for (let k = 0; k < n * n; k++) {
            if (ferme[k] || !dans[k]) continue;
            const [x, z] = lieu(k),
              d = Math.hypot(x - bx - g * 1.2 * u[1], z - bz + g * 1.2 * u[0]);
            if (d < d0) {
              d0 = d;
              m = k;
            }
          }
          return m;
        },
        p = pose(1),
        q = pose(-1);
      if (p >= 0 && q >= 0)
        for (let a = 6; a <= 88; a += 2)
          if (essai(a, p, q, bout)) {
            coin = a;
            break;
          }
    }
    const dit = (a) => (a == null || a > PENTES.closed ? "closed" : a > PENTES.open ? "doubtful" : "open"),
      pire = L && L.reduce((m, k) => (raide[k] > raide[m] ? k : m), L[(L.length / 2) | 0]),
      pres =
        L &&
        L.reduce((m, k) => {
          const d = (q) => Math.abs((q % n) - (bout % n)) + Math.abs(((q / n) | 0) - ((bout / n) | 0));
          return d(k) < d(m) ? k : m;
        }, L[0]);
    return {
      side: ["east", "north-east", "north", "north-west", "west", "south-west", "south", "south-east"][
        Math.round((((((t0 * 180) / Math.PI) % 360) + 360) % 360) / 45) % 8
      ],
      angle,
      seen: dit(angle),
      corner: coin,
      corner_seen: dit(coin),
      length: L && +(L.length * PAS * 0.8).toFixed(1),
      worst: L && lieu(pire),
      near: L && lieu(pres),
      way: L && L.filter((_, q) => q % 6 === 0).map(lieu),
      end: bout >= 0 ? lieu(bout) : null,
      wall: +cime.toFixed(2),
      rock: +roc.toFixed(2),
      short: +(cime - roc).toFixed(2),
    };
  });
  // the hexes : from one road to the other, the town itself left out
  const m = terrainDeMarche(c),
    vus = new Uint8Array(m.w * m.h),
    a = m.ou(v.x + ring * Math.cos(ta), v.z + ring * Math.sin(ta)),
    z = m.ou(v.x + ring * Math.cos(tb), v.z + ring * Math.sin(tb)),
    F = [a];
  vus[a] = 1;
  let passe = false;
  const de = new Map();
  for (let h = 0; h < F.length; h++) {
    const k = F[h];
    if (k === z) {
      passe = true;
      break;
    }
    for (const d of [1, -1, m.w, -m.w]) {
      const q = k + d;
      if (q < 0 || q >= m.w * m.h || vus[q] || Math.abs((q % m.w) - (k % m.w)) > 1 || m.cout[q] === Infinity) continue;
      const [x, y] = m.xz(q),
        r = Math.hypot(x - v.x, y - v.z);
      if (r > DEMI || r < HEX_U * 3.6 || (q !== z && r < ring - 0.4 && c.val("R", x, y))) continue;
      vus[q] = 1;
      de.set(q, k);
      F.push(q);
    }
  }
  const chemin = [];
  if (passe) for (let q = z; q !== a; q = de.get(q)) chemin.push(m.xz(q));
  return {
    town: v.en,
    roads: true,
    hexes: passe
      ? { round: true, hexes: Math.round((chemin.length * m.kx) / HEX_U), by: chemin[(chemin.length / 2) | 0] }
      : { round: false },
    sides: cotes,
  };
}
