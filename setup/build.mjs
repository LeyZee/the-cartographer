// build.mjs - makes the setup, one file, from this folder alone. On Windows 10 or 11, nothing to install: the compiler is the one of the .NET Framework.
//   node setup/build.mjs <new folder> [--python <folder of Python 3.12, with numpy, pillow and zstandard>] [--node <node.exe>] [--titles]
// It writes there: The-Cartographer-Setup.exe, and what the automatic update reads (update.json, app-<version>.zip, runtime-<mark>.zip).
// Only free software goes in: Node.js (MIT), Python (PSF), numpy (BSD), pillow (MIT-CMU), zstandard (BSD), each with its licence. No file of the game.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url)),
  ROOT = join(HERE, ".."),
  A = process.argv.slice(2),
  after = (n) => (A.includes(n) ? A[A.indexOf(n) + 1] : null),
  OUT = A[0] && !A[0].startsWith("--") ? resolve(A[0]) : null,
  NAME = "The Cartographer",
  W = process.env.SystemRoot || "C:\\Windows",
  NET = join(W, "Microsoft.NET", "Framework64", "v4.0.30319");
const stop = (m) => {
  console.error(m);
  process.exit(1);
};
if (!OUT) stop("Say where: node setup/build.mjs <new folder>");
if (existsSync(OUT) && readdirSync(OUT).length) stop(`${OUT} already holds something: give a new folder`);
const run = (cmd, a, o = {}) => {
  const r = spawnSync(cmd, a, { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 26, ...o });
  if (r.error || r.status) stop(`${basename(cmd)} failed (${r.status}): ${r.error?.message || ""}\n${(r.stdout || "") + (r.stderr || "")}`);
  return r.stdout.trim();
};
const version = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;
if (!/^\d+\.\d+\.\d+$/.test(version)) stop(`package.json gives a strange version: ${version}`);
const news = JSON.parse(readFileSync(join(HERE, "news.json"), "utf8"));
if (!news[version]?.en?.length || news[version].en.length !== news[version].fr?.length)
  stop(`setup/news.json must say what version ${version} brings, in English and in French`);

const T = join(OUT, "making"),
  APP = join(T, "app"),
  RT = join(T, "runtime");
mkdirSync(T, { recursive: true });
// a copy of our own: the one of Node.js breaks on a folder with accents
const copy = (a, b, take = () => true) => {
  if (!take(a)) return;
  if (!statSync(a).isDirectory()) return copyFileSync(a, b);
  mkdirSync(b, { recursive: true });
  for (const n of readdirSync(a)) copy(join(a, n), join(b, n), take);
};
const files = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : [join(d, e.name)]));
const sum = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");
const weight = (d) => files(d).reduce((s, f) => s + statSync(f).size, 0);

// ---- the program that starts The Cartographer, then the same one with its luggage
const ico = readFileSync(join(ROOT, "app", "logo", "cartographer.ico")),
  pictures = [...Array(ico.readUInt16LE(4)).keys()].map((i) => {
    const e = 6 + i * 16;
    return { side: ico[e] || 256, data: ico.subarray(ico.readUInt32LE(e + 12), ico.readUInt32LE(e + 12) + ico.readUInt32LE(e + 8)) };
  }),
  logo = pictures.filter((p) => p.data.readUInt32BE(0) === 0x89504e47).sort((a, b) => b.side - a.side)[0];
if (!logo) stop("The icon holds no PNG");
writeFileSync(join(T, "logo.png"), logo.data);
// what Windows shows in the properties of each program, and what an antivirus reads first: who made it, and what it is
const says = (title, words) =>
  writeFileSync(
    join(T, "Version.cs"),
    Object.entries({
      Title: title,
      Description: words,
      Company: "LeyZee",
      Product: NAME,
      Copyright: "LeyZee and contributors, GPL-3.0. github.com/LeyZee/the-cartographer",
      Version: version + ".0",
      FileVersion: version + ".0",
      InformationalVersion: version,
    })
      .map(([k, v]) => `[assembly: System.Reflection.Assembly${k}("${v}")]\n`)
      .join(""),
  );
says(NAME, "The Cartographer, a map editor for Total War: WARHAMMER III");
const compile = (exe, luggage) =>
  run(join(NET, "csc.exe"), [
    "/nologo",
    "/target:winexe",
    "/platform:x64",
    "/optimize+",
    "/warn:3",
    "/nowarn:618",
    "/utf8output",
    "/codepage:65001",
    `/out:${exe}`,
    `/win32icon:${join(ROOT, "app", "logo", "cartographer.ico")}`,
    `/win32manifest:${join(HERE, "app.manifest")}`,
    ...["System.dll", "System.Core.dll", "System.Xaml.dll", "System.IO.Compression.dll", "System.Web.Extensions.dll", "Microsoft.CSharp.dll"].map((n) => `/reference:${join(NET, n)}`),
    ...["WindowsBase.dll", "PresentationCore.dll", "PresentationFramework.dll", "UIAutomationTypes.dll"].map((n) => `/reference:${join(NET, "WPF", n)}`),
    `/resource:${join(T, "logo.png")},logo.png`,
    `/resource:${join(ROOT, "app", "logo", "cartographer.ico")},icon.ico`,
    `/resource:${join(HERE, "titles.txt")},titles.txt`,
    `/resource:${join(ROOT, "LICENSE")},licence.txt`,
    ...luggage.map((f) => `/resource:${f},${basename(f)}`),
    ...["Setup.cs", "Place.cs", "Words.cs", "Map.cs"].map((n) => join(HERE, n)),
    join(T, "Version.cs"),
  ]);
const launcher = join(T, `${NAME}.exe`);
if (!existsSync(join(HERE, "titles.txt"))) writeFileSync(join(HERE, "titles.txt"), "");
let said = compile(launcher, []);
if (said) console.log(said);
if (A.includes("--titles")) {
  // the titles are drawn once, on a computer that has the font ; the drawing is kept in the repository
  const r = spawnSync(launcher, [`/outlines=${join(HERE, "titles.txt")}`]);
  if (r.status) stop("The font of the titles, Old English Text MT, is not on this computer");
  compile(launcher, []);
  console.log("Titles drawn");
}
if (A.includes("--look")) {
  console.log(launcher);
  process.exit(0);
}

// ---- the tool : what one draws with, without its tests nor its workshop
const LEFT = new Set([".git", ".github", "maps", "settings.json", "tests", "images", "setup", "node_modules", "requirements.txt", `${NAME}.cmd`, ".gitignore", "docs.mjs", "shields.mjs", "FIRST-TASKS.md", "CONTRIBUTING.md"]);
for (const n of readdirSync(ROOT))
  if (!LEFT.has(n)) copy(join(ROOT, n), join(APP, n), (f) => !/__pycache__/.test(f));
mkdirSync(join(APP, "setup"));
copy(join(HERE, "news.json"), join(APP, "setup", "news.json"));
copy(launcher, join(APP, "setup", `${NAME}.exe`));
copy(join(HERE, "start.cmd"), join(APP, `Start ${NAME}.cmd`));

// ---- Node.js and Python, as their authors publish them
const node = after("--node") || process.execPath,
  python = after("--python") || run("python", ["-c", "import sys; print(sys.base_prefix)"]),
  site = after("--site") || join(python, "Lib", "site-packages");
mkdirSync(join(RT, "node"), { recursive: true });
copy(node, join(RT, "node", "node.exe"));
const P = join(RT, "python"),
  refuse = /__pycache__|\.pdb$|[\\/](tests?|idlelib|tkinter|turtledemo|ensurepip|lib2to3|venv|pydoc_data)([\\/]|$)|site-packages|turtle\.py$/i;
mkdirSync(P);
for (const n of ["python.exe", "python3.dll", "python312.dll", "vcruntime140.dll", "vcruntime140_1.dll", "LICENSE.txt"])
  if (existsSync(join(python, n))) copy(join(python, n), join(P, n));
  else if (n !== "vcruntime140_1.dll") stop(`${n} is not in ${python}: Python 3.12 for Windows is needed`);
copy(join(python, "Lib"), join(P, "Lib"), (f) => !refuse.test(relative(python, f)));
copy(join(python, "DLLs"), join(P, "DLLs"), (f) => !/_test|_ctypes_test|tcl|tk86|_tkinter|_msi|winsound|\.ico$|\.cat$/i.test(basename(f)));
const S = join(P, "Lib", "site-packages");
mkdirSync(S);
for (const n of readdirSync(site))
  if (/^(numpy|numpy\.libs|PIL|zstandard)$/.test(n) || /^(numpy|pillow|zstandard)-.*\.dist-info$/i.test(n))
    copy(join(site, n), join(S, n), (f) => !/__pycache__|[\\/]tests?([\\/]|$)|\.lib$|\.a$/i.test(relative(site, f)));
writeFileSync(join(P, "python312._pth"), "Lib\nDLLs\nLib\\site-packages\n"); // it never looks at another Python of this computer
for (const n of ["numpy", "pillow", "zstandard"])
  if (!readdirSync(S).some((d) => d.toLowerCase().startsWith(n + "-"))) stop(`The module ${n} is not in ${site}: python -m pip install -r requirements.txt`);
const licence = [dirname(node), join(dirname(node), "..")].map((d) => join(d, "LICENSE")).find(existsSync) || after("--node-licence");
if (!licence) stop("The licence of Node.js was not found beside node.exe: give it with --node-licence");
copy(licence, join(RT, "node", "LICENSE"));
const ran = run(join(P, "python.exe"), ["-I", "-B", "-c", "import numpy, PIL.Image, zstandard, json, lzma, zipfile, ctypes; print(numpy.__version__)"]);

const mark = createHash("sha256");
for (const f of files(RT).sort()) mark.update(relative(RT, f) + sum(f));
const runtime = mark.digest("hex").slice(0, 12);

// ---- the luggage
const zip = (from, to) => run(join(W, "System32", "tar.exe"), ["-a", "-c", "-f", to, "-C", from, ...readdirSync(from)]);
zip(APP, join(T, "app.zip"));
zip(RT, join(T, "runtime.zip"));
const label = {
  version,
  runtime,
  bytes: weight(APP) + weight(RT),
  app_sha256: sum(join(T, "app.zip")),
  runtime_sha256: sum(join(T, "runtime.zip")),
};
writeFileSync(join(T, "luggage.json"), JSON.stringify(label));
const exe = join(OUT, "The-Cartographer-Setup.exe");
says(`${NAME} Setup`, "Installs The Cartographer, a map editor for Total War: WARHAMMER III");
said = compile(exe, ["luggage.json", "app.zip", "runtime.zip"].map((n) => join(T, n)));
if (said) console.log(said);
copy(join(T, "app.zip"), join(OUT, `app-${version}.zip`));
copy(join(T, "runtime.zip"), join(OUT, `runtime-${runtime}.zip`));
// ---- the same tool without any program of ours, for whoever has an antivirus that takes the setup away: one extracts it, and opens it
const BARE = join(T, "bare", NAME);
copy(APP, join(BARE, "app"), (f) => !f.endsWith(".exe"));
copy(RT, join(BARE, "runtime"));
writeFileSync(join(BARE, "app", "portable.json"), "{}\n");
writeFileSync(join(BARE, `${NAME}.cmd`), `@echo off\r\ncall "%~dp0app\\Start ${NAME}.cmd"\r\n`);
writeFileSync(
  join(BARE, "READ ME FIRST.txt"),
  [
    `${NAME} ${version}, without an installer`,
    "",
    "1. If you read this inside the ZIP: close it, right-click the ZIP, choose Extract All, and open the new folder.",
    `2. Double-click "${NAME}" (the file with two small wheels). A black window goes down to the taskbar: leave it there.`,
    "",
    "It finds the maps you drew with the installed version, if you had one. It does not update itself: take the new ZIP when there is one.",
    "Nothing here needs an administrator. To remove it, delete this folder.",
    "",
    "Questions: https://github.com/LeyZee/the-cartographer/issues",
    "",
  ].join("\r\n"),
);
zip(join(T, "bare"), join(OUT, `The-Cartographer-${version}-without-installer.zip`));
writeFileSync(join(OUT, "update.json"), JSON.stringify({ ...label, app_file: `app-${version}.zip`, runtime_file: `runtime-${runtime}.zip` }, null, 2) + "\n");
const made = readdirSync(OUT).filter((n) => n !== "making");
writeFileSync(join(OUT, "SHA256SUMS.txt"), made.map((n) => `${sum(join(OUT, n))}  ${n}`).join("\n") + "\n");
rmSync(T, { recursive: true, force: true });
const mb = (n) => (n / 1e6).toFixed(1) + " MB";
console.log(`The Cartographer ${version}, Python with numpy ${ran}, runtime ${runtime}\n` + made.map((n) => `  ${n}  ${mb(statSync(join(OUT, n)).size)}`).join("\n") + `\n  once installed: ${mb(label.bytes)}`);
