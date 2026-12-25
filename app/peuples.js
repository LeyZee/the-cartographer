// peuples.js - the peoples of Warhammer 3 : how the game writes them in its keys, and which of its own towns they live in. Only names : the towns themselves are read from the game installed on this computer.
// The Python side reads the table below too : it stays plain JSON, from the brace to the brace.
/** key : the three letters found in the keys of the game. city and town : [model of the game, its name]. trees : the woods the game plants around a town. words : how the names of their models begin */
export const PEUPLES = {
  brt: {
    people: "Bretonnia",
    city: ["bretonnia_major_level_3", "Bretonnian city"],
    town: ["bretonnia_minor_level_2", "Bretonnian town"],
    words: ["bretonnia"],
    trees: "BRETONNIA",
  },
  emp: {
    people: "The Empire",
    city: ["empire_town_3", "Empire city"],
    town: ["empire_minor_2", "Empire town"],
    words: ["empire"],
    trees: "EMPIRE",
  },
  dwf: {
    people: "Dwarfs",
    city: ["dwarf_major_3", "Dwarf hold"],
    town: ["dwarf_minor_2", "Dwarf outpost"],
    words: ["dwarf"],
    trees: "DWARFS",
  },
  ksl: {
    people: "Kislev",
    city: ["ksl_major_03", "Kislevite city"],
    town: ["ksl_minor_02", "Kislevite town"],
    words: ["ksl"],
    trees: "EMPIRE",
  },
  cth: {
    people: "Grand Cathay",
    city: ["cth_major_03", "Cathayan city"],
    town: ["cth_minor_02", "Cathayan town"],
    words: ["cth"],
    trees: "EMPIRE",
  },
  teb: {
    people: "Southern Realms",
    city: ["empire_town_3", "Southern city"],
    town: ["empire_minor_2", "Southern town"],
    words: [],
    trees: "EMPIRE",
  },
  hef: {
    people: "High Elves",
    city: ["hef_major_03", "High Elf city"],
    town: ["hef_minor_02", "High Elf town"],
    words: ["hef"],
    trees: "BRETONNIA",
  },
  wef: {
    people: "Wood Elves",
    city: ["wef_major_03", "Wood Elf hall"],
    town: ["wef_minor_02", "Wood Elf glade"],
    words: ["wef", "wood"],
    trees: "WOODELVES",
  },
  def: {
    people: "Dark Elves",
    city: ["def_major_03", "Dark Elf city"],
    town: ["def_minor_02", "Dark Elf town"],
    words: ["def"],
    trees: "EMPIRE",
  },
  lzd: {
    people: "Lizardmen",
    city: ["lzd_major_03", "Temple city"],
    town: ["lzd_minor_02", "Lizardmen outpost"],
    words: ["lzd"],
    trees: "BRETONNIA",
  },
  tmb: {
    people: "Tomb Kings",
    city: ["tmb_major_03", "Nehekharan city"],
    town: ["tmb_minor_02", "Nehekharan town"],
    words: ["tmb"],
    trees: "BRETONNIA",
  },
  ogr: {
    people: "Ogre Kingdoms",
    city: ["ogr_horde_settlement_3", "Ogre great camp"],
    town: ["ogr_minor_02", "Ogre camp"],
    words: ["ogr"],
    trees: "DWARFS",
  },
  grn: {
    people: "Greenskins",
    city: ["greenskins_major_settlement_3", "Greenskin stronghold"],
    town: ["greenskins_minor_settlement_2", "Greenskin camp"],
    words: ["greenskins"],
    trees: "GREENSKINS",
  },
  skv: {
    people: "Skaven",
    city: ["skv_hellpit_03", "Skaven warren"],
    town: ["human_settlement_ruin", "Skaven lair, hidden under ruins"],
    words: ["skv"],
    trees: "EMPIRE",
  },
  vmp: {
    people: "Vampire Counts",
    city: ["vampire_major_level_3", "Vampire city"],
    town: ["vampire_minor_level_2", "Vampire village"],
    words: ["vampire_m"],
    trees: "EMPIRE",
  },
  cst: {
    people: "Vampire Coast",
    city: ["vampire_coast_port_major_3", "Pirate haven"],
    town: ["vampire_coast_port_minor_2", "Pirate cove"],
    words: ["vampire_coast", "cst"],
    trees: "EMPIRE",
  },
  bst: {
    people: "Beastmen",
    city: ["bst_herdstone_major", "Herdstone"],
    town: ["bst_totem_minor", "Beastmen totem"],
    words: ["bst"],
    trees: "BRETONNIA",
  },
  nor: {
    people: "Norsca",
    city: ["norsca_minor_4", "Norscan hall"],
    town: ["norsca_minor_2", "Norscan village"],
    words: ["norsca", "nor"],
    trees: "DWARFS",
  },
  chs: {
    people: "Warriors of Chaos",
    city: ["chs_major_03", "Chaos city"],
    town: ["chs_minor_03", "Dark fortress"],
    words: ["chs_minor_03"],
    trees: "EMPIRE",
  },
  dae: {
    people: "Daemons of Chaos",
    city: ["chs_major_03", "Daemon city"],
    town: ["chs_minor_02", "Daemon tower"],
    words: ["chs_major_0", "chs_minor_0"],
    trees: "EMPIRE",
  },
  kho: {
    people: "Khorne",
    city: ["chs_major_kho_03", "City of Khorne"],
    town: ["chs_minor_kho_02", "Tower of Khorne"],
    words: ["chs_major_kho", "chs_minor_kho"],
    trees: "EMPIRE",
  },
  nur: {
    people: "Nurgle",
    city: ["chs_major_nur_03", "City of Nurgle"],
    town: ["chs_minor_nur_02", "Tower of Nurgle"],
    words: ["chs_major_nur", "chs_minor_nur"],
    trees: "EMPIRE",
  },
  sla: {
    people: "Slaanesh",
    city: ["chs_major_sla_03", "City of Slaanesh"],
    town: ["chs_minor_sla_02", "Tower of Slaanesh"],
    words: ["chs_major_sla", "chs_minor_sla"],
    trees: "EMPIRE",
  },
  tze: {
    people: "Tzeentch",
    city: ["chs_major_tze_03", "City of Tzeentch"],
    town: ["chs_minor_tze_02", "Tower of Tzeentch"],
    words: ["chs_major_tze", "chs_minor_tze"],
    trees: "EMPIRE",
  },
  chd: {
    people: "Chaos Dwarfs",
    city: ["chd_major_03", "Chaos Dwarf tower"],
    town: ["chd_outpost_02", "Chaos Dwarf outpost"],
    words: ["chd"],
    trees: "DWARFS",
  },
  nag: {
    people: "Nagash",
    city: ["nagash_town_nagashizzar_01", "Nagashizzar"],
    town: ["vampire_minor_level_2", "Village of the dead"],
    words: ["nagash"],
    trees: "EMPIRE",
  },
};
/** the towns the game made for one place only, and those of another size : [model, name, people, rank] */
const AUTRES = [
  ["empire_mountain_fort", "Mountain fort", "emp", "majeure"],
  ["empire_town_middenheim_01", "Middenheim", "emp", "majeure"],
  ["ksl_ice_palace_03", "Ice palace", "ksl", "majeure"],
  ["wef_oak_of_ages_03", "Oak of Ages", "wef", "majeure"],
  ["skv_skavenblight_03", "Skavenblight", "skv", "majeure"],
  ["tmb_settra_03", "Khemri", "tmb", "majeure"],
  ["tmb_blackpyramid_03", "Black Pyramid", "tmb", "majeure"],
  ["chd_factory_02", "Chaos Dwarf factory", "chd", "mineure"],
  ["chs_major_nurgle_garden_03", "Garden of Nurgle", "nur", "majeure"],
];
const TOUTES = Object.entries(PEUPLES)
    .flatMap(([k, p]) => [
      [p.city[0], p.city[1], k, "majeure"],
      [p.town[0], p.town[1], k, "mineure"],
    ])
    .concat(AUTRES),
  DE = new Map();
for (const t of TOUTES) if (!DE.has(t[0])) DE.set(t[0], t);
/** the sizes a town of the game grows through, one model each : the first is the smallest. The map shows the one chosen ; in a campaign the game shows the one that was built */
const TAILLES = {
  bretonnia_major_level_: "12345",
  bretonnia_minor_level_: "1234",
  empire_town_: "12345",
  empire_minor_: "1234",
  dwarf_major_: "12345",
  dwarf_minor_: "123",
  ksl_major_0: "12345",
  ksl_minor_0: "1234",
  cth_major_0: "12345",
  cth_minor_0: "1234",
  hef_major_0: "12345",
  hef_minor_0: "1234",
  wef_major_0: "12345",
  wef_minor_0: "123",
  def_major_0: "12345",
  def_minor_0: "1234",
  lzd_major_0: "12345",
  lzd_minor_0: "1234",
  tmb_major_0: "12345",
  tmb_minor_0: "1234",
  ogr_horde_settlement_: "12345",
  ogr_minor_0: "123",
  greenskins_major_settlement_: "12345",
  greenskins_minor_settlement_: "123",
  skv_hellpit_0: "12345",
  vampire_major_level_: "12345",
  vampire_minor_level_: "1234",
  vampire_coast_port_major_: "12345",
  vampire_coast_port_minor_: "1234",
  norsca_minor_: "12345",
  chs_major_0: "12345",
  chs_minor_0: "1234",
  chs_major_kho_0: "12345",
  chs_minor_kho_0: "1234",
  chs_major_nur_0: "12345",
  chs_minor_nur_0: "1234",
  chs_major_sla_0: "12345",
  chs_minor_sla_0: "1234",
  chs_major_tze_0: "12345",
  chs_minor_tze_0: "1234",
  chd_major_0: "12345",
  chd_outpost_0: "123",
};
for (const [q, l] of Object.entries(TAILLES)) {
  const t = TOUTES.find((t) => t[0].startsWith(q) && t[0].length === q.length + 1);
  for (const n of l) if (!DE.has(q + n)) DE.set(q + n, [q + n, `${t[1]}, size ${n}`, t[2], t[3]]);
}
/** the towns of one people, the ordinary ones first : [[model, name, people, rank]] */
export const villesDe = (k) => [
  ...TOUTES.slice(0, -AUTRES.length).filter((t) => t[2] === k),
  ...AUTRES.filter((t) => t[2] === k),
];
/** every town model of the game the tool knows, once each */
export const VILLES_DU_JEU = [...DE.keys()];
/** whose town this model is : the key of a people, or null */
export const peupleDuModele = (m) =>
  DE.get(m)?.[2] ||
  Object.entries(PEUPLES)
    .flatMap(([k, p]) => p.words.map((w) => [w, k]))
    .filter(([w]) => (m || "").startsWith(w))
    .sort((a, b) => b[0].length - a[0].length)[0]?.[1] ||
  null;
export const nomDuModele = (m) => DE.get(m)?.[1] || null;
/** a city, or a lesser town : it decides which building of the game stands there */
export const rangDuModele = (m) => DE.get(m)?.[3] || (/major|town|fort/.test(m || "") ? "majeure" : "mineure");
/** the people a faction belongs to, read in its key */
export const peupleDeCle = (c) => {
  const p = (c || "").split("_");
  return Object.keys(PEUPLES).find((k) => p.includes(k)) || null;
};
