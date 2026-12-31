// langue-vue.test.mjs - the whole window in French: what is still in English, and what no longer fits. On a throwaway copy of the example.     node tests/langue-vue.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { balaie } from "../server/fermer.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
const IM = process.argv[2],
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = 4537,
  U = `http://127.0.0.1:${PORT}`;
let N,
  rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, d);
};
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
if (IM) await mkdir(IM, { recursive: true });
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
  env: { ...process.env, CARTOGRAPHE_CARTES: D },
  stdio: "inherit",
});
try {
  await debout(U);
  N = await navigateur(U + "/?lang=fr", 1720, 980);
  const { ev, touche, photo } = N,
    L = `(await import("/langue.js"))`;
  const trop = {},
    vus = new Set(),
    reste = new Set();
  // a word is too long when its own box cuts it, or when a button runs out of what holds it
  const mesure = () =>
    ev(
      `(()=>{const L=[];for(const e of document.querySelectorAll("button,b,h2,h3,label,small,em,kbd,p,li,span,summary,option")){const r=e.getBoundingClientRect();if(!r.width||!r.height||e.closest("#etiquettes,[hidden]")||!e.textContent.trim())continue;const c=getComputedStyle(e);if((c.overflowX==="hidden"||c.textOverflow==="ellipsis")&&e.scrollWidth>e.clientWidth+1||r.right>innerWidth+1||r.left<-1)L.push(e.textContent.trim().slice(0,70))}return L})()`,
    );
  const etape = async (n) => {
    await attend(260);
    if (vus.has(n)) return;
    vus.add(n);
    for (const m of await ev(`${L}.manquants()`)) reste.add(m);
    const F = await mesure();
    await ev(`${L}.parle("en")`);
    await attend(60);
    const E = (await mesure()).length;
    await ev(`CARTOGRAPHE.parle("fr")`);
    await attend(60);
    if (F.length > E) trop[n] = F;
    if (IM) await photo(join(IM, "fr-" + n.replace(/\W+/g, "-") + ".png"));
  };
  ok("the window speaks French", (await ev(`document.documentElement.lang`)) === "fr");
  await etape("first steps");
  await ev(`document.querySelector("#guide button")?.click()`);
  const O = await ev(`CARTOGRAPHE.OUTILS.map(o=>o.id)`);
  for (const o of O) {
    await ev(`CARTOGRAPHE.choisitOutil(CARTOGRAPHE.OUTILS.find(o=>o.id===${JSON.stringify(o)}))`);
    await etape("tool " + o);
  }
  await ev(`CARTOGRAPHE.choisitOutil(CARTOGRAPHE.OUTILS.find(o=>o.id==="rules"))`);
  for (const w of ["losses", "corruption", "battles"]) {
    await ev(
      `CARTOGRAPHE.val.rules.what = "${w}"; CARTOGRAPHE.choisitOutil(CARTOGRAPHE.OUTILS.find(o=>o.id==="rules"))`,
    );
    await etape("rules " + w);
  }
  const M = await ev(`document.querySelectorAll("#menus button").length`);
  for (let i = 0; i < M; i++) {
    await ev(`document.querySelectorAll("#menus button")[${i}].click()`);
    await etape("menu " + i);
    await touche("Escape", "Escape");
  }
  const T = await ev(`document.querySelectorAll("#onglets button").length`);
  for (let i = 0; i < T; i++) {
    await ev(`document.querySelectorAll("#onglets button")[${i}].click()`);
    await etape("page " + i);
  }
  // every window that a line of the menu File or Help opens: found by its English name, whatever is shown. Save, pictures, renders and the game are left alone
  for (const [m, l] of [
    [0, "New map\u2026"],
    [0, "Open a map\u2026"],
    [0, "Open a CAIME or Terry project\u2026"],
    [0, "Size of this map\u2026"],
    [0, "Campaign sheet\u2026"],
    [3, "Keys and gestures"],
  ]) {
    await ev(`document.querySelectorAll("#menus button")[${m}].click()`);
    await attend(80);
    const la = await ev(
      `(async()=>{const b=[...document.querySelectorAll("#menu button")].find(b=>b.dataset.n===${JSON.stringify(l)});b?.click();return !!b})()`,
    );
    ok("menu line " + l, la);
    await attend(700);
    await etape("window " + l);
    await ev(`document.querySelector("#boite").open&&document.querySelector("#boite").close()`);
  }
  await touche("m", "KeyM");
  await attend(500);
  await etape("parchment");
  await touche("Escape", "Escape");
  // back to English, at once, with nothing left behind
  await ev(`CARTOGRAPHE.parle("en")`);
  await attend(100);
  const FR = Object.entries(JSON.parse(await (await fetch(U + "/langues/fr.json")).text()).phrases)
      .filter(([a, b]) => a !== b && !a.includes("{}"))
      .map((q) => q[1]),
    txt = await ev(
      `[...document.querySelectorAll("button,b,h2,p")].flatMap(e=>[e.getAttribute("aria-label"),e.children.length?null:e.textContent.trim()]).filter(Boolean)`,
    ),
    en = new Set(Object.keys(JSON.parse(await (await fetch(U + "/langues/fr.json")).text()).phrases)),
    laisse = txt.filter((t) => FR.includes(t) && !en.has(t));
  ok("back to English, nothing left in French", !laisse.length, laisse.slice(0, 5).join(" | "));
  const noms = new Set(
      (await ev(`[...document.querySelectorAll("#etiquettes *")].map(e=>e.textContent.trim())`)).filter(Boolean),
    ),
    propres = new Set([
      ...(
        await (
          await fetch(U + "/api/factions")
        )
          .json()
          .then((j) => j.factions || j)
          .then((f) => Object.values(f).flatMap((q) => [q.name, q.nom, q.n, q.en]))
      ).filter(Boolean),
      ..."Aquitaine Artois Bastonne Bordeleaux Brionne Carcassonne Couronne Gisoreux Khorne L'Anguille Lyonesse Montfort Mousillon Nagash Nurgle Parravon Quenelles Slaanesh Tzeentch Fran\u00e7ais English".split(
        " ",
      ),
      "The Cartographer",
      "Example \u2013 The Cartographer",
      "Total War WARHAMMER III",
    ]),
    propre = (r) =>
      noms.has(r) ||
      propres.has(r) ||
      /^Ctrl\+/.test(r) ||
      (/( map|map \d+)$/.test(r) && r === r.toLowerCase()) ||
      r.split(", ").every((q) => noms.has(q)),
    R = [...reste].filter((r) => !propre(r)).sort();
  if (IM) await writeFile(join(IM, "reste.txt"), R.join("\n"));
  ok(
    "nothing left in English",
    !R.length,
    `${R.length}: ${R.slice(0, 12)
      .map((r) => r.slice(0, 60))
      .join(" | ")}`,
  );
  ok("every word fits as well as in English", !Object.keys(trop).length, JSON.stringify(trop).slice(0, 900));
  ok("no error in the page", !N.erreurs.length, N.erreurs.slice(0, 3).join(" / "));
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await N?.ferme();
  s.kill();
  await rm(D, { recursive: true, force: true, maxRetries: 9, retryDelay: 200 }).catch(() => {});
  balaie();
}
console.log(rates ? rates + " FAILED" : "langue-vue: all good");
process.exit(rates ? 1 : 0);
