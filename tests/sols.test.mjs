// sols.test.mjs - natural ground, soft borders, soft brush, and the warning of a hard border.     node tests/sols.test.mjs
import { charge } from "../server/charger.mjs";
import { Carte, controles } from "../app/noyau.js";
import { limites } from "../app/sols.js";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  { sc, b } = await charge("example"),
  neuve = () =>
    new Carte(structuredClone(sc), {
      ...b,
      sols: b.sols.slice(),
      relief: b.relief.slice(),
      classes: b.classes.slice(),
      routes: b.routes.slice(),
    }),
  pareil = (a, c) => {
    let n = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== c[i]) n++;
    return n;
  };
const c = neuve(),
  S0 = c.C.S.a.slice(),
  P = [];
for (let z = 3; z < c.LZ; z += 6) for (let x = 3; x < c.LX; x += 6) P.push([x, z]);
const nat = { op: "ground", mode: "natural", radius: 6, points: P, exact: true };
c.applique({ id: "a", by: "you", ...nat });
const S1 = c.C.S.a.slice(),
  n1 = pareil(S0, S1);
ok("natural ground changes the land", n1 > S0.length * 0.02, `${((100 * n1) / S0.length).toFixed(0)} %`);
c.applique({ id: "b", by: "you", ...nat });
ok("laid twice, it is the same ground", pareil(S1, c.C.S.a) === 0);
c.annule();
c.annule();
ok("taken back", pareil(S0, c.C.S.a) === 0);
{
  const inv = Object.fromEntries(Object.entries(sc.noms_sols).map(([n, v]) => [v, n])),
    e = c.cl,
    eau = [e.riviere, e.lac, e.mer, e.riviere_infranchissable, e.fleuve_navigable];
  let touche = 0,
    fige = 0;
  for (let i = 0; i < S0.length; i++)
    if (S0[i] !== S1[i]) {
      const x = (((i % c.C.S.w) + 0.5) * c.LX) / c.C.S.w,
        z = c.LZ - ((Math.floor(i / c.C.S.w) + 0.5) * c.LZ) / c.C.S.h;
      if (c.val("R", x, z) || eau.includes(c.val("T", x, z))) touche++;
      if (/^(mud|marsh|sand|snow)/.test(inv[S0[i]])) fige++;
    }
  ok("roads and water are kept", touche === 0, touche);
  ok("mud, marsh, sand and snow are kept", fige === 0, fige);
}
{
  const a = neuve(),
    op = { id: "live", by: "you", op: "ground", mode: "natural", radius: 3, points: [] };
  a.ouvre(op);
  for (let i = 0; i < 30; i++) {
    const p = [c.LX * 0.3 + i * 0.8, c.LZ * 0.5 + i * 0.2];
    op.points.push(p);
    a.trait(op, ...p);
  }
  a.ferme();
  const d = neuve();
  d.applique({ ...structuredClone(op), exact: true });
  ok("by hand or played again: the same ground", pareil(a.C.S.a, d.C.S.a) === 0);
}
{
  // the grounds laid by a river and by the meadow brush : what was made before the word "calm" is replayed as it was
  const N = sc.noms_sols,
    part = (calme, op, n) => {
      const a = neuve();
      a.C.S.a.fill(N.grass_dry0);
      a.C.T.a.fill(a.cl.plaine);
      a.C.R.a.fill(0);
      a.villes = [];
      a.eau = [];
      for (const i of [...a.inst.values()]) a.inst.delete(i.id);
      const av = a.C.S.a.slice();
      a.applique({ id: "k", by: "you", ...op, ...(calme ? { calm: true } : {}) });
      let k = 0,
        t = 0;
      const L = n.map((q) => N[q]);
      for (let i = 0; i < av.length; i++) {
        const x = (((i % a.C.S.w) + 0.5) * c.LX) / a.C.S.w,
          z = c.LZ - ((Math.floor(i / a.C.S.w) + 0.5) * c.LZ) / a.C.S.h;
        if (a.C.S.a[i] !== av[i] && a.val("T", x, z) === a.cl.plaine) {
          t++;
          if (L.includes(a.C.S.a[i])) k++;
        }
      }
      return k / Math.max(t, 1);
    },
    X = c.LX / 2,
    Z = c.LZ / 2;
  const pre = { op: "dress", mode: "flowers", radius: 6, points: [[X, Z]] },
    R = ["grass_flowers0", "grass_flowers1", "grass_flowers2"],
    riv = {
      op: "river",
      natural: true,
      width: 1.4,
      points: [
        [X - 14, Z - 3],
        [X, Z + 2],
        [X + 14, Z],
      ],
    },
    B = ["sand_rocky0", "sand_rocky1", "sand_rocky2", "sand_rocky3"];
  ok(
    "the meadow brush lays no ground full of red dots any more",
    part(1, pre, R) === 0 && part(0, pre, R) > 0.5,
    `before ${(100 * part(0, pre, R)).toFixed(0)} %`,
  );
  const s0 = part(0, riv, B),
    s1 = part(1, riv, B);
  ok(
    "the banks of a river are no unbroken band of dark sand any more",
    s1 < 0.6 * s0 && s1 > 0.02,
    `${(100 * s0).toFixed(0)} % before, ${(100 * s1).toFixed(0)} % now`,
  );
}
{
  // a square of rock dropped into a meadow
  const a = neuve(),
    N = sc.noms_sols,
    W = a.C.S.w,
    X = c.LX / 2,
    Z = c.LZ / 2;
  a.ouvre({ op: "ground", points: [] });
  a.disque("S", X, Z, 12, (i) => {
    a.C.S.a[i] = N.grass_wet1;
  });
  a.disque("T", X, Z, 12, (i) => {
    a.C.T.a[i] = a.cl.prairie;
  });
  a.disque("R", X, Z, 12, (i) => {
    a.C.R.a[i] = 0;
  });
  a.disque("S", X, Z, 12, (i, d, x, z) => {
    if (Math.abs(x - X) < 4 && Math.abs(z - Z) < 4) a.C.S.a[i] = N.scree_mountain2;
  });
  a.ferme();
  a.villes = a.villes.filter((v) => Math.hypot(v.x - X, v.z - Z) > 14);
  const pres = () => limites(a).filter((l) => Math.hypot(l.x - X, l.z - Z) < 9),
    l = pres();
  ok(
    "a hard border is seen",
    l.length > 0 && l[0].hexes > 20,
    l.map((q) => q.hexes),
  );
  ok(
    "and stands in the warnings, with its repair",
    controles(a).warnings.some((w) => w.type === "hard_edge" && w.fix && Math.hypot(w.x - X, w.z - Z) < 9),
  );
  const f = l.map((q) => q.fix);
  for (const [i, op] of f.entries()) a.applique({ id: "f" + i, by: "you", ...op });
  const r = pres();
  ok(
    "softened, it is gone",
    r.reduce((s, q) => s + q.hexes, 0) < 0.1 * l.reduce((s, q) => s + q.hexes, 0),
    r.map((q) => q.hexes),
  );
}
{
  const a = neuve(),
    n = (o) => {
      a.applique({
        id: "p",
        by: "you",
        op: "ground",
        mode: "paint",
        texture: "snow",
        radius: 3,
        points: [[c.LX / 2, c.LZ / 2]],
        ...o,
      });
      const k = pareil(S0, a.C.S.a);
      a.annule();
      return k;
    },
    plein = n({}),
    doux = n({ edge: 1, strength: 1 }),
    leger = n({ edge: 1, strength: 0.4 });
  ok("a softer or lighter brush leaves less", plein > doux && doux > leger && leger > 0, [plein, doux, leger]);
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
