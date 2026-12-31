// ponts.test.mjs - a bridge carries on its road : whatever the angle of the road and of the river, the deck lies on the hexes of the road.   node tests/ponts.test.mjs [map]
import { charge, exemple } from "../server/charger.mjs";
import { Carte, controles } from "../app/noyau.js";
import { PONT, alertesPonts, estPont, mesurePonts } from "../app/ponts.js";
import { cases } from "../app/voies.js";
await exemple();
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  { sc, b } = await charge(process.argv[2] || "example");
const neuve = () => {
  const c = new Carte(structuredClone(sc), {
    ...b,
    sols: b.sols.slice(),
    relief: b.relief.slice(),
    classes: b.classes.slice(),
    routes: b.routes.slice(),
  });
  c.C.T.a.fill(c.cl.plaine);
  c.C.R.a.fill(0);
  c.C.H.a.fill(1);
  c.villes = [];
  c.eau = [];
  c.chemins = [];
  c.lacs = [];
  c.lieux = [];
  for (const i of [...c.inst.values()]) c.inst.delete(i.id);
  return c;
};
const X = (b) => b.reduce((m, q) => Math.max(m, q), 0),
  mal = [],
  sans = [],
  secs = [];
let n = 0,
  plat = 0;
for (let r = 0; r < 180; r += 30)
  for (let a = 0; a < 180; a += 15)
    for (const w of [0.9, 1.8]) {
      const lit = (c) => {
          const r = c.eau[0];
          let s = 0;
          r.x.forEach((x, k) => {
            const p = r.x[Math.min(k + 1, r.x.length - 1)] - r.x[Math.max(k - 1, 0)],
              q = r.z[Math.min(k + 1, r.x.length - 1)] - r.z[Math.max(k - 1, 0)],
              l = Math.hypot(p, q) || 1;
            for (const e of [-0.9, -0.5, 0, 0.5, 0.9])
              if (c.haut(x - (q / l) * e * r.demi[k], r.z[k] + (p / l) * e * r.demi[k]) > r.y[k]) s++;
          });
          return s;
        },
        t = Math.abs((((r - a) % 180) + 180) % 180),
        biais = Math.min(t, 180 - t);
      if (biais < 45) continue;
      const c = neuve(),
        x = c.LX / 2 + 0.13 * ((a / 15) % 5),
        z = c.LZ / 2 + 0.21 * ((r / 30) % 3),
        L = (g, l) =>
          [-1, -0.4, 0, 0.4, 1].map((s) => [x + s * l * Math.cos(g / 57.2958), z + s * l * Math.sin(g / 57.2958)]);
      c.applique({ op: "river", id: "r", points: L(r, 9), width: w, crossable: true });
      const sec = lit(c);
      c.applique({ op: "road", id: "c", points: L(a, 9), square: 2 });
      n++;
      if (lit(c) > sec) secs.push(`river ${r} road ${a} width ${w}: ${lit(c) - sec}`);
      const S = cases(c),
        M = mesurePonts(c, S),
        m = M[0];
      if (M.length !== 1) {
        sans.push(`river ${r} road ${a} width ${w}: ${M.length} bridges`);
        continue;
      }
      if (m.gap > 0.12 || m.turn > 8)
        mal.push(`river ${r} road ${a} width ${w}: ${m.gap.toFixed(2)} u, ${m.turn.toFixed(0)} deg`);
      if (Math.abs(m.step) > 0.1) (plat++, mal.push(`river ${r} road ${a} width ${w}: step ${m.step.toFixed(2)}`));
    }
ok(`one bridge at each of the ${n} crossings`, !sans.length, sans.slice(0, 6).join(" | "));
ok(
  "every deck lies on the hexes of its road, and the bank meets it",
  !mal.length,
  `${mal.length}: ` + mal.slice(0, 8).join(" | "),
);
ok("no road buries the river beside its bridge", !secs.length, `${secs.length}: ` + secs.slice(0, 5).join(" | "));
const pont0 = () => {
  const c = neuve(),
    x = c.LX / 2,
    z = c.LZ / 2;
  c.applique({
    op: "river",
    id: "r",
    points: [
      [x - 9, z],
      [x, z + 0.3],
      [x + 9, z],
    ],
    width: 1,
    crossable: true,
  });
  c.applique({
    op: "road",
    id: "c",
    points: [
      [x, z - 8],
      [x + 0.1, z],
      [x, z + 8],
    ],
    square: true,
  });
  return c;
};
{
  const pose = (droit) => {
    const c = neuve(),
      x = c.LX / 2,
      z = c.LZ / 2;
    c.applique({
      op: "river",
      id: "r",
      points: [
        [x - 9, z],
        [x, z + 0.3],
        [x + 9, z],
      ],
      width: 1,
      crossable: true,
    });
    c.applique({
      op: "road",
      id: "c",
      points: [
        [x - 5, z - 8],
        [x + 0.2, z],
        [x + 4, z + 8],
      ],
      ...(droit ? { square: true } : {}),
    });
    return c;
  };
  const c = pose(false),
    av = mesurePonts(c, cases(c))[0],
    al = [];
  alertesPonts(c, (t, l, x, z, texte, fix) => al.push({ t, texte, fix }), cases(c));
  ok(
    "an old gesture is replayed as it was, and the check says its bridge is askew",
    al.length === 1 && al[0].t === "bridge_off" && al[0].fix,
    `${av.gap.toFixed(2)} u, ${av.turn.toFixed(0)} deg`,
  );
  if (al[0]?.fix) {
    const avant = [...c.C.R.a].reduce((s, v) => s + v, 0);
    c.applique({ ...al[0].fix, id: "f" });
    const M = mesurePonts(c, cases(c));
    ok(
      "Fix it puts the bridge in line, and leaves only one",
      M.length === 1 && M[0].gap < 0.12 && M[0].turn < 8,
      M.map((m) => `${m.gap.toFixed(2)} u, ${m.turn.toFixed(0)} deg, step ${m.step.toFixed(2)}`).join(" | "),
    );
    c.annule();
    ok(
      "and it can be undone",
      [...c.C.R.a].reduce((s, v) => s + v, 0) === avant && Math.abs(mesurePonts(c, cases(c))[0].turn - av.turn) < 1e-6,
    );
  }
  const d = pose(true),
    R = controles(d).warnings.filter((q) => q.type === "bridge_off");
  ok("the checks of a map have nothing to say about a new bridge", !R.length);
}
for (const [mot, d] of [
  ["low", -0.5],
  ["high", 0.5],
]) {
  const c = pont0(),
    b = mesurePonts(c, cases(c))[0],
    lis = () => {
      const l = [];
      alertesPonts(c, (t, n, x, z, texte, fix) => l.push({ texte, fix }), cases(c));
      return l;
    },
    H = c.C.H.a;
  c.ouvre({ op: "terrain", id: "h" });
  c.disque("H", b.x, b.z - 1.5, 1.1, (i) => {
    H[i] += d;
  });
  c.disque("H", b.x, b.z + 1.5, 1.1, (i) => {
    H[i] += d;
  });
  c.ferme();
  const l = lis();
  ok(
    `a bank too ${mot} is said`,
    l.length === 1 && l[0].texte.includes(mot),
    l[0]?.texte || mesurePonts(c, cases(c))[0].step,
  );
  if (l[0]?.fix) {
    c.applique({ ...l[0].fix, id: "m" });
    ok("  and mended", !lis().length, mesurePonts(c, cases(c))[0].step.toFixed(2));
  }
}
{
  const c = neuve(),
    x = c.LX / 2,
    z = c.LZ / 2,
    t = performance.now();
  c.applique({
    op: "road",
    id: "c",
    points: [
      [x - 8, z],
      [x, z + 1],
      [x + 8, z],
    ],
    square: true,
  });
  ok("a road without water gets no bridge", ![...c.inst.values()].some(estPont));
}
{
  const pose = (sq) => {
      const c = neuve(),
        x = c.LX / 2,
        z = c.LZ / 2;
      c.applique({
        op: "river",
        id: "r",
        points: [
          [x, z - 12],
          [x + 0.3, z],
          [x, z + 12],
        ],
        width: 1,
        crossable: true,
      });
      c.applique({
        op: "road",
        id: "c",
        points: [
          [x - 6, z],
          [x - 2, z],
          [x + 2, z + 1],
          [x + 2.6, z - 3],
          [x + 3, z - 6],
          [x + 8, z - 7],
        ],
        square: sq,
      });
      const Q = c.chemins.at(-1).P;
      return { loin: Math.min(...Q.map((p) => Math.hypot(p[0] - x - 3, p[1] - z + 6))), M: mesurePonts(c, cases(c)) };
    },
    a = pose(true),
    b = pose(2);
  {
    const c = neuve(),
      x = c.LX / 2,
      z = c.LZ / 2;
    c.applique({
      op: "river",
      id: "r",
      points: [
        [x, z - 12],
        [x + 0.3, z],
        [x, z + 12],
      ],
      width: 1,
      crossable: true,
    });
    c.applique({
      op: "road",
      id: "c",
      points: [
        [x - 2.6, z - 2.4],
        [x - 2.7, z],
        [x - 1.8, z + 0.6],
        [x + 2, z - 1],
        [x + 8, z - 2],
      ],
      square: 2,
    });
    const M = mesurePonts(c, cases(c));
    ok(
      "and so does one that begins on the bank",
      M.length === 1 && M[0].gap < 0.12 && M[0].turn < 8,
      M.map((m) => `${m.gap.toFixed(2)} u, ${m.turn.toFixed(0)} deg`).join(),
    );
  }
  ok(
    "a road that turns along the bank after its bridge still goes where it was led",
    b.loin < 0.5 && b.M.length === 1,
    `${b.loin.toFixed(2)} u, ${b.M.length} bridge`,
  );
  ok("and an older gesture comes back as it was drawn", a.loin > 1, a.loin.toFixed(2));
}
{
  const c = neuve(),
    x = c.LX / 2,
    z = c.LZ / 2,
    lis = () => {
      const l = [];
      alertesPonts(c, (t, n, x, z, texte, fix) => l.push({ t, fix }), cases(c));
      return l.filter((q) => q.t === "road_wet");
    };
  c.applique({
    op: "road",
    id: "c",
    points: [
      [x - 8, z - 1],
      [x, z],
      [x + 8, z + 1],
    ],
    square: 2,
  });
  ok("a dry road is left alone", !lis().length);
  c.applique({
    op: "river",
    id: "r",
    points: [
      [x, z - 12],
      [x + 0.3, z],
      [x, z + 12],
    ],
    width: 1,
    crossable: true,
  });
  for (const i of [...c.inst.values()]) if (estPont(i)) c.inst.delete(i.id);
  const l = lis();
  ok("a road through the water is said once", l.length === 1 && l[0].fix, l.length);
  if (l[0]?.fix) {
    c.applique({ ...l[0].fix, id: "f" });
    const M = mesurePonts(c, cases(c));
    ok(
      "and Fix it builds its bridge, in line",
      !lis().length && M.length === 1 && M[0].gap < 0.12 && M[0].turn < 8,
      `${lis().length} left, ${M.map((m) => m.gap.toFixed(2) + " u, " + m.turn.toFixed(0) + " deg").join()}`,
    );
  }
}
process.exit(rates ? 1 : 0);
