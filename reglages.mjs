// reglages.mjs - the only place that knows where the other programs are. They are looked for in the usual folders ; settings.json, beside this file, wins over what is found.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const F = join(dirname(fileURLToPath(import.meta.url)), "settings.json"),
  VIDE = { browser: "", python: "", blender: "", game: "", places: "" },
  E = process.env;
if (!existsSync(F))
  try {
    writeFileSync(F, JSON.stringify(VIDE, null, 2) + "\n");
  } catch {}
let lu = {};
try {
  lu = JSON.parse(readFileSync(F, "utf8").replace(/^\ufeff/, ""));
} catch (e) {
  console.error(
    `settings.json cannot be read, so it is ignored: ${e.message}. Write paths with / in this file, not with \\.`,
  );
}
const PF = [E.ProgramFiles, E["ProgramFiles(x86)"], E.LOCALAPPDATA].filter(Boolean),
  la = (l) => l.find(existsSync) || null,
  dansPF = (...q) => PF.flatMap((p) => q.map((r) => join(p, r)));
const blenders = () =>
  PF.flatMap((p) => {
    const d = join(p, "Blender Foundation");
    return existsSync(d)
      ? readdirSync(d)
          .sort((a, b) => b.localeCompare(a, "en", { numeric: true }))
          .map((v) => join(d, v, "blender.exe"))
      : [];
  });
const TROUVE = {
  browser: () => la(dansPF("Microsoft/Edge/Application/msedge.exe", "Google/Chrome/Application/chrome.exe")),
  blender: () => E.BLENDER || la(blenders()),
  python: () => "python",
};
const NOMS = {
  browser: ["A browser with WebGL2, Microsoft Edge or Google Chrome,", "draws the window and the pictures"],
  python: ["Python 3.12", "exports a map, and prepares the Fine render"],
  blender: ["Blender", "makes the Fine render"],
};
/** where a program is, or null */
export const programme = (n) => (lu[n] ? (n === "python" || existsSync(lu[n]) ? lu[n] : null) : TROUVE[n]());
/** the campaign projects of the Assembly Kits found on this computer : [{game, name, path}] */
export const projets = () => {
  const o = [],
    vu = new Set(),
    G = [
      lu.game,
      ...PF.flatMap((p) => {
        const d = join(p, "Steam/steamapps/common");
        return existsSync(d)
          ? readdirSync(d)
              .filter((n) => /^Total War/i.test(n))
              .map((n) => join(d, n))
          : [];
      }),
    ].filter(Boolean);
  for (const g of G)
    for (const q of ["EmpireDesignData/campaign_maps", "terrain/campaigns"]) {
      const d = join(g, "assembly_kit/raw_data", q);
      if (!existsSync(d)) continue;
      for (const e of readdirSync(d, { withFileTypes: true })) {
        if (!e.isDirectory() || vu.has(g + e.name)) continue;
        const l = readdirSync(join(d, e.name));
        if (!l.some((f) => f === "map.hex" || /\.terry$/i.test(f))) continue;
        vu.add(g + e.name);
        o.push({ game: g.split(/[\\/]/).at(-1), name: e.name, path: join(d, e.name) });
      }
    }
  return o;
};
/** the Assembly Kit whose tables name the factions : the game of settings.json, else Warhammer III, else null */
export const jeuDuKit = () =>
  la(
    [lu.game, ...dansPF("Steam/steamapps/common/Total War WARHAMMER III")]
      .filter(Boolean)
      .map((g) => join(g, "assembly_kit")),
  );
/** what to tell someone when a program is not there */
export const manque = (n) =>
  `${NOMS[n][0]} was not found. It ${NOMS[n][1]}. ${lu[n] ? `settings.json says it is at ${lu[n]}: correct that line` : `Install it, or write its path in settings.json, on the line "${n}"`}.`;
