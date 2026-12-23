// zones.js - the ground a gesture must not spoil : harbours, gates of a pass, closed rock, towns and the hexes an army besieges them from.
// A zone is {hex: [column, row from the north], kind, name}. `refuse` : the gesture is turned down ; the others only say what was touched.
import { voisins } from "./fils.js";
const TUILE = 64;
export const GENRES = {
  gate: ["the gate", 1],
  lock: ["the closed rock", 1],
  harbour: ["the harbour", 1],
  beach: ["the beach"],
  town: ["the town"],
  siege: ["the siege ground"],
  hall: ["the dwarf road"],
  bridge: ["the bridge"],
  keep: ["the kept ground", 1],
  care: ["the ground to look after"],
  start: ["the first camp"],
};
const dit = (g, n) => GENRES[g][0] + (n ? " of " + n : "");
/** what a gesture just played (its record r) changed inside the zones -> { refuse: [words], warn: [words] }. A closed rock may be sculpted, not opened */
export function touchees(c, r, zones) {
  const o = { refuse: new Set(), warn: new Set() };
  if (!zones?.length || !r) return o;
  const clos = new Set(
    ["montagne", "infranchissable", "foret_infranchissable", "bois_infranchissable", "riviere_infranchissable"]
      .map((n) => c.cl[n])
      .filter((v) => v != null),
  );
  const avant = (k, i, j) => {
    const a = (i / TUILE) | 0,
      b = (j / TUILE) | 0,
      t = r.t.get(k + ":" + a + ":" + b);
    if (!t) return null;
    const q = c.C[k];
    return t[(j - b * TUILE) * Math.min(TUILE, q.w - a * TUILE) + i - a * TUILE];
  };
  const change = (k, i, j, f) => {
      const q = c.C[k];
      if (i < 0 || j < 0 || i >= q.w || j >= q.h) return false;
      const v = avant(k, i, j);
      return v != null && f(v, q.a[j * q.w + i]);
    },
    T = c.C.T,
    H = c.C.H,
    kt = T.w / c.W,
    kh = [H.w / c.W, H.h / c.H],
    autre = (a, b) => a !== b;
  for (const {
    hex: [q, l],
    kind,
    name,
  } of zones) {
    const d = q & 1 ? 0 : 0.5,
      y0 = Math.floor((l - 0.5 + d) * kt),
      x0 = q * kt;
    let vu = false; // row l is drawn half a hex lower in even columns
    if (kind === "lock") {
      const x = x0 + (kt >> 1),
        y = Math.min(T.h - 1, Math.round((l + d) * kt));
      vu = change("T", x, y, (a, b) => clos.has(a) && !clos.has(b)) || change("R", x, y, (a, b) => b && !a);
    } else {
      for (let j = 1; j < kt - 1 && !vu; j++)
        for (let i = 1; i < kt - 1 && !vu; i++)
          vu = change("T", x0 + i, y0 + j, autre) || change("R", x0 + i, y0 + j, autre);
      vu ||= change("H", Math.floor((q + 0.5) * kh[0]), Math.floor((l + d) * kh[1]), (a, b) => Math.abs(a - b) > 0.1);
    }
    if (vu) o[GENRES[kind][1] ? "refuse" : "warn"].add(dit(kind, name));
  }
  return o;
}
export const phrase = (s) => {
  const l = [...s];
  return l.length > 3
    ? l.slice(0, 3).join(", ") + ` and ${l.length - 3} more`
    : l.join(", ").replace(/, ([^,]*)$/, " and $1");
};
/** the outlines to draw, once and for all : [{P, refuse, kind, name, x, z, r}] */
export function contours(c, zones) {
  const G = new Map();
  for (const z of zones) {
    const k = z.kind + "|" + z.name;
    if (!G.has(k)) G.set(k, { ...z, S: new Set() });
    G.get(k).S.add(z.hex.join());
  }
  const o = [],
    rx = c.UX / 1.5,
    rz = c.UZ / 2;
  for (const g of G.values()) {
    const E = new Map(),
      clef = (p) => p[0].toFixed(2) + "," + p[1].toFixed(2);
    for (const s of g.S) {
      const [q, l] = s.split(",").map(Number),
        x = (q + 0.5) * c.UX,
        z = (c.H - l - (q & 1 ? 0 : 0.5)) * c.UZ,
        A = [
          [rx, 0],
          [rx / 2, rz],
          [-rx / 2, rz],
          [-rx, 0],
          [-rx / 2, -rz],
          [rx / 2, -rz],
        ].map(([a, b]) => [x + a, z + b]),
        V = voisins(q, l),
        au = [4, 0, 2, 3, 1, 5]; // the sides, turning from the north-east
      for (let i = 0; i < 6; i++) {
        if (g.S.has(V[au[i]].join())) continue;
        const a = clef(A[i]);
        if (!E.has(a)) E.set(a, []);
        E.get(a).push([A[i], A[(i + 1) % 6]]);
      }
    }
    while (E.size) {
      const [k0, l] = E.entries().next().value,
        P = [];
      let e = l.pop();
      if (!l.length) E.delete(k0);
      P.push(e[0], e[1]);
      for (;;) {
        const k = clef(e[1]),
          m = E.get(k);
        if (!m) break;
        e = m.pop();
        if (!m.length) E.delete(k);
        P.push(e[1]);
      }
      const X = P.map((p) => p[0]),
        Z = P.map((p) => p[1]),
        x = (Math.min(...X) + Math.max(...X)) / 2,
        z = (Math.min(...Z) + Math.max(...Z)) / 2;
      o.push({
        P,
        refuse: !!GENRES[g.kind][1],
        kind: g.kind,
        name: g.name,
        x,
        z,
        r: Math.max(...P.map((p) => Math.hypot(p[0] - x, p[1] - z))),
      });
    }
  }
  return o;
}
/** where the armies stand when the game begins : it follows the banners */
export const departs = (c) =>
  c.armees.map((a) => {
    const q = Math.floor(a.x / c.UX);
    return { hex: [q, Math.floor(c.H - a.z / c.UZ + (q & 1 ? 0.5 : 0))], kind: "start", name: a.nom };
  });
/** the zones under a place, in words */
export const zonesEn = (c, x, z, I) => {
  const q = Math.floor(x / c.UX),
    l = Math.floor(c.H - z / c.UZ + (q & 1 ? 0.5 : 0));
  return I.get(q + "," + l) || [];
};
export const index = (Z) => {
  const I = new Map();
  for (const z of Z) {
    const k = z.hex.join();
    I.has(k) ? I.get(k).push(z) : I.set(k, [z]);
  }
  return I;
};
export const enMots = (l) => phrase(new Set(l.map((z) => dit(z.kind, z.name))));
