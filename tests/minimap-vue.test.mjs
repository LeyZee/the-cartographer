// node tests/minimap-vue.test.mjs [folder for the pictures] : the page of the minimap in the window, pressed like a person would, on a copy of the example
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
import { balaie } from "../server/fermer.mjs";
const IM = process.argv[2],
  PORT = 4547,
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
const etat = () => fetch(`${U}/api/carte/example/etat`).then((r) => r.json()),
  op = (o) =>
    fetch(`${U}/api/carte/example/op`, {
      method: "POST",
      headers: { "x-cartographe": "1" },
      body: JSON.stringify({ op: o, by: "AI" }),
    })
      .then((r) => r.json())
      .then((r) => {
        if (r.error) throw Error(`${o.op} was refused: ${r.error}`);
        return r;
      });
const MESURE = `(()=>{const b=document.querySelector("#boite"),r=b.getBoundingClientRect(),B=[];for(const e of b.querySelectorAll("h2,h3,input,button,img,label")){const q=e.getBoundingClientRect();if(q.width&&(q.right>r.right+1||q.left<r.left-1))B.push(e.className||e.textContent.slice(0,30)||e.tagName)}for(const q of [".gauche",".droite"]){const e=b.querySelector(q);if(e.scrollWidth>e.clientWidth+1)B.push(q+" too wide")}if(b.querySelector(".barre").getBoundingClientRect().bottom>r.bottom+1)B.push("footer cut");return B})()`;
try {
  await debout(U);
  await op({ op: "regions" });
  N = await navigateur(`${U}/?map=example`, 1720, 980);
  const { ev, clic, touche, photo, dit } = N,
    q = (x) => `document.querySelector("#boite ${x}")`,
    P = (n) => IM && photo(join(IM, n + ".png")),
    au = async (x) => {
      const p = await ev(
        `(e=>{if(!e)return null;e.scrollIntoView({block:"nearest"});const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]})(${x})`,
      );
      if (!p) throw Error("not on the screen: " + x);
      await clic(...p);
      await attend(250);
    },
    dessin = async () => {
      for (let i = 0; i < 80; i++) {
        await attend(100);
        if (await ev(`${q(".planche .invite")}.hidden`)) break;
      }
      return ev(`${q(".planche img")}.src.length+":"+${q(".planche img")}.src.slice(-4000,-60)`);
    },
    bouton = (t) =>
      `[...document.querySelectorAll("#boite button")].find(b=>b.textContent.includes(${JSON.stringify(t)}))`;
  await au(
    `[...document.querySelectorAll("header button,#menus button,nav button,button")].find(b=>b.textContent.trim()==="File")`,
  );
  await au(`[...document.querySelectorAll("button,[role=menuitem]")].find(b=>/^Minimap/.test(b.textContent.trim()))`);
  let e = await dessin();
  ok("it opens from the File menu, drawn", e.length > 1000);
  ok("the automatic way is the one chosen", await ev(`${q(".maniere.la")}.textContent.includes("Drawn from the map")`));
  ok("nothing sticks out", !(await ev(MESURE)).length, await ev(MESURE));
  ok(
    "the whole picture is on show, none of it cut",
    await ev(
      `(()=>{const i=${q(".planche img")},c=${q(".planche")},r=i.getBoundingClientRect(),p=c.getBoundingClientRect();return r.height<=p.height+1&&r.width<=p.width+1&&getComputedStyle(i).objectFit==="contain"})()`,
    ),
  );
  await P("art-1");
  await au(q(".nue"));
  let n = await dessin();
  ok("bare, as the file is", n !== e);
  await P("art-2-bare");
  await au(q(".nue"));
  e = await dessin();
  await ev(
    `(()=>{const i=[...document.querySelectorAll("#boite input[type=range]")].at(-1);i.value=2;i.dispatchEvent(new Event("input"));i.dispatchEvent(new Event("change"))})()`,
  );
  await attend(600);
  n = await dessin();
  ok(
    "a strength is kept and drawn",
    n !== e && (await etat()).campaign.art?.borders === 2,
    JSON.stringify((await etat()).campaign),
  );
  e = n;
  await attend(1200);
  await au(bouton("Save the layers"));
  for (let i = 0; i < 100 && !(await ev(`!!${q(".chemin")}`)); i++) await attend(200);
  ok(
    "the layers are saved and their folder told",
    await ev(`!!${q(".chemin")}&&/minimap-layers/.test(${q(".chemin")}.textContent)`),
  );
  await P("art-3-layers");
  // a file brought by hand : the box of the system is stood in for by a picture made here
  const choisit = (fond, trait) =>
    ev(
      `(()=>{HTMLInputElement.prototype.click=function(){const [w,h]=${JSON.stringify([0, 0])},t=/(\\d+) × (\\d+)/.exec(document.querySelector("#boite").textContent),c=document.createElement("canvas");c.width=+t[1];c.height=+t[2];const x=c.getContext("2d");${fond}${trait}c.toBlob(b=>{const d=new DataTransfer;d.items.add(new File([b],"mine.png",{type:"image/png"}));this.files=d.files;this.onchange()},"image/png")}})()`,
    );
  await choisit("", `x.fillStyle="#2040d0";x.fillRect(c.width*.4,c.height*.4,c.width*.2,c.height*.1);`);
  await au(bouton("My touches"));
  await attend(2500);
  n = await dessin();
  let a = (await etat()).campaign.art?.minimap;
  ok("strokes brought back lie over the drawing", n !== e && a?.how === "over", JSON.stringify(a));
  await P("art-4-touches");
  e = n;
  await op({ op: "forest", mode: "plant", points: [[30, 20]], radius: 8 });
  const t0 = Date.now();
  do {
    await attend(150);
    n = await dessin();
  } while (n === e && Date.now() - t0 < 8000);
  console.log("        followed after", Date.now() - t0, "ms");
  ok(
    "another hand changes the map : the page follows and the strokes stay",
    (await etat()).campaign.art?.minimap?.image === a.image && n !== e,
  );
  e = n;
  await choisit(
    `x.fillStyle="#7d9a62";x.fillRect(0,0,c.width,c.height);`,
    `x.fillStyle="#fff";x.font="bold 90px serif";x.fillText("MY LAND",60,160);`,
  );
  await au(bouton("A picture of my own"));
  await attend(2500);
  n = await dessin();
  ok("a whole picture takes its place", n !== e && (await etat()).campaign.art?.minimap?.how === "whole");
  await P("art-5-whole");
  await op({ op: "regions", all: true });
  const V = (await etat()).towns[0];
  await op({ op: "town", name: "Newborn", x: V.x + 14, z: V.z + 3 });
  await op({ op: "regions", all: true });
  await attend(900);
  ok(
    "and is told to be old when the map changes",
    await ev(`!!${q(".vieux")}&&/borders/.test(${q(".vieux")}.textContent)`),
  );
  await P("art-6-old");
  await au(bouton("Drawn from the map"));
  await attend(400);
  ok("one press : back to the map", !(await etat()).campaign.art?.minimap);
  await au(bouton("Zoomed-out map"));
  await dessin();
  ok("the other picture", await ev(`${q(".onglet .la")}.textContent==="Zoomed-out map"`));
  await P("art-7-zoomed");
  for (const [w, h] of [
    [1280, 720],
    [1024, 640],
    [2560, 1440],
  ]) {
    await dit("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await attend(500);
    const m = await ev(MESURE);
    ok(`nothing sticks out at ${w} × ${h}`, !m.length, m);
    await P(`art-${w}`);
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
