// node tests/rules-vue.test.mjs [folder for the pictures, or -] [fr] : snow, land rules and their sheet, by the mouse, in the window ; then the same map opened again from what its export carries
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { ICI, charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { peinture } from "../app/painted.js";
import { attend, debout, navigateur } from "./navigateur.mjs";
import { balaie } from "../server/fermer.mjs";
const IM = process.argv[2] === "-" ? "" : process.argv[2],
  FR = process.argv[3] === "fr",
  PORT = FR ? 4557 : 4556,
  U = `http://127.0.0.1:${PORT}`,
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  J = JSON.stringify,
  lie = (n) => cp(BASE, join(D, n, "base"), { recursive: true });
const BASE = await exemple();
await mkdir(join(D, "example"));
await lie("example");
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
  stdio: "ignore",
  env: { ...process.env, CARTOGRAPHE_CARTES: D },
});
let N,
  rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok   " : "FAILED ", n, v ? "" : d);
  },
  journal = () =>
    fetch(`${U}/api/carte/example/journal`)
      .then((r) => r.json())
      .then((j) => j.ops),
  jusqua = async (f) => {
    for (let i = 0; i < 60; i++) {
      const v = await f();
      if (v) return v;
      await attend(200);
    }
    return null;
  };
try {
  await debout(U);
  N = await navigateur(`${U}/?map=example${FR ? "&lang=fr" : ""}`, 1500, 940);
  const { ev, clic, glisse, touche, photo } = N,
    C = "CARTOGRAPHE",
    P = (n) => IM && photo(join(IM, (FR ? "fr-" : "") + n + ".png")),
    ici = (x, z) =>
      ev(
        `(()=>{const c=${C},p=c.R.projette(c.V.cam,${x},c.T.carte.haut(${x},${z}),${z}),r=document.querySelector("#toile").getBoundingClientRect();return[r.left+p[0]*r.width,r.top+p[1]*r.height]})()`,
      ),
    texte = (q) => ev(`document.querySelector(${J(q)})?.textContent||""`),
    prend = (id) => ev(`${C}.choisitOutil(${C}.OUTILS.find(o=>o.id===${J(id)}))`),
    // a button of the sheet, pressed where it is : first brought into sight, like a person would
    presse = async (q) => {
      const p = await ev(
        `(()=>{const b=[...document.querySelectorAll("#fiche button, #fiche label, aside button, .puce")].find(${q});if(!b)return null;b.scrollIntoView({block:"center"});const r=b.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]})()`,
      );
      if (p) await clic(...p);
      await attend(250);
      return !!p;
    },
    dernier = async (f) =>
      jusqua(async () =>
        (await journal())
          .filter((o) => ["mark", "siege", "dress"].includes(o.op))
          .filter(f)
          .at(-1),
      );
  await ev(`document.querySelector("#guide button")?.click()`);
  await ev(`(()=>{const b=${C}.but;b.x=40;b.z=30;b.l=26;b.t=1.05;b.cap=0;0})()`);
  await jusqua(() => ev(`Math.abs(${C}.cam.l-26)<.05&&Math.abs(${C}.cam.z-30)<.05`));
  await attend(500);

  await touche("z", "KeyZ");
  ok(
    "Z takes the snow",
    (await ev(`document.querySelector("#outils [aria-pressed=true]")?.outerHTML||""`)).includes(FR ? "Neige" : "Snow"),
  );
  await glisse([await ici(36, 26), await ici(42, 25), await ici(46, 27)]);
  let o = await dernier((q) => q.what === "snow");
  ok("a stroke of snow is one gesture", o?.mode === "lay" && o.points.length > 1, J(o));
  const blanc = () => ev(`(()=>{const c=${C}.T.carte,q=c.C.N;return q?q.a.reduce((n,v)=>n+(v>200),0):0})()`);
  const n0 = await blanc();
  ok("it lies on the map", n0 > 100, n0);
  await P("rules-1-snow");
  await glisse([await ici(41, 25), await ici(43, 25)], { modifiers: 8 });
  o = await dernier((q) => q.what === "snow");
  ok("Shift melts", o?.mode === "melt" && (await blanc()) < n0, J(o));

  await prend("rules");
  await attend(300);
  for (const [w, v] of [
    ["climate", "marsh"],
    ["losses", "swamp"],
    ["battles", "mountain_pass"],
  ]) {
    await ev(`(()=>{const v=${C}.val.rules;v.what=${J(w)};v.pick[${J(w)}]="";0})()`);
    await prend("rules");
    await attend(300);
    const nom = await ev(
      `await (async()=>{const r=await import("/rules.js"),l=await import("/langue.js");return r.COUCHES[${J(w)}].L[${J(v)}].name})()`,
    );
    if (w === "battles")
      (await ev(`(()=>{const d=document.querySelector("details.reste");if(d)d.open=true;0})()`), await attend(200));
    const cle = await ev(
      `await (async()=>Object.keys((await import("/rules.js")).COUCHES[${J(w)}].L).indexOf(${J(v)}))()`,
    );
    ok(`${w}: its values are there`, (await ev(`document.querySelectorAll(".puce").length`)) > 5);
    await ev(`(()=>{${C}.val.rules.pick[${J(w)}]=${J(v)};0})()`);
    await prend("rules");
    await attend(200);
    ok(
      `${w}: the value held is shown`,
      (await ev(`document.querySelectorAll('.puce[aria-pressed="true"]').length`)) === 1,
      `${nom} ${cle}`,
    );
    await glisse([await ici(38, 33), await ici(43, 33)]);
    o = await dernier((q) => q.what === w);
    ok(`${w}: painted`, o?.value === v, J(o));
    await P("rules-2-" + w);
  }
  ok(
    "a value is chosen with the mouse",
    await presse(
      `b=>b.classList.contains("puce")&&b.getAttribute("aria-pressed")==="false"&&b.querySelector("small")?.textContent`,
    ),
  );
  ok("and it is held", (await ev(`${C}.val.rules.pick.battles`)) !== "mountain_pass");

  await ev(`(()=>{const v=${C}.val.rules;v.what="losses";v.pick.losses="snow";v.whole=true;0})()`);
  await prend("rules");
  await attend(200);
  await clic(...(await ici(36, 22)));
  await attend(500);
  ok(
    "without a region, it says what to do first",
    !(await journal()).some((q) => q.whole) && (FR ? /Frontières/ : /choose Borders/).test(await texte("#dit")),
    await texte("#dit"),
  );
  await fetch(`${U}/api/carte/example/op`, {
    method: "POST",
    headers: { "x-cartographe": "1" },
    body: J({ op: { op: "regions", id: "share", by: "you" }, by: "you" }),
  });
  await jusqua(() => ev(`${C}.T.carte.regions.length`));
  await clic(...(await ici(36, 22)));
  o = await dernier((q) => q.whole);
  const part = await ev(
    `await (async()=>{const r=await import("/rules.js"),c=${C}.T.carte;const f=r.finale(c,"losses"),n=Object.keys(r.LOSSES).indexOf("snow")+1;return String(f.reduce((a,v)=>a+(v===n),0))})()`,
  );
  ok("one click fills a whole region", o?.value === "snow" && +part > 200, `${J(o)} ${part}`);
  await ev(`(()=>{${C}.val.rules.whole=false;0})()`);

  await ev(`(()=>{${C}.val.rules.what="corruption";0})()`);
  await prend("rules");
  await attend(300);
  await glisse([await ici(38, 28), await ici(40, 28)]);
  o = await dernier((q) => q.what === "corruption");
  ok("corruption: painted", ["spread", "guard"].includes(o?.mode), J(o));
  await P("rules-3-corruption");

  await ev(`(()=>{${C}.val.rules.what="battles";0})()`);
  await prend("rules");
  await attend(300);
  const villes = await ev(`document.querySelectorAll(".sieges select").length`);
  await ev(
    `(()=>{const q=document.querySelector(".sieges select");q.value="emp_fort";q.dispatchEvent(new Event("change",{bubbles:true}));0})()`,
  );
  o = await dernier((q) => q.op === "siege");
  ok("each town chooses the map of its siege", villes === 4 && o?.map === "emp_fort", `${villes} ${J(o)}`);

  await ev(
    `[...document.querySelectorAll("#onglets button")].find(b=>/${FR ? "Historique" : "History"}/.test(b.textContent)).click()`,
  );
  await attend(400);
  const dit = await ev(`document.querySelector("#onglets")?.parentElement.textContent`);
  ok(
    "the history tells it in words",
    (FR ? /Neige posée/ : /Laid snow/).test(dit) && (FR ? /Champ de bataille/ : /Battlefield: Mountain pass/).test(dit),
    dit?.slice(0, 400),
  );
  await P("rules-4-history");
  if (FR) {
    const m = await ev(`(await import("/langue.js")).manquants().filter((q) => !/The Cartographer$/.test(q))`);
    ok("everything is in French", !m.length, m.join(" | "));
  }
  const faits = (await journal()).length;
  await ev(`document.querySelector("#toile").focus()`);
  await touche("z", "KeyZ", 2);
  ok("one undo takes one of them back", await jusqua(async () => (await journal()).length === faits - 1));

  // what its export carries, laid on a new map : the window shows it at once
  const { sc, b } = await charge("example", D),
    c = new Carte(sc, b);
  for (const q of await journal()) c.applique(q);
  await mkdir(join(D, "again"));
  await lie("again");
  const f = join(D, "again", "base", "scene.json"),
    scene = JSON.parse(await readFile(f, "utf8"));
  await writeFile(f, J({ ...scene, nom: "again", painted: true }));
  await writeFile(join(D, "again", "base", "painted.json"), J(peinture(c, (q) => deflateSync(q).toString("base64"))));
  await N.dit("Page.navigate", { url: `${U}/?map=again` });
  await attend(1500);
  await N.pret();
  const pareil = await ev(`(()=>{const q=${C}.T.carte.C.N;let h=0;if(q)for(const v of q.a)h=(h*31+v)>>>0;return h})()`);
  let h = 0;
  for (const v of c.C.N.a) h = (h * 31 + v) >>> 0;
  ok("opened again from its export, the paint is there", pareil === h, `${pareil} ${h}`);
  ok("no error in the page", !N.erreurs.length, N.erreurs.join(" ; "));
} catch (e) {
  rates++;
  console.log("FAILED ", e.stack);
} finally {
  await N?.ferme?.();
  s.kill();
  balaie?.();
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
