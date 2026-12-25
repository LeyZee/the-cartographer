// raccords.js - where the road of the land meets the town made by hand : its bridge, its gate. Such a town says where its own ways end ("joints") ; the road must come to that very point, at that height, from that side.
import { HEX_U } from "./noyau.js";
import { surSentier } from "./sentiers.js";
const LIMITES = { gap: 0.15, step: 0.05, angle: 15 },
  tour = (a) => (((a % 360) + 540) % 360) - 180;
/** the joints of a town, on the map : { town, name, x, y, z, heading, width, dir } */
export function joints(c, v) {
  const i = [...c.inst.values()].find((i) => i.ville === v.nom),
    L = i && c.sc.modeles[i.m]?.own?.joints;
  if (!L) return [];
  const M = c.mDe ? c.mDe(i) : i.M,
    y0 = c.yDe(i);
  return L.map((q) => {
    const [a, b, d] = q.position,
      h = (q.heading * Math.PI) / 180,
      s = Math.sin(h),
      k = Math.cos(h),
      x = i.p[0] + a * M[0] + d * M[6],
      z = i.p[2] + a * M[2] + d * M[8];
    let u = s * M[0] + k * M[6],
      w = s * M[2] + k * M[8];
    const l = Math.hypot(u, w) || 1;
    u /= l;
    w /= l;
    return {
      town: v.nom,
      name: q.name,
      x,
      y: y0 + b * M[4],
      z,
      dir: [u, w],
      heading: (Math.atan2(u, w) * 180) / Math.PI,
      width: q.width,
      optional: !!q.optional,
    };
  });
}
/** the middle of the road across a line : place on the line and width, or null */
function coupe(c, x, z, n, r) {
  let a = null,
    m = null;
  const pas = 0.03;
  for (let t = -r; t <= r + pas; t += pas) {
    const on = t <= r && (c.val("R", x + n[0] * t, z + n[1] * t) > 0 || surSentier(c, x + n[0] * t, z + n[1] * t));
    if (on && a == null) a = t;
    if (!on && a != null) {
      const k = (a + t - pas) / 2;
      if (!m || Math.abs(k) < Math.abs(m[0])) m = [k, t - a];
      a = null;
    }
  }
  return m;
}
/** how well the road meets each joint : { gap, step, angle, width, road, ok } in units of the game and degrees ; gap null when no road comes */
export function mesureRaccords(c) {
  return c.villes
    .flatMap((v) => joints(c, v))
    .map((j) => {
      const [u, w] = j.dir,
        n = [w, -u],
        en = (t) => [j.x + u * t, j.z + w * t],
        p = [0.2, 0.5, 0.8, 1.1].map((t) => [t, coupe(c, ...en(t), n, HEX_U)]).filter((q) => q[1]);
      if (p.length < 2) return { ...j, gap: null, ok: false };
      const [t0, a] = p[0],
        [t1, b] = p.at(-1),
        g = (b[0] - a[0]) / (t1 - t0),
        gap = Math.abs(a[0] - g * t0),
        step = c.haut(...en(0.12)) - j.y,
        angle = (Math.atan(g) * 180) / Math.PI;
      return {
        ...j,
        gap,
        step,
        angle: tour(angle),
        road: a[1],
        ok: gap <= LIMITES.gap && Math.abs(step) <= LIMITES.step && Math.abs(angle) <= LIMITES.angle,
      };
    });
}
/** the towns no road and no footpath leads to : a castle nobody seems to enter. A town made by hand is judged at its gate, above */
export function sansChemin(c) {
  const r = 2.2,
    pas = Math.max(0.12, c.LX / c.C.R.w);
  return c.villes.filter((v) => {
    if (joints(c, v).length || v.sans) return false;
    for (let a = -r; a <= r; a += pas)
      for (let b = -r; b <= r; b += pas) if (a * a + b * b < r * r && c.val("R", v.x + a, v.z + b)) return false;
    return !surSentier(c, v.x, v.z, r);
  });
}
/** the same, in words, for the list of warnings */
export function alertesRaccords(c, dit) {
  for (const v of sansChemin(c))
    dit("unlinked", 1, v.x, v.z, `No way leads to ${v.en || v.nom}: draw a road, or a footpath from the nearest one`);
  for (const q of mesureRaccords(c)) {
    if (q.ok || (q.gap == null && q.optional)) continue;
    if (q.gap == null) {
      dit("joint", 2, q.x, q.z, `No road comes to the ${q.name} of ${q.town}: draw one to that point, or a footpath`);
      continue;
    }
    const m = [];
    if (q.gap > LIMITES.gap) m.push(`passes ${q.gap.toFixed(2)} beside it`);
    if (Math.abs(q.step) > LIMITES.step)
      m.push(`lies ${Math.abs(q.step).toFixed(2)} ${q.step > 0 ? "above" : "below"} its paving`);
    if (Math.abs(q.angle) > LIMITES.angle) m.push(`comes ${Math.round(Math.abs(q.angle))} degrees askew`);
    dit("joint", 2, q.x, q.z, `The road ${m.join(" and ")}, at the ${q.name} of ${q.town}`);
  }
}
