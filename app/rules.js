// rules.js - what the land does to those who live and march on it, painted by hand over what the land says by itself : snow, corruption, climate, losses, battlefields.
// Five more layers, made the first time they are needed : a map nobody painted carries nothing, and keeps following its relief, its woods and its towns.
// Measured on the game's own great map on 28.12.2026 (Immortal Empires, Assembly Kit) : its snow picture melts along the roads and around the towns ; its corruption picture is brightest on each town (187, 112 at six hexes, 73 at
// twelve), 20 to 25 at sea, 30 to 60 on land, and 0 in a few places only, Athel Loren first. Seen in the game on 29 December, three provinces wholly corrupted : it shows where this picture is bright, painted or not, and never where it is 0.
import { borne, bruit, lisse } from "./noyau.js";
import { caseP, classeP, lieuP } from "./regions.js";
import { climatsDe, CLIMATS } from "./climats.js";
import { peupleDuModele } from "./peuples.js";
/** the losses of the ground the game knows (campaign_map_attritions, types terrain_land and terrain_sea). Their order is that of the numbers kept in the maps : add at the end only */
export const LOSSES = {
  swamp: { name: "Swamp", rgb: [92, 104, 40] },
  mountain: { name: "Mountain passes", rgb: [120, 104, 96] },
  snow: { name: "Snow", rgb: [186, 214, 236] },
  desert: { name: "Desert", rgb: [226, 176, 78] },
  wasteland: { name: "Barren wasteland", rgb: [168, 92, 52] },
  chaos_wastes: { name: "Chaos Wastes", rgb: [150, 34, 60] },
  athel_loren: { name: "Forest of Athel Loren", rgb: [34, 128, 72] },
  nurgle_realm: { name: "Land of the Plaguelord", rgb: [132, 150, 30] },
  garden_of_nurgle: { name: "Garden of Corruption", rgb: [98, 140, 60] },
  reef: { name: "Reefs", rgb: [40, 170, 170], sea: 1 },
  deep_sea: { name: "Deep sea", rgb: [30, 60, 140], sea: 1 },
};
const CK = Object.keys(CLIMATS),
  TEINTE = {
    plains: [128, 170, 74],
    empire: [96, 142, 70],
    island: [70, 170, 140],
    mountain: [130, 126, 124],
    forest: [30, 110, 66],
    marsh: [94, 100, 44],
    snow: [196, 220, 238],
    savannah: [206, 186, 92],
    desert: [230, 188, 96],
    jungle: [20, 140, 50],
    wasteland: [170, 100, 58],
    chaos: [160, 30, 50],
    vampiric: [104, 70, 120],
  };
/** where a battle in the open is fought : the zones of the game that have maps of their own on the Immortal Empires, and their colour on its picture (battle_catchment_override_areas). open, wood, rock and pass : the family each land falls into by itself. The order is that of the numbers kept in the maps : add at the end only */
const Z = (name, zone, r, g, b, plus) => ({ name, zone, rgb: [r, g, b], ...plus });
export const FIELDS = {
  brt_open: Z("Bretonnian hills", "wh3_main_macro_brt_grasslands", 100, 71, 254),
  brt_wood: Z("Bretonnian forest", "wh3_main_macro_brt_forest", 100, 142, 254),
  brt_coast: Z("Bretonnian coast", "wh3_main_macro_brt_coast", 150, 142, 254),
  brt_pass: Z("Defile in the Bretonnian hills", "wh3_dlc20_macro_brt_hills_chokepoint", 50, 71, 254, { pass: 1 }),
  brt_wood_pass: Z("Defile in a Bretonnian forest", "wh3_main_macro_brt_forest_chokepoint", 50, 142, 254, { pass: 1 }),
  emp_open: Z("Fields of the Empire", "wh3_main_macro_emp_grasslands", 120, 180, 50),
  emp_wood: Z("Forest of the Empire", "wh3_main_macro_emp_forest", 120, 210, 50),
  emp_pass: Z("Defile in the Empire", "wh3_main_macro_emp_grasslands_chokepoint", 120, 180, 125, { pass: 1 }),
  mountain: Z("Mountains of the Old World", "wh3_main_macro_old_world_mountains", 120, 120, 120),
  mountain_pass: Z("Mountain pass", "wh3_main_macro_old_world_mountains_dwf_chokepoint", 160, 160, 160, { pass: 1 }),
  mountain_emp_pass: Z(
    "Mountain pass of the Empire",
    "wh3_main_macro_old_world_mountain_emp_chokepoint",
    137,
    240,
    149,
    { pass: 1 },
  ),
  elf: Z("Forest of the Wood Elves", "wh3_main_macro_wef_forest", 10, 255, 10),
  elf_pass: Z("Defile in the forest of the Wood Elves", "wh3_main_macro_wef_forest_chokepoint", 10, 100, 127, {
    pass: 1,
  }),
  vmp_open: Z("Sylvanian fields", "wh3_main_macro_vmp_grasslands", 100, 0, 150),
  vmp_wood: Z("Sylvanian forest", "wh3_main_macro_vmp_forest", 100, 0, 100),
  vmp_pass: Z("Defile in Sylvania", "wh3_main_macro_vmp_grasslands_chokepoint", 100, 75, 150, { pass: 1 }),
  nor_open: Z("Tundra of Norsca", "wh3_main_macro_nor_tundra", 0, 80, 120),
  nor_wood: Z("Forest of Norsca", "wh3_main_macro_nor_forests", 0, 40, 120),
  nor_rock: Z("Mountains of Norsca", "wh3_main_macro_nor_mountains", 0, 0, 120),
  nor_pass: Z("River crossing in Norsca", "wh3_main_macro_nor_river_chokepoint", 60, 120, 240, { pass: 1 }),
  ksl_open: Z("Plains of Kislev", "wh3_main_macro_ksl_macro_plains", 40, 80, 130),
  ksl_rock: Z("Mountains of Kislev", "wh3_main_macro_ksl_macro_mountains", 60, 90, 230),
  ksl_troll: Z("Troll Country", "wh3_main_macro_ksl_macro_troll_country", 30, 50, 70),
  ksl_pass: Z("Defile in Kislev", "wh3_main_macro_ksl_plains_chokepoint", 40, 110, 130, { pass: 1 }),
  bad_open: Z("Badlands", "wh3_main_macro_badlands_wastelands", 245, 120, 120),
  bad_marsh: Z("Marsh of the Badlands", "wh3_main_macro_badlands_marsh", 245, 180, 120),
  bad_pass: Z("Defile in the Badlands", "wh3_main_macro_badlands_wastelands_chokepoint", 245, 120, 180, { pass: 1 }),
  south_open: Z("Savannah of the Southlands", "wh2_macro_southlands_grassland", 73, 79, 0),
  desert: Z("Desert of the Southlands", "wh2_macro_southlands_desert", 228, 161, 127),
  south_pass: Z("Mountain pass of the Southlands", "wh2_main_southland_mountain_pass_chokepoint", 227, 27, 222, {
    pass: 1,
  }),
  jungle: Z("Jungle of Lustria", "wh2_macro_lustria_and_southlands_jungle", 73, 155, 0),
  jungle_open: Z("Plains of Lustria", "wh2_macro_lustria_and_southlands_plains", 200, 190, 100),
  jungle_rock: Z("Mountains of Lustria", "wh2_macro_lustria_and_southlands_mountains", 150, 131, 100),
  jungle_swamp: Z("Swamps of Lustria", "wh2_macro_lustria_and_southlands_swamps", 39, 94, 100),
  chaos: Z("Chaos Wastes", "wh3_main_macro_chs_wastes", 255, 20, 20),
  chaos_rock: Z("Mountains of the Chaos Wastes", "wh3_main_macro_chs_wastes_mountains", 255, 100, 100),
  chaos_pass: Z("Defile in the Chaos Wastes", "wh3_main_macro_chs_wastes_chokepoint", 255, 60, 60, { pass: 1 }),
  dark_open: Z("Dark Lands", "wh3_main_macro_dar_plains", 50, 100, 50),
  dark_rock: Z("Mountains of the Dark Lands", "wh3_main_macro_dar_mountains", 60, 120, 65),
  ogre_open: Z("Valley of the Ogres", "wh3_main_macro_ogr_valley", 200, 200, 130),
  ogre_rock: Z("Mountains of the Ogres", "wh3_main_macro_ogr_mountains", 255, 255, 120),
  haunted: Z("Haunted Forest", "wh3_main_macro_ogr_haunted_forest", 255, 200, 50),
  cth_open: Z("Farms of Cathay", "wh3_main_macro_cth_farms", 105, 0, 115),
  cth_rock: Z("Mountains of Cathay", "wh3_main_macro_cth_mountains", 200, 65, 190),
  cth_desert: Z("Desert of Cathay", "wh3_main_macro_cth_desert", 165, 50, 10),
  hef_open: Z("Meadows of Ulthuan", "wh2_macro_ulthuan_grassland", 165, 212, 240),
  hef_wood: Z("Forest of Ulthuan", "wh2_macro_ulthuan_forest", 75, 150, 105),
  hef_rock: Z("Mountains of Ulthuan", "wh2_macro_ulthuan_mountains", 90, 90, 220),
  def_open: Z("Plains of Naggaroth", "wh2_macro_naggarond_plains", 150, 200, 25),
  def_wood: Z("Forest of Naggaroth", "wh2_macro_naggarond_forest", 67, 76, 70),
  def_rock: Z("Mountains of Naggaroth", "wh2_macro_naggarond_mountains", 20, 20, 20),
};
const FK = Object.keys(FIELDS),
  LK = Object.keys(LOSSES),
  PAR = {
    plains: ["brt_open", "brt_wood"],
    empire: ["emp_open", "emp_wood"],
    island: ["brt_open", "brt_wood"],
    mountain: ["mountain", "mountain"],
    forest: ["elf", "elf", "elf"],
    marsh: ["vmp_open", "vmp_wood"],
    snow: ["nor_open", "nor_wood", "nor_rock"],
    savannah: ["south_open", "south_open"],
    desert: ["desert", "desert"],
    jungle: ["jungle_open", "jungle", "jungle_rock"],
    wasteland: ["bad_open", "bad_open"],
    chaos: ["chaos", "chaos", "chaos_rock"],
    vampiric: ["vmp_open", "vmp_wood"],
  };
/** the map a town is besieged on : zones of the game again, each with a walled and an open town of its people */
export const SIEGES = {
  brt: Z("Bretonnian town", "wh3_main_brt_settlement_2", 123, 50, 150),
  emp: Z("Town of the Empire", "wh3_main_emp_settlement_2", 132, 100, 219),
  emp_fort: Z("Fort in a pass", "wh3_main_emp_settlement_forts", 132, 200, 219),
  dwf: Z("Dwarf hold, first", "wh3_main_dwf_settlement_1", 110, 255, 60),
  dwf_2: Z("Dwarf hold, second", "wh3_main_dwf_settlement_2", 110, 255, 10),
  grn: Z("Greenskin fortress, first", "wh3_main_grn_settlement_2", 228, 0, 1),
  grn_2: Z("Greenskin fortress, second", "wh3_main_grn_settlement_1", 228, 0, 255),
  vmp: Z("Town of the vampires", "wh3_main_vmp_settlement_1", 179, 169, 87),
  wef: Z("Glade of the Wood Elves", "wh3_main_wef_settlement", 23, 161, 129),
  hef: Z("City of the High Elves", "wh3_main_hef_settlement_1", 255, 50, 255),
  hef_gate: Z("Gate of the High Elves", "wh3_main_hef_settlement_gates", 255, 150, 255),
  def: Z("City of the Dark Elves", "wh3_main_def_settlement_1", 176, 136, 206),
  nor: Z("Norscan village", "wh3_main_nor_settlement_1", 65, 30, 20),
  ksl: Z("Kislevite town", "wh3_main_ksl_settlement_1", 183, 65, 65),
  cth: Z("Town of Cathay", "wh3_main_cth_settlement_1", 49, 209, 132),
  lzd: Z("Temple city", "wh3_main_lzd_settlement_1", 0, 150, 255),
  tmb: Z("Nehekharan city", "wh3_main_tmb_settlement_1", 240, 230, 100),
  skv: Z("Skaven under-city", "wh3_main_skv_settlement_1", 255, 126, 0),
  ogr: Z("Ogre camp", "wh3_main_ogr_settlement_1", 23, 111, 98),
  chd: Z("Chaos Dwarf fortress", "wh3_dlc23_chd_settlement_1", 250, 140, 15),
  chs: Z("Fortress of Chaos", "wh3_main_chs_settlement_1", 234, 255, 0),
  cst: Z("Pirate harbour", "wh3_main_cst_settlement_1", 175, 150, 25),
};
const PEUPLE = { teb: "emp", dae: "chs", kho: "chs", nur: "chs", sla: "chs", tze: "chs", bst: "chs" };
/** the siege map of a town : the one chosen by hand, else that of its people */
export const siegeDe = (c, v) => {
  if (SIEGES[v.siege]) return v.siege;
  const r = c.regions.find((r) => r.town === v.nom || r.town === v.en),
    p =
      peupleDuModele(v.prefab) ||
      { GREENSKINS: "grn", DWARFS: "dwf", WOODELVES: "wef", HIGH_ELVES: "hef", EMPIRE: "emp" }[v.arbres] ||
      (r?.climate === "forest" ? "wef" : "brt"),
    k = PEUPLE[p] || p;
  return SIEGES[k] ? k : "brt";
};
// ---- the layers. Snow and corruption : 128 is "as the land says", more or less of it on each side. The other three : a number per hex, 0 is "as the land says"
export const COUCHES = {
    snow: { k: "N" },
    corruption: { k: "V" },
    climate: { k: "D", L: CLIMATS },
    losses: { k: "U", L: LOSSES },
    battles: { k: "G", L: FIELDS },
  },
  SOIT = 128;
export function couche(c, what) {
  const { k, L } = COUCHES[what];
  if (!c.C[k]) {
    const f = L ? 1 : what === "snow" && c.W * c.H <= 4e5 ? 4 : 2,
      w = c.W * f,
      h = c.H * f;
    c.C[k] = { a: new Uint8Array(w * h).fill(L ? 0 : SOIT), w, h, ...(L ? { hex: 1 } : {}) };
    c.sale[k] = [0, 0, w, h];
  }
  return c.C[k];
}
/** has a hand painted it ? */
export const peinte = (c, what) => {
  const { k, L } = COUCHES[what],
    q = c.C[k];
  return !!q && q.a.some((v) => v !== (L ? 0 : SOIT));
};
/** the snow line of the ground : the maps keep that of the mountains, and the trial in the game has always laid the ground's own a little lower */
export const ligneDeNeige = (c) => (c.sc.neige != null && c.sc.neige < 90 && !c.sc.royaume ? c.sc.neige - 2.3 : 99);
const PEUT = (c) => ligneDeNeige(c) < 90;
/** the snow that lies by itself, 0 to 1 : above the snow line of the map, over a little more than two units */
export const neigeSeule = (c, h) => (PEUT(c) ? borne((h - ligneDeNeige(c) + 0.8) / 2.2, 0, 1) : 0);
export const melee = (seule, v) => borne(seule + (v - SOIT) / 127, 0, 1);
const PROFIL = [187, 181, 169, 156, 143, 128, 112, 98, 89, 83, 78, 75, 73, 70, 68, 65]; // one number per hex away from a town
/** what the land itself says of corruption, two points a hex : the recipe read on the game's own picture. Kept until the map changes */
const SEULES = new WeakMap();
export function corruptionSeule(c) {
  const cle = c.passe.length + ":" + (c.passe.at(-1)?.op.id || ""),
    q = SEULES.get(c);
  if (q?.cle === cle) return q.a;
  const W = c.W * 2,
    H = c.H * 2,
    a = new Uint8Array(W * H),
    T = c.C.T,
    R = c.C.R,
    ft = T.w / W,
    e = c.cl,
    eaux = new Set([e.mer, e.lac]),
    bois = new Set([e.bois, e.foret_dense, e.foret_infranchissable, e.bois_infranchissable, e.collines_boisees]),
    roc = new Set([e.montagne, e.infranchissable]),
    sauf = new Set([...climatsDe(c)].filter(([, k]) => k === "forest").map(([id]) => id));
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const t = T.a[(((j + 0.5) * ft) | 0) * T.w + (((i + 0.5) * ft) | 0)],
        g = bruit(i / 7, j / 7, 81);
      a[j * W + i] = eaux.has(t) ? 22 + g * 2 : bois.has(t) ? 48 + g * 12 : roc.has(t) ? 26 + g * 6 : 36 + g * 8;
    }
  const fr = R.w / W;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      let r = 0;
      for (let v = 0; v < fr && !r; v++)
        for (let u = 0; u < fr; u++)
          if (R.a[(j * fr + v) * R.w + i * fr + u]) {
            r = 1;
            break;
          }
      if (r)
        for (let v = -1; v <= 1; v++)
          for (let u = -1; u <= 1; u++) {
            const x = i + u,
              y = j + v;
            if (x >= 0 && y >= 0 && x < W && y < H) a[y * W + x] = Math.max(a[y * W + x], u || v ? 54 : 62);
          }
    }
  for (const v of c.villes) {
    const x = (v.x / c.LX) * W,
      y = ((c.LZ - v.z) / c.LZ) * H;
    for (let j = Math.max(0, Math.floor(y - 30)); j < Math.min(H, y + 31); j++)
      for (let i = Math.max(0, Math.floor(x - 30)); i < Math.min(W, x + 31); i++) {
        const d = Math.hypot(i + 0.5 - x, j + 0.5 - y) / 2;
        if (d >= 15) continue;
        const n = d | 0,
          p = PROFIL[n] + (PROFIL[n + 1 > 15 ? 15 : n + 1] - PROFIL[n]) * (d - n),
          t = T.a[(((j + 0.5) * ft) | 0) * T.w + (((i + 0.5) * ft) | 0)];
        a[j * W + i] = Math.max(a[j * W + i], eaux.has(t) ? p * 0.8 : p);
      }
  }
  if (sauf.size)
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++)
        if (sauf.has(c.C.P.a[caseDe(c, ((i + 0.5) / W) * c.LX, c.LZ - ((j + 0.5) / H) * c.LZ)])) a[j * W + i] = 0;
  SEULES.set(c, { cle, a });
  return a;
}
export const corrompt = (seule, v) =>
  v <= SOIT ? (seule * v) / SOIT : seule + ((187 - Math.min(seule, 187)) * (v - SOIT)) / 127;
/** the hex under a place, as a number */
export const caseDe = (c, x, z) => {
  const k = caseP(c, x, z);
  if (k >= 0) return k;
  const l = Math.floor(c.H - z / c.UZ),
    q = borne(Math.floor(x / c.UX), 0, c.W - 1);
  return borne(l, 0, c.H - 1) * c.W + q;
};
/** what a hex is by itself : its climate, its battlefield. Losses : none, until somebody asks for them */
export function parHex(c, what) {
  const e = c.cl,
    n = c.W * c.H,
    o = new Uint8Array(n);
  if (what === "losses") return o;
  const P = c.C.P.a,
    cl = climatsDe(c),
    D = c.C.D?.a,
    bois = new Set([e.bois, e.foret_dense, e.collines_boisees, e.foret_infranchissable, e.bois_infranchissable]),
    roc = new Set([e.montagne, e.infranchissable, e.vallee_ou_passe]);
  for (let k = 0; k < n; k++) {
    const g = D?.[k] ? CK[D[k] - 1] : cl.get(P[k]) || "plains";
    if (what === "climate") {
      o[k] = CK.indexOf(g) + 1;
      continue;
    }
    const t = classeP(c, k),
      f = PAR[g];
    o[k] =
      FK.indexOf(
        roc.has(t)
          ? f[2] || "mountain"
          : bois.has(t)
            ? f[1]
            : t === e.marais && f[0] === "brt_open"
              ? "vmp_open"
              : f[0],
      ) + 1;
  }
  return o;
}
/** what goes to the game : by hand where a hand passed, by itself elsewhere */
export const finale = (c, what) => {
  const o = parHex(c, what),
    a = c.C[COUCHES[what].k]?.a;
  if (a) for (let k = 0; k < o.length; k++) if (a[k]) o[k] = a[k];
  return o;
};
/** the two pictures of the game, two points a hex, the first row at the north */
export function images(c) {
  const W = c.W * 2,
    H = c.H * 2,
    snow = new Uint8Array(W * H),
    corruption = new Uint8Array(W * H),
    seule = corruptionSeule(c),
    N = c.C.N,
    V = c.C.V,
    h = c.C.H,
    fn = N ? N.w / W : 0,
    lu = (x, z) => c.lire(h.a, x, z);
  for (let j = 0; j < H; j++) {
    const z = c.LZ - ((j + 0.5) / H) * c.LZ;
    for (let i = 0; i < W; i++) {
      const k = j * W + i,
        x = ((i + 0.5) / W) * c.LX;
      let v = SOIT;
      if (N) {
        v = 0;
        for (let b = 0; b < fn; b++) for (let a = 0; a < fn; a++) v += N.a[(j * fn + b) * N.w + i * fn + a];
        v /= fn * fn;
      }
      const s = v === SOIT && !PEUT(c) ? 0 : melee(neigeSeule(c, lu(x, z)), v);
      snow[k] = Math.round(s * 255);
      corruption[k] = Math.round(V ? corrompt(seule[k], V.a[k]) : seule[k]);
    }
  }
  return { snow, corruption, w: W, h: H };
}
// ---- the brush
/** one dab. { what, mode, value, radius, strength, whole } : whole fills the region under the hand. What the sea loses is not what the land loses : each keeps to its own */
export function marqueSol(c, op, x, z) {
  const { k, L } = COUCHES[op.what],
    q = couche(c, op.what),
    a = q.a,
    r = op.radius || 2;
  if (op.whole && !c.regions.length) throw Error("This map has no region yet: choose Borders, then Share the land");
  if (op.whole) {
    const id = c.C.P.a[caseDe(c, x, z)],
      g = (op.g ??= new Set());
    if (!id || g.has(id)) return;
    g.add(id);
  }
  const id = op.whole ? c.C.P.a[caseDe(c, x, z)] : 0;
  if (L) {
    const v = op.value ? Object.keys(L).indexOf(op.value) + 1 : 0,
      mer = L[op.value]?.sea,
      eaux = new Set([c.cl.mer, c.cl.lac]),
      va = (i) => {
        if (v && op.what === "losses" && eaux.has(classeP(c, i)) !== !!mer) return;
        if (a[i] !== v) a[i] = v;
        op.m = 1;
      };
    if (op.whole) {
      c.touche(k, 0, 0, c.W, c.H);
      for (let i = 0; i < a.length; i++) if (c.C.P.a[i] === id) va(i);
      return;
    }
    const q0 = Math.floor(x / c.UX),
      l0 = Math.floor(c.H - z / c.UZ),
      nx = Math.ceil(r / c.UX) + 1,
      nz = Math.ceil(r / c.UZ) + 1,
      b = c.touche(k, q0 - nx, l0 - nz, q0 + nx + 1, l0 + nz + 2);
    if (!b) return;
    for (let j = b[1]; j < b[3]; j++)
      for (let i = b[0]; i < b[2]; i++) {
        const n = j * c.W + i,
          [X, Z] = lieuP(c, n);
        if (Math.hypot(X - x, Z - z) <= Math.max(r, c.UZ * 0.5)) va(n);
      }
    return;
  }
  const but = op.mode === "clear" ? SOIT : ["melt", "guard"].includes(op.mode) ? 0 : 255,
    f = op.strength ?? 1,
    m = (op.v ??= new Map()),
    neige = op.what === "snow",
    pose = (i, w) => {
      if (w <= 0.004) return;
      const o = m.get(i);
      if (o && o[1] >= w) return;
      const v = o ? o[0] : a[i];
      m.set(i, [v, w]);
      a[i] = Math.round(v + (but - v) * w);
    };
  if (op.whole) {
    c.touche(k, 0, 0, q.w, q.h);
    for (let j = 0; j < q.h; j++)
      for (let i = 0; i < q.w; i++)
        if (c.C.P.a[caseDe(c, ((i + 0.5) / q.w) * c.LX, c.LZ - ((j + 0.5) / q.h) * c.LZ)] === id) pose(j * q.w + i, f);
    return;
  }
  const pres = neige && but === 255 ? c.villes.filter((v) => Math.hypot(v.x - x, v.z - z) < r + 3) : [],
    bord = borne(op.edge ?? 0.5, 0.1, 1);
  c.disque(k, x, z, r * 1.12, (i, d, X, Z) => {
    const D = d / r + (neige ? 0.12 : 0.05) * bruit(X / 1.3, Z / 1.3, 83) * Math.min(1, (d / r) * 2);
    let w = f * lisse((1 - D) / bord) * (op.part ? op.part(X, Z) : 1);
    if (w > 0 && neige && but === 255) {
      let n = 0;
      for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (c.val("R", X + a * 0.2, Z + b * 0.2)) n++;
      w *= 1 - 0.6 * lisse(n / 9);
      for (const v of pres) w *= 0.3 + 0.7 * lisse((Math.hypot(v.x - X, v.z - Z) - 0.9) / 1.4);
      if (
        [c.cl.mer, c.cl.lac, c.cl.riviere, c.cl.riviere_infranchissable, c.cl.fleuve_navigable].includes(
          c.val("T", X, Z),
        )
      )
        w *= 0.15;
    }
    pose(i, w);
  });
}
/** gives a town the map it is besieged on ; empty : that of its people */
export function choisitSiege(c, op) {
  const v = c.villes.find((v) => v.nom === op.town || v.en === op.town);
  if (!v) throw Error(`There is no town called "${op.town}" on this map`);
  if (op.map && !SIEGES[op.map]) throw Error("Unknown siege map. There are: " + Object.keys(SIEGES).join(", "));
  c.villes = c.villes.map((q) => {
    if (q !== v) return q;
    const { siege, ...r } = q;
    return op.map ? { ...r, siege: op.map } : r;
  });
}
// ---- what the window shows over the ground while one of them is in hand : { a : red, green, blue, strength ; w, h ; hex }
export function voile(c, what) {
  if (what === "corruption") {
    const s = corruptionSeule(c),
      V = c.C.V?.a,
      a = new Uint8Array(s.length * 4);
    for (let k = 0; k < s.length; k++) {
      const v = V ? corrompt(s[k], V[k]) : s[k],
        t = borne(v / 187, 0, 1),
        jamais = v < 6;
      a[k * 4] = jamais ? 70 : 70 + 120 * t;
      a[k * 4 + 1] = jamais ? 200 : 30 + 20 * t;
      a[k * 4 + 2] = jamais ? 140 : 90 + 90 * t;
      a[k * 4 + 3] = jamais ? 120 : 40 + 190 * t;
    }
    return { a, w: c.W * 2, h: c.H * 2, hex: 0 };
  }
  const { k, L } = COUCHES[what],
    M = c.C[k]?.a,
    f = finale(c, what),
    C = Object.entries(L).map(([n, q]) => q.rgb || TEINTE[n]),
    a = new Uint8Array(f.length * 4);
  for (let i = 0; i < f.length; i++)
    if (f[i]) {
      a.set(C[f[i] - 1], i * 4);
      a[i * 4 + 3] = M?.[i] ? 215 : 110;
    }
  return { a, w: c.W, h: c.H, hex: 1 };
}
export const couleurDe = (what, k) => COUCHES[what].L[k].rgb || TEINTE[k];
/** how many hexes wear each value, by hand or not */
export function compte(c, what) {
  const n = new Map(),
    K = Object.keys(COUCHES[what].L);
  for (const v of finale(c, what)) if (v) n.set(K[v - 1], (n.get(K[v - 1]) || 0) + 1);
  return n;
}
/** the three pictures the game chooses its battle maps by, as it reads them : two points a hex and one row more, north at the top, in the colours of its own zones. No hex is left black */
export function terrainsDeBataille(c) {
  const W = c.W * 2,
    H = c.H * 2 + 1,
    f = finale(c, "battles"),
    C = Object.values(FIELDS).map((q) => q.rgb),
    champ = new Uint8Array(W * H * 3),
    siege = new Uint8Array(W * H * 3),
    R = new Map(c.regions.map((r) => [r.id, c.villes.find((v) => v.nom === r.town || v.en === r.town)])),
    SK = new Map();
  for (const [id, v] of R) if (v) SK.set(id, SIEGES[siegeDe(c, v)].rgb);
  const loin = new Map(),
    vers = (x, z) => {
      let m = 1e9,
        o = null;
      for (const v of c.villes) {
        const d = (v.x - x) ** 2 + (v.z - z) ** 2;
        if (d < m) {
          m = d;
          o = v;
        }
      }
      return o ? SIEGES[siegeDe(c, o)].rgb : SIEGES.brt.rgb;
    },
    col = (k, x, z) => {
      const id = c.C.P.a[k],
        q = SK.get(id);
      if (q) return q;
      if (!loin.has(k)) loin.set(k, vers(x, z));
      return loin.get(k);
    };
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const l = Math.min(j, H - 2),
        x = ((i + 0.5) / W) * c.LX,
        z = c.LZ - ((l + 0.5) / (H - 1)) * c.LZ,
        k = caseDe(c, x, z),
        o = (j * W + i) * 3;
      champ.set(C[f[k] - 1], o);
      siege.set(col(k, x, z), o);
    }
  return { w: W, h: H, champ, siege };
}
/** the names that go with the numbers, for whoever reads the export */
export const legendes = (c) => ({
  climates: Object.fromEntries(
    CK.map((k, i) => [i + 1, { key: k, hexes: CLIMATS[k].hexes, town: CLIMATS[k].town, ground: CLIMATS[k].ground }]),
  ),
  losses: Object.fromEntries(LK.map((k, i) => [i + 1, k])),
  battles: Object.fromEntries(FK.map((k, i) => [i + 1, { key: k, zone: FIELDS[k].zone, rgb: FIELDS[k].rgb }])),
  sieges: c.villes.map((v) => {
    const k = siegeDe(c, v);
    return { town: v.nom, key: k, zone: SIEGES[k].zone, rgb: SIEGES[k].rgb, chosen: !!v.siege };
  }),
  painted: Object.fromEntries(Object.keys(COUCHES).map((k) => [k, peinte(c, k)])),
});
