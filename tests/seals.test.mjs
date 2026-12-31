// seals.test.mjs - the small goals are read from the map, and the life of a region too. With a browser, the sheet and the wax are pressed for real.     node tests/seals.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Carte } from "../app/noyau.js";
import { SEALS, faits, relies, vieDesRegions } from "../app/seals.js";
import { ICI, charge, exemple } from "../server/charger.mjs";
import { attend, debout, jusqua, navigateur } from "./navigateur.mjs";
import { balaie } from "../server/fermer.mjs";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, v ? "" : d);
  },
  IM = process.argv[2];
await exemple();
const g = await charge("example"),
  c = new Carte(g.sc, g.b),
  gagne = () => {
    const f = faits(c);
    return SEALS.filter((s) => s.won(f))
      .map((s) => s.k)
      .join();
  };
ok(
  "nine seals, each with its words",
  SEALS.length === 9 &&
    SEALS.every((s) => s.n && s.a && s.said && (s.go || s.k === "play")) &&
    new Set(SEALS.map((s) => s.k)).size === 9,
);
if (!c.regions.length) c.applique({ op: "regions", id: "r" });
ok(
  "the example has its roads, its towns and its regions",
  ["land", "mountain", "water", "towns", "roads", "regions"].every((k) => gagne().includes(k)),
  gagne(),
);
ok("but nobody dug its pass by hand, nor played it", !/pass|life|play/.test(gagne()), gagne());
ok("a trip to the game is the last seal", SEALS.at(-1).won(faits(c, [], true)));
c.applique({
  op: "unroad",
  id: "sans",
  radius: 30,
  points: [
    [10, 10],
    [70, 10],
    [70, 60],
    [10, 60],
    [40, 35],
  ],
});
ok("without roads, no town is linked", relies(c) < c.villes.length, relies(c));
c.annule();
ok("and undo links them again", relies(c) === c.villes.length);
c.applique({
  op: "pass",
  id: "col",
  points: [
    [20, 50],
    [20, 62],
  ],
  width: 3.2,
});
ok("a pass carved is a seal", gagne().includes("pass"));
c.annule();
ok("taken back with it", !gagne().includes("pass"));
{
  const V = vieDesRegions(c);
  ok(
    "each region has its line",
    V.length === c.regions.filter((r) => !r.sea).length && V.every((r) => r.hexes > 20 && r.word && r.at),
    JSON.stringify(V).slice(0, 200),
  );
  ok(
    "the barest comes first",
    V.every((r, i) => !i || r.share >= V[i - 1].share),
  );
  const r = V[0];
  ok(
    "what is missing has a tool",
    r.missing.length && r.missing.every(([t, q]) => t && ["scene", "biome", "forest"].includes(q)),
    JSON.stringify(r.missing),
  );
  const M = Object.keys(c.sc.modeles).find((m) => c.sc.modeles[m].sorte === "objet");
  for (let i = 0; i < 60; i++)
    c.applique({ op: "place", id: "o" + i, model: M, x: r.at[0] + 5 + (i % 8) * 0.6, z: r.at[1] + 5 + (i >> 3) * 0.6 });
  ok("things set down bring it to life", vieDesRegions(c).find((q) => q.id === r.id).things > r.things);
}
const D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = 4563,
  U = `http://127.0.0.1:${PORT}`;
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
  stdio: ["ignore", "ignore", "inherit"],
  env: { ...process.env, CARTOGRAPHE_CARTES: D },
});
let N;
try {
  await debout(U);
  N = await navigateur(U + "/?map=example", 1500, 940);
  const { ev } = N,
    clic = (q) => ev(`document.querySelector(${JSON.stringify(q)}).click()`);
  await clic("#guide button");
  ok(
    "the seals open first",
    await jusqua(() =>
      ev(
        `document.querySelector("#onglets [data-k=sceaux]").getAttribute("aria-selected") === "true" && document.querySelectorAll(".medailles button").length === 9 && !!document.querySelector(".etape .montre")`,
      ),
    ),
  );
  ok("nothing is shouted at the first look", !(await ev(`!!document.querySelector("#gagne")`)));
  const avant = await ev(`document.querySelectorAll(".medailles .done").length`);
  if (IM) await N.photo(join(IM, "seals.png"));
  await clic(".medailles .done");
  ok(
    "a medal that is won says what it gave",
    await ev(
      `/Step \\d of 9/.test(document.querySelector(".etape.faite").innerText) && document.querySelectorAll(".paysage .done").length > 3`,
    ),
  );
  await clic(".medailles [data-s=pass]");
  await clic(".etape .montre");
  ok(
    "Show me takes the tool out",
    await ev(`document.querySelector("#outils [data-o=pass]").getAttribute("aria-pressed") === "true"`),
  );
  await ev(
    `window.__dits=[];new MutationObserver(()=>{const g=document.querySelector("#gagne");g&&window.__dits.push(g.textContent)}).observe(document.querySelector("#vue"),{childList:true});0`,
  );
  await ev(`CARTOGRAPHE.T.fait({ op: "pass", points: [[20, 50], [20, 62]], width: 3.2 }); 0`);
  ok("the wax falls when it is done", await jusqua(() => ev(`window.__dits.some(t => /Open a pass/.test(t))`)));
  if (IM) await N.photo(join(IM, "seal-won.png"));
  ok(
    "and the sheet counts it",
    await jusqua(() => ev(`document.querySelectorAll(".medailles .done").length === ${avant + 1}`)),
  );
  await clic("#outils [data-o=look]");
  await ev(`CARTOGRAPHE.T.fait({ op: "regions", all: true }); 0`);
  ok(
    "each region says how alive it is",
    await jusqua(() => ev(`document.querySelectorAll("#page .vie").length === 4`)),
  );
  await attend(700);
  if (IM) await N.photo(join(IM, "seal-lands.png"));
  await clic(".vie .lien");
  ok(
    "what is missing takes its tool out",
    /biome|scene|forest/.test(await ev(`document.querySelector("#outils [aria-pressed=true]").dataset.o`)),
  );
  await clic("#outils [data-o=look]");
  await clic(".cacher button");
  ok(
    "put away, they leave the place to the warnings",
    await ev(
      `document.querySelector("#onglets [data-k=sceaux]").hidden && document.querySelector("#onglets [data-k=alertes]").getAttribute("aria-selected") === "true"`,
    ),
  );
  ok("nothing went wrong in the window", !N.erreurs.length, N.erreurs.join(" | ").slice(0, 300));
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await N?.ferme();
  s.kill();
  await attend(300);
  await balaie(D);
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
