<h1 align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="images/cartographer-readme-dark.svg"><img src="images/cartographer-readme-light.svg" alt="The Cartographer" width="560"></picture></h1>

<p align="center"><i>Draw a campaign map by hand, in 3D, alone or side by side with an AI.<br>Made for Total War: WARHAMMER III first, and meant for any world.</i></p>

> [!IMPORTANT]
> **Early prototype, December 2026.** You can draw a whole map with it today. It does not replace CAIME, Terry or BOB yet: it is the place where you
> compose a map before them. [What works, what does not](#what-works-what-does-not) says exactly what has been seen in the game and what has not.

[What it is](#what-it-is) · [Install](#install) · [First steps](#first-steps) · [The tools](#the-tools) · [Working with an AI](#working-with-an-ai) ·
[What works, what does not](#what-works-what-does-not) · [Roadmap](#roadmap) · [Contributing](#contributing) · [Credits](#credits) · [Licence](#licence)

<p align="center"><img src="images/window.jpg" alt="The window of The Cartographer on its example map: mountains, a lake, a river, a castle, and the tools around them" width="900"></p>

<a name="what-it-is"></a>

## <img src="images/title-what-it-is.svg" alt="What it is" width="100%">

The Cartographer opens a campaign map as a 3D table that you shape with your mouse. You trace a crest, and a mountain range rises. You trace a river,
and it digs its own bed. You found a town, and the ground is levelled for it.

- **You see the map as the player will.** One view is close to the campaign camera. A parchment map shows the whole land.
- **It knows the rules of a campaign map.** It warns you about a pass that is too narrow, a town that no army can reach, a road that leads nowhere.
- **It counts in turns.** Measure a march between two towns, and see the narrowest point on the way.
- **Nothing is ever lost.** The map is a list of gestures. Each one is saved as you go, and can be undone.
- **An AI can sit at the same table.** It has the same gestures as you, on the same map. Yours bear a red seal, its own a blue one.

### Is it for me?

| You are | What you can do with it |
|---|---|
| **New to modding** | Draw your first map without any other tool, and learn what makes a map playable from the warnings |
| **A modder with a CAIME or Terry project** | Open a copy of it, look at it in 3D, try ideas and measure marches. Your project is only read, never changed |
| **A writer or a game master** | Draw a land of your own, and take home the 3D pictures and the parchment map |
| **A developer** | Drive it from an AI through [MCP](#working-with-an-ai), or read the exported files in your own scripts |

### Where it stands among the other tools

A campaign map of WARHAMMER III goes through several programs. If you have never met them, here is who does what:

| Tool | Its job | And The Cartographer? |
|---|---|---|
| **CAIME** | Says what each hex is: land or sea, region, road, climate. Writes the map data that the game reads | Draws land, water, roads and regions. It does not write the map data |
| **Terry** (Assembly Kit) | Shapes and paints the ground, places objects, lights and effects | Shapes, paints and places objects. No fire, smoke, sound or lighting yet |
| **BOB** (Assembly Kit) | Compiles everything for the game | Does not replace it, and is not meant to |

<details>
<summary><b>Ten words to know</b></summary>

| Word | Meaning |
|---|---|
| **Hex** | One cell of the map. Armies walk from hex to hex. Everything here is measured in hexes |
| **Town** | A settlement. It takes 19 hexes: its own, and two rings around it |
| **Region** | The land that belongs to one town |
| **Province** | A few regions side by side, four at most here |
| **Pass** | A way through the mountains. An army needs at least 3 hexes |
| **Ford** | A place where armies wade a river |
| **March** | The way of an army between two places, counted in turns |
| **Gesture** | One thing you did: a range, a road, a forest. It can be undone alone |
| **Assembly Kit** | The free modding tools of Creative Assembly, on Steam |
| **MCP** | The common language that lets an AI use a program. See [Working with an AI](#working-with-an-ai) |

</details>

<a name="install"></a>

## <img src="images/title-install.svg" alt="Install" width="100%">

You need **Windows** and about ten minutes. You do not need the game to begin.

1. **Install [Node.js](https://nodejs.org)**, version 22 or later. It runs the program. Keep every choice as proposed.
2. **Install [Python](https://www.python.org) 3.12.** It writes the exports. On its first screen, tick **Add python.exe to PATH**.
3. **Download The Cartographer.** At the top of this page, click the green **Code** button, then **Download ZIP**. Unzip it where you like.
4. **Open a terminal in that folder**: right-click inside it, then **Open in Terminal**. Paste this line and press Enter:

   ```
   pip install -r requirements.txt
   ```

5. **Double-click `lancer.cmd`.** The window opens on the example map.

You also need a browser with WebGL2, such as Microsoft Edge, which Windows already has.

The program answers on your own computer only, at `http://127.0.0.1:4520`. It stops by itself after twenty minutes without use.

| Only for some steps | For what |
|---|---|
| WARHAMMER III and its Assembly Kit | Seeing your map with the game's own models |
| [Blender](https://www.blender.org) | The *Fine render* picture |

<details>
<summary><b>Something does not start?</b></summary>

The window says which program is missing and what it is for. Write its path in `settings.json`, a small file created on the first start:

```json
{ "browser": "", "python": "", "blender": "", "game": "" }
```

Leave a line empty to let the program look in the usual folders. Write paths with `/`, and give the folder of WARHAMMER III for `game`.

Still stuck? Open an issue with the bug form. A beginner's question is a good question.

</details>

<details>
<summary><b>See the map with the game's own models</b></summary>

The example is drawn with simple shapes of our own. To see it with the models, trees and grounds of your game:

1. In the window, click **Export**.
2. In the folder of the tool, run `python engine/extract.py my-map maps/example/export/output`. It takes about half a minute.
3. Open `my-map` with `Ctrl+O`.

This only reads the game. **No game file comes with this repository**: they belong to Creative Assembly, so they are read from your own installation.
The new map holds some of them, so keep your `maps` folder to yourself. To share a map, share its export folder.

</details>

<a name="first-steps"></a>

## <img src="images/title-first-steps.svg" alt="First steps" width="100%">

### Your first valley, in ten minutes

1. **Look around.** Drag to travel, use the wheel to move closer, hold the right button to turn.
2. **Raise a range.** Press `3`, click a few points along the crest, then double-click.
3. **Open a way through.** Press `4`, and draw the pass from one valley to the other. Keep it at least 3 hexes wide.
4. **Draw a river, then a road.** A road builds its own bridges, so the river comes first.
5. **Found a town**, and link it with a road.
6. **Plant a forest** at the foot of the mountains.
7. **Read the Warnings** on the right. Some have a **Fix it** button.
8. **Compare** with `C`: the map before, the map now, and a line to drag between them.

Not happy with something? `Ctrl+Z`. Your work is saved as you go.

**Three habits of a good map**

- Draw in the order of nature: relief, water, roads, towns, forests, then details.
- Join mountains into ranges, and let the passes decide where armies meet.
- Look from the **Game** camera often. What is lovely from above can be hidden from the player.

### Then a map of your own

| In the File menu | You begin with |
|---|---|
| **New map** | Bare land, an island, or the open sea to raise land from |
| **New map**, *Real relief* | The heights of a picture: a grey image, or a GeoTIFF of the real Earth |
| **Open a CAIME or Terry project** | A copy of a map made with those tools, whole or in part, up to 480 hexes a side |

<p align="center"><img src="images/parchment.jpg" alt="The parchment map of the example" width="640"></p>

<details>
<summary><b>Around the window</b></summary>

| Where | What you find |
|---|---|
| Menus | **File** (new, open, save, picture, fine render, export), **Edit** (undo, redo, delete, compare), **View** (camera, layers, parchment), **Help** |
| Bar under the menus | Undo, redo, compare, camera, **Layers**, picture, full view, help |
| Left | The tools, by family: Select, Terrain, Water and roads, Nature, Towns, Check |
| Right | The settings of the tool, then **Warnings**, **History** and **Marches** |

</details>

<details>
<summary><b>Every key</b></summary>

| Gesture | Keys |
|---|---|
| Travel | Drag, arrows, or `W` `A` `S` `D` (`Z` `Q` `S` `D` on a French keyboard) |
| Turn and tilt | Right-drag, `Q` and `E` |
| Move closer | Wheel |
| Travel with any tool | `Space` or middle-drag |
| Choose a tool | `1` to `=`, and `U`, `V`, `T`, `X`, `B` |
| Brush size | `Shift` + wheel, or `[` and `]` |
| Brush strength | `Ctrl` + wheel |
| Turn what you place | `R`, or `Shift` + wheel |
| The opposite gesture | `Shift` while painting |
| Finish a line | Double-click or `Enter` |
| Take back a point | `Backspace` |
| Undo, redo | `Ctrl+Z`, `Ctrl+Y` |
| Delete the selected object | `Del` |
| Open a map, save, save a picture | `Ctrl+O`, `Ctrl+S`, `P` |
| Compare | `C` |
| Parchment map | `M` |
| Names, army view, contours, trees, light | `N`, `J`, `K`, `L`, `I` |
| Full view | `F` |
| Help | `H` |
| Leave, cancel | `Esc` |

</details>

<a name="the-tools"></a>

## <img src="images/title-the-tools.svg" alt="The tools" width="100%">

Rest the mouse on a tool, and its picture moves to show what it does to the land.

| | Tool | What it does | Good to know |
|---|---|---|---|
| <img src="images/tools/select.svg" alt="" width="36"> | **Select** | Pick a mountain, a town, a river or a road, then drag it | Pull a river and its old bed closes |
| <img src="images/tools/sculpt.svg" alt="" width="36"> | **Sculpt** | Raise, lower, flatten or smooth the land, soften slopes, break it into rock | `Shift` does the opposite |
| <img src="images/tools/mountains.svg" alt="" width="36"> | **Mountains** | Raise a whole range from its crest line | Foothills, rock and peaks follow |
| <img src="images/tools/pass.svg" alt="" width="36"> | **Pass** | Carve a way through | An army needs at least 3 hexes, and 5 is comfortable |
| <img src="images/tools/ramp.svg" alt="" width="36"> | **Ramp** | Climb evenly from one point to another | Leads an army up to a plateau |
| <img src="images/tools/river.svg" alt="" width="36"> | **River** | Draw a river that digs its bed and never climbs | It joins the river or lake it meets. You say who crosses it: on foot, or only by its bridges |
| <img src="images/tools/water.svg" alt="" width="36"> | **Water** | Paint lakes, seas and marshes, fill a hollow, open a ford, make a waterfall | `Shift` dries it up |
| <img src="images/tools/road.svg" alt="" width="36"> | **Road** | Draw a road that evens the ground and clears the trees | It builds its bridges, and shows how the marches change as you draw |
| <img src="images/tools/forest.svg" alt="" width="36"> | **Forest** | Plant or clear trees | *Natural* picks the right trees for each height |
| <img src="images/tools/ground.svg" alt="" width="36"> | **Ground** | Lay meadow, earth, stones and rock by the slope, or paint one ground | Softens the border between two grounds |
| <img src="images/tools/fields.svg" alt="" width="36"> | **Fields** | Paint fields, rocks or flowers | They keep off roads and water |
| <img src="images/tools/town.svg" alt="" width="36"> | **Town** | Found a town or a castle on levelled ground | The ring shows its 19 hexes |
| <img src="images/tools/borders.svg" alt="" width="36"> | **Borders** | Share the land among the towns, push a border with the mouse, and say who holds each region | New borders follow rivers and crests. With the Assembly Kit, choose the owner among the factions of the game |
| <img src="images/tools/objects.svg" alt="" width="36"> | **Objects** | Place a house, a ruin, a tower | With the game installed, search some 2,600 of its campaign objects |
| <img src="images/tools/passage.svg" alt="" width="36"> | **Passage** | Close or open the ground to armies | Red is closed, gold is a road, blue is deep water |
| <img src="images/tools/measure.svg" alt="" width="36"> | **Measure** | Count the turns between two places | It shows the narrowest point |
| <img src="images/tools/armies.svg" alt="" width="36"> | **Armies** | Place a lord or an army, and drag its banner | It tells what is wrong with the ground |

Click a town or a landmark and choose **Write about it** to keep a sheet: your text, a picture, and lines of your own such as *Population* or *Ruler*.

<p align="center"><img src="images/army-view.jpg" alt="The army view: roads in gold, the pass open between closed rock in red" width="820"><br><i>The army view (<code>J</code>): the road in gold, the closed rock in red.</i></p>

<a name="working-with-an-ai"></a>

## <img src="images/title-working-with-an-ai.svg" alt="Working with an AI" width="100%">

You do not need an AI to use The Cartographer. If you have one, it can draw with you: you describe a place in plain words, it draws it, you correct it
with your mouse, and it carries on from there.

**What it is good for**

- **A first draft.** *"Close the north with a range, leave one pass, and guard it with a village."*
- **Dull work.** *"Soften every border the warnings complain about."*
- **A second look.** *"Which towns are too far from each other? Show me the weakest pass."*
- **Learning.** *"Why does this road have a warning, and what would you do?"*

### How it works

An assistant such as Claude can write, but it cannot move your mouse inside a program. **MCP**, the
[Model Context Protocol](https://modelcontextprotocol.io), is a common language that programs use to say: *here are the things I can do, ask me*. The
Cartographer speaks it. It offers your assistant about fifty actions, such as *raise mountains*, *draw a river*, *look* or *check*.

<p align="center"><img src="images/ai-how-it-works.svg" alt="You talk to your assistant. The assistant uses the MCP server. The server and the window share one map on your computer." width="880"></p>

Each time the AI draws, it gets back two things: **a picture** of the place, and **the new warnings** it has caused. So it can look, see that a road
leads nowhere, and mend it. If your window is open, you see its gestures arrive under a blue seal.

### Connect it

You need an assistant that can start an MCP server on your own computer. Replace `C:/path/to/the-cartographer` with your own folder, and keep the `/`.

**Claude Code**: run this line in a terminal, then open a new session.

```
claude mcp add cartographer -- node C:/path/to/the-cartographer/mcp.mjs
```

**Claude Desktop, and most others**: add this to the MCP settings of the assistant, then restart it. In Claude Desktop, they are under **Settings**,
**Developer**, **Edit Config**.

```json
{
  "mcpServers": {
    "cartographer": { "command": "node", "args": ["C:/path/to/the-cartographer/mcp.mjs"] }
  }
}
```

To check, ask: *"Give me an overview of the map in The Cartographer."* It should answer with the towns, the rivers and a parchment map. The program starts
by itself, even if the window is closed. We have used it with Claude Code only: tell us how it goes with yours.

### An example, from bare land

This valley was drawn through MCP alone, with nobody at the mouse. The request would be:

> *Make a new map of 100 by 72 hexes. Close the north and the east with mountains, and leave one pass to the north, guarded by a village. A stream feeds
> a lake, and a river runs from the lake to the west. Add a second village to the south, with a road from one end to the other.*

<p align="center"><img src="images/ai-before-and-now.jpg" alt="Before: bare land. Now: two mountain ranges, a pass, a lake, a river, two villages, forests and fields" width="900"></p>

Behind that sentence, the AI sends gestures like these, all in one call named `draw_many`:

```json
[
  { "tool": "raise_mountains", "args": { "points": [[0,16],[28,15],[56,14],[99,11]], "height": 5, "width": 15 } },
  { "tool": "carve_pass", "args": { "points": [[50,1],[49,10],[52,18],[50,27]], "width": 5, "road": true } },
  { "tool": "place_town", "args": { "name": "Passwatch", "at": [50,33] } }
]
```

And this is what it reads in return:

```
draw_river was refused: Hex -1, 56 is off the map, which is 100 columns by 72 rows
! This road leads nowhere: take it on to a town or a landmark, or wipe off its end (hex 50, 25)
```

The river had left the map by one hex, and the road stopped short of the village. Both were put right in the next call. Then `measure_march` gave the
answer that matters to a player: **2.4 turns from the southern village to the far side of the pass, 4.3 hexes at its narrowest.**

<p align="center"><img src="images/ai-parchment.jpg" alt="The parchment map of the same valley" width="560"></p>

### Ask well, get a better map

1. **Give a place and a purpose**, not only a shape: *"a pass that three armies would fight for"*.
2. **Ask for one area at a time**, then look at it together.
3. **Ask it to look and to check** before it says that it has finished.
4. **Mend with your mouse** what is quicker to show than to say.

<details>
<summary><b>What the AI can do, by family</b></summary>

| Family | Actions |
|---|---|
| Read the map | `map_overview`, `look`, `parchment`, `inspect`, `check`, `measure_march`, `list_regions`, `history` |
| Land | `raise_mountains`, `carve_pass`, `build_ramp`, `shape_land`, `smooth_land` |
| Water | `draw_river`, `bend_river`, `set_river`, `draw_water` |
| Roads | `draw_road`, `move_road`, `smooth_road`, `erase_road`, `fix_bridge` |
| Nature and ground | `forest`, `dress`, `natural_ground`, `soften_border`, `paint_ground` |
| Towns, regions, armies | `place_town`, `set_holding`, `share_land`, `claim_land`, `set_province`, `list_factions`, `place_army`, `set_passable` |
| Objects and texts | `list_library`, `see_objects`, `place_object`, `move_object`, `remove_objects`, `name_landmark`, `write_sheet`, `read_sheet` |
| Maps | `list_maps`, `new_map`, `open_project`, `final_render`, `export_map` |
| All together | `draw_many`, `undo`, `redo` |

A good session follows this order: `map_overview` to read, `draw_many` to compose, `look` to judge, `check` before the end.

Positions are `[column, row]` in hexes. **Row 0 is the north edge**, and rows grow to the south. The name of a town works too.

</details>

### Good to know

- **You stay the author.** By default, `undo` takes back the AI's own gestures and leaves yours in place.
- **It cannot reach your game.** The AI has no action that starts WARHAMMER III, writes into it or publishes anything.
- **Your map stays on your computer**, but what the AI reads and the pictures it looks at go to the company behind your assistant, like the rest of your
  conversation.
- **It makes mistakes**, above all of taste: straight rivers, even forests, empty corners. The warnings catch what breaks a map, not what makes it dull.
- **It can invent lore.** Check names and stories before you share them.

<a name="what-works-what-does-not"></a>

## <img src="images/title-what-works-what-does-not.svg" alt="What works, what does not" width="100%">

A pretty picture in a tool proves nothing about the game, so we keep the two apart.

### ⚔️ Seen in the game

Checked in WARHAMMER III on **one test map, on one computer**, with preparation scripts that are not in this repository yet.

- Hills, lakes, rivers and forests stand where they were drawn. Single trees may move.
- A river pulled to another course flows without a gap, and its old bed is grass.
- An army stops at the bank of a closed river. It wades an open one, at the price the tool had announced.
- Roads and bridges meet on both sides. The game lays roads hex by hex, so small differences remain.
- Waterfalls fall in the right place, **but too pale**: they still look like a sloping river.

### 🧭 Works in the tool, not seen in the game yet

- **Lines that hold together.** A river or a road snaps to what it meets, with a true confluence or crossroads. Hold `Alt` to stay free.
- **A land that answers.** Raise the ground over a river, and it digs, goes round, stops or falls.
- **Regions, provinces, borders, and who holds them.** They are not sent to the game.
- The objects searched in the whole game library, and the armies you add.
- A CAIME or Terry project opened as a copy.
- A map from real heights. Tried with files we made, not with a real piece of the Earth.
- Times of march. The price of a ford was measured in the game; the length of a turn is our own estimate.
- A river marked for ships is only closed to armies. **Ships do not sail on it.**

### 🔨 Not there yet

- **From your map to the game, by yourself.** You still need CAIME and its Map Data export first, then BOB. The last steps only work for our test map.
- **One library for every tree, ground and object of the game.** Today you can only search its campaign objects by name, with the game installed.
- Fires, smoke, sounds, lighting by region, painted snow.
- Ports and landing beaches.
- Tilting an object, or copying a group of them.
- Anything other than Windows.

<a name="roadmap"></a>

## <img src="images/title-roadmap.svg" alt="Roadmap" width="100%">

These are directions, not promises, and the order is open to discussion.

1. **Any region to the game.** Regions, owners, first armies and borders sent from your map, with Terry and CAIME no longer needed for that road. The
   compilers of Creative Assembly stay.
2. **The full palette.** One library for every tree, ground and object of the game, with favourites, and the colour of the water, river by river.
3. **An AI that can write a small program**, in a closed sandbox, to shape a whole land and look at the result without the window.
4. **Other worlds.** The rules of WARHAMMER III move to a file of their own, so that another game, or no game at all, can have its own.
5. **A land from nothing.** A random map with believable coasts, rivers and climates, which you then make yours.

<a name="contributing"></a>

## <img src="images/title-contributing.svg" alt="Contributing" width="100%">

Modders, artists, developers and curious players are welcome. **You do not need to write code**: a clear bug report, a march timed in the game, or the
place where this page lost you is worth a lot.

Start with [`CONTRIBUTING.md`](CONTRIBUTING.md), then pick something in [`FIRST-TASKS.md`](FIRST-TASKS.md).

<a name="credits"></a>

## <img src="images/title-credits.svg" alt="Credits" width="100%">

- **LeyZee**: idea and direction. The code is written with the help of an AI assistant.
- **Creative Assembly**: the game and its Assembly Kit.
- **The CAIME team**, whose toolkit makes campaign maps possible.

This is an unofficial fan project. It is not affiliated with or endorsed by Games Workshop or Creative Assembly. Warhammer is a
trademark of Games Workshop, and Total War is a trademark of Creative Assembly.

<a name="licence"></a>

## Licence

Copyright © 2026 LeyZee and contributors. The Cartographer is free software under the [GNU General Public License, version 3](LICENSE).

- You may use it, study it, change it and share it.
- If you share a changed version, it stays under the same licence, with its source code.
- It comes without any warranty.

The licence covers the code and the drawings of this repository. It gives no right over the game, its files or its names. Your maps are yours: using the
tool does not put them under this licence.
