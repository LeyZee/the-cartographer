// The way to the game: the hexes, the Terry project, the kit made of links, the seas, the battles, the campaign and the French words, each tried by its own Python test.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { programme } from "../server/reglages.mjs";

let bad = 0;
for (const name of ["hexes", "terry", "kit", "library", "sea", "battles", "campaign", "words"]) {
  const file = join(dirname(fileURLToPath(import.meta.url)), `${name}.test.py`);
  const r = spawnSync(programme("python"), ["-B", file], { encoding: "utf8" });
  console.log(`${name}\n${r.stdout || ""}${r.stderr || ""}`);
  bad += r.status !== 0;
}
process.exit(bad);
