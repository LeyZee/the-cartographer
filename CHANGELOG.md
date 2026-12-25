# Changelog

What changed in The Cartographer, for the people who draw with it. The newest version comes first.

*Not seen in the game yet* means that it works in the window, and that we have not looked at it inside WARHAMMER III.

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
