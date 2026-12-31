// "Play my map" in the window, from the red button to the mod in the launcher, with a real mouse. No game: a stand-in makes the
// trip and opens nothing.     node tests/play-window.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";

const PICTURES = process.argv[2];
const PORT = 4549;
const URL_ = `http://127.0.0.1:${PORT}`;
const D = await mkdtemp(join(tmpdir(), "cartographe-copie-"));
const GAME = join(D, "game");
await mkdir(join(D, "maps", "example"), { recursive: true });
await mkdir(join(GAME, "data"), { recursive: true });
await cp(await exemple(), join(D, "maps", "example", "base"), { recursive: true });

const standIn = join(D, "stand-in.mjs");
await writeFile(
  standIn,
  `import { existsSync, mkdirSync, writeFileSync } from "node:fs"; import { join } from "node:path";
const GAME = ${JSON.stringify(GAME)}, wait = s => new Promise(f => setTimeout(f, s * 1000)), here = { state: "ready", path: GAME }; let times = 0;
export const machine = { existe: () => true, liste: () => ["AtlasWH3-1.2.1", "rpfm-v5.3.4"], lit: () => "<version>1.3.0</version>", env: { LOCALAPPDATA: "x" }, libre: () => 3e10, taches: () => "", jeu: () => ({ game: here, kit: here }) };
const shelves = [{ shelf: "The land you see", about: "Hills, grounds, woods, waters, lights.", files: 92, size: 15e6 }, { shelf: "The tables", about: "One subject, one file.", files: 19, size: 28e3 }];
export const M = { back: () => false, async trip(q) {
  if (!existsSync(join(q.folder, "export", "sheet.json"))) throw Error("no sheet"); times++;
  for (const s of ["The hexes, the regions and the armies", "The ground, the woods and the water (AtlasWH3)", "The pack", "The game computes the first turn"]) { q.step(s); await wait(1.2); if (q.stop.asked) throw Error("You stopped it"); if (times === 2 && /ground/.test(s)) throw Error("Ashford and Birchwood stand on each other's ground: move one of them.") }
  const pack = join(q.folder, "play", q.choices.file); mkdirSync(join(q.folder, "play"), { recursive: true }); writeFileSync(pack, "pack"); writeFileSync(join(q.folder, "export", "launcher.png"), "png"); return { pack, inside: { files: 111, size: 15028000, shelves, problems: [], notes: [] }, campaign: "x_campaign", area: "1" } },
  async openGame(q) { await wait(0.6); q.opened(); await wait(2.5) } };
`,
);
const server = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
  stdio: ["ignore", "ignore", "inherit"],
  env: { ...process.env, CARTOGRAPHE_CARTES: join(D, "maps"), CARTOGRAPHE_STAND_IN: standIn, CARTOGRAPHE_GAME: GAME },
});

let bad = 0;
let N;
const ok = (name, value, note = "") => {
  if (!value) bad++;
  console.log(value ? "  ok   " : "FAILED ", name, value ? "" : note);
};
const post = (path, body) =>
  fetch(`${URL_}/api/carte/example/${path}`, {
    method: "POST",
    headers: { "x-cartographe": "1", "content-type": "application/json" },
    body: JSON.stringify(body),
  }).then((r) => r.json());
const change = (op) => post("op", { op, by: "AI" });

try {
  await debout(URL_);
  await fetch(`${URL_}/api/carte/example/etat`);
  await change({ op: "regions" });
  const regions = (await fetch(`${URL_}/api/carte/example/regions`).then((r) => r.json())).filter((r) => !r.sea);
  for (const [i, r] of regions.entries())
    await change({
      op: "province",
      regions: [r.id],
      owner: i % 2 ? "Reikland" : "Bretonnia",
      faction: i % 2 ? "wh_main_emp_empire" : "wh_main_brt_bretonnia",
    });
  N = await navigateur(`${URL_}/?map=example`, 1440, 900);
  const { ev, clic, photo } = N;
  const box = (what) => `document.querySelector("#boite ${what}")`;
  const button = (text) =>
    `[...document.querySelectorAll("#boite button")].find(e=>e.textContent.trim().startsWith(${JSON.stringify(text)}))`;
  const place = (what) =>
    ev(
      `(e=>{if(!e)return null;e.scrollIntoView({block:"nearest"});const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]})(${what})`,
    );
  const press = async (what) => {
    let at = await place(what); // a page that slides in is pressed once it stands still, as a hand would
    for (let i = 0, was = ""; at && i < 40 && String(at) !== was; i++) {
      was = String(at);
      await attend(120);
      at = await place(what);
    }
    if (!at)
      throw Error(
        `not on the screen: ${what} | ${await ev(`document.querySelector("#boite").innerText.slice(0,300)`)}`,
      );
    await clic(...at);
    await attend(350);
  };
  const see = async (name, what, seconds = 60) => {
    for (let i = 0; i < seconds * 7; i++) {
      if (await ev(what)) return ok(name, true);
      await attend(140);
    }
    ok(name, false, await ev(`document.querySelector("#boite").innerText.slice(0,400)`));
  };
  const picture = async (name) => PICTURES && (await photo(join(PICTURES, `${name}.png`)));

  await press(`document.querySelector("#actions .maitre")`);
  await see(
    "everything is here: one button, ready",
    `${box(".gros")}?.textContent.trim()==="Play my map"&&!${box(".gros")}.disabled`,
  );
  await press(box(".gros"));
  await see(
    "on the road: six stops, and one is lit",
    `document.querySelectorAll("#boite .haltes li").length===6&&!!${box(".haltes .court")}`,
  );
  await see("the walker reaches the land", `${box("[data-step=land]")}?.className==="court"`);
  await picture("road");
  await see("then the pieces are set", `${box("[data-step=start]")}?.className==="court"`);
  await see("the game is open: the page says so", `/You are playing it/.test(${box(".depart1")}?.innerText||"")`);
  await see(
    "back from the game: played, and ready again",
    `${box(".gros")}?.textContent.trim()==="Play again"&&!${box(".gros")}.disabled`,
  );
  await picture("played");

  await change({ op: "town", what: "place", x: 3, z: 3 }).catch(() => {});
  await change({ op: "campaign", text: "Another first sentence." });
  await press(`document.querySelector("#boite .ferme")`);
  await press(`document.querySelector("#actions .maitre")`);
  await see("the map changed since: said", `/You changed the map since then/.test(${box(".depart1")}?.innerText||"")`);
  await press(box(".gros"));
  await see(
    "something is wrong on the map: said in plain words",
    `/stand on each other/.test(${box(".halte.mal h3")}?.textContent||"")`,
  );
  ok(
    "and what to do",
    /^move one of them/i.test(await ev(`${box(".halte.mal p")}.textContent`)),
    await ev(`${box(".halte.mal")}.innerText`),
  );
  await picture("stopped");
  await press(button("Read the report"));
  await see(
    "the report lists each step, and the one that stopped",
    `document.querySelectorAll("#boite .rapport li").length>=3&&!!${box(".rapport .mal")}`,
  );
  await see("the report can be copied, to send it", `!!${button("Copy the report")}`);
  await picture("report");
  await press(button("Back to the page"));

  await press(button("Make a mod"));
  await see("the mod can be made", `${box(".gros")}?.textContent.trim()==="Make my mod"&&!${box(".gros")}.disabled`);
  await press(box(".gros"));
  await see("the same road, on the page of the mod", `!!${box(".haltes .court")}`);
  await see("it is made, and stands in the launcher", `/It is a mod now/.test(${box("h3")}?.textContent||"")`);
  const data = await readdir(join(GAME, "data"));
  ok(
    "a pack and its picture, and nothing else",
    data.length === 2 && data.some((n) => n.endsWith(".pack")) && data.some((n) => n.endsWith(".png")),
    data,
  );
  await picture("made");
  await press(button("Show me how"));
  await see("the way to the Workshop, in four lines", `document.querySelectorAll("#boite .rapport li").length===4`);
  await picture("share");
  await press(button("Back to the page"));
  await press(button("Take it out of the game"));
  await see("taken out: the button is back", `${box(".gros")}?.textContent.trim()==="Make my mod"`);
  ok("nothing of ours is left in the game", (await readdir(join(GAME, "data"))).length === 0);
  const kept = JSON.parse(await readFile(join(D, "maps", "example", "play", "made.json"), "utf8"));
  ok("the pack stays beside the map", (await readdir(join(D, "maps", "example", "play"))).includes(kept.file));
  ok("no error in the page", !N.erreurs.length, N.erreurs.join(" | "));

  await change({ op: "campaign", text: "A last sentence." });
  await press(`document.querySelector("#boite .ferme")`);
  await press(`document.querySelector("#actions .maitre")`);
  await press(button("Make a mod"));
  await press(box(".gros"));
  await see("one more trip is on its way", `!!${box(".haltes .court")}`);
  // the page is drawn again every second of a trip: a slow finger must not find another button under it
  await ev(
    `new MutationObserver(()=>{if(/Stopping/.test(document.querySelector("#boite").innerText))window.heard=true}).observe(document.querySelector("#boite"),{childList:true,subtree:true,characterData:true})`,
  );
  await N.glisse([await place(button("Stop")), await place(button("Stop")), ...Array(7).fill(await place(button("Stop")))]);
  await see("the button says that it was heard", "window.heard===true", 3);
  await see("Stop held for more than a second is still a Stop", `!${box(".haltes .court")}&&!${button("Stop")}`, 8);
  await see("and the page draws itself again after it", `!!${box(".gros")}&&!${box(".gros")}.disabled`);
  await press(box(".gros"));
  await see("the trip leaves again", `!!${box(".haltes .court")}`);
  server.kill("SIGKILL");
  await see(
    "the program behind the window goes away: the page says it, and what to do",
    `/closed by itself/.test(${box(".halte.mal h3")}?.textContent||"")&&!${box(".haltes .court")}&&!${button("Stop")}`,
    20,
  );
  await picture("gone");
} catch (e) {
  bad++;
  console.log("FAILED ", e.message);
} finally {
  await N?.ferme();
  server.kill();
}
console.log(bad ? `${bad} FAILED` : "all good");
process.exit(bad ? 1 : 0);
