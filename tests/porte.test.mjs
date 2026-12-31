// porte.test.mjs - the gestures of a region carried into a larger frame fall on the same hexes.   node tests/porte.test.mjs
import { contient, decale, ecart, pareil } from "../app/porte.js";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  UX = 0.666325,
  UZ = 0.7694058,
  A = [1080, 506, 118, 104],
  B = [994, 412, 238, 208],
  lieu = (f, c, r) => [(c - f[0] + 0.5) * UX, f[3] * UZ - (r - f[1] + 0.5 + (c & 1 ? -0.5 : 0)) * UZ],
  pres = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-3;
const [dx, dz] = ecart(A, B, UX, UZ),
  H = [
    [1136, 560],
    [1131, 551],
    [1197, 609],
    [1080, 506],
  ];
for (const h of H) {
  const p = lieu(A, ...h),
    o = decale({ op: "shape", points: [p] }, dx, dz);
  ok("hex " + h, pres(o.points[0], lieu(B, ...h)), o.points[0].join(" "));
}
const g = {
    op: "remove",
    ids: ["b3"],
    alert: { level: 1 },
    was: { h: [1], t: [7], w: 0, o: [["b3", "m", ...lieu(A, 1136, 560)]] },
  },
  o = decale(g, dx, dz);
ok(
  "what it took away is looked for there",
  pres(o.was.o[0].slice(2), lieu(B, 1136, 560)) && o.was.h[0] === 1 && !o.alert && g.alert,
);
ok("a third number stays", decale({ op: "x", points: [[1, 2, 9]] }, 1, 1).points[0][2] === 9);
ok(
  "a move by a length stays",
  ((m) => m.dx === 2 && m.dz === 3)(decale({ op: "move", target: "a", dx: 2, dz: 3 }, 9, 9)),
);
ok("both lines of a road", decale({ op: "reroute", points: [[0, 0]], old: [[1, 1]] }, 1, 2).old[0].join() === "2,3");
{
  const m = {
    charge: (await import("../server/charger.mjs")).charge,
    ex: (await import("../server/charger.mjs")).exemple,
    C: (await import("../app/noyau.js")).Carte,
  };
  await m.ex();
  const { sc, b } = await m.charge("example"),
    neuve = () => {
      const c = new m.C(sc, b);
      c.C.H.a.fill(1);
      c.C.R.a.fill(0);
      c.C.T.a.fill(c.cl.prairie);
      c.villes = [];
      return c;
    },
    R = {
      op: "ridge",
      id: "r",
      points: [
        [20, 30],
        [27, 33],
      ],
      height: 5,
      width: 7,
    },
    c1 = neuve(),
    c2 = neuve(),
    c3 = neuve(),
    pas = neuve(),
    u = (40 * pas.LX) / pas.C.H.w;
  c1.applique(structuredClone(R));
  c2.applique(decale(R, u, 0));
  c3.applique({ ...structuredClone(R), points: R.points.map((p) => [p[0] + u, p[1]]) });
  const e = (c) => {
    let m = 0;
    for (let x = 14; x < 33; x += 0.5)
      for (let z = 24; z < 39; z += 0.5) m = Math.max(m, Math.abs(c.haut(x + u, z) - c1.haut(x, z)));
    return m;
  };
  ok(
    "a ridge keeps its shape when carried",
    e(c2) < 0.15 && e(c3) > 0.4,
    e(c2).toFixed(3) + " ; without du " + e(c3).toFixed(3),
  );
  ok("carried twice, the way adds up", decale(decale(R, 1, 2), 3, 4).du.join() === "4,6");
}
ok("whole inside", contient(B, A) && !contient(A, B) && !contient([1081, 412, 238, 208], A));
ok("the stagger", pareil(B, A) && !pareil([995, 0, 1, 1], A));
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
