// zones.test.mjs - protected ground : what is refused, what is only said, what stays free.     node tests/zones.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { contours, touchees } from "../app/zones.js";
import { attend, debout, navigateur } from "./navigateur.mjs";
const IM = process.argv[2],
  D = await mkdtemp(join(tmpdir(), "cartographe-zones-")),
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
  lieu = (q, l) => [(q + 0.5) * c.UX, (c.H - l - (q & 1 ? 0 : 0.5)) * c.UZ],
  cl = (q, l) => c.classe(...lieu(q, l));
// a quiet meadow away from everything, and a hex of closed rock
const calmes = [],
  rocs = [];
for (let l = 10; l < c.H - 10; l++)
  for (let q = 10; q < c.W - 10; q++) {
    const [x, z] = lieu(q, l);
    if (["infranchissable", "montagne"].includes(cl(q, l))) rocs.push([q, l]);
    else if (
      ["plaine", "prairie"].includes(cl(q, l)) &&
      !c.villes.some((v) => Math.hypot(v.x - x, v.z - z) < 7) &&
      ![
        [2, 0],
        [-2, 0],
        [0, 2],
        [0, -2],
        [0, 0],
      ].some(
        ([a, d]) => c.val("R", x + a, z + d) || ["riviere", "lac", "infranchissable"].includes(c.classe(x + a, z + d)),
      )
    )
      calmes.push([q, l]);
  }
const A = calmes[calmes.length >> 1],
  B = calmes.find(([q, l]) => Math.abs(q - A[0]) + Math.abs(l - A[1]) > 14),
  R = rocs[rocs.length >> 1],
  Z = [
    { hex: A, kind: "gate", name: "Oakgate (proposed)" },
    { hex: B, kind: "town", name: "Oakford" },
    { hex: R, kind: "lock", name: "the old pass" },
  ],
  zones = Z.map((z) => ({ ...z }));
const joue = (op) => {
    c.applique({ id: "t", ...op });
    const r = c.passe.at(-1),
      z = touchees(c, r, zones);
    c.annule();
    return [z.refuse.size, z.warn.size].join();
  },
  s = (h, o = {}) => ({ op: "sculpt", mode: "raise", radius: 1.5, strength: 1, points: [lieu(...h)], ...o });
ok("found the places to try", A && B && R, JSON.stringify([A, B, R]));
ok("raising the gate is refused", joue(s(A)) === "1,0");
ok("raising the town is only said", joue(s(B)) === "0,1");
ok("raising closed rock is free", joue(s(R)) === "0,0");
ok("opening it is refused", joue({ op: "terrain", mode: "open", radius: 1.2, points: [lieu(...R)] }) === "1,0");
ok("closing the gate is refused", joue({ op: "terrain", mode: "block", radius: 0.8, points: [lieu(...A)] }) === "1,0");
ok(
  "a road over the gate is refused",
  joue({ op: "road", width: 0.6, points: [lieu(A[0] - 4, A[1]), lieu(...A), lieu(A[0] + 4, A[1])] })[0] === "1",
);
for (const [dq, dl, n] of [
  [4, 0, "east"],
  [-4, 0, "west"],
  [0, 4, "south"],
  [0, -4, "north"],
])
  ok(`four hexes to the ${n} is free`, joue(s([A[0] + dq, A[1] + dl], { radius: 1 })) === "0,0");
for (const h of [[A[0] + 1, A[1]], A]) {
  const k = [{ hex: h, kind: "gate", name: "" }],
    [x, z] = lieu(...h);
  c.applique({ id: "t", op: "terrain", mode: "block", radius: 0.25, points: [[x, z]] });
  const r = c.passe.at(-1);
  ok(
    `the hex under the hand, column ${h[0] & 1 ? "odd" : "even"}`,
    touchees(c, r, k).refuse.size === 1 &&
      !touchees(
        c,
        r,
        [
          [1, 1],
          [0, 2],
          [0, -2],
          [-2, 0],
          [2, 0],
        ].map(([a, d]) => ({ hex: [h[0] + a, h[1] + d], kind: "gate", name: "" })),
      ).refuse.size,
  );
  c.annule();
}
{
  const l = contours(
    c,
    [
      [20, 20],
      [21, 20],
      [20, 21],
      [40, 40],
    ].map((hex) => ({ hex, kind: "town", name: "X" })),
  );
  ok(
    "one outline per patch, closed",
    l.length === 2 && l.every((q) => Math.hypot(q.P[0][0] - q.P.at(-1)[0], q.P[0][1] - q.P.at(-1)[1]) < 0.02),
    l.map((q) => q.P.length).join(),
  );
  const p = l.find((q) => q.P.length === 7),
    [x, z] = lieu(40, 40);
  ok("around its hex", p && Math.hypot(p.x - x, p.z - z) < 0.02);
}
await writeFile(
  join(D, "example", "protected.json"),
  JSON.stringify({ zones: [...Z, { hex: [9999, 1], kind: "gate" }, { hex: [1, 1], kind: "dragon" }] }),
);
const srv = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
    stdio: "inherit",
  }),
  op = (o) =>
    fetch(`${U}/api/carte/example/op`, {
      method: "POST",
      headers: { "x-cartographe": "1" },
      body: JSON.stringify({ by: "AI", op: o }),
    }).then((r) => r.json()),
  J = () => fetch(`${U}/api/carte/example/journal`).then((r) => r.json());
try {
  await debout(U);
  let r = await J();
  ok("the server reads three zones, not the wrong ones", r.zones.length === 3 && r.zones[0].name === "Oakgate");
  r = await op(s(A));
  ok("refused, and told why", /Protected.*gate of Oakgate/.test(r.error), r.error);
  ok("nothing is left of it", !(await J()).ops.length);
  r = await op(s(B));
  ok("done, and told", r.ok && r.touches === "the town of Oakford", JSON.stringify(r));
  ok("kept in the journal in words", (await J()).ops[0].touches === "the town of Oakford");
  N = await navigateur(U + "/?map=example");
  const { ev, survole, photo } = N;
  await N.pret();
  const [x, z] = lieu(...A);
  await ev(
    `(()=>{const c=CARTOGRAPHE;document.querySelector("#guide button")?.click();c.choisitOutil(c.OUTILS.find(o=>o.id==="sculpt"));Object.assign(c.but,{x:${x},z:${z},l:18});Object.assign(c.cam,c.but)})()`,
  );
  await attend(900);
  const m = await ev(
    `(()=>{const r=document.querySelector("#toile").getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`,
  );
  let mot = "";
  for (let i = -6; i < 7 && !/Oakgate/.test(mot); i++) {
    await survole(m[0], m[1] + i * 12);
    await attend(150);
    mot = await ev(`document.querySelector("#lieu").textContent`);
  }
  ok("the foot of the window names it", /protected: the gate of Oakgate/.test(mot), mot);
  IM && (await photo(join(IM, "zones.png")));
  await N.glisse([m, [m[0] + 30, m[1]], m, [m[0] - 30, m[1]], m]);
  await attend(900);
  for (let i = 0; i < 40 && (await ev(`CARTOGRAPHE.T.carte.passe.length`)) !== 1; i++) await attend(200);
  const d = await ev(`[document.querySelector("#dit").textContent,CARTOGRAPHE.T.carte.passe.length]`);
  ok("the hand is told too, and its dab goes away", /Protected/.test(d[0]) && d[1] === 1, JSON.stringify(d));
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
