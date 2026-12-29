// objets.js - the library of campaign objects : a plain name, a kind, a people and the words one would look for, all read from the path the game gives them. Used by the window and by the AI.
// Nothing here is a file of the game : only the way its names are understood.
import { vie } from "./vie.js";
const PEUPLES = {
  brt: "Bretonnia",
  bret: "Bretonnia",
  bretonnia: "Bretonnia",
  emp: "Empire",
  emipre: "Empire",
  mar: "Empire",
  marienburg: "Empire",
  empire: "Empire",
  dwf: "Dwarfs",
  dwarf: "Dwarfs",
  dwarfs: "Dwarfs",
  wef: "Wood Elves",
  woodelves: "Wood Elves",
  hef: "High Elves",
  highelves: "High Elves",
  high: "High Elves",
  def: "Dark Elves",
  dark: "Dark Elves",
  vmp: "Vampires",
  vampire: "Vampires",
  cst: "Vampires",
  nag: "Undead",
  nagash: "Undead",
  tmb: "Tomb Kings",
  tombkings: "Tomb Kings",
  grn: "Greenskins",
  greenskin: "Greenskins",
  greenskins: "Greenskins",
  skv: "Skaven",
  skaven: "Skaven",
  nor: "Norsca",
  norsca: "Norsca",
  bst: "Beastmen",
  beastmen: "Beastmen",
  chs: "Chaos",
  chaos: "Chaos",
  kho: "Chaos",
  khorne: "Chaos",
  nur: "Chaos",
  nurgle: "Chaos",
  gardens: "Chaos",
  sla: "Chaos",
  slaanesh: "Chaos",
  tze: "Chaos",
  tzeentch: "Chaos",
  dae: "Chaos",
  chd: "Chaos Dwarfs",
  ksl: "Kislev",
  kislev: "Kislev",
  cth: "Cathay",
  cathay: "Cathay",
  cwb: "",
  mok: "Cathay",
  monkeyking: "Cathay",
  lzd: "Lizardmen",
  zd: "Lizardmen",
  lizardmen: "Lizardmen",
  ogr: "Ogres",
  ogre: "Ogres",
  ogrekingdom: "Ogres",
  ogrekingdom_: "Ogres",
};
const DIEUX = { kho: "Khorne", nur: "Nurgle", sla: "Slaanesh", tze: "Tzeentch", skv: "", mar: "Marienburg" },
  ADJ = {
    Bretonnia: "Bretonnian",
    Empire: "Imperial",
    Dwarfs: "Dwarf",
    "Wood Elves": "Wood elf",
    "High Elves": "High elf",
    "Dark Elves": "Dark elf",
    Vampires: "Vampire",
    Undead: "Undead",
    "Tomb Kings": "Tomb King",
    Greenskins: "Greenskin",
    Skaven: "Skaven",
    Norsca: "Norse",
    Beastmen: "Beastman",
    Chaos: "Chaos",
    "Chaos Dwarfs": "Chaos dwarf",
    Kislev: "Kislevite",
    Cathay: "Cathayan",
    Lizardmen: "Lizardman",
    Ogres: "Ogre",
  };
export const GENRES = [
  ["farm", "Fields and farms"],
  ["house", "Houses"],
  ["wall", "Towers and walls"],
  ["light", "Torches and lamps"],
  ["fx", "Fire, smoke, mist"],
  ["lamp", "Lights"],
  ["sound", "Sounds"],
  ["mark", "Marks on the ground"],
  ["rock", "Rocks and cliffs"],
  ["mount", "Mountains"],
  ["plant", "Plants"],
  ["ruin", "Ruins and bones"],
  ["camp", "Camps and works"],
  ["goods", "Goods and treasure"],
  ["water", "Docks and ships"],
  ["sign", "Banners and statues"],
  ["strange", "Magic and wonders"],
  ["town", "Town pieces"],
];
// the first rule that fits gives the kind ; n is the name of the file, d its folder
const REGLES = [
  ["mark", (b, d) => d.includes("/decals/")],
  ["mount", (n, d) => /\/mountains?\//.test(d)],
  ["rock", (n, d) => /gen_cracks|\/lava\/|\/oil\/|\/moons\/|glacial_lake/.test(d)],
  ["farm", (n) => /farm_|ricepaddy|vineyard|wooden_cart|gen_fence|flowerbed/.test(n)],
  [
    "light",
    (n) => /torch|brazier|lantern|candle|lamp_post|streetlight|fire_pit|lighthouse|furnace|forge$|smelting/.test(n),
  ],
  ["sign", (n) => /banner|flag/.test(n)],
  [
    "water",
    (n) =>
      /jetty|bridge|_port(_|\d|$)|wreck|boat|^net|net$|anchor|crowsnest|mast|rigging|porthole|cst_wheel|lift|aqueduct|fish|narwhal|seagate|coral|starfish|seaweed|shell/.test(
        n,
      ) && !/nur_|sla_|kho_|tze_/.test(n),
  ],
  [
    "ruin",
    (n, d) =>
      /ruin|rubble|broken|destroyed|damaged_|grave|cairn|bone|skull|tusk|rib_|ribs|burial|crypt|mound|monster|dead_|dragon_cave|jaw/.test(
        n,
      ) || /ruins|gen_bones|skull|cairns/.test(d),
  ],
  [
    "strange",
    (n, d) =>
      /crystal|cobweb|spider|tumour|tumor|tentacle|fleshbank|flesh|puffball|portal|spacegate|egg|warpstone|floating_island|tze_|nur_|boil|maggot|golden_monolith|geyser|sla_(?!tent)|squirm|kho_tree|isle_of|khaine|porthole|bloodied|tiles|amber/.test(
        n,
      ) || /cwb_crystals|oceanic/.test(d),
  ],
  [
    "sign",
    (n) =>
      /banner|flag|statue|totem|idol|emblem|monolith|obelisk|sphinx|soldier|shrine|altar|alter|waystone|standing_stone|signpost|herdstone|wolf|symbol|head$|dragon_head|bunting|fountain|carved|sundial|compass|star$|monument|scarab|snake|icon|pole$|kho_cog|ring|horn|pillar|imperial_eagle|bear|gibbet/.test(
        n,
      ),
  ],
  [
    "camp",
    (n, d) =>
      /tent(_|\d|$)|(^|_)camp(_|\d|$)|scaffold|ladder|mine|rail|crane|drill|lumber|woodpile|wood_pile|wood_stack|axe|spike|cage|rocket|cannon|oil|pipe|tank|cog|chain|pulley|rope|shovel|spear|sword|sheild|shield|bench|table|weapon|drum|observatory|weijin|barbwire|hammer|smasher|canopy|cauldron|hole|rags|hook|dung|burrow/.test(
        n,
      ),
  ],
  [
    "goods",
    (n, d) =>
      (/\/resources\//.test(d) && !/cliff|rockfall|crack/.test(n)) ||
      /barrel|crate|chest|treasure|cart|wagon|gem|gold$|tribut|herb|spice|dye|marble/.test(n),
  ],
  [
    "rock",
    (n, d) =>
      /cliff|rock|stone|rockfall|mudbank|obsidian|crater|shard|ice_|icicle|hill|boulder/.test(n + d) &&
      !/wall_stone|tower_stone|shack_stone|stone_attach/.test(n),
  ],
  ["plant", (n, d) => /shrub|tree|root|reed|mushroom|vines|plant|leaves|oasis|grass/.test(n + d)],
  [
    "wall",
    (n) =>
      /fence|tower|wall|gate|arch|door|turret|bastion|rampart|chimney|spire|citadel|buttress|wrathgate|temple|pyramid|palace|fortress/.test(
        n,
      ),
  ],
  [
    "house",
    (n) =>
      /house|shack|hut|building|manor|home|cottage|dome|roof|balcony|window|platform|stair|attachment|terrace|bandstand|pavilion/.test(
        n,
      ),
  ],
  ["town", () => true],
];
const MOTS = {
  emipre: "",
  brt: "",
  sheild: "shield",
  stright: "straight",
  samll: "small",
  enourmous: "huge",
  alter: "altar",
  lotl: "Lady of the Lake",
  bret: "",
  gen: "",
  cwb: "",
  campaign: "",
  generic: "",
  prop: "",
  resource: "",
  settlement: "",
  mok: "",
  "01a": "",
  alpha: "",
  wal: "wall",
  grn: "",
  end: "end",
  vege: "overgrown",
  anim: "",
  cmp: "",
  thatch: "thatched",
  ws: "warpstone",
  waterheel: "waterwheel",
  greatmaw: "Great Maw",
  nurgle: "",
  kho: "Khorne",
  nur: "Nurgle",
  sla: "Slaanesh",
  tze: "Tzeentch",
  sfl: "",
  dkl: "Darklands",
  mtn: "mountain",
  evil: "cursed",
  emissive: "glowing",
  light: "light",
  squirm: "moving",
  pulse: "pulsing",
  med: "medium",
  mid: "middle",
  cine: "",
  hoeth: "Hoeth",
  arnheim: "Arnheim",
  settra: "Settra",
  khaine: "Khaine",
  arkham: "Arkhan",
  skytitans: "Sky-titan",
  ulric: "Ulric",
  brasscitadel: "brass citadel",
  blackpyramid: "black pyramid",
  borderwall: "border wall",
  saltpile: "salt pile",
  crowsnest: "crow's nest",
  cartflap: "cart flap",
  grudsnik: "Grudsnik",
};
const QUALITES =
  /^(large|small|tall|thin|broad|pointy|minor|major|red|brass|gold|copper|patina|stone|wood|broken|ruined|damaged|destroyed|curved|straight|bent|square|round|octagon|pitched|cursed|glowing|moving|pulsing|floating|hanging|draped|ripped|giant|huge|big|tiny|medium|simple|carved|overgrown|black|white|metal|obsidian|sharp|low|mixed|auburn|purple|shattered|pointed|fence\b)$/;
const JUSTE = [
  [/^shack stone stairs$/, "stone stairs"],
  [/^shack chimney$/, "chimney"],
  [/^shack wood pile$/, "wood pile"],
  [/^(cwb )?cliffs? (\w) sand$/, "sandy cliff $2"],
  [/^shack (wood|stone) thatched attach$/, "$1 cottage annexe"],
  [/^shack (wood|stone) attach$/, "$1 house annexe"],
  [/^shack (wood|stone) thatched$/, "thatched $1 cottage"],
  [/^shack (wood|stone)$/, "$1 house"],
  [/^shack logs$/, "log cabin"],
  [/^ruined shack$/, "ruined cottage"],
  [/^farm wheat$/, "wheat field"],
  [/^farm vineyard$/, "vineyard"],
  [/^farm cabbage$/, "cabbage field"],
  [/^farm crop$/, "vegetable field"],
  [/^ricepaddy$/, "rice paddy"],
  [/^lumberyard$/, "lumber yard"],
  [/^cairn burial mound$/, "burial mound"],
  [/^bone rib$/, "giant rib"],
  [/^bone ribs$/, "giant ribs"],
  [/^bone skull (\w+)( .*)?$/, "$1 skull$2"],
  [/^dragon bone (\w+)( .*)?$/, "dragon $1 bones$2"],
  [/^rock dragon (\w+)$/, "stone dragon $1"],
  [/^cliffs (\w)$/, "cliff $1"],
  [/^mudbanks?(.*)$/, "earth bank$1"],
  [/^bridge (stone|wood)( rickety)?$/, "$2 $1 bridge"],
  [/^standing stone$/, "standing stone"],
  [/^banner$/, "town banner"],
  [/^hole$/, "dug hole"],
];
// words people type, and what the game calls it ; the French ones too, for the map is made in France
const VOISINS = {
  torch: "flame fire light torche flamme feu lumiere",
  brazier: "fire flame light brasero feu",
  lantern: "lamp light lanterne lampe",
  candle: "bougie light",
  house: "home dwelling maison",
  shack: "cottage farm barn hut house chaumiere cabane ferme grange maison",
  hut: "cottage hutte",
  farm: "field crops champ ferme culture",
  wheat: "grain corn cereal ble champ",
  vineyard: "vines grapes wine vigne raisin",
  cabbage: "vegetables choux legumes",
  crop: "vegetables legumes culture",
  fence: "hedge barrier cloture barriere",
  cart: "wagon wheel charrette chariot",
  rock: "boulder stone rocher pierre caillou",
  cliff: "rock wall crag falaise",
  stone: "rock pierre",
  mudbank: "soil earth talus terre",
  tower: "turret keep tour donjon",
  wall: "rampart mur muraille",
  gate: "door porte",
  ruin: "ruined broken old ruine",
  ruined: "broken old ruine",
  grave: "tomb cemetery tombe cimetiere",
  crypt: "tomb crypte tombe",
  cairn: "grave tomb tumulus tombe",
  bone: "skeleton remains os ossements squelette",
  skull: "head bones crane",
  tent: "camp pavilion tente",
  flag: "banner drapeau",
  banner: "flag banniere drapeau etendard",
  statue: "sculpture monument",
  mine: "tunnel shaft mine",
  lumberyard: "logs wood sawmill scierie bois",
  wood: "timber bois",
  barrel: "cask supplies tonneau",
  crate: "box supplies caisse",
  jetty: "dock pier harbour quai ponton port",
  bridge: "crossing pont",
  wreck: "ship boat shipwreck epave bateau navire",
  shipwreck: "wreck boat epave bateau navire",
  boat: "ship bateau barque",
  shrub: "bush hedge scrub buisson arbuste",
  root: "tree racine",
  mushroom: "fungus champignon",
  tree: "arbre",
  reeds: "marsh swamp roseaux marais",
  marsh: "swamp bog marais",
  swamp: "marsh bog marais",
  mountain: "peak summit montagne pic",
  crystal: "gem magic cristal",
  treasure: "gold coins hoard tresor or",
  chest: "treasure coffre",
  ice: "frozen snow glace",
  scaffold: "building site echafaudage",
  waystone: "menhir standing stone pierre",
  standing: "menhir pierre levee",
  altar: "shrine autel",
  shrine: "chapel altar sanctuaire chapelle",
  chimney: "smoke cheminee",
  lighthouse: "beacon light phare",
  spike: "stake palisade pieu pieux",
  cobweb: "spider web toile araignee",
  floating: "flying volant",
  island: "ile",
  cage: "prison",
  fountain: "water fontaine",
  coral: "sea corail",
  sheep: "mouton",
};
const VISIBLES =
    /emissive|torch|brazier|lantern|candle|lamp_post|streetlight|fire_pit|lighthouse_light|lava|furnace|forge/,
  BOUGE = /_squirm|_pulse/;
const sansAccent = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const memo = new Map();
/** m : the path of the model. Gives { m, n name, k kind, p people, w words, light, moves } */
export function fiche(m) {
  let f = memo.get(m);
  if (f) return f;
  const V = vie(m);
  if (V) {
    f = {
      m,
      n: V.nom,
      k: V.k,
      p: "",
      w: [
        ...new Set(
          sansAccent([V.nom, V.mots, GENRES.find((q) => q[0] === V.k)[1], m.slice(5)].join(" "))
            .split(/[^a-z0-9]+/)
            .filter(Boolean),
        ),
      ],
      light: V.t === "l" || V.sorte === 2 || V.sorte === 0,
      moves: false,
    };
    memo.set(m, f);
    return f;
  }
  const P = m.toLowerCase().split("/"),
    brut = P.at(-1).split(".")[0],
    d = "/" + P.slice(2, -1).join("/") + "/",
    L = brut.split("_").filter(Boolean),
    tete = L[0];
  const dos =
      !P.includes("quest_battles") &&
      P.slice(2, -1)
        .reverse()
        .map((q) => PEUPLES[q])
        .find((q) => q),
    p =
      (tete === "def" && /generic_props\/(gen_rocks|rocks)/.test(m) ? "" : PEUPLES[tete]) ||
      dos ||
      L.slice(1)
        .map((q) => (/^(bret|bst|def|wef|kho|nur|sla|tze)$/.test(q) ? PEUPLES[q] : ""))
        .find((q) => q) ||
      "",
    dieu =
      DIEUX[tete] ||
      Object.entries({ khorne: "Khorne", nurgle: "Nurgle", slaanesh: "Slaanesh", tzeentch: "Tzeentch" }).find(([q]) =>
        P.includes(q),
      )?.[1] ||
      "";
  let k = REGLES.find(([, r]) => r(brut, d))[0];
  const num = L.flatMap((q) =>
      /^\d+$/.test(q)
        ? [+q]
        : /^(\D+)(\d+)$/.test(q)
          ? [+/\d+$/.exec(q)[0]]
          : /^\d+[a-z]$/.test(q)
            ? [q.replace(/^0/, "")]
            : [],
    ).join("."),
    corps = L.map((q) => q.replace(/\d+$/, ""))
      .filter((q, i) => q && !/^\d/.test(q) && !(i === 0 && q in PEUPLES))
      .map((q) => MOTS[q] ?? q)
      .filter((q, i) => q && (i || q !== "of"));
  let n = corps.join(" "),
    dit = false;
  for (const [a, b] of JUSTE)
    if (a.test(n)) {
      n = n.replace(a, b).trim();
      dit = true;
      break;
    }
  if (!dit && !corps.every((q) => QUALITES.test(q)))
    n = [...corps.filter((q) => QUALITES.test(q)), ...corps.filter((q) => !QUALITES.test(q))].join(" ");
  /* "house large" is how files are named, not how one speaks */ const lieu =
    k === "mount"
      ? {
          empire: "Imperial",
          dwarf: "Dwarf",
          chs: "Chaos",
          cth: "Cathayan",
          chd: "Chaos dwarf",
          dark_elf: "Dark elf",
          high_elf: "High elf",
          nur: "Nurgle",
          khorne: "Khorne",
          tzeentch: "Tzeentch",
          kislev: "Kislevite",
          lizardmen: "Lustrian",
          norsca: "Norse",
          ogre: "Ogre",
          badlands: "Badlands",
          darklands: "Darklands",
          southlands: "Southlands",
          iron_rock: "Iron Rock",
        }[P.at(-2)]
      : "";
  if (k === "mount")
    n = lieu + " mountain " + (/peak|ridge|range|cliff|volcano|lava|small|large|snow/.exec(n)?.[0] || "");
  else {
    const a = dieu || (/vampire_coast/.test(d) ? "Vampire coast" : ADJ[p]) || "";
    if (a && !n.toLowerCase().includes(a.toLowerCase())) n = a + " " + n;
  }
  n = (n.trim() || brut.replaceAll("_", " ")).replace(/\s+/g, " ");
  n = n[0].toUpperCase() + n.slice(1) + (num ? " " + num : "");
  const w = sansAccent(
    [
      ...new Set([
        n,
        p,
        dieu,
        brut.replaceAll("_", " "),
        ...Object.entries(VOISINS)
          .filter(([q]) => brut.includes(q))
          .map((q) => q[1]),
        GENRES.find((q) => q[0] === k)[1],
      ]),
    ].join(" "),
  )
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  f = {
    m,
    n,
    k,
    p,
    w: [...new Set(w)],
    light: VISIBLES.test(brut),
    moves: BOUGE.test(brut),
    still: /_anim(_|$)/.test(brut),
  };
  memo.set(m, f);
  return f;
}
/** how far two words are, up to max : one letter wrong, missing, added or swapped counts one */
function ecart(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 9;
  let p2,
    p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    let bas = i;
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
      bas = Math.min(bas, c[j]);
    }
    if (bas > max) return 9;
    p2 = p;
    p = c;
  }
  return p[b.length];
}
/** how well an object answers a search, 0 for not at all : every word must find something, a whole word before a piece of one, a piece before a misspelling */
export function note(f, texte) {
  const Q = sansAccent(texte)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((q) => (q.length > 3 ? q.replace(/s$/, "") : q));
  if (!Q.length) return 1;
  const nm = sansAccent(f.n).split(/[^a-z0-9]+/);
  let s = 0;
  for (const q of Q) {
    let v = 0;
    for (const x of f.w) {
      const dans = nm.includes(x) ? 2 : 1,
        r = x === q ? 10 : x.startsWith(q) ? 6 : q.length > 2 && x.includes(q) ? 4 : 0;
      if (r * dans > v) v = r * dans;
    }
    if (!v && q.length > 3 && !/\d/.test(q))
      for (const x of f.w) {
        const e = ecart(q, x, q.length > 6 ? 2 : 1);
        if (e < 3) v = Math.max(v, (nm.includes(x) ? 2 : 1) * (e === 1 ? 1.5 : 1));
      }
    if (!v) return 0;
    s += v;
  }
  return s;
}
/** L : paths. o : { text, kind, people, light, only : a Set of paths }. Gives the sheets, best first */
export function cherche(L, o = {}, usage = {}) {
  const r = [];
  for (const m of L) {
    const f = fiche(m);
    if (
      (o.kind && f.k !== o.kind) ||
      (o.people && f.p !== (o.people === "any" ? "" : o.people)) ||
      (o.light && !f.light) ||
      (o.only && !o.only.has(m))
    )
      continue;
    const s = o.text ? note(f, o.text) : 1;
    if (s) r.push([s, usage[nu(m)] || 0, f]);
  }
  const haut = Math.max(0, ...r.map((q) => q[0]));
  return r
    .filter((q) => q[0] > 3 || q[0] >= haut * 0.7)
    .sort(
      (a, b) =>
        b[0] - a[0] ||
        (o.text && !o.people ? !!a[2].p - !!b[2].p : 0) ||
        b[1] - a[1] ||
        a[2].n.localeCompare(b[2].n, "en", { numeric: true }),
    )
    .map((q) => q[2]);
}
export const nu = (m) => m.replace(/\.(wsmodel|rigid_model_v2)$/, "");
// what burns or smokes, as measured on the game's own map (2,285 torches, 82 % of them lit, all the same way) : the effect, how high on the object, how large, for an object of size 1
const FLAMME = "wh_main_campaign_brazier_fire",
  FEUX = [
    [
      /gen_torch_/,
      [
        [FLAMME, 0.667, 0.861],
        ["wh3_main_campaign_torch_flicker_light", 0, 0.805],
      ],
    ],
    [/cth_brazier/, [[FLAMME, 0.145, 0.405]]],
    [/def_brazier_01/, [[FLAMME, 0.221, 0.591]]],
    [/def_brazier_02/, [["wh2_main_campaign_purple_brazier_fire", 0.722, 1]]],
    [/dwf_brazier/, [[FLAMME, 0.172, 0.8]]],
    [/hef_brazier/, [[FLAMME, 0.079, 1.27]]],
    [/chd_brazier_01/, [["wh3_dlc23_campaign_enviro_torch_fire", 0.069, 0.15]]],
    [/chd_brazier_02/, [["wh3_dlc23_enviro_torch_fire", 0.034, 0.144]]],
    [/hef_candle_1/, [["wh2_main_campaign_enviro_candle", 0.18, 0.45]]],
    [/hef_candle_2/, [["wh2_main_campaign_enviro_candle", 0.095, 0.472]]],
    [/gen_shack_chimney/, [["wh_main_campaign_light_smoke", 0.261, 0.412]]],
    [/cth_chimney/, [["wh_main_campaign_chimney_smoke", 1.554, 1]]],
    [/dwarf_smelting_pot/, [[FLAMME, 0.363, 2.667]]],
  ];
/** what an object gives off once lit : [effect, height, size] */
export const feux = (m) => FEUX.find(([r]) => r.test(m))?.[1] || null;
/** the same, where they stand : M its matrix, then its place. { v effect, p, s size, k : 0 flame, 1 smoke, 2 glow, c colour } */
export const feuxDe = (m, M, x, y, z) => {
  const e = Math.cbrt(
    Math.abs(
      M[0] * (M[4] * M[8] - M[5] * M[7]) - M[1] * (M[3] * M[8] - M[5] * M[6]) + M[2] * (M[3] * M[7] - M[4] * M[6]),
    ),
  );
  return (feux(m) || []).map(([v, h, s]) => ({
    v,
    p: [x + M[3] * h, y + M[4] * h, z + M[5] * h],
    s: s * e,
    k: /smoke/.test(v) ? 1 : /light/.test(v) ? 2 : 0,
    c: /smoke/.test(v)
      ? [0.62, 0.6, 0.57]
      : /light/.test(v)
        ? [1, 0.55, 0.2]
        : /purple/.test(v)
          ? [0.6, 0.2, 1]
          : [1, 0.55, 0.16],
  }));
};
