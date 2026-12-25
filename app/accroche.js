// accroche.js - a piece that finds its place against another one : the end of a wall on the end of a wall, a wall on its tower. The real shape of the two pieces is read, triangle by triangle, so that no light passes between them.
import { borne, tenueDe } from "./noyau.js";
import { fiche } from "./objets.js";
export const COTES = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const N = 24,
  net = (v) => +v.toFixed(4),
  moyen = (L) => L.reduce((a, b) => a + b, 0) / L.length,
  memo = new WeakMap();
/** the four sides of a model at its own size : how far it reaches outwards over each cell of a grid, side by side and from foot to top. Kept, for a model never changes */
export function cotes(b, m) {
  if (memo.has(m)) return memo.get(m);
  const F = new Float32Array(b.sommets.buffer, b.sommets.byteOffset, b.sommets.byteLength >> 2),
    I = b.indices,
    lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (let k = m.d; k < m.d + m.n; k++) {
    const o = I[k] * 5;
    for (let j = 0; j < 3; j++) {
      const v = F[o + j];
      if (v < lo[j]) lo[j] = v;
      if (v > hi[j]) hi[j] = v;
    }
  }
  const r = {
    lo,
    hi,
    S: COTES.map(([ax, az]) => {
      const u0 = ax ? lo[2] : lo[0],
        u1 = ax ? hi[2] : hi[0],
        du = (u1 - u0) / N || 1e-6,
        dy = (hi[1] - lo[1]) / N || 1e-6,
        a = new Float32Array(N * N).fill(-1e9),
        P = [
          [0, 0, 0],
          [0, 0, 0],
          [0, 0, 0],
        ];
      for (let k = m.d; k < m.d + m.n; k += 3) {
        for (let q = 0; q < 3; q++) {
          const o = I[k + q] * 5;
          P[q][0] = ((ax ? F[o + 2] : F[o]) - u0) / du - 0.5;
          P[q][1] = (F[o + 1] - lo[1]) / dy - 0.5;
          P[q][2] = F[o] * ax + F[o + 2] * az;
        }
        const [A, B, C] = P,
          D = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]),
          i0 = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]) - 0.5)),
          i1 = Math.min(N - 1, Math.floor(Math.max(A[0], B[0], C[0]) + 0.5)),
          j0 = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]) - 0.5)),
          j1 = Math.min(N - 1, Math.floor(Math.max(A[1], B[1], C[1]) + 0.5));
        if (Math.abs(D) > 1e-9)
          for (let j = j0; j <= j1; j++)
            for (let i = i0; i <= i1; i++) {
              const u = ((B[1] - C[1]) * (i - C[0]) + (C[0] - B[0]) * (j - C[1])) / D,
                v = ((C[1] - A[1]) * (i - C[0]) + (A[0] - C[0]) * (j - C[1])) / D;
              if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) {
                const w = u * A[2] + v * B[2] + (1 - u - v) * C[2];
                if (w > a[j * N + i]) a[j * N + i] = w;
              }
            }
        for (const p of P) {
          const i = Math.min(N - 1, Math.max(0, Math.round(p[0]))),
            j = Math.min(N - 1, Math.max(0, Math.round(p[1])));
          if (p[2] > a[j * N + i]) a[j * N + i] = p[2];
        }
      }
      return { u0, u1, a, bout: ax ? (ax > 0 ? hi[0] : -lo[0]) : az > 0 ? hi[2] : -lo[2] };
    }),
  };
  memo.set(m, r);
  return r;
}
/** one side at a size : the reach where a point of it stands, u along the side and y from the foot, or null where there is nothing */
const reach = (C, s, t) => {
  const S = C.S[s],
    [ax] = COTES[s],
    ku = ax ? t[2] : t[0],
    kd = ax ? t[0] : t[2],
    ky = t[1],
    u0 = S.u0 * ku,
    lu = (S.u1 - S.u0) * ku,
    y0 = C.lo[1] * ky,
    ly = (C.hi[1] - C.lo[1]) * ky;
  return {
    u0,
    u1: u0 + lu,
    y0,
    y1: y0 + ly,
    bout: S.bout * kd,
    lit: (u, y) => {
      const i = (((u - u0) / lu) * N) | 0,
        j = (((y - y0) / ly) * N) | 0;
      if (u < u0 || y < y0 || i >= N || j >= N) return null;
      const v = S.a[j * N + i];
      return v < -1e8 ? null : v * kd;
    },
  };
};
/** how far apart the two middles stand when one side touches the other without a gap. dy : how much higher the second one stands. trou : the widest gap left where both have stone ; plein : the share of the smaller face that meets the other */
export function touche(A, sa, ta, B, sb, tb, dy = 0, glisse = 0) {
  const a = reach(A, sa, ta),
    b = reach(B, sb, tb),
    ma = (a.u0 + a.u1) / 2,
    mb = (b.u0 + b.u1) / 2,
    L = Math.min(a.u1 - a.u0, b.u1 - b.u0),
    y0 = Math.max(a.y0, b.y0 + dy),
    y1 = Math.min(a.y1, b.y1 + dy),
    E = [],
    pa = Math.max(a.bout - 0.22 * (A.hi[sa % 2 ? 2 : 0] - A.lo[sa % 2 ? 2 : 0]) * (sa % 2 ? ta[2] : ta[0]), -1e8),
    pb = b.bout - 0.22 * (B.hi[sb % 2 ? 2 : 0] - B.lo[sb % 2 ? 2 : 0]) * (sb % 2 ? tb[2] : tb[0]);
  if (y1 <= y0) return null;
  let vus = 0;
  const rangs = Array(N).fill(-1e9);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const w = ((i + 0.5) / N - 0.5) * L,
        y = y0 + ((j + 0.5) / N) * (y1 - y0),
        sens = COTES[sa][0] + COTES[sa][1] * -1,
        p = a.lit(ma + w * sens, y),
        q = b.lit(mb + glisse - w * (COTES[sb][0] - COTES[sb][1]), y - dy);
      if (p != null || q != null) vus++;
      if (p != null && q != null && p > pa && q > pb) {
        E.push(p + q);
        if (p + q > rangs[j]) rangs[j] = p + q;
      }
    }
  if (E.length < 6) return null;
  /* light passes through a row when nothing in its thickness meets : the body of the wall decides, not its battlements ; what is left open by a hair is closed too */ const G =
      rangs.filter((v) => v > -1e8).sort((p, q) => p - q),
    corps = G[(G.length * 0.35) | 0],
    d = G.find((v) => v > corps - 0.04 * (a.bout + b.bout));
  return { d: d - 0.003, trou: Math.max(0, d - 0.003 - G[0]), plein: E.length / Math.max(1, vus) };
}
export const long = (C, t) => {
    const x = (C.hi[0] - C.lo[0]) * t[0],
      z = (C.hi[2] - C.lo[2]) * t[2];
    return x > 1.3 * z ? 0 : z > 1.3 * x ? 1 : -1;
  },
  bouts = (C, t) => {
    const l = long(C, t);
    return l < 0 ? [0, 1, 2, 3] : [l, l + 2];
  };
const droit = (t) => Math.abs(t.rot[0]) < 0.01 && Math.abs(t.rot[2]) < 0.01 && !t.lean;
export const monde = (v, a) => {
  const C = Math.cos(a),
    S = Math.sin(a);
  return [v[0] * C + v[1] * S, -v[0] * S + v[1] * C];
};
/** a wall, a tower, a fence, a bridge : what is made to be joined. A house or a rock keeps the hand free */
export const joint = (m) =>
  (fiche(m).k === "wall" && !/chimney|door|_top\b/.test(m)) || (/bridge/.test(m) && !m.startsWith("life:"));
const libre = (c, m) => {
    const q = c.sc.modeles[m];
    return q?.n && q.sorte !== "mont" && q.sorte !== "ville" ? q : null;
  },
  degre = (v) => net((((((v * 180) / Math.PI + 180) % 360) + 360) % 360) - 180);
/** the height a wall takes : level with its neighbour, but never in the air, and never sunk by more than a third. So on a slope it goes down in steps */
export function assise(c, C, t, yaw, x, z, y) {
  let bas = 1e9;
  for (const u of [-1, -0.5, 0, 0.5, 1])
    for (const v of [-1, 0, 1]) {
      const mx = (C.lo[0] + C.hi[0]) / 2 + (u * (C.hi[0] - C.lo[0])) / 2,
        mz = (C.lo[2] + C.hi[2]) / 2 + (v * (C.hi[2] - C.lo[2])) / 2,
        [a, b] = monde([mx * t[0], mz * t[2]], yaw);
      bas = Math.min(bas, c.haut(borne(x + a, 0, c.LX), borne(z + b, 0, c.LZ)));
    }
  const h = (C.hi[1] - C.lo[1]) * t[1];
  return Math.min(bas, Math.max(y, bas - h / 3));
}
/** the place a piece would take against what stands near : null when nothing calls it. g : { m the model, x, z where the hand is, yaw, size [x, y, z] } ; o : { portee how far it is called from, sauf ids left aside, vise true when x, z is where the middle is wanted, not the foot of a piece that stands there, coin false to go straight on only } */
export function accroche(c, b, g, { portee = 0.5, sauf = null, coin = true, vise = false } = {}) {
  const mA = libre(c, g.m);
  if (!mA || !joint(g.m) || !(Math.min(...g.size) > 0)) return null;
  const A = cotes(b, mA),
    lA = long(A, g.size) >= 0,
    ra = Math.max((A.hi[0] - A.lo[0]) * g.size[0], (A.hi[2] - A.lo[2]) * g.size[2]) / 2,
    pres = [],
    mil = [((A.lo[0] + A.hi[0]) / 2) * g.size[0], ((A.lo[2] + A.hi[2]) / 2) * g.size[2]],
    [ox, oz] = vise ? [0, 0] : monde(mil, (g.yaw * Math.PI) / 180),
    gx = g.x + ox,
    gz = g.z + oz;
  let mieux = null; // many pieces of the game have their foot at one end : it is the middle that the hand leads
  for (const i of c.inst.values()) {
    if (i.fixe || i.ville || i.s === "mont" || i.s === "ville" || sauf?.has(i.id)) continue;
    const dx = Math.abs(i.p[0] - gx),
      dz = Math.abs(i.p[2] - gz);
    if (dx > 24 || dz > 24 || !joint(i.m) || !libre(c, i.m) || Math.hypot(dx, dz) > ra * 2 + c.rayon(i) * 1.5 + portee)
      continue;
    pres.push(i);
  }
  for (const i of pres) {
    const t = tenueDe(c, i);
    if (!droit(t) || Math.min(...t.size) <= 0) continue;
    const B = cotes(b, c.sc.modeles[i.m]),
      lB = long(B, t.size) >= 0,
      y = c.yDe(i),
      aB = (t.rot[1] * Math.PI) / 180;
    for (const sb of bouts(B, t.size)) {
      const vB = monde(COTES[sb], aB),
        rb = reach(B, sb, t.size),
        lat = monde(COTES[sb][0] ? [0, 1] : [1, 0], aB),
        mb = (rb.u0 + rb.u1) / 2,
        bx = i.p[0] + vB[0] * rb.bout + lat[0] * mb,
        bz = i.p[2] + vB[1] * rb.bout + lat[1] * mb,
        hx = gx - bx,
        hz = gz - bz;
      // the hand leads : past the end and to one side, the next piece turns the corner, 15 degrees at a time
      let w = 0;
      if (coin && lA && Math.hypot(hx, hz) > ra * 0.35) {
        const e = (Math.atan2(vB[0] * hz - vB[1] * hx, vB[0] * hx + vB[1] * hz) * 180) / Math.PI,
          m = lB ? 90 : 45;
        if (Math.abs(e) > m + 20) continue;
        w =
          Math.abs(e) < 20 || Math.abs(vB[0] * hz - vB[1] * hx) < ra * 0.33 ? 0 : borne(Math.round(e / 15) * 15, -m, m);
      }
      w *= Math.PI / 180;
      const vu = [vB[0] * Math.cos(w) - vB[1] * Math.sin(w), vB[0] * Math.sin(w) + vB[1] * Math.cos(w)];
      for (const sa of bouts(A, g.size)) {
        const T = touche(A, sa, g.size, B, sb, t.size);
        if (!T || T.plein < 0.12) continue;
        const yaw = Math.atan2(COTES[sa][1], COTES[sa][0]) - Math.atan2(-vu[1], -vu[0]),
          q = reach(A, sa, g.size),
          ma = (q.u0 + q.u1) / 2,
          latA = monde(COTES[sa][0] ? [0, 1] : [1, 0], yaw);
        // round a corner the thickness would leave a wedge open on the outside : both go in by what closes it
        const serre = (Math.min(q.u1 - q.u0, rb.u1 - rb.u0) / 2) * Math.tan(Math.abs(w) / 2),
          k = T.d - q.bout - serre,
          l = q.bout - serre,
          jx = i.p[0] + vB[0] * k + lat[0] * mb,
          jz = i.p[2] + vB[1] * k + lat[1] * mb,
          x = jx + vu[0] * l - latA[0] * ma,
          z = jz + vu[1] * l - latA[1] * ma,
          [mx, mz] = monde(mil, yaw),
          d = Math.hypot(x + mx - gx, z + mz - gz);
        if (d > portee + ra * 0.7) continue;
        if (
          x < 0 ||
          z < 0 ||
          x > c.LX ||
          z > c.LZ ||
          pres.some((j) => j !== i && j.m === g.m && Math.hypot(j.p[0] - x, j.p[2] - z) < ra * 1.2) ||
          (i.m === g.m && Math.hypot(i.p[0] - x, i.p[2] - z) < ra * 0.3)
        )
          continue;
        const vire = Math.abs(
            (((((yaw * 180) / Math.PI - (i.m === g.m ? t.rot[1] - (w * 180) / Math.PI : g.yaw)) % 360) + 540) % 360) -
              180,
          ),
          prix = d + (vire / 180) * ra * 0.6 + (1 - T.plein) * ra * 0.1 + T.trou;
        if (!mieux || prix < mieux.prix)
          mieux = {
            prix,
            x: net(x),
            z: net(z),
            yaw: degre(yaw),
            id: i.id,
            sa,
            sb,
            y: assise(c, A, g.size, yaw, x, z, y),
            trou: T.trou,
            plein: T.plein,
            joint: [jx, jz],
            coin: Math.round((w * 180) / Math.PI),
          };
      }
    }
  }
  if (mieux) mieux.lift = net(mieux.y - c.haut(mieux.x, mieux.z));
  return mieux;
}
