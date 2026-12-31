<h1 align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="images/cartographer-readme-dark.svg"><img src="images/cartographer-readme-light.svg" alt="The Cartographer" width="560"></picture></h1>

<p align="center"><b>The Cartographer is a free 3D campaign map editor for modding Total War: WARHAMMER III (Warhammer 3).</b><br><i>Draw with your mouse. For modders, and for anyone who has never made a mod. Draw a line, and a mountain range rises. No code, no painting hex by hex.</i></p>

<p align="center"><a href="https://github.com/LeyZee/the-cartographer/releases/latest/download/The-Cartographer-Setup.exe"><img src="images/download.svg" alt="Download The Cartographer for Windows: trial version 0.5.1, one file, 65 MB, free" width="400"></a><br><sub>Windows 10 or 11. Windows will show a warning: <a href="#install">here is why, and what to click</a>.</sub></p>

<p align="center"><img src="images/window.jpg" alt="The window of The Cartographer on its example map: mountains, a lake, a river, a castle. The Biome brush is in hand, with its lands on a shelf below, and the seals on the right say what comes next" width="900"></p>

<p align="center"><b>See it in 90 seconds</b><br><sub>The long take in the middle is real, uncut and at normal speed. It was filmed with version 0.3.0. Since then, one red button takes a map to the game.</sub></p>

https://github.com/user-attachments/assets/95314e1b-cdd5-4dee-8190-e7c027ef25a6

<p align="center"><b>Free and open source</b> · <b>Windows</b> · <b>The game is not needed to draw</b> · <b>English and French</b></p>

> [!IMPORTANT]
> **Early version.** You draw a map, you press **Play my map**, and it becomes a campaign of the game. That last part is young, and few people have tried it:
> [what works, what does not](#what-works-what-does-not) tells you exactly where we are.

<!-- reread: 0.5.1 -->

**New here?** [Install](#install), draw [your first map in ten minutes](#first-steps), then [play it](#play-your-map). There is also a [page on bretonia.dev](https://bretonia.dev/cartographer/).

If The Cartographer helps you make a map, a star here on GitHub helps other modders discover the tool.

[What works](#what-works-what-does-not) · [Questions](#questions) · [Every tool](#the-tools) · [Going further](#going-further) ·
[Working with an AI](#working-with-an-ai) · [How it is built](#how-it-is-built) · [Roadmap](#roadmap) · [Contributing](#contributing)

<a name="what-it-is"></a>

## <img src="images/title-what-it-is.svg" alt="What it is" width="100%">

A *campaign map* is the big map where armies march from town to town, between battles. The Cartographer shows it in 3D, like a model on a table, and you
shape it with your mouse.

- **You draw lines, it shapes the ground.** Draw a river, and it digs its bed down to the sea. Found a town, and the ground is levelled for it.
- **It knows the rules.** It warns you about a pass too narrow for an army, a town that nobody can reach, a road that leads nowhere.
- **It counts in turns.** Click two towns, and read how many turns an army needs, more or less, to go from one to the other.
- **Nothing is lost.** Every gesture is saved as you go, and every gesture can be undone.
- **An AI assistant can edit the same map**, if you want one. The Cartographer does not need it.

| You are | What you can do with it today |
|---|---|
| **New to modding** | Draw a first map, press one button, and play it. Nine small goals, the seals, show you what to do next, and the warnings teach you on the way what makes a map playable |
| **A modder with a CAIME or Terry project** | Open a copy, look at it in 3D, try ideas, measure marches. Then get a clean pack, and the CAIME and Terry projects behind it |
| **A writer or a game master** | Draw a land of your own, and keep the 3D pictures and the parchment map |
| **A developer** | Drive it from an AI or a script, and read the exported files |

<details>
<summary><b>Fifteen words to know</b></summary>

| Word | Meaning |
|---|---|
| **Hex** | One cell of the map. Armies walk from hex to hex, and everything here is measured in hexes |
| **Town** | A settlement. It takes 19 hexes: its own, and two rings around it |
| **Region** | The land that belongs to one town |
| **Province** | A few regions side by side, four at most |
| **Pass** | A way through the mountains. An army needs at least 3 hexes |
| **Ford** | A place where armies wade a river |
| **March** | An army's route between two places, counted in turns |
| **Gesture** | One thing you did: a range, a road, a forest. The map is the list of your gestures |
| **Assembly Kit** | The free modding tools of Creative Assembly, the makers of the game. They are on Steam |
| **Terry** and **BOB** | The programs of the kit that shape the land, and turn it into files for the game. You do not need to open them |
| **CAIME** | A free tool made by modders. It writes the map data that the game reads: hexes, regions, climates |
| **AtlasWH3** and **RPFM** | Two free tools made by modders. The first builds the land for the game, the second packs the files. The Cartographer fetches them and runs them for you |
| **Pack** | The one file that holds a mod. The Cartographer writes yours |
| **First turn** | Where every town, lord and army stands on turn one. Only the game can work it out, so it opens by itself for a minute to do it |
| **MCP** | The common language that lets an AI use a program. See [Working with an AI](#working-with-an-ai) |

</details>

<a name="install"></a>

## <img src="images/title-install.svg" alt="Install" width="100%">

One file installs everything. You need **Windows 10 or 11**, and no administrator.

<p align="center"><img src="images/setup.jpg" alt="Two windows of the setup. First, a bare parchment and the Install button. Then, a small map is drawn, and it says: Ready to draw, with a red button, Open The Cartographer" width="900"></p>

1. **Download it.** Click **[The-Cartographer-Setup.exe](https://github.com/LeyZee/the-cartographer/releases/latest/download/The-Cartographer-Setup.exe)**, 65 MB.
2. **Open it, and pass the warning.** Windows shows a blue window: *Windows protected your PC*. Click **More info**, then **Run anyway**.
3. **Click Install**, then **Open The Cartographer**. It takes 174 MB in your own user folder. Later, you will find it in the Start menu.

**Why this warning?** Windows shows it for a program that it does not know yet and that has no signature, a kind of seal that says who made it. We do not have one yet. The warning does not mean
that something bad was found, and it does not prove that the file is safe either: take it from this page only. The code is all here, and you can [run it from the source](#from-the-source) instead.

**Your antivirus says it is a virus, or the file disappears?** It happened with version 0.4.0, to a player first, then to us: Windows calls its small starter `Trojan:Win32/Wacatac.B!ml`. The last two letters stand for machine learning: it is a guess, from the look of a young program that nobody signed, and not a known virus. Version 0.5.0 starts and scans clean on our
computer, but that guess can change from one day to the next. **Do not turn your antivirus off for us.** Take the version **without an installer** instead: on [the page of the last version](https://github.com/LeyZee/the-cartographer/releases/latest), the file that ends in `without-installer.zip`. Extract it, then
open *The Cartographer* in the folder. No program of ours runs in it, only Node.js and Python, each signed by its makers, and it finds the maps that you already drew. It does not update itself.
And [tell us](https://github.com/LeyZee/the-cartographer/issues/new/choose), with the name that Windows shows in *Windows Security*, then *Protection history*: we report it to Microsoft.

> [!WARNING]
> **This is a trial version.** We have tried this setup on our own computer, and on a new Windows machine of GitHub. It has not yet run on many different computers. If it stops, it says why, and your computer stays as it was.
> [Tell us](https://github.com/LeyZee/the-cartographer/issues/new/choose) what it said: a beginner's question is a good question.

| What you have | What you can do |
|---|---|
| **Windows alone** | Draw, check and export a whole map, with simple shapes and the towns of Bretonnia |
| **WARHAMMER III and its Assembly Kit** | See [the game's own models](#game-models), and choose among its peoples, factions and objects. The kit is free on Steam, under *Tools* |
| **The same, and CAIME** | [Play your map](#play-your-map), or make a mod of it |

The home page opens in Microsoft Edge, which Windows already has, or in Google Chrome. If it is not in English, press the flag at the top. Your work is saved as you go: close the window when you
like, and open The Cartographer again to come back to it.

**New in 0.5**

- **Biome.** One brush paints a whole land: its ground, its woods, its rocks, its mountains, its snow. Sixteen lands, each measured on the game's own map.
- **Seals.** Nine small steps, from bare land to the game. You always see where you are, and *Show me* takes the right tool out.
- **Scenes.** Thirty-two small places to set down in one click. Compose your own, keep them, share them.
- **A surer way to the game.** The game opens on more computers, *Stop* stops, the menu opens on your lord, towns bear their names, vampires begin on corrupted land.
- **Nothing hidden.** Your version and the next one, where your tools are, how much time is left. Thanks to AXB2035, who went the whole way and told us where he had to guess.
- **0.5.1 is a small repair.** During a trip to the game, a click could be lost, even on *Stop*. Not any more, and *Stop* answers at once.

<p align="center"><img src="images/lands.jpg" alt="Six photographs of the game, each a land painted with one brush: Bretonnia, the Empire, the dwarf mountains, Lustria, Grand Cathay and the Chaos Wastes" width="100%"></p>
<p align="center"><sub>Six lands painted with <i>Biome</i>, then played: these pictures come from WARHAMMER III.</sub></p>

The whole list is in the [changelog](CHANGELOG.md).

<details>
<summary><b>Updates, your maps, and how to remove it</b></summary>

**Updates come by themselves, and it tells you.** Every few hours while it is open, The Cartographer asks github.com for the number of the last version ([privacy policy](#privacy-policy)). A word at the top
tells you when one is ready: press **Restart now**, or it is put in place the next time you open the program. *Help*, then *Version and updates*, says which one you have, and looks at once. If it does not start, the former one comes back. To stop this, untick **Keep it up to date** at the end of the setup, or later: in the
Windows settings, under **Apps**, find The Cartographer and choose **Modify**.

**Where your maps are.** In `Documents\Cartographer Maps`, away from the program. If OneDrive keeps your Documents, they are in `Cartographer Maps` in your user folder
instead. The *New map* page shows the exact place under *Where it is kept*.

**To remove The Cartographer**, uninstall it from the Windows settings, under **Apps**. Your maps stay where they are. If you made a mod, press **Take it out** on its page first: otherwise its pack stays among your mods, like any other.

</details>

<a name="from-the-source"></a>

<details>
<summary><b>Without the setup: run it from the source</b></summary>

For developers, or if you would rather not run a file that is not signed.

1. Install [Node.js](https://nodejs.org), the version marked **LTS** (22 or later).
2. At the top of this page, click the green **Code** button, then **Download ZIP**. Extract it to a folder that will stay there.
3. Double-click `The Cartographer.cmd`. A small black window waits in the taskbar: it is the program itself. After you close the map, it stops by itself within twenty minutes or so.
4. To export a map or use the game's own models, install [Python 3.12](https://www.python.org/downloads/release/python-31210/) too. Tick **Add python.exe to PATH** on its first
   screen, then type this line in a terminal opened in the folder of The Cartographer:

   ```
   pip install -r requirements.txt
   ```

If a program is installed but not found, write its path in `settings.json`, which appears beside `The Cartographer.cmd` after the first start. Use `/` in the path, and leave a line empty
to let the program look in the usual places:

```json
{ "browser": "", "python": "", "blender": "", "game": "", "caime": "" }
```

This copy does not update itself: download the new ZIP, and extract it to a new folder. On its home page, choose **Open a map** and give it the folder of each of your maps, once.
A map made [with the game's own models](#game-models) is in the `maps` folder of the old copy: take it with you.

</details>

<a name="first-steps"></a>

## <img src="images/title-first-steps.svg" alt="First steps" width="100%">

### Your first map, in ten minutes

You will draw a small country: a wall of mountains, one pass, two towns, and the sea to the south. At the end, it looks like this:

<p align="center"><img src="images/first-map.jpg" alt="The finished map: a range from edge to edge, a road through its only pass, two towns, a river running to the sea. The panel reads: March 1.9 turns, narrowest place 4.3 hexes" width="900"></p>

1. **Begin a map.** On the home page, press **New map**. Give it a name, and a size of 120 by 90 hexes: about six turns to cross. Under
   *Start from*, a small drawing of the land has four buttons around it, N, E, S and W: click **S** to put the sea to the south. North is at the top. Then click **Begin**.
2. **Look around.** Drag to move the view, turn the wheel to move closer, hold the right button to turn. **Whole map**, at the top, shows everything again. Once you hold a tool, dragging works with that tool: hold `Space` and drag to move the view.
3. **Raise the mountains.** Choose **Mountains** on the left, or press `3`. Click a few points from the west edge to the east edge, about a third of
   the way down, so that a town fits to the north, 15 hexes from the edge. Press `Enter` to finish. Go from edge to edge: if you leave a gap, armies walk around the mountains.
4. **Open the pass.** Choose **Pass**, or press `4`. Click north of the range, in the middle of it, then south of it, and press `Enter`.
5. **Draw a river.** Choose **River**. Click at the foot of the mountains, a few points on the way, then in the sea, and press `Enter`.
6. **Found two towns.** Choose **Town**. On the right, type a name, and keep the people proposed or choose another. Click north of the range, at least 15 hexes from the edge of the map. Then type a
   second name, and click in the south, as far from the edge. Without the game's Assembly Kit, Bretonnia is the only people in the list.
7. **Join them by a road.** Choose **Road**. Click the first town, a point at each end of the pass, then the second town, and press `Enter`.
8. **Plant a forest.** Choose **Forest**, and drag the mouse along the foot of the mountains.
9. **Share the land.** Choose **Borders**, and press **Share the land**. Each town gets its region, and the border settles on the crest.
10. **Read the Warnings**, on the right. Warnings that are alike share one line: press it to open them. Some have a **Fix it** button, and the tool repairs the small problem for you. `Ctrl+Z` takes
    the repair back. A red number is a real problem. A golden one is only advice: *Bare land* means that a place is still empty.
11. **March.** Choose **Measure**. Press **Whole map**, click one town, then the other. On our map: **1.9 turns, 4.3 hexes at the narrowest**. Yours will differ. What
    matters is that an army gets through, and that the narrowest place is 3 hexes or more.

**You have made a map.** Press `C` and drag the line, to see the bare land you began with. Press `M` for the parchment map. Something you dislike? `Ctrl+Z`.

**Three habits of a good map**

- Work in this order: relief, water, towns, roads, forests, then details.
- Join mountains into ranges, and let the passes decide where armies meet.
- Look from the **Game** camera often. It shows what the player will see, and a place that looks good from above may be hidden from there.

<a name="play-your-map"></a>

### Play your map

Your map is ready, and you want to walk on it. Press the red **Play my map** button, at the top right. You do not have to know how a mod is made: a page opens, and its one red button is always the next thing to do.

<p align="center"><img src="images/play-my-map.jpg" alt="The page Play my map while it works: a road with six stops over the land, Read, Paths, Land, Chest, Pieces and Go, and a small banner on the way" width="820"></p>

**The first time, it checks that you have everything.** Each thing has its card, with a button that takes you to it. Nothing is fetched without your click.

| What | Why | Where |
|---|---|---|
| **The game** | To walk on your map | You have it on Steam |
| **The Assembly Kit** | It knows every faction and every lord | Free on Steam. You never open it |
| **CAIME**, 1.3 or later | It teaches armies where they can walk | Free. The button opens its page: take the file that ends in `Setup.exe` |
| **Two helpers**, AtlasWH3 and RPFM | One builds the land, the other packs the files | Free. The button fetches them for you. You have RPFM already, or you keep a tool in a folder of your own? *Help*, then *Tools and folders* |
| **Memory** | The game is hungry when it opens on a new map | Close what you can. The page tells you which programs take the most |

**Then choose who you play**, and press **Play**. A small banner walks along a road, over your own land:

1. **Paths.** Your map becomes hexes: which ground is open, which is rock, where the roads lead.
2. **Land.** Your hills, woods and waters become files that the game can draw.
3. **Chest.** Everything goes into one file, a *pack*, with a clean name.
4. **Pieces.** The game opens by itself, puts every town and army in place for turn one, and closes. Hands off the mouse for a minute.
5. **Go!** The game opens again, on your map this time.

<p align="center"><img src="images/in-game.jpg" alt="Two photographs of the game. A harbour town on a green coast, with its quays, its cliffs and its road. Then a battle about to begin, between wooded hills" width="900"><br><i>A small map drawn in the tool, then opened by the button: a harbour, and a battle on its land.</i></p>

On our computer, a small map is in the game after three minutes. If something is wrong, such as a town that no army can reach, it stops, says what to change in plain words, and takes you there on the map.

**Change something, and press Play again.** Your saved games are never touched, and your list of mods comes back as it was.

**To give your map to others**, open the tab **Make a mod** and press **Make my mod**. You choose the name of the pack, the tool puts it among your mods, and your launcher shows it with its picture. It also says what is missing before you share it: a
name, a few words about your land, a portrait.

<details>
<summary><b>For those who already make mods</b></summary>

The tab **For modders** keeps everything within reach:

- **The CAIME project and the Terry project** of your map stay in its folder, under `play`. Open them, change them, and tick *Keep my hexes (CAIME)* or *Keep my land (Terry)*: the next pack is made from yours.
- **Your own files.** Give a folder, laid out like a pack: its files go in last, over ours.
- **A clean pack.** Every key bears your prefix. No line and no file of the game is replaced. One subject is one file, with the same name in every table, and the page lists what is inside before you share it.
- **Terry, BOB and the kit's own database are not used**, and nothing is ever written in the kit. The game's folder holds two small packs of ours while the first turn is worked out: they are taken out again at the end.
- **From a terminal or an AI**, `play_map` does the same trip, and can stop at the pack.

</details>

<details>
<summary><b>What goes into the pack</b></summary>

| You drew | The game gets |
|---|---|
| Hills, grounds, woods, rivers, lakes, light, snow | The land you see |
| Regions, provinces, owners | Who holds what on turn one, with towns that start like those of the same people in Immortal Empires |
| A sea and its coasts | Named seas, beaches where armies land, and cliffs where they cannot |
| A harbour | A harbour of its people, with its quay in the water |
| Climates, losses, corruption | The same rules, on the same hexes |
| Battlefields and sieges | A battle opens on a field that looks like the land around, taken from those of the game |
| The campaign sheet | The name, the picture and the text in the menu, the lords one can choose, the victories, and a first message |

</details>

<details>
<summary><b>Other ways to begin</b></summary>

| On the home page or in the File menu | You begin with |
|---|---|
| **New map**, *Land* | Bare land, with the sea on the sides you choose |
| **New map**, *Island* or *Open sea* | A coast all round, or water to raise land from |
| **New map**, *Real relief* | The heights of a picture: a grey image, or a GeoTIFF of the real Earth |
| **Open a map** | One of your maps. On the home page, the same button also opens a CAIME or Terry project |
| **Open a CAIME or Terry project**, in the File menu | A copy of a map made with those tools. It opens whole, up to <!-- auto:largest -->2,048 × 2,047<!-- /auto --> hexes |

</details>

<a name="what-works-what-does-not"></a>

## <img src="images/title-what-works-what-does-not.svg" alt="What works, what does not" width="100%">

You can draw a map, check it, and make a pack of it with one button.

*Seen in the game* means that we saw it ourselves, on one computer. A dozen maps went there by the **Play my map** button alone, all different: islands with harbours, a labyrinth of mountains,
a desert, seven rivers, a land of two towns, and a great one with all sixteen lands on it. The other lines come from maps taken there by the older scripts of our workshop, before the button existed.

| | Seen in the game | Done, not seen in the game yet | Planned |
|---|---|---|---|
| **The whole map** | **From the button to the first turn**: the map is in the menu with its lords, its first message shows, and every town has its owner, its buildings and its climate. Forty turns passed on a map with all sixteen lands, one after the other, without a hitch. Nobody has played a full campaign yet | A long campaign played by somebody. A map as large as Immortal Empires made with the tool | The same trip on many computers |
| **Land** | Hills, mountains, trees and grounds stand where they were drawn, with a tint painted by brush. Each land has its own light. **The sixteen lands of *Biome***, from the woods of Bretonnia to the jungle, the desert and Chaos, with their grounds, their stones and their scenes. Snow lies where it was painted, and mud, stones and roots lie flat on the ground | The weather and the workshop of the lights. Real heights from a GeoTIFF, tried with files we made. | |
| **Rivers** | They flow where they were drawn. An army stops at a closed river, and wades an open one. A lake, and a river that reaches the sea | The banks of a lake, corrected since. Lakes and rivers that adjust when you change the land around them | Ships that sail on rivers |
| **Waterfalls** | In the right place, **but too pale** | | A better look |
| **Coasts** | The sea at the right height, with ships that float. A harbour town and its quays. An army that takes to the sea and lands on a far beach. Cliffs, beaches that go down under the water, and the shallows. Islands made by the button | | |
| **Roads** | Roads, bridges and a ford. The game lays roads hex by hex, so small differences remain | An army on a bridge over a closed river. Speed on a road, compared with open ground | |
| **Towns** | Towns of the game, in their place, with their banner and their lord. A wall of several pieces, without a gap | Most of the 26 peoples | |
| **Regions** | Regions shared out by the tool. **A border cut across a river** instead of following it | Borders pushed by hand, provinces, owners, named seas, secret regions | |
| **Rules of the land** | An army that camps on a painted swamp loses men, turn after turn. A corrupted land shows it where you let it, and never where you forbid it. A region painted with one climate gives it to its town | A battlefield chosen by brush, a siege map chosen by hand | |
| **Battles** | An army attacked in the open, and a harbour town attacked: both opened on a field of the game, with the garrison in place | The great sieges, with walls. Ambushes, and battles below ground | Battle maps of your own |
| **Life** | | The size of the crops, corrected since. Models of your own. Fires, smoke, lights and sounds. Objects tilted, grouped, replaced, or linked in sets. Armies you place | One library for every tree, ground and object |
| **Campaign sheet** | Its name, its lords, its victories, and the first message with its picture | A picture of your own in the menu | |
| **Minimap** | On parchment, without colour on the land that is out of play | Your own picture, or your strokes over ours. Colours for each faction | |
| **Projects** | | A CAIME or Terry project, opened as a copy | |

**Known limits**

- Without the game and its Assembly Kit, the window offers only the towns of Bretonnia. An AI can name another people, but the town still wears Bretonnian walls.
- **A harbour on a river cannot go to the game yet.** The trip stops and says so. Set its quay on the sea.
- **Few people have tried it yet.** The setup and the start of the program also passed on a new Windows machine of GitHub. If the way to the game fails on yours, tell us: *Help*, then *Something is wrong? Tell us*.
- The tool chooses among the battlefields of the game, for each hex and each town. It does not make new ones.
- A river marked for ships is only closed to armies. Ships do not sail on it.
- The turns of a march are an estimate. Only the price of a ford has been measured in the game.
- Windows only.
- When the foot of a mountain covers a road, **Fix it** makes the mountain smaller. If there is no button, choose **Select** and pull the mountain back.

<a name="questions"></a>

## <img src="images/title-questions-modders-ask.svg" alt="Questions modders ask" width="100%">

| Question | Short answer |
|---|---|
| **Do I have to code?** | No. You draw lines, and you use brushes for forests, fields and water |
| **Does it cost anything?** | No. It is free, and its code is open, under the GPL-3.0 licence |
| **Do I need the game?** | Not to draw. It lets you see your map with the game's own models, and you will need it to play |
| **Can I play my map?** | Yes: press **Play my map**. [Here is how](#play-your-map), and what you need |
| **Does it replace Terry, CAIME and BOB?** | You never open them. CAIME still works behind the button, and needs to be installed. Terry and BOB do not |
| **Can I open a map that exists already?** | A CAIME or Terry project, yes, as a copy. The finished maps inside the game, such as Immortal Empires, no |
| **How large can a map be?** | The tool accepts up to <!-- auto:largest -->2,048 × 2,047<!-- /auto --> hexes. In the game, we have not gone past 320 × 240 hexes and 24 towns. [The details](#sizes) |
| **Can it harm my game or my saves?** | No. It replaces no file of the game and never reads your saves. **Play my map** puts two small packs in the game's folder for a minute, and takes them out. **Make a mod** puts your pack there, because that is where mods live |
| **Can I undo a mistake?** | Yes, every gesture. You can also go back to an earlier day of the map |
| **Can I share a map?** | To let people play it, share the mod: tab **Make a mod**. To let them draw on it, share its [export](#export). Its folder stays with you: a map drawn beside the game holds pictures of the game's own grounds and models |
| **Does it work offline?** | Yes, once it is installed. An AI assistant, if you use one, has its own needs |
| **Can an AI use it?** | Yes, and [you do not need one](#working-with-an-ai) |
| **Is it only for Warhammer?** | Today, yes: its rules are those of WARHAMMER III. Your land and your stories can be your own |

<a name="the-tools"></a>

## <img src="images/title-the-tools.svg" alt="The tools" width="100%">

On the left of the window, <!-- auto:tools -->twenty-six<!-- /auto --> tools wait in <!-- auto:families -->six<!-- /auto --> families. Rest the mouse on a tool, and its picture moves to show what it does. **Press a line below to open
it.** The small letter or number beside a name is its key. On another
keyboard, the window shows the right one. The same list on one page, with every key and gesture: [`docs/REFERENCE.md`](docs/REFERENCE.md).

<details>
<summary><b>Select</b>: move or take away what is there</summary>

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | Tool | What it does | Good to know |
|---|---|---|---|
| <img src="images/tools/select.svg" alt="" width="36"> | **Select** <kbd>1</kbd> | Pick a mountain, a town, a river or a road, then drag it | Pull a river, and its old bed closes. `Shift` + click takes several objects, to copy, group, lock, tilt or replace them |
| <img src="images/tools/bulldozer.svg" alt="" width="36"> | **Bulldozer** <kbd>G</kbd> | Take away everything under the brush | Everything shown in red goes when you click. One undo brings it all back |

</details>

<details>
<summary><b>Terrain</b>: mountains, passes, slopes</summary>

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | Tool | What it does | Good to know |
|---|---|---|---|
| <img src="images/tools/sculpt.svg" alt="" width="36"> | **Sculpt** <kbd>2</kbd> | Raise, lower, flatten or smooth the land, soften slopes, break it into rock | `Shift` does the opposite |
| <img src="images/tools/mountains.svg" alt="" width="36"> | **Mountains** <kbd>3</kbd> | Raise a whole range from its crest line | Foothills, rock and peaks follow. The rock is closed to armies |
| <img src="images/tools/pass.svg" alt="" width="36"> | **Pass** <kbd>4</kbd> | Carve a way through | An army needs at least 3 hexes, and 5 is comfortable |
| <img src="images/tools/ramp.svg" alt="" width="36"> | **Ramp** <kbd>U</kbd> | Climb evenly from one point to another | Leads an army up to a plateau |
| <img src="images/tools/land.svg" alt="" width="36"> | **Move land** <kbd>'</kbd> | Draw a line around a piece of land, pull it elsewhere, turn it by its ring | Its towns, woods, roads, whole rivers and lakes, and regions go with it. The sea closes behind an island. It says why when it cannot. *Not seen in the game yet* |

</details>

<details>
<summary><b>Water and roads</b>: rivers, lakes, seas, coasts, bridges</summary>

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | Tool | What it does | Good to know |
|---|---|---|---|
| <img src="images/tools/river.svg" alt="" width="36"> | **River** <kbd>5</kbd> | Draw a river that digs its bed and never climbs | It joins the river, lake or sea it meets. You choose who crosses it: armies on foot, or armies by its bridges only. To keep it for ships, select it once it is drawn. Ships do not sail on it yet |
| <img src="images/tools/water.svg" alt="" width="36"> | **Water** <kbd>V</kbd> | Paint lakes, seas and marshes, fill a hollow, open a ford, make a waterfall | `Shift` dries it up |
| <img src="images/tools/coast.svg" alt="" width="36"> | **Coast** <kbd>,</kbd> | Say where a fleet can land: beach or cliff | Beaches come down to the water in a gentle slope |
| <img src="images/tools/road.svg" alt="" width="36"> | **Road** <kbd>6</kbd> | Draw a road or a footpath that evens the ground and clears the trees | It builds its own bridges. *Find the way* leads it round the hills for you |

</details>

<details>
<summary><b>Nature</b>: whole lands, forests, grounds, fields, light</summary>

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | Tool | What it does | Good to know |
|---|---|---|---|
| <img src="images/tools/biome.svg" alt="" width="36"> | **Biome** <kbd>;</kbd> | Paint a whole land of the game: its ground, woods, rocks, mountains, snow and climate come together | Sixteen lands, in the amounts measured on the game's own map. Leave out any part you like, or dress a whole region in one click. It keeps off roads, water and towns. `Shift` clears |
| <img src="images/tools/forest.svg" alt="" width="36"> | **Forest** <kbd>7</kbd> | Plant, change or clear trees | *Natural* picks the right trees for each height. *Change* keeps every tree in its place, and gives it another kind |
| <img src="images/tools/ground.svg" alt="" width="36"> | **Ground** <kbd>8</kbd> | Lay meadow, earth, stones and rock by the slope, or paint one ground | It also softens the edge between two grounds |
| <img src="images/tools/tint.svg" alt="" width="36"> | **Tint** <kbd>.</kbd> | Lay wide soft patches, lighter or darker, over any ground | It breaks the repetition of a large meadow. *As the land asks* darkens damp ground and lightens the backs of hills. `Shift` does the opposite |
| <img src="images/tools/snow.svg" alt="" width="36"> | **Snow** <kbd>Z</kbd> | Lay snow, or melt it | Heights are white by themselves. The brush adds to it, and keeps it thin on roads and around towns. `Shift` melts. In the game, the trees stay green |
| <img src="images/tools/fields.svg" alt="" width="36"> | **Fields** <kbd>T</kbd> | Paint fields, rocks, flowers or marks on the ground | They keep off roads and water. *Marks* lays mud by the roads, stones on the slopes and roots in the woods, flat on the ground. They come from the game |
| <img src="images/tools/light.svg" alt="" width="36"> | **Light** <kbd>/</kbd> | Give the whole map a light and a weather, and another one to any land | Fourteen are ready, from a clear meadow to smoke and embers. Click a land to see its light, then drag from it to pour that light over its neighbours. The workshop tunes the sun, the shadows, the mist, the colours and the snow, mixes two lights, and keeps yours under a name. *Not seen in the game yet* |

<p align="center"><img src="images/snow.jpg" alt="The snow tool: a range, its pines and the foot of its pass under snow, a road that stays bare, and green fields across the river" width="820"></p>

<p align="center"><img src="images/light.jpg" alt="The light tool: Cold steel over the whole map, a small landscape where the sun and the mist are pulled by hand, and the ready-made lights below" width="820"></p>

</details>

<details>
<summary><b>Towns</b>: peoples, regions, provinces, owners, objects</summary>

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | Tool | What it does | Good to know |
|---|---|---|---|
| <img src="images/tools/town.svg" alt="" width="36"> | **Town** <kbd>9</kbd> | Found a town or a castle, with a harbour if you wish | The ring shows its 19 hexes. With the Assembly Kit, choose among 26 peoples |
| <img src="images/tools/borders.svg" alt="" width="36"> | **Borders** <kbd>X</kbd> | Share the land among the towns, push a border with the mouse, name provinces and seas, say who holds each region | New borders follow rivers and crests. With the Assembly Kit, choose the owner among the factions of the game |
| <img src="images/tools/land-rules.svg" alt="" width="36"> | **Land rules** <kbd>\</kbd> | Paint what the land does: its climate, the losses of armies that stop there, where corruption shows first, and which battlefields a fight is held on | The land answers by itself everywhere. Paint only what should differ, by hand or a whole region at once. Each town also has the map of its siege. *Battlefields and sieges: not seen in the game yet* |
| <img src="images/tools/objects.svg" alt="" width="36"> | **Objects** <kbd>0</kbd> | Place a house, a ruin, a tower, a fire, a light or a sound | With the game and its kit, search about <!-- auto:objects -->2,800<!-- /auto --> objects. Draw a wall in one line: its pieces meet without a gap. Make a farm a **linked set**: change one copy, and all the others follow |
| <img src="images/tools/scenes.svg" alt="" width="36"> | **Scenes** <kbd>`</kbd> | Set down a whole small place at once: a farm, a camp, a shrine, a mine, a graveyard | Thirty-two are ready, sorted by land. The trees make room for it, and it moves as one. Make your own from what you selected on the map, and share it as one small file afterwards. *Biome* sows them by itself |

<p align="center"><img src="images/land-rules.jpg" alt="The tool Land rules, on the climate: frozen land along the mountains, two enchanted forests and a marsh, hex by hex, with the list of climates on the right" width="820"></p>

**A region can be secret.** It never appears on the minimap, nor on the pictures made for the game: keep a lair as a surprise. We have not checked this in the game yet.

**Towns and landmarks can have a sheet.** Click one, then **Write about it**: your text, a picture, and lines of your own such as *Population* or *Ruler*.

</details>

<details>
<summary><b>Check</b>: where armies go, and how fast</summary>

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | Tool | What it does | Good to know |
|---|---|---|---|
| <img src="images/tools/passage.svg" alt="" width="36"> | **Passage** <kbd>-</kbd> | Close or open the ground to armies | Red is closed, gold is a road, blue is deep water |
| <img src="images/tools/measure.svg" alt="" width="36"> | **Measure** <kbd>=</kbd> | Count the turns between two places | It shows the narrowest point |
| <img src="images/tools/armies.svg" alt="" width="36"> | **Armies** <kbd>B</kbd> | Place a lord or an army, on the first turn or as a later invasion | It tells you what is wrong with the ground |

<p align="center"><img src="images/army-view.jpg" alt="The army view: roads in gold, the pass open between closed rock in red" width="820"><br><i>The army view (<code>J</code>): the road in gold, the closed rock in red.</i></p>

</details>

<details>
<summary><b>Around the map</b>: minimap, campaign sheet, pictures, return points</summary>

| What | Where | What it does |
|---|---|---|
| **Warnings** | On the right | Lists what would trouble a player or the game. Some have a **Fix it** button |
| **History** and **Marches** | On the right | Every gesture, with who made it, and the turns between towns |
| **Minimap** | In the corner of the map | A parchment minimap that draws itself, and follows each gesture. It is coloured by province or by owner, and only where an army can go. **File**, **Minimap**: make it bolder or lighter, paint over it in any painting program, or bring your own picture |
| **Parchment map** | `M` | The whole land as an old map |
| **Compare** | `C` | The map before, the map now, and a line to drag between them |
| **Campaign sheet** | File | What a player reads in the menu of the game: name, text, picture, lords, victories. It fills itself from your map |
| **Return points** | File | The map as it was at earlier dates. One is kept every ten minutes of drawing |
| **Size of this map** | File | An estimate of what this size will cost: weight, memory, waiting time between turns |
| **Save a picture** | `P` | The view, as an image |
| **Fine render** | File | The same view painted by [Blender](https://www.blender.org), a free program, with softer light |
| **Play my map** | Red button | Your map in the game, or a mod to share. [How it goes](#play-your-map) |
| **Export** | *File* menu | Your map as files. [What is inside](#export) |
| **English, Français** | The flag, at the top | The language of the window |

<p align="center"><img src="images/parchment.jpg" alt="The parchment map of the example" width="640"></p>

</details>

<details>
<summary><b>Every key</b></summary>

| To do this | Press |
|---|---|
| Travel | Drag, arrows, or `W` `A` `S` `D` (`Z` `Q` `S` `D` on a French keyboard) |
| Turn and tilt | Right-drag, `Q` and `E` (`A` and `E` on a French keyboard) |
| Move closer | Wheel |
| Travel with any tool | `Space` or middle-drag |
| Choose a tool | The key beside its name, in the tables above |
| Brush size, with a brush | `Shift` + wheel, or `[` and `]` |
| Brush strength | `Ctrl` + wheel |
| Turn a town or an object before you place it | `R`, or `Shift` + wheel |
| Do the opposite | `Shift` while painting |
| Finish a line | Double-click or `Enter` |
| Take back a point | `Backspace`, or a right click |
| Put the tool down | Right click, or `Esc` |
| Undo, redo | `Ctrl+Z`, `Ctrl+Y` |
| Select several, copy, group | `Shift` + click, `Ctrl+D`, `Ctrl+G` |
| Delete the selected object | `Del` |
| Place the same object as the one under the mouse | `O` |
| Open a map, save now, save a picture | `Ctrl+O`, `Ctrl+S`, `P` |
| Compare, parchment map, full view | `C`, `M`, `F` |
| Travel in full view | Push the mouse against an edge of the screen, as in the game |
| Names, lords and armies, army view | `N`, `Y`, `J` |
| Contours, trees, light | `K`, `L`, `I` |
| Help | `H` |
| Leave, cancel | `Esc` |

</details>

<a name="going-further"></a>

## <img src="images/title-going-further.svg" alt="Going further" width="100%">

Nothing here is needed for a first map. Come back when you are curious.

| To do this | You also need |
|---|---|
| [Play your map](#play-your-map), or make a mod of it | WARHAMMER III, its Assembly Kit, and CAIME |
| Take your map out as files | Nothing |
| See it with the game's own models | WARHAMMER III and its Assembly Kit |
| Search about <!-- auto:objects -->2,800<!-- /auto --> objects of the game | WARHAMMER III and its Assembly Kit |
| Choose among the peoples and factions of the game | Its Assembly Kit |
| Paint the *Fine render* picture | [Blender](https://www.blender.org), free |

If you run The Cartographer [from the source](#from-the-source), all of these need Python too, except the peoples and the factions.

The Assembly Kit is free, in the *Tools* of your Steam library. The Cartographer looks for the game and its kit by itself, and the home page tells you whether it
found them, on any disk that Steam knows. If it did not, open the line of the game there, press **Choose the folder by hand** and give its folder. Do the same before you
type the `extract.py` line [below](#game-models), if your game is not in the usual Steam folder on `C:`: run by hand, that tool does not search the other disks yet.

<a name="export"></a>

### Your map as files

In the **File** menu, choose **Export**. When it is done, the window shows you a folder. These are open formats: any painting program or script can read them.

| File | What it holds |
|---|---|
| `heights_8px_per_hex.png` | The height of the land, in 16 bits, 8 points for each hex |
| `heights_exact.png` | The same heights, on the exact points of the window, so that a map opened again keeps its cliffs. If you edit the file above, your edit is the one that counts |
| `ground_8px_per_hex.png` | The ground at each point, by its number in Terry |
| `terrain_4px_per_hex.png` | What each place is: open land, forest, water, closed rock |
| `roads_2px_per_hex.png` | The roads |
| `color_overlay_8px_per_hex.png` | The tint of the ground, for Terry. Only if you painted one |
| `snow_2px_per_hex.png` | The snow, for Terry: white is deep |
| `corruption_2px_per_hex.png` | Where a corrupted land shows it first, for Terry |
| `climate_per_hex.png`, `losses_per_hex.png` | One number for each hex: its climate, and the losses of armies that stop there. `map.json` names them |
| `shores_per_hex.png` | Where ships can land: a beach, or a cliff. Only on a map with a sea |
| `battles` | The pictures of the battlefields and of the sieges, in the colours of the game |
| `roads_exact.png` | The same roads, as the window draws them, 4 points for each hex. If you edit the file above, your edit is the one that counts |
| `objects.layer` | Mountains, houses, bridges, rocks and marks on the ground, as a layer for Terry |
| `trees_2px_per_hex.png` | The forests, in the colours of Terry. Only with the Assembly Kit |
| `light.json` | The light of the map and of each region, with their settings. Only if you have chosen a light |
| `painted.json` | What you laid by hand, squeezed: The Cartographer reads it when it opens the map again |
| `map.json` | The rest: size, towns, regions, rivers, lakes, armies, trees, names |

Row 0 of every picture is the north edge. The export holds no file of the game, so you can share it.

<a name="game-models"></a>

### Your map with the game's own models

Out of the box, houses, trees and mountains are simple shapes of our own. With the game and its kit installed, you can see the real ones.

1. Export your map, and copy the folder that the window shows. It ends with `export\output`.
2. Open the Start menu, type `PowerShell` and open it. Paste these four lines, with your own folder between the last quotes. `my-map` is the name of the new
   map: choose any, without spaces.

   ```powershell
   $env:CARTOGRAPHE_CARTES = "$env:LOCALAPPDATA\The Cartographer\maps"
   $env:CARTOGRAPHE_SETTINGS = "$env:LOCALAPPDATA\The Cartographer\settings.json"
   cd "$env:LOCALAPPDATA\Programs\The Cartographer\app"
   & ..\runtime\python\python.exe engine\extract.py my-map "PASTE YOUR FOLDER HERE"
   ```

   From the source, one line is enough, in the folder of The Cartographer: `python engine/extract.py my-map "PASTE YOUR FOLDER HERE"`.

   If a word of the line is wrong, the answer says which one. The `export` folder works too, not only `export\output` inside it.

3. When it has finished, press `Ctrl+O` in the window, and open `my-map`. It begins as finished land, with its regions, its lights and all you painted. Its list of gestures, the pictures of its campaign sheet and the sheets of its towns do not come with it.

This only reads the game. **No game file comes with this repository**: they belong to Creative Assembly, so they are read from your own installation. The
new map holds some of them, so keep that one to yourself.

<a name="sizes"></a>

### How large can a map be?

| Map | Hexes | What we know |
|---|---|---|
| Your first map, above | 120 × 90 | About 6 turns to cross |
| The size proposed for a new map | 320 × 240 | About 16 turns to cross, 22 to 33 regions. With **Play my map**, one of 24 towns was in the game in under five minutes on our computer, and we played twelve turns on it |
| Immortal Empires | 1,440 × 970 | The largest map of the game. Its project opened whole in the tool, in 66 seconds on our computer |
| The largest we have opened and worked on here | 1,599 × 1,959 | In the tool, not in the game |
| The largest terrain we have loaded in the game | 1,600 × 2,040 | Two turns, on nearly bare land with few factions, prepared by other scripts than this tool |
| The largest the tool accepts | <!-- auto:largest -->2,048 × 2,047<!-- /auto --> | Read from the formats of the game. **Never tried in the game** |

The larger the map, the longer each preparation. Begin small: a good small map teaches more than an empty large one.

<a name="working-with-an-ai"></a>

## <img src="images/title-working-with-an-ai.svg" alt="Working with an AI" width="100%">

The Cartographer is also an MCP server for Total War: Warhammer 3 campaign maps. **You do not need an AI to use it.** If you have one, it can draw with you. You describe a place in plain words, and the AI draws it. You correct
it with your mouse, and the AI goes on from your version. Your gestures are marked in red, its own in blue.

- **A first draft.** *"Close the north with a range, leave one pass, and guard it with a village."*
- **Dull work.** *"Soften every hard edge the warnings complain about."*
- **A second look.** *"Which towns are too far from each other? Show me the weakest pass."*
- **Learning.** *"Why does this road have a warning, and what would you do?"*

### How it works

An assistant such as Claude can write, but it cannot move your mouse inside a program. **MCP**, the
[Model Context Protocol](https://modelcontextprotocol.io), is a common language that programs use to say: *here are the things I can do, ask me*. The
Cartographer speaks it, and offers your assistant <!-- auto:actions -->84<!-- /auto --> actions, such as *raise mountains*, *draw a river*, *look* or *check*.

<p align="center"><img src="images/ai-how-it-works.svg" alt="You talk to your assistant. The assistant uses the MCP server. The server and the window share one map on your computer." width="880"></p>

Each time the AI draws, it gets back **a picture** of the place and **the new warnings** it has caused. So it can look, see that a road leads nowhere, and
mend it. If your window is open, you watch its gestures arrive.

<details>
<summary><b>Connect it, in two minutes</b></summary>

You need an assistant that can start an MCP server on your own computer.

**Claude Code**: paste this line in PowerShell, then open a new session.

```powershell
claude mcp add --scope user cartographer -- "$env:LOCALAPPDATA\Programs\The Cartographer\runtime\node\node.exe" "$env:LOCALAPPDATA\Programs\The Cartographer\app\mcp.mjs"
```

**Claude Desktop, and most others**: add this to the MCP settings of the assistant, then restart it. In Claude Desktop, they are under **Settings**,
**Developer**, **Edit Config**. Replace `YOUR-NAME` with the name of your user folder in `C:\Users`, and keep the `/`.

```json
{
  "mcpServers": {
    "cartographer": {
      "command": "C:/Users/YOUR-NAME/AppData/Local/Programs/The Cartographer/runtime/node/node.exe",
      "args": ["C:/Users/YOUR-NAME/AppData/Local/Programs/The Cartographer/app/mcp.mjs"]
    }
  }
}
```

If you chose another folder in the setup, use that one. From the source, the command is `node`, and the argument is the path of `mcp.mjs` in your folder.

To check, ask: *"Give me an overview of the example map in The Cartographer."* The program starts by itself, even if the window is closed. We have used it
with Claude Code only: tell us how it goes with yours.

</details>

### A real example, from bare land

This land was drawn through these actions alone, with nobody at the mouse. In plain words, the request would be:

> *Make a small country with the sea to the west. A broken range closes the east, with one pass through it. Put a harbour on the coast, two villages
> inland, and a dwarf hold behind the pass. A stream runs from the mountains to the sea. Add roads, woods, fields and regions.*

<p align="center"><img src="images/ai-before-and-now.jpg" alt="Before: bare land by the sea. Now: a mountain range with a pass, a stream, four towns, forests and fields" width="900"></p>

Behind that sentence are 43 gestures, sent in one call named `draw_many`. Three of them:

```json
[
  { "tool": "raise_mountains", "args": { "points": [[76,2],[69,9],[72,19],[65,28]], "height": 6, "width": 17 } },
  { "tool": "carve_pass", "args": { "points": [[53,44],[60,42],[67,41],[73,40],[80,42]], "width": 6.5 } },
  { "tool": "place_town", "args": { "name": "Oakford", "at": [34,16], "people": "Empire", "owner": "Hochland" } }
]
```

Some seconds later, the assistant reads: **0 serious and 16 minor warnings**. Each one says where it is, and some name the action that repairs them.

One call to `fix_warnings` brought the sixteen down to nine: eight about bare land, and one about a border that is too straight. Then
`measure_march` gave the answer that matters to a player: **2.6 turns from the harbour to the dwarf hold, 6.4 hexes at the narrowest.**

<p align="center"><img src="images/ai-parchment.jpg" alt="The parchment map of the same land" width="560"></p>

Try it: ask your assistant to open the `guide` of The Cartographer. The whole example is inside, ready to run on a new map.

<details>
<summary><b>Ask well, get a better map</b></summary>

1. **Give a place and a purpose**, not only a shape: *"a pass that three armies would fight for"*.
2. **Ask for one area at a time**, then look at it together.
3. **Ask it to look and to check** before it says that it has finished.
4. **Mend with your mouse** what is quicker to show than to say.

It can also **work without pictures**, reading the land as text, and **rehearse**: with `dry_run`, it learns which gestures would be refused before it
touches your map.

</details>

<details>
<summary><b>Every action, and the order of a good session</b></summary>

The full list, with one line on each, is in [`docs/REFERENCE.md`](docs/REFERENCE.md). It is written from the program, so it is never late.

A good session follows this order: `map_overview` to read, `draw_many` to compose, `look` to judge, `check` before the end.

Positions are `[column, row]` in hexes. **Row 0 is the north edge**, and rows grow to the south. The name of a town works too.

</details>

<details>
<summary><b>Without an assistant: the command line</b></summary>

Every action also works from a terminal, for your own scripts or for an AI that writes commands. These lines are for a copy [run from the source](#from-the-source), in its folder:

```
node mcp.mjs guide
node mcp.mjs run my-gestures.json --map my-test
node mcp.mjs stop
```

Start with the first line: it prints a single page with every action, how to call it, and the example above from start to end. The second plays a file of
gestures on the map named `my-test`. Make that map first, in the window or with `new_map`: a map called *My Test* is named `my-test` here. The file holds a list written like the one above, and the run stops at the first gesture that is refused. The third
stops the map server, unless The Cartographer is still open in a window.

The program does not remember the last map you used, so name it every time, with `--map` or with `"map"` in the file. For the details of one action, ask for it by name:
`node mcp.mjs help draw_road`.

The gestures you run are kept. To try a list first, put it in a file as `{ "map": "my-test", "dry_run": true, "gestures": [ ... ] }` and play it with
`node mcp.mjs draw_many "@my-trial.json"`. The answer lists every refusal at once, and the map does not change.

Pictures are drawn by a browser that stays hidden. It closes with `stop`, or by itself after five quiet minutes. The map server waits twenty.

</details>

**Good to know**

- **You stay the author.** By default, `undo` takes back the AI's own gestures and leaves yours in place.
- **It asks before it opens your game.** One action does, `play_map`, and it is told to ask you first. The others never touch the game, and none publishes anything. What else your assistant can do depends on its
  own settings.
- **Your map stays on your computer**, but what the AI reads and the pictures it looks at go to the company behind your assistant, like the rest of your
  conversation.
- **It makes mistakes**, above all of taste: straight rivers, even forests, empty corners. It can also invent lore. Check before you share.

<a name="how-it-is-built"></a>

## <img src="images/title-how-it-is-built.svg" alt="How it is built" width="100%">

*For developers, and for the curious.*

**A map is a list of gestures.** The Cartographer does not save a finished landscape. It keeps the land you began with, and everything you did to it, in order: *a range
through these points, a road from here to there*. Opening a map plays that list again. This is why every gesture can be undone, why the history shows who did what,
and why you and an AI can draw on one map without writing over each other.

| Part | Made with | What it does |
|---|---|---|
| **The window** (`app/`) | Plain JavaScript and WebGL 2 | Shows the map and takes your gestures. The 3D view is our own |
| **The core** (`app/noyau.js`) | Plain JavaScript | Every gesture and most of the rules. The same file runs in the window and in the server, so both reach the same result |
| **The server** (`server/`) | Node.js | Keeps the maps, puts the gestures in order, checks the rules, and tells every open window what changed |
| **The bridge for AIs** (`mcp.mjs`) | Node.js | Offers the same gestures through MCP, or from a terminal |
| **The engine** (`engine/`) | Python: numpy, pillow, zstandard | Writes the export, reads the models of your own game, and makes the hexes, the tables and the last files of a pack |

- **No build step.** The window and the server use no outside library: change a file, start again, and see.
- **A map is a folder**: a small `.cartographer` file that you open, the map itself in `Map\`, with its gestures in `journal.json`, and a place for your own files.
- **It stays on your computer.** The server answers on your own computer only, at `http://127.0.0.1:4530`, or at the next free number if that one is taken. It refuses calls from elsewhere. One thing goes out: the installed copy asks github.com every few hours for the last version, and you can stop it.
- **Its rules come from the game**: the size of a town, the width of a pass, the price of each kind of ground. What we could not measure is a guess,
  and the code says so: the length of a turn, for one, has never been timed in the game.
- **One file installs it.** `setup/` makes `The-Cartographer-Setup.exe` with the compiler that Windows already has: `node setup/build.mjs <new folder>`. It carries Node.js, Python and the three
  modules above, each with its licence, and no file of the game. A GitHub workflow does the same on a new Windows machine: it installs, starts, updates, goes back and removes the program, then clicks through its windows.
- **It has over eighty test files.** `npm test` runs them in a few minutes, without the game, but with Edge or Chrome. On a busy or slow computer, the
  tests that measure time can fail.

Where each file is, and the few house rules, are in [`CONTRIBUTING.md`](CONTRIBUTING.md).

<a name="privacy-policy"></a>

### Privacy policy

Every few hours while it is open, The Cartographer asks github.com whether a new version exists, and downloads it if there is one. Like any web request, this shows your IP address to GitHub, under the
[GitHub privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). You can turn this check off in *Help*, then *Version and updates*, or untick
**Keep it up to date** in the setup, or later in the Windows settings, under **Apps**, The Cartographer, **Modify**. Apart from that, this program will not transfer any information to other networked systems unless specifically requested by the
user or the person installing or operating it. If you connect an AI assistant, [what it reads goes to the company behind it](#working-with-an-ai).

<a name="roadmap"></a>

## <img src="images/title-roadmap.svg" alt="Roadmap" width="100%">

These are directions, not promises. There are no dates, and the order is open to discussion. **The campaign map comes first.**

1. **Play my map, on every computer.** The button is there. Now it has to work at your place as it does at ours, and tell you clearly when it cannot.
2. **Less to install.** The goal: the game, its Assembly Kit, The Cartographer, and nothing else to fetch by hand.
3. **Proof, in long play.** A dozen very different maps have opened in the game. Now long campaigns, great sieges and wars at sea.
4. **A land that lives.** What stands around a town changes when its master changes. Small footpaths up to a castle gate.
5. **Sharing.** Help to publish a map on the Steam Workshop, and to work with the factions of other mods.
6. **Battle maps.** Once campaign maps are solid, battle maps follow, with the same mouse and the same brushes. Nothing is built yet.
7. **Other worlds.** The rules of WARHAMMER III move to a file of their own, so that another game, or no game at all, can have its own.

<a name="contributing"></a>

## <img src="images/title-contributing.svg" alt="Contributing" width="100%">

Modders, artists, developers and curious players are welcome. **You do not need to write code**: a clear bug report, a march timed in the game, or the
place where this page lost you is worth a lot.

**[Come to the Discord](https://discord.gg/kYgjq3YFPV)** for questions, ideas and early looks. It is shared with [The Lady's Realm](https://github.com/LeyZee/the-ladys-realm), the campaign map of Bretonnia
this tool was born from, and with our reskin of the Bretonnian units.

Start with [`CONTRIBUTING.md`](CONTRIBUTING.md), then pick something in [`FIRST-TASKS.md`](FIRST-TASKS.md).

**Learning to mod?** [The guides on bretonia.dev](https://bretonia.dev/guides/) take one question at a time, from a first mod to a campaign map.

**Something of your own in mind?** I also make websites, tools, maps and mods. [Here is how to work with me](https://bretonia.dev/work-with-me/).

<a name="credits"></a>

## <img src="images/title-credits.svg" alt="Credits" width="100%">

- **LeyZee**: idea and direction. The code is written with the help of an AI assistant.
- **Creative Assembly**: the game and its Assembly Kit.
- **The CAIME team**, whose toolkit makes campaign maps possible.
- **The authors of AtlasWH3 and of RPFM.** Their programs build the land and pack the files each time you press **Play my map**. The Cartographer runs them as they are, and what AtlasWH3 explains of the files of the game taught us a lot.

This is an unofficial fan project. It is not affiliated with or endorsed by Games Workshop or Creative Assembly. Warhammer is a
trademark of Games Workshop, and Total War is a trademark of Creative Assembly.

<a name="licence"></a>

## <img src="images/title-licence.svg" alt="Licence" width="100%">

Copyright © 2026 LeyZee and contributors. The Cartographer is free software under the [GNU General Public License, version 3](LICENSE).

- You may use it, study it, change it and share it.
- If you share a changed version, it stays under the same licence, with its source code.
- It comes without any warranty.

The licence covers the code and the drawings of this repository. It gives no right over the game, its files or its names. Your maps are yours: using the
tool does not put them under this licence.
