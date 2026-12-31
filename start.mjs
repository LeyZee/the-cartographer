// start.mjs - the start of a campaign, computed by the game itself : it opens by itself, works for half a minute, and closes. Its list of mods is kept aside meanwhile, and put back whatever happens.
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  rmdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { execFile, spawn } from "node:child_process";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as attend } from "node:timers/promises";
const EXE = "Warhammer3.exe";
const taches = () =>
  new Promise((ok) =>
    execFile("tasklist", ["/fo", "csv", "/nh"], { windowsHide: true, maxBuffer: 1e7 }, (e, s) =>
      ok(e ? "" : s.toLowerCase()),
    ),
  );
/** what the trip needs of Windows ; a test gives its own */
export const VRAI = {
  user: () => join(process.env.APPDATA || "", "The Creative Assembly", "Warhammer3"),
  open: async (n) => (await taches()).includes(`"${n.toLowerCase()}"`),
  run: (game) => spawn(join(game, EXE), [], { cwd: game, detached: true, stdio: "ignore" }).unref(),
  wait: attend,
  steam: () => spawn("explorer.exe", ["steam://open/main"], { detached: true, stdio: "ignore" }).unref(),
  now: Date.now,
  plain: () => process.env.ProgramData || process.env.PUBLIC || "",
};
/** before the first minute of work, not after the last : the game must be closed, and Steam open. We open it ourselves when it is not. say(text) */
export async function ready(say = () => {}, M = VRAI) {
  if (await M.open(EXE)) throw Error("The game is open. Close it, then press again.");
  if (await M.open("steam.exe")) return;
  if (!M.steam) throw Error("Steam is closed. Open it, then press again.");
  say("Steam opens by itself");
  await M.steam();
  for (let s = 0; s < 120; s += 2) {
    await M.wait(2000);
    if ((await M.open("steam.exe")) && ((await M.open("steamwebhelper.exe")) || s > 60)) {
      await M.wait(4000);
      return;
    }
  }
  if (!(await M.open("steam.exe"))) throw Error("Steam did not open. Open it yourself, then press again.");
}
const lisible = (d) => !/[^\x20-\x7e]/.test(d);
const dedans = (d) => {
  try {
    return readdirSync(d);
  } catch {
    return [];
  }
};
const ou = (M) => {
  const f = join(M.user(), "scripts", "user.script.txt");
  return { f, garde: f + ".kept-by-the-cartographer" };
};
/** the list of mods as it was before our visit. A note beside it says that we are there : without that note, nothing is touched. Safe to call at any time */
export function back(M = VRAI) {
  const { f, garde } = ou(M);
  if (!existsSync(garde)) return false;
  const v = readFileSync(garde);
  if (v.length) writeFileSync(f, v);
  else rmSync(f, { force: true });
  rmSync(garde);
  return true;
}
/**
 * computes the start of a campaign. q : { game its folder, packs [files of its data folder], campaign, map, out the folder that receives the three files, stop() true when the person stopped, say(text) }
 * Gives { files, seconds }. The three files are moved out of the game, which keeps nothing of ours
 */
export async function computeStart(
  { game, packs, campaign, map, out, stop = () => false, say = () => {}, wait = 900 },
  M = VRAI,
) {
  await ready(say, M);
  for (const p of packs) if (!existsSync(join(game, "data", p))) throw Error(`${p} is not in the game's folder.`);
  const data = join(game, "data"),
    F = {
      "startpos.esf": join(data, "campaigns", campaign),
      "hlp_data.esf": join(data, "campaign_maps", map),
      "spd_data.esf": join(data, "campaign_maps", map),
    };
  for (const [n, d] of Object.entries(F)) {
    rmSync(join(d, n), { force: true });
    mkdirSync(d, { recursive: true });
  }
  const D = M.user(),
    { f, garde } = ou(M),
    pannes = () => dedans(join(D, "crash_report")).length,
    avant = pannes(),
    t0 = M.now();
  back(M);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(garde, existsSync(f) ? readFileSync(f) : "");
  writeFileSync(
    f,
    packs.map((p) => `mod ${p};\n`).join("") +
      `process_campaign_startpos ${campaign};\nprocess_campaign_ai_map_data;\nquit_after_campaign_processing;\n`,
  );
  try {
    say("The game opens by itself");
    await M.run(game);
    let vu = false,
      s = 0;
    for (; !(vu = await M.open(EXE)) && s < 180; s += 2) await M.wait(2000);
    if (!vu) throw Error("The game did not open. Start it once from Steam, close it, then press again.");
    say("It computes the first turn");
    let dit = false;
    for (s = 0; await M.open(EXE); s += 2) {
      if (stop() && !dit) {
        dit = true;
        say("Stopped: we wait for the game to close by itself");
      }
      if (s > wait)
        throw Error(
          "The game has been working for a quarter of an hour. Close it, then look at your map: a town or a lord may stand where nobody can walk.",
        );
      await M.wait(2000);
    }
  } finally {
    back(M);
  }
  if (stop()) throw Error("You stopped it");
  mkdirSync(out, { recursive: true });
  const pris = [];
  for (const [n, d] of Object.entries(F))
    if (existsSync(join(d, n)) && statSync(join(d, n)).size > 0) {
      rmSync(join(out, n), { force: true });
      copyFileSync(join(d, n), join(out, n));
      rmSync(join(d, n));
      pris.push(join(out, n));
    }
  for (const d of new Set(Object.values(F)))
    try {
      rmdirSync(d);
    } catch {} // rmdir only takes an empty folder
  if (pris.length < 3)
    throw Error(
      pannes() > avant
        ? "The game closed on an error while it computed the first turn. A lord, a town or a road stands where the game refuses it."
        : "The game closed before the first turn was ready. Press again: if it happens twice, tell us, with your map.",
    );
  return { files: pris, seconds: Math.round((M.now() - t0) / 1000) };
}
/** a pack of our own, small enough to be written here : a head, the list of its files in order, then the files */
export function littlePack(file, inside) {
  const F = Object.entries(inside)
      .map(([n, t]) => [Buffer.from(n.replaceAll("/", "\\"), "latin1"), Buffer.from(t)])
      .sort((a, b) => Buffer.compare(a[0], b[0])),
    L = Buffer.concat(
      F.flatMap(([n, b]) => {
        const h = Buffer.alloc(5);
        h.writeUInt32LE(b.length);
        return [h, n, Buffer.from([0])];
      }),
    ),
    H = Buffer.alloc(28);
  H.write("PFH5", 0, "latin1");
  [3, 0, 0, F.length, L.length, Math.floor(Date.now() / 1000)].forEach((v, i) => H.writeUInt32LE(v, 4 + 4 * i));
  writeFileSync(file, Buffer.concat([H, L, ...F.map((q) => q[1])]));
}
const OUVRE = "the_cartographer_opens.pack",
  JOURNAL = "the_cartographer.txt";
/**
 * opens the game on a pack that stays where it is, goes to its campaign, and waits until the person closes it. q : { game, pack its path, campaign, area, opened() once the map is there, say(text) }
 * Gives { seconds }. The list of mods comes back at the end ; saved games are never read nor touched
 */
export async function openGame({ game, pack, campaign, area, lords = 0, opened = () => {}, say = () => {} }, M = VRAI) {
  await ready(say, M);
  if (!existsSync(pack)) throw Error("The pack of this map is gone: press Play again, we make it anew.");
  const chez = dirname(pack),
    nom = basename(pack),
    d = lisible(chez) ? chez : join(M.plain?.() || "", "The Cartographer"),
    prete = d !== chez; // the game cannot read a folder with an accent, such as that of somebody called \u00c9lodie : the pack is lent to it from a plain one
  if (prete) {
    if (!lisible(d) || d === "The Cartographer")
      throw Error(
        "The folder of this map has letters the game cannot read. Keep your maps in a folder without accents.",
      );
    mkdirSync(d, { recursive: true });
    copyFileSync(pack, join(d, nom));
  }
  const D = M.user(),
    { f, garde } = ou(M),
    j = join(game, JOURNAL),
    pannes = () => dedans(join(D, "crash_report")).length,
    avant = pannes(),
    t0 = M.now(),
    lua = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "partie.lua"), "utf8")
      .replace("--[[CAMPAIGN]]", campaign)
      .replace("--[[AREA]]", area)
      .replace("--[[JOURNAL]]", JOURNAL)
      .replace("--[[LORDS]]", lords);
  back(M);
  rmSync(j, { force: true });
  littlePack(join(d, OUVRE), { "script/frontend/mod/the_cartographer_opens.lua": lua });
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(garde, existsSync(f) ? readFileSync(f) : "");
  writeFileSync(f, `add_working_directory "${d}";\nmod ${OUVRE};\nmod ${nom};\n`);
  let la = false;
  try {
    say("The game opens on your map");
    await M.run(game);
    let vu = false,
      s = 0;
    for (; !(vu = await M.open(EXE)) && s < 180; s += 2) await M.wait(2000);
    if (!vu) throw Error("The game did not open. Start it once from Steam, close it, then press again.");
    while (await M.open(EXE)) {
      if (!la && existsSync(j) && readFileSync(j, "utf8").includes("campaign opened")) {
        la = true;
        opened();
      }
      await M.wait(2000);
    }
  } finally {
    back(M);
    for (let i = 0; i < 15; i++)
      try {
        rmSync(join(d, OUVRE), { force: true });
        if (prete) rmSync(join(d, nom), { force: true });
        break;
      } catch {
        await M.wait(1000);
      }
    rmSync(j, { force: true });
  } // Windows holds a pack for a few seconds after the game has closed
  if (pannes() > avant)
    throw Error("The game stopped by itself, and left a report. Your map and your saved games are safe.");
  if (!la) throw Error("The game was closed before your map opened.");
  return { seconds: Math.round((M.now() - t0) / 1000) };
}
