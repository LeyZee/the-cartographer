// maps.test.mjs - what one does with a map from outside it : rename, copy, take off the list, have it back. Nothing is ever erased.     node tests/maps.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { cp, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { balaie } from "../server/fermer.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, v ? "" : typeof d === "string" ? d : JSON.stringify(d));
  },
  IM = process.argv[2],
  T = realpathSync(mkdtempSync(join(tmpdir(), "cartographe-copie-"))),
  D = join(T, "table"),
  DOC = join(T, "Documents"),
  PORT = 4585,
  U = `http://127.0.0.1:${PORT}`;
await mkdir(join(D, "example"), { recursive: true });
await mkdir(DOC);
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
    stdio: ["ignore", "ignore", "inherit"],
    env: { ...process.env, CARTOGRAPHE_CARTES: D, CARTOGRAPHE_DOCUMENTS: DOC, CARTOGRAPHE_TABLE_ESSAI: "1" },
  }),
  P = (a, b) =>
    fetch(U + a, { method: "POST", headers: { "x-cartographe": "1" }, body: JSON.stringify(b) }).then((r) => r.json()),
  M = (b) => P("/api/map", b),
  L = () => fetch(U + "/api/cartes").then((r) => r.json());
let N;
try {
  await debout(U);
  let r = await P("/api/nouvelle", {
    source: "new",
    name: "vale",
    title: "The Vale",
    width: 60,
    height: 60,
    start: "land",
    look: "example",
    folder: "auto",
  });
  ok("a map is made in a folder of its own", r.ok, r);
  await P("/api/carte/vale/op", { op: { op: "shape", points: [[20, 20]], radius: 4, amount: 2 }, by: "you" });
  r = await M({ name: "vale", do: "rename", title: 'Vale of "Ash"' });
  let l = await L(),
    v = l.find((m) => m.name === "vale");
  ok(
    "renamed, in the list and on its paper",
    r.title === "Vale of Ash" &&
      v.title === "Vale of Ash" &&
      readdirSync(v.folder).includes("Vale of Ash.cartographer") &&
      !readdirSync(v.folder).includes("The Vale.cartographer"),
    [r, v.folder, readdirSync(v.folder)],
  );
  ok("a map without a name is refused", /name/.test((await M({ name: "vale", do: "rename", title: "  " })).error));
  r = await M({ name: "vale", do: "copy" });
  l = await L();
  const c = l.find((m) => m.name === r.name);
  ok(
    "copied, with its gestures, in another folder",
    c?.title === "Vale of Ash, copy" &&
      c.gestures === 1 &&
      c.folder !== v.folder &&
      existsSync(join(c.folder, "Map", "journal.json")),
    [r, c],
  );
  const r2 = await M({ name: r.name, do: "copy" });
  ok("a copy of a copy has a short name", r2.title === "Vale of Ash, copy 2", r2);
  await P(`/api/carte/${r.name}/op`, { op: { op: "shape", points: [[30, 30]], radius: 4, amount: 2 }, by: "you" });
  l = await L();
  ok(
    "the first one does not follow",
    l.find((m) => m.name === "vale").gestures === 1 && l.find((m) => m.name === r.name).gestures === 2,
  );
  const o = await M({ name: r.name, do: "off" });
  l = await L();
  ok(
    "off the list, and its folder is whole",
    o.ok &&
      !l.some((m) => m.name === r.name) &&
      existsSync(join(o.folder, "Map", "base", "scene.json")) &&
      existsSync(join(o.folder, "Map", "journal.json")),
    o,
  );
  const b = await P("/api/adopte", { path: o.folder });
  l = await L();
  ok("shown again, it is back with all its gestures", b.name && l.find((m) => m.name === b.name)?.gestures === 2, b);
  await cp(join(D, "example"), join(D, "old-one"), { recursive: true });
  const q = await M({ name: "old-one", do: "off" });
  ok(
    "one that lived in the table goes to the folder of maps, whole",
    q.ok &&
      q.folder.startsWith(DOC) &&
      existsSync(join(q.folder, "Map", "base", "scene.json")) &&
      !existsSync(join(D, "old-one")),
    q,
  );
  ok("the example stays", /example stays/.test((await M({ name: "example", do: "off" })).error));
  ok(
    "a map that does not exist, or a name made to go elsewhere",
    (await M({ name: "../table", do: "off" })).error && (await M({ name: "nowhere", do: "copy" })).error,
  );
  N = await navigateur(U + "/home.html", 1366, 768);
  const { ev } = N,
    clic = (x) => ev(`document.querySelector(${JSON.stringify(x)}).click()`),
    jusqua = async (f) => {
      for (let i = 0; i < 60; i++) {
        if (await f()) return true;
        await attend(150);
      }
      return false;
    };
  await jusqua(() => ev(`document.querySelectorAll(".points3").length > 1`));
  ok("each map has its button", (await ev(`document.querySelectorAll(".points3").length`)) >= 3);
  await clic("#derniere .points3");
  await attend(400);
  ok(
    "the page says what one can do",
    await ev(`document.querySelectorAll(".carte1 li").length === 3 && !!document.querySelector(".carte1 input")`),
  );
  if (IM) await N.photo(join(IM, "map-actions.png"));
  await ev(
    `(()=>{const i=document.querySelector(".carte1 input");i.value="The Last Vale";document.querySelector(".carte1 .ici .fin").click()})()`,
  );
  ok(
    "renamed from the page",
    await jusqua(() =>
      ev(
        `document.querySelector("#derniere b").textContent === "The Last Vale" && !document.querySelector("#boite").open`,
      ),
    ),
    await ev(`document.querySelector("#derniere").innerText`),
  );
  if (IM) await N.photo(join(IM, "home.png"));
  await clic("#version .lien");
  await attend(500);
  ok("no odd word in it", !/null|undefined/.test(await ev(`document.querySelector(".version").innerText`)));
  ok(
    "a map without a picture shows a small drawing",
    await ev(
      `[...document.querySelectorAll(".sansimage")].every(d=>{const a=d.getBoundingClientRect(),b=d.querySelector("svg").getBoundingClientRect();return b.height<=a.height&&b.width<=a.width*.6})`,
    ),
  );
  ok(
    "the first page says which version this is",
    await ev(`/The Cartographer\\s*\\d/.test(document.querySelector(".version h2").innerText)`),
  );
  if (IM) await N.photo(join(IM, "version.png"));
  ok("nothing went wrong in the window", !N.erreurs.length, N.erreurs.join(" | ").slice(0, 300));
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await N?.ferme();
  s.kill();
  await attend(300);
  await balaie(T);
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
