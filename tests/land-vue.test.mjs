// node tests/land-vue.test.mjs [folder for the pictures, or -] [fr] : a piece of land moved by the hand, in the window, on a copy of the example
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
import { balaie } from "../server/fermer.mjs";
const IM = process.argv[2] === "-" ? "" : process.argv[2],
  FR = process.argv[3] === "fr",
  PORT = FR ? 4553 : 4552,
  U = `http://127.0.0.1:${PORT}`,
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  J = JSON.stringify;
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
  N = await navigateur(`${U}/?map=example${FR ? "&lang=fr" : ""}`, 1500, 900);
  const { ev, clic, glisse, touche, photo } = N,
    P = (n) => IM && photo(join(IM, (FR ? "fr-" : "") + n + ".png")),
    C = "CARTOGRAPHE",
    ici = (x, z) =>
      ev(
        `(()=>{const c=${C},p=c.R.projette(c.V.cam,${x},c.T.carte.haut(${x},${z}),${z}),r=document.querySelector("#toile").getBoundingClientRect();return[r.left+p[0]*r.width,r.top+p[1]*r.height]})()`,
      ),
    texte = (q) => ev(`document.querySelector(${J(q)})?.textContent||""`),
    pret = () => ev(`!document.querySelector("#pose-terre").disabled`);
  await ev(`document.querySelector("#guide button")?.click()`);
  await ev(`(()=>{const b=${C}.but;b.x=32;b.z=13;b.l=30;b.t=1.1;b.cap=0;0})()`);
  await jusqua(() => ev(`Math.abs(${C}.cam.l-30)<.05&&Math.abs(${C}.cam.z-13)<.05`));
  await attend(500);
  await ev(
    `[...document.querySelectorAll("#outils button")].find(b=>/${FR ? "Déplacer un morceau" : "Move a piece of land"}/.test(b.outerHTML)).click()`,
  );
  await attend(300);
  ok("nothing to set down before a line is drawn", !(await pret()));
  await P("land-1-tool");
  const rond = [];
  for (let i = 0; i <= 14; i++) rond.push(await ici(29 + 4 * Math.cos(i * 0.449), 14 + 4 * Math.sin(i * 0.449)));
  await glisse(rond);
  await attend(500);
  const mots = await texte("#mots-terre");
  ok(
    "the line closes, and it says what goes",
    (FR ? /Partent avec elle/ : /With it go/).test(mots) && /\d/.test(mots),
    mots,
  );
  await P("land-2-line");
  await glisse([await ici(29, 14), await ici(34, 14), await ici(38, 12)]);
  await attend(500);
  ok("pulled, it can be set down", await pret(), await texte("#mal-terre"));
  const a = await ev(`(()=>{const c=${C}.val.land;return c.turn})()`);
  await P("land-3-pulled");
  await glisse([await ici(38, 12 + 5.1), await ici(41, 16), await ici(43, 12)]);
  await attend(500);
  const b = await ev(`${C}.val.land.turn`);
  ok("its ring turns it", a === 0 && b > 60 && b < 120, `${a} then ${b}`);
  await P("land-4-turned");
  await glisse([await ici(38, 12), await ici(30, 24), await ici(28, 29)]);
  await attend(500);
  ok(
    "over a river, it says why not, and cannot be set down",
    !(await pret()) && (await texte("#mal-terre")).length > 10,
    await texte("#mal-terre"),
  );
  await P("land-5-refused");
  await glisse([await ici(28, 29), await ici(34, 20), await ici(38, 12)]);
  await attend(400);
  await ev(`document.querySelector("#toile").focus()`);
  await touche("Enter", "Enter");
  const o = await jusqua(async () => (await journal()).find((q) => q.op === "land"));
  ok("Enter sets it down: one gesture", o?.zone?.length > 5 && o.turn === b, J(o)?.slice(0, 200));
  await attend(900);
  await P("land-6-down");
  const dit = await texte("#dit");
  ok("it says so", (FR ? /La terre est déplacée et tournée/ : /The land is moved and turned/).test(dit), dit);
  ok("the outline is gone, ready for another", !(await pret()));
  await ev(`document.querySelector("#toile").focus()`);
  await touche("z", "KeyZ", 2);
  ok("one undo takes it back", await jusqua(async () => !(await journal()).some((q) => q.op === "land")));
  await glisse(rond.slice(0, 2));
  await attend(300);
  ok("a line too short is not a land", !(await pret()) && (await texte("#mots-terre")) === "");
  if (FR) {
    const m = await ev(`(await import("/langue.js")).manquants().filter((q) => !/The Cartographer$/.test(q))`);
    ok("everything is in French", !m.length, m.join(" | "));
  }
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
