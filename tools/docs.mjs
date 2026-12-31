// docs.mjs - the documentation follows the program : what the code knows is written from the code, and the page is refused when it says something else.
// node tools/docs.mjs            writes docs/REFERENCE.md, and the values between <!-- auto:name --> and <!-- /auto --> in README.md
// node tools/docs.mjs --check    writes nothing ; says every line that no longer matches the program, and ends with 1
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = async (f) => (await readFile(join(HERE, f), "utf8")).replaceAll("\r\n", "\n");
const WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
];
const TEENS = ["thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
const words = (n) => WORDS[n] || TEENS[n - 13] || (n < 30 ? "twenty-" + WORDS[n - 20] : String(n));
const thousands = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
const text = (s) => JSON.parse(`"${s}"`);

/** everything the program knows about itself */
export async function facts() {
  const ui = await read("app/interface.js");
  const size = await read("app/taille.js");
  const names = JSON.parse(`[${ui.match(/\bNOMT0 = \[([^\]]*)\]/)[1].replace(/,\s*$/, "")}]`);
  const list = ui.slice(ui.indexOf("const OUTILS = ["));
  const one =
    /\{\s*id: "(\w+)",\s*f: "(\w+)",\s*n: "((?:[^"\\]|\\.)*)",\s*t: "((?:[^"\\]|\\.)*)",\s*(?:a: "((?:[^"\\]|\\.)*)")?/g;
  const tools = [...list.matchAll(one)].map((m, i) => ({
    id: m[1],
    family: m[2],
    name: text(m[4]),
    does: text(m[5] || m[3]),
    key: names[i],
  }));
  if (tools.length !== names.length) throw Error(`${tools.length} tools, but ${names.length} keys`);
  const families = Object.fromEntries(
    [...ui.match(/const FAMILLES = \{([^}]*)\}/)[1].matchAll(/(\w+): "([^"]*)"/g)].map((m) => [m[1], m[2]]),
  );
  const help = ui.slice(ui.indexOf("function aide()"));
  const from = help.search(/\bK = \[/) + 4;
  const rows = help.slice(from, help.indexOf("];", from) + 1);
  // in the window a gesture of the mouse begins with ~ ; here everything becomes one short text
  const written = (caps) =>
    caps
      .map((c) => c.replace(/^~/, ""))
      .reduce((s, c, i, L) => s + (/^(Ctrl|Shift|Space)$/.test(L[i - 1]) ? " + " : ", ") + c)
      .replace(", \u2026, ", " to ");
  const keys = new Function("a", "clef", `return ${rows}`)(
    (k) => k,
    (_, k) => k,
  ).flatMap(([, , lines]) => lines.map(([does, caps]) => [does, written(caps)]));
  const r = spawnSync(process.execPath, [join(HERE, "mcp.mjs"), "tools"], { encoding: "utf8" });
  const actions = [...r.stdout.matchAll(/^\s*([a-z][a-z_]+)\s{2,}(.+)$/gm)].map((m) => ({
    name: m[1],
    does: m[2].trim(),
  }));
  if (!actions.length) throw Error("mcp.mjs tools gave no list");
  const { objects } = JSON.parse(await read("docs/counted.json"));
  const side = (n) => +size.match(new RegExp(`\\b${n} = (\\d+)`))[1];
  return {
    version: JSON.parse(await read("package.json")).version,
    tools,
    families,
    keys,
    actions,
    objects,
    largest: [side("COTE"), side("HAUT")],
  };
}

/** the values a page can ask for, between two marks */
export const values = (f) => ({
  version: f.version,
  tools: words(f.tools.length),
  Tools: words(f.tools.length).replace(/^./, (c) => c.toUpperCase()),
  families: words(new Set(f.tools.map((t) => t.family)).size),
  actions: String(f.actions.length),
  objects: thousands(Math.round(f.objects / 100) * 100),
  largest: f.largest.map(thousands).join(" × "),
});

const cell = (s) => s.replaceAll("|", "\\|").replaceAll("\n", " ");
export function reference(f) {
  const out = [
    "# Reference",
    "",
    "<!-- Written by tools/docs.mjs from the program itself. Do not edit: your change would be lost at the next version. -->",
    "",
    `Version ${f.version}. This page is written from the program, so it always says what this version does.`,
    "",
    "## Tools",
    "",
    "| Family | Tool | Key | What it does |",
    "|---|---|---|---|",
    ...f.tools.map((t) => `| ${f.families[t.family]} | **${t.name}** | \`${t.key}\` | ${cell(t.does)} |`),
    "",
    "## Keys and gestures",
    "",
    "| To do this | Use |",
    "|---|---|",
    ...f.keys.map(([a, k]) => `| ${cell(a)} | ${cell(k)} |`),
    "",
    `## The ${f.actions.length} actions an AI or a script can call`,
    "",
    "`node mcp.mjs help draw_river` gives the parameters of one of them.",
    "",
    "| Action | What it does |",
    "|---|---|",
    ...f.actions.map((a) => `| \`${a.name}\` | ${cell(a.does)} |`),
    "",
    "## Sizes",
    "",
    `The largest map is ${f.largest.map(thousands).join(" × ")} hexes.`,
    "",
  ];
  return out.join("\n");
}

const MARK = /<!-- auto:(\w+) -->([^]*?)<!-- \/auto -->/g;
export const fill = (page, v) =>
  page.replace(MARK, (all, k) => (k in v ? `<!-- auto:${k} -->${v[k]}<!-- /auto -->` : all));

/** the number of the version on the big button and in the example of a report : at 0.5.0, the button still said 0.4.0 */
export const numbered = (s, version) => s.replace(/((?:[Tt]rial version|placeholder: The Cartographer) )\d+\.\d+\.\d+/g, `$1${version}`);
export const NUMBERED = ["README.md", "images/download.svg", ".github/ISSUE_TEMPLATE/bug.yml"];

/** what a page says that the program does not */
export function wrong(page, f, changes, ref) {
  const v = values(f);
  const L = [];
  const lines = page.split("\n");
  const at = (i) => `README.md:${i + 1}: `;
  for (const [, k] of page.matchAll(MARK))
    if (!(k in v)) L.push(`README.md: the mark auto:${k} is unknown. Known: ${Object.keys(v).join(", ")}`);
  if (fill(page, v) !== page) L.push("README.md: a value between two marks is old. Run: node tools/docs.mjs");
  const said = new Map();
  lines.forEach((l, i) => {
    const m = l.match(/images\/tools\/.*\*\*(.+?)\*\* <kbd>(.+?)<\/kbd>/);
    if (m) said.set(m[1], [m[2], i]);
    const plain = l.replace(/<!--.*?-->/g, "");
    const n = plain.match(/^(\S+) tools in (\S+) families/);
    if (n && (n[1] !== v.Tools || n[2] !== v.families))
      L.push(at(i) + `"${n[0]}", but the program has ${v.tools} tools in ${v.families} families`);
    for (const o of plain.matchAll(/(\d,\d{3}) objects/g))
      if (o[1] !== v.objects) L.push(at(i) + `"${o[0]}", but the program offers ${v.objects}`);
    for (const c of plain.matchAll(/node mcp\.mjs help (\w+)/g))
      if (!f.actions.some((a) => a.name === c[1])) L.push(at(i) + `there is no action called ${c[1]}`);
    for (const c of plain.matchAll(/(?:node|python) ((?:[\w-]+\/)*[\w-]+\.(?:mjs|py))/g))
      if (!existsSync(join(HERE, c[1]))) L.push(at(i) + `there is no file ${c[1]}`);
  });
  for (const t of f.tools) {
    const q = said.get(t.name);
    if (!q) L.push(`README.md: the tool ${t.name} (${t.key}) is not in the tables`);
    else if (q[0] !== t.key) L.push(at(q[1]) + `the key of ${t.name} is ${t.key}, not ${q[0]}`);
    said.delete(t.name);
  }
  for (const [n, [, i]] of said) L.push(at(i) + `there is no tool called ${n}`);
  if (page.match(/<!-- reread: (\S+) -->/)?.[1] !== f.version)
    L.push(
      `README.md: not reread for version ${f.version}. Read what works, the limits and the roadmap, then write <!-- reread: ${f.version} -->`,
    );
  if (!changes.split("\n").some((l) => l.startsWith(`## ${f.version}`)))
    L.push(`CHANGELOG.md: nothing is written for version ${f.version}`);
  if (ref !== reference(f)) L.push("docs/REFERENCE.md: old. Run: node tools/docs.mjs");
  return L;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = await facts();
  if (!process.argv.includes("--check")) {
    await mkdir(join(HERE, "docs"), { recursive: true });
    await writeFile(join(HERE, "docs", "REFERENCE.md"), reference(f));
    const page = await read("README.md");
    const next = fill(page, values(f));
    if (next !== page) await writeFile(join(HERE, "README.md"), next);
    for (const p of NUMBERED) {
      const s = await readFile(join(HERE, p), "utf8");
      if (numbered(s, f.version) !== s) await writeFile(join(HERE, p), numbered(s, f.version));
    }
  }
  const old = await read("docs/REFERENCE.md").catch(() => "");
  const L = wrong(await read("README.md"), f, await read("CHANGELOG.md").catch(() => ""), old);
  for (const p of NUMBERED)
    if (numbered(await read(p), f.version) !== (await read(p))) L.push(`${p}: the version written there is old. Run: node tools/docs.mjs`);
  console.log(L.length ? L.join("\n") : `The documentation says what version ${f.version} does`);
  process.exit(L.length ? 1 : 0);
}
