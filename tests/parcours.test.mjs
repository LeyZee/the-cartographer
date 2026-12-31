// parcours.test.mjs - what somebody does on a first evening, with a real mouse : a new map, land, a river, a road, a town and its holder, twenty times back, closed and opened again, and the export.     node tests/parcours.test.mjs [folder for the pictures] [width] [height]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
const IM = process.argv[2],
  W = +process.argv[3] || 1920,
  H = +process.argv[4] || 1080,
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = 4551,
  U = `http://127.0.0.1:${PORT}`;
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
if (IM) await mkdir(IM, { recursive: true });
let N,
  rates = 0,
  n = 0;
const ok = (t, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", t, d);
  },
  s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
    stdio: "inherit",
  }),
  C = "CARTOGRAPHE";
try {
  await debout(U);
  N = await navigateur(U + "/?map=example", W, H);
  const { ev, clic, glisse, touche, dit, photo, survole } = N,
    P = async (t) => {
      if (IM) await photo(join(IM, `${H}-${String(++n).padStart(2, "0")}-${t}.png`));
    },
    voit = async (q, ms = 6000) => {
      const t = Date.now();
      while (Date.now() - t < ms) {
        if (await ev(q).catch(() => 0)) return Date.now() - t || 1;
        await attend(40);
      }
      return 0;
    };
  const ou = (q) =>
      ev(
        `(()=>{const e=${q};if(!e)return null;e.scrollIntoView({block:"nearest"});const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]})()`,
      ),
    presse = async (q) => {
      const p = await ou(q);
      if (!p) throw Error("nothing to press: " + q);
      await clic(...p);
    },
    dans = (ou, t) =>
      `[...document.querySelectorAll(${JSON.stringify(ou)})].find(b=>(b.innerText||"").includes(${JSON.stringify(t)})||b.getAttribute("aria-label")===${JSON.stringify(t)})`,
    ecrit = async (q, t) => {
      await presse(q);
      await ev(`${q}.select()`);
      await dit("Input.insertText", { text: t });
    };
  const outil = async (t) => {
      await presse(dans("#outils button", await ev(`${C}.OUTILS.find(o=>o.t===${JSON.stringify(t)}).n`)));
      await attend(150);
    },
    passe = () => ev(`${C}.T.carte.passe.length`),
    libre = () => voit(`!${C}.T.attente.length`),
    vue = await ev(
      `(()=>{const r=document.querySelector("#toile").getBoundingClientRect();return[r.left,r.top,r.width,r.height]})()`,
    ),
    v = (a, b) => [vue[0] + vue[2] * a, vue[1] + vue[3] * b],
    dedans = async (q) => (
      await attend(550),
      ev(
        `(()=>{const L=[];for(const e of document.querySelectorAll(${JSON.stringify(q)})){const r=e.getBoundingClientRect();if(!r.width)continue;let p=e.parentElement;while(p&&!(/auto|scroll/.test(getComputedStyle(p).overflowY)&&p.scrollHeight>p.clientHeight+1))p=p.parentElement;if(r.right>innerWidth+1||r.left<-1||!p&&(r.bottom>innerHeight+1||r.top<-1))L.push((e.id||e.className||e.tagName)+" out");if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow!=="visible"&&!/auto|scroll/.test(getComputedStyle(e).overflowX))L.push((e.innerText||e.className||e.tagName).slice(0,30)+" cut")}return L.join(", ")})()`,
      )
    );
  // 1. a new map, by the menu
  await P("open");
  await presse(dans("#menus button", "File"));
  await attend(150);
  await P("file-menu");
  await presse(dans("#menu button", "New map"));
  await voit(`!!document.querySelector("#boite input[type=text]")`);
  await attend(200);
  await P("new-map");
  ok(
    "the page of a new map fits the screen",
    !(await dedans("#boite, #boite button")),
    await dedans("#boite, #boite button"),
  );
  await ecrit(`document.querySelector("#boite input[type=text]")`, "First Evening");
  await presse(dans("#boite button", "Land"));
  await presse(dans("#boite button", "Begin"));
  await attend(600);
  const t = await voit(`${C}.T.nom==="first-evening"&&document.documentElement.dataset.pret==="1"`, 60000);
  ok("a new map opens", t, t + " ms");
  await attend(900);
  await P("empty-map");
  if (await ev(`!document.querySelector("#guide").hidden`)) {
    await presse(`document.querySelector("#guide button")`);
    await attend(500);
  }
  // 2. land
  await outil("Sculpt");
  await P("sculpt-sheet");
  ok("the sheet of the brush is not cut", !(await dedans("#reglages *")), await dedans("#reglages *"));
  let k = await passe();
  const HM = `(()=>{const c=${C}.T.carte;let m=0;for(let x=1;x<c.LX;x+=.7)for(let z=1;z<c.LZ;z+=.7)m=Math.max(m,c.haut(x,z));return m})()`,
    h0 = await ev(HM);
  await glisse([v(0.3, 0.35), v(0.42, 0.3), v(0.55, 0.32)]);
  await libre();
  ok("the land rises", (await passe()) === k + 1);
  const hh = (await ev(HM)) - h0;
  ok("and it is seen", hh > 0.3, hh.toFixed(2) + " u");
  await attend(500);
  await P("sculpted");
  // a second finger or a tool key while the button is down changes nothing
  {
    await dit("Input.dispatchMouseEvent", {
      type: "mousePressed",
      ...((p) => ({ x: p[0], y: p[1] }))(v(0.6, 0.5)),
      button: "left",
      buttons: 1,
      clickCount: 1,
    });
    for (let i = 0; i < 10; i++) {
      await dit("Input.dispatchMouseEvent", {
        type: "mouseMoved",
        ...((p) => ({ x: p[0], y: p[1] }))(v(0.6 + i * 0.01, 0.5)),
        button: "left",
        buttons: 1,
      });
      await attend(20);
    }
    const o = await ev(`${C}.val.sculpt.mode`);
    await touche("7", "Digit7");
    await touche("Delete", "Delete");
    ok(
      "a tool key waits while a stroke is held",
      (await ev(`document.querySelector("#reglages").innerText`)).includes("Sculpt"),
    );
    await touche("z", "KeyZ", 2);
    await attend(100);
    await dit("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      ...((p) => ({ x: p[0], y: p[1] }))(v(0.7, 0.5)),
      button: "left",
      clickCount: 1,
    });
    await libre();
    ok("Ctrl+Z lets go of the stroke, and only of it", (await passe()) === k + 1, `${await passe()} gestures, ${o}`);
  }
  // 3. a river, a road
  const ligne = async (L, fin = 1) => {
    for (const p of L) {
      await clic(...v(...p));
      await attend(260);
    }
    if (fin) {
      await touche("Enter", "Enter");
      await attend(400);
    }
    await libre();
  };
  await outil("River");
  await P("river-sheet");
  k = await passe();
  await ligne([
    [0.45, 0.34],
    [0.5, 0.5],
    [0.46, 0.68],
    [0.5, 0.84],
  ]);
  ok(
    "a river flows",
    (await passe()) === k + 1 && (await ev(`${C}.T.carte.eau.length`)) === 1,
    await ev(`document.querySelector("#dit").innerText`),
  );
  await P("river");
  await outil("Town");
  await P("town-sheet");
  ok("the sheet of a town is not cut", !(await dedans("#reglages *")), await dedans("#reglages *"));
  const nomV = `document.querySelector("#reglages input[type=text]")`;
  k = await passe();
  await ecrit(nomV, "Westford");
  await clic(...v(0.28, 0.62));
  await attend(500);
  await libre();
  ok(
    "a town stands",
    (await ev(`${C}.T.carte.villes.length`)) === 1,
    await ev(`document.querySelector("#dit").innerText`),
  );
  await ecrit(nomV, "Eastmere");
  await clic(...v(0.7, 0.6));
  await attend(500);
  await libre();
  ok(
    "and a second one",
    (await ev(`${C}.T.carte.villes.length`)) === 2,
    await ev(`document.querySelector("#dit").innerText`),
  );
  ok("nothing red over the town just founded", !(await ev(`document.body.innerText`)).includes("Too close"));
  await P("towns");
  await outil("Road");
  await P("road-sheet");
  k = await passe();
  await ligne([
    [0.3, 0.64],
    [0.49, 0.62],
    [0.68, 0.62],
  ]);
  ok(
    "a road is built, with its bridge",
    (await passe()) === k + 1 && (await ev(`${C}.T.carte.ponts?.length??1`)) > 0,
    await ev(`document.querySelector("#dit").innerText`),
  );
  await P("road");
  await outil("Forest");
  await glisse([v(0.36, 0.75), v(0.42, 0.78)]);
  await libre();
  await P("forest");
  // 4. who holds it
  await outil("Borders");
  await attend(200);
  await P("borders-empty");
  await presse(dans("#reglages button", "Share the land"));
  await libre();
  ok("the land is shared", (await ev(`${C}.T.carte.regions.length`)) === 2);
  await clic(...v(0.24, 0.5));
  await attend(700);
  await libre();
  await P("borders");
  ok("the sheet of a region is not cut", !(await dedans("#reglages *")), await dedans("#reglages *"));
  const qui = `document.querySelector('#reglages input[aria-label="Who holds it"]')`;
  await voit(`document.querySelectorAll("#lesmaitres option").length>0`, 5000);
  const F = await ev(`[...document.querySelectorAll("#lesmaitres option")].map(o=>o.value).filter(v=>v)`),
    f = F.find((x) => /Karaz-a-Karak|Reikland|Couronne/.test(x)) || F[0] || "The Free Marches";
  await ecrit(qui, f);
  await touche("Enter", "Enter");
  await ev(`document.activeElement.blur()`);
  await attend(500);
  await libre();
  const R = await ev(`${C}.T.carte.regions.find(r=>r.owner)`);
  ok(
    "its holder is chosen",
    R?.owner && f.startsWith(R.owner),
    `${F.length} factions, ${f} -> ${JSON.stringify(R && { owner: R.owner, faction: R.faction })}`,
  );
  await P("holder");
  // 5. twenty times back, then forward
  await outil("Select");
  const tout = await passe();
  await ev(`document.activeElement.blur()`);
  for (let i = 0; i < 20; i++) await touche("z", "KeyZ", 2);
  await libre();
  const b0 = await voit(`${C}.T.carte.passe.length===0`, 12000);
  ok("twenty times back: the empty land", b0, `${tout} gestures, ${b0} ms`);
  for (let i = 0; i < 20; i++) await touche("y", "KeyY", 2);
  const b1 = await voit(`${C}.T.carte.passe.length===${tout}`, 12000);
  ok("and all of it again", b1, b1 + " ms");
  await P("again");
  // 6. closed, opened again
  const E = `JSON.stringify([${C}.T.carte.passe.map(r=>r.op.id),${C}.T.carte.villes.map(v=>v.nom),${C}.T.carte.regions,[...${C}.T.carte.C.R.a].reduce((a,v,i)=>(a*31+Math.round(v*1e4)+i)|0,0)])`,
    e0 = await ev(E);
  await dit("Page.reload");
  await attend(400);
  await voit(`${C}.T.nom==="first-evening"&&document.documentElement.dataset.pret==="1"`, 60000);
  ok("closed and opened again: the same map", (await ev(E)) === e0);
  // 7. the export
  const x = await ev(
    `await fetch("/api/carte/first-evening/exporter",{method:"POST",headers:{"x-cartographe":"1","content-type":"application/json"},body:"{}"}).then(r=>r.json())`,
  );
  ok("the export is written", x.folder && !x.error, JSON.stringify(x).slice(0, 400));
  await presse(dans("#onglets button", "Warnings"));
  await attend(900);
  await P("warnings");
  ok(
    "the page of the warnings is not cut",
    !(await dedans("#page .ligne, #page button")),
    await dedans("#page .ligne, #page button"),
  );
  ok("every tool is in sight", await ev(`(e=>e.scrollHeight<=e.clientHeight+1)(document.querySelector("#outils"))`));
  for (const b of ["#tete", "#outils", "#panneau", "#pied"]) {
    const q = await dedans(`${b}, ${b} button`);
    ok(b + " fits the screen", !q, q);
  }
  await survole(...(await ou(`document.querySelector("#outils button")`)));
  await attend(600);
  ok("no error in the page", !N.erreurs.length, N.erreurs.join(" / ").slice(0, 600));
} catch (e) {
  rates++;
  console.log("FAILED", e.stack, N?.erreurs?.join(" / ").slice(0, 500));
} finally {
  await N?.ferme();
  s.kill();
  await attend(300);
  await rm(D, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
