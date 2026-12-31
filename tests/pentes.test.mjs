// pentes.test.mjs - the slope in degrees, and the brush that leaves nothing steeper than an angle.     node tests/pentes.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, charge, exemple } from "../server/charger.mjs";
import { Carte, centreDe, degres, hexDe } from "../app/noyau.js";
import { attend, debout, navigateur } from "./navigateur.mjs";
const IM = process.argv[2],
  D = await mkdtemp(join(tmpdir(), "cartographe-pentes-")),
  PORT = 4537,
  U = `http://127.0.0.1:${PORT}`;
let N,
  rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, d);
};
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
const { sc, b } = await charge("example", D),
  c = new Carte(sc, b),
  H = c.C.H,
  garde = H.a.slice();
let bon = true;
for (const [q, l] of [
  [20, 30],
  [21, 30],
  [50, 7],
  [51, 8],
]) {
  const p = centreDe(c, q, l);
  for (const [x, z] of [p, [p[0], p[1] + 0.45 * c.UZ], [p[0], p[1] - 0.45 * c.UZ]])
    bon &&= hexDe(c, x, z).join() === q + "," + l;
}
ok("a hex and its middle agree, odd columns too", bon);
const plan = (gx, gz) => {
  for (let j = 0; j < H.h; j++)
    for (let i = 0; i < H.w; i++)
      H.a[j * H.w + i] = (gx * (i + 0.5) * c.LX) / H.w + gz * (c.LZ - ((j + 0.5) * c.LZ) / H.h);
};
for (const [a, cap] of [
  [17, 0],
  [30, 90],
  [40, 37],
]) {
  const t = Math.tan(a / 57.29578),
    r = cap / 57.29578;
  plan(t * Math.cos(r), t * Math.sin(r));
  const m = degres(c, c.LX / 2, c.LZ / 2);
  ok(`a plane of ${a} degrees, heading ${cap}`, Math.abs(m - a) < 0.1, m.toFixed(2));
}
H.a.set(garde);
// the steepest place of the map that is not a town
let P = null,
  best = 0;
for (let l = 12; l < c.H - 12; l += 2)
  for (let q = 12; q < c.W - 12; q += 2) {
    const p = centreDe(c, q, l),
      d = degres(c, ...p);
    if (d > best && !c.villes.some((v) => Math.hypot(v.x - p[0], v.z - p[1]) < 5)) ((best = d), (P = p));
  }
const autour = (r) => {
  let m = 0;
  for (let j = -8; j <= 8; j++)
    for (let i = -8; i <= 8; i++) {
      const a = (i / 8) * r,
        e = (j / 8) * r;
      if (a * a + e * e <= r * r) m = Math.max(m, degres(c, P[0] + a, P[1] + e));
    }
  return m;
};
const av = autour(1.2),
  pts = Array(60).fill(P);
let t = performance.now();
c.applique({ id: "a", op: "sculpt", mode: "slope", angle: 17, radius: 4, strength: 0.1, points: pts });
t = (performance.now() - t) / 60;
ok(
  "held for a moment, the steepest place comes under 17 degrees",
  autour(1.2) <= 17.5,
  `${av.toFixed(0)} -> ${autour(1.2).toFixed(1)}`,
);
ok("a dab is quick", t < 12, t.toFixed(1) + " ms");
const loin = H.a.reduce((n, v, i) => {
  const x = (((i % H.w) + 0.5) * c.LX) / H.w,
    z = c.LZ - ((((i / H.w) | 0) + 0.5) * c.LZ) / H.h;
  return n + (Math.hypot(x - P[0], z - P[1]) > 4.1 && v !== garde[i]);
}, 0);
ok("nothing moved outside the brush", !loin);
c.annule();
ok(
  "taken back to the last bit",
  H.a.every((v, i) => v === garde[i]),
);
plan(Math.tan(12 / 57.29578), 0);
const pente = H.a.slice();
c.applique({ id: "b", op: "sculpt", mode: "slope", angle: 17, radius: 4, strength: 0.3, points: [P, P, P] });
ok(
  "a gentle slope is left alone",
  H.a.every((v, i) => v === pente[i]),
);
c.annule();
H.a.set(garde);
c.applique({ id: "c", op: "sculpt", mode: "slope", radius: 3, strength: 0.1, points: [P, P] });
ok(
  "the older gesture, without an angle, still plays",
  H.a.some((v, i) => v !== garde[i]),
);
c.annule();
const srv = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
    stdio: "inherit",
  }),
  op = (o) =>
    fetch(`${U}/api/carte/example/op`, {
      method: "POST",
      headers: { "x-cartographe": "1" },
      body: JSON.stringify({ by: "AI", op: o }),
    }).then((r) => r.json());
try {
  await debout(U);
  const e = { op: "sculpt", mode: "slope", radius: 3, strength: 0.1, points: [P] };
  ok("an angle of 80 is refused", !!(await op({ ...e, angle: 80 })).error);
  N = await navigateur(U + "/?map=example");
  const { ev, survole, photo } = N;
  await N.pret();
  await ev(
    `(()=>{const c=CARTOGRAPHE;document.querySelector("#guide button")?.click();c.choisitOutil(c.OUTILS.find(o=>o.id==="sculpt"));Object.assign(c.but,{x:${P[0]},z:${P[1]},l:22});Object.assign(c.cam,c.but)})()`,
  );
  await attend(700);
  ok("no angle to choose while raising", !(await ev(`!!document.querySelector("#reglages [data-k=angle]")`)));
  await ev(`document.querySelector('#reglages [aria-label^="Flatten to an angle"]').click()`);
  await attend(300);
  ok(
    "the angle shows with its brush, at 17",
    (await ev(`document.querySelector("#reglages [data-k=angle]")?.value`)) === "17",
  );
  await ev(`document.querySelector("#calques button").click()`);
  await attend(200);
  await ev(`[...document.querySelectorAll('[data-n="Steep ground"]')][0].click()`);
  await attend(700);
  const m = await ev(
    `(()=>{const r=document.querySelector("#toile").getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`,
  );
  await survole(m[0], m[1]);
  await attend(300);
  const mot = await ev(`document.querySelector("#lieu").textContent`);
  ok("the foot of the window says the slope", /slope \d+°/.test(mot), mot);
  IM && (await photo(join(IM, "pentes-avant.png")));
  await N.glisse([m, [m[0] + 20, m[1]], m, [m[0] - 20, m[1]], m]);
  await attend(700);
  const g = await ev(`CARTOGRAPHE.T.carte.passe.at(-1)?.op`);
  ok(
    "the stroke keeps its angle",
    g?.mode === "slope" && g.angle === 17,
    JSON.stringify({ ...g, points: g?.points?.length }),
  );
  IM && (await photo(join(IM, "pentes-apres.png")));
  ok("no error in the page", !N.erreurs.length, N.erreurs.join("\n"));
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await N?.ferme();
  srv.kill();
  await attend(300);
  await rm(D, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
