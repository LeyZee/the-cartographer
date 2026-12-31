// detours.test.mjs - the four faults of a real compilation, each made on purpose on the example, then taken back.     node tests/detours.test.mjs
import { charge } from "../server/charger.mjs";
import { Carte, controles, centreDe } from "../app/noyau.js";
import { achemine, arbresRaides, jonctionsQuiMontent, picsSurRoute, pontsLongs, sansFin } from "../app/detours.js";
import { cases } from "../app/voies.js";
let rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, d);
};
const { sc, b } = await charge("example"),
  c = new Carte(sc, b),
  S = cases(c),
  dit = (t) => controles(c).warnings.filter((w) => w.type === t);
{
  const m = [...c.inst.values()].find((i) => i.s === "mont" && !picsSurRoute(c, S).some((q) => q.i === i)),
    k = [...S].find((k) => {
      const [x, z] = centreDe(c, k % c.W, (k / c.W) | 0);
      return !c.villes.some((v) => Math.hypot(v.x - x, v.z - z) < 9);
    }),
    n = picsSurRoute(c, S).length,
    p = m.p;
  m.p = [...centreDe(c, k % c.W, (k / c.W) | 0)].flatMap((v, i) => (i ? [p[1], v] : [v]));
  ok("a mountain on a road is found", picsSurRoute(c, S).length > n && dit("peak_road").length > 0);
  m.p[1] -= 50;
  ok("one buried under the road is left in peace", !picsSurRoute(c, S).some((q) => q.i === m));
  m.p = p;
  ok("and no more once it is back", picsSurRoute(c, S).length === n);
}
{
  const n = arbresRaides(c).length,
    a = c.arb.filter((a) => !a.mort),
    g = a.find((q) => a.filter((p) => Math.hypot(p.x - q.x, p.z - q.z) < 1.5).length > 5);
  c.applique({
    id: "t",
    op: "sculpt",
    mode: "raise",
    radius: 1.1,
    strength: 6,
    points: Array.from({ length: 16 }, () => [g.x, g.z]),
  });
  const q = arbresRaides(c);
  ok(
    "trees on a slope that has become too steep are counted",
    q.reduce((s, g) => s + g.n, 0) > 0 && q.length >= n,
    `${n} then ${q.length} places`,
  );
  c.annule();
  ok("and forgotten with the gesture", arbresRaides(c).length === n);
}
{
  const e = c.eau,
    r = { nom: "Up", x: [10, 14, 20], z: [10, 10, 10], y: [1, 0.6, 0.3], demi: [0.3, 0.3, 0.3] },
    s = { nom: "Down", x: [20, 26, 30], z: [10, 10, 10], y: [0.8, 0.5, 0.2], demi: [0.3, 0.3, 0.3] };
  c.eau = [r, s];
  const j = jonctionsQuiMontent(c);
  ok("water that climbs from one river to the next", j.length === 1 && Math.abs(j[0].de - 0.5) < 0.01, j[0]?.de);
  s.y = [0.3, 0.2, 0.1];
  ok("the same height is left in peace", !jonctionsQuiMontent(c).length);
  c.eau = e;
}
{
  const l = pontsLongs(c, S);
  ok(
    "a bridge over two hexes of river is said, over one it is not",
    l.every((p) => p.n > 1) && l.length === dit("bridge_long").length,
    l.map((p) => p.n).join(),
  );
}
{
  const m = [...c.inst.values()].find((i) => i.s === "mont" && !picsSurRoute(c, S).some((q) => q.i === i)),
    k = [...S].find((k) => {
      const [x, z] = centreDe(c, k % c.W, (k / c.W) | 0);
      return x > 15 && x < c.LX - 15 && z > 15 && !c.villes.some((v) => Math.hypot(v.x - x, v.z - z) < 9);
    }),
    [X, Z] = centreDe(c, k % c.W, (k / c.W) | 0),
    p = m.p,
    R = c.rayon(m);
  let vu = null;
  for (let f = 0.95; f > 0.3 && !vu; f -= 0.05)
    for (const a of [0, 1.57, 3.14, 4.71]) {
      m.p = [X + R * f * Math.cos(a), p[1], Z + R * f * Math.sin(a)];
      vu = dit("peak_road").find((q) => q.fix?.target === m.id);
      if (vu) break;
    }
  ok("a mountain that bites a road can be made just small enough", !!vu);
  if (vu) {
    c.applique({ ...vu.fix, id: "pr", by: "you" });
    ok("and the road is free after it", !picsSurRoute(c, S).some((q) => q.i.id === m.id), vu.fix.grow);
    c.annule();
  }
  const n = c.inst.get(m.id);
  n.p = p;
}
{
  const e = c.eau,
    mil = [...c.villes].map((v) => [v.x + 5, v.z + 4]).find(([x, z]) => x > 8 && z > 8 && x < c.LX - 8 && z < c.LZ - 8),
    L = [0, 1, 2];
  ok(
    "the rivers of the example all go somewhere",
    !sansFin(c).length,
    sansFin(c)
      .map((q) => q.r.nom)
      .join(),
  );
  const r = {
    nom: "Lost",
    x: L.map((i) => mil[0] - 2 + i),
    z: L.map(() => mil[1]),
    y: [1, 0.8, 0.6],
    demi: [0.3, 0.3, 0.3],
  };
  c.eau = [r];
  ok("one that stops on dry land is said, at its low end", sansFin(c).length === 1 && sansFin(c)[0].x === r.x[2]);
  r.y.reverse();
  ok("whichever way it was drawn", sansFin(c)[0]?.x === r.x[0]);
  c.eau = [
    r,
    {
      nom: "Taker",
      x: L.map(() => r.x[0] - 0.4),
      z: L.map((i) => mil[1] - 1 + i),
      y: [0.6, 0.5, 0.4],
      demi: [0.3, 0.3, 0.3],
    },
  ];
  ok("one that meets another is left in peace", !sansFin(c).some((q) => q.r === r));
  const v = { ...r, y: [1, 0.5, 0.8] };
  c.eau = [
    v,
    {
      nom: "Taker",
      x: L.map(() => v.x[1]),
      z: L.map((i) => mil[1] - 0.3 - i),
      y: [0.5, 0.4, 0.3],
      demi: [0.1, 0.1, 0.1],
    },
  ];
  ok("two springs that run down to a river between them have nothing wrong", !sansFin(c).some((q) => q.r === v));
  c.eau = [v];
  ok("a hollow without a way out is still said", sansFin(c).length === 1);
  c.eau = e;
}
{
  // a river let go in the middle of the land : the way out it is offered leads to water or to the edge, and running it leaves nothing to say
  const { sc, b } = await charge("example"),
    c = new Carte(sc, b),
    libre = (x, z) =>
      x > 6 &&
      z > 6 &&
      x < c.LX - 6 &&
      z < c.LZ - 6 &&
      !c.villes.some((v) => Math.hypot(v.x - x, v.z - z) < 5) &&
      !c.eau.some((r) => r.x.some((X, i) => Math.hypot(X - x, r.z[i] - z) < 4)) &&
      ![...c.inst.values()].some((i) => i.s === "mont" && Math.hypot(i.p[0] - x, i.p[2] - z) < c.rayon(i));
  let n = 0,
    bon = 0,
    sans = 0,
    monte = 0;
  for (let x = 7; x < c.LX - 7; x += 4)
    for (let z = 7; z < c.LZ - 7; z += 4) {
      if (!libre(x, z) || !libre(x + 4, z)) continue;
      const d = new Carte(sc, b);
      try {
        d.applique({
          id: "lost",
          op: "river",
          points: [
            [x, z],
            [x + 2, z + 0.4],
            [x + 4, z],
          ],
          width: 0.4,
          natural: true,
          bridges: true,
          join: true,
        });
      } catch {
        continue;
      }
      const q = sansFin(d).find((q) => q.r.id === "lost");
      if (!q) continue;
      n++;
      const op = achemine(d, q.r, q.x, q.z);
      if (!op) {
        sans++;
        continue;
      }
      try {
        d.applique({ ...op, id: "mend" });
      } catch (e) {
        console.log("     refused", x, z, e.message);
        continue;
      }
      if (!sansFin(d).some((q) => q.r.id === "lost")) bon++;
      const r = d.eau.find((r) => r.id === "lost"),
        y = r.y[0] >= r.y.at(-1) ? r.y : [...r.y].reverse();
      for (let i = 1; i < y.length; i++) monte = Math.max(monte, y[i] - y[i - 1]);
    }
  ok(
    "a river that stops on dry land is offered a way out, and it holds",
    n > 3 && bon === n - sans && bon > n / 2,
    `${n} rivers, ${bon} led to water or to the edge, ${sans} without an honest way`,
  );
  ok("led there, it never climbs", monte < 0.011, monte.toFixed(3));
  ok(
    "the warning carries the gesture",
    (() => {
      const d = new Carte(sc, b);
      for (const r of [1]) d.eau = [...d.eau];
      return controles(d).warnings.every((w) => w.type !== "river_end" || !w.fix || w.fix.op === "bend");
    })(),
  );
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
