// node tests/biomes-vue.test.mjs [folder for the pictures] : the biome brush and the scenes in the window, with a real mouse, on a copy of the example. Without the game, the brush does with what the map holds
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { attend, debout, jusqua, navigateur } from "./navigateur.mjs";
import { balaie } from "../server/fermer.mjs";
const IM = process.argv[2] === "-" ? "" : process.argv[2],
  PORT = 4561,
  U = `http://127.0.0.1:${PORT}`;
let rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, v ? "" : d);
};
const D = await mkdtemp(join(tmpdir(), "cartographe-copie-"));
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
  stdio: ["ignore", "ignore", "inherit"],
  env: { ...process.env, CARTOGRAPHE_CARTES: D, CARTOGRAPHE_WITHOUT_LOOK: "1" },
});
let N;
try {
  await debout(U);
  N = await navigateur(U + "/?map=example", 1500, 900);
  const ev = N.ev,
    C = "CARTOGRAPHE",
    journal = () =>
      fetch(`${U}/api/carte/example/journal`)
        .then((r) => r.json())
        .then((j) => j.ops);
  await ev(`document.querySelector("#guide button")?.click()`);
  ok("the shelf stays away until the brush is taken", await ev(`document.querySelector("#pays").hidden`));
  await ev(`${C}.choisitOutil(${C}.OUTILS.find(o => o.id === "biome"))`);
  await attend(400);
  ok(
    "taking the brush brings the sixteen lands",
    await ev(`!document.querySelector("#pays").hidden && document.querySelectorAll(".terre16").length === 16`),
  );
  ok(
    "every land has its picture",
    await jusqua(() =>
      ev(`[...document.querySelectorAll(".terre16 img")].every(i => i.complete && i.naturalWidth > 0)`),
    ),
  );
  await ev(`[...document.querySelectorAll("#pays .ongl button")].find(b => /Cursed/.test(b.textContent)).click()`);
  ok("a tab keeps its own lands", await ev(`document.querySelectorAll(".terre16").length === 5`));
  await ev(`[...document.querySelectorAll("#pays .ongl button")][0].click()`);
  await ev(`document.querySelector("[data-land=desert]").click()`);
  await attend(300);
  ok(
    "one press chooses a land",
    await ev(
      `${C}.val.biome.land === "desert" && document.querySelector("[data-land=desert]").getAttribute("aria-pressed") === "true"`,
    ),
  );
  if (IM) await N.photo(join(IM, "biome.png"));
  await ev(`Object.assign(${C}.but, { x: 40, z: 24, l: 30, t: 1 }); Object.assign(${C}.cam, ${C}.but); 0`);
  await attend(700);
  await N.glisse([
    [560, 330],
    [700, 350],
  ]);
  const op = await jusqua(async () => (await journal()).at(-1));
  ok(
    "a stroke becomes one gesture",
    op?.op === "biome" && op.land === "desert" && op.exact,
    JSON.stringify(op).slice(0, 200),
  );
  ok(
    "the panel says how alive the place is",
    await jusqua(() => ev(`/things for 1,000 hexes/.test(document.querySelector("#vie").textContent)`)),
  );
  await ev(
    `[...document.querySelectorAll(".apports button")].find(b => b.getAttribute("aria-label") === "Rocks").click()`,
  );
  await N.glisse([
    [620, 420],
    [700, 430],
  ]);
  const deux = await jusqua(async () => {
    const j = await journal();
    return j.length > 1 && j.at(-1);
  });
  ok(
    "a part taken off stays off",
    deux && !deux.bring.includes("rocks") && deux.bring.includes("ground"),
    JSON.stringify(deux?.bring),
  );
  await ev(`[...document.querySelectorAll("#reglages .choix button")][2].click()`);
  await attend(300);
  ok("clearing needs no land", await ev(`document.querySelector("#pays").hidden`));
  await ev(`${C}.choisitOutil(${C}.OUTILS.find(o => o.id === "scene"))`);
  await attend(400);
  ok(
    "the scenes are there, by land",
    await ev(
      `document.querySelectorAll(".scene1").length > 25 && (() => { const s = document.querySelector("#reglages select"); s.value = "ogre"; s.onchange({ target: s }); return document.querySelectorAll(".scene1").length < 8 })()`,
    ),
  );
  if (IM) await N.photo(join(IM, "scenes.png"));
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
