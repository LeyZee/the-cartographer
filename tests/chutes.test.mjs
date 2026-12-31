// chutes.test.mjs - a waterfall, from the click of the mouse to the file the game reads, on a throwaway copy of the example map.     node tests/chutes.test.mjs [picture]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { balaie } from "../server/fermer.mjs";
import { attend, navigateur } from "./navigateur.mjs";
const D = await mkdtemp(join(tmpdir(), "cartographe-chutes-")),
  PORT = 4541,
  U = `http://127.0.0.1:${PORT}/api/carte/example/`;
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
  env: { ...process.env, CARTOGRAPHE_CARTES: D },
  stdio: "ignore",
});
let N,
  rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, d);
};
const poste = (a, b = {}) =>
    fetch(U + a, { method: "POST", headers: { "x-cartographe": "1" }, body: JSON.stringify(b) }).then((r) => r.json()),
  journal = async () => (await (await fetch(U + "journal")).json()).ops;
try {
  await attend(900);
  N = await navigateur(`http://127.0.0.1:${PORT}/?map=example`);
  const { ev, clic } = N;
  await ev(`localStorage.setItem("cartographer-guide",1);document.querySelector("#guide").hidden=true`);
  for (const op of [
    {
      op: "ridge",
      points: [
        [14, 44],
        [16, 52],
      ],
      height: 5,
      width: 9,
      mountains: false,
    },
    {
      op: "river",
      points: [
        [15, 48],
        [20, 47],
        [26, 45],
        [32, 44],
      ],
      width: 1,
      name: "High Beck",
      natural: true,
    },
  ])
    await poste("op", { op, by: "you" });
  await attend(900);
  await ev(
    `(()=>{const b=[...document.querySelectorAll("#outils button")].find(b=>b.getAttribute("aria-label")==="Lakes and seas");b.click()})()`,
  );
  await attend(200);
  await ev(
    `[...document.querySelectorAll("#reglages button")].find(b=>/waterfall/i.test(b.getAttribute("aria-label")||"")).click()`,
  );
  await ev(`Object.assign(CARTOGRAPHE.but,{x:19.5,z:47.1,l:20,t:1.2,cap:0})`);
  await attend(2600);
  const p = await ev(
    `(()=>{const c=CARTOGRAPHE,r=c.T.carte.eau.at(-1),q=document.querySelector("#toile").getBoundingClientRect(),i=r.x.findIndex(x=>x>19.4),p=c.R.projette(c.V.cam,r.x[i],c.T.carte.haut(r.x[i],r.z[i]),r.z[i]);return [q.left+p[0]*q.width,q.top+p[1]*q.height]})()`,
  );
  await clic(...p);
  await attend(900);
  const o = (await journal()).at(-1);
  ok("one click makes a waterfall", o.op === "water" && o.mode === "fall", `${o.op} ${o.mode}`);
  const q = await ev(`CARTOGRAPHE.T.carte.eau.at(-1).chutes?.[0]`);
  ok("it stands on the river", q && q.y - q.bas >= 0.35, q && (q.y - q.bas).toFixed(2));
  if (process.argv[2]) {
    await ev(`Object.assign(CARTOGRAPHE.but,{l:9,t:.5,cap:.6})`);
    await attend(2200);
    await N.photo(process.argv[2]);
  }
  const torche = await ev(`Object.keys(CARTOGRAPHE.T.carte.sc.modeles).find(m=>/gen_torch_/.test(m))`);
  if (torche)
    await poste("op", {
      op: {
        op: "place",
        model: torche,
        x: 40,
        z: 40,
        hold: "ground",
        rot: [0, 30, 0],
        size: 0.62,
        lift: 1,
        fire: true,
      },
      by: "you",
    });
  const e = await poste("exporter");
  ok("the map is exported", e.folder, e.error || e.log?.split("\n").at(-1));
  const x = await readFile(join(e.folder, "objects.layer"), "utf8"),
    E = [...x.matchAll(/<entity [\s\S]*?<\/entity>/g)].map((m) => m[0]).filter((m) => /waterfall|enviro_mist/.test(m)),
    v = (m, n) =>
      m
        .match(new RegExp(`${n}="(\\S+) (\\S+) (\\S+)"`))
        .slice(1)
        .map(Number);
  if (torche) {
    const L = [...x.matchAll(/<entity [\s\S]*?<\/entity>/g)].map((m) => m[0]),
      i = L.findIndex((m) => m.includes('vfx="wh_main_campaign_brazier_fire"')),
      a = i > 0 && v(L[i - 1], "position"),
      b = i > 0 && v(L[i], "position");
    ok(
      "a lit torch goes to the game with its flame and its glow",
      i > 0 &&
        L[i - 1].includes(torche) &&
        Math.abs(b[1] - a[1] - 0.667 * 0.62) < 0.001 &&
        Math.abs(b[0] - a[0]) < 0.001 &&
        Math.abs(b[2] - a[2]) < 0.001 &&
        L[i + 1].includes("torch_flicker_light"),
      i > 0 ? (b[1] - a[1]).toFixed(3) : "no flame",
    );
  } else console.log("  --  this map has no torch to try");
  ok(
    "two models, spray at the lip, foam and mist at the pool",
    E.length === 12 &&
      E.filter((m) => /ECMesh /.test(m)).length === 2 &&
      E.filter((m) => /ECVFX/.test(m)).length === 10 &&
      E.filter((m) => /enviro_mist/.test(m)).length === 2,
    E.length,
  );
  ok("a thin stream spreads before it falls", q.demi >= 0.55, q.demi);
  const eau = E.find((m) => /waterfall_test/.test(m)),
    [, py] = v(eau, "position"),
    [, lac] = v(eau, "rotation"),
    [, sc] = v(eau, "scale"),
    a = (lac * Math.PI) / 180;
  ok("its lip is level with the river", Math.abs(py + 9.864 * sc - q.y) < 1e-3);
  ok("it falls downstream", -Math.sin(a) * q.dx - Math.cos(a) * q.dz > 0.999);
  ok("it reaches the pool", 18.8 * sc > q.y - q.bas);
  const id = [...x.matchAll(/entity id="(\w+)"/g)].map((m) => m[1]);
  ok("every object keeps its own name", new Set(id).size === id.length, id.length);
  const n = await ev(`document.querySelector("#reglages").textContent`);
  await poste("annuler", { by: "you" });
  if (torche) {
    await attend(300);
    await poste("annuler", { by: "you" });
  }
  await attend(500);
  ok("undone, the river is whole again", !(await ev(`CARTOGRAPHE.T.carte.eau.at(-1).chutes?.length||0`)), n.length);
  ok("no error in the window", !N.erreurs.length, N.erreurs.join(" | "));
} catch (e) {
  rates++;
  console.log("FAILED", e.stack, N?.erreurs);
} finally {
  await N?.ferme();
  s.kill();
  await attend(500);
  balaie();
  await rm(D, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? rates + " failed" : "all good");
process.exit(rates ? 1 : 0);
