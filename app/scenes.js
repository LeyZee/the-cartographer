// scenes.js - small places composed here, piece by piece, with the game's own objects : a farm, a camp, a graveyard, an altar. The biome brush sows them, and a hand may place one.
// Each part : [object, east, north, turn, size, lift, chance]. Distances in game units, a hex is two thirds of one. room : what it takes around it. every : one of them for so many hexes, in the lands named by of.
import { borne, bruit, hasard, tenueDe } from "./noyau.js";
const G = "rigidmodels/campaign/generic_props/",
  S = "rigidmodels/campaign/settlements/",
  R = "rigidmodels/campaign/resources/",
  V = "rigidmodels/campaign/vegetation/",
  O = ".rigid_model_v2",
  W = ".wsmodel",
  K = {
    cottage: G + "shacks/gen_shack_stone_thatch_01" + O,
    thatch: G + "shacks/gen_shack_stone_thatch_02" + O,
    shed: G + "shacks/gen_shack_wood_attach_02" + O,
    barn: G + "shacks/gen_shack_wood_01" + O,
    hut: G + "shacks/gen_shack_wood_thatch_03" + O,
    lean: G + "shacks/gen_shack_wood_pile" + O,
    logs: G + "shacks/gen_shack_logs_03" + O,
    ruined: G + "shacks/gen_ruined_shack_01" + O,
    fence: G + "fences_spikes/gen_fence_01" + O,
    fence2: G + "fences_spikes/gen_fence_02" + O,
    spike: G + "fences_spikes/gen_spike_01" + O,
    spike2: G + "fences_spikes/gen_spike_03" + O,
    barrel: G + "barrels_crates/gen_barrel_01" + O,
    crate: G + "barrels_crates/gen_crate_01" + O,
    cart: G + "resources/gen_wooden_cart" + O,
    torch: G + "torches/gen_torch_01" + O,
    tower: G + "ruins/gen_ruin_tower_01" + O,
    arch: G + "ruins/gen_ruin_wall_arch_01" + O,
    wall: G + "ruins/gen_ruin_wall_03" + O,
    tiles: G + "gen_tiles/gen_tiles_05" + O,
    tiles2: G + "gen_tiles/gen_tiles_01" + O,
    scaffold: G + "scaffold/gen_scaffold_01" + O,
    scaffold5: G + "scaffold/gen_scaffold_05" + O,
    ladder: G + "scaffold/gen_ladder_01" + O,
    planks: G + "scaffold/gen_scaffold_planks_03" + O,
    gibbet: G + "scaffold/gen_scaffold_gibbet_01" + O,
    skulls: G + "skull_mounds/skull_mound_03" + O,
    skulls4: G + "skull_mounds/skull_mound_04" + O,
    cow: G + "gen_bones/gen_bone_skull_cow_01" + O,
    tusk: G + "gen_bones/gen_tusk_single_01" + O,
    grave1: G + "vampire_banners_and_graves/vampire_grave_1" + O,
    grave2: G + "vampire_banners_and_graves/vampire_grave_2" + O,
    grave4: G + "vampire_banners_and_graves/vampire_grave_4" + O,
    geyser: G + "geysers/geyser_03" + O,
    geyser2: G + "geysers/geyser_04" + O,
    ice: G + "ice/ice_sheet_01" + W,
    ice4: G + "ice/ice_sheet_04" + W,
    icicle: G + "gen_icicle/gen_icicle_02" + W,
    icicle3: G + "gen_icicle/gen_icicle_03" + W,
    root: G + "gen_roots/gen_root_medium_03" + O,
    lumber: R + "lumberyard/gen_lumberyard" + O,
    wood: R + "lumberyard/gen_woodpile" + O,
    iron: R + "gems/iron_00" + O,
    iron2: R + "gems/iron_02" + O,
    gold: R + "gems/gold_00" + O,
    marble: R + "marble/gen_marble_01" + O,
    marble2: R + "marble/gen_marble_02" + O,
    furs: R + "exotic_animals/resource_exotic_animals_fur_rack" + O,
    cage: R + "exotic_animals/resource_exotic_animals_cage" + O,
    herb: R + "medicinal_herbs/herb_2" + O,
    herb1: R + "medicinal_herbs/herb_1" + O,
    spice: R + "spices/resource_spices_1" + O,
    spice2: R + "spices/resource_spices_1a" + O,
    field: "rigidmodels/campaign/decals/farm/farm" + O,
    crop: V + "shrubs/farm_crop_01" + W,
    cabbage: V + "shrubs/farm_cabbage_02" + W,
    wheat: V + "shrubs/farm_wheat_02" + W,
    vine: V + "shrubs/farm_vineyard_01" + W,
    flowers: V + "shrubs/wef_shrubs_02" + W,
    fern: V + "shrubs/wef_shrubs_04" + W,
    reeds: V + "shrubs_single/marsh_reeds_01" + W,
    mushroom: V + "shrubs_single/grn_mushroom_01" + W,
    lady: S + "bretonnia/brt_lotl_statue" + O,
    mourner: S + "empire/emp_death_statue_01" + O,
    crypt: S + "vampire_counts/vampire_crypt_2" + O,
    crypt1: S + "vampire_counts/vampire_crypt_1" + O,
    dtower: S + "dwarfs/dwarf_tower_small" + O,
    dwall: S + "dwarfs/dwarf_wall" + O,
    dstatue: S + "dwarfs/dwf_statue_big_02" + O,
    stone: "rigidmodels/campaign/generic_props/rocks/wef_stone_03" + O,
    stone4: "rigidmodels/campaign/generic_props/rocks/wef_stone_04" + O,
    monolith: "rigidmodels/campaign/chaos/chs_monolith_02" + O,
    horn: "rigidmodels/campaign/chaos/chs_horn_01" + O,
    horn3: "rigidmodels/campaign/chaos/chs_horn_03" + O,
    zharr: "rigidmodels/campaign/encampments/chd_tent_01" + O,
    zharr2: "rigidmodels/campaign/encampments/chd_tent_02" + O,
    zstatue: "rigidmodels/campaign/chaos_dwarfs/chd_statue_03" + O,
    zfire: S + "chaos_dwarfs/chd_brazier_01" + O,
    pipe: "rigidmodels/campaign/chaos_dwarfs/chd_pipe_straight" + O,
    tank: "rigidmodels/campaign/chaos_dwarfs/chd_tank_01" + O,
    tent: "rigidmodels/campaign/dark_elves/def_tent_03" + O,
    tent4: "rigidmodels/campaign/dark_elves/def_tent_04" + O,
    dcage: "rigidmodels/campaign/dark_elves/def_cage_02" + O,
    obelisk: "rigidmodels/campaign/dark_elves/def_obelisk_02" + O,
    dbanner: "rigidmodels/campaign/dark_elves/def_banner_01" + O,
    dfire: "rigidmodels/campaign/dark_elves/def_brazier_02" + O,
    barbs: S + "dark_elves/def_spike_barrier_01" + O,
    waystone: "rigidmodels/campaign/highelves/hef_waystone_3" + O,
    paving: "rigidmodels/campaign/highelves/hef_white_paving_stone_2" + O,
    paving1: "rigidmodels/campaign/highelves/hef_white_paving_stone_1" + O,
    candle: "rigidmodels/campaign/highelves/hef_candle_1" + O,
    bench: S + "highelves/hef_bench" + O,
    hhouse: S + "highelves/hef_house_4" + O,
    sign: "rigidmodels/campaign/highelves/hef_signpost" + O,
    pyramid: S + "lizardmen/lzd_building_10" + O,
    temple: S + "lizardmen/lzd_building_01" + O,
    lwall: S + "lizardmen/lzd_wall_01_a" + O,
    lwall2: S + "lizardmen/lzd_wall_01_b" + O,
    totem: S + "lizardmen/lzd_gold_totem_01" + O,
    bed: S + "lizardmen/lzd_flowerbed_01" + O,
    adobe: "rigidmodels/campaign/tombkings/tmb_house_04" + O,
    adobe5: "rigidmodels/campaign/tombkings/tmb_house_05" + O,
    colonnade: "rigidmodels/campaign/tombkings/tmb_ruin_02" + O,
    stump: "rigidmodels/campaign/tombkings/tmb_pillar_02" + O,
    fallen: "rigidmodels/campaign/tombkings/tmb_pillar_04" + O,
    farm1: S + "cathay/cth_shacks_house_01" + O,
    farm3: S + "cathay/cth_shacks_house_03" + O,
    farm4: S + "cathay/cth_shacks_house_04" + O,
    lanterns: "rigidmodels/campaign/cathay/cth_lantern_string_01" + W,
    lamp: "rigidmodels/campaign/cathay/cth_streetlight_01" + W,
    gate: "rigidmodels/campaign/cathay/cth_shrine_01" + O,
    dragon: "rigidmodels/campaign/cathay/cth_dragon_statue_02" + O,
    flags: "rigidmodels/campaign/cathay/cth_prayer_flags_02" + O,
    wheel: "rigidmodels/campaign/cathay/cth_prayer_wheel_01_anim" + O,
    pagoda: S + "cathay/cth_tower_pagoda_small" + O,
    bamboo: "rigidmodels/campaign/cathay/cth_scaffold_03" + O,
    ogre: S + "ogrekingdom/ogr_house02" + O,
    maw: "rigidmodels/campaign/decals/ogr/ogr_maw_01" + O,
    tusks: S + "ogrekingdom/ogr_tusk_giant" + O,
    femur: S + "ogrekingdom/ogr_bone_femur" + O,
    idol: S + "greenskins/greenskin_idol_04" + O,
  };
/** the same thing all around : n times, at a distance r, facing the middle, its start turned by a */
const rond = (k, n, r, e, { a = 0, cap = 0, lift = 0, p } = {}) =>
  Array.from({ length: n }, (_, i) => {
    const t = ((a + (360 * i) / n) * Math.PI) / 180;
    return [
      k,
      +(r * Math.sin(t)).toFixed(2),
      +(r * Math.cos(t)).toFixed(2),
      Math.round(a + (360 * i) / n + cap),
      e,
      lift,
      p,
    ];
  });
const rang = (k, n, x, z, dx, dz, cap, e, p) =>
  Array.from({ length: n }, (_, i) => [k, +(x + i * dx).toFixed(2), +(z + i * dz).toFixed(2), cap, e, 0, p]);
export const SCENES = {
  farm: {
    name: "Farm",
    of: ["bretonnia", "empire"],
    every: 420,
    room: 2.1,
    parts: [
      ["cottage", -0.5, 0.4, 12, 0.62],
      ["shed", 0.35, 0.75, 100, 0.7],
      ["field", 0.75, -0.65, 8, 1.5],
      ["field", -0.75, -0.85, 8, 1.5],
      ...rang("wheat", 3, 0.4, -0.55, 0.42, 0, 0, 0.26),
      ...rang("wheat", 3, 0.4, -1, 0.42, 0, 0, 0.26),
      ...rang("crop", 4, -1.25, -0.85, 0.33, 0, 0, 0.34),
      ...rang("fence", 4, -1.5, -1.65, 0.62, 0, 0, 1),
      ["fence2", 1.15, -1.62, 12, 1],
      ["cart", 0.15, 0.15, 60, 0.5],
      ["barrel", -0.02, 0.85, 0, 0.6],
      ["barrel", 0.1, 0.98, 0, 0.5],
      ["wood", -1.2, 0.55, 70, 0.9],
      ["torch", 0.1, 0.5, 0, 0.5],
    ],
  },
  hamlet: {
    name: "Hamlet",
    of: ["bretonnia", "empire"],
    every: 760,
    room: 2,
    parts: [
      ["cottage", -0.75, 0.3, 25, 0.66],
      ["thatch", 0.55, 0.75, -40, 0.7],
      ["thatch", 0.75, -0.55, 200, 0.66],
      ["shed", -0.2, 1.05, 10, 0.7],
      ["barn", -0.6, -0.85, 150, 0.66, 0, 0.7],
      ["cart", 0.1, 0.1, 130, 0.5],
      ["barrel", -0.1, 0.35, 0, 0.6],
      ["crate", 0.32, -0.05, 20, 0.7],
      ["cabbage", -1.35, -0.2, 0, 0.4],
      ["cabbage", -1.4, -0.5, 40, 0.4],
      ["fence", -1.55, 0.05, 95, 0.9],
      ["fence2", -1.55, -0.6, 88, 0.9],
      ["torch", 0.05, 0.6, 0, 0.55],
    ],
  },
  vineyard: {
    name: "Vineyard",
    of: ["bretonnia"],
    every: 900,
    room: 1.7,
    parts: [
      ...rang("vine", 5, -1, 0.1, 0.42, 0, 0, 0.46),
      ...rang("vine", 5, -1, -0.95, 0.42, 0, 0, 0.46),
      ["thatch", 0.1, 1.15, 5, 0.6],
      ["barrel", 0.6, 0.95, 0, 0.6],
      ["barrel", 0.72, 1.12, 0, 0.6],
      ["cart", -0.6, 1.1, 85, 0.45],
      ["fence", -1.35, -0.2, 90, 1],
      ["fence", -1.35, -0.8, 90, 1],
    ],
  },
  lady: {
    name: "Shrine of the Lady",
    of: ["bretonnia"],
    every: 1500,
    room: 1.1,
    parts: [
      ["lady", 0, 0, 0, 0.8],
      ["torch", -0.42, -0.25, 0, 0.5],
      ["torch", 0.42, -0.25, 0, 0.5],
      ...rond("flowers", 5, 0.62, 0.22, { a: 30 }),
      ["tiles2", 0, -0.35, 20, 0.7],
      ["candle", -0.12, -0.3, 0, 0.5],
      ["candle", 0.1, -0.33, 0, 0.4],
    ],
  },
  woodcutters: {
    name: "Woodcutters",
    of: ["empire", "sylvania", "frozen", "loren"],
    every: 1100,
    room: 1.5,
    parts: [
      ["lumber", -0.3, 0.3, 20, 0.75],
      ["wood", 0.7, 0.5, 10, 1.1],
      ["wood", 0.75, 0.15, 95, 1.1],
      ["wood", 0.3, -0.6, 40, 1.1],
      ["barn", -0.75, -0.7, 160, 0.6],
      ["cart", 0.35, -0.15, 70, 0.5],
      ["crate", -0.15, -0.35, 15, 0.7],
      ["torch", -0.95, 0.05, 0, 0.5],
    ],
  },
  watchtower: {
    name: "Ruined tower",
    of: ["bretonnia", "empire", "sylvania", "mountains", "badlands"],
    every: 1300,
    room: 1.2,
    parts: [
      ["tower", 0, 0, 0, 0.85, 0],
      ["arch", 0.65, 0.1, 80, 0.7],
      ["wall", 0.75, -0.45, 60, 0.55],
      ["wall", -0.6, 0.45, 140, 0.4],
      ["tiles", 0.3, -0.55, 0, 0.7],
      ["tiles", -0.5, -0.35, 70, 0.6],
      ["tiles2", 0.15, 0.6, 20, 0.7],
    ],
  },
  graveyard: {
    name: "Graveyard",
    of: ["sylvania", "empire"],
    every: 700,
    room: 1.5,
    parts: [
      ["crypt", 0, 0.7, 0, 0.75],
      ...rang("grave1", 3, -0.7, -0.05, 0.55, 0.04, 4, 0.5),
      ...rang("grave2", 3, -0.55, -0.5, 0.55, -0.03, -5, 0.5),
      ["grave4", 0.95, -0.2, 14, 0.5],
      ["grave4", -1.05, -0.35, -12, 0.45],
      ["mourner", 0.75, 0.55, 200, 0.6],
      ["fence2", -0.95, -1, 4, 1],
      ["fence", -0.3, -1.02, -3, 1],
      ["fence2", 0.75, -1, 6, 1],
      ["torch", -0.35, 0.35, 0, 0.5],
    ],
  },
  gallows: {
    name: "Gallows",
    of: ["sylvania", "badlands", "empire"],
    every: 1700,
    room: 0.9,
    parts: [
      ["gibbet", 0, 0, 20, 0.8],
      ["gibbet", 0.5, 0.3, 70, 0.7, 0, 0.5],
      ["skulls4", 0.15, -0.35, 0, 0.32],
      ["barrel", -0.4, 0.2, 0, 0.6],
      ["torch", -0.35, -0.35, 0, 0.5],
    ],
  },
  mine: {
    name: "Mine",
    of: ["mountains", "badlands", "naggaroth", "ogre"],
    every: 600,
    room: 1.5,
    parts: [
      ["scaffold", -0.4, 0.45, 0, 1],
      ["scaffold5", 0.25, 0.6, 90, 1],
      ["ladder", -0.4, 0.15, 0, 0.9],
      ["planks", -0.1, 0.5, 0, 0.8, 0.62],
      ["iron", 0.7, 0.15, 10, 0.7],
      ["iron2", 0.95, 0.4, 60, 0.8],
      ["iron2", 0.55, -0.25, 120, 0.5],
      ["gold", -0.95, 0.2, 0, 0.5, 0, 0.5],
      ["cart", 0, -0.35, 100, 0.5],
      ["barrel", -0.7, -0.3, 0, 0.6],
      ["crate", -0.5, -0.45, 25, 0.8],
      ["torch", 0.4, 0.1, 0, 0.55],
    ],
  },
  dwarfwatch: {
    name: "Dwarf watch",
    of: ["mountains"],
    every: 900,
    room: 1.3,
    parts: [
      ["dtower", 0, 0.3, 0, 0.62],
      ["dwall", -0.5, 0.3, 90, 0.5],
      ["dwall", 0.5, 0.3, 90, 0.5],
      ["dstatue", 0.15, -0.45, 180, 0.38],
      ["torch", -0.25, -0.15, 0, 0.55],
      ["torch", 0.55, -0.15, 0, 0.55],
      ["barrel", -0.7, -0.05, 0, 0.55],
      ["barrel", -0.62, -0.22, 0, 0.5],
    ],
  },
  marble: {
    name: "Quarry",
    of: ["mountains", "chaos", "ulthuan", "desert"],
    every: 900,
    room: 1.2,
    parts: [
      ["marble", 0, 0, 10, 0.9],
      ["marble", 0.4, 0.15, 40, 0.7],
      ["marble2", -0.35, 0.3, 80, 0.9],
      ["marble2", 0.15, -0.45, 0, 0.8],
      ["marble", -0.5, -0.2, 65, 0.6],
      ["scaffold", 0.5, 0.7, 20, 0.9],
      ["ladder", -0.1, 0.4, 0, 0.8],
    ],
  },
  hunters: {
    name: "Hunters' camp",
    of: ["frozen", "naggaroth"],
    every: 620,
    room: 1.3,
    parts: [
      ["logs", -0.35, 0.35, 15, 0.8],
      ["furs", 0.5, 0.4, -30, 0.7],
      ["furs", 0.75, -0.1, -70, 0.65],
      ["wood", -0.7, -0.3, 60, 1],
      ["tusk", 0.1, -0.55, 20, 0.6],
      ["cow", 0.35, -0.4, 40, 0.6],
      ["torch", 0.05, 0, 0, 0.6],
      ["crate", -0.25, -0.35, 10, 0.8],
    ],
  },
  ice: {
    name: "Broken ice",
    of: ["frozen", "naggaroth"],
    every: 480,
    room: 1.4,
    parts: [
      ["ice", 0, 0, 0, 0.9, 0.2],
      ["ice4", 0.7, 0.35, 50, 0.8, 0.22],
      ["ice4", -0.6, 0.45, 120, 0.7, 0.2],
      ["ice", 0.35, -0.65, 200, 0.6, 0.16],
      ["icicle", -0.35, -0.3, 0, 0.8],
      ["icicle3", -0.65, -0.05, 70, 0.6],
      ["icicle", 0.4, 0.75, 150, 0.5],
    ],
  },
  circle: {
    name: "Stone circle",
    of: ["loren", "bretonnia", "ulthuan"],
    every: 800,
    room: 1.5,
    parts: [
      ...rond("stone", 7, 1, 0.62),
      ["stone4", 0, 0, 0, 0.7],
      ...rond("mushroom", 5, 0.55, 0.22, { a: 20, p: 0.7 }),
      ["root", 0.3, 0.3, 30, 0.3],
      ["fern", -0.5, 0.7, 0, 0.22],
      ["flowers", 0.7, -0.5, 60, 0.2],
    ],
  },
  hedge: {
    name: "Ring of thorns",
    of: ["loren"],
    every: 520,
    room: 1.6,
    parts: [
      ...rond("spike", 9, 1.15, 0.9),
      ...rond("spike2", 9, 1.3, 0.8, { a: 18 }),
      ["skulls4", 0, 0, 0, 0.35],
      ["root", -0.3, 0.4, 100, 0.32],
      ["mushroom", 0.4, -0.4, 0, 0.3],
      ["mushroom", 0.55, -0.2, 40, 0.22],
      ["torch", 0.15, 0.55, 0, 0.5],
    ],
  },
  altar: {
    name: "Dark altar",
    of: ["chaos", "darklands"],
    every: 620,
    room: 1.5,
    parts: [
      ["monolith", 0, 0, 0, 1],
      ...rond("horn", 5, 0.95, 0.5),
      ["skulls", 0.45, -0.35, 30, 0.36],
      ["skulls4", -0.5, -0.2, 100, 0.36],
      ["skulls", -0.1, 0.55, 200, 0.3],
      ["torch", 0.35, 0.35, 0, 0.6],
      ["torch", -0.4, 0.35, 0, 0.6],
    ],
  },
  skulls: {
    name: "Field of skulls",
    of: ["darklands", "chaos", "badlands"],
    every: 420,
    room: 1.3,
    parts: [
      ["skulls", 0, 0, 0, 0.45],
      ["skulls4", 0.75, 0.2, 60, 0.38],
      ["skulls", -0.6, 0.5, 140, 0.36],
      ["skulls4", -0.35, -0.65, 20, 0.4],
      ["horn3", 0.45, -0.55, 0, 0.7],
      ["spike", 0.2, 0.55, 0, 0.9],
      ["spike2", 0.32, 0.62, 0, 1],
      ["cow", -0.9, -0.1, 70, 0.6],
    ],
  },
  zharr: {
    name: "Slavers of Zharr",
    of: ["darklands"],
    every: 640,
    room: 1.6,
    parts: [
      ["zharr2", -0.4, 0.4, 0, 0.75],
      ["zharr", 0.7, 0.45, -50, 0.75],
      ["zharr", 0.75, -0.45, -110, 0.75],
      ["zstatue", -0.05, -0.35, 180, 0.8],
      ["zfire", 0.2, 0, 0, 1],
      ["barrel", -0.85, -0.25, 0, 0.55],
      ["barrel", -0.72, -0.4, 0, 0.55],
      ["cage", -0.35, -0.8, 20, 0.7],
      ["cage", -0.75, -0.8, 50, 0.7],
      ["pipe", 0.1, 1.05, 90, 0.6],
      ["tank", 0.75, 1.05, 0, 0.8],
    ],
  },
  slavers: {
    name: "Slavers' post",
    of: ["naggaroth"],
    every: 520,
    room: 1.5,
    parts: [
      ["obelisk", 0, 0.5, 0, 0.62],
      ["tent", -0.65, 0.3, 40, 1.3],
      ["tent4", 0.65, 0.25, -30, 1.3],
      ["dcage", -0.3, -0.4, 10, 1],
      ["dcage", 0.15, -0.5, 60, 1],
      ["dbanner", 0.5, -0.25, 0, 0.8],
      ["dfire", -0.05, -0.05, 0, 0.6],
      ...rang("barbs", 5, -0.9, -1, 0.42, 0, 90, 0.9),
    ],
  },
  waystone: {
    name: "Waystone",
    of: ["ulthuan"],
    every: 520,
    room: 1.3,
    parts: [
      ["waystone", 0, 0, 0, 1],
      ...rond("paving", 8, 0.55, 0.7),
      ...rond("paving1", 6, 0.9, 0.6, { a: 15, p: 0.7 }),
      ["candle", 0.25, -0.25, 0, 0.7],
      ["candle", -0.22, -0.28, 0, 0.5],
      ["bench", 0.75, 0.55, 50, 0.8],
      ["flowers", -0.8, 0.6, 0, 0.24],
      ["flowers", 0.8, -0.65, 80, 0.22],
    ],
  },
  elves: {
    name: "Elven garden",
    of: ["ulthuan"],
    every: 760,
    room: 1.4,
    parts: [
      ["hhouse", 0, 0.45, 0, 0.8],
      ["sign", 0.7, -0.3, 20, 0.5],
      ["bench", -0.45, -0.1, 100, 0.8],
      ["bench", 0.4, -0.05, 260, 0.8],
      ...rang("paving", 4, 0, -0.15, 0, -0.32, 0, 0.7),
      ...rang("vine", 3, -1.05, -0.45, 0.32, 0, 0, 0.32),
      ["flowers", 0.65, 0.8, 0, 0.24],
      ["candle", 0.2, 0, 0, 0.6],
    ],
  },
  jungleruin: {
    name: "Ruin in the jungle",
    of: ["lustria", "savannah"],
    every: 300,
    room: 1.7,
    parts: [
      ["pyramid", 0, 0.3, 0, 0.85],
      ["lwall", -0.95, 0.1, 0, 0.7],
      ["lwall2", -0.95, -0.75, 6, 0.6],
      ["lwall", 0.95, 0.35, 178, 0.7, 0, 0.7],
      ["totem", 0.45, -0.6, 180, 0.55],
      ["totem", -0.4, -0.6, 180, 0.55, 0, 0.6],
      ["bed", 0, -1.05, 0, 0.7],
      ["herb", 0.85, -0.8, 0, 0.7],
      ["herb", -0.7, -1.15, 40, 0.7],
      ["fern", 0.7, 1, 0, 0.24],
      ["torch", 0.2, -0.45, 0, 0.55],
    ],
  },
  temple: {
    name: "Forgotten temple",
    of: ["lustria"],
    every: 560,
    room: 1.4,
    parts: [
      ["temple", 0, 0.2, 90, 0.9],
      ["lwall", -0.75, -0.35, 85, 0.6],
      ["lwall2", 0.55, -0.6, 95, 0.6],
      ["bed", 0.7, 0.55, 20, 0.6],
      ["herb1", -0.6, 0.7, 0, 0.6],
      ["fern", -0.95, 0.3, 0, 0.22],
      ["fern", 0.95, -0.1, 60, 0.22],
      ["torch", 0, -0.45, 0, 0.55],
    ],
  },
  herbs: {
    name: "Herb pickers",
    of: ["lustria", "savannah", "loren"],
    every: 460,
    room: 1.1,
    parts: [
      ["hut", -0.35, 0.35, 20, 0.65],
      ["herb", 0.3, 0.2, 0, 0.8],
      ["herb", 0.55, 0.4, 50, 0.7],
      ["herb1", 0.5, -0.05, 0, 0.8],
      ["herb1", 0.2, -0.3, 90, 0.7],
      ["herb", -0.15, -0.35, 0, 0.7],
      ["crate", -0.6, -0.15, 0, 0.8],
      ["torch", 0, 0.05, 0, 0.5],
    ],
  },
  trappers: {
    name: "Trappers",
    of: ["savannah", "ogre"],
    every: 700,
    room: 1.2,
    parts: [
      ["hut", -0.4, 0.3, 0, 0.7],
      ["cage", 0.3, 0.35, 20, 0.9],
      ["cage", 0.6, 0.1, 80, 0.9],
      ["furs", -0.1, -0.45, 160, 0.65],
      ["crate", 0.25, -0.2, 0, 0.8],
      ["barrel", -0.65, -0.25, 0, 0.6],
      ["torch", 0, 0.05, 0, 0.55],
    ],
  },
  oasis: {
    name: "Desert camp",
    of: ["desert"],
    every: 320,
    room: 1.5,
    parts: [
      ["adobe", -0.35, 0.5, 0, 0.95],
      ["adobe5", 0.5, 0.4, -60, 0.9],
      ["adobe", 0.5, -0.55, 160, 0.85, 0, 0.6],
      ["spice", -0.15, -0.05, 0, 0.8],
      ["spice2", 0.05, -0.12, 30, 0.8],
      ["spice", -0.05, -0.28, 70, 0.7],
      ["barrel", -0.8, 0, 0, 0.6],
      ["crate", -0.7, -0.2, 10, 0.8],
      ["cart", -0.35, -0.6, 80, 0.5],
      ["torch", 0.2, 0.1, 0, 0.55],
    ],
  },
  colonnade: {
    name: "Lost colonnade",
    of: ["desert"],
    every: 380,
    room: 1.4,
    parts: [
      ["colonnade", 0, 0.3, 0, 0.95],
      ["stump", -0.75, 0.1, 0, 1],
      ["stump", 0.8, -0.15, 50, 0.9],
      ["fallen", 0.35, -0.4, 30, 0.9],
      ["fallen", -0.45, -0.5, 110, 0.8],
      ["tiles", 0.1, -0.15, 0, 0.6],
      ["skulls4", -0.15, -0.85, 0, 0.25, 0, 0.4],
    ],
  },
  ricefarm: {
    name: "Village of the plains",
    of: ["cathay"],
    every: 260,
    room: 1.6,
    parts: [
      ["farm4", -0.45, 0.5, 10, 1.05],
      ["farm3", 0.45, 0.65, -15, 1.05],
      ["farm1", 0.75, -0.15, 100, 1.05],
      ["farm3", -0.8, -0.35, 80, 1, 0, 0.7],
      ["lanterns", 0, 0.05, 80, 0.75],
      ["lamp", 0.35, -0.5, 0, 0.7],
      ["crate", 0.3, 0.3, 0, 0.8],
      ["barrel", -0.15, 0.2, 0, 0.6],
      ["bamboo", -0.25, -0.75, 90, 0.7],
      ["crop", 0.5, -0.95, 90, 0.32],
      ["crop", 0.5, -1.2, 90, 0.32],
      ["crop", -0.55, -1.15, 90, 0.32],
    ],
  },
  gate: {
    name: "Dragon shrine",
    of: ["cathay"],
    every: 480,
    room: 1.4,
    parts: [
      ["gate", 0, 0, 90, 0.85],
      ["pagoda", 0, 0.75, 0, 0.8, 0.1],
      ["dragon", -0.6, -0.35, 180, 0.6],
      ["dragon", 0.6, -0.35, 180, 0.6],
      ["flags", -0.75, 0.35, 40, 0.9],
      ["flags", 0.75, 0.35, -40, 0.9],
      ["wheel", -0.3, 0.3, 0, 0.8],
      ["wheel", 0.3, 0.3, 0, 0.8],
      ["lamp", 0, -0.6, 0, 0.7],
    ],
  },
  maw: {
    name: "Ogre camp",
    of: ["ogre"],
    every: 520,
    room: 1.8,
    parts: [
      ["maw", 0, 0, 0, 1.3, 0.02],
      ["ogre", -0.95, 0.45, 60, 0.85],
      ["ogre", 0.9, 0.55, -50, 0.85],
      ["tusks", 0, 1, 0, 0.8],
      ["femur", 0.65, -0.7, 0, 0.5],
      ["femur", -0.65, -0.7, 40, 0.5],
      ["cow", 0.2, -0.85, 20, 0.8],
      ["skulls4", -0.2, -0.3, 0, 0.3],
      ["torch", 0.35, -0.25, 0, 0.8],
      ["torch", -0.4, 0.3, 0, 0.8],
    ],
  },
  geysers: {
    name: "Geysers",
    of: ["badlands", "darklands"],
    every: 640,
    room: 1.4,
    parts: [
      ["geyser", 0, 0, 0, 0.55, 0.05],
      ["geyser2", 0.65, 0.25, 40, 0.8],
      ["geyser2", -0.5, 0.4, 110, 0.7],
      ["geyser2", 0.2, -0.6, 200, 0.6],
      ["geyser", -0.7, -0.35, 80, 0.4, 0.05],
    ],
  },
  idol: {
    name: "Orc idol",
    of: ["badlands"],
    every: 620,
    room: 1.6,
    parts: [
      ["idol", 0, 0.2, 180, 0.55],
      ["skulls", -0.65, -0.2, 0, 0.35],
      ["skulls4", 0.65, -0.25, 90, 0.35],
      ...rond("spike", 7, 1.1, 0.9, { a: 40, p: 0.8 }),
      ["cow", 0.15, -0.55, 0, 0.7],
      ["torch", -0.3, -0.45, 0, 0.7],
      ["torch", 0.4, -0.5, 0, 0.7],
      ["mushroom", -0.85, 0.5, 0, 0.35],
    ],
  },
};
export const piece = (k) => K[k] || k;
/** a scene somebody composed with their own hands : the same parts, each object by its whole name. It travels inside the gesture, so a map never depends on the drawer of its author */
export const MODELE = /^rigidmodels\/[a-z0-9_ ./-]{3,180}\.(rigid_model_v2|wsmodel)$/i,
  LARGE = 150;
export function sceneLue(q) {
  const faux = (t) => {
    throw Error(t);
  };
  if (!q || typeof q !== "object" || !Array.isArray(q.parts) || !q.parts.length) faux("This is not a scene");
  if (q.parts.length > LARGE) faux(`A scene holds ${LARGE} objects at most`);
  const nb = (v, a, z) => Number.isFinite(v) && v >= a && v <= z,
    r = (v) => Math.round(v * 1e3) / 1e3;
  const parts = q.parts.map((p) => {
    if (
      !Array.isArray(p) ||
      typeof p[0] !== "string" ||
      !MODELE.test(p[0]) ||
      p[0].includes("..") ||
      !nb(p[1], -40, 40) ||
      !nb(p[2], -40, 40) ||
      !nb(p[3], -720, 720) ||
      ![p[4]].flat().every((v) => nb(v, 0.02, 20)) ||
      (Array.isArray(p[4]) && p[4].length !== 3) ||
      !nb(p[5] ?? 0, -5, 8)
    )
      faux("One of the objects of this scene cannot be read");
    return [p[0], r(p[1]), r(p[2]), r(p[3]), Array.isArray(p[4]) ? p[4].map(r) : r(p[4]), r(p[5] ?? 0)];
  });
  return {
    name:
      String(q.name || "")
        .replace(/[\u0000-\u001f<>]/g, " ")
        .trim()
        .slice(0, 40) || "My scene",
    room: r(Math.max(0.4, ...parts.map((p) => Math.hypot(p[1], p[2]) + 0.3))),
    parts,
  };
}
/** what is selected on the map, as a scene : where each stands from their middle, how it is turned and how large */
export function sceneDe(c, ids, name) {
  const L = [...ids]
    .map((id) => c.inst.get(id))
    .filter((i) => i && !i.fixe && !i.ville && i.s !== "mont" && MODELE.test(i.m));
  if (L.length < 2) throw Error("Select two objects or more: Shift and click");
  const x = L.reduce((s, i) => s + i.p[0], 0) / L.length,
    z = L.reduce((s, i) => s + i.p[2], 0) / L.length;
  return sceneLue({
    name,
    parts: L.map((i) => {
      const t = tenueDe(c, i),
        e = t.size,
        un = e.every((v) => Math.abs(v - e[0]) < 1e-3);
      return [
        i.m,
        i.p[0] - x,
        i.p[2] - z,
        t.rot[1],
        un ? e[0] : e,
        t.hold === "fixed" ? i.p[1] - c.haut(i.p[0], i.p[2]) : t.lift || 0,
      ];
    }),
  });
}
const lue = (k) => (typeof k === "string" ? SCENES[k] : k);
/** the pieces a list of scenes asks for */
export const piecesDe = (L) => [...new Set(L.flatMap((k) => lue(k).parts.map((p) => piece(p[0]))))];
export const scenesDe = (land) => Object.keys(SCENES).filter((k) => SCENES[k].of.includes(land));
/** the pieces of a scene, where they would stand : for the ghost under the hand */
export const ombreDe = (k, x, z, cap, size = 1) => {
  const C = Math.cos((cap * Math.PI) / 180),
    s = Math.sin((cap * Math.PI) / 180);
  return lue(k).parts.map(([q, a, b, t, e, dy = 0]) => ({
    m: piece(q),
    x: x + (a * C + b * s) * size,
    z: z + (b * C - a * s) * size,
    cap: t + cap,
    e: Array.isArray(e) ? e.map((v) => v * size) : e * size,
    dy: dy * size,
  }));
};
/** a scene set down by hand. The trees make room for it, and it moves as one afterwards */
export function placeScene(c, op) {
  const q = op.parts ? sceneLue({ name: op.title, parts: op.parts }) : SCENES[op.scene];
  if (!q) throw Error(`There is no scene called "${op.scene}". There are: ${Object.keys(SCENES).join(", ")}`);
  if (c.sc.royaume) throw Error("Objects belong to a region: open one in detail first");
  if (!q.parts.some((p) => c.sc.modeles[piece(p[0])]))
    throw Error("The pieces of this scene come from the game. Show where it is: Help, then Tools and folders");
  const e = op.size || 1;
  if (!pose(c, q, op.x, op.z, op.yaw || 0, hasard(op.id), { vie: 0, tout: true, size: e, group: op.id + "g" }))
    throw Error("Nothing of it can stand here");
  c.coupe((x, z) => (x - op.x) ** 2 + (z - op.z) ** 2 < (q.room * 0.9 * e) ** 2);
}
/** stands a scene at a place. Every piece finds the ground under itself, and the ones that would stand in water, on a road or on a town are left out. Gives back how many stand */
export function pose(c, k, x, z, cap, g, { vie = 0.1, plus = {}, size = 1, group, tout = false } = {}) {
  const C = Math.cos((cap * Math.PI) / 180),
    s = Math.sin((cap * Math.PI) / 180),
    eau = [c.cl.riviere, c.cl.riviere_infranchissable, c.cl.fleuve_navigable, c.cl.lac, c.cl.mer];
  let n = 0;
  for (const [q, a, b, t, e, dy = 0, p = 1] of lue(k).parts) {
    const u = g(),
      v = g(),
      w = g();
    if (!c.sc.modeles[piece(q)] || (!tout && g() > p)) continue;
    const A = (a + vie * (u - 0.5)) * size,
      B = (b + vie * (v - 0.5)) * size,
      X = x + A * C + B * s,
      Z = z - A * s + B * C;
    if (X < 0.3 || Z < 0.3 || X > c.LX - 0.3 || Z > c.LZ - 0.3 || c.val("R", X, Z) || eau.includes(c.val("T", X, Z)))
      continue;
    const i = c.pose(
      piece(q),
      X,
      Z,
      t + cap + 80 * vie * (w - 0.5),
      Array.isArray(e) ? e.map((v) => v * size) : e * size * (1 + 0.8 * vie * (w - 0.5)),
      "objet",
      { dy: dy * size, ...plus },
    );
    if (i) {
      n++;
      if (group) i.t = { ...tenueDe(c, i), group };
    }
  }
  return n;
}
/** sows the scenes of a land under the brush : m keeps what this stroke has already tried. Flat and open ground only, near nothing that matters */
export function semeScenes(c, op, m, land, x, z, R, la, dens) {
  const L = (m.scenes ??= scenesDe(land).filter((k) => SCENES[k].parts.some((p) => c.sc.modeles[K[p[0]]])));
  if (!L.length) return;
  const un = L.reduce((s, k) => s + 1 / SCENES[k].every, 0) * dens,
    q = borne(Math.sqrt((c.UX * c.UZ) / un) * 0.8, 3.6, 14),
    sur = (q * q * un) / (c.UX * c.UZ),
    D = (m.places ??= []),
    M = [...c.inst.values()]
      .filter((i) => i.s === "mont" && Math.hypot(i.p[0] - x, i.p[2] - z) < R + 14)
      .map((i) => [i.p[0], i.p[2], c.rayon(i) * 0.85]),
    vus = (m.lots ??= new Set());
  for (let j = Math.floor((z - R) / q); j <= (z + R) / q; j++)
    for (let i = Math.floor((x - R) / q); i <= (x + R) / q; i++) {
      const n = i + "," + j;
      if (vus.has(n)) continue;
      const g = hasard(op.id + "/" + n),
        X = (i + 0.15 + 0.7 * g()) * q,
        Z = (j + 0.15 + 0.7 * g()) * q;
      if (!la(X, Z)) continue;
      vus.add(n);
      if (X < 2 || Z < 2 || X > c.LX - 2 || Z > c.LZ - 2 || g() > sur * (bruit(X / 9, Z / 9, 991) > 0 ? 1.35 : 0.65))
        continue;
      let t = (g() / dens) * un,
        k = L[0];
      for (const w of L)
        if ((t -= 1 / SCENES[w].every) <= 0) {
          k = w;
          break;
        }
      const r = SCENES[k].room,
        cap = g() * 360;
      let bon = true;
      for (let a = 0; a < 8 && bon; a++) {
        const b = a * 0.785,
          U = X + r * 0.8 * Math.cos(b),
          O = Z + r * 0.8 * Math.sin(b);
        bon =
          Math.abs(c.haut(U, O) - c.haut(X, Z)) < r * 0.3 &&
          !m.eau.has(c.val("T", U, O)) &&
          !m.clos.has(c.val("T", U, O)) &&
          !c.val("R", X + (r + 0.5) * Math.cos(b), Z + (r + 0.5) * Math.sin(b));
      }
      if (
        !bon ||
        m.clos.has(c.val("T", X, Z)) ||
        c.villes.some((v) => Math.hypot(v.x - X, v.z - Z) < 4.2 + r) ||
        D.some((p) => Math.hypot(p[0] - X, p[1] - Z) < p[2] + r + 0.6) ||
        M.some((p) => Math.hypot(p[0] - X, p[1] - Z) < p[2] + r)
      )
        continue;
      if (!pose(c, k, X, Z, cap, g, { plus: { bio: 1 }, group: op.id + "/" + n })) continue;
      D.push([X, Z, r]);
      c.coupe((a, b) => (a - X) ** 2 + (b - Z) ** 2 < (r * 0.92) ** 2);
      for (const s of [...c.inst.values()])
        if (s.bio === 2 && Math.hypot(s.p[0] - X, s.p[2] - Z) < r * 0.9) c.ote(s.id);
    }
}
