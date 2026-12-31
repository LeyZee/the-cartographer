// dix-minutes.test.mjs - the page "Your first map, in ten minutes", followed to the letter by somebody who has nothing : no game, no Python, no map, a small screen. Then the mistakes such a person makes.
// node tests/dix-minutes.test.mjs [folder for the pictures] [width] [height]
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { ICI } from "../server/charger.mjs";
import { attend, debout, jusqua, navigateur } from "./navigateur.mjs";
const IM = process.argv[2],
  W = +process.argv[3] || 1366,
  H = +process.argv[4] || 700,
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = 4552,
  U = `http://127.0.0.1:${PORT}`,
  M = join(D, "maps"),
  DOC = join(D, "Documents"),
  vide = join(D, "Programs");
for (const d of [M, DOC, vide]) await mkdir(d);
if (IM) await mkdir(IM, { recursive: true });
const env = Object.fromEntries(
  Object.entries(process.env).filter(([k]) => !/^(CARTOGRAPHE_|BLENDER$|PATH$|ProgramFiles)/i.test(k)),
);
Object.assign(env, {
  PATH: dirname(process.execPath),
  ProgramFiles: vide,
  "ProgramFiles(x86)": vide,
  CARTOGRAPHE_CARTES: M,
  CARTOGRAPHE_DOCUMENTS: DOC,
  CARTOGRAPHE_GAME: "none",
});
let N,
  rates = 0,
  n = 0,
  S,
  dits = "";
const ok = (t, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", t, d);
  },
  C = "CARTOGRAPHE",
  leve = () => {
    S = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], { env });
    for (const s of [S.stdout, S.stderr])
      s.on("data", (x) => {
        dits += x;
      });
  };
leve();
try {
  await debout(U);
  const t0 = Date.now();
  N = await navigateur(U + "/home.html", W, H);
  const { ev, clic, glisse, touche, dit, photo } = N,
    P = async (t) => {
      if (IM) await photo(join(IM, `${H}-${String(++n).padStart(2, "0")}-${t}.png`));
    },
    voit = async (q, ms = 8000) => {
      const t = Date.now();
      while (Date.now() - t < ms) {
        if (await ev(q).catch(() => 0)) return Date.now() - t || 1;
        await attend(50);
      }
      return 0;
    };
  const ou = (q) =>
      ev(
        `(()=>{const e=${q};if(!e)return null;e.scrollIntoView({block:"nearest"});const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,h=document.elementFromPoint(x,y);return[x,y,!!h&&(e.contains(h)||h.contains(e))]})()`,
      ),
    presse = async (q, nom = q) => {
      const p = await ou(q);
      if (!p) throw Error("nothing to press: " + nom);
      if (!p[2]) ok(nom + " can be pressed, nothing is over it", 0);
      await clic(p[0], p[1]);
      await attend(150);
    },
    dans = (o, t) =>
      `[...document.querySelectorAll(${JSON.stringify(o)})].find(b=>(b.innerText||"").includes(${JSON.stringify(t)})||b.getAttribute("aria-label")===${JSON.stringify(t)})`,
    ecrit = async (q, t) => {
      await presse(q);
      await ev(`${q}.select()`);
      await dit("Input.insertText", { text: t });
      await attend(80);
    };
  const hors = (q) =>
    ev(
      `(()=>{const L=[];for(const e of document.querySelectorAll(${JSON.stringify(q)})){const r=e.getBoundingClientRect();if(!r.width)continue;if(r.right>innerWidth+1||r.left<-1||r.bottom>innerHeight+1||r.top<-1)L.push((e.innerText||e.id||e.className||e.tagName).slice(0,40)+" out")}return L.join(", ")})()`,
    );
  // 1. the home page, while the example is still being drawn
  await P("home");
  ok(
    "the page says the example is on its way, or shows it",
    await ev(`/being drawn|Example|Aubercourt/i.test(document.querySelector("#derniere").innerText)`),
  );
  await presse(dans("#faire button", "New map"), "New map");
  ok(
    "New map answers at once, even then",
    await voit(`!!document.querySelector("#boite input[type=text]")`, 1500),
    Date.now() - t0 + " ms after the first page",
  );
  await attend(600);
  await P("new-map");
  await ecrit(`document.querySelector("#boite input[type=text]")`, "My First Land");
  for (const [k, v] of [
    ["Hexes wide", 120],
    ["Hexes high", 90],
  ])
    await ecrit(`document.querySelector('#boite input[aria-label="${k}"]')`, String(v));
  const sud = await ev(`[...document.querySelectorAll("#boite button")].filter(b=>b.innerText.trim()==="S").length`);
  ok("the button S is there, once", sud === 1, String(sud));
  await presse(`[...document.querySelectorAll("#boite button")].find(b=>b.innerText.trim()==="S")`, "S");
  await attend(500);
  ok(
    "and it puts the sea there",
    await ev(
      `[...document.querySelectorAll("#boite button")].find(b=>b.innerText.trim()==="S").getAttribute("aria-pressed")==="true"`,
    ),
  );
  await P("new-map-filled");
  const plie = await ev(
    `(()=>{const b=document.querySelector("#boite"),r=[...document.querySelectorAll("#boite .barre button")].find(b=>/Begin/.test(b.innerText)).getBoundingClientRect();return[b.scrollHeight>b.clientHeight+1,r.bottom<=innerHeight]})()`,
  );
  ok("Begin is in sight without scrolling", plie[1], JSON.stringify(plie));
  await presse(dans("#boite button", "Begin"), "Begin");
  const t = await voit(`${C}.T.nom==="my-first-land"&&document.documentElement.dataset.pret==="1"`, 60000);
  ok("the map opens", t, t + " ms");
  await attend(1200);
  await P("opened");
  ok("its folder is in Documents", (await readdir(join(DOC, "Cartographer Maps"))).includes("My First Land"));
  if (await ev(`!document.querySelector("#guide").hidden`)) {
    console.log(
      "        first steps:",
      (await ev(`document.querySelector("#guide").innerText`)).replaceAll("\n", " | ").slice(0, 300),
    );
    await presse(`document.querySelector("#guide button")`);
  }
  // 2. the drawing, by hexes : [column, row], row 0 north
  await touche("0", "Digit0", 0);
  await touche("Escape", "Escape");
  const entiere = async () => {
      await presse(dans("button", "Whole map"), "Whole map");
      await attend(900);
    },
    pt = (c, l) =>
      ev(
        `(()=>{const {R,T,V}=${C},K=T.carte,x=(${c}+.5)*K.LX/K.W,z=K.LZ-(${l}+.5)*K.LZ/K.H,p=R.projette(V.cam,x,K.haut(x,z),z),r=document.querySelector("#toile").getBoundingClientRect();return p&&[r.left+p[0]*r.width,r.top+p[1]*r.height]})()`,
      ),
    libre = async () => {
      await attend(200);
      await voit(`!${C}.T.attente.length`);
    },
    passe = () => ev(`${C}.T.carte.passe.length`),
    mot = () => ev(`document.querySelector("#dit").innerText`),
    outil = async (t) => {
      await presse(
        `[...document.querySelectorAll("#outils button")].find(b=>b.getAttribute("aria-label")===${C}.OUTILS.find(o=>o.n===${JSON.stringify(t)}||o.t===${JSON.stringify(t)})?.n||(b.innerText||"").trim()===${JSON.stringify(t)})`,
        t,
      ).catch(() => presse(dans("#outils button", t), t));
      await attend(200);
    };
  const ligne = async (L, fin = true) => {
    for (const p of L) {
      const q = await pt(...p);
      await clic(...q);
      await attend(260);
    }
    if (fin) {
      await touche("Enter", "Enter");
      await attend(500);
    }
    await libre();
  };
  await entiere();
  ok("every tool is in sight", await ev(`(e=>e.scrollHeight<=e.clientHeight+1)(document.querySelector("#outils"))`));
  await touche("3", "Digit3");
  await attend(200);
  ok("3 takes the mountains", /Mountains/.test(await ev(`document.querySelector("#reglages").innerText`)));
  let k = await passe();
  await ligne([
    [1, 30],
    [30, 28],
    [60, 31],
    [90, 28],
    [118, 30],
  ]);
  ok("a range from edge to edge", (await passe()) === k + 1, await mot());
  await P("mountains");
  await touche("4", "Digit4");
  await attend(200);
  k = await passe();
  await ligne([
    [60, 20],
    [60, 43],
  ]);
  ok("a pass opens", (await passe()) === k + 1, await mot());
  await P("pass");
  await outil("River");
  k = await passe();
  await ligne([
    [84, 42],
    [80, 54],
    [84, 66],
    [82, 87],
  ]);
  ok("a river to the sea", (await passe()) === k + 1, await mot());
  await P("river");
  console.log("        after the river:", await mot());
  await outil("Town");
  ok(
    "the question about the river is gone with its tool",
    !(await ev(`document.querySelector("#suite").classList.contains("on")`)),
  );
  const nomV = `document.querySelector("#reglages input[type=text]")`;
  await ecrit(nomV, "Northwatch");
  k = await passe();
  await clic(...(await pt(60, 15)));
  await attend(500);
  await libre();
  ok("the town of the north", (await passe()) === k + 1, await mot());
  await ecrit(nomV, "Southmere");
  k = await passe();
  await clic(...(await pt(58, 60)));
  await attend(500);
  await libre();
  ok("the town of the south", (await passe()) === k + 1, await mot());
  await P("towns");
  await outil("Road");
  k = await passe();
  await ligne([
    [60, 15],
    [60, 21],
    [60, 42],
    [58, 60],
  ]);
  ok("the road between them", (await passe()) === k + 1, await mot());
  await P("road");
  console.log("        after the road:", await mot());
  await outil("Forest");
  k = await passe();
  await glisse([await pt(10, 40), await pt(25, 41), await pt(42, 42)]);
  await libre();
  ok("a forest at the foot", (await passe()) === k + 1, await mot());
  await P("forest");
  await outil("Borders");
  await attend(200);
  await presse(dans("#reglages button", "Share the land"), "Share the land");
  await attend(700);
  await libre();
  ok("the land is shared", (await ev(`${C}.T.carte.regions.length`)) === 2, await mot());
  await P("borders");
  await presse(dans("#onglets button", "Warnings"), "Warnings");
  await attend(1500);
  const al = await ev(`document.querySelector("#page").innerText`);
  console.log("        warnings:", al.replaceAll("\n", " | ").slice(0, 900));
  await P("warnings");
  const ct = await (await fetch(U + "/api/carte/my-first-land/controles")).json(),
    rouges = ct.warnings.filter((a) => a.level === "error" || a.grave || a.red);
  console.log(
    "        kinds:",
    JSON.stringify(Object.entries(Object.groupBy(ct.warnings, (a) => a.type)).map(([a, l]) => [a, l.length])),
  );
  ok("the river of the page reaches the sea", !ct.warnings.some((a) => a.type === "river_end"));
  ok("no real problem on the map of the page", !rouges.length, rouges.map((a) => a.text).join(" / "));
  for (let i = 0; i < 6; i++) {
    const f = await ev(
      `(()=>{const b=[...document.querySelectorAll("#page button")].find(b=>/Fix/.test(b.innerText)&&b.checkVisibility());if(!b)return 0;b.scrollIntoView({block:"nearest"});const r=b.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2,b.innerText]})()`,
    );
    if (!f) break;
    k = await passe();
    await clic(f[0], f[1]);
    ok(
      "a repair pressed sleeps until the list is read again",
      await jusqua(() => ev(`![...document.querySelectorAll("#page .choix button")].some(b=>b.disabled)`), 20000),
    );
    await libre();
    console.log("        pressed", f[2], "->", (await passe()) - k, "gesture,", await mot());
  }
  await P("fixed");
  await outil("Measure");
  await entiere();
  await clic(...(await pt(60, 15)));
  await attend(300);
  await clic(...(await pt(58, 60)));
  await attend(1200);
  const m = await ev(`document.querySelector("#reglages").innerText`);
  ok(
    "one press for all the mountains past the edge",
    !(await (await fetch(U + "/api/carte/my-first-land/controles")).json()).warnings.some((a) => a.type === "off_edge"),
  );
  ok("the march is counted", /turn/.test(m), m.replaceAll("\n", " | ").slice(0, 300));
  await P("march");
  await touche("c", "KeyC");
  await attend(900);
  await P("compare");
  await touche("Escape", "Escape");
  await attend(300);
  ok("Escape leaves the comparison", !(await ev(`!document.querySelector("#glissoir").hidden`)));
  await touche("c", "KeyC");
  await attend(500);
  await outil("Forest");
  ok("choosing a brush closes the comparison", await ev(`document.querySelector("#glissoir").hidden`));
  await touche("m", "KeyM");
  await attend(1800);
  await P("parchment");
  await touche("Escape", "Escape");
  await attend(500);
  // 3. mistakes. Each one must be said in a sentence, and cost nothing
  const faute = async (nom, f, veut) => {
    const a = await passe(),
      e0 = N.erreurs.length;
    await f();
    await attend(500);
    await libre();
    const d = await mot();
    ok(
      `mistake: ${nom}`,
      N.erreurs.length === e0 && (!veut || veut.test(d)),
      `${(await passe()) - a} gesture, says "${d}"`,
    );
  };
  await outil("Town");
  await ecrit(nomV, "Southmere");
  await faute("a town with a name already taken", async () => clic(...(await pt(30, 60))));
  await faute("a town in the sea", async () => clic(...(await pt(20, 89))));
  await faute("a town in the mountains", async () => clic(...(await pt(30, 29))));
  await faute("a town on another town", async () => clic(...(await pt(59, 61))));
  await ecrit(nomV, "");
  await faute("a town without a name", async () => clic(...(await pt(20, 60))));
  await P("mistakes-town");
  await outil("Road");
  await faute("a road of one point", async () => {
    await clic(...(await pt(20, 70)));
    await touche("Enter", "Enter");
  });
  await touche("Escape", "Escape");
  await faute("a road into the sea", async () =>
    ligne([
      [58, 60],
      [40, 89],
    ]),
  );
  await outil("River");
  await faute("a river uphill", async () =>
    ligne([
      [40, 50],
      [40, 31],
    ]),
  );
  await outil("Pass");
  await faute("a pass where there is no mountain", async () =>
    ligne([
      [20, 60],
      [30, 66],
    ]),
  );
  await P("mistakes-lines");
  await outil("Mountains");
  await faute("mountains over a town", async () =>
    ligne([
      [50, 60],
      [66, 60],
    ]),
  );
  await P("mistakes-mountain");
  {
    let z = await passe();
    await touche("z", "KeyZ", 2);
    await libre();
    ok("Ctrl+Z takes them back", (await passe()) === z - 1, await mot());
  }
  await outil("Select");
  await faute("Delete with nothing chosen", async () => touche("Delete", "Delete"));
  // 4. the small black window is closed while drawing ; then opened again
  const av = await passe();
  S.kill();
  await attend(900);
  await outil("Sculpt");
  await glisse([await pt(20, 66), await pt(28, 68)]);
  await attend(1500);
  const dh = await ev(`document.body.innerText`);
  ok(
    "closed while drawing: the window says it",
    /not answer|closed|kept|start|again/i.test((await mot()) + (await ev(`document.querySelector("#tete").innerText`))),
    `${await mot()} | ${(await ev(`document.querySelector("#tete").innerText`)).replaceAll("\n", " ")}`,
  );
  ok("and the red button stays whole", !(await hors("#tete button")), await hors("#tete button"));
  await P("server-closed");
  leve();
  await debout(U);
  const rv = await voit(`!${C}.T.attente.length`, 20000);
  await attend(800);
  ok(
    "opened again: the stroke made meanwhile is kept",
    rv &&
      (await (await fetch(U + "/api/carte/my-first-land/etat")).json()).seq !== undefined &&
      (await passe()) === av + 1,
    `${av} -> ${await passe()}, ${await mot()}`,
  );
  await dit("Page.navigate", { url: U + "/home.html" });
  await attend(600);
  await voit(`document.documentElement.dataset.pret==="1"`);
  S.kill();
  await attend(600);
  leve();
  await debout(U);
  await dit("Page.reload");
  await attend(500);
  await voit(`document.documentElement.dataset.pret==="1"`);
  await attend(400);
  const h2 = await ev(`document.querySelector("#derniere").innerText`);
  ok("the next day, the first page knows the towns", /[23456] towns/.test(h2), h2.replaceAll("\n", " | "));
  await P("next-day");
  // 5. one spoiled map does not hide the others
  await mkdir(join(M, "spoiled", "base"), { recursive: true });
  await writeFile(join(M, "spoiled", "base", "scene.json"), "{ half a fi");
  await dit("Page.reload");
  await attend(500);
  await voit(`document.documentElement.dataset.pret==="1"`);
  await attend(300);
  ok(
    "a spoiled map is named, the others stay",
    await ev(
      `/First Land/.test(document.querySelector("#derniere").innerText)&&/Spoiled/.test(document.querySelector("#recentes").innerText)`,
    ),
    (await ev(`document.querySelector("main").innerText`)).replaceAll("\n", " | ").slice(0, 300),
  );
  await P("spoiled");
  ok(
    "no error in the page",
    !N.erreurs.filter((e) => !/Failed to fetch|ERR_CONNECTION/.test(e)).length,
    N.erreurs.join(" / ").slice(0, 800),
  );
  ok("no fault on the server's side", !/\n\s+at /.test(dits), dits.slice(-900));
} catch (e) {
  rates++;
  console.log("FAILED", e.stack, N?.erreurs?.join(" / ").slice(0, 500), dits.slice(-500));
} finally {
  await N?.ferme();
  S.kill();
  await attend(400);
  await rm(D, { recursive: true, force: true, maxRetries: 4, retryDelay: 200 }).catch(() => {});
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
