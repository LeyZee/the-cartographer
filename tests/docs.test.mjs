// docs.test.mjs - a page that no longer says what the program does is refused, and says where.     node tests/docs.test.mjs
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { NUMBERED, facts, fill, numbered, reference, values, wrong } from "../tools/docs.mjs";

let bad = 0;
const ok = (n, v, d = "") => {
  if (!v) bad++;
  console.log(v ? "  ok  " : "FAILED", n, v ? "" : d);
};
const f = await facts();
const v = values(f);
const row = (t) =>
  `| <img src="images/tools/x.svg" alt="" width="36"> | **${t.name}** <kbd>${t.key}</kbd> | words | words |`;
const page = [
  `<!-- reread: ${f.version} -->`,
  `${v.Tools} tools in ${v.families} families, on the left of the window.`,
  ...f.tools.map(row),
  `Search some <!-- auto:objects -->${v.objects}<!-- /auto --> objects`,
  `Search some ${v.objects} objects`,
  "`node mcp.mjs help draw_river`",
].join("\n");
const news = `# Changes\n\n## ${f.version}\n\nWords.`;
const says = (p, c = news, r = reference(f)) => wrong(p, f, c, r).join("\n");
const river = f.tools.find((t) => t.id === "river");

ok(
  "the program is read",
  f.tools.length > 15 && f.actions.length > 60 && f.keys.length > 20 && f.objects > 1000,
  JSON.stringify([f.tools.length, f.actions.length, f.keys.length, f.objects]),
);
ok("a true page passes", says(page) === "", says(page));
ok("a tool left out", /River \(.\) is not in the tables/.test(says(page.replace(row(river) + "\n", ""))));
ok(
  "a key that changed, with its line",
  /README\.md:\d+: the key of River/.test(says(page.replace(row(river), row({ ...river, key: "%" })))),
);
ok("a tool that is gone", /no tool called Catapult/.test(says(page + "\n" + row({ name: "Catapult", key: "%" }))));
ok("a count of tools", /has \w+(-\w+)? tools/.test(says(page.replace(v.Tools + " tools", "Three tools"))));
ok("a count of objects", /offers/.test(says(page.replace(`some ${v.objects} objects`, "some 1,200 objects"))));
ok("an old value between marks", /two marks is old/.test(says(page.replace(`-->${v.objects}<`, "-->1<"))));
ok("which is put right by itself", fill(page.replace(`-->${v.objects}<`, "-->1<"), v) === page);
ok("a mark nobody knows", /auto:dragons is unknown/.test(says(page + "\n<!-- auto:dragons -->3<!-- /auto -->")));
ok("an action that is gone", /no action called fly/.test(says(page + "\nnode mcp.mjs help fly")));
ok("a file that is gone", /no file engine\/none\.py/.test(says(page + "\npython engine/none.py")));
ok(
  "a new version nobody reread",
  /not reread/.test(says(page.replace(/<!-- reread: \S+ -->/, "<!-- reread: 0.0.0 -->"))),
);
ok("a new version without its news", /nothing is written/.test(says(page, "# Changes")));
ok("an old reference", /REFERENCE\.md: old/.test(says(page, news, "old")));
// the big button said 0.4.0 on the day of 0.5.0 : a picture is a page too
for (const p of NUMBERED) {
  const t = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", p), "utf8");
  ok(p + ": it says this version", t.includes(f.version) && numbered(t, f.version) === t);
}
// every picture and every file a page points to is there, and every link inside the README finds its title
const HERE = join(dirname(fileURLToPath(import.meta.url)), "..");
for (const p of ["README.md", "CHANGELOG.md", "CONTRIBUTING.md", "FIRST-TASKS.md", "docs/REFERENCE.md"]) {
  const t = readFileSync(join(HERE, p), "utf8");
  const to = [...t.matchAll(/(?:src|href|srcset)="([^"#:]+)(?:#[^"]*)?"|\]\(([^)#:\s]+)(?:#[^)]*)?\)/g)].map((m) => m[1] || m[2]);
  const gone = [...new Set(to)].filter((f) => !existsSync(join(HERE, dirname(p), f)));
  ok(p + ": its pictures and files are there", !gone.length, gone.join(", "));
}
const readme = readFileSync(join(HERE, "README.md"), "utf8");
const names = new Set([...readme.matchAll(/<a name="([^"]+)"/g)].map((m) => m[1]));
for (const m of readme.matchAll(/^#+ (.+)$/gm))
  names.add(m[1].replace(/<[^>]*>/g, "").toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").trim().replaceAll(" ", "-"));
const lost = [...new Set([...readme.matchAll(/\]\(#([^)]+)\)|href="#([^"]+)"/g)].map((m) => m[1] || m[2]))].filter((n) => !names.has(n));
ok("the links inside the README", !lost.length, lost.join(", "));
ok("the forms to report a problem", existsSync(join(HERE, ".github", "ISSUE_TEMPLATE", "bug.yml")));
console.log(bad ? `${bad} FAILED` : "all good");
process.exit(bad ? 1 : 0);
