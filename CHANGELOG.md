# Changelog

What changed in The Cartographer, for the people who draw with it. The newest version comes first.

*Not seen in the game yet* means that it works in the window, and that we have not looked at it inside WARHAMMER III.

## 0.5.1

A small repair of 0.5.0.

- **A click on *Play my map* is never lost.** During a trip, the page is drawn again every second. When that fell in the middle of a click, the button went away under your finger, and *Stop*, for one, did nothing.
- **Stop answers at once.** The button says *Stopping…*, and the reading of your map ends there and then. It used to finish its step first, without a word.
- **The page of the trip no longer lags behind.** On a computer short of memory, it listed your open programs again and again, and *Stop* could take ten seconds to appear after *Play my map*.

## 0.5.0

**A living world**

- **Biome, a new brush.** Choose a land on the shelf below the map, and paint: its ground, its woods, its rocks, the shape of its mountains, its snow and its climate come together. There are sixteen, from Bretonnia to Lustria, Cathay and the Chaos Wastes. We measured each of them
  on the game's own map: which grounds, how many trees, how many stones. Leave out what you do not want, or dress a whole region in one click.
- **Scenes, small places ready to set down.** A farm with its field, a shrine of the Lady, a mine, a ruin in the jungle, an ogre camp: thirty-two of them, composed by us out of the game's own objects. One click sets one down, the trees make room for it, and it moves as one. The Biome
  brush sows the ones that suit each land.
- **Make your own scenes, and share them.** Select a few objects with Shift, press *Make a scene of it*, give it a name: it waits in Scenes, on every map. *Share it* writes one small file for a friend. The map that uses it carries it whole, so nothing breaks when the file goes away.
- **The open ground is no longer bare.** The game sows grass, bushes and small stones almost everywhere: nine for ten hexes in Bretonnia, two for ten in the desert. *Biome* does the same, and *Forest* has seven new kinds of low plants, from the meadow to the scrub of the Chaos Wastes.
- **Mountains suit their land.** Raise a range where you painted Cathay, and it takes the shapes of Cathay. Two identical peaks no longer stand side by side.
- **How alive it is here.** While the brush is in your hand, a gauge compares the place you look at with the same land in the game.
- **New maps show the game's own grounds, trees and mountains**, by themselves, when the game and its Assembly Kit are on your computer. Nothing to press. Until now, only our own drawings were there at first.
- **Seals: nine small goals for your first map.** At the top, a small land is only a sketch: it takes its colours as you go, and what comes next shows in red. Below, one card says which step you are at, what it is for, and *Show me* takes the right tool out.
  Each goal is read from the map itself, in any order. Then every region says how alive it is, and what it still misses. If you know your way, one press puts the seals away.
- **A map where nobody was named gives a real choice of lords.** The first town of each people goes to a lord whom the menu of the game can show.
- **For an AI or a script**: `paint_land` and `place_scene` do the same.

**Clearer: thanks to AXB2035, who told us where he had to guess**

- **You see which version you have, and when a newer one is ready.** The number stands on the first page and in *Help*. New versions already came by themselves, but nothing said so: now a word appears at the top, with what is new and one button, *Restart now*. *Look now* asks
  at once.
- **Your tools, wherever you keep them.** *Help*, then *Tools and folders*, shows where the game, its kit, CAIME, AtlasWH3 and RPFM are. Change any of them. If you already have RPFM 5.3, it is used, and not fetched a second time.
- **The six stops of *Play my map* fill up as the work goes on**, with the time that is left. It learns from your own computer.
- **Steam is looked at before the work starts, not after it.** If it is closed, it is opened for you. So are the room left on your disk, and an old RPFM that is still open.
- **Every long wait says how long it is**: a new map, a copy, a project you open. No more blank sheet.
- **Browse…** wherever a folder is asked for. You can still paste it.
- **Your maps have a menu**, the three dots on each card: rename, make a copy, show the folder, take off the list. Nothing in it erases a map.
- **Something is wrong? Tell us**, in *Help*. It writes down what we need to know, you add a sentence, and you send it yourself.

**The way to the game holds on: AXB2035 again, who went the whole way and wrote down everything**

- **The game opens on more computers.** It closed at once on a computer without one small file, `steam_appid.txt`, which we never noticed because ours has it.
- **Stop stops.** It closes the game that we opened, in a few seconds. Before, it only waited.
- **No more endless wait.** If Steam is not signed in, if the game only shows a message, if Windows refuses to open it, or if it works for a quarter of an hour without an end, the page says it, and what to do.
- **If The Cartographer itself closes** in the middle of a trip, the page tells you at once, instead of counting the time for ever.
- **Your own list of mods is not touched any more.** We used to write in `user.script.txt`, and a trip cut short left our lines there: the game then closed by itself, even from Steam. We now give the game a list of ours, beside it.
- **What a trip lends to the game always comes back**, even after a power cut: the next start takes our packs and our folders away, those of 0.4.0 too.
- **In the menu, your campaign is seen whole.** Its picture hung over the right edge of the screen.
- **The menu opens on your lord**, with his page, his army and the laurel of a good first choice. It showed `dy_race_name` and an empty page. The lord with the star in *Campaign* is the one, or the one you play.
- **What you write about a lord shows in the menu.** The game reads it in another place than we thought.
- **Towns bear their names**, on their banners and in the messages of the game.
- **Vampires, Chaos and Skaven begin on a corrupted land**, as in the campaigns of the game. Their armies no longer wither at home.
- **Antivirus.** Windows took the starter of 0.4.0 for `Trojan:Win32/Wacatac.B!ml`, a wrong guess by machine learning. The new one says who made it and what it is, and no longer removes itself in the way that viruses do. There is also a version without an installer. If 0.4.0 is gone from your computer,
  install 0.5.0: your maps are still there.

**Better**

- **One map can hold all sixteen lands and every people.** After eight or so, the window used to refuse new objects. A picture that two lands share is now kept once, so the map is lighter too.
- **A long map opens sooner**: the window and the server read it at the same time.
- A road over a deep river two or three hexes wide has its bridge in the game: it used to stop the trip.
- A road drawn into the sea stops at the shore, instead of stopping the trip.
- In the desert and on red or black earth, the road has the pale look that the game gives it there.
- The grounds of a land no longer show straight edges.
- An island without a town no longer stops the trip: it stays in the game as scenery.
- No tree stands under the storm of the edge any more: their crowns seemed to float on the clouds.
- In the window, the trees have the colours that the game gives them.
- The snow of a region dressed in one click stops at its border. It used to spill over the neighbours.
- A map with many towns has its paths ready about five times sooner.
- **The pack is tidier.** Each water and each light bears a plain name (`vale_of_ash_river_02`, `vale_of_ash_golden`), the maps are named as in the game, and the small papers that RPFM leaves behind are gone.
- **A town without a name gets one.** You click, it stands, and you rename it when you like. The tool used to refuse the first click of a beginner.
- On a small screen, the tool in your hand keeps its room: the step to do comes first, and the hints about the mouse shrink once you have drawn something.
- The example stays in *Your maps*, after your own.
- In French, about a hundred and fifty rare messages were still in English. The top bar and the tabs fit on a small screen.
- A town given to the Tiger Warriors of Cathay made the game stop as it loaded: they build towns of their own kind. They now begin with theirs.

## 0.4.0

**From your map to the game, by yourself**

- **Play my map**, the red button at the top. It reads your map over, builds the land, writes the pack, lets the game place every town and army, and opens the game on your map. One road, six stops, and plain words when something is in the way.
- **It tells you what you need**, once, with one card each: the game, its Assembly Kit, CAIME, two free helpers that it fetches when you ask, and enough memory. Terry and BOB are not needed any more.
- **Make a mod.** You choose the name of the pack. It lands among your mods, with its picture, and the page says what is missing before you share it.
- **For modders**: the CAIME and Terry projects of your map, kept if you work in them, a folder of your own files that goes in last, and the list of all that the pack holds. Every key bears your prefix, and nothing of the game is replaced.
- **What goes in the pack**: your land, its woods, waters, snow and lights; regions, provinces and owners; climates, losses and corruption; seas with their names, beaches, cliffs and harbours; the battlefields and the sieges that go with the
  land; the lords one can choose, the victories and a first message.
- **The campaign sheet is a small workshop**: the text on the title screen, each lord with his portrait, his gold and his words, and what winning means, written where the player will read it.
- **For an AI or a script**: `play_map` does the whole trip, or stops at the pack.

**Good to know**

- A harbour on a river cannot go to the game yet: the tool says so before it begins.
- Seen in the game, on maps made with the button alone: the menu and its lords, the first message, twelve turns on a map of 24 towns with a different people in each, harbours, a fleet that sails and lands, a battle in the open and one in a town. *Not seen in the
  game yet*: long campaigns, great sieges with walls, very large maps.

**Better**

- **The mouse works as in the game**, as a player asked us. A right click takes back the last point of a line, then puts the tool down. In full view (`F`), which now fills the screen, push the mouse against an edge to travel. The *View* menu turns this off.
- A town that stands close to a shore, a river or a rock now finds its place in the game by itself. When it cannot, the trip says which town to move, and takes you there.
- Every people of the game can stand on your map. Some factions never hold a town as a campaign begins, such as the Beastmen or Archaon: theirs start in ruins, and their army stands beside them. A ruin is always one that somebody on your map could raise again.
- When our own program trips, it says so in plain words, and **Copy the report** gives you what to send us.
- **Fix it** and **Fix all** sleep while the list of warnings is read again, so that a second press cannot do the same repair twice.
- **Identical peaks side by side**: *Fix it* now always clears one warning and never makes another, and *Fix all* turns them in one gesture.
- Take an object from the map (`O`), then choose another tool: the dropper lets go. Before, nothing could be drawn until `Escape`.
- The list of factions no longer shows those that the game keeps for its own quests and invasions.
- A river that reaches the sea always ends on a beach, never under a cliff.

## 0.3.0

**New**

- **Light**, a tool of its own (key `/`): give the whole map a light, and another one to any land. Fourteen are ready, from a clear meadow to smoke and embers.
- The export carries the lights of your map in one more file, `light.json`.
- **A workshop for the light.** Move the sun's strength, the shadows, the haze, the low mist, the colours, the weather and the snow on the ground, mix two lights, and keep yours under a name.
- **Move land**, a tool of its own (key `'`): draw a line around an island or a valley, pull it elsewhere, turn it by its ring. Its towns, woods, roads, whole rivers and lakes, regions and armies go with it, and one undo
  brings it back (*not seen in the game yet*).
- **Snow**, a tool of its own (key `Z`): lay snow, or melt it. It adds to the snow of the heights, and stays thin on roads and around towns. Seen in the game: it lies where it was painted.
- **Land rules**, a tool of its own (key `\`): paint, by hand or a whole region at once, the climate, the losses of armies that stop there, where corruption shows first, and the battlefields. The land answers by itself
  where you paint nothing. Each town also has the map of its siege. Seen in the game: losses, corruption, and the climate a painted region gives its town. Battlefields and sieges are *not seen in the game yet*.
- **Marks on the ground**: mud, stones, cobbles, roots and leaves of the game, laid flat on the land. Place them one by one with *Objects*, or brush them with *Fields*. Seen in the game, flat on the ground.
- The export carries all of this, and the tint, in pictures of their own. A map opened again from its export keeps its tint, snow, land rules, lights and campaign sheet.
- **For an AI or a script**: `set_light` chooses, tunes, mixes and names a light, `move_land` moves a piece of land, and `paint_snow`, `set_land_rule` and `set_siege_map` do what their names say.
- **A list of gestures in a file is drawn much faster**: 233 of them took over six minutes, they now take 17 seconds. A refused gesture stops the file, and the steps left are named.

**Better**

- The fourteen lights look closer to the game. We photographed each one in WARHAMMER III, over a meadow and a town, and corrected the window with those pictures: the warm ones were too orange, and the grey ones too dark.

**Corrected**

- **The export of the installed version.** With the setup of 0.2.0, *Export* stopped, and so did the models of your own game: its Python could not find our own files. The setup now tries an export before it is published.
- In a window under about 1,150 pixels high, the bottom of a long sheet was out of reach (*Light*, *Forest*, *Borders*). It scrolls now, and *Light* takes the whole height.
- When a piece of land moved, about half of its hexes could take the region of the hex above or below. Each border keeps its shape now.
- On a small screen, the tools were tiny, and the last ones were cut. They stand two by two there now, and all of them are in sight. The end of the *View* menu was cut too.
- In French, the names of the grounds and some lines were still in English.
- With a light on the map, the *History* page stayed shut and the window reported an error.
- The first picture an AI asked for could come out without its sea and its relief. It is now the same as the next ones.
- The folder of a new map cannot be put inside the program's own list of maps any more, and a folder that could not be made leaves nothing behind.

## 0.2.0

**New**

- **One file to install**: `The-Cartographer-Setup.exe`, for Windows 10 and 11. No Node.js or Python to install first, and no administrator. It is not signed yet, so Windows shows a warning. We have
  tried it on our own computer, and on a new Windows machine of GitHub, not yet on many different computers.
- **Updates that come by themselves.** The program asks github.com once a day, and you can turn it off. A version that does not start gives its place back to the former one.
- **Linked sets.** Link the pieces of a farm, place copies of it, change one: all the others follow (*not seen in the game yet*).
- **Tint**, a tool of the *Nature* family (key `.`): wide soft patches, lighter or darker, over any ground. They break the repetition of a large meadow.
- **Walls in one line.** Draw the line, and whole pieces meet without a gap, with a tower at each corner.
- **More to choose from**: about 2,800 objects of the game, and the woods of Nurgle and Tzeentch (*not seen in the game yet*).
- **A CAIME or Terry project opens whole**, up to 2,048 × 2,047 hexes. Before, a large one had to be cut.
- **For an AI or a script**: `tint_ground`, `draw_wall`, `link_objects`, `place_copy`, and `ground_to_object`, which brings the ground to the foot of an object that floats or sinks.
- **A reference page**, [`docs/REFERENCE.md`](docs/REFERENCE.md): every tool, key and action, written from the program itself.

**Better**

- The export needs fewer Python modules: numpy, pillow and zstandard.
- `engine/extract.py` accepts a folder between quotes, or the `export` folder itself, and says which word of the line is wrong.
- When another program holds a file, the message says so plainly.
- A map opened again from its export keeps its roads as you drew them.

**Corrected**, *not seen in the game yet*

- The banks of a lake, the beach beside a quay, the sea floor under a beach, and the size of the crops.

## 0.1.0

The first public version, December 2026: draw a map in 3D with the mouse, read its warnings, measure its marches, export it as open files, and share the work with an
AI assistant if you want one.
