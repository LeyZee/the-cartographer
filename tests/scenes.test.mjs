// scenes.test.mjs - a scene composed by hand : read from what is selected, kept, placed on a map that never heard of it, given to somebody, put away.     node tests/scenes.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Carte } from "../app/noyau.js";
import { SCENES, ombreDe, piecesDe, sceneDe, sceneLue } from "../app/scenes.js";
import { ICI, charge, exemple } from "../server/charger.mjs";
import { attend, debout, jusqua, navigateur } from "./navigateur.mjs";
import { balaie } from "../server/fermer.mjs";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, v ? "" : d);
  },
  IM = process.argv[2],
  refuse = (f) => {
    try {
      f();
      return "";
    } catch (e) {
      return e.message;
    }
  };
await exemple();
const g = await charge("example"),
  c = new Carte(g.sc, g.b),
  M = Object.keys(c.sc.modeles)
    .filter((m) => c.sc.modeles[m].sorte === "objet" && /^rigidmodels\//.test(m))
    .slice(0, 2);
if (M.length < 2) {
  for (const n of ["a", "b"]) {
    const m = `rigidmodels/campaign/generic_props/${n}.rigid_model_v2`;
    c.sc.modeles[m] = { ...Object.values(c.sc.modeles).find((q) => q.sorte === "objet") };
    M.push(m);
  }
  M.splice(0, M.length - 2);
}
c.applique({ op: "place", id: "un", model: M[0], x: 30, z: 40, yaw: 90, scale: 1.2 });
c.applique({ op: "place", id: "deux", model: M[1], x: 32, z: 40, yaw: 10 });
const I = [...c.inst.keys()].filter((k) => /^(un|deux)\./.test(k)),
  S = sceneDe(c, I, "  Old <mill>  ");
ok(
  "it holds what was selected, around its middle",
  S.parts.length === 2 &&
    S.name === "Old  mill" &&
    Math.abs(S.parts[0][1] + 1) < 0.01 &&
    Math.abs(S.parts[1][1] - 1) < 0.01 &&
    Math.abs(S.parts[0][4] - 1.2) < 0.01,
  JSON.stringify(S),
);
c.applique({ op: "scene", id: "la", title: S.name, parts: S.parts, x: 50, z: 30, yaw: 90 });
const P = [...c.inst.values()].filter((i) => i.id.startsWith("la."));
ok(
  "placed, it stands whole, turned, and moves as one",
  P.length === 2 &&
    Math.abs(P[0].p[0] - 50) < 0.02 &&
    Math.abs(Math.abs(P[0].p[2] - 30) - 1) < 0.02 &&
    P[0].t.group &&
    P[0].t.group === P[1].t.group,
  JSON.stringify(P.map((i) => [i.p, i.t?.group])),
);
ok(
  "its ghost stands where it will",
  ombreDe(S, 50, 30, 90).every((q, i) => Math.hypot(q.x - P[i].p[0], q.z - P[i].p[2]) < 0.02),
);
c.annule();
ok("undo takes it all back", ![...c.inst.keys()].some((k) => k.startsWith("la.")));
ok("ours still work", piecesDe(["farm"]).length > 4 && SCENES.farm);
ok("one object is no scene", /two objects/.test(refuse(() => sceneDe(c, I.slice(0, 1)))));
for (const [n, q] of [
  ["a path that climbs", { parts: [["rigidmodels/../../x.rigid_model_v2", 0, 0, 0, 1]] }],
  ["a file that is no object", { parts: [["c:/windows/x.exe", 0, 0, 0, 1]] }],
  ["a place out of the world", { parts: [[M[0], 9e9, 0, 0, 1]] }],
  ["too many", { parts: Array(151).fill([M[0], 0, 0, 0, 1]) }],
  ["nothing", {}],
])
  ok(
    n + " is refused",
    refuse(() => sceneLue(q)),
  );
const D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = 4567,
  U = `http://127.0.0.1:${PORT}`,
  env = { ...process.env, CARTOGRAPHE_CARTES: D };
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
  stdio: ["ignore", "ignore", "inherit"],
  env,
});
let N;
const post = (q) =>
  fetch(U + "/api/scenes", { method: "POST", headers: { "x-cartographe": "1" }, body: JSON.stringify(q) }).then(
    async (r) => [r.status, await r.json()],
  );
try {
  await debout(U);
  const [, a] = await post(S),
    [, b] = await post(S),
    [, d] = await post({ ...S, parts: [...S.parts, S.parts[0]] });
  ok(
    "kept once, however often it is sent",
    a.key === "my-old-mill" && b.key === a.key && d.key === "my-old-mill-2",
    JSON.stringify([a.key, b.key, d.key]),
  );
  ok("a bad one is refused", (await post({ parts: [["x", 0, 0, 0, 1]] }))[0] === 400);
  N = await navigateur(U + "/?map=example", 1500, 940);
  const { ev } = N;
  await ev(`document.querySelector("#guide button").click()`);
  await ev(`CARTOGRAPHE.choisitOutil(CARTOGRAPHE.OUTILS.find(o => o.id === "scene"))`);
  ok(
    "the drawer shows it first, among the others",
    await jusqua(() => ev(`document.querySelector(".scene1")?.dataset.k?.startsWith("my-old-mill")`)),
  );
  await ev(`document.querySelector("[data-k=my-old-mill]").click()`);
  await attend(300);
  if (IM) await N.photo(join(IM, "my-scene.png"));
  ok(
    "and says what one can do with it",
    /Share it.*Put it away.*friend/s.test(await ev(`document.querySelector(".partage").textContent`)),
  );
  await ev(`[...document.querySelectorAll(".partage button")].find(b => /away/.test(b.textContent)).click()`);
  ok("put away, it leaves the drawer", await jusqua(() => ev(`!document.querySelector("[data-k=my-old-mill]")`)));
  const F = JSON.parse(await readFile(join(D, ".my-scenes.json"), "utf8"));
  ok("but not the file", F.removed["my-old-mill"] && F.scenes["my-old-mill-2"]);
  await ev(
    `(() => { const T = CARTOGRAPHE.T, m = ${JSON.stringify(M[0])}, q = Object.keys(T.carte.sc.modeles).filter(k => /^rigidmodels/.test(k) && T.carte.sc.modeles[k].sorte === "objet"); window.__n = q.length; if (q.length) { T.fait({ op: "place", model: q[0], x: 40, z: 40 }); T.fait({ op: "place", model: q[0], x: 41, z: 40 }) } })()`,
  );
  ok("nothing went wrong in the window", !N.erreurs.length, N.erreurs.join(" | ").slice(0, 300));
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await N?.ferme();
  s.kill();
  await attend(300);
  await balaie(D);
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
