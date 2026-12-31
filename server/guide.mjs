// guide.mjs - what an AI that has never seen this map table needs to know, subject by subject ; and, for each kind of warning, the tool that answers it.
export const GUIDE = {
  start: `Work in this order.
1. list_maps, then map_overview on the one you want (or new_map for bare land). Later calls of the same session use the last map named; on the command line, give "map" every time.
2. read_area shows a frame of the map in letters, one a hex; read_line gives heights and slopes along a line. You need no picture to work: pass picture: false.
3. Compose with draw_many, up to 60 gestures in one call: relief, water, towns, roads, forests, ground, details.
4. With dry_run: true nothing is kept: you get every refusal, and the warnings those gestures would bring.
5. check lists every fault with its hex and the tool that answers it; fix_warnings mends those that have an exact answer.
6. undo takes back your own gestures only. history gives their ids.
A map is finished when check shows no serious warning, every town has an owner, a region and a road, and the marches between neighbours take one to three turns.`,
  hexes: `A position is [column, row], in hexes. Column 0 is the west edge, row 0 the NORTH edge: rows grow to the south.
The hexes stand in columns, and every odd column sits half a hex higher than its neighbours, as in the game. Whole numbers mean the middle of that hex.
A hex is about 0.72 units wide. Radii and widths are in hexes; heights are in units: plains near 0.5, a hill 1 to 2, a high hill 3, a range 4 to 7.
An army walks about 25 hexes of road in a turn: this is computed, not timed in the game.`,
  relief: `raise_mountains follows a crest line: give 3 to 8 points that bend, never a single cone. One line of one width makes a wall: draw a range in two or three pieces that overlap, wide here and narrow there, 17, 11, 15, with a lower spur, 8 or 9 wide, every 20 hexes or so, and hills at its foot. Give the pieces different heights, 4 here and 6.5 there, so that a summit stands out. A range that runs from one edge of the map to the other cuts it in two: let it end in hills on one side, or open it twice. carve_pass opens a way through, 5 hexes wide is comfortable, under 3 an army is stuck. build_ramp climbs to a plateau.
shape_land with a flat top makes hills and terraces; smooth_land with steepest: 17 calms a place where armies stop. Do the relief first: rivers and roads follow it afterwards.
natural_ground once the relief of a place is done.
Woods fill the bays between two spurs, climb the hills and follow a river: a few large ones of different sizes, and a small one alone here and there. Never a belt of the same width along a range.`,
  water: `draw_river runs from its higher end to its lower one and digs its bed. Start in the hills, end on the sea, a lake, another river or the edge: an end within 1.5 hexes ties itself. A river that stops on dry land gets the warning river_end: fix_warnings leads it to the nearest water or edge without ever climbing.
Widths: 0.8 a stream, 1.2 a river that a road bridges anywhere, 3 a great river. set_river says who crosses: ford (costs most of a turn), deep (bridges only), ships.
Keep towns 4 hexes or more away from a bed, unless they are harbours. In read_area, ~ is a ford, = a deep river, S a river ships sail, B a road over a river: armies pass there.`,
  towns: `find_places gives the hexes of a frame where a town fits. A town takes 19 hexes, levels them, and wants 6 hexes of open approach; two towns side by side need 12 hexes, 25 to 60 give a march of one to three turns.
After place_town: draw_road from its gate to the next town, with names as points: ["First Town", [40, 32], "Second Town"]. Add find_the_way when the land between is broken.
set_harbour turns a town into a port when a shore lies within 8 hexes.
draw_wall sets a whole wall in one gesture, pieces joined and a tower at each corner.`,
  regions: `Once the towns stand: share_land gives every hex to the town its armies reach first. claim_land pushes a border onto a stream or a crest. set_province groups up to four neighbouring regions, names their owner and their capital.
share_land with seas: true names the open sea, after the lands. list_factions gives the factions of the game and their keys.
Owners take the name or the key of a faction. A region without an owner gets a free faction of its people in the game; the owner "Ruins" leaves a ruin.
In a province, the capital is the region whose town has the size city.`,
  rules: `paint_snow and set_land_rule only change what the land says by itself: leave the rest alone. A wrong value gets the whole list of the right ones back.
climate gives the seasons and the cost of a march. losses hurt the armies that stop there: a few places a player learns to fear, with a way round them. battles chooses the maps a battle is fought on; the values for a defile are for narrow places only.
corruption only says where it shows first on the ground: spread, or guard for never. set_siege_map chooses the map of a siege.
Seen in the game: snow, losses, corruption, and the climate a whole painted region gives its town. Not seen yet: battlefields and sieges; say so.`,
  checks: `check, or the answer to any gesture, gives warnings. ! is serious: armies stuck, towns unreachable, water uphill. - is a matter of taste or care.
Do not leave a serious warning you caused. fix_warnings with a type mends all of that type at once; the others say which tool to use.
Bare land means more than 4 hexes away from any tree, rock, water or town. Patches under 25 hexes are not counted. A few meadows are right: fill the large ones, not every one.
Then measure_march between your towns: it gives the turns and the narrowest place on the way.`,
  play: `play_map takes the map to the game, as the red button Play my map does. how: status costs nothing: it says what is missing, and where the last trip is.
Before play or mod: no serious warning in check, every town with a region, an owner and a road, a sea shared into regions, its coast decided. An island needs a harbour or a beach.
It stops at the first thing it cannot solve and says what to change: mend that, then start again. mod makes the finished pack.
Ask the person first: the game takes their screen and about 14 GB of memory. "Made" does not mean "seen in the game".`,
  code: `The same tools answer on the command line, without any AI client:
  node mcp.mjs tools                         every tool, in one line each
  node mcp.mjs help draw_river               its parameters
Each call stands alone: give "map" every time, or add --map my-map.
  node mcp.mjs check '{"map":"my-map"}'      one call; add --json for the data alone, --out picture.png for the picture
  node mcp.mjs draw_road @road.json          the parameters from a file, or - to read them from the standard input
  node mcp.mjs run build.json                a list of [{"tool": "...", "args": {...}}], stopped at the first refusal
  node mcp.mjs stop                          stops the map server, when no window is open
The first call starts a map server by itself, and a hidden browser when a picture is asked for. Both close alone after twenty quiet minutes.
The exit code is 1 when a call is refused. A script and the open window can work on the same map together.`,
};
/** a small region from bare land to its provinces : the arguments of new_map, then those of draw_many. The tests play it as it is written here */
export const RECETTE = {
  map: { name: "my-map", width: 100, height: 80, coast: "w" },
  gestures: [
    [
      "raise_mountains",
      {
        points: [
          [76, 2],
          [69, 9],
          [72, 19],
          [65, 28],
        ],
        height: 6,
        width: 17,
      },
    ],
    [
      "raise_mountains",
      {
        points: [
          [69, 9],
          [59, 8],
          [52, 3],
        ],
        height: 3.6,
        width: 9,
      },
    ],
    [
      "raise_mountains",
      {
        points: [
          [69, 26],
          [66, 36],
          [70, 46],
        ],
        height: 4.6,
        width: 11,
      },
    ],
    [
      "raise_mountains",
      {
        points: [
          [68, 44],
          [75, 54],
          [71, 64],
          [77, 74],
        ],
        height: 5.6,
        width: 15,
      },
    ],
    [
      "raise_mountains",
      {
        points: [
          [73, 60],
          [63, 65],
          [57, 73],
        ],
        height: 3.2,
        width: 9,
      },
    ],
    [
      "raise_mountains",
      {
        points: [
          [74, 20],
          [83, 23],
          [88, 19],
        ],
        height: 3,
        width: 8,
      },
    ],
    [
      "carve_pass",
      {
        points: [
          [53, 44],
          [60, 42],
          [67, 41],
          [73, 40],
          [80, 42],
        ],
        width: 6.5,
        rise: 1.2,
      },
    ],
    [
      "shape_land",
      {
        points: [
          [56, 30],
          [54, 36],
        ],
        radius: 6,
        amount: 1.1,
      },
    ],
    [
      "shape_land",
      {
        points: [
          [25, 66],
          [32, 71],
          [41, 68],
        ],
        radius: 6,
        amount: 1.5,
      },
    ],
    [
      "shape_land",
      {
        points: [
          [24, 12],
          [27, 22],
        ],
        radius: 5,
        amount: 1.1,
      },
    ],
    [
      "shape_land",
      {
        points: [
          [88, 60],
          [92, 68],
        ],
        radius: 6,
        amount: 1.3,
      },
    ],
    [
      "draw_river",
      {
        points: [
          [56, 24],
          [49, 28],
          [43, 27],
          [36, 33],
          [29, 34],
          [23, 39],
          [12, 41],
          [0, 43],
        ],
        width: 1.2,
        crossable: false,
        name: "Silverbeck",
      },
    ],
    [
      "place_town",
      { name: "Westhaven", at: [23, 54], people: "Empire", size: "city", owner: "Nordland", harbour: true },
    ],
    ["place_town", { name: "Oakford", at: [34, 16], people: "Empire", owner: "Hochland" }],
    ["place_town", { name: "Millbridge", at: [41, 48], people: "Empire", owner: "Ostland" }],
    ["place_town", { name: "Stonegate", at: [83, 43], people: "Dwarfs", size: "city", owner: "Karak Norn" }],
    ["draw_road", { points: ["Westhaven", [29, 53], "Millbridge"] }],
    ["draw_road", { points: ["Millbridge", [36, 38], [36, 34], [36, 29], "Oakford"] }],
    ["draw_road", { points: ["Millbridge", [53, 44], [60, 42], [67, 41], [73, 40], [77, 41], "Stonegate"] }],
    [
      "natural_ground",
      {
        points: [
          [72, 0],
          [68, 20],
          [67, 40],
          [73, 60],
          [76, 79],
        ],
        radius: 15,
      },
    ],
    [
      "natural_ground",
      {
        points: [
          [50, 2],
          [60, 8],
        ],
        radius: 9,
      },
    ],
    [
      "natural_ground",
      {
        points: [
          [57, 73],
          [65, 65],
        ],
        radius: 9,
      },
    ],
    [
      "forest",
      {
        points: [
          [50, 13],
          [55, 20],
          [54, 31],
        ],
        radius: 6,
      },
    ],
    [
      "forest",
      {
        points: [
          [58, 51],
          [60, 57],
          [50, 66],
        ],
        radius: 7,
      },
    ],
    [
      "forest",
      {
        points: [
          [46, 74],
          [34, 76],
        ],
        radius: 5,
      },
    ],
    [
      "forest",
      {
        points: [
          [82, 30],
          [90, 30],
          [95, 24],
        ],
        radius: 6,
      },
    ],
    [
      "forest",
      {
        points: [
          [84, 55],
          [89, 66],
          [84, 76],
        ],
        radius: 7,
      },
    ],
    [
      "forest",
      {
        points: [
          [24, 66],
          [33, 70],
        ],
        radius: 6,
      },
    ],
    [
      "forest",
      {
        points: [
          [23, 12],
          [27, 23],
        ],
        radius: 5.5,
      },
    ],
    [
      "forest",
      {
        points: [
          [22, 46],
          [30, 44],
        ],
        radius: 4,
      },
    ],
    [
      "forest",
      {
        points: [
          [90, 5],
          [84, 9],
        ],
        radius: 5,
      },
    ],
    ["forest", { points: [[30, 3]], radius: 4 }],
    ["forest", { points: [[44, 37]], radius: 3.5 }],
    [
      "dress",
      {
        points: [
          [45, 55],
          [36, 54],
        ],
        radius: 3.5,
        mode: "fields",
      },
    ],
    [
      "dress",
      {
        points: [
          [40, 20],
          [40, 25],
        ],
        radius: 3,
        mode: "fields",
      },
    ],
    [
      "dress",
      {
        points: [
          [22, 58],
          [24, 62],
        ],
        radius: 3,
        mode: "fields",
      },
    ],
    [
      "dress",
      {
        points: [
          [88, 49],
          [85, 52],
        ],
        radius: 3,
        mode: "rocks",
      },
    ],
    ["share_land", {}],
    ["share_land", { seas: true }],
    ["set_province", { regions: ["Westhaven", "Oakford", "Millbridge"], province: "The Silver Vale" }],
    ["set_province", { regions: ["Westhaven"], capital: true }],
    ["set_province", { regions: ["Stonegate"], province: "The East March", capital: true }],
    ["shape_coast", {}],
  ],
};
GUIDE.recipe = `A whole region, from bare land to its provinces. Copy its shape, not its places: bend the ranges your own way, and let the land tell what the towns are. The names are invented.
1. new_map ${JSON.stringify({ ...RECETTE.map, picture: false })}
2. draw_many with "map", dry_run: true, then again without it. gestures is a list of {"tool": ..., "args": ...}:
${RECETTE.gestures.map(([q, a]) => q + " " + JSON.stringify(a)).join("\n")}
3. fix_warnings, which mends hard borders and twin peaks. 4. check: answer what is left with forest, dress and shape_land where it says bare land. 5. measure_march, then look if you can see pictures.`;
/** kind of warning -> what to do, with the tool. Those that carry an exact repair go through fix_warnings */
export const REMEDES = {
  sketch: "fix_warnings takes the nearest object of the game, or replace_objects with the one you prefer",
  rim: "move_object the town further inland, or keep it there as scenery",
  off_edge: "fix_warnings brings it back inside, or move_object with by",
  unreachable: "carve_pass, build_ramp or set_passable open a way; measure_march shows where it closes",
  overlap: "move_object the town 6 hexes away or more",
  wade: "draw_road over the river: it builds its bridge",
  narrow: "carve_pass along the same line, 5 hexes wide",
  pocket: "carve_pass into it, or close it with set_passable if it is meant to be",
  no_road: "draw_road from the town to the nearest road or town",
  unlinked: "draw_road to its gate, kind foot for a trace that changes nothing in play",
  uneven: "shape_land with level round the town, or move it",
  sunk: "raise the hollow with shape_land and level",
  steep: "build_ramp under this stretch, or move_road",
  dead_end: "draw_road on to a town, or erase_road",
  crossroads: "move_road so that the roads meet a few hexes apart",
  crossings: "keep one bridge, or part them by 6 hexes",
  road_sharp: "smooth_road",
  road_wander: "smooth_road",
  road_knot: "erase_road, then draw_road once",
  road_close: "erase_road one of the two",
  rock_road: "inspect gives the id of the rock: move_object, or move_road",
  peak_road: "inspect at this hex gives the id of the mountain: move_object with by, or grow: 0.8",
  tree_slope: "forest with mode clear, or smooth_land",
  river: "bend_river to lower ground",
  river_end: "bend_river to the sea, a lake, another river or the edge, or draw_water a lake where it stops",
  river_join: "bend_river, or shape_land so that both waters meet level",
  bridge_long:
    "move_road with a point on the road before the river, one where read_area shows a single hex of water, one on the road after",
  no_bridge: "draw_road again over it, or draw_water with mode ford",
  fall_hidden: "draw_water with mode fall elsewhere on the river",
  empty: "a wood, rocks, a farm or a hill: forest, dress, shape_land",
  army: "place_army with the same name on open ground",
  region_town: "claim_land round the town",
  region_small: "claim_land pushes its border out",
  region_alone: "set_province",
  region_straight: "claim_land along a stream, a crest or a wood",
  province_big: "set_province: give one region to a neighbour",
  province_split: "set_province: give the far piece to the province around it",
  capital_small: "set_province with capital on the great town",
  sea_coasts: "claim_land pushes the border of the sea beside it",
  landing_none: "shape_coast with kind beach near the town, or set_harbour",
  coast_point: "draw_water with sea over the point, or raise land beside it until it is two hexes wide",
  land_alone: "place_town on it, or leave it: it stays scenery",
  landing_shut: "shape_coast with kind cliff, or open the way behind",
  landing_gate: "shape_coast with kind cliff there",
};
