# Reference

<!-- Written by tools/docs.mjs from the program itself. Do not edit: your change would be lost at the next version. -->

Version 0.5.0. This page is written from the program, so it always says what this version does.

## Tools

| Family | Tool | Key | What it does |
|---|---|---|---|
| Select | **Select** | `1` | Drag to travel. Click a mountain, a town, a river or a road to select it, then drag it. |
| Select | **Bulldozer** | `G` | What is red goes when you press. One undo brings the whole pass back. A town is asked about before it goes. |
| Terrain | **Sculpt** | `2` | Hold and move. Shift does the opposite. |
| Terrain | **Mountains** | `3` | Draw the crest line. Foothills, rock and the game's own peaks follow. |
| Terrain | **Pass** | `4` | Draw it from one valley to the other. An army needs at least 3 hexes. |
| Terrain | **Ramp** | `U` | Click the foot, then the top. The climb is even from one to the other. |
| Terrain | **Move land** | `'` | Draw a line around the land. Then pull it where it should go, and turn it by its ring. Its towns, woods, roads and rivers go with it. |
| Water, roads | **River** | `5` | It runs from its higher end to its lower one, digs its bed and never climbs. |
| Water, roads | **Water** | `V` | Paint the water: it digs its bed and its banks. Shift dries it up. |
| Water, roads | **Coast** | `,` | Brush along the shore. A fleet lands on a beach or in a harbour, and nowhere else. Shift does the opposite. |
| Water, roads | **Road** | `6` | Draw or wipe off a road |
| Nature | **Biome** | `;` | Paint a whole land: ground, woods, rocks, mountains and snow together |
| Nature | **Forest** | `7` | Plant, change or clear a forest |
| Nature | **Ground** | `8` | The game's own grounds, from the meadow to the rock. |
| Nature | **Tint** | `.` | Wide soft patches, lighter or darker, over any ground: they break its repetition. Shift does the opposite. |
| Nature | **Snow** | `Z` | Paint the snow. It stays thin on the roads and around the towns, as in the game. Shift melts it. |
| Nature | **Fields** | `T` | Paint them on the land. They keep off the roads and the water. Shift clears them. |
| Nature | **Light** | `/` | Click a land to see its light. Drag from it to pour that light over its neighbours. |
| Towns | **Town** | `9` | The ground is levelled and cleared around it. The ring shows its 19 hexes. |
| Towns | **Borders** | `X` | Press inside a region, or a sea, and push: it grows over its neighbour. Shift gives the ground to the one chosen here, wherever you paint. |
| Towns | **Land rules** | `\` | Choose what to paint, then its value, and brush the land. Shift gives it back to what the land says. |
| Towns | **Objects** | `0` | Take one, then click on the ground. Click again for another. |
| Towns | **Scenes** | ``` | Choose one, then click on flat ground. The trees make room for it, and it moves as one afterwards. |
| Check | **Passage** | `-` | Red is closed to armies, gold is a road, blue is deep water. |
| Check | **Measure** | `=` | Click where the army starts, then where it goes. |
| Check | **Armies** | `B` | Click where the army stands. Drag any banner to move it: it says at once what is wrong with the ground. |

## Keys and gestures

| To do this | Use |
|---|---|
| Travel | Drag, WASD |
| Turn and tilt | Right-drag, Q, E |
| Move closer | Wheel |
| Travel with any tool | Space + drag |
| Back to where you were | Backspace |
| Parchment map | M |
| Full view | F |
| Travel, in full view | Push an edge |
| Tools | 1 to = |
| Brush size | Shift + wheel, [, ] |
| Brush strength | Ctrl + wheel |
| The opposite gesture | Shift + while painting |
| Finish a line | Double-click, Enter |
| Take back a point | Backspace |
| Turn what you place | R |
| Take the object under the pointer | O |
| Names | N |
| Trees | L |
| Lords and armies | Y |
| Where armies can go | J |
| Contours | K |
| Light of the game, or neutral | I |
| Before and now | C |
| Undo | Ctrl + Z |
| Redo | Ctrl + Y |
| Select several objects | Shift + click |
| Copy | Ctrl + D |
| Hold together | Ctrl + G |
| Delete what is selected | Del |
| Open a map | Ctrl + O |
| Save a picture | P |
| This page | H |
| Leave, cancel | Esc, right click |

## The 84 actions an AI or a script can call

`node mcp.mjs help draw_river` gives the parameters of one of them.

| Action | What it does |
|---|---|
| `guide` | How to work here, for an AI that has never seen this map table: everything in one page, with the whole recipe of a small region. |
| `read_area` | A frame of the map without a picture, one value a hex: terrain as letters, or height, slope or region as numbers. |
| `read_line` | From a place to another, or along points: every hex a line crosses, in order: height, slope, terrain, road, town, region, and whether an army passes. |
| `find_places` | Where a town fits in a frame, the best first: 19 dry, open and nearly level hexes, no river bed within 4 hexes, armies able to come there from the towns that exist. |
| `fix_warnings` | Mend the warnings that have an exact repair: bridges and banks, rivers that stop on dry land, objects the game does not have, borders between grounds, twin peaks, stray pieces of regions, quays, seas and coasts without a decision. |
| `list_factions` | The factions of the game, read from the Assembly Kit on this computer: name, people and key. |
| `map_overview` | Start here. |
| `look` | See the map in 3D, from the camera you choose. |
| `campaign_sheet` | What a player reads and chooses in the menu of the game: name, description, lords, victories, picture. |
| `start_sheet` | The first turn on one sheet, faction by faction: its capital, its other regions, its lords and how far they stand from home, and what is still missing (no lord, no start screen in the game, a town without a region, a province too large). |
| `list_regions` | Every region: its hexes, its province, its owner and its neighbours, province by province. |
| `minimap_layers` | Save the drawing as transparent PNG layers in the folder of the map: paper, woods, mountains, borders, all-in-one. |
| `parchment` | The parchment map, with numbered warnings if wanted. |
| `check` | Every warning (passes under 3 hexes, unreachable towns, dead-end roads, rivers that vanish, empty land, repeated peaks) and every march in turns. |
| `inspect` | What is at a hex: height, slope, ground, whether armies pass, and the objects around with their ids. |
| `read_sheet` | What the author wrote about a town or a landmark, or which places have a sheet when no name is given. |
| `check_walls` | Can the walls of a town that holds a pass be walked round? Answers twice: what the hexes let an army do, and what the eye believes from the picture. |
| `measure_march` | The fastest march of an army between two places: turns, and the narrowest point on the way. |
| `undo` | Take back your own last gestures; what others did since stays. |
| `redo` | Do again what was just undone. |
| `history` | Every gesture made on the map, with who made it. |
| `see_objects` | Pictures of objects of the game, to choose before placing them. |
| `list_library` | The objects that can be placed: with whole_game about 2800 of the game, else those this map uses already. |
| `final_render` | The view painted by Blender, with softer light and shadows. |
| `play_map` | Take the map to the game, as the button Play my map does: hexes, land, pack, first turn, then the game opens on it. |
| `export_map` | Write the map as files: heights, ground, terrain and roads as pictures, objects as a Terry layer, and the rest in map.json. |
| `this_computer` | Whether the game and its Assembly Kit are on this computer, where, and what to do when one is missing. |
| `list_maps` | The maps that exist, with their size and their towns. |
| `return_points` | The map as it was at earlier dates: one point is kept by itself every ten minutes of drawing. |
| `new_map` | Begin a map: bare land, an island, the open sea to raise land from, or the relief of a picture of heights (a GeoTIFF of the real Earth, or a grey tif or png). |
| `open_project` | Open a map made with CAIME (map.hex) or Terry (.terry), as a copy: the project itself is only read, never changed. |
| `settle_gesture` | After a new terrain, check lists the gestures that no longer agree with the land. |
| `draw_many` | Several gestures in one call, in order, with one check and one picture at the end. |
| `shape_land` | Raise, hollow or level the land along a line or at a point, with a soft edge. |
| `share_land` | Regions: share the land among the towns, each one taking what its armies reach first, so that borders fall on rivers and crests. |
| `claim_land` | Give the land along a line, or at a point, to a region: this is how a border is pushed onto a stream, a crest or a wood. |
| `set_holding` | Say whether a town holds a region. |
| `set_light` | Light and weather of some regions, or of the whole map. |
| `set_province` | Put regions in a province, or give one region another name. |
| `smooth_land` | Smooth, or roughen, the land along a line, or bring its slopes down to an angle. |
| `raise_mountains` | Raise a mountain range along a crest line: foothills, rock, snow, closed ground, and the game's own mountains standing on it. |
| `carve_pass` | Carve a pass that armies can walk, from one valley to another. |
| `fix_bridge` | Bring both banks of a bridge to the height of its deck, when check says the ground covers it or that it hangs. |
| `build_ramp` | Build a ramp: an even climb from the ground of the first point to the ground of the last. |
| `move_land` | Move a whole piece of land, turned if you like: its relief, grounds, woods, towns, roads, whole rivers and lakes, regions and armies go with it. |
| `draw_river` | Draw a river. |
| `bend_river` | Give a river that is already on the map another course. |
| `set_river` | Say who crosses a river, from its source to its mouth: armies on foot, armies by its bridges only, or ships. |
| `draw_road` | Draw a road. |
| `move_road` | Lead a road that is already on the map, painted or drawn, another way. |
| `smooth_road` | Put a road that wanders back in the line of the game's own roads: its small bends go, it never turns by 120 degrees between two hexes, and it keeps its ends, its bridges and its distance from the other roads. |
| `erase_road` | Wipe a road off the map: its drawing, its passage and its bridges. |
| `bulldoze` | Take away everything under a brush, along a line or at a point: objects, trees, mountains, roads with their bridges, rivers, lakes and seas. |
| `tint_ground` | Tint the ground without changing its texture: wide soft patches that break its repetition. |
| `paint_snow` | Lay snow on the ground, or melt it: more or less than the height alone gives. |
| `set_land_rule` | Say hex by hex what the land does, over what it says by itself: its climate, the losses of armies that stop there, the kind of battlefield, the look of corruption. |
| `set_siege_map` | Which map of the game a town is besieged on. |
| `dress` | Fields (wheat, crops, vines, in parcels along the nearest road), rocks (boulders in heaps), marks (mud, stones and roots laid flat on the ground, by where they fall; they come from the game) or flowers and bushes, along a line or at a point. |
| `paint_land` | Dress a place as a whole land of the game, in one gesture: its grounds, woods, rocks, the shape of its mountains, its snow and its climate, in the amounts measured on the game's own map. |
| `forest` | Plant or clear trees along a line or at a point, or change the kind of those that stand there: same places, other trees. |
| `draw_water` | Lakes and seas. |
| `natural_ground` | Lay natural ground along the points: meadow, dry grass, earth, stones and rock, each where the slope and the rock beside it ask for it (a soft hilltop stays grass), with the widths and the grained borders measured on the game's own mountains. |
| `soften_border` | Soften the border between two grounds that meet too sharply: the grounds in between come in. |
| `paint_ground` | Paint one of the game's ground textures. |
| `set_passable` | Open or close ground to armies, without changing how it looks. |
| `set_town_model` | Give a town another model: one of the game, or one made by hand for this place, with its own rock, walls and bridge. |
| `place_town` | Found a town. |
| `shape_coast` | Where a fleet can land. |
| `set_harbour` | Make a town a harbour, or take it back from the shore. |
| `draw_wall` | Draw a whole wall in one gesture: whole pieces of one model meet without a gap along the line, a tower of the same family stands at each corner, and the wall goes down a slope in steps. |
| `place_scene` | Set down a small place composed with care out of the game's own objects: a farm, a camp, a shrine. |
| `place_object` | Place one object or one mountain of the game, standing, tipped over, raised or on another object. |
| `move_object` | Move, turn, tip over, resize, raise, lock or group objects, or move a town. |
| `replace_objects` | Another object in the place of these ones: each keeps its place, its facing, how it is held, and the room it took on the ground. |
| `copy_objects` | The same objects again, a little further, each turned, sized and held as the first ones are. |
| `link_objects` | Link objects into a set, such as a farm: what changes in one copy changes in all, wherever each stands and however it is turned. |
| `place_copy` | Place one more copy of a linked set (see link_objects). |
| `ground_to_object` | Bring the ground to the foot of objects that stand too high or too low: they do not move, the land rises or sinks under them and joins the land around. |
| `remove_objects` | Remove objects by id (from inspect). |
| `place_army` | Say where a lord or an army stands on the first turn, or where an invasion comes in. |
| `set_minimap` | The minimap, or the map seen from very far (zoomed). |
| `edit_campaign` | Change the campaign sheet: only the fields you give. |
| `write_sheet` | Write the sheet of a town or a landmark: free text, and fields of your own such as Population or Ruler. |
| `name_landmark` | Write the name of a landmark on the map. |

## Sizes

The largest map is 2,048 × 2,047 hexes.
