// leftovers.mjs - a trip lends the game some files of ours, and takes them back at its end. When the computer or The Cartographer goes off in between, they stay there : they are found and taken away here, at the next start.
import {
  closeSync,
  existsSync,
  openSync,
  readFileSync,
  readSync,
  readdirSync,
  rmSync,
  rmdirSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";

const OURS = /(_(names|first_turn|start)\.pack|[\\/](startpos|hlp_data|spd_data)\.esf)$/i;
/** beside the program of the game : what we ask of it, and what it answers */
const NOTES = ["the_cartographer_run.txt", "the_cartographer.txt"];
const list = (d) => {
  try {
    return readdirSync(d);
  } catch {
    return [];
  }
};
/** the names that a map takes in the game, read in the first lines of its export */
function names(file) {
  let f = null;
  try {
    f = openSync(file);
    const b = Buffer.alloc(2048),
      t = b.toString("utf8", 0, readSync(f, b, 0, 2048, 0)),
      get = (k) => t.match(new RegExp(`"${k}": *"([a-z0-9_]+)"`))?.[1];
    return { prefix: get("prefix"), campaign: get("campaign"), map: get("map") };
  } catch {
    return {};
  } finally {
    if (f !== null) closeSync(f);
  }
}
/** maps : the folder of all maps. game() : the folder of the game, or null */
export function leftovers(maps, game) {
  const ledger = join(maps, ".left-in-game.json");
  const read = () => {
    try {
      return JSON.parse(readFileSync(ledger, "utf8"));
    } catch {
      return [];
    }
  };
  /** a file is about to go into the folder of the game : it is written down first */
  const lend = (file) => {
    try {
      writeFileSync(ledger, JSON.stringify([...new Set([...read(), file])]));
    } catch {}
    return file;
  };
  /** takes everything of ours away. Gives the names of what went, and keeps in the ledger what Windows still holds */
  function sweep() {
    const home = game();
    if (!home || !existsSync(join(home, "data"))) return [];
    const data = join(home, "data"),
      files = new Set(read().filter((f) => OURS.test(f))),
      folders = new Set([...files].filter((f) => /\.esf$/i.test(f)).map((f) => dirname(f))),
      gone = [],
      held = [];
    for (const n of list(maps)) {
      const q = names(join(maps, n, "export", "campaign.json"));
      if (!q.prefix) continue;
      for (const e of ["names", "first_turn", "start"]) files.add(join(data, `${q.prefix}_${e}.pack`));
      if (q.campaign) folders.add(join(data, "campaigns", q.campaign));
      if (q.map) folders.add(join(data, "campaign_maps", q.map));
    }
    for (const f of [...files, ...NOTES.map((n) => join(home, n))])
      if (existsSync(f))
        try {
          rmSync(f);
          gone.push(basename(f));
        } catch {
          if (OURS.test(f)) held.push(f);
        }
    for (const d of folders)
      try {
        rmdirSync(d); // only an empty folder goes
      } catch {}
    try {
      if (held.length) writeFileSync(ledger, JSON.stringify(held));
      else rmSync(ledger, { force: true });
    } catch {}
    return gone;
  }
  return { lend, sweep };
}
