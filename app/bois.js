// bois.js - the woods of every land of the game : which kinds grow together, and how thick. One table for the window, the AI and the preparation.
// kinds : [tree of the game, share] ; measured on the Empires, the 241 116 plants of the game against the ground they stand on (23.12.2026).
// thick : against a wood of Bretonnia. wood : armies walk through it as through a forest ; a grove of palms or dead trunks slows nobody.
// bare : the ground under it stays as it was.
// The people who hold a region dress the plain trees themselves (Chaos, vampires, Kislev): these woods are for lands, not for peoples.
export const BOIS = {
  jungle: {
    name: "Jungle",
    thick: 1.15,
    wood: true,
    kinds: [
      ["tree_small_jungle_01", 11],
      ["tree_small_jungle_02", 10],
      ["tree_small_jungle_03", 10],
      ["tree_small_jungle_04", 10],
      ["tree_large_jungle_01", 4],
      ["tree_large_jungle_02", 3],
      ["tree_large_jungle_03", 3],
      ["tree_large_jungle_04", 3],
      ["tree_mangrove_01", 2],
      ["tree_mangrove_02", 1],
    ],
    edge: ["shrubs_swamp_01", "shrubs_swamp_02", "tree_small_palm_01"],
  },
  palms: {
    name: "Palm grove",
    thick: 0.3,
    wood: false,
    kinds: [
      ["tree_small_palm_01", 5],
      ["tree_small_palm_02", 4],
      ["tree_small_palm_03", 4],
      ["tree_small_palm_04", 4],
      ["tree_large_palm_01", 2],
      ["tree_large_palm_02", 2],
      ["tree_large_palm_03", 2],
      ["tree_large_palm_04", 1],
      ["shrubs_desert_01", 4],
      ["shrubs_desert_02", 4],
      ["shrubs_desert_03", 4],
    ],
    edge: ["shrubs_desert_01", "shrubs_desert_02", "shrubs_desert_04"],
  },
  swamp: {
    name: "Swamp",
    thick: 0.55,
    wood: false,
    kinds: [
      ["shrubs_marsh_01", 8],
      ["shrubs_marsh_02", 8],
      ["shrubs_marsh_03", 8],
      ["shrubs_marsh_04", 8],
      ["tree_large_dead_01", 3],
      ["tree_large_dead_02", 3],
      ["tree_large_dead_03", 3],
      ["tree_mangrove_03", 2],
      ["tree_mangrove_04", 3],
      ["shrubs_swamp_01", 4],
      ["shrubs_swamp_02", 4],
    ],
    edge: ["shrubs_marsh_01", "shrubs_marsh_03", "shrubs_swamp_03"],
  },
  chaos: {
    name: "Chaos",
    thick: 0.75,
    wood: true,
    bare: true,
    kinds: [
      ["tree_small_evil_01", 9],
      ["tree_small_evil_02", 9],
      ["tree_small_evil_03", 8],
      ["tree_small_evil_04", 8],
      ["tree_large_evil_01", 2],
      ["tree_large_evil_02", 2],
      ["tree_large_evil_03", 1],
      ["tree_large_dead_burnt_01", 1],
      ["tree_large_dead_burnt_02", 1],
    ],
    edge: ["shrubs_evil_01", "shrubs_evil_02", "shrubs_evil_03"],
  },
  badlands: {
    name: "Badlands",
    thick: 0.4,
    wood: false,
    kinds: [
      ["shrubs_grn_01", 8],
      ["shrubs_grn_02", 8],
      ["shrubs_grn_03", 7],
      ["shrubs_grn_04", 7],
      ["tree_large_grn_01", 3],
      ["tree_large_grn_02", 3],
      ["tree_small_grn_01", 2],
      ["tree_small_grn_02", 2],
      ["tree_large_dead_01", 2],
      ["tree_large_dead_04", 2],
    ],
    edge: ["shrubs_grn_01", "shrubs_grn_02", "shrubs_grn_04"],
  },
  cathay: {
    name: "Cathay",
    thick: 0.9,
    wood: true,
    kinds: [
      ["tree_small_cth_01", 8],
      ["tree_small_cth_02", 7],
      ["tree_small_cth_03", 7],
      ["tree_small_cth_04", 7],
      ["tree_large_cth_01", 2],
      ["tree_large_cth_02", 2],
      ["tree_large_cth_03", 2],
      ["tree_large_cth_04", 2],
    ],
    edge: ["shrubs_01", "shrubs_02", "shrubs_03"],
  },
  blossom: {
    name: "Blossom",
    thick: 0.6,
    wood: false,
    kinds: [
      ["tree_large_blossom_01", 3],
      ["tree_large_blossom_02", 3],
      ["tree_large_blossom_03", 3],
      ["tree_large_blossom_04", 3],
    ],
    edge: ["shrubs_01", "shrubs_02", "shrubs_03"],
  },
  dead: {
    name: "Dead wood",
    thick: 0.5,
    wood: false,
    kinds: [
      ["tree_large_dead_01", 1],
      ["tree_large_dead_02", 1],
      ["tree_large_dead_03", 1],
      ["tree_large_dead_04", 1],
    ],
    edge: ["tree_large_dead_01", "tree_large_dead_03"],
  },
  burnt: {
    name: "Burnt wood",
    thick: 0.6,
    wood: false,
    kinds: [
      ["tree_small_burnt_01", 3],
      ["tree_small_burnt_02", 3],
      ["tree_small_burnt_03", 3],
      ["tree_small_burnt_04", 3],
      ["tree_large_burnt_01", 1],
      ["tree_large_burnt_02", 1],
      ["tree_large_burnt_03", 1],
    ],
    edge: ["shrubs_burnt_01", "shrubs_burnt_02", "shrubs_burnt_03"],
  },
};
/** every kind a wood asks for */
export const essencesDuBois = (k) => [...new Set([...BOIS[k].kinds.map((q) => q[0]), ...BOIS[k].edge])];
/** the kinds of a wood this map has the models of, each as often as its share */
export const semisDuBois = (k, essences) => ({
  tas: BOIS[k].kinds.flatMap(([n, p]) => {
    const e = essences.indexOf(n);
    return e < 0 ? [] : Array(p).fill(e);
  }),
  lisiere: BOIS[k].edge.map((n) => essences.indexOf(n)).filter((e) => e >= 0),
});
