// node tests/land.test.mjs : a piece of land goes elsewhere, turned or not, and everything on it goes with it
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { cp, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, charge, exemple } from "../server/charger.mjs";
import { Carte, controles } from "../app/noyau.js";
import { dedans, voyage } from "../app/land.js";
import { caseP, lieuP } from "../app/regions.js";
const D = mkdtempSync(join(tmpdir(), "cartographe-land-"));
let rates = 0,
  id = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, v ? "" : d);
  },
  g = (c, o) => c.applique({ id: "t" + ++id, by: "you", ...o }),
  empreinte = (c) => {
    const h = createHash("sha1");
    for (const k of Object.keys(c.C).sort())
      h.update(Buffer.from(c.C[k].a.buffer, c.C[k].a.byteOffset, c.C[k].a.byteLength));
    const L = [
      [...c.inst].sort((a, b) => (a[0] < b[0] ? -1 : 1)),
      c.villes,
      c.lieux,
      c.eau,
      c.chemins,
      c.sentiers,
      c.armees,
      c.regions,
    ];
    h.update(JSON.stringify([...L, c.arb.filter((a) => !a.mort), c.lacs.map((l) => [l.id, l.y, [...l.s]])]));
    return h.digest("hex");
  },
  cercle = (x, z, r, n = 40) =>
    Array.from({ length: n }, (_, i) => [
      x + r * Math.cos((i * 2 * Math.PI) / n),
      z + r * Math.sin((i * 2 * Math.PI) / n),
    ]),
  perches = (c) =>
    [...c.inst.values()].filter((i) => !i.fixe && i.s === "objet" && Math.abs(c.yDe(i) - c.haut(i.p[0], i.p[2])) > 0.6)
      .length,
  arbres = (c) => c.arb.filter((a) => !a.mort).length;
/** the move, then all that must hold whatever is moved */
const bouge = (sc, b, c, nom, o, plus) => {
  const e0 = empreinte(c),
    p0 = perches(c),
    n0 = c.villes.length,
    t = performance.now();
  try {
    g(c, { op: "land", ...o });
  } catch (e) {
    return ok(nom, false, e.stack);
  }
  const ms = performance.now() - t,
    e1 = empreinte(c),
    d = new Carte(sc, b);
  ok(`${nom}: every town goes with it`, c.villes.length === n0);
  ok(`${nom}: nothing hangs in the air`, perches(c) <= p0, `${p0} then ${perches(c)}`);
  ok(`${nom}: under a second and a half`, ms < 1500, ms.toFixed(0) + " ms");
  for (const r of c.passe) d.applique(structuredClone(r.op));
  ok(`${nom}: read again, the same map`, empreinte(d) === e1);
  plus?.(c);
  c.annule();
  ok(`${nom}: one undo, and nothing has moved`, empreinte(c) === e0);
  c.refait();
  ok(`${nom}: redone, it is there again`, empreinte(c) === e1);
  c.annule();
};
const refuse = (c, nom, o, mot) => {
  const e0 = empreinte(c);
  let m = "nothing was said";
  try {
    g(c, { op: "land", ...o });
  } catch (e) {
    m = e.message;
  }
  ok("refused: " + nom, mot.test(m) && empreinte(c) === e0, m);
};
try {
  // ---- an island on the open sea, with a harbour, a town, a wood, a range and a road
  const r = spawnSync(process.execPath, [join(ICI, "server/nouvelle.mjs"), "isle", "140", "110", "island"], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
    encoding: "utf8",
  });
  if (r.status) throw Error(r.stdout + r.stderr);
  const mer = { op: "water", mode: "paint", sea: true, shore: "beach", depth: 0.8 };
  let { sc, b } = await charge("isle", D),
    c = new Carte(sc, b);
  g(c, {
    ...mer,
    radius: 14,
    points: [
      [60, 0],
      [62, 20],
      [64, 40],
      [62, 60],
      [60, 85],
      [80, 80],
      [82, 40],
      [80, 5],
    ],
  });
  g(c, {
    ...mer,
    radius: 12,
    points: [
      [30, 80],
      [10, 78],
      [50, 78],
      [30, 70],
    ],
  });
  g(c, { op: "town", name: "Hill", x: 28, z: 42 });
  g(c, { op: "town", name: "Quay", harbour: true, x: 20, z: 25, landing: true, soft: true });
  g(c, { op: "regions" });
  g(c, {
    op: "forest",
    mode: "plant",
    species: "auto",
    radius: 4,
    density: 1,
    points: [
      [20, 36],
      [24, 37],
    ],
  });
  g(c, {
    op: "road",
    points: [
      [27, 34],
      [27, 37],
      [28, 40],
    ],
    kind: "road",
  });
  g(c, {
    op: "ridge",
    points: [
      [18, 48],
      [25, 52],
      [32, 50],
    ],
    height: 4,
    width: 7,
    mountains: true,
  });
  const zone = [
      [8, 2],
      [36, 2],
      [38, 30],
      [36, 60],
      [8, 62],
    ],
    haut = c.haut(25, 51),
    quai = c.villes.find((v) => v.nom === "Quay"),
    n = arbres(c);
  bouge(sc, b, c, "an island", { zone, dx: 40, dz: 6 }, (c) => {
    const v = c.villes.find((v) => v.nom === "Hill"),
      o = c.passe.at(-1).op,
      q = Math.round(o.dx / c.UX),
      l = Math.round(o.dz / c.UZ - q / 2);
    ok("an island: its heights are the same", Math.abs(c.haut(25 + q * c.UX, 51 + (l + q / 2) * c.UZ) - haut) < 0.02);
    ok("an island: all its trees went", arbres(c) === n, `${n} then ${arbres(c)}`);
    ok("an island: the sea came back", c.val("T", 14, 50) === c.cl.mer);
    ok(
      "an island: the town stands on its own hex still",
      c.regions.find((r) => r.town === "Hill")?.id === c.val("P", v.x, v.z),
    );
    ok("an island: its road too", c.chemins.length === 1 && c.val("R", ...c.chemins[0].P[3]) === 1);
    ok(
      "an island: its harbour touches the water",
      c.villes
        .find((v) => v.nom === "Quay")
        .port.hex.slice(0, 2)
        .every((h) => c.val("T", ...c.centre(...h)) === c.cl.mer),
    );
    ok("an island: the checks can be run", controles(c).warnings.length >= 0);
  });
  const sans = zone.map(([x, z]) => [x, Math.max(z, quai.z + 5)]);
  bouge(sc, b, c, "turned by 30", { zone: sans, dx: 38, dz: 0, turn: 30 });
  bouge(sc, b, c, "laid on its own trace", { zone: sans, dx: 5, dz: 4 });
  refuse(c, "past the edge", { zone, dx: -20, dz: 0 }, /edge of the map/);
  refuse(c, "through a town", { zone: cercle(22, 38, 6.5), dx: 40, dz: 0 }, /runs through Hill/);
  refuse(c, "nowhere", { zone, dx: 0.1, dz: 0 }, /stay where it is/);
  refuse(c, "a harbour on dry land", { zone: cercle(quai.x, quai.z, 5), dx: 12, dz: 9 }, /harbour|covered/);

  // ---- a land with neighbours : the example
  await mkdir(join(D, "example"), { recursive: true });
  await cp(await exemple(), join(D, "example", "base"), { recursive: true });
  ({ sc, b } = await charge("example", D));
  c = new Carte(sc, b);
  g(c, { op: "regions" });
  bouge(sc, b, c, "a farm land", { zone: cercle(30, 18, 4), dx: 8, dz: -8 });
  bouge(sc, b, c, "a wood turned", { zone: cercle(28, 14, 6), dx: 12, dz: -4, turn: 45 });
  bouge(sc, b, c, "a town with its land", { zone: cercle(64, 18, 6), dx: -10, dz: -6, turn: 20 });
  bouge(sc, b, c, "across a road", { zone: cercle(52, 24, 4), dx: 2, dz: -14, turn: 10 });
  refuse(c, "half a lake", { zone: cercle(58.5, 36, 4), dx: 0, dz: -12 }, /cut in two/);
  refuse(c, "half a river", { zone: cercle(30, 28, 7), dx: 4, dz: -14 }, /cut in two/);
  g(c, { op: "water", mode: "paint", shore: "beach", radius: 3, depth: 0.8, points: [[70, 46]] });
  bouge(sc, b, c, "a lake", { zone: cercle(70, 46, 5), dx: 2, dz: -14, turn: 70 }, (c) =>
    ok("a lake: it lies where it was led", c.lacs.length === 1 && c.val("T", 72, 32) === c.cl.lac),
  );
  // ---- regions and shores are kept by the hex, and odd columns stand half a hex higher : each hex must take the value of the very hex it comes from
  {
    const h = await charge("example"),
      d = new Carte(h.sc, h.b);
    if (!d.regions.length) g(d, { op: "regions" });
    for (const [pas, haut] of [
      [4, 0],
      [3, -5],
    ]) {
      d.C.B.a.fill(0);
      for (let k = 0; k < d.W * d.H; k++) d.C.P.a[k] = ((k * 7919) % 60000) + 1;
      const avant = d.C.P.a.slice(),
        op = {
          op: "land",
          zone: cercle(29, 14, 4, 30),
          dx: pas * d.UX,
          dz: haut * d.UZ + (pas & 1 ? d.UZ / 2 : 0),
          fade: 1,
        },
        V = voyage(d, { ...op, id: "v" });
      g(d, op);
      let bons = 0,
        faux = 0;
      for (let k = 0; k < d.W * d.H; k++) {
        const de = V.vient(...lieuP(d, k));
        if (dedans(V.P, ...de)) d.C.P.a[k] === avant[caseP(d, ...de)] ? bons++ : faux++;
      }
      ok(`borders keep their hexes, ${pas} columns away`, bons > 60 && !faux, `${bons} right, ${faux} wrong`);
      d.annule();
    }
  }
  // ---- linked copies : the one that goes keeps its links
  const m = Object.keys(sc.modeles).find((k) => sc.modeles[k].sorte === "objet"),
    pose = (x, z) => {
      g(c, { op: "place", model: m, x, z, hold: "ground", rot: [0, 0, 0], size: [1, 1, 1], lift: 0 });
      return [...c.inst.keys()].at(-1);
    },
    L = [pose(30, 10), pose(31, 10)];
  g(c, { op: "link", targets: L });
  g(c, { op: "stamp", like: L[0], x: 50, z: 10 });
  g(c, { op: "land", zone: cercle(30.5, 10, 3), dx: 8, dz: -4, turn: 90 });
  const i = c.inst.get(L[1]);
  g(c, { op: "move", target: L[1], x: i.p[0] + 0.4, z: i.p[2] });
  const autre = [...c.inst.values()].filter((q) => q.t?.set === i.t.set && q.t.group !== i.t.group);
  ok(
    "linked copies: a turned one still speaks to the others",
    autre.some((q) => Math.abs(q.p[0] - 50.5) < 0.01 && Math.abs(q.p[2] - 10.4) < 0.01),
    JSON.stringify(autre.map((q) => q.p)),
  );
} catch (e) {
  rates++;
  console.log(e);
} finally {
  rmSync(D, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
