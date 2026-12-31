// node tests/jumeaux-vue.test.mjs [folder for the pictures] : linked copies with the mouse, as a stranger would : take three objects, link them, place two more, change one house, see the others follow.
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { attend, navigateur } from "./navigateur.mjs";
const IM = process.argv[2],
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = 4549,
  U = `http://127.0.0.1:${PORT}`;
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
  env: { ...process.env, CARTOGRAPHE_CARTES: D },
  stdio: "inherit",
});
let N,
  rates = 0;
const ok = (n, v, d = "") => {
  v || rates++;
  console.log(v ? "  ok  " : "FAILED", n, v ? "" : d);
};
try {
  await attend(900);
  N = await navigateur(U + "/?map=example", 1720, 980, IM ? 2 : 1);
  const { ev } = N,
    P = (n) => IM && N.photo(join(IM, n + ".png")),
    souris = (type, x, y, m = 0, n = 1) =>
      N.dit("Input.dispatchMouseEvent", {
        type,
        x,
        y,
        button: type === "mouseMoved" && !n ? "none" : "left",
        buttons: type === "mouseReleased" || !n ? 0 : 1,
        modifiers: m,
        clickCount: type === "mouseMoved" ? 0 : 1,
      });
  const ou = (x, z, h = 0.25) =>
      ev(
        `(()=>{const C=CARTOGRAPHE,c=C.T.carte,q=C.R.projette(C.V.cam,${x},c.haut(${x},${z})+${h},${z}),r=document.querySelector("canvas").getBoundingClientRect();return [r.left+q[0]*r.width,r.top+q[1]*r.height]})()`,
      ),
    clic = async (p, m = 0) => {
      await souris("mouseMoved", ...p, m, 0);
      await souris("mousePressed", ...p, m);
      await souris("mouseReleased", ...p, m);
      await attend(130);
    },
    bouton = (t) =>
      ev(
        `(()=>{const b=[...document.querySelectorAll("#reglages button")].find(b=>b.textContent.trim()===${JSON.stringify(t)});b?.click();return !!b})()`,
      ),
    boite = () => ev(`document.querySelector(".jumeaux")?.innerText||""`),
    dit = () => ev(`document.querySelector("#dit").textContent`),
    groupes = () =>
      ev(
        `(()=>{const g={};for(const i of CARTOGRAPHE.T.carte.inst.values())if(i.t?.set)(g[i.t.group]||=[]).push([i.t.part,+i.p[0].toFixed(2),+i.p[2].toFixed(2),Math.round(i.t.rot[1]),i.id]);return Object.values(g)})()`,
      ),
    touche = async (k, c = k) => {
      await N.touche(k, c);
      await attend(250);
    };
  // open ground near the middle of the map, seen close
  const [x, z] = await ev(
    `(()=>{const c=CARTOGRAPHE.T.carte;let m=null;for(let x=20;x<c.LX-20;x+=1.5)for(let z=16;z<c.LZ-16;z+=1.5){let d=99;for(const i of c.inst.values())d=Math.min(d,Math.hypot(i.p[0]-x,i.p[2]-z));for(const a of c.arb)if(!a.mort)d=Math.min(d,Math.hypot(a.x-x,a.z-z)*1.4);for(const r of c.eau)r.x.forEach((q,k)=>{d=Math.min(d,Math.hypot(q-x,r.z[k]-z)-1)});for(let a=0;a<6;a++)if(c.val("R",x+3*Math.cos(a),z+3*Math.sin(a)))d=0;if(!m||d>m[2])m=[x,z,d]}return m})()`,
  );
  const M = "rigidmodels/campaign/settlements/bretonnia/brt_",
    X = ".rigid_model_v2",
    H = [
      [M + "farm_wheat" + X, -1.6, 0, 0],
      [M + "house_1" + X, -0.2, 0.5, 30],
      [M + "house_2" + X, -0.5, -1, 100],
    ];
  for (const [m, a, b, y] of H)
    await ev(
      `CARTOGRAPHE.T.fait(${JSON.stringify({ op: "place", model: m, x: x + a, z: z + b, hold: "ground", rot: [0, y, 0] })})`,
    );
  await ev(
    `(()=>{const c=CARTOGRAPHE;c.choisitOutil(c.OUTILS.find(o=>o.id==="look"));Object.assign(c.but,{x:${x + 1.5},z:${z},l:13});Object.assign(c.cam,c.but)})()`,
  );
  await attend(1500);
  for (const [k, [, a, b]] of H.entries()) await clic(await ou(x + a, z + b), k ? 8 : 0);
  ok("three objects taken, and it is offered", /Make it a linked set/.test(await boite()), await boite());
  await P("linked-offer");
  await bouton("Make it a linked set");
  await attend(300);
  ok("linked : one copy", /3 pieces.*one copy on this map/s.test(await boite()), await boite());
  await bouton("Place another");
  await attend(200);
  await clic(await ou(x + 3.6, z + 2.2, 0));
  await attend(450);
  await clic(await ou(x + 4, z - 2.4, 0));
  await attend(300);
  await touche("Escape", "Escape");
  let G = await groupes();
  ok("two clicks, two more copies", G.length === 3 && G.every((g) => g.length === 3), JSON.stringify(G));
  ok("the sheet counts them", /3 copies on this map/.test(await boite()), await boite());
  await P("linked-three");
  // one house, by a double click ; then its slider
  const p1 = await ou(x + H[1][1], z + H[1][2]);
  await attend(500);
  await clic(p1);
  await attend(600);
  await souris("mouseMoved", ...p1, 0, 0);
  for (let k = 0; k < 2; k++) {
    await souris("mousePressed", ...p1);
    await souris("mouseReleased", ...p1);
    await attend(60);
  }
  await attend(300);
  ok("a double click takes one piece", /done in every copy/.test(await boite()), await boite());
  await P("linked-piece");
  const av = await groupes();
  await ev(
    `(()=>{const e=[...document.querySelectorAll("#reglages input[type=range]")].find(e=>/Facing/i.test(e.getAttribute("aria-label")||e.closest(".champ")?.textContent||""));e.value=210;e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}))})()`,
  );
  await attend(500);
  G = await groupes();
  const tour = (A, B) => A.map((g, i) => g.filter((q, j) => q[3] !== B[i][j][3]).length);
  ok("turned with its slider : one house in each copy", tour(av, G).join() === "1,1,1", JSON.stringify([av, G]));
  ok("and it is said", /2 linked copies followed/.test(await dit()), await dit());
  const a0 = await groupes(),
    p2 = await ou(x + H[1][1], z + H[1][2]);
  await souris("mouseMoved", ...p2, 0, 0);
  await souris("mousePressed", ...p2);
  for (let k = 1; k <= 12; k++) {
    await souris("mouseMoved", p2[0] + k * 5, p2[1] + k * 3);
    await attend(16);
  }
  const direct = (await groupes()).filter((g, i) =>
    g.some((q, j) => Math.hypot(q[1] - a0[i][j][1], q[2] - a0[i][j][2]) > 0.05),
  ).length;
  await souris("mouseReleased", p2[0] + 60, p2[1] + 36);
  await attend(500);
  G = await groupes();
  ok("dragged : the others move under the hand", direct === 3, direct);
  ok(
    "dragged : one house in each copy",
    G.every((g, i) => g.filter((q, j) => Math.hypot(q[1] - a0[i][j][1], q[2] - a0[i][j][2]) > 0.05).length === 1),
    JSON.stringify([a0, G]),
  );
  await P("linked-followed");
  await ev(`CARTOGRAPHE.T.annule()`);
  await attend(300);
  ok("one undo", JSON.stringify(await groupes()) === JSON.stringify(a0));
  await bouton("See the next one");
  await attend(900);
  ok("the next copy, whole", /Moved whole/.test(await boite()), await boite());
  await bouton("Let this one go");
  await attend(300);
  ok("let go", (await groupes()).length === 2 && /Make it a linked set/.test(await boite()), await boite());
  ok("the server has the same map", (await (await fetch(U + "/api/carte/example/etat")).json()).objects > 0);
  ok("no error in the page", !N.erreurs.length, N.erreurs.join(" | ").slice(0, 400));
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
