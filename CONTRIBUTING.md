# Contributing to The Cartographer

Thank you for coming to the table. English is the common language here, and simple English is perfect.

## Without writing code

- **Report a bug** with the bug form. The three things that help most: what you did, what you expected, what happened.
- **Ask for a feature** with the request form. Describe the moment when you missed it, not only the button you imagine.
- **Play your map, and tell us.** Few people have pressed the red button so far. *It worked* is news too. If it stopped, press **Read the report** and copy what it says.
- **Test in the game.** Times of march, sizes of towns, widths of passes: a number measured in WARHAMMER III beats our guess.

## With code

1. Say what you are about to do in an issue, so that two people do not build the same thing.
2. Create a branch from `main`, with one subject.
3. Run the tests: `npm test`. They take a few minutes, open hidden browser windows and do not need the game.
4. Open a pull request. Add a picture or a short film if something visible changed.

## Where things are

| Folder | What is in it |
|---|---|
| `app/` | The window: what you see and what you click |
| `server/` | The program behind the window: the maps, the AI, the trip to the game |
| `engine/` | Python: from a map to the files of the game, and from the game to the window |
| `setup/` | Makes the setup, one file |
| `tests/` | Over eighty of them |
| `tools/` | Writes the documentation and draws the shields |
| `docs/`, `images/` | Every tool and every gesture, page by page, and the pictures of the README |

Two small files stay at the root, `serveur.mjs` and `mcp.mjs`. They are doors: the installed program and the AI assistants look for them there.

| File | Role |
|---|---|
| `server/serveur.mjs` | Keeps the maps and their history, runs the checks, serves the window |
| `server/mcp.mjs` | The same gestures, for an AI |
| `app/noyau.js` | Every gesture and most checks. **The same code runs in the window and in the server.** |
| `app/rendu.js`, `app/parchemin.js` | The 3D view and the parchment map |
| `app/interface.js`, `app/style.css`, `app/icones.js` | The window, its look, its icons |
| `engine/export.py`, `engine/map_folder.py` | From a map to an export folder, and the format of that folder |
| `engine/extract.py`, `engine/models.py`, `engine/game.py` | From an export folder and your own game to a map with real models |
| `server/voyage.mjs`, `server/trip.mjs`, `server/play.mjs`, `server/needs.mjs` | **Play my map**: the trip as the page follows it, its steps with CAIME, AtlasWH3 and RPFM, what the page shows, what is missing |
| `server/start.mjs`, `server/partie.lua` | The game: it computes the first turn, then opens on the map. The list of mods comes back as it was |
| `server/pack-make.mjs`, `server/rpfm.mjs`, `app/pack.js` | One clean pack: its shelves, its names, what must never be in it |
| `engine/play.py`, `hexes.py`, `campaign.py`, `terry.py`, `finish.py` | The hexes, the tables, the land and the last files of that pack |
| `engine/prepare_render.py`, `engine/render.py` | The *Fine render*, made by Blender |
| `server/reglages.mjs` | Where the other programs are |
| `server/exemple.mjs`, `tools/shields.mjs` | Draw the example map and the shields |

Many names are in French, because the project was born there. `noyau` is the core, `rendu` the rendering, `parchemin` the parchment, `serveur` the server,
`reglages` the settings, `exemple` the example. In a map, `relief` holds the heights, `sols` the grounds, `arbres` the trees and `eau` the water. New
names are in English.

## House rules

- **A gesture gives the same result everywhere.** It is replayed from its points in the window and in the server. No clock and no free random number
  inside a gesture.
- **A new gesture comes to both sides**: a tool in the window, and a tool for the AI.
- **Everything can be undone**, and the test proves it.
- **Few dependencies.** The window and the server use no library; `engine` uses the three of `requirements.txt`. If you need one, talk about it first.
- **The style is a Bretonnian manuscript.** Read the rules at the top of `app/icones.js` before drawing an icon. No neon and no flat grey panels.
- **Be honest about limits.** If something is a guess, write that it is a guess.

## Never add

- files from the game or from its Assembly Kit, even converted, even as an example: models, textures, sounds, tables;
- files from another mod, without the written agreement of its author;
- personal data, passwords or paths of your own computer.

Check your screenshots and your logs too.

## Licence of your work

The project is under the [GNU General Public License, version 3](LICENSE). By opening a pull request, you agree to share your work under the same
licence. You keep your copyright. Only bring code and drawings that you made, or whose licence is compatible, and name their source.

## Being together

Be kind and be specific. Criticise the work, never the person. Beginners' questions are welcome.
