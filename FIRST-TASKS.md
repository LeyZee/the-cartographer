# First tasks

Small, useful things to begin with. Open an issue to say that you take one.

## No code

| Task | Done when |
|---|---|
| **Press Play my map on your own computer**, with a small map | An issue says whether the game opened on it, how long it took, and what the report said if it stopped |
| Play ten turns or more on a map of yours | An issue says what went well, and a picture shows what looked wrong |
| Time a march in the game along a road, through a forest, over hills and across mountains | The four numbers are in an issue, with the army and the distance |
| Follow the *First steps* of the README with fresh eyes | Every place where you hesitated is in an issue |
| Try the window on another screen size, or with another graphics card | A picture and a word about the speed are in an issue |
| Read the English of the window and of the README | Corrections are proposed |

## A little code

| Task | Where to look | Done when |
|---|---|---|
| Find other browsers with WebGL2, such as Brave or Firefox | `reglages.mjs`, `tests/navigateur.mjs` | The window opens with one of them |
| Find the game in another Steam library | `engine/game.py` | `extract.py` runs with an empty `game` line, when it is run by hand, without the window |
| Copy the hex under the pointer with one key | `app/interface.js` | The key is in the help page |

## More ambitious

| Task | Where to look | Done when |
|---|---|---|
| Add the factions of installed mods to the list of owners | `factions.mjs` | A faction that comes with a mod can own a region, and the list says which mod it needs |
| Run on Linux | `serveur.mjs`, `The Cartographer.cmd` | The tests pass there |
| Export only what changed since the last time | `engine/export.py` | The result is identical to a full export |
