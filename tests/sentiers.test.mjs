// sentiers.test.mjs - footpaths : drawn only. No hex, no road and no march changes ; one undo or one pass of the eraser gives the ground back ; a town nobody can enter is named.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { mesureRaccords, sansChemin } from "../app/raccords.js";
import { surSentier } from "../app/sentiers.js";
const D = await mkdtemp(join(tmpdir(), "cartographe-pied-"));
let faux = 0;
const ok = (t, v, d = "") => {
  console.log((v ? "  ok   " : "  FAUX ") + t + (v ? "" : "  " + d));
  if (!v) faux++;
};
await exemple(D);
const { sc, b } = await charge("example", D),
  neuve = () => new Carte(structuredClone(sc), b),
  h = (a) => {
    let n = 0;
    for (const v of a) n = (n * 31 + Math.round(v * 1e4)) | 0;
    return n;
  },
  fige = (c, L = ["H", "S", "T", "R"]) =>
    JSON.stringify([...L.map((k) => h(c.C[k].a)), L.length > 3 && c.arb.filter((a) => !a.mort).length, c.inst.size]);
let n = 0;
const fait = (c, op) => {
    c.applique({ id: "p" + n++, by: "you", ...op });
    return c.passe.at(-1);
  },
  SOL = new Set([sc.noms_sols.grass_dry3, sc.noms_sols.scree_sandy3]),
  sec = (c) => {
    const e = c.cl,
      eau = [e.riviere, e.riviere_infranchissable, e.fleuve_navigable, e.lac, e.mer];
    for (let k = 0; k < 9000; k++) {
      const x = 6 + ((k * 7.31) % (c.LX - 12)),
        z = 6 + ((k * 3.77) % (c.LZ - 12));
      let bon = c.villes.every((v) => Math.hypot(v.x - x, v.z - z) > 6);
      for (let i = -4; i <= 4 && bon; i += 0.25)
        if (eau.includes(c.val("T", x + i, z)) || c.val("R", x + i, z) || SOL.has(c.val("S", x + i, z))) bon = false;
      if (bon) return [x, z];
    }
  };
{
  const c = neuve(),
    av = fige(c),
    jeu = fige(c, ["T", "R"]),
    [x, z] = sec(c),
    P = [
      [x - 3, z],
      [x, z + 0.4],
      [x + 3, z],
    ];
  fait(c, { op: "road", kind: "foot", points: P });
  let peint = 0;
  for (let i = -2.8; i < 2.8; i += 0.05) if (SOL.has(c.val("S", x + i, z + 0.4 * (1 - Math.abs(i) / 3)))) peint++;
  ok("the ground shows it", peint > 30, peint);
  ok("no hex and no road changed : armies march as before", fige(c, ["T", "R"]) === jeu);
  ok("the map knows it is there", surSentier(c, x, z + 0.4, 0.3) && !surSentier(c, x, z + 4));
  let large = 0;
  for (let i = -1; i < 1; i += 0.02) if (SOL.has(c.val("S", x + 0.5, z + 0.3 + i))) large += 0.02;
  ok("narrower than a road", large < 0.5, large);
  c.annule();
  ok("one undo gives the ground back", fige(c) === av);
  c.refait();
  const s0 = h(neuve().C.S.a);
  fait(c, { op: "unroad", points: P, radius: 1.5 });
  ok("the eraser gives the old ground back", h(c.C.S.a) === s0 && !c.sentiers.length, c.sentiers.length);
  c.annule();
  fait(c, { op: "unroad", points: [[x, z + 0.4]], radius: 0.8 });
  ok("wiped in the middle, two pieces stay", c.sentiers.length === 2, c.sentiers.length);
  c.annule();
  fait(c, { op: "bulldoze", points: [[x, z + 0.4]], radius: 1, kinds: ["roads"] });
  ok("the bulldozer takes it with the roads", c.sentiers.length === 2 && !surSentier(c, x, z + 0.4));
}
{
  const c = neuve(),
    r = c.eau.reduce((m, q) => (q.x.length > m.x.length ? q : m)),
    k = r.x.length >> 1;
  let m = "";
  try {
    fait(c, {
      op: "road",
      kind: "foot",
      points: [
        [r.x[k] - 4, r.z[k] - 4],
        [r.x[k], r.z[k]],
        [r.x[k] + 4, r.z[k] + 4],
      ],
    });
  } catch (e) {
    m = e.message;
  }
  ok("it says that water bars its way", /water/.test(m), m);
}
{
  const c = neuve(),
    v = c.villes[0];
  fait(c, {
    op: "unroad",
    points: [
      [v.x, v.z],
      [v.x + 2, v.z],
      [v.x - 2, v.z],
      [v.x, v.z + 2],
      [v.x, v.z - 2],
    ],
    radius: 2.4,
  });
  ok(
    "a town without any way is named",
    sansChemin(c).some((q) => q.nom === v.nom),
  );
  const [a, e] =
    [0, 1, 2, 3, 4, 5, 6, 7]
      .map((i) => (i * Math.PI) / 4)
      .map((t) => [
        [v.x + 5 * Math.cos(t), v.z + 5 * Math.sin(t)],
        [v.x + 1 * Math.cos(t), v.z + 1 * Math.sin(t)],
      ])
      .find((L) => {
        try {
          fait(c, { op: "road", kind: "foot", points: L });
          return true;
        } catch {
          return false;
        }
      }) || [];
  ok("a footpath is enough to lead there", e && !sansChemin(c).some((q) => q.nom === v.nom));
}
{
  const c = neuve(),
    v = c.villes[0],
    i = [...c.inst.values()].find((i) => i.ville === v.nom),
    m = c.sc.modeles[i.m];
  m.own = { joints: [{ name: "town gate", position: [0, 0, -1.6], heading: 180, width: 0.36 }] };
  const j = () => mesureRaccords(c).find((q) => q.town === v.nom),
    g = j();
  fait(c, { op: "unroad", points: [[g.x, g.z]], radius: 1.6 });
  ok("a gate with no road is told", j().gap == null, JSON.stringify(j()));
  let dit = "";
  try {
    fait(c, {
      op: "road",
      kind: "foot",
      snap: 1,
      points: [
        [g.x + g.dir[0] * 4 + 0.8, g.z + g.dir[1] * 4],
        [g.x + g.dir[0] * 1.6 + 0.5, g.z + g.dir[1] * 1.6],
        [g.x + 0.5, g.z + g.dir[1] * 0.3],
      ],
    });
  } catch (e) {
    dit = e.message;
  }
  const f = j();
  ok(
    "the footpath finds the gate and comes to it straight",
    f.gap != null && f.gap < 0.15 && Math.abs(f.angle) < 15,
    dit + JSON.stringify(f),
  );
}
await rm(D, { recursive: true, force: true });
console.log(faux ? faux + " wrong" : "all good");
process.exit(faux ? 1 : 0);
