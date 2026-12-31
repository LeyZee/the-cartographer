// reglages.mjs - the only place that knows where the other programs are. They are looked for in the usual folders ; settings.json, beside this file, wins over what is found.
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { dossierDuJeu, trouve } from "./trouve-jeu.mjs";
/** put here by the setup : installed.json, beside this folder, says where the maps, the settings and Python are. An update replaces this folder, never them. The version without an installer has portable.json here, and reads the maps where the setup puts them */
export const POSE = (() => {
  try {
    return JSON.parse(
      readFileSync(join(dirname(dirname(fileURLToPath(import.meta.url))), "..", "installed.json"), "utf8").replace(
        /^\ufeff/,
        "",
      ),
    );
  } catch {}
  const la = join(dirname(dirname(fileURLToPath(import.meta.url))), ".."),
    chez = join(process.env.LOCALAPPDATA || la, "The Cartographer");
  return existsSync(join(la, "app", "portable.json"))
    ? {
        maps: join(chez, "maps"),
        settings: join(chez, "settings.json"),
        python: join(la, "runtime", "python", "python.exe"),
        portable: true,
      }
    : null;
})();
if (POSE) {
  process.env.CARTOGRAPHE_CARTES ||= POSE.maps;
  process.env.CARTOGRAPHE_SETTINGS ||= POSE.settings;
}
const F = process.env.CARTOGRAPHE_SETTINGS || join(dirname(dirname(fileURLToPath(import.meta.url))), "settings.json"),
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
  python: () => (POSE?.python && existsSync(POSE.python) ? POSE.python : "python"),
};
const NOMS = {
  browser: ["A browser with WebGL2, Microsoft Edge or Google Chrome,", "draws the window and the pictures"],
  python: ["Python 3.12", "exports a map, and prepares the Fine render"],
  blender: ["Blender", "makes the Fine render"],
};
/** the table already open on this folder of maps : {port, pid}, or null. Two servers on the same maps would erase each other */
/** the mark of a folder of maps : two servers may live side by side, and nobody may draw on the maps of the other */
export const marqueDe = (cartes) => createHash("sha1").update(resolve(cartes).toLowerCase()).digest("hex").slice(0, 12);
export const tableOuverte = async (cartes) => {
  let o;
  try {
    o = JSON.parse(readFileSync(join(cartes, ".open.json"), "utf8"));
    process.kill(o.pid, 0);
  } catch {
    return null;
  }
  try {
    const r = await (await fetch(`http://127.0.0.1:${o.port}/api/ping`, { signal: AbortSignal.timeout(2500) })).json();
    return r.app === "cartographe" && r.pid === o.pid ? o : null;
  } catch (e) {
    return e.name === "TimeoutError" ? o : null;
  }
}; // too busy to answer, it is there all the same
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
export const jeuDuKit = () => {
  const m = machine();
  return (
    m.kit.path ||
    (m.game.path && existsSync(join(m.game.path, "assembly_kit")) ? join(m.game.path, "assembly_kit") : null)
  );
};
/** the game and its kit on this computer. Asked often, looked for every five seconds at most */
let vu = null,
  vuA = 0;
export const machine = (neuf = false) => {
  if (neuf || !vu || Date.now() - vuA > 5000) {
    vu = trouve(lu.game);
    vuA = Date.now();
  }
  return vu;
};
/** the folder of the game shown by hand is kept in settings.json, every other line as it was ; an empty one gives the search back */
/** where CAIME is, when somebody keeps it elsewhere than its own installer */
export const caimeDit = () => lu.caime || "",
  retientCaime = (p) => {
    lu = { ...VIDE, ...lu, caime: p.replaceAll("\\", "/") };
    writeFileSync(F, JSON.stringify(lu, null, 2) + "\n");
  };
/** the two helpers, when somebody has them already, in a folder of their own */
export const outilsDits = () => ({
    atlas: lu.atlas || "",
    rpfm: lu.rpfm || "",
    blender: lu.blender ? dirname(lu.blender) : "",
  }),
  retientOutil = (k, p) => {
    lu = { ...VIDE, ...lu, [k]: (p && k === "blender" ? join(p, "blender.exe") : p).replaceAll("\\", "/") };
    writeFileSync(F, JSON.stringify(lu, null, 2) + "\n");
  },
  jeuDit = () => lu.game || "";
/** the window of Windows that shows folders, in front of the others. Gives the folder, or "" */
export const montreDossiers = (titre, quoi = "folder") =>
  new Promise((ok, non) => {
    if (process.platform !== "win32") return non(Error("Write the folder here instead"));
    const s =
      "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Application]::EnableVisualStyles(); $f = New-Object System.Windows.Forms.Form -Property @{TopMost=$true; ShowInTaskbar=$false; Opacity=0; StartPosition='CenterScreen'}; $f.Show(); $f.Activate(); [Console]::OutputEncoding = [Text.Encoding]::UTF8; " +
      (quoi === "picture"
        ? "$d = New-Object System.Windows.Forms.OpenFileDialog -Property @{Title=$env:CARTOGRAPHER_ASKS; Filter='Pictures|*.png;*.tif;*.tiff;*.jpg;*.jpeg'}; if ($d.ShowDialog($f) -eq 'OK') { [Console]::Write($d.FileName) }"
        : "$d = New-Object System.Windows.Forms.FolderBrowserDialog -Property @{Description=$env:CARTOGRAPHER_ASKS; ShowNewFolderButton=$true}; if ($d.ShowDialog($f) -eq 'OK') { [Console]::Write($d.SelectedPath) }");
    execFile(
      "powershell",
      ["-NoProfile", "-STA", "-Command", s],
      { encoding: "utf8", windowsHide: true, timeout: 6e5, env: { ...E, CARTOGRAPHER_ASKS: titre } },
      (e, o) => (e ? non(Error("Windows did not show its folders. Write the folder here instead")) : ok(o.trim())),
    );
  });
export const choisitJeu = (p) => {
  let g = "";
  if (String(p || "").trim()) {
    const r = dossierDuJeu(p);
    if (r.why) return r;
    g = r.path.replaceAll("\\", "/");
  }
  lu = { ...VIDE, ...lu, game: g };
  writeFileSync(F, JSON.stringify(lu, null, 2) + "\n");
  return machine(true);
};
/** what to tell someone when a program is not there */
export const manque = (n) =>
  `${NOMS[n][0]} was not found. It ${NOMS[n][1]}. ${lu[n] ? `settings.json says it is at ${lu[n]}: correct that line` : n === "blender" ? "Install it, or show its folder: Help, then Tools and folders" : `Install it, or write its path in settings.json, on the line "${n}"`}.`;
