// jouable.js - where a campaign is really played : the land an army can stand on, in a region whose town can be reached. The rest is scenery : on the minimap it stays bare parchment, with its coasts, woods and mountains.
// Worked out from the land itself. An author can say otherwise for a region : region.play is "yes" (always coloured), "no" (always scenery), or nothing (worked out).
import { autour, caseP } from "./regions.js";
/** how wide, in hexes, a closed ground between two open lands may be and keep the colour of its owner : a crest belongs to its province, an empty country does not */
export const POCHE = 12;
/** for each hex, 1 where a road runs : the one thing of the road layer that matters here, small enough to be sent to a worker. o, j0, j1 : only these rows of the layer, written into o, for whoever must not hold the hand (petite.js) */
export function routesHex(c, o = null, j0 = 0, j1 = 0) {
  if (c.routeHex && !o) return c.routeHex;
  const { a, w, h } = c.C.R;
  j1 ||= h;
  const m = w / c.W,
    dec = c.sc.royaume ? 0 : m >> 1;
  o ||= new Uint8Array(c.W * c.H);
  for (let j = j0, k = j0 * w; j < j1; j++)
    for (let i = 0; i < w; i++, k++)
      if (a[k]) {
        const q = (i / m) | 0,
          l = ((q & 1 ? j + dec : j) / m) | 0;
        if (l < c.H) o[l * c.W + q] = 1;
      }
  return o;
}
/** what each hex is : 0 closed, 1 open to an army, 2 water no army walks through. `clos`, from the files of the map, are the hexes a campaign shuts, whatever the ground looks like : when a map brings them, they are believed */
export function solDeMarche(c) {
  const { a, w, h } = c.C.T,
    m = w / c.W,
    e = c.cl,
    s = new Uint8Array(256),
    o = new Uint8Array(c.W * c.H),
    R = routesHex(c),
    dec = c.sc.royaume ? 0 : m >> 1,
    moitie = (m * m) / 2;
  for (const n of [
    "montagne",
    "infranchissable",
    "foret_infranchissable",
    "bois_infranchissable",
    "ether",
    "riviere_infranchissable",
  ])
    if (e[n] != null) s[e[n]] = 1;
  for (const n of ["mer", "lac", "fleuve_navigable"]) if (e[n] != null) s[e[n]] = 2;
  for (let l = 0, k = 0; l < c.H; l++)
    for (let q = 0; q < c.W; q++, k++) {
      let f = 0,
        u = 0;
      const j0 = l * m - (q & 1 ? dec : 0);
      for (let j = Math.max(0, j0); j < Math.min(h, j0 + m); j++)
        for (let i = q * m, p = j * w + i; i < q * m + m; i++, p++) {
          const v = s[a[p]];
          if (v === 1) f++;
          else if (v) u++;
        }
      o[k] = c.clos ? (u >= moitie ? 2 : c.clos[k] ? 0 : 1) : R[k] ? 1 : f + u >= moitie ? (u >= f ? 2 : 0) : 1;
    }
  return o;
}
const estMer = (c, k) => {
  const T = c.C.T,
    m = T.w / c.W;
  return T.a[Math.min(T.h - 1, ((k / c.W) | 0) * m + (m >> 1)) * T.w + (k % c.W) * m + (m >> 1)] === c.cl.mer;
};
/** what `de` holds and every hex at most r steps from it, over water and mountain alike */
function gonfle(c, de, r) {
  const o = de.slice(),
    v = [];
  let f = [];
  for (let k = 0; k < o.length; k++)
    if (o[k])
      for (const j of autour(c, k, v))
        if (!o[j]) {
          f.push(k);
          break;
        }
  for (let n = 0; n < r && f.length; n++) {
    const s = [];
    for (const k of f)
      for (const j of autour(c, k, v))
        if (!o[j]) {
          o[j] = 1;
          s.push(j);
        }
    f = s;
  }
  return o;
}
/** { a : for each hex, 1 where its region shows its colour ; cut : the regions with a town that no army can reach ; decor : the regions with no town on the map ; n : region -> [hexes that show, hexes of land] } */
export function jouable(c) {
  const N = c.W * c.H,
    P = c.C.P.a,
    S = solDeMarche(c),
    g = new Int32Array(N).fill(-1),
    L = [],
    v = [],
    mers = new Set(c.regions.filter((r) => r.sea).map((r) => r.id)),
    terre = c.regions.filter((r) => !r.sea && !r.void),
    dans = new Uint8Array(65536),
    graines = [],
    decor = [];
  for (const r of terre) {
    if (r.play !== "no") dans[r.id] = 1;
    const t = r.town && c.villes.find((v) => v.nom === r.town || v.en === r.town),
      k = t ? caseP(c, t.x, t.z) : -1;
    if (k >= 0) graines.push([r, [k, ...autour(c, k)]]);
    else if (!r.play) decor.push(r);
  }
  const inonde = (l) => {
    const n = L.length,
      q = { n: 0, r: new Set(), mer: false },
      o = [];
    for (const k of l)
      if (g[k] < 0 && S[k] !== 2) {
        g[k] = n;
        v.push(k);
      }
    while (v.length) {
      const k = v.pop();
      q.n++;
      for (const j of autour(c, k, o))
        if (S[j] === 2) {
          if (!q.mer && (mers.has(P[j]) || estMer(c, j))) q.mer = true;
        } else if (S[j] && g[j] < 0) {
          g[j] = n;
          v.push(j);
        }
    }
    L.push(q);
    return q;
  };
  for (const [r, l] of graines) {
    const k = l.find((k) => g[k] >= 0 && S[k] === 1) ?? l.find((k) => g[k] >= 0);
    (k == null ? inonde(l) : L[g[k]]).r.add(r);
  }
  // the main land, and every land an army can come to by sea
  const tete = L.reduce((a, b) => (!a || b.r.size > a.r.size || (b.r.size === a.r.size && b.n > a.n) ? b : a), null),
    cut = [];
  for (const q of L) {
    q.ok = q === tete || q.mer;
    if (!q.ok) for (const r of q.r) if (!r.play) cut.push(r);
  }
  const vu = new Uint8Array(N);
  for (let k = 0; k < N; k++) if (g[k] >= 0 && L[g[k]].ok && dans[P[k]]) vu[k] = 1;
  const creux = gonfle(c, vu, POCHE);
  for (let k = 0; k < N; k++) creux[k] ^= 1;
  const vide = gonfle(c, creux, POCHE); // grown, then shrunk by as much : the pockets are filled, the outline does not move
  for (const r of terre) if (r.play === "yes") dans[r.id] = 2;
  for (const r of [...decor, ...cut]) dans[r.id] = 0;
  const n = new Map(terre.map((r) => [r.id, [0, 0]])),
    a = new Uint8Array(N);
  for (let k = 0; k < N; k++) {
    const i = P[k],
      q = n.get(i);
    if (!q || S[k] === 2) continue;
    if (dans[i] === 2 || (dans[i] && (vu[k] || !vide[k]))) a[k] = 1;
    q[1]++;
    q[0] += a[k];
  }
  return { a, cut, decor, n };
}
