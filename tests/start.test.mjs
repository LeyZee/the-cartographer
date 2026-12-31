// start.test.mjs - the start of a campaign with a game made here : what is asked of it, and above all what is left behind.     node tests/start.test.mjs
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { back, computeStart, openGame } from "../start.mjs";
let bad = 0;
const ok = (n, v, m = "") => {
    if (!v) bad++;
    console.log(v ? "  ok  " : "FAILED", n, v ? "" : m);
  },
  D = mkdtempSync(join(tmpdir(), "carto-")),
  G = join(D, "game"),
  U = join(D, "user"),
  L = join(U, "scripts", "user.script.txt"),
  OUT = join(D, "out");
mkdirSync(join(G, "data"), { recursive: true });
mkdirSync(join(U, "scripts"), { recursive: true });
writeFileSync(join(G, "data", "a.pack"), "a");
writeFileSync(join(G, "data", "b.pack"), "b");
/** a game that lives for a few looks, and does what is asked while it is open */
const jeu = ({ steam = true, starts = true, makes = 3, crash = false } = {}) => {
  let vie = 0,
    t = 0,
    lu = null;
  return {
    lu: () => lu,
    user: () => U,
    now: () => t,
    wait: async (ms) => {
      t += ms;
      if (vie > 0) vie--;
    },
    open: async (n) => (n === "steam.exe" ? steam : vie > 0),
    run: async (g) => {
      if (!starts) return;
      vie = 3;
      lu = readFileSync(L, "utf8");
      const c = join(g, "data", "campaigns", "x_campaign"),
        m = join(g, "data", "campaign_maps", "x_map");
      [
        [c, "startpos.esf"],
        [m, "hlp_data.esf"],
        [m, "spd_data.esf"],
      ]
        .slice(0, makes)
        .forEach(([d, n]) => writeFileSync(join(d, n), "new " + n));
      if (crash) {
        mkdirSync(join(U, "crash_report"), { recursive: true });
        writeFileSync(join(U, "crash_report", "r"), "");
      }
    },
  };
};
const q = { game: G, packs: ["a.pack", "b.pack"], campaign: "x_campaign", map: "x_map", out: OUT },
  refus = async (o, M) => {
    try {
      await computeStart({ ...q, ...o }, M);
      return "";
    } catch (e) {
      return e.message;
    }
  },
  MES = "mod my_own.pack;\n";
writeFileSync(L, MES);
const J = jeu(),
  r = await computeStart(q, J);
ok(
  "three files come out",
  r.files.length === 3 && readFileSync(join(OUT, "startpos.esf"), "utf8") === "new startpos.esf",
);
ok(
  "the game is asked for this campaign, with both packs, then to leave",
  J.lu() ===
    "mod a.pack;\nmod b.pack;\nprocess_campaign_startpos x_campaign;\nprocess_campaign_ai_map_data;\nquit_after_campaign_processing;\n",
  J.lu(),
);
ok("the list of mods is back, letter for letter", readFileSync(L, "utf8") === MES);
ok("no note stays beside it", readdirSync(join(U, "scripts")).length === 1);
ok(
  "nothing of ours stays in the game",
  readdirSync(join(G, "data", "campaigns")).length === 0 && readdirSync(join(G, "data", "campaign_maps")).length === 0,
);
rmSync(L);
await computeStart(q, jeu());
ok("somebody without a list has none afterwards", !existsSync(L));
writeFileSync(L, MES);
ok(
  "Steam closed: said, nothing written",
  /Steam is closed/.test(await refus({}, jeu({ steam: false }))) && readFileSync(L, "utf8") === MES,
);
ok("a pack that is not there", /c\.pack is not/.test(await refus({ packs: ["c.pack"] }, jeu())));
ok(
  "a game that never opens",
  /did not open/.test(await refus({}, jeu({ starts: false }))) && readFileSync(L, "utf8") === MES,
);
ok(
  "a game that closes too early",
  /closed before the first turn/.test(await refus({}, jeu({ makes: 1 }))) && readFileSync(L, "utf8") === MES,
);
ok("a crash is called an error", /closed on an error/.test(await refus({}, jeu({ makes: 0, crash: true }))));
ok(
  "stopped by the person",
  (await refus({ stop: () => true }, jeu())) === "You stopped it" && readFileSync(L, "utf8") === MES,
);
const noir = {
  ...jeu(),
  run: async () => {
    throw Error("the power went off");
  },
};
const { garde } = { garde: L + ".kept-by-the-cartographer" };
writeFileSync(garde, MES);
writeFileSync(L, "process_campaign_startpos x;");
ok("after a power cut, the list comes back", back(noir) && readFileSync(L, "utf8") === MES && !existsSync(garde));
ok("asked twice, nothing more happens", !back(noir) && readFileSync(L, "utf8") === MES);
{
  const E = join(D, "\u00c9lodie"),
    P = join(D, "plain");
  mkdirSync(E);
  writeFileSync(join(E, "vale.pack"), "pack");
  let lu = "",
    la = "";
  const M = { ...jeu(), plain: () => P },
    court = M.run;
  M.run = async (g) => {
    lu = readFileSync(L, "utf8");
    la = readdirSync(join(P, "The Cartographer")).join();
    await court(g);
    writeFileSync(join(g, "the_cartographer.txt"), "campaign opened");
  };
  let dit = "";
  await openGame({ game: G, pack: join(E, "vale.pack"), campaign: "x_campaign", area: "1" }, M).catch((e) => {
    dit = e.message;
  });
  ok(
    "a folder with an accent : the pack is lent from a plain one",
    !dit && lu.includes(join(P, "The Cartographer")) && !lu.includes("lodie") && /vale\.pack/.test(la),
    dit + lu,
  );
  ok("and nothing stays there", !readdirSync(join(P, "The Cartographer")).length && existsSync(join(E, "vale.pack")));
  ok("the list of mods is back after the game", readFileSync(L, "utf8") === MES);
}
rmSync(D, { recursive: true, force: true });
{
  const { ready } = await import("../start.mjs"),
    pc = (o, n = 0) => {
      const T = new Set(o),
        dits = [];
      let t = 0;
      return {
        T,
        dits,
        M: {
          open: async (q) => T.has(q),
          wait: async (ms) => {
            t += ms;
            if (n && t >= n) {
              T.add("steam.exe");
              T.add("steamwebhelper.exe");
            }
          },
          steam: () => {
            dits.push("opened");
          },
        },
      };
    },
    va = async (p) => {
      try {
        await ready((t) => p.dits.push(t), p.M);
        return "ok";
      } catch (e) {
        return e.message;
      }
    };
  const a = pc([], 6000);
  ok(
    "Steam is closed: we open it, before any work",
    (await va(a)) === "ok" && a.dits.join() === "Steam opens by itself,opened",
    a.dits,
  );
  const b = pc(["steam.exe"]);
  ok("Steam is open: nothing to do", (await va(b)) === "ok" && !b.dits.length);
  ok("it does not open: said in time", /did not open/.test(await va(pc([]))));
  ok("the game is open: said at once", /game is open/.test(await va(pc(["Warhammer3.exe", "steam.exe"]))));
}
console.log(bad ? `${bad} FAILED` : "Everything is good");
process.exit(bad ? 1 : 0);
