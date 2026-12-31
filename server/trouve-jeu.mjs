// trouve-jeu.mjs - finds the game and its Assembly Kit on this computer, and says plainly what is missing. It only reads.
//   Steam writes the list of its folders, on every disk, and one card a game : where it is, and whether it is all there.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
export const JEU = "1142710",
  KIT = "1880380",
  NOM = "Total War WARHAMMER III";
/** Steam writes its folder in small letters : this gives it back as the person sees it */
const belle = (p) => {
  try {
    const v = realpathSync.native(p);
    return v.toLowerCase() === p.toLowerCase() ? v : p;
  } catch {
    return p;
  }
};
/** what the real computer answers ; a trial gives its own */
let steam_ = null,
  steamA = 0; // Windows is asked where Steam is once a minute at most : the answer does not move, and each question holds the program
const VRAI = {
  existe: existsSync,
  lit: (f) => {
    try {
      return readFileSync(f, "utf8");
    } catch {
      return "";
    }
  },
  env: process.env,
  steam: () => {
    if (process.platform !== "win32") return null;
    if (steam_ && Date.now() - steamA < 60000) return steam_;
    try {
      const r = spawnSync("reg", ["query", "HKCU\\Software\\Valve\\Steam", "/v", "SteamPath"], {
        encoding: "utf8",
        windowsHide: true,
        timeout: 4000,
      });
      const p = r.stdout?.match(/SteamPath\s+REG_SZ\s+(.+)/)?.[1].trim();
      steamA = Date.now();
      return (steam_ = p ? belle(normalize(p)) : null);
    } catch {
      return null;
    }
  },
};
const valeur = (t, k) => t.match(new RegExp(`"${k}"\\s+"([^"]*)"`, "i"))?.[1] ?? null;
/** every folder where Steam keeps games */
export function bibliotheques(M = VRAI) {
  const s = [
      M.steam(),
      ...[M.env["ProgramFiles(x86)"], M.env.ProgramFiles].filter(Boolean).map((p) => join(p, "Steam")),
    ]
      .filter(Boolean)
      .map((p) => normalize(p)),
    o = [];
  const met = (p) => {
    if (!o.some((q) => q.toLowerCase() === p.toLowerCase())) o.push(p);
  };
  for (const d of s) {
    if (!M.existe(d)) continue;
    met(d);
    for (const f of ["config/libraryfolders.vdf", "steamapps/libraryfolders.vdf"])
      for (const m of M.lit(join(d, f)).matchAll(/"path"\s+"([^"]+)"/gi)) met(normalize(m[1].replaceAll("\\\\", "\\")));
  }
  return o;
}
/** one card of Steam : null when it has none. StateFlags is a sum : 4 is all there, 2 wants an update, 1024 and more is at work */
function carte(id, B, M) {
  for (const b of B) {
    const t = M.lit(join(b, "steamapps", `appmanifest_${id}.acf`));
    if (!t) continue;
    const e = +valeur(t, "StateFlags") || 0,
      i = valeur(t, "installdir"),
      a = +valeur(t, "BytesToDownload") || 0,
      d = +valeur(t, "BytesDownloaded") || 0;
    return {
      chemin: join(b, "steamapps/common", i || NOM),
      entier: !!(e & 4),
      majour: !!(e & 2),
      part: a > 0 && d < a ? Math.floor((100 * d) / a) : null,
    };
  }
  return null;
}
const estJeu = (d, M) => M.existe(join(d, "Warhammer3.exe")) && M.existe(join(d, "data")),
  estKit = (d, M) => M.existe(join(d, "raw_data/db")) && M.existe(join(d, "binaries"));
/** the folder someone shows : the game, its kit, or one of their folders. Never an error to read : a sentence that says what to do */
export function dossierDuJeu(p, M = VRAI) {
  p = String(p || "")
    .trim()
    .replace(/^"(.*)"$/, "$1")
    .replace(/[\\/]+$/, "");
  if (!p) return { why: "Say which folder." };
  if (/\.exe$/i.test(p)) p = dirname(p);
  if (!M.existe(p)) return { why: "There is no folder there." };
  for (let d = p, i = 0; i < 4; i++) {
    if (estJeu(d, M)) return { path: normalize(d) };
    const u = dirname(d);
    if (u === d) break;
    d = u;
  }
  for (const q of [NOM, join("steamapps/common", NOM), join("common", NOM)])
    if (estJeu(join(p, q), M)) return { path: normalize(join(p, q)) };
  return { why: "This is not the folder of Total War: WARHAMMER III. It is the one that holds Warhammer3.exe." };
}
/** { game, kit } : each { state : ready | update | coming | away | missing, path, percent, by }. dit : the folder written by hand, which wins */
export function trouve(dit = "", M = VRAI) {
  const B = bibliotheques(M),
    cj = carte(JEU, B, M),
    ck = carte(KIT, B, M),
    main = dit ? dossierDuJeu(dit, M).path : null,
    d =
      main ||
      (cj && estJeu(cj.chemin, M)
        ? cj.chemin
        : B.map((b) => join(b, "steamapps/common", NOM)).find((p) => estJeu(p, M))) ||
      null;
  const etat = (c, la) =>
    la
      ? c && !main && !c.entier
        ? "coming"
        : c && !main && c.majour
          ? "update"
          : "ready"
      : c
        ? c.entier
          ? "away"
          : "coming"
        : "missing";
  const kd = d && estKit(join(d, "assembly_kit"), M) ? join(d, "assembly_kit") : null,
    un = (c, p) => {
      const e = etat(c, !!p);
      return {
        state: e,
        path: p || (e === "away" ? c.chemin : null),
        ...(e === "coming" && c.part != null ? { percent: c.part } : {}),
      };
    };
  return {
    game: { ...un(cj, d), by: main ? "hand" : "steam" },
    kit: un(ck, kd),
    steam: B.length > 0,
    ...(dit && !main ? { wrong: dit } : {}),
  };
}
