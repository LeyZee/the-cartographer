// needs.mjs - what "Play my map" needs on this computer, and what is there : the game, its kit, CAIME, two helpers, some free memory. It only reads.
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { freemem } from "node:os";
import { join } from "node:path";
import { trouve } from "./trouve-jeu.mjs";
export const WANTED = { caime: "1.3.0", atlas: "1.2.1", rpfm: "5.3.0", memory: 14.5 * 2 ** 30, size: 365 * 2 ** 20 };
/** the free memory under which our own trials began to crawl ; the page warns, and never forbids */
const nombre = (v) =>
  String(v || "")
    .match(/\d+/g)
    ?.slice(0, 3)
    .map(Number) || [];
export const assez = (a, b) => {
  const x = nombre(a),
    y = nombre(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return x.length > 0;
};
/** what Windows answers slowly, asked once for whoever asks at the same moment. The page of a trip is drawn again every second, and each time the list of the programs held everything for a second (31.12.2026) */
export const together = (f, duree = 3000, now = Date.now) => {
  let v,
    fin = -Infinity;
  return (...a) => {
    if (now() - fin > duree) {
      v = f(...a);
      fin = now();
    }
    return v;
  };
};
const VRAI = {
  existe: existsSync,
  liste: (d) => {
    try {
      return readdirSync(d);
    } catch {
      return [];
    }
  },
  lit: (f) => {
    try {
      return readFileSync(f, "utf8");
    } catch {
      return "";
    }
  },
  env: process.env,
  libre: freemem,
  taches: together(() =>
    process.platform === "win32"
      ? spawnSync("tasklist", ["/fo", "csv", "/nh"], { encoding: "utf8", windowsHide: true, timeout: 8000 }).stdout ||
        ""
      : "",
  ),
  jeu: trouve,
  version: (f) =>
    process.platform === "win32"
      ? spawnSync(
          "powershell",
          ["-NoProfile", "-Command", "(Get-Item -LiteralPath $env:CARTOGRAPHER_ASKS).VersionInfo.FileVersion"],
          { encoding: "utf8", windowsHide: true, timeout: 15000, env: { ...process.env, CARTOGRAPHER_ASKS: f } },
        ).stdout?.match(/\d+(\.\d+)+/)?.[0] || null
      : null,
};
/** CAIME, where its own installer puts it, or in the folder someone showed. The installer writes the version beside the program */
export function caime(dit = "", M = VRAI, aides = "") {
  const la = M.env.LOCALAPPDATA ? join(M.env.LOCALAPPDATA, "CampaignMapToolkit") : null;
  const voisins = aides
    ? M.liste(aides)
        .filter((n) => /^caime-/i.test(n))
        .sort((a, b) => (assez(a, b) ? -1 : 1))
        .map((n) => join(aides, n))
    : []; // or beside the two helpers
  for (const d of [dit, dit && join(dit, "current"), la && join(la, "current"), la, ...voisins].filter(Boolean)) {
    const exe = join(d, "CAIME.exe");
    if (!M.existe(exe)) continue;
    const v = M.lit(join(d, "sq.version")).match(/<version>([^<]+)/i)?.[1] || null;
    return { state: !v || assez(v, WANTED.caime) ? "ready" : "old", version: v || "unknown", path: exe };
  }
  return { state: "missing" };
}
/** the tools a person may keep where they like : the program that proves the folder is the right one */
export const TOOLS = {
  caime: { name: "CAIME", exe: "CAIME.exe" },
  atlas: { name: "AtlasWH3", exe: "AtlasWH3.Cli.exe" },
  rpfm: { name: "RPFM", exe: "rpfm_server.exe" },
  blender: { name: "Blender", exe: "blender.exe" },
};
/** a folder shown by hand : the one that truly holds the program, itself or one just inside. Throws what is wrong with it, in words */
export function shown(k, dit, M = VRAI) {
  const T = TOOLS[k];
  if (!T) throw Error("Nothing called that to look for");
  const d = String(dit || "")
    .trim()
    .replace(/^"|"$/g, "")
    .replace(/[\\/][^\\/]+\.exe$/i, "")
    .replace(/(?<=[^:])[\\/]+$/, "");
  if (!d) throw Error("Which folder?");
  const la = [
    d,
    join(d, "current"),
    ...M.liste(d)
      .slice(0, 60)
      .map((n) => join(d, n)),
  ].find((q) => M.existe(join(q, T.exe)));
  if (!la)
    throw Error(
      k === "rpfm" && (M.existe(join(d, "rpfm_ui.exe")) || M.existe(join(d, "rpfm_cli.exe")))
        ? "This RPFM is older than 5.3, and we need 5.3 or later."
        : `${T.exe} is not in this folder.`,
    );
  const v = k === "caime" ? caime(d, M).version : k === "rpfm" ? M.version?.(join(la, T.exe)) || null : null;
  if (v && v !== "unknown" && !assez(v, WANTED[k]))
    throw Error(`This ${T.name} is version ${v}, and we need ${WANTED[k].replace(/\.0$/, "")} or later.`);
  return k === "caime" && la === join(d, "current") ? d : la;
}
/** the two helpers live in our own folder, each in one that bears its version : AtlasWH3-1.2.1, rpfm-v5.3.0. Those somebody showed come first */
export function helpers(dossier, M = VRAI, mien = {}) {
  const un = (debut, exe, veut) =>
      M.liste(dossier)
        .filter(
          (n) =>
            n.toLowerCase().startsWith(debut) && assez(n.slice(debut.length), veut) && M.existe(join(dossier, n, exe)),
        )
        .sort((a, b) => (assez(a, b) ? -1 : 1))
        .map((n) => join(dossier, n, exe))[0] || null,
    dit = (k) => (mien[k] && M.existe(join(mien[k], TOOLS[k].exe)) ? join(mien[k], TOOLS[k].exe) : null);
  const atlas = dit("atlas") || un("atlaswh3-", "AtlasWH3.Cli.exe", WANTED.atlas),
    rpfm = dit("rpfm") || un("rpfm-", "rpfm_server.exe", WANTED.rpfm);
  return {
    state: atlas && rpfm ? "ready" : "missing",
    atlas,
    rpfm,
    size: atlas || rpfm ? SOURCES[atlas ? 1 : 0].size : WANTED.size,
    lacks: [atlas ? 0 : "AtlasWH3", rpfm ? 0 : "RPFM"].filter(Boolean),
  };
}
const NOMS = {
    msedge: "Edge",
    chrome: "Chrome",
    firefox: "Firefox",
    vmmemwsl: "Docker or WSL",
    vmmem: "a virtual machine",
    code: "VS Code",
    steamwebhelper: "Steam",
    discord: "Discord",
    blender: "Blender",
  },
  NOUS = /^(node|system|registry|svchost|dwm|explorer|msmpeng|memory compression|secure system|warhammer3)$/;
/** the free memory, and the three programs that hold the most, added up by name. Windows itself is left out : nobody can close it. On the way to the game, only the number : the page does not name them then */
export function memory(M = VRAI, enRoute = false) {
  const free = M.libre(),
    P = {};
  if (free < WANTED.memory && !enRoute)
    for (const l of M.taches().split(/\r?\n/)) {
      const q = l.match(/^"([^"]+)","\d+","[^"]*","\d+","([^"]+)"/);
      if (!q) continue;
      const n = q[1].replace(/\.exe$/i, ""),
        k = n.toLowerCase();
      if (NOUS.test(k)) continue;
      const nom = NOMS[k] || n;
      P[nom] = (P[nom] || 0) + +q[2].replace(/\D/g, "") * 1024;
    }
  return {
    free,
    wanted: WANTED.memory,
    top: Object.entries(P)
      .map(([name, size]) => ({ name, size }))
      .filter((q) => q.size > 5e8)
      .sort((a, b) => b.size - a.size)
      .slice(0, 3),
  };
}
export const needsOf = (o = {}, M = VRAI, enRoute = false) => {
  const j = M.jeu(o.game || "");
  return {
    game: j.game,
    kit: j.kit,
    caime: caime(o.caime, M, o.helpers || ""),
    helpers: helpers(o.helpers || "", M, o),
    memory: memory(M, enRoute),
  };
};
/** where the two helpers come from : the page of their own authors, and the seal that each file must bear. Both are MIT */
export const SOURCES = [
  {
    dossier: "AtlasWH3-1.2.1",
    exe: "AtlasWH3.Cli.exe",
    size: 69817472,
    url: "https://github.com/robert-d-schultz/AtlasWH3/releases/download/v1.2.1/AtlasWH3-1.2.1.zip",
    sha256: "1575808d351660fa596179af14360490c6b6da1065d20073a66855e1d7b32abd",
  },
  {
    dossier: "rpfm-v5.3.4",
    exe: "rpfm_server.exe",
    size: 311929233,
    url: "https://github.com/Frodo45127/rpfm/releases/download/v5.3.4/rpfm-v5.3.4-x86_64-pc-windows-msvc.zip",
    sha256: "a996fe3c5499aac3e36e08968d915ede490c98ec6a7ff02f0870e65d50a2730a",
  },
];
/** fetches what is missing among them, checks each file against its seal, and unpacks it in its own folder. dit(0..100). A file that does not bear its seal is thrown away, and nothing of it is opened */
export async function fetchHelpers(dossier, dit = () => {}, S = SOURCES, prends = fetch, sans = []) {
  const M = S.filter((q) => !sans.includes(q.exe) && !existsSync(join(dossier, q.dossier, q.exe))),
    total = M.reduce((s, q) => s + q.size, 0) || 1;
  let fait = 0;
  mkdirSync(dossier, { recursive: true });
  for (const q of M) {
    const zip = join(dossier, q.dossier + ".zip.part"),
      tmp = join(dossier, q.dossier + ".new"),
      h = createHash("sha256");
    let r;
    try {
      r = await prends(q.url);
    } catch {
      throw Error("GitHub does not answer. Look at your connection, then try again.");
    }
    if (!r.ok || !r.body) throw Error(`GitHub answers ${r.status} for ${q.dossier}. Try again later.`);
    rmSync(zip, { force: true });
    try {
      const f = openSync(zip, "w");
      try {
        for await (const b of r.body) {
          h.update(b);
          writeSync(f, b);
          fait += b.length;
          dit(Math.min(99, Math.floor((100 * fait) / total)));
        }
      } finally {
        closeSync(f);
      }
      if (h.digest("hex") !== q.sha256)
        throw Error(`${q.dossier} did not arrive whole, so we threw it away. Try again.`);
      rmSync(tmp, { recursive: true, force: true });
      mkdirSync(tmp);
      const x = spawnSync(
        process.platform === "win32" ? join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe") : "unzip",
        process.platform === "win32"
          ? ["-xf", zip, "--exclude", "*.pdb", "-C", tmp]
          : ["-qo", zip, "-d", tmp, "-x", "*.pdb"],
        { windowsHide: true, encoding: "utf8", timeout: 6e5 },
      );
      if (x.status || !existsSync(join(tmp, q.exe)))
        throw Error(
          `${q.dossier} could not be unpacked: ${(x.stderr || "").trim().split("\n").pop() || "its program is not inside"}.`,
        );
      rmSync(join(dossier, q.dossier), { recursive: true, force: true });
      renameSync(tmp, join(dossier, q.dossier));
    } finally {
      rmSync(zip, { force: true });
      rmSync(tmp, { recursive: true, force: true });
    }
  }
  dit(100);
  return helpers(dossier);
}
