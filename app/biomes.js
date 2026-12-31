// biomes.js - the lands of the game, painted whole : the ground, the woods, the rocks, the mountains and the snow of a land come with one brush.
// Every share below was measured on the Immortal Empires (30.12.2026) : what lies on the ground of each land, what stands there for a thousand hexes, how large, and how deep it is sunk. Each land is the sum of all the regions of its people and of its climate.
// flat, under, steep : [ground, share] of the open ground, under the trees, and where the land climbs. woods : [kind of trees, share of the land they cover, how thick]. mountains : [model, how often, smallest, largest]. scatter : [model, for a thousand hexes, smallest, largest, how far it goes into the ground].
// sow : [low plants, how many for one hex of open ground] : it is them that make the ground of the game look lived in.
// things : all that the game shows there for a thousand hexes, its camps and its ruins too. light, climate : what a whole region takes with it.
import { borne, bruit, capSeul, hasard, lisse } from "./noyau.js";
import { BOIS, semisDuBois } from "./bois.js";
import { eclaireTerres } from "./ciels.js";
import { couche, marqueSol } from "./rules.js";
import { tacheter } from "./sols.js";
import { piecesDe, scenesDe, semeScenes } from "./scenes.js";
export const BIOMES = {
  bretonnia: {
    name: "Bretonnia",
    group: "old",
    light: "meadow",
    climate: "plains",
    snow: 0,
    things: 104,
    flat: [
      ["grass_dry2", 24.9],
      ["grass_dry0", 21.6],
      ["grass_dry1", 16.0],
      ["grass_flowers2", 15.7],
      ["grass_flowers0", 5.0],
      ["underlay_forest_flowers0", 2.8],
    ],
    steep: [
      ["scree_flowers2", 4],
      ["scree_flowers3", 2],
      ["grass_dry2", 2],
    ],
    woods: [["lowland", 0.2, 1]],
    mountains: [
      ["mountains/empire/empire_mountain_09.wsmodel", 37, 1.0, 1.0],
      ["mountains/empire/empire_mountain_07.wsmodel", 22, 1.0, 1.0],
      ["mountains/empire/empire_mountain_04.wsmodel", 20, 1.0, 1.0],
      ["mountains/empire/empire_mountain_02.wsmodel", 19, 1.0, 1.0],
      ["mountains/empire/empire_mountain_08.wsmodel", 17, 1.0, 1.0],
      ["mountains/empire/empire_mountain_05.wsmodel", 17, 1.0, 1.0],
      ["mountains/empire/empire_mountain_03.wsmodel", 13, 1.0, 1.0],
    ],
    scatter: [
      ["gen_rocks/gen_rock_03.rigid_model_v2", 3.1, 0.7, 1.02, -0.02],
      ["rocks/wef_stone_03.rigid_model_v2", 2.72, 0.51, 0.62, 0],
      ["gen_rocks/gen_rock_01.rigid_model_v2", 1.55, 0.81, 1.0, -0.05],
      ["gen_rocks/gen_rock_02.rigid_model_v2", 1.32, 0.51, 1.0, 0],
      ["rocks/wef_stone_04.rigid_model_v2", 0.85, 0.62, 0.8, 0],
      ["rocks/wef_waystone04.wsmodel", 0.16, 0.37, 0.42, 0],
      ["gen_rockfall/dkl_rockfall_04.wsmodel", 0.55, 0.9, 0.9, -0.52],
      ["rigidmodels/campaign/resources/marble/marble_rockfall_02.rigid_model_v2", 0.55, 1.0, 1.0, -0.31],
      ["gen_bones/gen_bone_skull_human_01.rigid_model_v2", 0.1, 0.61, 0.61, 0],
    ],
    under: [
      ["underlay_forest0", 67.1],
      ["grass_flowers2", 8.2],
      ["underlay_forest_flowers0", 5.6],
      ["grass_dry1", 5.0],
      ["grass_flowers0", 4.5],
    ],
    sow: [["meadow", 0.85]],
  },
  empire: {
    name: "The Empire",
    group: "old",
    light: "silver",
    climate: "empire",
    snow: 0,
    things: 143,
    flat: [
      ["underlay_forest0", 22],
      ["grass_wet2", 16.9],
      ["grass_wet1", 14.7],
      ["grass_wet0", 12.2],
      ["mud_wet1", 4.1],
      ["scree_mountain3", 3.9],
      ["marsh0", 3.2],
    ],
    steep: [
      ["scree_mountain3", 4],
      ["scree_mountain1", 2],
      ["grass_dry0", 2],
    ],
    woods: [["lowland", 0.5, 1.25]],
    mountains: [
      ["mountains/empire/empire_mountain_09.wsmodel", 37, 1.0, 1.0],
      ["mountains/empire/empire_mountain_07.wsmodel", 22, 1.0, 1.0],
      ["mountains/empire/empire_mountain_04.wsmodel", 20, 1.0, 1.0],
      ["mountains/empire/empire_mountain_02.wsmodel", 19, 1.0, 1.0],
      ["mountains/empire/empire_mountain_08.wsmodel", 17, 1.0, 1.0],
      ["mountains/empire/empire_mountain_05.wsmodel", 17, 1.0, 1.0],
      ["mountains/empire/empire_mountain_03.wsmodel", 13, 1.0, 1.0],
    ],
    scatter: [
      ["gen_rocks/gen_rock_01.rigid_model_v2", 3.75, 0.63, 1.0, -0.05],
      ["gen_rocks/gen_rock_03.rigid_model_v2", 2.9, 0.85, 1.02, -0.02],
      ["gen_rocks/gen_rock_02.rigid_model_v2", 2.3, 0.83, 1.0, 0],
      ["rocks/wef_stone_03.rigid_model_v2", 0.74, 0.51, 0.56, 0],
      ["gen_rocks/gen_small_rocks_2.rigid_model_v2", 0.43, 0.4, 0.42, -0.15],
      ["gen_rocks/gen_small_rocks_3.rigid_model_v2", 0.28, 0.42, 0.42, -0.06],
      ["gen_rockfall/gen_rockfall_03.rigid_model_v2", 4.99, 1.0, 2.07, -0.13],
      ["gen_rockfall/gen_rockfall_04.rigid_model_v2", 1.11, 1.73, 2.07, -0.14],
      ["gen_bones/gen_bone_skull_human_01.rigid_model_v2", 0.55, 0.25, 0.25, 0],
      ["gen_bones/gen_bone_ribs_02.rigid_model_v2", 0.45, 1.0, 1.0, -0.08],
    ],
    under: [
      ["underlay_forest0", 22],
      ["scree_mountain3", 32.8],
      ["scree_mountain2", 7.5],
      ["grass_wet0", 2.7],
      ["mud_wet1", 2.1],
    ],
    sow: [
      ["meadow", 0.66],
      ["marshgrass", 0.08],
    ],
  },
  mountains: {
    name: "High mountains",
    group: "old",
    light: "steel",
    climate: "mountain",
    snow: 0.35,
    things: 131,
    flat: [
      ["underlay_forest0", 19.6],
      ["grass_dry0", 11.8],
      ["scree_mountain2", 5.8],
      ["scree_mountain3", 4.9],
      ["mud_dry1", 3.3],
      ["mud_lava3", 2.3],
      ["grass_tundra3", 2.3],
      ["sand_rocky3", 2.2],
      ["mud_dry2", 2.2],
    ],
    steep: [
      ["scree_mountain2", 19.1],
      ["scree_mountain3", 14.6],
      ["underlay_forest0", 14.5],
      ["grass_dry0", 4.1],
      ["mud_dry1", 3.9],
    ],
    woods: [["auto", 0.28, 1]],
    mountains: [
      ["mountains/empire/empire_mountain_09.wsmodel", 37, 1.0, 1.0],
      ["mountains/empire/empire_mountain_07.wsmodel", 22, 1.0, 1.0],
      ["mountains/empire/empire_mountain_04.wsmodel", 20, 1.0, 1.0],
      ["mountains/empire/empire_mountain_02.wsmodel", 19, 1.0, 1.0],
      ["mountains/empire/empire_mountain_08.wsmodel", 17, 1.0, 1.0],
      ["mountains/empire/empire_mountain_05.wsmodel", 17, 1.0, 1.0],
      ["mountains/empire/empire_mountain_03.wsmodel", 13, 1.0, 1.0],
    ],
    scatter: [
      ["gen_rocks/gen_rock_03.rigid_model_v2", 4.05, 1.0, 1.02, -0.02],
      ["gen_rocks/gen_rock_01.rigid_model_v2", 3.44, 1.0, 1.02, -0.05],
      ["rocks/wef_stone_03.rigid_model_v2", 1.43, 0.51, 0.7, 0],
      ["gen_rocks/gen_rock_02.rigid_model_v2", 0.93, 1.0, 1.0, 0],
      ["rocks/wef_stone_04.rigid_model_v2", 0.69, 0.62, 0.8, 0],
      ["gen_rocks/lzd_rock_pillar_01.rigid_model_v2", 0.46, 0.6, 0.6, -0.6],
      ["gen_rockfall/gen_rockfall_03.rigid_model_v2", 1.63, 0.9, 1.73, -0.13],
      ["gen_rockfall/gen_rockfall_04.rigid_model_v2", 1.07, 0.67, 1.0, -0.14],
      ["rigidmodels/campaign/settlements/ogrekingdom/ogr_bone_femur.rigid_model_v2", 0.57, 1.0, 1.0, -0.24],
      ["gen_bones/gen_bone_ribs_02.rigid_model_v2", 0.53, 1.0, 1.44, -0.08],
    ],
    under: [
      ["underlay_forest0", 22],
      ["scree_mountain2", 10.0],
      ["grass_dry0", 9.6],
      ["scree_mountain3", 5.8],
      ["grass_wet0", 2.1],
    ],
    sow: [
      ["meadow", 0.1],
      ["drygrass", 0.06],
      ["snowgrass", 0.05],
    ],
  },
  frozen: {
    name: "Kislev and Norsca",
    group: "old",
    light: "snow",
    climate: "snow",
    snow: 0.85,
    things: 137,
    flat: [
      ["grass_tundra3", 21.2],
      ["mud_lava3", 14.3],
      ["scree_mountain2", 11.7],
      ["sand_rocky1", 8.7],
      ["grass_tundra1", 6.8],
      ["grass_tundra0", 6.5],
      ["grass_tundra2", 5.8],
      ["sand_rocky0", 5.6],
      ["grass_dry0", 3.1],
    ],
    steep: [
      ["scree_mountain2", 49.6],
      ["mud_lava3", 26.8],
      ["grass_tundra3", 10.5],
      ["sand_rocky0", 2.7],
      ["scree_chaos1", 2.5],
    ],
    woods: [["snow", 0.34, 1]],
    mountains: [
      ["mountains/empire/empire_mountain_09.wsmodel", 28, 1.0, 1.0],
      ["mountains/empire/empire_mountain_07.wsmodel", 15, 1.0, 1.0],
      ["mountains/empire/empire_mountain_08.wsmodel", 12, 1.0, 1.0],
      ["mountains/empire/empire_mountain_06.wsmodel", 6, 1.0, 1.0],
      ["mountains/norsca/norsca_mountain_03.wsmodel", 6, 1.0, 1.0],
      ["mountains/norsca/norsca_mountain_01.wsmodel", 3, 0.7, 1.0],
    ],
    scatter: [
      ["gen_rocks/gen_rock_03.rigid_model_v2", 4.87, 0.62, 1.0, -0.02],
      ["gen_rocks/gen_rock_01.rigid_model_v2", 2.86, 0.96, 1.0, -0.05],
      ["gen_rocks/gen_rock_02.rigid_model_v2", 1.69, 1.0, 1.0, 0],
      ["skull_rocks/damaged_rock_jaw_03.rigid_model_v2", 0.17, 0.45, 0.5, 0],
      ["gen_rocks/grn_sharp_rock_01.wsmodel", 0.17, 1.0, 1.0, -0.6],
      ["gen_rocks/def_rock_03.wsmodel", 0.14, 1.0, 1.0, 0],
      ["gen_rockfall/gen_rockfall_03.rigid_model_v2", 2.04, 1.73, 2.49, -0.13],
      ["rigidmodels/campaign/resources/marble/marble_rockfall_04.rigid_model_v2", 0.66, 0.9, 1.0, -0.13],
      ["gen_bones/gen_bone_ribs_02.rigid_model_v2", 0.89, 1.0, 1.2, -0.08],
      ["gen_bones/gen_dragon_bone_ribs_02.rigid_model_v2", 0.25, 0.78, 1.2, -0.15],
    ],
    under: [
      ["mud_lava3", 27.0],
      ["scree_mountain2", 16.0],
      ["grass_tundra3", 15.5],
      ["underlay_forest0", 9.2],
      ["sand_rocky1", 8.6],
    ],
    sow: [["snowgrass", 0.3]],
  },
  loren: {
    name: "Athel Loren",
    group: "old",
    light: "deepwood",
    climate: "forest",
    snow: 0,
    things: 245,
    flat: [
      ["underlay_forest_flowers0", 17.4],
      ["underlay_forest0", 11.1],
      ["grass_dry0", 6.6],
      ["grass_dry2", 6.3],
      ["underlay_forest_flowers1", 5.4],
      ["jungle0", 5.2],
      ["scree_mountain3", 4.3],
      ["grass_wet2", 4.0],
      ["grass_flowers2", 4.0],
    ],
    steep: [
      ["scree_mountain2", 27.9],
      ["mud_lava3", 23.5],
      ["mud_wet3", 12.6],
      ["mud_lava_ash0", 6.9],
      ["scree_mountain1", 6.5],
    ],
    woods: [["lowland", 0.52, 1.3]],
    mountains: [
      ["mountains/empire/empire_mountain_09.wsmodel", 37, 1.0, 1.0],
      ["mountains/empire/empire_mountain_07.wsmodel", 22, 1.0, 1.0],
      ["mountains/empire/empire_mountain_04.wsmodel", 20, 1.0, 1.0],
      ["mountains/empire/empire_mountain_02.wsmodel", 19, 1.0, 1.0],
      ["mountains/empire/empire_mountain_08.wsmodel", 17, 1.0, 1.0],
      ["mountains/empire/empire_mountain_05.wsmodel", 17, 1.0, 1.0],
      ["mountains/empire/empire_mountain_03.wsmodel", 13, 1.0, 1.0],
    ],
    scatter: [
      ["rocks/wef_stone_04.rigid_model_v2", 24.84, 0.66, 0.8, 0],
      ["rocks/wef_stone_03.rigid_model_v2", 23.08, 0.64, 0.8, 0],
      ["gen_rocks/gen_rock_01.rigid_model_v2", 6.21, 0.44, 1.0, -0.05],
      ["gen_rocks/gen_rock_03.rigid_model_v2", 5.4, 0.45, 1.0, -0.02],
      ["rocks/wef_stone_02.rigid_model_v2", 3.24, 0.6, 0.6, 0],
      ["gen_rocks/gen_rock_02.rigid_model_v2", 2.43, 0.41, 1.0, 0],
      ["gen_rockfall/def_rockfall_01.wsmodel", 1.33, 1.0, 1.0, 0],
      ["gen_rockfall/gen_rockfall_03.rigid_model_v2", 1.07, 0.29, 0.29, -0.13],
      ["gen_bones/gen_dragon_bone_skull.rigid_model_v2", 0.44, 0.58, 0.69, 0],
      ["gen_bones/gen_dragon_bone_ribs_02.rigid_model_v2", 0.44, 0.63, 1.73, -0.15],
    ],
    under: [
      ["underlay_forest_flowers0", 17.6],
      ["jungle0", 12.0],
      ["scree_mountain3", 10.8],
      ["underlay_forest_flowers1", 9.6],
      ["underlay_forest0", 9.3],
    ],
    sow: [["meadow", 0.62]],
  },
  sylvania: {
    name: "Sylvania",
    group: "cursed",
    light: "marsh",
    climate: "vampiric",
    snow: 0,
    things: 204,
    flat: [
      ["underlay_forest0", 22],
      ["grass_wet0", 14.7],
      ["scree_mountain2", 11.6],
      ["marsh3", 7.0],
      ["grass_wet2", 6.7],
      ["grass_wet1", 6.2],
      ["mud_wet1", 4.6],
      ["marsh2", 3.5],
      ["marsh0", 3.5],
    ],
    steep: [
      ["scree_mountain2", 37.0],
      ["scree_mountain3", 29.6],
      ["grass_wet1", 7.4],
      ["marsh3", 6.2],
      ["underlay_forest0", 3.7],
    ],
    woods: [
      ["lowland", 0.35, 1.1],
      ["dead", 0.1, 1],
    ],
    mountains: [
      ["mountains/empire/empire_mountain_09.wsmodel", 37, 1.0, 1.0],
      ["mountains/empire/empire_mountain_07.wsmodel", 22, 1.0, 1.0],
      ["mountains/empire/empire_mountain_04.wsmodel", 20, 1.0, 1.0],
      ["mountains/empire/empire_mountain_02.wsmodel", 19, 1.0, 1.0],
      ["mountains/empire/empire_mountain_08.wsmodel", 17, 1.0, 1.0],
      ["mountains/empire/empire_mountain_05.wsmodel", 17, 1.0, 1.0],
      ["mountains/empire/empire_mountain_03.wsmodel", 13, 1.0, 1.0],
    ],
    scatter: [
      ["rocks/wef_stone_03.rigid_model_v2", 10.71, 0.51, 0.56, 0],
      ["gen_rocks/gen_rock_03.rigid_model_v2", 9.07, 0.74, 1.02, -0.02],
      ["gen_rocks/gen_rock_01.rigid_model_v2", 2.47, 0.6, 1.0, -0.05],
      ["gen_rocks/gen_rock_02.rigid_model_v2", 1.24, 0.6, 1.0, 0],
      ["gen_rocks/gen_small_rocks_2.rigid_model_v2", 0.21, 0.33, 0.33, -0.15],
      ["skull_rocks/damaged_rock_jaw_03.rigid_model_v2", 0.21, 0.33, 0.33, 0],
      ["gen_rockfall/gen_rockfall_03.rigid_model_v2", 1.62, 1.2, 1.73, -0.13],
      ["gen_rockfall/gen_rockfall_01.rigid_model_v2", 1.08, 1.73, 2.07, -0.18],
      ["gen_bones/gen_bone_ribs_02.rigid_model_v2", 1.86, 1.0, 1.0, -0.08],
      ["gen_bones/gen_dragon_bone_spine.rigid_model_v2", 0.5, 0.69, 0.69, -0.02],
    ],
    under: [
      ["underlay_forest0", 22],
      ["scree_mountain3", 29.3],
      ["scree_mountain2", 17.8],
      ["grass_wet0", 6.6],
      ["marsh0", 2.9],
    ],
    sow: [
      ["meadow", 0.55],
      ["marshgrass", 0.12],
    ],
  },
  badlands: {
    name: "Badlands",
    group: "cursed",
    light: "desert",
    climate: "wasteland",
    snow: 0,
    things: 111,
    flat: [
      ["wasteland_badlands1", 20.9],
      ["wasteland_badlands2", 13.1],
      ["wasteland_badlands0", 13.0],
      ["wasteland_badlands3", 11.8],
      ["mud_dry2", 6.2],
      ["mud_dry3", 5.1],
      ["mud_dry1", 5.0],
      ["sand_rocky3", 4.3],
      ["sand_rocky0", 3.3],
    ],
    steep: [
      ["sand_rocky0", 16.6],
      ["mud_lava_ash1", 13.6],
      ["wasteland_badlands2", 10.8],
      ["wasteland_badlands3", 9.5],
      ["sand_rocky3", 9.1],
    ],
    woods: [["badlands", 0.26, 1]],
    mountains: [
      ["mountains/chd/chd_mountain_6.wsmodel", 11, 0.74, 1.0],
      ["mountains/darklands/dkl_mountain_6.wsmodel", 9, 1.0, 1.0],
      ["mountains/darklands/dkl_mountain_2.wsmodel", 7, 1.0, 1.0],
      ["mountains/badlands/badlands_mountain_06.wsmodel", 3, 0.93, 1.0],
      ["mountains/darklands/dkl_mountain_pit_2.rigid_model_v2", 2, 1.0, 1.0],
      ["mountains/badlands/badlands_mountain_03.wsmodel", 2, 0.97, 1.0],
      ["mountains/chd/chd_mountain_5.wsmodel", 2, 0.73, 0.73],
    ],
    scatter: [
      ["gen_rocks/dkl_rock_02.rigid_model_v2", 1.27, 1.0, 1.0, -0.48],
      ["gen_rocks/dkl_rock_01.rigid_model_v2", 1.11, 1.0, 1.0, -0.6],
      ["rocks/wef_stone_03.rigid_model_v2", 0.85, 0.51, 0.56, 0],
      ["gen_rocks/gen_rock_03.rigid_model_v2", 0.55, 1.0, 1.02, -0.02],
      ["gen_rocks/gen_rock_01.rigid_model_v2", 0.46, 1.0, 1.0, -0.05],
      ["gen_rocks/gen_rock_02.rigid_model_v2", 0.16, 1.0, 1.31, 0],
      ["gen_rockfall/dkl_rockfall_03.wsmodel", 2.68, 1.0, 1.0, -0.07],
      ["gen_rockfall/dkl_rockfall_02.wsmodel", 1.42, 1.0, 1.0, -0.2],
      ["gen_bones/gen_bone_ribs_02.rigid_model_v2", 2.18, 1.0, 1.0, -0.08],
      ["gen_bones/gen_tusk_single_01.rigid_model_v2", 1.62, 0.69, 0.78, 0],
    ],
    under: [
      ["underlay_forest0", 13.8],
      ["sand_rocky0", 10.4],
      ["wasteland_badlands0", 7.9],
      ["grass_dry2", 7.5],
      ["wasteland_badlands3", 6.5],
    ],
    sow: [["drygrass", 0.36]],
  },
  darklands: {
    name: "Dark Lands",
    group: "cursed",
    light: "embers",
    climate: "wasteland",
    snow: 0,
    things: 290,
    flat: [
      ["sand_rocky0", 16.2],
      ["mud_dry2", 16.1],
      ["sand_rocky3", 13.5],
      ["mud_dry3", 12.7],
      ["mud_dry1", 10.6],
      ["mud_dry0", 4.6],
      ["mud_lava_ash0", 4.3],
      ["mud_lava3", 2.9],
      ["mud_lava_ash1", 2.7],
    ],
    steep: [
      ["mud_lava3", 29.9],
      ["sand_rocky0", 25.9],
      ["mud_lava0", 9.0],
      ["mud_dry1", 4.9],
      ["wasteland_chaos0", 4.5],
    ],
    woods: [
      ["burnt", 0.2, 1],
      ["dead", 0.08, 1],
    ],
    mountains: [
      ["mountains/chd/chd_mountain_6.wsmodel", 9, 0.84, 0.84],
      ["mountains/chd/chd_mountain_4.wsmodel", 4, 0.84, 1.0],
      ["mountains/chd/chd_mountain_5.wsmodel", 4, 0.84, 0.84],
      ["mountains/chd/chd_mountain_3.wsmodel", 3, 0.84, 0.84],
      ["mountains/chd/chd_mountain_2.wsmodel", 3, 1.0, 1.0],
      ["mountains/chs/chs_mountain_03.wsmodel", 2, 1.0, 1.0],
      ["mountains/chs/chs_mountain_02.wsmodel", 2, 1.0, 1.0],
    ],
    scatter: [
      ["gen_rocks/gen_rock_03.rigid_model_v2", 3.56, 1.02, 1.06, -0.02],
      ["gen_rocks/gen_rock_01.rigid_model_v2", 2.81, 1.0, 1.0, -0.05],
      ["gen_rocks/dkl_rock_01.rigid_model_v2", 2.33, 1.0, 1.0, -0.6],
      ["gen_rocks/dkl_rock_02.rigid_model_v2", 1.92, 1.0, 1.0, -0.48],
      ["rocks/wef_stone_03.rigid_model_v2", 1.78, 0.51, 0.56, 0],
      ["gen_rocks/gen_rock_02.rigid_model_v2", 1.3, 1.0, 1.0, 0],
      ["gen_rockfall/dkl_rockfall_03.wsmodel", 3.89, 1.0, 1.0, -0.07],
      ["gen_rockfall/dkl_rockfall_02.wsmodel", 2.71, 1.0, 1.0, -0.2],
      ["gen_bones/gen_bone_ribs_02.rigid_model_v2", 1.45, 1.0, 1.0, -0.08],
      ["gen_bones/gen_dragon_bone_ribs_02.rigid_model_v2", 0.58, 1.0, 1.0, -0.15],
    ],
    under: [
      ["sand_rocky0", 25.3],
      ["sand_rocky1", 12.6],
      ["scree_mountain3", 10.7],
      ["sand_rocky3", 10.1],
      ["scree_mountain2", 8.2],
    ],
    sow: [["burntgrass", 0.19]],
  },
  chaos: {
    name: "Chaos Wastes",
    group: "cursed",
    light: "embers",
    climate: "chaos",
    snow: 0,
    things: 93,
    flat: [
      ["wasteland_chaos0", 14.6],
      ["wasteland_chaos1", 11.2],
      ["sand_rocky0", 10.3],
      ["mud_lava3", 9.6],
      ["wasteland_chaos2", 9.1],
      ["sand_rocky1", 7.5],
      ["scree_chaos2", 6.5],
      ["mud_wet0", 5.9],
      ["scree_mountain3", 3.7],
    ],
    steep: [
      ["mud_lava3", 16.6],
      ["wasteland_chaos0", 15.0],
      ["scree_chaos2", 12.1],
      ["scree_mountain3", 11.4],
      ["scree_chaos1", 10.7],
    ],
    woods: [["chaos", 0.32, 1]],
    mountains: [
      ["mountains/chs/chs_mountain_05.wsmodel", 18, 1.0, 1.0],
      ["mountains/norsca/norsca_mountain_08.wsmodel", 16, 0.94, 1.0],
      ["mountains/chs/chs_mountain_02.wsmodel", 13, 1.0, 1.0],
      ["mountains/norsca/norsca_mountain_02.wsmodel", 11, 0.96, 1.0],
      ["mountains/chs/chs_mountain_01.wsmodel", 10, 1.0, 1.0],
      ["mountains/chs/chs_mountain_07.wsmodel", 9, 1.0, 1.0],
      ["mountains/norsca/norsca_mountain_04.wsmodel", 7, 1.0, 1.0],
    ],
    scatter: [
      ["gen_rocks/gen_rock_03.rigid_model_v2", 3.48, 1.0, 1.02, -0.02],
      ["gen_rocks/gen_rock_01.rigid_model_v2", 2.95, 1.0, 1.0, -0.05],
      ["gen_rocks/gen_rock_02.rigid_model_v2", 1.03, 1.0, 1.0, 0],
      ["gen_rocks/grn_sharp_rock_01.wsmodel", 0.13, 1.0, 1.0, -0.6],
      ["gen_rocks/gen_small_rocks_3.rigid_model_v2", 0.11, 0.42, 0.42, -0.06],
      ["gen_rocks/gen_small_rocks_1.rigid_model_v2", 0.1, 0.42, 0.42, -0.06],
      ["rigidmodels/campaign/resources/marble/marble_rockfall_03.rigid_model_v2", 0.67, 1.0, 1.0, -0.08],
      ["rigidmodels/campaign/resources/marble/marble_rockfall_04.rigid_model_v2", 0.63, 1.0, 1.0, -0.13],
      ["gen_bones/gen_bone_skull_human_01.rigid_model_v2", 0.23, 0.65, 1.0, 0],
      ["gen_bones/gen_bone_ribs_02.rigid_model_v2", 0.17, 1.0, 1.2, -0.08],
    ],
    under: [
      ["sand_rocky0", 19.4],
      ["wasteland_chaos0", 18.3],
      ["mud_lava3", 11.0],
      ["scree_chaos2", 7.9],
      ["wasteland_chaos1", 7.1],
    ],
    sow: [["evilgrass", 0.25]],
  },
  naggaroth: {
    name: "Naggaroth",
    group: "cursed",
    light: "faded",
    climate: "snow",
    snow: 0.45,
    things: 140,
    flat: [
      ["sand_rocky1", 16.2],
      ["underlay_forest0", 13.2],
      ["sand_rocky0", 10.0],
      ["sand_rocky2", 8.6],
      ["grass_wet2", 7.6],
      ["mud_wet3", 6.5],
      ["mud_lava_ash0", 6.1],
      ["grass_wet1", 4.8],
      ["mud_wet0", 3.6],
    ],
    steep: [
      ["sand_rocky0", 44.7],
      ["mud_lava_ash0", 12.1],
      ["mud_lava3", 9.7],
      ["sand_rocky1", 9.4],
      ["mud_wet3", 6.2],
    ],
    woods: [
      ["snow", 0.16, 1],
      ["burnt", 0.12, 1],
    ],
    mountains: [
      ["mountains/dark_elf/def_mountain_04.wsmodel", 17, 1.0, 1.0],
      ["mountains/dark_elf/def_mountain_02.wsmodel", 14, 1.0, 1.0],
      ["mountains/dark_elf/def_mountain_08.wsmodel", 13, 0.96, 1.0],
      ["mountains/dark_elf/def_mountain_07.wsmodel", 10, 1.0, 1.0],
      ["mountains/dark_elf/def_mountain_06.wsmodel", 8, 1.0, 1.0],
      ["mountains/dark_elf/def_mountain_05.wsmodel", 7, 1.0, 1.0],
      ["mountains/dark_elf/def_mountain_01.wsmodel", 6, 1.0, 1.0],
    ],
    scatter: [
      ["gen_rocks/def_rock_01.wsmodel", 2.15, 0.42, 1.0, 0],
      ["gen_rocks/def_rock_02.wsmodel", 1.49, 0.42, 0.5, 0],
      ["gen_rocks/gen_rock_01.rigid_model_v2", 1.49, 1.0, 1.0, -0.05],
      ["gen_rocks/gen_rock_03.rigid_model_v2", 1.33, 1.0, 1.02, -0.02],
      ["rocks/wef_stone_03.rigid_model_v2", 0.82, 0.51, 0.56, 0],
      ["gen_rocks/gen_rock_02.rigid_model_v2", 0.73, 0.73, 1.0, 0],
      ["rigidmodels/campaign/resources/marble/marble_rockfall_04.rigid_model_v2", 0.79, 0.9, 0.9, -0.13],
      ["rigidmodels/campaign/resources/marble/marble_rockfall_01.rigid_model_v2", 0.61, 0.9, 1.0, -0.19],
    ],
    under: [
      ["scree_mountain2", 29.1],
      ["sand_rocky1", 15.1],
      ["sand_rocky0", 11.5],
      ["underlay_forest0", 10.6],
      ["mud_lava_ash0", 8.5],
    ],
    sow: [
      ["meadow", 0.1],
      ["burntgrass", 0.08],
      ["snowgrass", 0.04],
    ],
  },
  ulthuan: {
    name: "Ulthuan",
    group: "far",
    light: "shore",
    climate: "island",
    snow: 0,
    things: 183,
    flat: [
      ["grass_dry2", 13.0],
      ["grass_dry3", 8.6],
      ["jungle1", 8.2],
      ["grass_dry0", 6.9],
      ["grass_flowers0", 6.4],
      ["scree_mountain2", 6.2],
      ["jungle0", 5.7],
      ["scree_flowers3", 5.3],
      ["scree_flowers2", 5.3],
    ],
    steep: [
      ["scree_flowers2", 30.5],
      ["scree_flowers3", 12.8],
      ["underlay_forest_flowers0", 12.8],
      ["grass_dry1", 9.4],
      ["grass_dry0", 6.9],
    ],
    woods: [
      ["lowland", 0.26, 1],
      ["blossom", 0.06, 1],
    ],
    mountains: [
      ["mountains/high_elf/hef_mountain_08.wsmodel", 9, 0.93, 1.0],
      ["mountains/high_elf/hef_mountain_07.wsmodel", 9, 0.86, 1.0],
      ["mountains/high_elf/hef_mountain_06.wsmodel", 5, 0.92, 1.0],
      ["mountains/high_elf/hef_mountain_02.wsmodel", 4, 0.96, 1.0],
      ["mountains/lizardmen/lzd_mountain_06.wsmodel", 4, 1.0, 1.0],
      ["mountains/high_elf/hef_mountain_04.wsmodel", 3, 1.0, 1.0],
      ["mountains/high_elf/hef_mountain_05.wsmodel", 3, 1.0, 1.01],
    ],
    scatter: [
      ["gen_rocks/gen_rock_01.rigid_model_v2", 4.03, 0.9, 1.02, -0.05],
      ["gen_rocks/gen_rock_03.rigid_model_v2", 3.13, 1.0, 1.02, -0.02],
      ["gen_rocks/gen_rock_02.rigid_model_v2", 1.34, 0.9, 1.0, 0],
      ["rigidmodels/campaign/highelves/hef_white_rock_4.rigid_model_v2", 0.67, 0.55, 0.6, 0],
      ["gen_rocks/gen_small_rocks_2.rigid_model_v2", 0.39, 0.3, 0.35, -0.15],
      ["rigidmodels/campaign/highelves/hef_white_rock_3.rigid_model_v2", 0.34, 0.5, 0.6, 0],
      ["gen_rockfall/gen_rockfall_04.rigid_model_v2", 0.83, 0.8, 0.8, -0.14],
      ["rigidmodels/campaign/resources/marble/marble_rockfall_01.rigid_model_v2", 0.67, 1.0, 1.0, -0.19],
      ["gen_bones/gen_dragon_bone_body_02.rigid_model_v2", 0.04, 1.05, 1.05, -0.08],
      ["gen_bones/gen_bone_ribs_03.rigid_model_v2", 0.1, 0.69, 0.69, -0.07],
    ],
    under: [
      ["jungle0", 15.1],
      ["underlay_forest0", 11.0],
      ["underlay_forest_flowers0", 8.2],
      ["scree_flowers2", 7.0],
      ["scree_flowers3", 6.9],
    ],
    sow: [["meadow", 0.33]],
  },
  lustria: {
    name: "Lustria",
    group: "far",
    light: "deepwood",
    climate: "jungle",
    snow: 0,
    things: 168,
    flat: [
      ["jungle0", 16.4],
      ["scree_sandy0", 10.8],
      ["grass_dry0", 9.8],
      ["grass_dry2", 9.7],
      ["jungle1", 8.5],
      ["jungle2", 4.9],
      ["grass_dry3", 4.0],
      ["mud_wet1", 3.6],
      ["scree_mountain2", 3.5],
    ],
    steep: [
      ["scree_mountain2", 43.5],
      ["scree_sandy0", 23.8],
      ["scree_mountain3", 16.8],
      ["jungle0", 5.9],
      ["grass_dry0", 3.5],
    ],
    woods: [["jungle", 0.55, 1.15]],
    mountains: [
      ["mountains/lizardmen/lzd_mountain_06.wsmodel", 23, 1.0, 1.0],
      ["mountains/lizardmen/lzd_mountain_08.wsmodel", 17, 1.0, 1.0],
      ["mountains/lizardmen/lzd_mountain_03.wsmodel", 15, 1.0, 1.0],
      ["mountains/lizardmen/lzd_mountain_04.wsmodel", 13, 1.0, 1.0],
      ["mountains/lizardmen/lzd_mountain_01.wsmodel", 11, 1.0, 1.0],
      ["mountains/lizardmen/lzd_mountain_02.wsmodel", 9, 1.0, 1.0],
      ["mountains/lizardmen/lzd_mountain_07.wsmodel", 8, 1.0, 1.0],
    ],
    scatter: [
      ["gen_rocks/gen_rock_01.rigid_model_v2", 3.61, 0.69, 1.0, -0.05],
      ["gen_rocks/gen_rock_03.rigid_model_v2", 3.01, 1.0, 1.02, -0.02],
      ["gen_rocks/lzd_rock_pillar_04.rigid_model_v2", 2.78, 0.42, 0.6, -0.6],
      ["gen_rocks/lzd_rock_pillar_02.rigid_model_v2", 2.53, 0.42, 0.5, -0.32],
      ["gen_rocks/lzd_rock_pillar_01.rigid_model_v2", 2.1, 0.42, 0.6, -0.6],
      ["rocks/wef_stone_03.rigid_model_v2", 1.97, 0.51, 0.56, 0],
      ["gen_rockfall/gen_rockfall_03.rigid_model_v2", 0.74, 1.0, 2.31, -0.13],
      ["gen_rockfall/gen_rockfall_04.rigid_model_v2", 0.26, 0.83, 2.07, -0.14],
      ["gen_bones/gen_bone_ribs_02.rigid_model_v2", 0.73, 1.0, 1.2, -0.08],
      ["gen_bones/gen_tusk_single_01.rigid_model_v2", 0.57, 0.8, 1.0, 0],
    ],
    under: [
      ["jungle0", 35.4],
      ["scree_mountain2", 16.4],
      ["scree_mountain3", 11.0],
      ["grass_dry0", 10.0],
      ["scree_sandy0", 7.7],
    ],
    sow: [
      ["meadow", 0.5],
      ["marshgrass", 0.05],
    ],
  },
  savannah: {
    name: "Savannah",
    group: "far",
    light: "golden",
    climate: "savannah",
    snow: 0,
    things: 195,
    flat: [
      ["grass_dry2", 13.9],
      ["grass_dry3", 9.0],
      ["grass_flowers1", 6.7],
      ["jungle0", 6.3],
      ["scree_sandy0", 6.2],
      ["grass_dry0", 6.1],
      ["jungle1", 4.2],
      ["grass_flowers3", 3.7],
      ["grass_flowers0", 3.1],
    ],
    steep: [
      ["scree_mountain2", 33.8],
      ["scree_mountain3", 20.6],
      ["scree_sandy0", 10.8],
      ["grass_dry2", 10.8],
      ["jungle0", 6.1],
    ],
    woods: [
      ["jungle", 0.14, 0.8],
      ["palms", 0.08, 1],
    ],
    mountains: [
      ["mountains/lizardmen/lzd_mountain_06.wsmodel", 5, 1.0, 1.0],
      ["mountains/lizardmen/lzd_mountain_04.wsmodel", 3, 1.0, 1.0],
      ["mountains/lizardmen/lzd_mountain_01.wsmodel", 3, 1.0, 1.0],
      ["mountains/lizardmen/lzd_mountain_03.wsmodel", 2, 1.0, 1.0],
      ["mountains/cth/cth_mountain_karst_04.wsmodel", 2, 1.0, 1.0],
      ["mountains/cth/cth_mountain_pillar_03.wsmodel", 2, 1.0, 1.0],
      ["mountains/lizardmen/lzd_mountain_08.wsmodel", 2, 1.0, 1.0],
    ],
    scatter: [
      ["rocks/wef_stone_03.rigid_model_v2", 3.67, 0.51, 0.56, 0],
      ["gen_rocks/gen_rock_02.rigid_model_v2", 3.25, 0.81, 1.0, 0],
      ["gen_rocks/gen_rock_03.rigid_model_v2", 2.9, 0.76, 1.02, -0.02],
      ["gen_rocks/gen_rock_01.rigid_model_v2", 2.4, 1.0, 1.0, -0.05],
      ["gen_rocks/lzd_rock_pillar_02.rigid_model_v2", 1.27, 0.42, 0.42, -0.32],
      ["gen_rocks/lzd_rock_pillar_04.rigid_model_v2", 1.2, 0.42, 0.42, -0.6],
      ["gen_rockfall/gen_rockfall_03.rigid_model_v2", 1.53, 1.73, 3.12, -0.13],
      ["rigidmodels/campaign/resources/clay/clay_rockfall_01.rigid_model_v2", 0.77, 0.48, 1.0, -0.1],
      ["gen_bones/gen_tusk_single_01.rigid_model_v2", 1.31, 0.7, 0.75, 0],
      ["gen_bones/gen_dragon_bone_spine.rigid_model_v2", 0.08, 1.0, 1.25, -0.02],
    ],
    under: [
      ["jungle0", 20.5],
      ["scree_mountain2", 11.4],
      ["grass_dry0", 9.5],
      ["underlay_forest0", 8.4],
      ["scree_mountain3", 8.2],
    ],
    sow: [
      ["meadow", 0.38],
      ["desertgrass", 0.05],
    ],
  },
  desert: {
    name: "Desert",
    group: "far",
    light: "desert",
    climate: "desert",
    snow: 0,
    things: 104,
    flat: [
      ["sand_tropical0", 19.1],
      ["sand_tropical3", 13.9],
      ["sand_tropical2", 11.8],
      ["grass_dry3", 11.1],
      ["sand_tropical1", 6.4],
      ["scree_sandy3", 5.6],
      ["grass_dry2", 5.4],
      ["sand_tropical_blend0", 4.7],
      ["mud_dry1", 2.4],
    ],
    steep: [
      ["scree_sandy1", 33.3],
      ["scree_sandy0", 18.8],
      ["scree_sandy2", 14.5],
      ["grass_flowers2", 5.6],
      ["grass_dry2", 4.3],
    ],
    woods: [["palms", 0.09, 1]],
    mountains: [
      ["mountains/ogre/ogr_mountain_prop_small_dragonspine.wsmodel", 7, 1.0, 1.0],
      ["mountains/cth/cth_mountain_pillar_dry_05.wsmodel", 4, 1.0, 1.0],
      ["mountains/ogre/ogr_mountain_prop_large_dragonspine.wsmodel", 3, 0.42, 1.0],
      ["mountains/ogre/ogr_mountain_prop_pillar_01.wsmodel", 3, 0.69, 0.69],
      ["mountains/ogre/ogr_mountain_prop_pillar_05.wsmodel", 3, 1.0, 1.0],
      ["mountains/cth/cth_mountain_pillar_dry_04.wsmodel", 3, 1.0, 1.0],
      ["mountains/ogre/ogr_small_mountain_02.wsmodel", 2, 0.96, 0.96],
    ],
    scatter: [
      ["rocks/wef_stone_03.rigid_model_v2", 1.28, 0.51, 0.56, 0],
      ["gen_rocks/lzd_rock_pillar_04.rigid_model_v2", 1.13, 0.6, 0.6, -0.6],
      ["gen_rocks/lzd_rock_pillar_02.rigid_model_v2", 1.13, 0.16, 0.6, -0.32],
      ["gen_rocks/gen_rock_01.rigid_model_v2", 1.08, 1.0, 1.0, -0.05],
      ["gen_rocks/gen_rock_03.rigid_model_v2", 1.03, 1.0, 1.02, -0.02],
      ["gen_rocks/lzd_rock_pillar_01.rigid_model_v2", 0.94, 0.5, 0.6, -0.6],
      ["gen_rockfall/gen_rockfall_03.rigid_model_v2", 1.36, 0.83, 2.07, -0.13],
      ["rigidmodels/campaign/resources/clay/clay_rockfall_01.rigid_model_v2", 0.54, 0.48, 1.0, -0.1],
      ["gen_bones/gen_bone_ribs_02.rigid_model_v2", 1.48, 1.0, 1.0, -0.08],
      ["gen_bones/gen_dragon_bone_ribs_02.rigid_model_v2", 0.33, 1.0, 1.2, -0.15],
    ],
    under: [
      ["grass_dry2", 20.6],
      ["grass_dry3", 16.5],
      ["sand_tropical0", 15.7],
      ["jungle0", 7.2],
      ["scree_sandy0", 6.8],
    ],
    sow: [["desertgrass", 0.23]],
  },
  cathay: {
    name: "Cathay",
    group: "far",
    light: "golden",
    climate: "plains",
    snow: 0,
    things: 202,
    flat: [
      ["grass_dry2", 16.0],
      ["sand_tropical_blend0", 8.5],
      ["sand_tropical3", 7.5],
      ["mud_dry1", 7.3],
      ["grass_dry3", 6.6],
      ["grass_flowers0", 5.3],
      ["grass_flowers1", 4.8],
      ["grass_flowers2", 4.7],
      ["sand_tropical2", 3.3],
    ],
    steep: [
      ["mud_dry1", 16.4],
      ["underlay_forest_flowers0", 15.0],
      ["grass_dry2", 10.5],
      ["scree_sandy1", 8.1],
      ["scree_mountain3", 7.6],
    ],
    woods: [
      ["cathay", 0.38, 1],
      ["blossom", 0.06, 1],
    ],
    mountains: [
      ["mountains/cth/cth_mountain_pillar_03.wsmodel", 59, 0.8, 1.0],
      ["mountains/cth/cth_mountain_pillar_07.wsmodel", 51, 0.8, 1.0],
      ["mountains/cth/cth_mountain_pillar_05.wsmodel", 45, 0.8, 1.0],
      ["mountains/cth/cth_mountain_dome_02.wsmodel", 44, 1.0, 1.0],
      ["mountains/cth/cth_mountain_pillar_04.wsmodel", 43, 0.8, 1.0],
      ["mountains/cth/cth_mountain_dome_01.wsmodel", 40, 1.0, 1.0],
      ["mountains/cth/cth_mountain_pillar_02.wsmodel", 36, 0.8, 0.8],
    ],
    scatter: [
      ["gen_rocks/gen_rock_02.rigid_model_v2", 3.43, 0.81, 1.0, 0],
      ["gen_rocks/gen_rock_03.rigid_model_v2", 1.68, 1.0, 1.02, -0.02],
      ["gen_rocks/gen_rock_01.rigid_model_v2", 1.6, 0.76, 1.02, -0.05],
      ["rocks/wef_stone_03.rigid_model_v2", 1.54, 0.51, 0.56, 0],
      ["gen_rocks/gen_small_rocks_2.rigid_model_v2", 0.14, 0.42, 0.42, -0.15],
      ["gen_rocks/gen_meteor_01.rigid_model_v2", 0.12, 1.0, 1.17, -0.02],
      ["gen_rockfall/gen_rockfall_03.rigid_model_v2", 4.17, 1.0, 1.0, -0.13],
      ["gen_rockfall/gen_rockfall_02.rigid_model_v2", 0.73, 1.0, 1.2, -0.21],
      ["gen_bones/gen_dragon_bone_ribs_02.rigid_model_v2", 0.11, 1.25, 1.73, -0.15],
      ["gen_bones/gen_bone_skull_human_01.rigid_model_v2", 0.13, 0.34, 0.35, 0],
    ],
    under: [
      ["scree_flowers3", 15.4],
      ["grass_flowers2", 13.1],
      ["underlay_forest_flowers0", 11.9],
      ["grass_flowers1", 9.6],
      ["grass_dry2", 8.3],
    ],
    sow: [
      ["meadow", 0.14],
      ["desertgrass", 0.14],
    ],
  },
  ogre: {
    name: "Mountains of Mourn",
    group: "far",
    light: "silver",
    climate: "mountain",
    snow: 0.3,
    things: 139,
    flat: [
      ["mud_dry1", 22.3],
      ["scree_mountain3", 17.2],
      ["mud_dry0", 7.8],
      ["grass_wet3", 6.6],
      ["grass_dry1", 6.3],
      ["scree_mountain1", 4.4],
      ["jungle0", 4.1],
      ["scree_mountain2", 3.9],
      ["sand_tropical_blend0", 2.4],
    ],
    steep: [
      ["scree_mountain3", 24.5],
      ["mud_dry1", 18.7],
      ["grass_wet3", 13.3],
      ["scree_mountain2", 9.4],
      ["grass_dry1", 6.9],
    ],
    woods: [["auto", 0.14, 1]],
    mountains: [
      ["mountains/ogre/ogr_mountain_prop_pillar_02.rigid_model_v2", 17, 0.3, 0.5],
      ["mountains/ogre/ogr_small_mountain_03.wsmodel", 16, 0.96, 1.0],
      ["mountains/ogre/ogr_small_mountain_02.wsmodel", 15, 0.96, 1.0],
      ["mountains/ogre/ogr_small_mountain_01.wsmodel", 15, 0.96, 1.0],
      ["mountains/ogre/ogr_large_mountain_01.wsmodel", 12, 0.93, 0.97],
      ["mountains/ogre/ogr_mountain_prop_flatstone.rigid_model_v2", 10, 0.34, 0.34],
      ["mountains/ogre/ogr_mountain_prop_pillar_04.wsmodel", 10, 0.87, 1.0],
    ],
    scatter: [
      ["gen_rocks/gen_rock_01.rigid_model_v2", 3.8, 1.0, 1.2, -0.05],
      ["gen_rocks/dkl_rock_01.rigid_model_v2", 1.74, 1.0, 1.0, -0.6],
      ["gen_rocks/gen_rock_02.rigid_model_v2", 1.55, 1.0, 1.2, 0],
      ["gen_rocks/dkl_rock_02.rigid_model_v2", 1.55, 1.0, 1.0, -0.48],
      ["rocks/wef_stone_03.rigid_model_v2", 1.22, 0.51, 0.56, 0],
      ["gen_rocks/gen_rock_03.rigid_model_v2", 0.84, 0.98, 1.49, -0.02],
      ["gen_rockfall/dkl_rockfall_03.wsmodel", 4.12, 1.0, 1.0, -0.07],
      ["gen_rockfall/ogr_rockfall_03.wsmodel", 1.08, 1.0, 2.49, -0.28],
      ["rigidmodels/campaign/settlements/ogrekingdom/ogr_bone_femur.rigid_model_v2", 1.45, 0.99, 1.0, -0.24],
      ["gen_bones/gen_dragon_bone_ribs_02.rigid_model_v2", 0.38, 1.0, 1.81, -0.15],
    ],
    under: [
      ["mud_dry1", 21.2],
      ["scree_mountain3", 20.7],
      ["grass_dry1", 11.1],
      ["mud_dry0", 7.7],
      ["grass_wet3", 6.1],
    ],
    sow: [
      ["meadow", 0.07],
      ["desertgrass", 0.1],
      ["drygrass", 0.03],
    ],
  },
};
export const GROUPES = { old: "Old World", far: "Far lands", cursed: "Cursed lands" };
/** what a land brings, and what each word means */
export const APPORTE = {
  ground: "Ground",
  woods: "Plants",
  rocks: "Rocks",
  life: "Scenes",
  mountains: "Mountains",
  snow: "Snow",
  climate: "Climate",
};
/** tall stones that stand alone in the open, for a thousand hexes : only where the game has such stones */
/** how many more scenes, then how many more stones, so that a painted land counts about as many things as the same land in the game. Measured with vieDesRegions on a map of the sixteen (30.12.2026) */
const SEMIS = {
  empire: [1.2, 1],
  mountains: [1.8, 2.1],
  frozen: [1.8, 3],
  loren: [1.4, 1],
  sylvania: [1.8, 2.1],
  badlands: [1.3, 1],
  darklands: [2.4, 3.6],
  chaos: [1.8, 2.1],
  naggaroth: [1.8, 2.1],
  ulthuan: [2, 2],
  lustria: [1.8, 1.5],
  savannah: [1.8, 3],
  desert: [1.3, 1],
  cathay: [2, 3.4],
  ogre: [1.8, 1.7],
};
const AIGUILLES = { cathay: 5, desert: 1.4, ogre: 1.6 };
const PROPS = "rigidmodels/campaign/generic_props/",
  entier = (m) => (m.startsWith("rigidmodels/") ? m : PROPS + m);
/** every model a land asks for, the ones seen most first */
export const modelesDuBiome = (k) => [
  ...new Set([...[...BIOMES[k].mountains, ...BIOMES[k].scatter].map((m) => entier(m[0])), ...piecesDe(scenesDe(k))]),
];
/** the woods of the other lands it plants */
export const boisDuBiome = (k) =>
  [...BIOMES[k].woods, ...BIOMES[k].sow].map((w) => w[0]).filter((w) => Object.hasOwn(BOIS, w));
let nature_ = null;
const nature = () => (nature_ ||= new Set(Object.values(BIOMES).flatMap((b) => b.scatter.map((m) => entier(m[0])))));
/** where the woods of a land stand : drifts that cover the wanted share. The noise is cut by its own quantiles, read once */
/** the noise lies on a square grid, and its patches would too : straight edges, seen in the game on 30.12.2026. It is turned, and bent */
const libre = (x, z, s) => {
  const a = 0.8 * x - 0.6 * z,
    b = 0.6 * x + 0.8 * z;
  return bruit(a + 0.42 * bruit(b * 1.7, a * 1.7, s + 41), b + 0.42 * bruit(a * 1.7, b * 1.7, s + 42), s);
};
const nuee = (x, z, s) => libre(x / 5.2, z / 5.2, s) + 0.36 * libre(z / 1.8, x / 1.8, s + 1);
let quant = null;
/** which share of the land lies under this value of the noise */
const quantiles = () =>
    (quant ||= new Float32Array(6000).map((_, i) => nuee((i % 80) * 1.31, ((i / 80) | 0) * 1.27, 700)).sort()),
  rang = (v) => {
    const q = quantiles();
    let a = 0,
      b = q.length;
    while (a < b) {
      const m = (a + b) >> 1;
      if (q[m] < v) a = m + 1;
      else b = m;
    }
    return a / q.length;
  };
const seuil = (part) => {
  const q = quantiles();
  return q[borne(Math.floor((1 - part) * q.length), 0, q.length - 1)];
};
/** from the damp meadow to the bare rock : two grounds far apart here never touch, those in between come first */
const ORDRE = [
    "snow",
    "marsh",
    "mud_wet",
    "grass_wet",
    "jungle",
    "underlay_forest",
    "underlay_forest_flowers",
    "grass_flowers",
    "grass_dry",
    "grass_tundra",
    "wasteland_badlands",
    "wasteland_chaos",
    "sand_tropical_blend",
    "sand_tropical",
    "mud_dry",
    "scree_sandy",
    "scree_flowers",
    "sand_rocky",
    "scree_mountain",
    "scree_chaos",
    "mud_lava_ash",
    "mud_lava",
  ],
  rangDe = (n) => {
    const k = ORDRE.indexOf(n.replace(/\d$/, ""));
    return k < 0 ? 9 : k;
  };
/** the ground of a land at one place : one slow drift goes through its grounds in order, each as wide as its share ; inside a family, its variants mix finely. Never one texture alone, never a meadow against a rock */
function melange(noms, L, graine = 900) {
  const l = L.map(([n, w]) => [
    noms[n] != null ? n : noms[n.replace(/\d$/, "") + "0"] != null ? n.replace(/\d$/, "") + "0" : n.replace(/\d$/, ""),
    w,
  ])
    .filter(([n]) => noms[n] != null)
    .sort((p, q) => rangDe(p[0]) - rangDe(q[0]));
  if (!l.length) return null;
  const s = l.reduce((q, [, w]) => q + w, 0),
    fam = [...new Set(l.map(([n]) => n.replace(/\d$/, "")))];
  let cum = 0;
  const F = fam.map((f, i) => {
    const m = l.filter(([n]) => n.replace(/\d$/, "") === f),
      w = m.reduce((q, [, v]) => q + v, 0);
    cum += w / s;
    return {
      fin: i === fam.length - 1 ? 2 : cum,
      G: m.map(([n, v], k) => [noms[n], 0.42 * Math.log(v / w), graine + 60 + 40 * i + k * 17]),
    };
  });
  return (x, z) => {
    const a = x + 0.22 * bruit(x * 2.7, z * 2.7, 291),
      b = z + 0.22 * bruit(x * 2.7, z * 2.7, 292),
      u = rang(nuee(a * 1.15, b * 1.15, graine)) + 0.05 * bruit(a / 0.7, b / 0.7, graine + 9);
    let f = 0;
    while (u > F[f].fin) f++;
    let m = -1e9,
      o = F[f].G[0][0];
    for (const [id, w, q] of F[f].G) {
      const v = w + 0.7 * libre(a / 1.05, b / 1.05, q);
      if (v > m) {
        m = v;
        o = id;
      }
    }
    return o;
  };
}
const EAUX = ["riviere", "riviere_infranchissable", "fleuve_navigable", "lac", "mer"];
/** what one stroke needs to know, worked out at its first dab */
function prepare(c, op) {
  const B = op.mode === "clear" ? null : BIOMES[op.land];
  if (op.mode !== "clear" && !B)
    throw Error(`There is no land called "${op.land}". There are: ${Object.keys(BIOMES).join(", ")}`);
  if (c.sc.royaume) throw Error("A land is painted on a region: open one in detail first");
  const N = c.sc.noms_sols || {},
    e = c.cl,
    dens = op.density ?? 1,
    ids = (l) => new Set(l.map((n) => e[n]).filter((v) => v != null)),
    v = [],
    la = (L) => L.map(([m, ...q]) => [entier(m), ...q]).filter(([m]) => c.sc.modeles[m]),
    W = new Set(op.bring || Object.keys(APPORTE));
  const M = B
    ? la(B.mountains).map(([m, n, a, b]) => {
        const q = c.sc.modeles[m];
        return { m, n, a, b, w: (q.hi[0] - q.lo[0] + q.hi[2] - q.lo[2]) / 2, h: q.hi[1] };
      })
    : [];
  return {
    B,
    W,
    dens,
    v,
    fin: c.arb.length,
    vuS: new Uint8Array(c.C.S.a.length),
    vuT: new Uint8Array(c.C.T.a.length),
    cases: new Set(),
    tours: new Set(),
    faites: new Set(),
    M,
    S: B ? la(B.scatter) : [],
    plat: B ? melange(N, B.flat) : tacheter(N, "herbe"),
    entre: B
      ? melange(
          N,
          [...B.flat, ...B.steep].filter(([n]) => /dry|sandy|tundra|wasteland|sand_|ash/.test(n)),
        ) ||
        melange(N, [
          ["grass_dry2", 2],
          ["grass_dry1", 1],
        ])
      : tacheter(N, "sec"),
    sousbois: B && melange(N, B.under),
    raide: B ? melange(N, B.steep) || melange(N, B.flat) : tacheter(N, "roc"),
    eau: ids(EAUX),
    clos: ids(["montagne", "infranchissable"]),
    bois: ids(["bois", "foret_dense"]),
    foret: (B?.woods || []).map(([k, part, gros], i) => {
      if (Object.hasOwn(BOIS, k) && !semisDuBois(k, c.essences).tas.length) k = "auto";
      const s = 700 + 31 * i,
        q = seuil(borne(part * Math.min(1.3, dens), 0, 0.96));
      return {
        op: "forest",
        id: op.id + ".w" + i,
        mode: "plant",
        species: k,
        natural: true,
        density: gros * dens,
        v,
        keep: true,
        ou: (x, z) => nuee(x, z, s) > q,
      };
    }),
    herbes: (B?.sow || []).map(([k, n]) => [semisDuBois(k, c.essences).tas, n * dens]).filter(([t]) => t.length),
    brins: new Set(),
    neige: {
      op: "mark",
      what: "snow",
      mode: B?.snow ? "lay" : "clear",
      strength: B?.snow || 1,
      edge: borne(op.edge ?? 0.6, 0.2, 1),
      ...(B?.snow && B.snow < 0.6
        ? { part: (X, Z) => lisse((c.haut(X, Z) + 0.9 * bruit(X / 3.6, Z / 3.6, 957) - 1.5) / 1.6) }
        : {}),
    },
  }; // where the land is only half white, the heights take the snow first
}
const penteDe = (c, X, Z) => {
  const d = 0.25;
  return Math.hypot(c.haut(X + d, Z) - c.haut(X - d, Z), c.haut(X, Z + d) - c.haut(X, Z - d)) / (2 * d);
};
/** one dab of the brush. boisNaturel comes from the map itself */
export function peintPays(c, op, x, z, { boisNaturel }) {
  if (op.whole) return entiere(c, op, x, z, { boisNaturel });
  const m = (op.m ??= prepare(c, op));
  passe(c, op, m, x, z, op.radius, null, boisNaturel);
}
/** a whole region at once, with the climate and the light of the land */
function entiere(c, op, x, z, aide) {
  const q = Math.floor(x / c.UX),
    l = Math.floor(c.H - z / c.UZ + (q & 1 ? 0.5 : 0)),
    id = c.C.P?.a[borne(l, 0, c.H - 1) * c.W + borne(q, 0, c.W - 1)],
    R = c.regions.find((r) => r.id === id);
  if (!c.regions.length) throw Error("This map has no region yet: choose Borders, then Share the land");
  if (!R || R.sea) return;
  const m = (op.m ??= prepare(c, op));
  if (m.faites.has(id)) return;
  m.faites.add(id);
  const P = c.C.P.a,
    dedans = (X, Z) => {
      const U = X + 1.5 * bruit(X / 4.2, Z / 4.2, 964) + 0.5 * bruit(X / 0.9, Z / 0.9, 961),
        O = Z + 1.5 * bruit(X / 4.2, Z / 4.2, 965) + 0.5 * bruit(X / 0.9, Z / 0.9, 962);
      X = U;
      Z = O;
      const a = borne(Math.floor(X / c.UX), 0, c.W - 1),
        b = borne(Math.floor(c.H - Z / c.UZ + (a & 1 ? 0.5 : 0)), 0, c.H - 1);
      return P[b * c.W + a] === id;
    };
  const G = c.C.S,
    vu = new Uint8Array(G.a.length),
    kx = G.w / c.LX,
    kz = G.h / c.LZ,
    chez = (X, Z) => {
      const k = borne(((c.LZ - Z) * kz) | 0, 0, G.h - 1) * G.w + borne((X * kx) | 0, 0, G.w - 1);
      return (vu[k] ||= dedans(((k % G.w) + 0.5) / kx, c.LZ - (((k / G.w) | 0) + 0.5) / kz) ? 1 : 2) === 1;
    };
  let x0 = c.W,
    x1 = 0,
    l0 = c.H,
    l1 = 0;
  for (let j = 0; j < c.H; j++)
    for (let i = 0; i < c.W; i++)
      if (P[j * c.W + i] === id) {
        x0 = Math.min(x0, i);
        x1 = Math.max(x1, i);
        l0 = Math.min(l0, j);
        l1 = Math.max(l1, j);
      }
  const pas = 6,
    r = pas * 0.78;
  for (let Z = (c.H - l1 - 1) * c.UZ; Z < (c.H - l0) * c.UZ + pas; Z += pas)
    for (let X = x0 * c.UX; X < (x1 + 1) * c.UX + pas; X += pas) passe(c, op, m, X, Z, r, chez, aide.boisNaturel);
  if (m.B && m.W.has("climate")) {
    if (R.climate !== m.B.climate) c.regions = c.regions.map((q) => (q.id === id ? { ...q, climate: m.B.climate } : q));
    eclaireTerres(c, { regions: [id], light: m.B.light });
  }
}
function passe(c, op, m, x, z, r, chez, boisNaturel) {
  const { B, W } = m,
    e = c.cl,
    T = c.C.T.a,
    S = c.C.S.a,
    doux = Math.max(0.5, r * borne(op.edge ?? 0.6, 0.05, 1)),
    grain = (X, Z) => 0.5 + 0.32 * bruit(X / 1.5, Z / 1.5, 951) + 0.22 * bruit(X / 0.42, Z / 0.42, 952),
    au = r / 1.56 + 1e-6,
    dans = chez
      ? (X, Z) => Math.abs(X - x) <= au && Math.abs(Z - z) <= au && chez(X, Z)
      : (X, Z, d) => (r - d) / doux > grain(X, Z),
    la = (X, Z) => dans(X, Z, Math.hypot(X - x, Z - z)),
    R = chez ? au * 1.4143 : r,
    loinDesVilles = (X, Z, q) => c.villes.every((v) => (v.x - X) ** 2 + (v.z - Z) ** 2 > q * q);
  if (W.has("mountains") && m.M.length) monts(c, op, m, la);
  if (W.has("ground") && m.plat)
    c.disque("S", x, z, R, (i, d, X, Z) => {
      if (m.vuS[i] || !dans(X, Z, d) || c.val("R", X, Z)) return;
      const t = c.val("T", X, Z);
      if (m.eau.has(t)) return;
      m.vuS[i] = 1;
      const p = penteDe(c, X, Z) + 0.1 * bruit(X / 0.8, Z / 0.8, 953),
        q = p > 0.1 ? libre(X / 3.4, Z / 3.4, 954) + 0.25 * bruit(X / 0.9, Z / 0.9, 955) : 0,
        k = Math.max(p / 0.5, m.clos.has(t) ? p / 0.16 : 0, q / 0.62);
      S[i] =
        (k > 1
          ? m.raide
          : k > 0.74
            ? m.entre || m.plat
            : m.sousbois && W.has("woods") && m.foret.some((f) => f.ou(X, Z))
              ? m.sousbois
              : m.plat)(X, Z) ?? S[i]; // between the meadow and the rock, dry earth : never one against the other
    });
  if (W.has("woods")) {
    for (let i = 0; i < m.fin; i++) {
      const a = c.arb[i];
      if (!a.mort && Math.abs(a.x - x) < R && Math.abs(a.z - z) < R && la(a.x, a.z)) {
        a.mort = 1;
        c.rec.morts.push(i);
        c.sale.arb = true;
      }
    }
    c.disque("T", x, z, R, (i, d, X, Z) => {
      if (m.vuT[i] || !dans(X, Z, d)) return;
      m.vuT[i] = 1;
      if (m.bois.has(T[i])) T[i] = e.prairie;
      else if (T[i] === e.collines_boisees && e.collines != null) T[i] = e.collines;
    });
    for (const f of m.foret) {
      f.radius = chez ? r * 1.45 : r;
      f.masque = (X, Z) => f.ou(X, Z) && (chez || la)(X, Z);
      boisNaturel(c, f, x, z);
    }
    if (m.herbes.length) herbe(c, op, m, x, z, R, la);
  }
  if (W.has("rocks") || W.has("life")) {
    const N = nature(),
      a = op.id + ".";
    for (const i of [...c.inst.values()])
      if (
        (i.bio ? W.has(i.bio === 1 ? "life" : "rocks") : W.has("rocks") && N.has(i.m)) &&
        !i.fixe &&
        !i.t?.lock &&
        !i.id.startsWith(a) &&
        Math.abs(i.p[0] - x) < R &&
        Math.abs(i.p[2] - z) < R &&
        la(i.p[0], i.p[2])
      )
        c.ote(i.id);
    if (W.has("rocks") && m.S.length) seme(c, op, m, x, z, R, la, loinDesVilles);
    if (W.has("life") && B) semeScenes(c, op, m, op.land, x, z, R, la, m.dens * 1.15 * (SEMIS[op.land]?.[0] ?? 1));
  }
  if (W.has("mountains") && AIGUILLES[op.land] && m.M.length) aiguilles(c, op, m, x, z, R, la, loinDesVilles);
  if (W.has("snow") && (B?.snow || c.C.N)) {
    couche(c, "snow");
    const n = m.neige;
    marqueSol(
      c,
      chez
        ? {
            ...n,
            v: (n.v ??= new Map()),
            radius: r * 1.2,
            part: (X, Z) => (chez(X, Z) ? (n.part ? n.part(X, Z) : 1) : 0),
          }
        : Object.assign(n, { radius: r }),
      x,
      z,
    );
  }
  if (W.has("climate") && !chez && (B || c.C.D))
    marqueSol(c, { op: "mark", what: "climate", value: B?.climate || "", radius: r * 0.92 }, x, z);
}
/** the low plants of the open ground, one by one, a little closer together here and there. Fewer under the trees */
function herbe(c, op, m, x, z, R, la) {
  const tout = m.herbes.reduce((s, h) => s + h[1], 0),
    q = Math.sqrt((c.UX * c.UZ) / Math.max(tout, 0.02) / 1.25),
    e = c.cl;
  for (let j = Math.floor((z - R) / q); j <= (z + R) / q; j++)
    for (let i = Math.floor((x - R) / q); i <= (x + R) / q; i++) {
      const k = i + "_" + j;
      if (m.brins.has(k)) continue;
      const g = hasard(op.id + "~" + k),
        X = (i + g()) * q,
        Z = (j + g()) * q;
      if (X < 0.2 || Z < 0.2 || X > c.LX - 0.2 || Z > c.LZ - 0.2 || !la(X, Z)) continue;
      m.brins.add(k);
      const t = c.val("T", X, Z),
        sous = m.bois.has(t);
      if (
        g() > (sous ? 0.4 : 0.8 + 0.45 * bruit(X / 2.6, Z / 2.6, 963)) ||
        m.eau.has(t) ||
        t === e.montagne ||
        t === e.infranchissable ||
        c.val("R", X, Z) ||
        penteDe(c, X, Z) > 0.8 ||
        c.villes.some((v) => (v.x - X) ** 2 + (v.z - Z) ** 2 < 4.8)
      )
        continue;
      let s = g() * tout,
        T = m.herbes[0][0];
      for (const [t, n] of m.herbes)
        if ((s -= n) <= 0) {
          T = t;
          break;
        }
      c.plante(X, Z, T[(g() * T.length) | 0], g, 0.45 * (0.8 + 0.4 * g()));
    }
}
/** the stones, the bones and the cracks : in heaps, more of them at the foot of what is steep, none on a road, in the water or at the gate of a town */
function seme(c, op, m, x, z, R, la, loin) {
  const q = 1.3,
    tout = m.S.reduce((s, v) => s + v[1], 0),
    base = (tout * m.dens * 1.3 * (SEMIS[op.land]?.[1] ?? 1) * q * q) / (c.UX * c.UZ * 1000),
    monts = [...c.inst.values()]
      .filter((i) => i.s === "mont" && Math.hypot(i.p[0] - x, i.p[2] - z) < R + 12)
      .map((i) => [i.p[0], i.p[2], c.rayon(i)]);
  for (let j = Math.floor((z - R) / q); j <= (z + R) / q; j++)
    for (let i = Math.floor((x - R) / q); i <= (x + R) / q; i++) {
      const k = i + "," + j;
      if (m.cases.has(k)) continue;
      const g = hasard(op.id + ":" + k),
        X = (i + g()) * q,
        Z = (j + g()) * q;
      if (X < 0.4 || Z < 0.4 || X > c.LX - 0.4 || Z > c.LZ - 0.4 || !la(X, Z)) continue;
      m.cases.add(k);
      const n = bruit(X / 4.3, Z / 4.3, 971),
        pied = monts.some(([a, b, w]) => {
          const d = Math.hypot(a - X, b - Z);
          return d > w * 0.8 && d < w * 1.5 + 1;
        }),
        p = base * (n > 0.22 ? 2.1 : n < -0.18 ? 0.3 : 0.85) * (pied ? 2.1 : 1);
      if (g() > p) continue;
      let s = g() * tout,
        v = m.S[0];
      for (const w of m.S)
        if ((s -= w[1]) <= 0) {
          v = w;
          break;
        }
      const tas = /gen_rock_|_stone_|pillar|_rock_/.test(v[0]) && g() < 0.5 ? 2 + ((g() * 2) | 0) : 1;
      for (let u = 0; u < tas; u++) {
        const X1 = u ? X + (g() - 0.5) * 1.7 : X,
          Z1 = u ? Z + (g() - 0.5) * 1.7 : Z,
          t = c.val("T", X1, Z1);
        if (
          X1 < 0.4 ||
          Z1 < 0.4 ||
          X1 > c.LX - 0.4 ||
          Z1 > c.LZ - 0.4 ||
          m.eau.has(t) ||
          m.clos.has(t) ||
          !loin(X1, Z1, 3.4) ||
          [
            [0, 0],
            [0.6, 0],
            [-0.6, 0],
            [0, 0.6],
            [0, -0.6],
          ].some(([a, b]) => c.val("R", X1 + a, Z1 + b))
        )
          continue;
        c.pose(v[0], X1, Z1, g() * 360, (v[2] + (v[3] - v[2]) * g()) * (u ? 0.45 + 0.4 * g() : 1), "objet", {
          dy: v[4],
          bio: 2,
        });
      }
    }
}
/** the mountains that stand under the brush put on the shapes of this land : same place, same room, same height or close to it. A narrow shape takes the place of a wide one by several */
function monts(c, op, m, la, siens = false) {
  const nous = new Set(m.M.map((q) => q.m)),
    a = op.id + ".";
  for (const i of [...c.inst.values()]) {
    if (i.s !== "mont" || i.fixe || i.t?.lock || i.id.startsWith(a) !== siens || nous.has(i.m) || !la(i.p[0], i.p[2]))
      continue;
    const g = hasard(op.id + ":" + i.id),
      L = 2 * c.rayon(i),
      H = c.sc.modeles[i.m].hi[1] * i.M[4],
      P = [...m.M]
        .map((q) => ({ q, e: Math.abs(Math.log((q.w * (q.a + q.b)) / 2 / L)) + 0.35 * g() }))
        .sort((p, q) => p.e - q.e),
      [x, , z] = i.p,
      pres = (m.pics ??= []).filter((p) => Math.hypot(p[0] - x, p[1] - z) < L * 1.3).map((p) => p[2]),
      q = (P.find((p) => !pres.includes(p.q.m)) || P[0]).q,
      lac = (Math.atan2(i.M[2], i.M[0]) * 180) / Math.PI;
    c.ote(i.id);
    m.pics.push([x, z, q.m]);
    const n = L / q.w > 1.7 ? Math.min(9, Math.round((L / q.w) ** 2 * 0.42)) : 1;
    if (n === 1) {
      const k = borne(L / q.w, 0.5, 1.7);
      c.pose(
        q.m,
        x,
        z,
        capSeul(c, q.m, x, z, lac + 40 * (g() - 0.5)),
        [k, borne(H / q.h, 0.65 * k, 1.5 * k), k],
        "mont",
      );
      continue;
    }
    const mis = [];
    for (let u = 0, t = 0; u < n && t < 60; t++) {
      const v = P[Math.min(P.length - 1, (g() * 4) | 0)].q,
        d = u ? Math.sqrt(g()) * L * 0.4 : 0,
        b = g() * 6.283,
        X = borne(x + d * Math.cos(b), 0.5, c.LX - 0.5),
        Z = borne(z + d * Math.sin(b), 0.5, c.LZ - 0.5);
      if (mis.some((p) => Math.hypot(p[0] - X, p[1] - Z) < v.w * 0.55) || c.val("R", X, Z)) continue;
      mis.push([X, Z]);
      u++;
      const k = v.a + (v.b - v.a) * g();
      c.pose(v.m, X, Z, capSeul(c, v.m, X, Z, g() * 360), [k, k * borne(1.25 - (0.7 * d) / L, 0.7, 1.25), k], "mont");
    }
  }
}
/** tall stones alone in the open. They close the ground they stand on, and keep off the roads and the towns */
function aiguilles(c, op, m, x, z, R, la, loin) {
  const q = 3.2,
    L = m.M.filter((v) => v.w < 6);
  if (!L.length) return;
  const base = (AIGUILLES[op.land] * m.dens * q * q) / (c.UX * c.UZ * 1000);
  for (let j = Math.floor((z - R) / q); j <= (z + R) / q; j++)
    for (let i = Math.floor((x - R) / q); i <= (x + R) / q; i++) {
      const k = i + "," + j;
      if (m.tours.has(k)) continue;
      const g = hasard(op.id + ";" + k),
        X = (i + g()) * q,
        Z = (j + g()) * q;
      if (X < 1 || Z < 1 || X > c.LX - 1 || Z > c.LZ - 1 || !la(X, Z)) continue;
      m.tours.add(k);
      const n = bruit(X / 7, Z / 7, 981);
      if (g() > base * (n > 0.3 ? 3.4 : n < 0 ? 0.1 : 0.6)) continue;
      const v = L[(g() * L.length) | 0],
        s = v.a + (v.b - v.a) * g(),
        w = v.w * s * 0.5;
      if (
        m.eau.has(c.val("T", X, Z)) ||
        m.clos.has(c.val("T", X, Z)) ||
        !loin(X, Z, 6 + w) ||
        [0, 1, 2, 3, 4, 5, 6, 7].some((a) =>
          c.val("R", X + (w + 1.4) * Math.cos(a * 0.785), Z + (w + 1.4) * Math.sin(a * 0.785)),
        )
      )
        continue;
      if (!c.pose(v.m, X, Z, capSeul(c, v.m, X, Z, g() * 360), s, "mont", { bio: 3 })) continue;
      c.disque("T", X, Z, w * 0.8, (t, d, X1, Z1) => {
        if (!c.val("R", X1, Z1) && !m.eau.has(c.C.T.a[t])) c.C.T.a[t] = c.cl.infranchissable;
      });
      c.coupe((a, b) => Math.hypot(a - X, b - Z) < w * 0.8);
    }
}
/** how alive a place is : what stands there for a thousand hexes of dry land, beside what the game shows in the same land */
export function vieDe(c, x, z, r = 12) {
  let n = 0,
    h = 0;
  const eau = new Set(EAUX.map((k) => c.cl[k]));
  for (const i of c.inst.values()) if (!i.fixe && !i.ville && Math.hypot(i.p[0] - x, i.p[2] - z) < r) n++;
  const q0 = Math.max(0, Math.floor((x - r) / c.UX)),
    q1 = Math.min(c.W - 1, Math.floor((x + r) / c.UX)),
    l0 = Math.max(0, Math.floor(c.H - (z + r) / c.UZ)),
    l1 = Math.min(c.H - 1, Math.floor(c.H - (z - r) / c.UZ));
  for (let l = l0; l <= l1; l++)
    for (let q = q0; q <= q1; q++) {
      const X = (q + 0.5) * c.UX,
        Z = (c.H - l - 0.5) * c.UZ;
      if (Math.hypot(X - x, Z - z) < r && !eau.has(c.val("T", X, Z))) h++;
    }
  return h ? Math.round((1000 * n) / h) : 0;
}
/** the land last painted at a place, or null. A mountain raised there later takes its shapes */
export function paysEn(c, x, z) {
  const q = Math.floor(x / c.UX),
    l = Math.floor(c.H - z / c.UZ + (q & 1 ? 0.5 : 0)),
    id = c.C.P?.a[borne(l, 0, c.H - 1) * c.W + borne(q, 0, c.W - 1)];
  for (let k = c.passe.length; k--;) {
    const o = c.passe[k].op;
    if (o.op !== "biome" || (o.bring && !o.bring.includes("mountains"))) continue;
    if (
      o.whole
        ? id &&
          o.points.some(([X, Z]) => {
            const a = Math.floor(X / c.UX),
              b = Math.floor(c.H - Z / c.UZ + (a & 1 ? 0.5 : 0));
            return c.C.P?.a[borne(b, 0, c.H - 1) * c.W + borne(a, 0, c.W - 1)] === id;
          })
        : o.points.some(([X, Z]) => Math.hypot(X - x, Z - z) < o.radius)
    )
      return o.mode === "clear" ? null : o.land;
  }
  return null;
}
/** the peaks a gesture has just raised put on the shapes of a land */
export function vetMonts(c, op, land) {
  const B = BIOMES[land];
  if (!B) return;
  const M = B.mountains
    .map(([m, ...q]) => [entier(m), ...q])
    .filter(([m]) => c.sc.modeles[m])
    .map(([m, n, a, b]) => {
      const q = c.sc.modeles[m];
      return { m, n, a, b, w: (q.hi[0] - q.lo[0] + q.hi[2] - q.lo[2]) / 2, h: q.hi[1] };
    });
  if (M.length) monts(c, op, { M }, () => true, true);
}
