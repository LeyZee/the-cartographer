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
const EXE = "Warhammer3.exe",
  RUN = "the_cartographer_run.txt",
  PAUSE = 2000,
  STEAM = "1142710";
/** what Windows says of the open programs. It gives up after twenty seconds : a list that never came once froze a whole trip */
const taches = (nom) =>
  new Promise((ok) =>
    execFile(
      "tasklist",
      ["/fo", "csv", "/nh", ...(nom ? ["/fi", `imagename eq ${nom}`] : [])],
      { windowsHide: true, maxBuffer: 1e7, timeout: 20000 },
      (e, s) => ok(e ? null : s.toLowerCase()),
    ),
  );
/** opens the game with a list of commands that is ours, in a file beside it : the list of mods of the person is never touched. Windows may refuse (a game set to run as administrator, a guard) : it is said, and the server lives on. The number of the game in Steam goes with it : without that number, a game that Steam did not start itself closes at once, and only opens on a computer where another tool left a file steam_appid.txt */
const lance = (game, commandes) =>
  new Promise((ok, non) => {
    if (commandes) writeFileSync(join(game, RUN), commandes);
    const p = spawn(join(game, EXE), commandes ? [RUN + ";"] : [], {
      cwd: game,
      detached: true,
      stdio: "ignore",
      env: { ...process.env, SteamAppId: STEAM, SteamGameId: STEAM },
    });
    p.once("error", (e) =>
      non(
        Error(
          ["EACCES", "EPERM"].includes(e.code)
            ? "Windows did not let us open the game. If it is set to run as administrator, or if your antivirus stands in the way, change that, then press again."
            : `The game did not open: ${e.message}`,
        ),
      ),
    );
    p.once("spawn", () => {
      p.unref();
      ok();
    });
  });
/** what the trip needs of Windows ; a test gives its own. open(name) says true, false, or null when Windows does not answer ; weight(name) its memory in MB */
export const VRAI = {
  user: () => join(process.env.APPDATA || "", "The Creative Assembly", "Warhammer3"),
  open: async (n) => {
    const t = await taches(n);
    return t === null ? null : t.includes(`"${n.toLowerCase()}"`);
  },
  run: lance,
  wait: attend,
  now: Date.now,
  plain: () => process.env.ProgramData || process.env.PUBLIC || "",
  steam: () =>
    spawn("explorer.exe", ["steam://open/main"], { detached: true, stdio: "ignore" })
      .on("error", () => {})
      .unref(),
  weight: async (n) => {
    const m = ((await taches(n)) || "").match(/"([^"]*)"\s*$/m);
    return m ? Number(m[1].replace(/\D/g, "")) / 1024 : null;
  },
  signed: () =>
    new Promise((ok) =>
      execFile(
        "reg",
        ["query", "HKCU\\Software\\Valve\\Steam\\ActiveProcess", "/v", "ActiveUser"],
        { windowsHide: true, timeout: 10000 },
        (e, s) => {
          const m = !e && s.match(/ActiveUser\s+REG_DWORD\s+0x([0-9a-f]+)/i);
          ok(m ? parseInt(m[1], 16) > 0 : null);
        },
      ),
    ),
  kill: () =>
    new Promise((ok) => execFile("taskkill", ["/f", "/im", EXE], { windowsHide: true, timeout: 20000 }, () => ok())),
};
/** before the first minute of work, not after the last : the game must be closed, and Steam open, with somebody signed in. We open it ourselves when it is not. say(text) ; stop() true when the person stopped */
export async function ready(say = () => {}, M = VRAI, stop = () => false) {
  if (await M.open(EXE)) throw Error("The game is open. Close it, then press again.");
  if (!(await M.open("steam.exe"))) {
    if (!M.steam) throw Error("Steam is closed. Open it, then press again.");
    say("Steam opens by itself");
    await M.steam();
    for (let s = 0; s < 120 && !stop(); s += 2) {
      await M.wait(PAUSE);
      if ((await M.open("steam.exe")) && ((await M.open("steamwebhelper.exe")) || s > 60)) {
        await M.wait(4000);
        break;
      }
    }
    if (stop()) throw Error("You stopped it");
    if ((await M.open("steam.exe")) === false) throw Error("Steam did not open. Open it yourself, then press again.");
  }
  if ((await M.signed?.()) === false) {
    say("Steam is waiting for you: sign in, and we go on");
    let s = 0;
    for (; s < 300 && !stop() && (await M.signed()) === false; s += 2) await M.wait(PAUSE);
    if (stop()) throw Error("You stopped it");
    if (s >= 300) throw Error("Nobody is signed in to Steam. Sign in, then press again.");
  }
}
/** waits for the game to appear, then as long as it is open. each(seconds) is called at every look, and may throw. The game we opened is closed when the person stops, or when it only shows a message of its own and waits */
async function suis(M, { stop, each = () => {} }) {
  let vu = false,
    t = M.now();
  const s = () => (M.now() - t) / 1000;
  for (; !(vu = await M.open(EXE)) && s() < 180; await M.wait(PAUSE)) if (stop()) return;
  if (!vu) throw Error("The game did not open. Start it once from Steam, close it, then press again.");
  t = M.now();
  let maigre = 0,
    muet = 0;
  for (let la; ; await M.wait(PAUSE)) {
    la = await M.open(EXE);
    for (let i = 0; la === false && i < 5 && s() < 25; i++) {
      await M.wait(PAUSE);
      la = await M.open(EXE);
    }
    if (la === false) return; // Steam sometimes closes it at once, to open it again by itself
    if (stop()) {
      await ferme(M);
      return;
    }
    muet = la === null ? muet + 1 : 0;
    if (muet > 15)
      throw Error("Windows no longer says which programs are open. Restart your computer, then press again.");
    await each(s());
    if (s() > 40 && s() < 400 && M.weight) {
      const w = await M.weight(EXE);
      maigre = w && w < 300 ? maigre + 1 : 0;
      if (maigre >= 5) {
        await ferme(M);
        throw Error(
          "The game opened, then only showed a small message, most often because it does not find Steam. Open Steam, sign in, start the game once from there, then press again.",
        );
      }
    }
  }
}
/** closes the game that we opened ourselves, and waits until it is gone */
async function ferme(M) {
  for (let i = 0; i < 15 && (await M.open(EXE)) !== false; i++) {
    await M.kill?.();
    await M.wait(PAUSE);
  }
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
/** a list of mods that the person wrote by hand is read by the game whatever we ask : it is set aside while ours runs. Most people have none, and nothing is touched. Gives what puts it back */
function ecarte(M) {
  back(M);
  const { f, garde } = ou(M);
  if (!existsSync(f)) return () => {};
  writeFileSync(garde, readFileSync(f));
  rmSync(f);
  return () => back(M);
}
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
  await ready(say, M, stop);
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
  const pannes = () => dedans(join(M.user(), "crash_report")).length,
    avant = pannes(),
    t0 = M.now(),
    rend = ecarte(M),
    balai = () => {
      for (const [n, d] of Object.entries(F)) rmSync(join(d, n), { force: true });
      for (const d of new Set(Object.values(F)))
        try {
          rmdirSync(d);
        } catch {}
    },
    pris = []; // rmdir only takes an empty folder
  try {
    say("The game opens by itself");
    await M.run(
      game,
      packs.map((p) => `mod ${p};\n`).join("") +
        `process_campaign_startpos ${campaign};\nprocess_campaign_ai_map_data;\nquit_after_campaign_processing;\n`,
    );
    say("It computes the first turn");
    let long = false;
    await suis(M, {
      stop,
      each: async (s) => {
        if (s > 240 && !long) {
          long = true;
          say("It takes longer than usual. A large map needs it. Stop closes the game, and loses nothing");
        }
        if (s > wait) {
          await ferme(M);
          throw Error(
            "The game worked for a quarter of an hour without an end, so we closed it. Look at your map: a town or a lord may stand where nobody can walk.",
          );
        }
      },
    });
    if (stop()) throw Error("You stopped it");
    mkdirSync(out, { recursive: true });
    for (const [n, d] of Object.entries(F))
      if (existsSync(join(d, n)) && statSync(join(d, n)).size > 0) {
        rmSync(join(out, n), { force: true });
        copyFileSync(join(d, n), join(out, n));
        pris.push(join(out, n));
      }
  } finally {
    rend();
    rmSync(join(game, RUN), { force: true });
    try {
      balai();
    } catch {}
  }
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
export async function openGame(
  { game, pack, campaign, area, lords = 0, opened = () => {}, stop = () => false, say = () => {} },
  M = VRAI,
) {
  await ready(say, M, stop);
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
  const j = join(game, JOURNAL),
    pannes = () => dedans(join(M.user(), "crash_report")).length,
    avant = pannes(),
    t0 = M.now(),
    lua = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "partie.lua"), "utf8")
      .replace("--[[CAMPAIGN]]", campaign)
      .replace("--[[AREA]]", area)
      .replace("--[[JOURNAL]]", JOURNAL)
      .replace("--[[LORDS]]", lords),
    rend = ecarte(M);
  rmSync(j, { force: true });
  littlePack(join(d, OUVRE), { "script/frontend/mod/the_cartographer_opens.lua": lua });
  let la = false;
  try {
    say("The game opens on your map");
    await M.run(game, `add_working_directory "${d}";\nmod ${OUVRE};\nmod ${nom};\n`);
    await suis(M, {
      stop: () => !la && stop(),
      each: () => {
        if (!la && existsSync(j) && readFileSync(j, "utf8").includes("campaign opened")) {
          la = true;
          opened();
        }
      },
    });
  } finally {
    rend();
    rmSync(join(game, RUN), { force: true });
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
  if (!la && stop()) throw Error("You stopped it");
  if (!la) throw Error("The game was closed before your map opened.");
  return { seconds: Math.round((M.now() - t0) / 1000) };
}
