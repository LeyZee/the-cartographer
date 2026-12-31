// fenetre.test.mjs - every hand tool, with a real mouse, on a throwaway copy of a map.     node tests/fenetre.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { balaie } from "../server/fermer.mjs";
import { attend, navigateur } from "./navigateur.mjs";
const IM = process.argv[2],
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = 4533,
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
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, d);
};
const journal = async () => (await (await fetch(U + "/api/carte/example/journal")).json()).ops,
  poste = (a, b) =>
    fetch(`${U}/api/carte/example/${a}`, {
      method: "POST",
      headers: { "x-cartographe": "1" },
      body: JSON.stringify(b),
    }).then((r) => r.json());
const jusque = async (f) => {
  for (let i = 0; i < 60; i++) {
    if (await f()) return true;
    await attend(100);
  }
  return false;
}; // a busy computer answers later : wait for the state, never for a fixed time
try {
  await attend(900);
  N = await navigateur(U + "/");
  const { ev, clic, glisse, touche, photo, survole, roule } = N,
    P = async (n) => IM && (await photo(join(IM, n + ".png"))),
    derniere = async () => (await journal()).at(-1) || {},
    C = "CARTOGRAPHE",
    outil = async (n) => {
      await touche(n, { 0: "Digit0", "-": "Minus", "=": "Equal" }[n] || "Digit" + n);
      await attend(60);
    },
    vu = { id: null },
    der = async (n, f, d) => {
      let o;
      for (let i = 0; i < 46; i++) {
        await attend(130);
        o = await derniere();
        if (o.op === f && o.id !== vu.id) break;
      }
      vu.id = o.id;
      ok(n, o.op === f, `${o.op} ${JSON.stringify(d ? d(o) : "")}`);
      return o;
    };
  // camera
  const x0 = await ev(C + ".but.x");
  await glisse([
    [900, 500],
    [700, 480],
  ]);
  ok("drag travels", (await ev(C + ".but.x")) > x0 + 2);
  await glisse(
    [
      [900, 500],
      [980, 500],
    ],
    { button: "right", buttons: 2 },
  );
  ok("right-drag turns", Math.abs(await ev(C + ".but.cap")) > 5);
  const l0 = await ev(C + ".but.l");
  await roule(900, 500, -300);
  await attend(60);
  ok("wheel moves closer", (await ev(C + ".but.l")) < l0);
  await ev(`Object.assign(${C}.but,{x:58,z:20,cap:0,l:29.6,t:.647})`);
  await attend(700);
  // the right button, pressed without a move, steps back as in the game ; and in full view the edges travel
  {
    const droit = { button: "right", buttons: 2 },
      n0 = (await journal()).length,
      cap = await ev(C + ".but.cap");
    await outil("3");
    await clic(700, 500);
    await attend(400);
    await clic(820, 520);
    await attend(400);
    ok("two points of a crest", (await ev(C + ".pts")) === 2, await ev(C + ".pts"));
    await clic(900, 480, droit);
    ok("a right click takes back one point", (await ev(C + ".pts")) === 1 && (await ev(C + ".outil")) === "ridge");
    await clic(900, 480, droit);
    await clic(900, 480, droit);
    ok("then puts the tool down", (await ev(C + ".outil")) === "look");
    ok(
      "and neither turned the view nor drew anything",
      (await ev(C + ".but.cap")) === cap && (await journal()).length === n0,
    );
    await ev(`document.querySelector("#toile").focus()`);
    await survole(800, 450);
    await touche("f", "KeyF");
    ok("full view", await jusque(() => ev(`document.body.classList.contains("plein")`)));
    await attend(700);
    const [w, x0] = await ev(`[innerWidth, ${C}.but.x]`);
    await survole(w - 1, 450);
    await attend(600);
    const x1 = await ev(C + ".but.x");
    ok("an edge travels", x1 > x0 + 1, `${x0} ${x1}`);
    await survole(800, 450);
    await attend(150);
    const x2 = await ev(C + ".but.x");
    await attend(400);
    ok("and stops when the mouse comes back", Math.abs((await ev(C + ".but.x")) - x2) < 0.01);
    await touche("f", "KeyF");
    await jusque(() => ev(`!document.body.classList.contains("plein")`));
    await attend(700);
    const x3 = await ev(C + ".but.x");
    await survole(w - 1, 450);
    await attend(400);
    ok("nothing moves by the edges in the usual window", Math.abs((await ev(C + ".but.x")) - x3) < 0.01);
    await survole(800, 450);
    await ev(`Object.assign(${C}.but,{x:58,z:20,cap:0,l:29.6,t:.647})`);
    await attend(700);
  }
  // two lights : the game's is cold, the neutral one white ; the choice is kept
  const froid = () =>
    ev(
      `(()=>{const c=${C}.R.image(${C}.V,{x:58,z:20,d:24,h:18,cap:0},160,90,{lumiere:localStorage.getItem("cartographer-light")||"neutral"}),d=c.getContext("2d").getImageData(0,45,160,45).data;let r=0,b=0;for(let i=0;i<d.length;i+=4){r+=d[i];b+=d[i+2]}return b/r})()`,
    );
  ok("a new map opens in a neutral light", !(await ev(`localStorage.getItem("cartographer-light")`)));
  await touche("i", "KeyI");
  await attend(200);
  const f0 = await froid();
  await touche("i", "KeyI");
  await attend(200);
  const f1 = await froid();
  ok(
    "I : from the light of the game to a neutral one",
    (await ev(`localStorage.getItem("cartographer-light")`)) === "neutral" && f0 > f1 * 1.15,
    [f0, f1].map((v) => v.toFixed(2)).join(" > "),
  );
  await touche("i", "KeyI");
  await attend(100);
  ok("and back", (await ev(`localStorage.getItem("cartographer-light")`)) === "game");
  // the pictures answer : every button has a name, a picture, and a card when the pointer stays on it
  const muets = await ev(
    `[...document.querySelectorAll("#outils button,#gestes button,#actions button,#calques button,#reglages button")].filter(b=>!b.getAttribute("aria-label")||!b.querySelector("svg,img")).length`,
  );
  ok("every button has a name and a picture", muets === 0, muets);
  const cartes = async (sel, n) => {
    let bon = 0;
    for (let i = 0; i < n; i++) {
      const p = await ev(
        `(()=>{const e=document.querySelectorAll("${sel}")[${i}],r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,e.getAttribute("aria-label")]})()`,
      );
      await survole(p[0], p[1]);
      for (
        let k = 0;
        k < 12 &&
        !(await ev(
          `document.querySelector("#bulle").classList.contains("on")&&document.querySelector("#bulle b")?.textContent.startsWith(${JSON.stringify(p[2])})`,
        ));
        k++
      )
        await attend(100);
      if (
        await ev(
          `(()=>{const b=document.querySelector("#bulle"),r=b.getBoundingClientRect();return b.classList.contains("on")&&b.querySelector("b")?.textContent.startsWith(${JSON.stringify(p[2])})&&r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()`,
        )
      )
        bon++;
      else console.log("       no card:", p[2]);
    }
    return bon;
  };
  ok("cards of the tools", (await cartes(".o", 12)) === 12);
  ok("cards of the head", (await cartes("#gestes button:not(:disabled),#actions .u,#calques .u", 5)) === 5);
  await survole(900, 500);
  // strokes
  await outil("2");
  await glisse([
    [420, 600],
    [560, 640],
    [640, 600],
  ]);
  await der("sculpt", "sculpt", (o) => [o.mode, o.points.length]);
  await glisse(
    [
      [700, 700],
      [760, 700],
    ],
    { modifiers: 8 },
  );
  await der("shift lowers", "sculpt", (o) => o.mode);
  ok("shift gives lower", (await derniere()).mode === "lower");
  await outil("7");
  await glisse([
    [300, 700],
    [420, 740],
  ]);
  await der("forest", "forest");
  await outil("8");
  await glisse([
    [300, 500],
    [380, 520],
  ]);
  await der("ground", "ground", (o) => o.texture);
  await P("t-ground");
  await survole(600, 640);
  await touche("o", "KeyO");
  await outil("2");
  await glisse([
    [420, 620],
    [560, 650],
  ]);
  await der("another tool lets the dropper go", "sculpt", (o) => o.mode);
  await outil("-");
  await glisse([
    [520, 760],
    [560, 780],
  ]);
  await der("close the way", "terrain", (o) => o.mode);
  await touche("j", "KeyJ");
  // lines
  await outil("3");
  for (const p of [
    [250, 420],
    [420, 380],
    [560, 420],
  ]) {
    await clic(...p);
    await attend(350);
  }
  await survole(600, 460);
  await attend(200);
  await P("t-ridge-draft");
  await touche("Enter", "Enter");
  await der("mountain range", "ridge", (o) => o.points.length);
  await outil("5");
  await glisse([
    [330, 560],
    [480, 600],
    [600, 560],
  ]);
  await touche("Enter", "Enter");
  await der("river", "river", (o) => o.points.length);
  {
    const m = await ev(`document.querySelector("#dit").textContent`);
    ok("it says who crosses the river", /wade|bridge|cuts/.test(m), m);
    await P("t-river-said");
  }
  await outil("6");
  await clic(260, 640);
  await attend(350);
  await clic(480, 680);
  await attend(350);
  await clic(700, 660);
  await clic(700, 660);
  await der("road, double click", "road", (o) => o.points.length);
  await outil("4");
  await clic(300, 330);
  await attend(350);
  await clic(500, 480);
  await touche("Enter", "Enter");
  await der("pass", "pass", (o) => o.width);
  // town and objects
  await outil("9");
  await clic(400, 800);
  await der("a town nobody named takes a name", "town", (o) => [o.name]);
  await touche("z", "KeyZ", 2);
  ok("and one undo takes it back", await jusque(async () => (await derniere()).op === "pass"));
  await ev(
    `(()=>{const i=document.querySelector("#reglages input[type=text]");i.value="Testville";i.dispatchEvent(new Event("input"))})()`,
  );
  await clic(400, 800);
  await der("town", "town", (o) => [o.name, o.rank]);
  await outil("0");
  await attend(1500);
  await P("t-objects");
  for (let i = 0; i < 100 && !(await ev(`!!document.querySelector(".etal .porte")`)); i++) await attend(100);
  await ev(
    `document.querySelector(".vues [aria-label='On this map']").click();document.querySelectorAll(".etal .prise")[3].click()`,
  );
  await attend(200);
  await clic(620, 760);
  const ob = await der("object", "place", (o) => o.model.split("/").pop());
  // select, move, turn, remove
  await outil("1");
  const q = await ev(
    `(()=>{const c=${C},i=[...c.T.carte.inst.values()].at(-1),y=c.T.carte.yDe(i)+c.T.carte.hauteurObjet(i)*.4,p=c.R.projette(c.V.cam,i.p[0],y,i.p[2]),r=document.querySelector("#toile").getBoundingClientRect();return [r.left+p[0]*r.width,r.top+p[1]*r.height,i.id]})()`,
  );
  await clic(q[0], q[1]);
  const sel = await ev(`[...${C}.R.choisi][0]`);
  ok("click selects", sel === q[2], sel + " / " + q[2]);
  await P("t-selected");
  if (sel) {
    await glisse([
      [q[0], q[1]],
      [q[0] + 90, q[1] - 30],
    ]);
    await der("drag moves", "move", (o) => [o.x, o.z]);
    await touche("Delete", "Delete");
    await der("delete removes", "remove");
  }
  // undo, redo, both sides stay the same ; the AI arriving meanwhile
  const n = (await journal()).length;
  await touche("z", "KeyZ", 2);
  await touche("z", "KeyZ", 2);
  ok("undo twice", await jusque(async () => (await journal()).length === n - 2));
  await touche("y", "KeyY", 2);
  ok("redo once", await jusque(async () => (await journal()).length === n - 1));
  await poste("op", { op: { op: "shape", points: [[50, 50]], radius: 4, amount: 2 }, by: "AI" });
  await attend(300);
  const empreinte = `(()=>{const c=${C}.T.carte,h=a=>{let s=0;const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);for(let i=0;i<b.length;i++)s=(s*31+b[i])|0;return s};return [h(c.C.H.a),h(c.C.S.a),h(c.C.T.a),h(c.C.R.a),c.inst.size,c.arb.filter(a=>!a.mort).length,c.passe.length].join()})()`,
    e1 = await ev(empreinte);
  await N.dit("Page.reload");
  await attend(500);
  await N.pret();
  const e2 = await ev(empreinte);
  ok("reopened map is identical", e1 === e2, e1 === e2 ? "" : e1 + "\n        " + e2);
  // the redo stack is the server's : a freshly opened window must follow it
  await poste("annuler", { n: 2, force: true });
  await N.dit("Page.reload");
  await attend(500);
  await N.pret();
  await poste("refaire", { n: 2 });
  ok("redo after reopening", await jusque(async () => (await ev(empreinte)) === e1));
  await P("t-chronicle");
  // compare, parchment, measure, tabs
  await touche("c", "KeyC");
  await attend(900);
  await P("t-compare");
  await touche("c", "KeyC");
  await touche("m", "KeyM");
  await attend(1500);
  await P("t-parchment");
  await touche("Escape", "Escape");
  await outil("=");
  await ev(`Object.assign(${C}.but,{x:40,z:26,l:60,t:.9})`);
  await attend(900);
  await clic(500, 420);
  await clic(1100, 560);
  await attend(400);
  await P("t-measure");
  ok(
    "measure",
    await ev(`/turns|closed/.test(document.querySelector("#reglages").textContent)`),
    await ev(`document.querySelector("#reglages").innerText.split("\\n").slice(-4).join(" ")`),
  );
  await ev(`document.querySelector("#onglets [data-k=alertes]").click()`);
  await attend(1300);
  await P("t-warnings");
  await ev(`document.querySelector("#onglets [data-k=marches]").click()`);
  await attend(200);
  await ev(`document.querySelector("tbody tr:nth-child(5)").click()`);
  await attend(900);
  await P("t-marches");
  // a river is picked, pulled, given to the ships, and put back
  {
    await touche("1", "Digit1");
    await ev(
      `(()=>{const c=${C},r=c.T.carte.eau[0],i=Math.floor(r.x.length*.42);Object.assign(c.but,{x:r.x[i],z:r.z[i],l:34,t:.95,cap:0})})()`,
    );
    await attend(1400);
    const a = await ev(
        `(()=>{const c=${C},r=c.T.carte.eau[0],q=document.querySelector("#toile").getBoundingClientRect(),m=Math.floor(r.x.length*.42);for(let k=0;k<160;k++){const i=m+(k%2?1:-1)*(k>>1),p=r.x[i]!=null&&c.R.projette(c.V.cam,r.x[i],c.T.carte.haut(r.x[i],r.z[i]),r.z[i]);if(p&&p[0]>.15&&p[0]<.8&&p[1]>.25&&p[1]<.8&&!c.R.objet(c.V,p[0],p[1]))return [q.left+p[0]*q.width,q.top+p[1]*q.height,r.id]}return [0,0,"no free water"]})()`,
      ),
      avant = await ev(empreinte),
      n0 = (await journal()).length;
    await clic(a[0], a[1]);
    ok(
      "a click picks the river",
      await jusque(async () => /Pull it/.test(await ev(`document.querySelector("#reglages").textContent`))),
    );
    await glisse([
      [a[0], a[1]],
      [a[0] + 30, a[1] - 40],
      [a[0] + 50, a[1] - 70],
    ]);
    await attend(700);
    let o = await derniere();
    ok(
      "pulled, it takes another course",
      o.op === "bend" && o.target === a[2] && (await journal()).length === n0 + 1,
      o.op,
    );
    await P("t-river");
    await clic(
      ...(await ev(
        `(()=>{const b=[...document.querySelectorAll("#reglages .choix button")].at(-1).getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()`,
      )),
    );
    await jusque(async () => (await derniere()).op === "current");
    o = await derniere();
    const large = await ev(`2*Math.max(...${C}.T.carte.eau[0].demi)>=1.6*${C}.T.carte.UX`);
    ok("ships sail it, if it is wide enough", large ? o.op === "current" && o.kind === "ships" : o.op === "bend", o.op);
    for (let k = (await journal()).length; k > n0; k--) {
      await touche("z", "KeyZ", 2);
      await jusque(async () => (await journal()).length < k);
    }
    ok("undone, the river is back to the bit", await jusque(async () => (await ev(empreinte)) === avant));
  }
  // the land is shared, held with a click, pushed with a drag
  {
    // march times under the hand : a road led from one town to the next
    const [A, B, coupe] = await ev(
      `(()=>{const c=${C}.T.carte,V=c.villes,A=V[0],B=[...V].sort((p,q)=>Math.hypot(p.x-A.x,p.z-A.z)-Math.hypot(q.x-A.x,q.z-A.z))[1];Object.assign(${C}.but,{x:(A.x+B.x)/2,z:(A.z+B.z)/2,l:50,t:1.05,cap:0});let f=1;try{${C}.T.fait({op:"unroad",radius:3,points:[[(A.x+B.x)/2,(A.z+B.z)/2]]})}catch{f=0}return[[A.x,A.z],[B.x,B.z],f]})()`,
    );
    await attend(1600);
    const ecr = (p) =>
        ev(
          `(()=>{const c=${C},q=c.R.projette(c.V.cam,${p[0]},c.T.carte.haut(${p}),${p[1]}),r=document.querySelector("#vue canvas").getBoundingClientRect();return[r.left+q[0]*r.width,r.top+q[1]*r.height]})()`,
        ),
      p = await ecr(A),
      q = await ecr(B),
      va = (type, a, k = {}) => N.dit("Input.dispatchMouseEvent", { type, x: a[0], y: a[1], button: "none", ...k });
    await ev(`${C}.choisitOutil(${C}.OUTILS.find(o=>o.id==="road"))`);
    await clic(...p);
    for (let i = 1; i <= 6; i++) {
      await va("mouseMoved", [p[0] + ((q[0] - p[0]) * i) / 6, p[1] + ((q[1] - p[1]) * i) / 6]);
      await attend(150);
    }
    let t = "";
    for (let i = 0; i < 40 && !/\u2192/.test(t); i++) {
      await attend(100);
      t = await ev(`document.querySelector("#trajets.on")?.innerText||""`);
    }
    ok("a road being led says what it does to the marches", /\u2192/.test(t), t.replace(/\n/g, " | "));
    await touche("Escape", "Escape");
    await attend(500);
    ok("  and says no more once it is dropped", !(await ev(`!!document.querySelector("#trajets.on")`)));
    if (coupe) await ev(`${C}.T.annule()`);
    await attend(500);
  }
  {
    await touche("Escape", "Escape");
    await touche("x", "KeyX");
    await attend(200);
    await ev(`document.querySelector("#reglages .gros").click()`);
    await der("the land is shared", "regions");
    await ev(`(()=>{const c=${C},k=c.T.carte,v=k.villes[0];Object.assign(c.but,{x:v.x,z:v.z,l:70,t:1.1,cap:0})})()`);
    await attend(1400);
    const n = (await journal()).length,
      h = `${C}.T.carte.C.P.a.reduce((s,v,i)=>(s*31+v*i)|0,0)`,
      a = await ev(h);
    await clic(800, 520);
    await attend(200);
    ok(
      "a click only holds a region",
      (await journal()).length === n && (await ev(`!!document.querySelector("#reglages h3")`)),
    );
    await glisse([
      [800, 520],
      [600, 520],
      [330, 540],
    ]);
    await der("its border is pushed", "claim", (o) => o.points.length);
    ok("the land changed hands", (await ev(h)) !== a);
    await touche("z", "KeyZ", 2);
    await attend(300);
    ok("and goes back", (await ev(h)) === a);
    await P("t-regions");
  }
  {
    const vue = () => ev(`(b=>[b.x,b.z,b.l].map(v=>v.toFixed(2)).join())(${C}.but)`),
      page = () => ev(`(b=>b.open?b.querySelector("h2")?.textContent:"")(document.querySelector("#boite"))`),
      bouton = (n) =>
        ev(`[...document.querySelectorAll("#boite button")].find(b=>b.textContent.includes("${n}")).click()`);
    await touche("Escape", "Escape");
    await touche("1", "Digit1");
    await touche("Escape", "Escape");
    const a = await vue();
    await ev(`[...document.querySelectorAll("#vues button")].at(-1).click()`);
    await attend(1000);
    const b = await vue();
    await touche("Backspace", "Backspace");
    await attend(200);
    ok("one step back to where the eye was", a !== b && (await vue()) === a, [a, b].join(" | "));
    await ev(`document.querySelector("#titre").click()`);
    await jusque(async () => (await page()) === "Your maps");
    await bouton("New map");
    await jusque(async () => (await page()) === "New map");
    await touche("Escape", "Escape");
    ok("Escape goes back one page", await jusque(async () => (await page()) === "Your maps"), await page());
    await bouton("Size of");
    await jusque(async () => (await page()) === "Size of this map");
    await bouton("Back");
    ok("so does the button", await jusque(async () => (await page()) === "Your maps"));
    await touche("Escape", "Escape");
    ok("and then the page closes", await jusque(async () => (await page()) === ""));
  }
  ok("no error in the window", !N.erreurs.length, N.erreurs.join("\n"));
} catch (e) {
  rates++;
  console.log("FAILED", e.stack, N?.erreurs);
} finally {
  await N?.ferme();
  s.kill();
  await attend(300);
  balaie();
  await rm(D, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? rates + " failed" : "all good");
process.exit(rates ? 1 : 0);
