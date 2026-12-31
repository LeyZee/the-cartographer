// voies.test.mjs - roads in the line of the game's own : a zigzag put right, its ends and its bridges kept, and what the warnings say.     node tests/voies.test.mjs [map]
import { charge, exemple } from "../server/charger.mjs";
import { Carte, centreDe, courbe, hexDe } from "../app/noyau.js";
import { fil, grille } from "../app/fils.js";
import { cases, cap, defauts, doux, etat, redresse, tronconEn, troncons, virage } from "../app/voies.js";
await exemple();
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  { sc, b } = await charge(process.argv[2] || "example"),
  neuve = () =>
    new Carte(structuredClone(sc), {
      ...b,
      sols: b.sols.slice(),
      relief: b.relief.slice(),
      classes: b.classes.slice(),
      routes: b.routes.slice(),
    }),
  c = neuve(),
  { W, H } = c,
  G = grille(W, H),
  lieu = (k) => centreDe(c, k % W, (k / W) | 0),
  hex = (x, z) => {
    const [q, r] = hexDe(c, x, z);
    return r * W + q;
  };
// the six ways out of a hex
{
  const k = 20 * W + 21,
    v = G.vois(k);
  ok(
    "every neighbour has its own way out",
    new Set(v.map((n) => cap(W, k, n))).size === 6 && v.every((n) => cap(W, k, n) >= 0),
  );
  const [n] = v;
  ok(
    "straight on is no turn",
    v.some((m) => virage(W, n, k, m) === 0) &&
      v.filter((m) => virage(W, n, k, m) === 2).length === 2 &&
      virage(W, n, k, n) === 3,
  );
}
// an open meadow, away from everything
const e = c.cl,
  nu = neuve();
nu.C.T.a.fill(e.prairie);
nu.C.R.a.fill(0);
nu.villes = [];
nu.lieux = [];
nu.eau = [];
nu.chemins = [];
const x0 = 6,
  z0 = c.LZ / 2,
  zig = Array.from({ length: 9 }, (_, i) => [x0 + i * 1.4, z0 + (i % 2 ? 1.8 : -1.8)]),
  P = courbe(zig, 0.3),
  avant = etat(W, fil(G, W, hex, P), lieu),
  r = redresse(nu, P, { force: 5, S: new Set() });
ok("a zigzag wanders", avant.wander > 1.6, avant.wander);
ok(
  "put right, it no longer does",
  r && r.apres.wander < 1.45 && r.apres.sharp === 0 && r.apres.steps < avant.steps,
  JSON.stringify(r && [r.avant, r.apres]),
);
ok("its ends have not moved", r.P[0] === P[0] && r.P.at(-1) === P.at(-1));
ok(
  "each hex touches the next, none twice",
  r.hexes.every((k, i) => !i || G.vois(k).includes(r.hexes[i - 1])) && new Set(r.hexes).size === r.hexes.length,
);
ok("no three of them touch each other", !G.triangles(new Set(r.hexes)).length);
ok(
  "the line laid reads as the same hexes",
  (() => {
    const l = fil(G, W, hex, courbe(r.P));
    return l.filter((k) => r.hexes.includes(k)).length > 0.85 * l.length;
  })(),
);
{
  const D = courbe(
      [
        [6, z0],
        [20, z0 + 3],
      ],
      0.3,
    ),
    q = redresse(nu, D, { S: new Set() });
  ok("a good road is left almost as it is", q && q.hexes.length <= fil(G, W, hex, D).length + 1 && q.apres.sharp === 0);
}
{
  // rock in the way : the road that goes round it does not come back through it
  const m = neuve();
  m.C.T.a.set(nu.C.T.a);
  m.C.R.a.fill(0);
  m.villes = [];
  const X = 13,
    Z = z0;
  m.ouvre({ op: "terrain", points: [] });
  m.disque("T", X, Z, 2.4, (i) => {
    m.C.T.a[i] = e.infranchissable;
  });
  m.ferme();
  const T = courbe(
      [
        [6, Z],
        [10, Z + 3],
        [13, Z + 3.4],
        [16, Z + 3],
        [20, Z],
      ],
      0.3,
    ),
    q = redresse(m, T, { force: 12, S: new Set() });
  ok(
    "it still goes round the rock",
    q &&
      q.hexes.every((k) => {
        const [x, z] = lieu(k);
        return Math.hypot(x - X, z - Z) > 2;
      }),
  );
}
{
  // a camp beside the road : the road stays under it, and goes straight elsewhere
  const m = neuve();
  m.C.T.a.set(nu.C.T.a);
  m.C.R.a.fill(0);
  m.villes = [];
  m.lieux = [];
  m.eau = [];
  const [X, Z] = zig[3],
    pres = (l) => l.filter((k) => Math.hypot(lieu(k)[0] - X, lieu(k)[1] - Z) < 1.3),
    v = fil(G, W, hex, P);
  m.armees = [];
  const sans = redresse(m, P, { force: 5, S: new Set() });
  m.armees = [{ id: "a", nom: "Camp", x: X, z: Z }];
  const q = redresse(m, P, { force: 5, S: new Set() }),
    hors = pres(q.hexes).filter((k) => !v.includes(k)).length;
  ok(
    "the road does not leave a camp",
    pres(q.hexes).length >= pres(v).length - 1 && !hors && pres(sans.hexes).length < pres(q.hexes).length,
    JSON.stringify([pres(v).length, pres(sans.hexes).length, pres(q.hexes).length, hors, q.apres]),
  );
}
// gestures
{
  const m = neuve();
  m.C.T.a.set(nu.C.T.a);
  m.C.R.a.fill(0);
  m.villes = [];
  m.lieux = [];
  m.eau = [];
  const R0 = m.C.R.a.slice(),
    S0 = m.C.S.a.slice();
  m.applique({ id: "z", by: "you", op: "road", points: zig });
  ok(
    "a wandering road is told",
    defauts(m).some((d) => d.kind === "wander"),
    JSON.stringify(troncons(G, cases(m)).map((l) => etat(W, l, lieu))),
  );
  const q = tronconEn(m, ...zig[4]),
    s = redresse(m, q.P, { force: 5 });
  m.applique({ id: "s", by: "you", op: "reroute", old: q.sol, points: s.P, width: 0.6, free: true, clean: true });
  ok(
    "nothing of the old road is left beside it",
    (() => {
      const n = cases(m),
        vieux = q.P.slice(2, -2)
          .map((p) => hex(...p))
          .filter((k) => !s.hexes.includes(k) && !s.hexes.some((h) => G.vois(h).includes(k)));
      return vieux.length > 0 && !vieux.some((k) => n.has(k));
    })(),
  );
  ok("smoothed on the map, it is told no more", !defauts(m).length, JSON.stringify(defauts(m).map((d) => d.kind)));
  m.annule();
  m.annule();
  ok("taken back, the map is the same", R0.every((v, i) => v === m.C.R.a[i]) && S0.every((v, i) => v === m.C.S.a[i]));
  m.applique({
    id: "t",
    by: "you",
    op: "road",
    kind: "road",
    tidy: true,
    points: zig.map(([x, z]) => [x, z0 + (z - z0) * 0.5]),
  });
  ok("drawn with the smooth hand, small zigzags do not reach the map", !defauts(m).length);
  m.annule();
  const larg = (k) => {
    m.applique({
      id: k,
      by: "you",
      op: "road",
      kind: k,
      points: [
        [6, z0],
        [20, z0],
      ],
    });
    const n = m.C.R.a.reduce((a, v) => a + (v ? 1 : 0), 0);
    m.annule();
    return n;
  };
  const l = ["path", "road", "great"].map(larg);
  ok("a path is narrower than a road, a road than a great road", l[0] < l[1] && l[1] < l[2], l);
  m.applique({
    id: "p1",
    by: "you",
    op: "road",
    points: [
      [4, z0],
      [22, z0],
    ],
  });
  m.applique({
    id: "p2",
    by: "you",
    op: "road",
    points: [
      [4, z0 + 2.3],
      [22, z0 + 2.3],
    ],
  });
  ok(
    "two roads side by side are told",
    defauts(m).some((d) => d.kind === "close"),
  );
  m.annule();
  m.applique({
    id: "p3",
    by: "you",
    op: "road",
    points: [
      [4, z0 + 7],
      [22, z0 + 7],
    ],
  });
  ok("two roads far apart are not", !defauts(m).some((d) => d.kind === "close"));
  m.annule();
  m.applique({
    id: "p4",
    by: "you",
    op: "road",
    points: [
      [13, z0],
      [13, z0 + 8],
    ],
  });
  ok("a clean fork is not a tangle", !defauts(m).length, JSON.stringify(defauts(m).map((d) => d.kind)));
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
