// versions.mjs - which version this is, whether a newer one is out, and whether one waits to be put in place. The setup brings it and puts it in place ; here we only ask, and say it.
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { POSE } from "./reglages.mjs";
const ICI = dirname(dirname(fileURLToPath(import.meta.url))),
  SITE = "https://github.com/LeyZee/the-cartographer",
  FLUX = /^http:\/\/127\.0\.0\.1:/.test(process.env.CARTOGRAPHER_FEED || "")
    ? process.env.CARTOGRAPHER_FEED
    : SITE + "/releases/latest/download/",
  lis = (f) => {
    try {
      return JSON.parse(readFileSync(f, "utf8").replace(/^\ufeff/, ""));
    } catch {
      return null;
    }
  };
export const plusNeuf = (a, b) => {
  const [x, y] = [a, b].map((v) =>
    String(v || "")
      .split(".")
      .map(Number),
  );
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};
/** posed : what the setup wrote, or null when the program runs from its source. M : what a test lends */
export function versions(M = {}) {
  const posee = "posed" in M ? M.posed : POSE,
    la = M.home || join(ICI, ".."),
    prog = join(la, "The Cartographer.exe"),
    version = M.version || lis(join(ICI, "package.json"))?.version || "",
    prends = M.fetch || fetch,
    lanceur =
      M.spawn || ((a, detache) => spawn(prog, a, { cwd: la, windowsHide: true, stdio: "ignore", detached: detache })),
    pose = !!posee && (M.home ? true : existsSync(prog));
  let vu = null,
    quand = 0,
    court = null,
    mal = null;
  /** a version brought and unpacked beside, that the next start puts in place */
  const attend = () => {
    const r = pose && lis(join(la, "ready.json"));
    return r?.version && plusNeuf(r.version, version) ? r.version : null;
  };
  const nouvelles = (v) => {
    const N = lis(join(la, "app.new", "setup", "news.json"))?.[v];
    return N ? { en: N.en || [], fr: N.fr || N.en || [] } : null;
  };
  const etat = () => {
    const w = attend(),
      neuf = w || (plusNeuf(vu, version) ? vu : null),
      P = (pose && lis(join(la, "installed.json"))) || posee || {};
    return {
      version,
      posed: pose,
      automatic: pose && String(P.updates) !== "false" && String(P.updates) !== "False",
      latest: vu,
      asked: quand || null,
      state: w
        ? "waits"
        : court
          ? "comes"
          : mal === true
            ? "silent"
            : neuf
              ? pose
                ? "out"
                : "out-source"
              : vu
                ? "last"
                : "unknown",
      newer: neuf,
      news: w ? nouvelles(w) : null,
      ours: lis(join(ICI, "setup", "news.json"))?.[version] || null,
      page: SITE + "/releases/latest",
      changes: SITE + "/blob/main/CHANGELOG.md",
    };
  };
  /** asks GitHub for the number of the last version, and has it brought when it is newer. One question, that says nothing of the person */
  async function regarde({ bring = true } = {}) {
    mal = null;
    try {
      const r = await prends(FLUX + "update.json", { signal: AbortSignal.timeout(15000), cache: "no-store" });
      if (!r.ok) throw Error();
      vu = String((await r.json()).version || "") || null;
      quand = Date.now();
    } catch {
      mal = true;
      return etat();
    }
    if (bring && pose && plusNeuf(vu, version) && !attend() && !court) {
      court = new Promise((ok) => {
        let p;
        try {
          p = lanceur(["/silent", "/look"], false);
        } catch {
          return ok();
        }
        p.on("error", () => ok());
        p.on("exit", () => ok());
      }).then(() => {
        court = null;
        if (!attend()) mal = "brought";
      });
    }
    return etat();
  }
  /** the setup starts again : it asks this table to close, puts the new version in place, and opens the window anew */
  function repart() {
    if (!attend()) throw Object.assign(Error("No new version waits"), { statut: 409 });
    lanceur([], true).unref?.();
    return { ok: true };
  }
  /** the person wants them by themselves, or not. The setup reads the same word */
  function auto(oui) {
    const f = join(la, "installed.json"),
      o = pose && lis(f);
    if (!o)
      throw Object.assign(Error("The Cartographer was not installed by its setup: nothing comes by itself"), {
        statut: 409,
      });
    writeFileSync(f + ".new", JSON.stringify({ ...o, updates: !!oui }));
    renameSync(f + ".new", f);
    return etat();
  }
  /** every four hours while the table is open, for whoever never closes it */
  const veille = () => {
    if (!pose) return;
    const voit = () => etat().automatic && regarde().catch(() => {}),
      t = setInterval(voit, M.every || 4 * 36e5),
      d = setTimeout(voit, M.first ?? 20000);
    t.unref?.();
    d.unref?.();
  };
  return { etat, regarde, repart, auto, veille, fini: () => court };
}
