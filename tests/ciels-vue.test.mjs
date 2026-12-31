// node tests/ciels-vue.test.mjs [folder for the pictures, or -] [fr] : the light workshop in the window, pressed and pulled like a person would, on a copy of the example
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { attend, debout, jusqua, navigateur } from "./navigateur.mjs";
import { balaie } from "../server/fermer.mjs";
const IM = process.argv[2] === "-" ? "" : process.argv[2],
  FR = process.argv[3] === "fr",
  PORT = FR ? 4548 : 4549,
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
    }).then((r) => r.json()),
  C = "window.CARTOGRAPHE",
  lampes = () => fetch(U + "/api/lights").then((r) => r.json()),
  J = JSON.stringify;
try {
  await debout(U);
  N = await navigateur(`${U}/?map=example${FR ? "&lang=fr" : ""}`, 1720, 980);
  const { ev, clic, glisse, touche, photo } = N,
    P = (n) => IM && photo(join(IM, (FR ? "fr-" : "") + n + ".png")),
    Q = (x) => `document.querySelector(${J(x)})`;
  const ou = async (x) => {
      const p = await ev(
        `(e=>{if(!e)return null;e.scrollIntoView({block:"nearest"});const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2,r.left,r.width]})(${x})`,
      );
      if (!p) throw Error("not on the screen: " + x);
      return p;
    },
    au = async (x) => {
      await clic(...(await ou(x)).slice(0, 2));
      await attend(450);
    };
  const tuile = (m) => Q(`.lum .ciels [data-m=${m}]`),
    onglet = (k) => au(Q(`.onglets3 [data-o=${k}]`)),
    lum = () => ev(`JSON.stringify(${C}.R.lum.soleil.map(q=>q.map(v=>+v.toFixed(3))))`),
    tient = () =>
      ev(
        `(()=>{const p=document.querySelector("#reglages").getBoundingClientRect();return[...document.querySelectorAll("#reglages *")].filter(e=>e.getBoundingClientRect().right>p.right+1.5).map(e=>e.className||e.tagName).join()})()`,
      );
  await au(
    `[...document.querySelectorAll("#outils button")].find(b=>/${FR ? "Lumière et météo" : "Light and weather"}/.test(b.outerHTML))`,
  );
  ok(
    "the tool opens on a map without regions, for the whole map",
    await ev(
      `!!document.querySelector(".lum")&&document.querySelectorAll(".portee button")[2].getAttribute("aria-pressed")==="true"`,
    ),
  );
  ok("fourteen lights to pick", (await ev(`document.querySelectorAll(".lum .ciels [data-m]").length`)) === 14);
  let t = await tient();
  ok("nothing sticks out", !t, t);
  const nu = await lum();
  await P("light-1-open");

  await op({ op: "regions" });
  await attend(900);
  await ev(`${C}.but.x=${C}.T.carte.villes[0].x;${C}.but.z=${C}.T.carte.villes[0].z;0`);
  await attend(1200);
  const B = await ev(
    `(()=>{const r=document.querySelector("#toile").getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]})()`,
  );
  await clic(...B);
  await attend(700);
  const nom = await ev(`document.querySelector("#reglages h3")?.textContent`),
    ici = async () => (await etat()).regions.find((q) => q.name === nom)?.light,
    comme = async (l) => (await etat()).regions.filter((r) => J(r.light) === J(l)).length;
  ok(
    "a click takes the land",
    (await etat()).regions.some((r) => r.name === nom),
    nom,
  );
  await au(tuile("golden"));
  ok("a light is given by a click", (await ici())?.mood === "golden", J(await ici()));
  const or = await lum();
  ok("and the window shows it", or !== nu, or);
  await P("light-2-golden");

  const S = await ou(Q(".lum .soleil"));
  await glisse([S.slice(0, 2), [S[0] + 26, S[1] - 40]]);
  await attend(500);
  let l = await ici();
  ok("the sun is pulled on the picture", l?.set?.strength > 64e3 && l.set.colour, J(l));
  const M = await ou(Q(".lum .brume"));
  await glisse([M.slice(0, 2), [M[0], M[1] - 18]]);
  await attend(500);
  l = await ici();
  ok("the mist too, and the sun stays", l?.set?.haze && l.set.strength > 64e3, J(l));
  await P("light-3-hands");
  await touche("z", "KeyZ", 2);
  await attend(600);
  l = await ici();
  ok("one undo takes one hand back", l?.set?.strength && !l.set.haze, J(l));

  await onglet("workshop");
  for (const k of ["sun", "shadows", "sky", "mist", "colours", "weather"]) {
    await au(Q(`.idees [data-i=${k}]`));
    t = await tient();
    ok(`${k}: everything holds in the sheet`, !t, t);
    await P("light-4-" + k);
  }
  const I = Q('.glisse[data-k="inside"]');
  await au(Q(".idees [data-i=shadows]"));
  const G = await ou(I);
  await glisse([
    [G[2] + G[3] * 0.3, G[1]],
    [G[2] + G[3] * 0.95, G[1]],
  ]);
  await attend(500);
  l = await ici();
  const i0 = l?.set?.inside;
  ok("a slider goes where the hand lets go", i0 > 1, J(l));
  await ev(`${I}.focus();0`);
  for (const type of ["keyDown", "keyUp"])
    await N.dit("Input.dispatchKeyEvent", { type, key: "ArrowLeft", code: "ArrowLeft", windowsVirtualKeyCode: 37 });
  await jusqua(async () => (l = await ici())?.set?.inside < i0);
  const tenu = await ev(`document.activeElement?.dataset.k||document.activeElement?.tagName`);
  ok("and moves with the keyboard, which stays on it", l?.set?.inside < i0 && tenu === "inside", J(l) + tenu);
  await au(`${I}.parentNode.querySelector(".r")`);
  await jusqua(async () => (l = await ici())?.set?.inside == null);
  ok("the arrow takes this setting alone back", l?.set?.inside == null && l?.set?.strength, J(l));
  await au(Q(".idees [data-i=colours]"));
  await au(Q('[data-k="filter:green"]'));
  ok("a filter is chosen", (await ici())?.set?.filter === "green", J(await ici()));
  await au(Q(".idees [data-i=mist]"));
  const Pa = await ou(Q('.palette[data-k="haze_colour"]'));
  await clic(Pa[2] + Pa[3] * 0.6, Pa[1]);
  await attend(500);
  ok("a colour is taken from the palette", Array.isArray((await ici())?.set?.haze_colour), J(await ici()));

  await onglet("lights");
  await au(`document.querySelectorAll(".lum .rang .outil")[1]`);
  await attend(300);
  const m = await lampes();
  ok("it is kept with my lights", m.length === 1 && m[0].name === "My light 1" && m[0].set, J(m));
  ok("and shown among them", await jusqua(() => ev(`document.querySelectorAll(".lum .mien").length===1`)));
  await P("light-5-mine");
  await au(`document.querySelectorAll(".lum .rang .outil")[0]`);
  ok("surprise me gives another one", (await ici())?.mood !== "golden", J(await ici()));
  await onglet("mix");
  await au(Q(".lum .ciels [data-m=marsh]"));
  const X = await ou(Q('.glisse[data-k="mix"]'));
  await glisse([
    [X[2] + 4, X[1]],
    [X[2] + X[3] * 0.7, X[1]],
  ]);
  await attend(500);
  l = await ici();
  ok("two lights are mixed", l?.mood === "marsh" && l.set, J(l));
  t = await tient();
  ok("the mix holds in the sheet", !t, t);
  await P("light-6-mix");

  await onglet("lights");
  const T1 = await ou(tuile("evening")),
    soir = { mood: "evening" },
    avant = await comme(soir);
  await glisse([T1.slice(0, 2), [B[0] + 260, B[1] - 60], B, [B[0] - 260, B[1] + 60]]);
  await attend(700);
  const n1 = await comme(soir);
  ok(`a light is dragged onto the map (${n1} lands)`, n1 > avant + 1);
  await P("light-7-poured");
  await touche("z", "KeyZ", 2);
  await attend(600);
  ok("one undo for the whole pour", (await comme(soir)) === avant);
  await clic(...B);
  await attend(400);
  l = await ici();
  const c0 = await comme(l),
    cam = `JSON.stringify([${C}.but.x,${C}.but.z])`,
    o = await ev(cam);
  await glisse([B, [B[0] + 330, B[1]], [B[0] + 330, B[1] - 160], [B[0] - 330, B[1] - 160]]);
  await attend(700);
  const c1 = await comme(l);
  ok(`a drag from a land pours its light (${c0} to ${c1} lands)`, c1 > c0);
  ok("and the map stays still", o === (await ev(cam)));
  ok("nothing is left in the hand", await ev(`!document.querySelector(".goutte")`));
  await touche("c", "KeyC");
  await attend(700);
  ok(
    "before and now, side by side, with the workshop open",
    await ev(`!document.querySelector("#glissoir").hidden&&!!document.querySelector(".lum")`),
  );
  await P("light-8-compare");
  await touche("c", "KeyC");
  await attend(300);
  await au(`document.querySelectorAll(".portee button")[2]`);
  await au(tuile("marsh"));
  ok("the whole map too", J(await etat()).includes('"light":{"mood":"marsh"}'));
  await au(`document.querySelectorAll(".portee button")[0]`);
  const la = await ev(`document.querySelector("#reglages h3").textContent`),
    sienne = async () => (await etat()).regions.find((q) => q.name === la)?.light,
    etait = await sienne();
  await au(Q(".lum .carte"));
  ok("given back to the light of the map", etait && !(await sienne()), J([la, etait, await sienne()]));
  await P("light-9-back");
  const mal = await fetch(U + "/api/lights", {
    method: "POST",
    headers: { "x-cartographe": "1" },
    body: J({ lights: [{ mood: "golden", name: "x", set: { strength: 9e9 } }] }),
  });
  ok("a light out of the game's bounds is not kept", !mal.ok && (await lampes()).length === 1);
  if (FR)
    for (const k of ["lights", "workshop", "mix"]) {
      await onglet(k);
      const x = await ev(`document.querySelector("#reglages").textContent`),
        e = x.match(
          /\b(Surprise me|Keep it|Workshop|Pick a light|As the map|Share|Strength|The usual value|Mix with|Not seen)\b/,
        );
      ok(`${k}: the sheet speaks French`, !e, e?.[0]);
    }
  await ev(`${Q("#onglets [data-k=chronique]")}.click()`);
  await attend(900);
  const recit = await ev(`${Q("#page")}.innerText`);
  ok(
    "the history tells the lights by their names",
    (FR ? /sur toute la carte/ : /Sick marsh over the whole map/).test(recit),
    recit.slice(0, 300),
  );
  ok("no error in the page", !N.erreurs.length, N.erreurs.join(" ; "));
} catch (e) {
  rates++;
  console.log("FAILED ", e.message);
} finally {
  await N?.ferme?.();
  s.kill();
  balaie?.();
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
