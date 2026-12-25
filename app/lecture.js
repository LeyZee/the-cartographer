// lecture.js - the map as numbers and letters, for whoever works on it without seeing it : a frame hex by hex, a line hex by hex, the places where a town would fit.
import { HEX_U, atteint, borne, centreDe, degres, hexDe, place, terrainDeMarche } from "./noyau.js";
import { regionEn } from "./regions.js";
/** one letter for each kind of land. A town, a road and a road over a river (B) are written over it */
export const SIGNES = {
  plaine: ".",
  prairie: ",",
  collines: "n",
  bois: "t",
  foret_dense: "T",
  marais: "m",
  montagne: "^",
  infranchissable: "#",
  vallee_ou_passe: "v",
  riviere: "~",
  riviere_infranchissable: "=",
  fleuve_navigable: "S",
  lac: "L",
  mer: "w",
  foret_infranchissable: "X",
  bois_infranchissable: "x",
  collines_boisees: "h",
};
const TRENTE = [
    [0, 0],
    [0.25, 0.25],
    [-0.25, 0.25],
    [0.25, -0.25],
    [-0.25, -0.25],
  ],
  PLEIN = 4800;
const route = (c, x, z) =>
  TRENTE.some(([a, b]) => c.val("R", borne(x + a * c.UX, 0.01, c.LX - 0.01), borne(z + b * c.UZ, 0.01, c.LZ - 0.01)));
/** a frame given in hexes, cut to the map */
const cadre = (c, [q, l, w, h]) => {
  const a = borne(Math.round(q), 0, c.W - 1),
    b = borne(Math.round(l), 0, c.H - 1);
  return [a, b, borne(Math.round(w), 1, c.W - a), borne(Math.round(h), 1, c.H - b)];
};
const ville = (c, x, z) => c.villes.find((v) => Math.hypot(v.x - x, v.z - z) < 2.3 * HEX_U);

/** layer : terrain, height, slope, region. every : one hex out of n, each way. Terrain comes as letters, one string a row ; the others as numbers */
export function cases(c, F, layer = "terrain", every = 1) {
  const [q0, l0, w, h] = cadre(c, F),
    n = Math.max(1, Math.round(every)),
    W = Math.ceil(w / n),
    H = Math.ceil(h / n);
  if (W * H > PLEIN)
    throw Error(
      `${W} x ${H} values are too many for one answer, ${PLEIN} at most: take a smaller frame, or every = ${Math.ceil(n * Math.sqrt((W * H) / PLEIN))}`,
    );
  const rows = [],
    noms = new Map(),
    towns = new Map();
  for (let j = 0; j < H; j++) {
    const r = [];
    for (let i = 0; i < W; i++) {
      const [x, z] = centreDe(c, q0 + i * n, l0 + j * n),
        v = ville(c, x, z);
      if (v) towns.set(v.en || v.nom, hexDe(c, v.x, v.z));
      if (layer === "height") r.push(+c.haut(x, z).toFixed(1));
      else if (layer === "slope") r.push(Math.round(degres(c, x, z)));
      else if (layer === "region") {
        const g = regionEn(c, x, z);
        if (g) noms.set(g.id, g.name);
        r.push(g ? g.id : 0);
      } else
        r.push(
          v ? "O" : route(c, x, z) ? (/^riviere/.test(c.classe(x, z)) ? "B" : "+") : SIGNES[c.classe(x, z)] || "?",
        );
    }
    rows.push(layer === "terrain" ? r.join("") : r);
  }
  return {
    frame: [q0, l0, w, h],
    every: n,
    layer,
    rows,
    towns: [...towns].map(([name, hex]) => ({ name, hex })),
    ...(layer === "region" ? { regions: Object.fromEntries(noms) } : {}),
  };
}

/** every hex a line crosses, in order : [{hex, height, slope, terrain, road, town, region, armies}] */
export function ligne(c, P) {
  const m = terrainDeMarche(c),
    o = [],
    met = (x, z) => {
      if (x <= 0 || z <= 0 || x >= c.LX || z >= c.LZ) return;
      const [q, l] = hexDe(c, x, z),
        d = o.at(-1);
      if (l < 0 || l >= c.H || (d && d.hex[0] === q && d.hex[1] === l)) return;
      const [X, Z] = centreDe(c, q, l),
        v = ville(c, X, Z),
        g = regionEn(c, X, Z),
        k = m.ou(X, Z);
      o.push({
        hex: [q, l],
        height: +c.haut(X, Z).toFixed(2),
        slope: Math.round(degres(c, X, Z)),
        terrain: c.classe(X, Z),
        ...(route(c, X, Z) ? { road: true } : {}),
        ...(v ? { town: v.en || v.nom } : {}),
        ...(g ? { region: g.name } : {}),
        armies: m.cout[k] === Infinity ? "closed" : m.gue[k] ? "wade" : "pass",
      });
    };
  P.forEach(([x, z], i) => {
    const [a, b] = P[i + 1] || [x, z],
      n = Math.max(1, Math.ceil((Math.hypot(a - x, b - z) / HEX_U) * 4));
    for (let s = 0; s < n; s++) met(x + ((a - x) * s) / n, z + ((b - z) * s) / n);
  });
  met(...P.at(-1));
  if (o.length > 400) throw Error(`This line crosses ${o.length} hexes, 400 at most in one answer: cut it`);
  return o;
}

/** where a town would fit in a frame, the best first : its 19 hexes dry, open and nearly level, no river bed within 4 hexes, armies able to come */
export function places(c, F, { apart = 12, limit = 8 } = {}) {
  const [q0, l0, w, h] = cadre(c, F);
  if (w * h > 90000) throw Error("This frame is too large to search: 90,000 hexes at most, such as 300 x 300");
  const e = c.cl,
    eau = new Set([e.riviere, e.riviere_infranchissable, e.lac, e.mer, e.fleuve_navigable].filter((v) => v != null)),
    m = terrainDeMarche(c),
    A = c.villes.length ? atteint(c, m) : null,
    o = [];
  const autour = (x, z, r, f) => {
    for (let k = 0; k < 16; k++)
      if (
        f(
          borne(x + r * Math.cos(k * 0.3927), 0.01, c.LX - 0.01),
          borne(z + r * Math.sin(k * 0.3927), 0.01, c.LZ - 0.01),
        )
      )
        return true;
    return false;
  };
  for (let l = l0; l < l0 + h; l++)
    for (let q = q0; q < q0 + w; q++) {
      const [x, z] = centreDe(c, q, l),
        k = m.ou(x, z);
      if (m.cout[k] === Infinity || (A && !A[k]) || place(c, x, z, true).ok !== 1) continue;
      if ([2.6, 3.3, 4].some((r) => autour(x, z, r * HEX_U, (a, b) => eau.has(c.val("T", a, b))))) continue;
      let lo = c.haut(x, z),
        hi = lo,
        ouvert = 0;
      for (const r of [1.2, 2.4])
        autour(x, z, r * HEX_U, (a, b) => {
          const y = c.haut(a, b);
          lo = Math.min(lo, y);
          hi = Math.max(hi, y);
        });
      autour(x, z, 5 * HEX_U, (a, b) => {
        if (m.cout[m.ou(a, b)] !== Infinity) ouvert++;
      });
      if (hi - lo > 1.6 || ouvert < 6) continue;
      let pres = null;
      for (const v of c.villes) {
        const d = Math.hypot(v.x - x, v.z - z) / HEX_U;
        if (!pres || d < pres.d) pres = { d, v };
      }
      if (pres && pres.d < apart) continue;
      let rt = null;
      for (let r = 0; r <= 12 && rt == null; r++)
        if (r ? autour(x, z, r * HEX_U, (a, b) => c.val("R", a, b)) : c.val("R", x, z)) rt = r;
      o.push({
        x,
        z,
        hex: [q, l],
        height: +c.haut(x, z).toFixed(2),
        uneven: +(hi - lo).toFixed(2),
        open_sides: +(ouvert / 16).toFixed(2),
        road_hexes: rt,
        ...(pres ? { nearest_town: pres.v.en || pres.v.nom, town_hexes: Math.round(pres.d) } : {}),
        note: hi - lo + (1 - ouvert / 16) + (rt == null ? 1.2 : rt * 0.08),
      });
    }
  o.sort((a, b) => a.note - b.note);
  const g = [];
  for (const p of o) {
    if (g.length >= limit) break;
    if (g.every((q) => Math.hypot(q.x - p.x, q.z - p.z) >= apart * HEX_U)) g.push(p);
  }
  return g.map(({ x, z, note, ...p }) => p);
}
