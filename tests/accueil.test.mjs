// accueil.test.mjs - the first page, pressed like a person would.     node tests/accueil.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, rename, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
const IM = process.argv[2],
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = 4537,
  U = `http://127.0.0.1:${PORT}`;
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
let N,
  rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, d);
};
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
    stdio: "inherit",
  }),
  poste = (a, b) =>
    fetch(U + a, { method: "POST", headers: { "x-cartographe": "1" }, body: JSON.stringify(b) }).then((r) => r.json());
try {
  await debout(U);
  const m = await fetch(U + "/api/machine").then((r) => r.json());
  ok("the computer is described", !!m.game?.state && !!m.kit?.state, `${m.game.state}, ${m.kit.state}`);
  ok(
    "a wrong folder is refused with what to do, and nothing is written",
    /Warhammer3\.exe/.test((await poste("/api/machine", { game: ICI })).error || ""),
  );
  N = await navigateur(U + "/home.html");
  const { ev, clic, photo } = N,
    P = (n) => IM && photo(join(IM, n + ".png")),
    voit = async (q, ms = 20000) => {
      for (const t = Date.now(); Date.now() - t < ms;) {
        if (await ev(q).catch(() => 0)) return true;
        await attend(100);
      }
      return false;
    },
    bouton = (t) =>
      ev(
        `(()=>{const b=[...document.querySelectorAll("button,a")].find(b=>b.innerText.includes(${JSON.stringify(t)}));if(!b)return 0;b.click();return 1})()`,
      ),
    PRET = `document.documentElement.dataset.pret==="1"`;
  await voit(PRET);
  await attend(400);
  ok(
    "alone, the example is the one on show",
    await ev(`/Example/.test(document.querySelector("#derniere").innerText)`),
  );
  await P("accueil-1");
  ok("one red button only", (await ev(`document.querySelectorAll(".gros").length`)) === 1);
  ok(
    "each language has its flag and its name",
    await ev(
      `[...document.querySelectorAll("#parler button")].every(b=>b.querySelector("svg.drapeau")&&b.innerText.trim().length>3)`,
    ),
  );
  await bouton("Français");
  await voit(`/Continuer|Regarder/.test(document.querySelector("#derniere").innerText)`);
  ok(
    "one press, all in French",
    await ev(`/Nouvelle carte/.test(document.querySelector("#faire").innerText)&&document.documentElement.lang==="fr"`),
  );
  await P("accueil-2-fr");
  await ev(`document.querySelector(".pastille").click()`);
  await attend(200);
  await P("accueil-3-machine");
  await bouton("English");
  await attend(300);
  ok("and back", await ev(`/New map/.test(document.querySelector("#faire").innerText)`));
  await ev(`document.querySelector(".pastille").click()`);
  await bouton("New map");
  await voit(`!!document.querySelector("#boite .echelle")`);
  await ev(
    `(()=>{const i=document.querySelector("#boite input[type=text]");i.value="Vale of Iron";i.dispatchEvent(new Event("input"));for(const [n,v] of [["Hexes wide",100],["Hexes high",76]]){const j=document.querySelector('#boite input[aria-label="'+n+'"]');j.value=v;j.dispatchEvent(new Event("input"))}})()`,
  );
  await attend(900);
  ok(
    "the folder follows the name",
    await ev(`/Vale of Iron$/.test(document.querySelector('[aria-label="Folder of the map"]').value)`),
  );
  const OU = (q) =>
      ev(
        `(()=>{const i=document.querySelector('[aria-label="Folder of the map"]');i.value=${JSON.stringify(q)};i.dispatchEvent(new Event("input"))})()`,
      ),
    beau = await ev(`document.querySelector('[aria-label="Folder of the map"]').value`);
  await OU("C:\\Windows\\maps");
  await attend(700);
  ok(
    "a bad place is refused, with why",
    await ev(
      `/Windows keeps/.test(document.querySelector(".placede").innerText)&&[...document.querySelectorAll("#boite .barre button")].find(b=>/Begin/.test(b.innerText)).disabled`,
    ),
  );
  await OU("");
  await attend(700);
  ok(
    "emptied, the tool proposes again",
    (await ev(`document.querySelector('[aria-label="Folder of the map"]').value`)) === beau,
    beau,
  );
  await P("accueil-4-new");
  await ev(`[...document.querySelectorAll("#boite .barre button")].find(b=>/Begin/.test(b.innerText)).click()`);
  ok(
    "a map is begun from here, and opens",
    await voit(`location.search.includes("vale-of-iron")&&${PRET}&&!!window.CARTOGRAPHE`, 60000),
  );
  await attend(1500);
  await P("accueil-5-map");
  const t0 = Date.now();
  await ev(`document.querySelector("#menus button").click()`);
  await attend(150);
  ok("File leads home", await bouton("Home"));
  ok("the first page is back", await voit(`location.pathname==="/home.html"&&${PRET}`), Date.now() - t0 + " ms");
  await attend(500);
  ok(
    "with this map first, and its picture",
    await ev(
      `/Vale of Iron/.test(document.querySelector("#derniere").innerText)&&!!document.querySelector("#derniere img")&&document.querySelector("#derniere img").naturalWidth===1120`,
    ),
  );
  ok("the picture is kept with the map", existsSync(join(D, "vale-of-iron", "images", "card.jpg")));
  const CH = join(D, ".folders", "Vale of Iron");
  ok(
    "it all lives in its own folder",
    existsSync(join(CH, "Map", "base", "scene.json")) && existsSync(join(CH, "Vale of Iron.cartographer")),
  );
  await P("accueil-6");
  ok("nothing is wider than the page", await ev(`document.documentElement.scrollWidth<=innerWidth`));
  ok("Continue has the hand", await ev(`document.activeElement?.innerText.includes("Continue")`));
  await bouton("Continue");
  ok("Continue opens it", await voit(`location.search.includes("vale-of-iron")&&!!window.CARTOGRAPHE`));
  // return points : two gestures, back to one, and back again
  const G = (x) =>
      poste("/api/carte/vale-of-iron/op", {
        by: "test",
        op: { op: "sculpt", mode: "raise", points: [[x, 30]], radius: 5, amount: 1 },
      }),
    n = async () => await fetch(U + "/api/carte/vale-of-iron/points").then((r) => r.json());
  const g1 = await G(20);
  await attend(900);
  const p1 = await n();
  ok(
    "a point is kept while drawing",
    p1.points.length === 1 && p1.gestures === 1,
    JSON.stringify(g1.error || p1.points),
  );
  ok("the page knows where the map is kept", /Vale of Iron$/.test(p1.folder));
  await G(40);
  const r1 = await poste("/api/carte/vale-of-iron/return", { id: p1.points[0].id });
  await attend(1500);
  const p2 = await n();
  ok(
    "back to it, and what stood there is kept",
    r1.ok && p2.gestures === 1 && p2.points.some((q) => q.kept && q.gestures === 2),
    JSON.stringify(r1.error || p2),
  );
  await voit(`${PRET}&&!!window.CARTOGRAPHE`);
  await attend(500);
  await ev(`document.querySelector("#menus button").click()`);
  await attend(150);
  await bouton("Return points");
  await voit(`document.querySelectorAll("#boite .frise button").length===2`);
  await P("accueil-7-points");
  await ev(`document.querySelector("#boite .frise button").click()`);
  await attend(2500);
  ok("undone from the window", (await n()).gestures === 2);
  await voit(`${PRET}&&!!window.CARTOGRAPHE`);
  // the folder is moved : said on the first page, and shown again it is the same map
  await rename(CH, join(D, "Elsewhere"));
  await N.dit("Page.navigate", { url: U + "/home.html" });
  await attend(600);
  await voit(PRET);
  await attend(400);
  ok(
    "a moved folder is said, with what to do",
    await ev(`/no longer where it was/.test(document.querySelector("#recentes").innerText)`),
  );
  await P("accueil-8-moved");
  const ad = await poste("/api/adopte", { path: join(D, "Elsewhere") });
  ok("shown again, it is the same map", ad.name === "vale-of-iron", JSON.stringify(ad));
  ok(
    "a folder of anything else is refused",
    /not the folder of a map/.test((await poste("/api/adopte", { path: ICI })).error || ""),
  );
  ok("no error in the page", !N.erreurs.length, N.erreurs.join("\n"));
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await N?.ferme();
  s.kill();
  await attend(300);
  await rm(D, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
