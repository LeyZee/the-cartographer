// climats.js - the climates of the game: what a land is taken for, what lies under the boots there, and what a hex of it costs. One table, read by the window and by the scripts of the game.
/** hexes : climate of the ground ; town : climate of the settlement, the one a people likes or hates ; ground : what plain ground, or a wood, becomes in the game under this climate */
export const CLIMATS = {
  plains: { name: "Temperate plains", hexes: "brt_moorlands", town: "climate_temperate", ground: {} },
  empire: { name: "Lowlands of the Empire", hexes: "emp_lowlands", town: "climate_temperate", ground: {} },
  island: { name: "Temperate island", hexes: "emp_lowlands", town: "climate_island", ground: {} },
  mountain: { name: "Mountains", hexes: "mtn_pass", town: "climate_mountain", ground: {} },
  forest: { name: "Enchanted forest", hexes: "wef", town: "climate_magicforest", ground: {} },
  marsh: { name: "Marshes", hexes: "vmp_marshlands", town: "climate_temperate", ground: {} },
  snow: {
    name: "Frozen land",
    hexes: "mtn_pass_snow",
    town: "climate_frozen",
    ground: { plains: "tundra", grassland: "tundra" },
  },
  savannah: { name: "Savannah", hexes: "emp_lowlands", town: "climate_savannah", ground: { grassland: "plains" } },
  desert: {
    name: "Desert",
    hexes: "emp_lowlands",
    town: "climate_desert",
    ground: { plains: "desert", grassland: "desert" },
  },
  jungle: {
    name: "Jungle",
    hexes: "emp_lowlands",
    town: "climate_jungle",
    ground: { light_forest: "jungle", dense_forest: "jungle", hilly_light_forest: "jungle" },
  },
  wasteland: {
    name: "Wasteland",
    hexes: "emp_lowlands",
    town: "climate_wasteland",
    ground: { plains: "wasteland", grassland: "wasteland" },
  },
  chaos: {
    name: "Chaos Wastes",
    hexes: "emp_lowlands",
    town: "climate_chaotic",
    ground: { plains: "chaotic_wasteland", grassland: "chaotic_wasteland" },
  },
  vampiric: { name: "Blighted land of the vampires", hexes: "emp_lowlands", town: "climate_vampiric", ground: {} },
};
/** what a hex of each ground costs an army, as the game counts it (campaign_ground_types) */
export const PRIX = {
  plains: 80,
  grassland: 80,
  chaotic_wasteland: 96,
  light_forest: 110,
  wasteland: 110,
  desert: 112,
  tundra: 112,
  hills: 144,
  jungle: 150,
  marsh: 150,
  hilly_light_forest: 175,
  dense_forest: 210,
  mountain: 240,
};
/** the ground of the game under each kind of land of the map, as the exporter writes it */
export const TERRE = {
  plaine: "plains",
  prairie: "grassland",
  collines: "hills",
  bois: "light_forest",
  foret_dense: "dense_forest",
  collines_boisees: "hilly_light_forest",
  vallee_ou_passe: "hills",
  marais: "marsh",
};
/** what the painted ground says when most of a region wears it */
const PEINT = [
  [/^sand/, "desert"],
  [/^snow/, "snow"],
  [/^wasteland_chaos/, "chaos"],
  [/^wasteland/, "wasteland"],
];
/** the climate each region shows by itself : Map of the region's number to a climate. Its painted ground, half of it at least, and rock never counts ; or the climate painted there by hand (Land rules), which speaks louder */
export function climatsPeints(c) {
  const N = c.sc.noms_sols || {},
    S = c.C.S,
    T = c.C.T,
    a = c.C.P?.a,
    o = new Map();
  if (!S || !a || !c.regions?.length) return o;
  const quoi = new Uint8Array(65536),
    mers = new Set(c.regions.filter((r) => r.sea).map((r) => r.id));
  for (const [n, v] of Object.entries(N)) {
    const i = PEINT.findIndex(([r]) => r.test(n));
    if (i >= 0 && v != null) quoi[v] = i + 1;
  }
  const roc = new Set(["montagne", "infranchissable"].map((n) => c.cl[n]).filter((v) => v != null)),
    pas = c.sc.royaume ? 3 : 1,
    C = new Map(),
    ms = S.w / c.W,
    mt = T.w / c.W;
  for (let l = 0; l < c.H; l += pas)
    for (let q = 0; q < c.W; q += pas) {
      const id = a[l * c.W + q];
      if (!id) continue;
      let n = C.get(id);
      if (!n) C.set(id, (n = [0, 0, 0, 0, 0, 0]));
      const y = l + (c.sc.royaume ? 0.5 : q & 1 ? 0 : 0.5);
      n[5]++;
      if (roc.has(T.a[Math.min(T.h - 1, Math.round(y * mt)) * T.w + q * mt + (mt >> 1)])) continue;
      n[quoi[S.a[Math.min(S.h - 1, Math.round(y * ms)) * S.w + q * ms + (ms >> 1)]]]++;
    }
  for (const [id, n] of C)
    if (!mers.has(id)) for (let i = 1; i < 5; i++) if (n[i] > n[5] / 2) o.set(id, PEINT[i - 1][1]);
  const D = c.C.D?.a;
  if (D) {
    const K = Object.keys(CLIMATS),
      F = new Map();
    for (let i = 0; i < D.length; i++) {
      const id = a[i];
      if (!id || mers.has(id)) continue;
      let f = F.get(id);
      if (!f) F.set(id, (f = [0]));
      f[0]++;
      if (D[i]) f[D[i]] = (f[D[i]] || 0) + 1;
    }
    for (const [id, f] of F) for (let i = 1; i < f.length; i++) if (f[i] > f[0] / 2) o.set(id, K[i - 1]);
  }
  return o;
}
/** the climate of every region that has one, chosen by hand or shown by its ground */
export const climatsDe = (c) => {
  const o = climatsPeints(c);
  for (const r of c.regions || []) if (CLIMATS[r.climate]) o.set(r.id, r.climate);
  return o;
};
