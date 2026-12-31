// node tests/campagne-vue.test.mjs [folder for the pictures] : the campaign sheet in the window, with a real mouse and keyboard, on a copy of the example
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
import { balaie } from "../server/fermer.mjs";
const IM = process.argv[2],
  PORT = 4541,
  U = `http://127.0.0.1:${PORT}`,
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-"));
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
  stdio: "ignore",
  env: { ...process.env, CARTOGRAPHE_CARTES: D },
});
let N,
  rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok   " : "FAILED ", n, v ? "" : d);
};
const op = (o) =>
  fetch(`${U}/api/carte/example/op`, {
    method: "POST",
    headers: { "x-cartographe": "1", "content-type": "application/json" },
    body: JSON.stringify({ op: o, by: "AI" }),
  }).then((r) => r.json());
// what sticks out of the sheet, or is written over something else
const MESURE = `(()=>{const b=document.querySelector("#boite"),r=b.getBoundingClientRect(),B=[];for(const e of b.querySelectorAll("h2,h3,input,textarea,button,.but,.jeu")){const q=e.getBoundingClientRect();if(q.width&&(q.right>r.right+1||q.left<r.left-1))B.push(e.className||e.textContent.slice(0,30)||e.tagName)}for(const q of [".tableau",".cote",".moments"]){const e=b.querySelector(q);if(e.scrollWidth>e.clientWidth+1)B.push(q+" too wide")}const f=b.querySelector(".barre").getBoundingClientRect();if(f.bottom>r.bottom+1)B.push("footer cut");return B})()`;
try {
  await debout(U);
  await fetch(`${U}/api/carte/example/etat`);
  const F = await fetch(`${U}/api/factions`)
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => []),
    jouable = F.filter((f) => f.playable);
  await op({ op: "regions" });
  const R = (await fetch(`${U}/api/carte/example/regions`).then((r) => r.json())).filter((r) => !r.sea);
  for (const [i, r] of R.entries())
    if (jouable[i]) await op({ op: "province", regions: [r.id], owner: jouable[i].name, faction: jouable[i].key });
  N = await navigateur(`${U}/?map=example`, 1720, 980);
  const { ev, clic, touche, photo, dit } = N,
    q = (x) => `document.querySelector("#boite ${x}")`,
    au = async (x) => {
      const p = await ev(
        `(e=>{if(!e)return null;e.scrollIntoView({block:"nearest"});const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]})(${x})`,
      );
      if (!p) throw Error("not on the screen: " + x);
      await clic(...p);
      await attend(250);
    },
    etat = () => fetch(`${U}/api/carte/example/etat`).then((r) => r.json()),
    ecris = async (t) => {
      await ev(`document.activeElement.select()`);
      await dit("Input.insertText", { text: t });
    };
  const entre = async () => {
    const b = `[...document.querySelectorAll("header button,#menus button,nav button,button")].find(b=>b.textContent.trim()==="File")`;
    await au(b);
    await au(
      `[...document.querySelectorAll("button,[role=menuitem]")].find(b=>/^Campaign sheet/.test(b.textContent.trim()))`,
    );
    await attend(900);
  };
  const moment = (k) => au(q(`.moments button:nth-child(${k})`));
  await entre();
  ok(
    "it opens from the File menu, already filled",
    (await ev(`${q(".j-menu input")}.value`)) === "Example" &&
      / a land/.test(await ev(`${q(".j-menu textarea")}.value`)),
  );
  ok("nothing sticks out at 1720", !(await ev(MESURE)).length, await ev(MESURE));
  for (let i = 0; i < 40 && !(await ev(`!!${q(".vignette")}.style.backgroundImage`)); i++) await attend(100);
  ok("the picture comes from the map", await ev(`!!${q(".vignette")}.style.backgroundImage`));
  if (IM) await photo(join(IM, "sheet-1720.png"));
  await au(q(".j-menu input"));
  await ecris("The Vale");
  await touche("Enter", "Enter");
  await attend(400);
  ok("one writes on the picture, and the name is kept with the map", (await etat()).campaign.name === "The Vale");
  ok("it can follow the map again", await ev(`!${q(".retourA")}.hidden`));
  await au(q(".retourA"));
  await attend(400);
  ok("and does", !(await etat()).campaign?.name && (await ev(`${q(".j-menu input")}.value`)) === "Example");
  await op({ op: "campaign", text: "Written by another hand." });
  await attend(500);
  ok("what an AI writes shows at once", (await ev(`${q(".j-menu textarea")}.value`)) === "Written by another hand.");
  await au(q(".j-menu textarea"));
  await ecris("Mine");
  await op({ op: "campaign", name: "By the AI" });
  await attend(500);
  ok(
    "but never under the hands of who is writing",
    (await ev(`${q(".j-menu textarea")}.value`)) === "Mine" &&
      (await ev(`${q(".j-menu input")}.value`)) === "By the AI",
  );
  for (const [k, c] of [
    [2, "lord"],
    [3, "tale"],
    [4, "letter"],
    [5, "win"],
  ]) {
    await moment(k);
    ok(`the moment ${c}`, await ev(`!!${q(".j-" + c)}`));
    const m = await ev(MESURE);
    ok(`nothing sticks out there`, !m.length, m);
    if (IM) await photo(join(IM, `sheet-${c}.png`));
  }
  await moment(4);
  await au(q(".j-letter .titre"));
  await ecris("The snow is melting");
  await touche("Enter", "Enter");
  await attend(400);
  ok("the first message is kept", (await etat()).campaign.hello?.title === "The snow is melting");
  await moment(5);
  await ev(
    `(r=>{r.value=1;r.dispatchEvent(new Event("input"));r.dispatchEvent(new Event("change"))})(${q(".j-win input")})`,
  );
  await attend(400);
  ok("a goal is set with a slider", (await etat()).campaign.short === 1, (await etat()).campaign);
  if (jouable.length) {
    await moment(2);
    const n = await ev(`document.querySelectorAll("#boite .lord input:checked").length`);
    await au(q(".recit textarea"));
    await ecris("The last knight.");
    await au(q(".durete .hard"));
    ok("a lord has a page", Object.values((await etat()).campaign.pages || {})[0]?.level === "hard");
    await au(q(".lord input:checked"));
    await attend(300);
    ok(
      "a lord can be hidden",
      (await etat()).campaign.hidden?.length === 1 &&
        (await ev(`document.querySelectorAll("#boite .lord input:checked").length`)) === n - 1,
    );
  }
  await moment(1);
  await au(q(".vues button:nth-child(2)"));
  for (let i = 0; i < 60 && !(await etat()).campaign.picture; i++) await attend(250);
  ok("the view on screen becomes the picture", /^[a-f0-9]{16}\.jpg$/.test((await etat()).campaign.picture || ""));
  await au(q(".avis2 summary"));
  ok(
    "what is good to know unfolds over the picture",
    await ev(`${q(".avis2 details")}.open&&${q(".avis2 li")}.getBoundingClientRect().height>0`),
  );
  if (IM) await photo(join(IM, "sheet-view.png"));
  await au(q(".avis2 summary"));
  for (const [w, h] of [
    [1280, 720],
    [1024, 640],
    [2560, 1440],
  ]) {
    await dit("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await attend(500);
    const m = await ev(MESURE);
    ok(`nothing sticks out at ${w} × ${h}`, !m.length, m);
    if (IM) await photo(join(IM, `sheet-${w}.png`));
  }
  await touche("Escape", "Escape");
  await attend(400);
  ok("Escape closes it", !(await ev(`document.querySelector("#boite").open`)));
  ok("no error in the page", !N.erreurs.length, N.erreurs.join(" | "));
} catch (e) {
  rates++;
  console.log("FAILED ", e.message);
} finally {
  await N?.ferme();
  s.kill();
  balaie?.();
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
