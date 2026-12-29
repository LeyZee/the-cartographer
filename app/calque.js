// calque.js - the hand's own layer : gestures played again over each new terrain, and what to say when the land under them has changed.
// A gesture remembers its witness (`was`) : what stood under it before it was made. Nothing is ever dropped in silence.
import { borne } from "./noyau.js";
const N = 24,
  r3 = (v) => +v.toFixed(3);
/** the places a gesture works on, always the same ones for the same gesture */
function lieux(c, op) {
  if (op.op === "region") {
    const [a, b, w, h] = op.frame,
      o = [];
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 6; i++) o.push([(a + ((i + 0.5) * w) / 6) * c.UX, (c.H - b - ((j + 0.5) * h) / 4) * c.UZ]);
    return o;
  }
  if (op.points?.length) return op.points;
  if (op.x != null && op.z != null) return [[op.x, op.z]];
  const i = [op.target, ...(op.ids || [])]
    .map((q) => c.inst.get(q) || ((a) => a && { p: [a.x, 0, a.z] })(c.armees.find((a) => a.id === q)))
    .filter(Boolean);
  return i.map((q) => [q.p[0], q.p[2]]);
}
const dans = (c, [x, z]) => x >= 0 && z >= 0 && x <= c.LX && z <= c.LZ;
/** every cell of water under the gesture : a river slips between twenty-four points, never between all the cells */
function eaux(c, op, P) {
  const e = c.cl,
    W = [e.riviere, e.riviere_infranchissable, e.fleuve_navigable, e.lac, e.mer],
    T = c.C.T,
    r = op.op === "region" ? 0 : borne(op.radius || (op.width || 1) / 2, 0.5, 12),
    kx = T.w / c.LX,
    kz = T.h / c.LZ,
    s = new Set();
  if (!P.length) return 0;
  const a0 = Math.floor(P[0][0] * kx),
    b0 = Math.floor((c.LZ - P[0][1]) * kz);
  if (op.op === "region") {
    const [a, b, w, h] = op.frame;
    for (let j = b * 4; j < (b + h) * 4; j += 2)
      for (let i = a * 4; i < (a + w) * 4; i += 2) if (W.includes(T.a[j * T.w + i])) s.add(j * T.w + i);
  } else
    P.forEach(([x, z], n) => {
      const [X, Z] = P[Math.min(n + 1, P.length - 1)],
        m = Math.max(1, Math.ceil(Math.hypot(X - x, Z - z) / Math.max(r * 0.6, 0.3)));
      for (let q = 0; q < m; q++) {
        const u = x + ((X - x) * q) / m,
          v = z + ((Z - z) * q) / m;
        for (let j = Math.max(0, Math.floor((c.LZ - v - r) * kz)); j <= Math.min(T.h - 1, (c.LZ - v + r) * kz); j++)
          for (let i = Math.max(0, Math.floor((u - r) * kx)); i <= Math.min(T.w - 1, (u + r) * kx); i++)
            if (Math.hypot((i + 0.5) / kx - u, c.LZ - (j + 0.5) / kz - v) < r && W.includes(T.a[j * T.w + i]))
              s.add(j * T.w + i);
      }
    });
  let h = 0;
  for (const k of s) {
    let q = Math.imul((((k % T.w) - a0) * 73856093) ^ ((((k / T.w) | 0) - b0) * 19349663), 2654435761);
    h = (h + (q ^ (q >>> 15))) | 0;
  }
  return s.size ? `${s.size}:${(h >>> 0).toString(36)}` : 0;
}
/** what stands under a gesture now, before it is made */
export function temoin(c, op) {
  const P = lieux(c, op).filter((p) => dans(c, p)),
    pas = Math.max(1, P.length / N),
    Q = [];
  for (let i = 0; i < P.length && Q.length < N; i += pas) Q.push(P[i | 0]);
  const o = [op.target, ...(op.ids || [])]
    .map((q) => [q, c.inst.get(q)])
    .filter(([q, i]) => i && !q.includes("."))
    .map(([q, i]) => [q, i.m, r3(i.p[0]), r3(i.p[2])]);
  return {
    h: Q.map((p) => r3(c.haut(...p))),
    t: Q.map((p) => c.val("T", ...p)),
    w: eaux(c, op, P),
    ...(o.length ? { o } : {}),
  };
}
/** a new terrain numbers its objects anew : the same model, less than a hex away, is the same object ; and for a mountain any other peak standing there, since the round may have changed its shape. False when nothing is left to act on */
function retrouve(c, op) {
  const O = op.was?.o;
  if (!O) return true;
  const la = new Map();
  const pres = (x, z, dit) => {
    let d = c.UX,
      k = null;
    for (const i of c.inst.values()) {
      if (i.fixe || !dit(i)) continue;
      const q = Math.hypot(i.p[0] - x, i.p[2] - z);
      if (q < d) {
        d = q;
        k = i.id;
      }
    }
    return k;
  };
  for (const [id, m, x, z] of O)
    la.set(
      id,
      pres(x, z, (i) => i.m === m),
    );
  {
    const pris = new Set(la.values());
    for (const [id, m, x, z] of O)
      if (!la.get(id) && /\/mountains\//.test(m)) {
        const k = pres(x, z, (i) => i.s === "mont" && !pris.has(i.id));
        la.set(id, k);
        pris.add(k);
      }
  }
  if (op.target && la.has(op.target)) {
    if (!la.get(op.target)) return false;
    op.target = la.get(op.target);
  }
  if (op.ids) {
    op.ids = op.ids.map((i) => (la.has(i) ? la.get(i) : i)).filter(Boolean);
    if (!op.ids.length) return false;
  }
  for (const q of O) q[0] = la.get(q[0]) || q[0];
  return true;
}
const PAPIERS = new Set(["claim", "regions", "seas", "province", "holding", "light"]); // borders lie on the map, not in the ground
const NIVEAU = (op) =>
  op.op === "river" ||
  op.op === "bend" ||
  op.op === "town" ||
  op.op === "region" ||
  op.op === "water" ||
  (op.op === "sculpt" && op.mode === "level") ||
  (op.op === "shape" && op.target != null);
/** null when the land is the same, or { level : 1 look, 2 conflict ; why ; dh : how much the ground moved } */
export function ecartement(c, op, neuf) {
  if (PAPIERS.has(op.op)) return null;
  const a = op.was;
  if (!a) return { level: 1, why: "It was made before the terrain was watched: have a look", dh: 0 };
  const n = Math.min(a.h.length, neuf.h.length),
    dh = [];
  let bouge = 0,
    autre = 0;
  for (let i = 0; i < n; i++) {
    const d = neuf.h[i] - a.h[i];
    dh.push(d);
    if (Math.abs(d) > Math.max(0.3, 0.1 * Math.abs(a.h[i]))) bouge++;
    if (neuf.t[i] !== a.t[i]) autre++;
  }
  dh.sort((x, y) => x - y);
  const m = r3(n ? dh[n >> 1] : 0),
    dit = Math.abs(m) < 0.1 ? "" : `, ${Math.abs(m).toFixed(1)} ${m > 0 ? "higher" : "lower"}`;
  if (a.w !== neuf.w)
    return {
      level: 2,
      why: !a.w
        ? "There is water here now"
        : !neuf.w
          ? "The water that was here is gone"
          : "The water has moved under it",
      dh: m,
    };
  if (autre && autre >= n / 4) return { level: 2, why: "The land here is of another kind now" + dit, dh: m };
  if (bouge) return { level: NIVEAU(op) ? 2 : 1, why: "The ground changed under this" + dit, dh: m };
  return null;
}
/** can it be made again at the new height of the ground ? */
export const releve = (op) =>
  op.alert?.dh && (op.level != null || (op.op === "shape" && op.target != null))
    ? {
        ...op,
        ...(op.level != null
          ? { level: r3(borne(op.level + op.alert.dh, -1, 30)) }
          : { target: r3(borne(op.target + op.alert.dh, -1, 30)) }),
      }
    : null;
/** plays the layer over a terrain. neuf : the terrain is not the one the gestures were made on. Gives back what was set aside */
export function rejoue(c, liste, { neuf = false, adopte = [] } = {}) {
  const apart = [],
    pris = new Set(adopte);
  for (const o of liste) {
    const op = structuredClone(o);
    if (pris.has(op.id)) {
      apart.push({ op: o, why: "The terrain itself has it now", taken: 1 });
      continue;
    }
    if (neuf && !retrouve(c, op)) {
      apart.push({ op: o, why: "What it changed is no longer there" });
      continue;
    }
    const w = temoin(c, op);
    if (neuf) {
      const a = ecartement(c, op, w);
      if (a) op.alert = { ...a, now: w };
      else {
        delete op.alert;
        op.was = w;
      }
    } else op.was ??= w;
    try {
      c.applique(op);
    } catch (e) {
      apart.push({ op: o, why: e.message });
    }
  }
  return apart;
}
