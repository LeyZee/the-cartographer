// node tests/noyau.test.mjs : every gesture on the example map, undone and redone, must give back the same map to the bit.
import { charge, exemple } from "../server/charger.mjs";
import { Carte, controles, trajet } from "../app/noyau.js";
import { createHash } from "node:crypto";
await exemple();
const nom = process.argv[2] || "example",
  { sc, b } = await charge(nom),
  c = new Carte(sc, b),
  t = (n, f) => {
    const d = performance.now(),
      r = f();
    console.log(n.padEnd(34), (performance.now() - d).toFixed(1).padStart(7), "ms");
    return r;
  };
const empreinte = () => {
  const h = createHash("md5");
  for (const k in c.C) h.update(new Uint8Array(c.C[k].a.buffer, c.C[k].a.byteOffset, c.C[k].a.byteLength));
  h.update(
    JSON.stringify([
      [...c.inst.values()].sort((a, b) => (a.id < b.id ? -1 : 1)),
      c.arb.filter((a) => !a.mort),
      c.villes,
      c.lieux,
      c.eau,
      c.chemins,
    ]),
  );
  return h.digest("hex");
};
let rate = 0;
const ok = (q, m) => {
  if (!q) {
    rate++;
    console.log("  FAILED:", m);
  }
};
const ops = [
  {
    op: "sculpt",
    mode: "raise",
    radius: 4,
    strength: 0.1,
    points: Array.from({ length: 30 }, (_, i) => [30 + i * 0.5, 40]),
  },
  {
    op: "sculpt",
    mode: "smooth",
    radius: 4,
    strength: 0.2,
    points: [
      [35, 40],
      [36, 40],
    ],
  },
  {
    op: "sculpt",
    mode: "level",
    radius: 3,
    strength: 0.3,
    points: [
      [40, 40],
      [41, 41],
    ],
  },
  { op: "sculpt", mode: "roughen", radius: 3, strength: 0.2, points: [[40, 40]] },
  {
    op: "shape",
    points: [
      [20, 30],
      [30, 34],
    ],
    radius: 4,
    amount: 1.5,
  },
  {
    op: "ridge",
    points: [
      [20, 60],
      [28, 66],
      [38, 70],
    ],
    height: 4,
    width: 8,
  },
  {
    op: "pass",
    points: [
      [62, 42],
      [63, 50],
      [62, 58],
    ],
    width: 3,
    road: true,
  },
  {
    op: "ramp",
    points: [
      [30, 50],
      [36, 51],
    ],
    width: 2.4,
  },
  {
    op: "river",
    points: [
      [56, 36],
      [60, 30],
      [66, 24],
      [76, 18],
    ],
    width: 1,
    name: "Test Brook",
  },
  {
    op: "road",
    points: [
      [30, 22],
      [36, 14],
      [30, 6],
    ],
  },
  { op: "town", x: 50, z: 14, name: "Testville" },
  {
    op: "forest",
    mode: "plant",
    points: [
      [45, 25],
      [50, 28],
    ],
    radius: 3,
  },
  { op: "forest", mode: "clear", points: [[45, 25]], radius: 2 },
  {
    op: "forest",
    mode: "change",
    species: "mountain",
    points: [
      [50, 28],
      [48, 27],
    ],
    radius: 3,
  },
  { op: "ground", texture: "snow", points: [[60, 50]], radius: 4 },
  { op: "terrain", mode: "block", points: [[60, 50]], radius: 3 },
  {
    op: "place",
    model: "rigidmodels/campaign/generic_props/mountains/empire/empire_mountain_05.wsmodel",
    x: 25,
    z: 25,
    yaw: 40,
    scale: 0.6,
  },
  { op: "landmark", name: "Old Stones", x: 50, z: 30 },
  { op: "remove", points: [[52, 52]], radius: 4, kinds: ["mountains", "props", "trees"] },
  {
    op: "bend",
    target: "t8",
    points: [
      [60, 30],
      [65, 28.5],
      [70, 21.6],
    ],
  },
  { op: "current", target: "t8", kind: "deep" },
  {
    op: "ridge",
    points: [
      [14, 44],
      [16, 52],
    ],
    height: 5,
    width: 9,
    mountains: false,
  },
  {
    op: "river",
    points: [
      [15, 48],
      [20, 47],
      [26, 45],
      [32, 44],
    ],
    width: 0.8,
    name: "High Beck",
  },
  { op: "water", mode: "fall", radius: 1, points: [[19.5, 47.1]] },
];
const e = [empreinte()];
ops.forEach((o, i) => {
  o.id = "t" + i;
  t(o.op + " " + (o.mode || ""), () => c.applique(o));
  e.push(empreinte());
});
{
  const d = new Carte(sc, b),
    P = [
      [50, 28],
      [48, 27],
    ],
    F = { op: "forest", radius: 3, points: P, exact: true },
    vus = (k) =>
      k.arb.filter(
        (a) =>
          !a.mort && !/^(shrubs|grass)_/.test(k.essences[a.e]) && P.some((p) => Math.hypot(a.x - p[0], a.z - p[1]) < 3),
      ),
    ou = (L) => JSON.stringify(L.map((a) => [a.x, a.z]).sort((p, q) => p[0] - q[0] || p[1] - q[1]));
  d.applique({ ...F, id: "c1", mode: "plant", species: "lowland" });
  const a = vus(d),
    n = d.arb.length;
  d.applique({ ...F, id: "c2", mode: "change", species: "mountain" });
  const z = vus(d);
  ok(a.length > 10 && ou(a) === ou(z), "the trees changed keep their place");
  ok(
    z.every((q) => /mtn|small_03/.test(d.essences[q.e])),
    "and are all of the new kind",
  );
  const m = d.arb.length;
  d.applique({ ...F, id: "c3", mode: "change", species: "mountain" });
  ok(d.arb.length === m, "asked twice, nothing more happens");
  console.log("trees changed", a.length);
}
{
  let fait = 0;
  for (const q of new Carte(sc, b).eau) {
    const n = q.x.length,
      m = q.y[0] >= q.y[n - 1] ? [6, 0] : [n - 7, n - 1];
    if (n < 20) continue;
    const [i, j] = m,
      dx = q.x[j] - q.x[i],
      dz = q.z[j] - q.z[i],
      P = [
        [q.x[i], q.z[i]],
        [q.x[j] + dx * 0.3 - dz * 0.8, q.z[j] + dz * 0.3 + dx * 0.8],
      ],
      larg = (s) => {
        const d = new Carte(sc, b);
        d.applique({
          op: "bend",
          target: q.id,
          points: P,
          end: "source",
          join: true,
          id: "s1",
          ...(s ? { spring: true } : {}),
        });
        const z = d.eau.find((o) => o.id === q.id);
        return Math.min(z.demi[0], z.demi.at(-1));
      };
    try {
      const s = larg(true),
        u = larg(false);
      fait++;
      ok(s < u * 0.5, "a new source is a narrow spring: " + s.toFixed(2) + " against " + u.toFixed(2));
    } catch {}
  }
  console.log("springs", fait);
  ok(fait > 0, "at least one source was moved");
}
const v = [...c.inst.values()].find((i) => i.ville === "Testville");
t("move town", () => c.applique({ id: "tm", op: "move", target: v.id, x: 52, z: 12, turn: 30 }));
e.push(empreinte());
for (let i = e.length - 2; i >= 0; i--) {
  c.annule();
  ok(empreinte() === e[i], "undo " + i + " " + (ops[i]?.op || "move"));
}
for (let i = 1; i < e.length; i++) {
  c.refait();
  ok(empreinte() === e[i], "redo " + i);
}
const c2 = new Carte(sc, b);
for (const r of c.passe) c2.applique(JSON.parse(JSON.stringify(r.op)));
const h1 = empreinte();
const s = c2;
const g = createHash("md5").update(new Uint8Array(s.C.H.a.buffer)).digest("hex"),
  g1 = createHash("md5").update(new Uint8Array(c.C.H.a.buffer)).digest("hex");
ok(g === g1, "replay from the journal");
const base = new Carte(sc, b),
  k = t("checks", () => controles(base));
console.log(k.summary);
for (const r of k.routes)
  console.log(
    "  ",
    r.from,
    "->",
    r.to,
    r.turns,
    "turns, narrowest",
    r.narrowest_hex,
    "hexes at",
    base.hex(...(r.at || [0, 0])).join(","),
  );
for (const w of k.warnings) console.log("  ", w.level, w.type, w.hex.join(","), w.text);
const r = c.eau.at(-1);
ok(
  r.y.every((y, i) => !i || y <= r.y[i - 1] + 1e-9),
  "the new river never climbs",
);
const tv = c.villes.find((v) => v.nom === "Testville");
ok(tv && c.inst.size > 60, "town present");
ok(
  controles(c).warnings.filter((w) => w.type === "river" && w.text.includes("Test Brook")).length === 0,
  "new river clean",
);
{
  const d = new Carte(sc, b),
    q = d.eau.reduce((m, r) => (Math.max(...r.demi) > Math.max(...m.demi) ? r : m)),
    k = q.x.length >> 1,
    large = 2 * Math.max(...q.demi) >= 1.6 * d.UX;
  try {
    d.applique({ id: "n", op: "current", target: q.id, kind: "ships" });
    ok(large && d.val("T", q.x[k], q.z[k]) === d.cl.fleuve_navigable, "a river ships sail");
  } catch (e) {
    ok(!large, "ships: " + e.message);
  }
}
{
  const r = c.eau.find((r) => r.nom === "High Beck"),
    q = r?.chutes?.[0];
  ok(q, "a waterfall on the beck");
  if (q) {
    const j = r.x.findIndex((x, i) => Math.hypot(x - q.x, r.z[i] - q.z) < 0.01),
      h = q.y - q.bas;
    console.log("    waterfall of", h.toFixed(2));
    ok(h >= 0.35 && Math.abs(r.y[j] - r.y[j + 1] - h) < 1e-6, "the drop is one step");
    ok(
      r.y.every((y, i) => !i || y <= r.y[i - 1] + 1e-9),
      "a waterfall never climbs",
    );
    ok(
      !controles(c).warnings.some((w) => w.type === "river" && w.text.includes("High Beck")),
      "a waterfall is not a fault",
    );
    ok(
      r.x.every((x, i) => i < 3 || i > r.x.length - 4 || c.haut(x, r.z[i]) < r.y[i] + 0.3),
      "its bed is dug",
    );
    const bon = (f) => {
        try {
          f();
          return "";
        } catch (e) {
          return e.message;
        }
      },
      d = new Carte(sc, b),
      p = d.eau[0],
      i = p.x.length >> 1;
    ok(
      /Too flat/.test(bon(() => d.applique({ op: "water", mode: "fall", id: "f1", points: [[p.x[i], p.z[i]]] }))),
      "no waterfall on a flat river",
    );
    ok(
      /click on one/.test(bon(() => d.applique({ op: "water", mode: "fall", id: "f2", points: [[1, 1]] }))) ||
        /river/.test(bon(() => d.applique({ op: "water", mode: "fall", id: "f3", points: [[1, 1]] }))),
      "a waterfall needs a river",
    );
    ok(
      /already/.test(bon(() => c.applique({ op: "water", mode: "fall", id: "f4", points: [[q.x, q.z]] }))),
      "one waterfall at a place",
    );
  }
}
// a river led another way : in the middle, at its mouth, and the ones that were there from the start
const lit = [c.cl.riviere, c.cl.riviere_infranchissable, c.cl.fleuve_navigable],
  fond = (d, r) => {
    let w = 9;
    for (let i = 1; i < r.x.length; i++)
      for (let k = 0; k < 6; k++) {
        const f = k / 6,
          m = (q) => q[i - 1] * (1 - f) + q[i] * f,
          x = m(r.x),
          z = m(r.z);
        if (x > 1 && z > 1 && x < d.LX - 1 && z < d.LZ - 1) w = Math.min(w, m(r.y) - d.haut(x, z));
      }
    return w;
  }; // the shallowest water along a river, looked at between its points too
{
  const d = new Carte(sc, b),
    q = d.eau.reduce((m, r) => (Math.max(...r.demi) > Math.max(...m.demi) ? r : m)),
    k = q.x.length >> 1,
    av = fond(d, q),
    t = d.val("T", q.x[k], q.z[k]);
  d.applique({ op: "current", target: q.id, kind: "deep", id: "p0" });
  let fait = 0;
  for (const [u, w] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [0.7, 0.7],
    [-0.7, -0.7],
  ])
    try {
      d.applique({
        op: "river",
        id: "p1",
        name: "Joining Beck",
        width: 0.8,
        natural: true,
        keepDirection: true,
        points: [
          [q.x[k] + u * 8, q.z[k] + w * 8],
          [q.x[k] + u * 4, q.z[k] + w * 4],
          [q.x[k], q.z[k]],
        ],
      });
      fait = 1;
      break;
    } catch {}
  ok(fait, "a beck joins the river");
  ok(
    fond(
      d,
      d.eau.find((r) => r.id === q.id),
    ) >=
      Math.min(av, 0.02) - 1e-3,
    "a beck that joins a river leaves no dam in it",
  );
  ok(d.val("T", q.x[k], q.z[k]) === d.cl.riviere_infranchissable, "a beck that joins a deep river opens no ford");
}
for (const id of ["t8", ...new Carte(sc, b).eau.slice(0, 6).map((r) => r.id)])
  for (const quoi of ["middle", "mouth"]) {
    const d = new Carte(sc, b);
    if (id === "t8") d.applique(structuredClone(ops[8]));
    const q = d.eau.find((r) => r.id === id),
      n = q.x.length,
      s = [0];
    for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(q.x[i] - q.x[i - 1], q.z[i] - q.z[i - 1]));
    if (s[n - 1] < 14) continue;
    const a = s.findIndex((v) => v > s[n - 1] * 0.5 - 5),
      z = s.findIndex((v) => v > s[n - 1] * 0.5 + 5),
      m = (a + z) >> 1,
      tx = q.x[z] - q.x[a],
      tz = q.z[z] - q.z[a],
      l = Math.hypot(tx, tz),
      av = structuredClone(q),
      avFond = fond(d, q);
    let fait = null,
      why = "";
    for (const k of [2.6, -2.6, 1.6, -1.6]) {
      const p =
        quoi === "middle"
          ? [
              [q.x[a], q.z[a]],
              [q.x[m] - (tz / l) * k, q.z[m] + (tx / l) * k],
              [q.x[z], q.z[z]],
            ]
          : [
              [q.x[a], q.z[a]],
              [q.x[m] - (tz / l) * 2.5 * k, q.z[m] + (tx / l) * 2.5 * k],
            ];
      try {
        d.applique({ op: "bend", target: id, points: p, id: "b1", ...(quoi === "mouth" ? { end: "mouth" } : {}) });
        fait = p;
        break;
      } catch (e) {
        why = e.message;
      }
    }
    if (!fait) {
      console.log("   ", q.nom, quoi, "refused:", why);
      continue;
    }
    const r = d.eau.find((r) => r.id === id),
      bas = r.y.at(-1) <= r.y[0] ? r.y : [...r.y].reverse(),
      avBas = av.y.at(-1) <= av.y[0] ? av.y : [...av.y].reverse(),
      monte = (y) => y.reduce((w, v, i) => Math.max(w, i ? v - y[i - 1] : 0), 0),
      sec =
        quoi === "middle"
          ? lit.includes(d.val("T", av.x[m], av.z[m]))
          : lit.includes(d.val("T", av.x[n - 6], av.z[n - 6]));
    ok(monte(bas) <= monte(avBas) + 1e-6, q.nom + " " + quoi + ": climbs " + monte(bas).toFixed(2));
    ok(!sec, q.nom + " " + quoi + ": the old bed is still wet");
    const trou = r.x.slice(1).reduce((w, x, i) => Math.max(w, Math.hypot(x - r.x[i], r.z[i + 1] - r.z[i])), 0);
    ok(trou < 1.6, q.nom + " " + quoi + ": a gap of " + trou.toFixed(1));
    ok(r.x.length === r.z.length && r.x.length === r.y.length && r.x.length === r.demi.length, "lengths");
    const g = r.x.map((x, i) => r.y[i] - d.haut(x, r.z[i])).slice(3, -3);
    const f = fond(d, r);
    ok(
      f >= Math.min(avFond, 0.02) - 1e-3,
      q.nom + " " + quoi + ": cut by a dam, " + f.toFixed(2) + ", it was " + avFond.toFixed(2),
    );
    console.log("   ", q.nom, quoi, "bent, depth", Math.min(...g).toFixed(2), "to", Math.max(...g).toFixed(2));
    d.annule();
    ok(JSON.stringify(d.eau.find((r) => r.id === id)) === JSON.stringify(av), q.nom + " undone");
  }
// twin peaks : each repair takes one warning away and never makes another, and one gesture does them all
{
  const nu = () => {
      const d = new Carte(sc, b);
      d.applique({
        id: "tw",
        by: "you",
        op: "ridge",
        points: [
          [14, 18],
          [30, 22],
          [46, 18],
          [62, 23],
        ],
        height: 5,
        width: 12,
        mountains: true,
      });
      return d;
    },
    twins = (d) => controles(d).warnings.filter((a) => a.type === "repeated");
  let d = nu(),
    l = twins(d);
  const n0 = l.length;
  ok(n0 > 2, "a range with twin peaks, " + n0);
  let pire = -99;
  for (let k = 0; k < 60 && l[0]?.fix; k++) {
    const n = l.length;
    d.applique({ id: "tw" + k, by: "you", ...structuredClone(l[0].fix) });
    l = twins(d);
    pire = Math.max(pire, l.length - n);
  }
  ok(!l.length && pire < 0, `one by one : ${l.length} left, ${pire}`);
  d = nu();
  l = twins(d).map((a) => a.fix);
  d.applique({
    id: "twa",
    by: "you",
    op: "move",
    follow: true,
    targets: l.map((q) => q.target),
    turns: l.map((q) => q.turn),
  });
  ok(!twins(d).length, "all in one gesture : " + twins(d).length + " left");
  d.annule();
  ok(twins(d).length === n0, "and one undo brings them back");
}
console.log(rate ? rate + " FAILED" : "all good");
process.exit(rate ? 1 : 0);
