// bulldozer.test.mjs - the bulldozer : it takes away what it says, leaves the rest, cuts a river cleanly, and one undo brings everything back.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { charge, exemple } from "../server/charger.mjs";
import { Carte, bilanRase, devantLame, sousRase } from "../app/noyau.js";
const D = await mkdtemp(join(tmpdir(), "cartographe-rase-"));
let faux = 0;
const ok = (t, v, d = "") => {
  console.log((v ? "  ok   " : "  FAUX ") + t + (v ? "" : "  " + d));
  if (!v) faux++;
};
await exemple(D);
const { sc, b } = await charge("example", D),
  neuve = () => {
    const c = new Carte(structuredClone(sc), b);
    return c;
  },
  fige = (c) =>
    JSON.stringify([
      ...["H", "S", "T", "R"].map((k) => {
        let h = 0;
        for (const v of c.C[k].a) h = (h * 31 + Math.round(v * 1e4)) | 0;
        return h;
      }),
      c.eau.map((r) => [r.id, r.x.length, r.x[0], r.demi[0], r.demi.at(-1)]),
      [...c.inst.keys()].sort(),
      c.arb.filter((a) => !a.mort).length,
      c.villes.map((v) => v.nom),
      c.armees.length,
    ]);
let n = 0;
const fait = (c, op) => {
  c.applique({ id: "t" + n++, by: "you", op: "bulldoze", ...op });
  return c.passe.at(-1);
};
{
  const c = neuve(),
    av = fige(c),
    v = c.villes[0];
  ok("the example has a river, a road and trees", c.eau.length && c.C.R.a.some(Boolean) && c.arb.length);
  const r = c.eau.reduce((m, q) => (q.x.length > m.x.length ? q : m)),
    k = r.x.length >> 1,
    p = [r.x[k], r.z[k]],
    h0 = c.haut(...p),
    y = r.y[k],
    mots = devantLame(c, ...p, 2),
    rec = fait(c, { points: [p], radius: 2 });
  ok("the label beside the hand names the river before it goes", mots.includes(r.nom || "a river"), mots.join());
  {
    const g = bilanRase(c, rec).gone.find((t) => / trees?$/.test(t)),
      m = mots.find((t) => / trees?$/.test(t));
    ok("and counts the trees that will go", g === m, g + " / " + m);
  }
  const M = c.eau.filter((q) => q.id === r.id || q.id.startsWith(r.id + "-"));
  ok("a river is cut in two", M.length === 2, M.length);
  ok(
    "nothing of it is left under the brush",
    M.every((q) => q.x.every((x, i) => Math.hypot(x - p[0], q.z[i] - p[1]) > 1.4)),
  );
  ok(
    "both pieces thin out where they stop",
    M[0].demi.at(-1) < r.demi[k] * 0.5 && M[1].demi[0] < r.demi[k] * 0.5,
    [M[0].demi.at(-1), M[1].demi[0], r.demi[k]].join(),
  );
  ok("the bed is closed, above the old water", c.haut(...p) > y && c.haut(...p) > h0, [h0, y, c.haut(...p)].join());
  ok(
    "armies walk over it",
    !["riviere", "riviere_infranchissable", "fleuve_navigable"].includes(c.classe(...p)),
    c.classe(...p),
  );
  ok(
    "it says so",
    bilanRase(c, rec).gone.some((t) => /river/.test(t)),
    JSON.stringify(bilanRase(c, rec)),
  );
  let bosse = 0;
  for (let a = 0; a < 40; a++) {
    const x = p[0] + 1.1 * Math.cos(a),
      z = p[1] + 1.1 * Math.sin(a);
    bosse = Math.max(bosse, Math.abs(c.haut(x, z) - c.haut(...p)));
  }
  ok("no wall and no hole where it was", bosse < 0.8, bosse);
  c.annule();
  ok("one undo brings everything back", fige(c) === av);
  c.refait();
  c.annule();
  ok("again after a redo", fige(c) === av);
  let route = null;
  const R = c.C.R;
  for (let j = 40; j < R.h - 40 && !route; j += 7)
    for (let i = 40; i < R.w - 40; i++)
      if (R.a[j * R.w + i]) {
        const x = ((i + 0.5) / R.w) * c.LX,
          z = c.LZ - ((j + 0.5) / R.h) * c.LZ;
        if (c.villes.every((v) => Math.hypot(v.x - x, v.z - z) > 4)) {
          route = [x, z];
          break;
        }
      }
  fait(c, { points: [route], radius: 1.5, kinds: ["roads"] });
  ok("a road goes", !c.val("R", ...route));
  ok(
    "and only the road, when only roads are asked for",
    c.arb.filter((a) => !a.mort).length === JSON.parse(av)[6] &&
      JSON.stringify(c.eau.map((r) => r.x.length)) === JSON.stringify(neuve().eau.map((r) => r.x.length)),
  );
  c.annule();
  const T = c.arb.find((a) => !a.mort);
  fait(c, { points: [[T.x, T.z]], radius: 1.5, kinds: ["trees"] });
  ok("trees go", !c.arb.some((a) => !a.mort && Math.hypot(a.x - T.x, a.z - T.z) < 1.5));
  c.annule();
  {
    const q = fige(c),
      m = devantLame(c, v.x, v.z, 3);
    ok("the label names the town, and changes nothing", m[0] === (v.en || v.nom) && fige(c) === q, m.join());
  }
  const w = fait(c, { points: [[v.x, v.z]], radius: 3 });
  ok(
    "a town stays when nobody named it, and it is told",
    c.villes.some((q) => q.nom === v.nom) && bilanRase(c, w).towns.includes(v.nom),
  );
  c.annule();
  fait(c, { points: [[v.x, v.z]], radius: 3, towns: [v.nom] });
  ok(
    "it goes when it is named",
    !c.villes.some((q) => q.nom === v.nom) && ![...c.inst.values()].some((i) => i.ville === v.nom),
  );
  c.annule();
  ok("and comes back whole", fige(c) === av);
  const P = r.x.map((x, i) => [x, r.z[i]]);
  fait(c, { points: P, radius: 1.2, kinds: ["water"] });
  ok(
    "a whole river goes in one pass, no puddle left",
    !c.eau.some((q) => q.id === r.id || q.id.startsWith(r.id + "-")),
    JSON.stringify(c.eau.map((q) => [q.id, q.x.length])),
  );
  c.annule();
  ok("one undo", fige(c) === av);
  let m = "";
  try {
    let vide = null;
    for (let k = 0; k < 4000 && !vide; k++) {
      const x = 1 + ((k * 7.31) % (c.LX - 2)),
        z = 1 + ((k * 3.77) % (c.LZ - 2));
      let e =
        !sousRase(c, x, z, 0.5, ["objects", "mountains", "roads", "towns"]).length &&
        !c.arb.some((a) => !a.mort && Math.hypot(a.x - x, a.z - z) < 1);
      for (let i = -4; i <= 4 && e; i++)
        for (let j = -4; j <= 4 && e; j++)
          if (
            c.val("R", x + i / 6, z + j / 6) ||
            !["prairie", "plaine", "collines"].includes(c.classe(x + i / 6, z + j / 6))
          )
            e = false;
      if (e && c.eau.every((q) => q.x.every((X, i) => Math.hypot(X - x, q.z[i] - z) > 3))) vide = [x, z];
    }
    fait(c, { points: [vide], radius: 0.5 });
  } catch (e) {
    m = e.message;
  }
  ok("on bare land it says there is nothing", /nothing to remove/.test(m), m);
  ok("and changes nothing", fige(c) === av);
}
{
  const a = neuve(),
    b2 = neuve(),
    r = a.eau[0],
    P = r.x
      .map((x, i) => [x, r.z[i]])
      .filter((_, i) => i % 3 === 0)
      .slice(2, 14),
    op = () => ({ id: "same", by: "you", op: "bulldoze", points: P.map((p) => [...p]), radius: 1.3, exact: true });
  a.applique(op());
  const o = op(),
    pts = o.points;
  o.points = [];
  b2.ouvre(o);
  for (const p of pts) {
    o.points.push(p);
    b2.trait(o, ...p);
  }
  b2.ferme();
  ok("drawn by a hand or played again, the same map", fige(a) === fige(b2));
}
await rm(D, { recursive: true, force: true });
console.log(faux ? faux + " wrong" : "all good");
process.exit(faux ? 1 : 0);
