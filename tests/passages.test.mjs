// passages.test.mjs - who crosses a river : wading takes 86 % of a turn, a bridge almost nothing, a closed river nobody ; and what a river cuts off is said.
import { charge, exemple } from "../server/charger.mjs";
import {
  Carte,
  controles,
  depart,
  liens,
  pontsDeNavires,
  separees,
  terrainDeMarche,
  trajet,
  traversee,
} from "../app/noyau.js";
await exemple();
const { sc, b } = await charge("example");
let rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, d);
};
/** an empty meadow : no water, no road, no rock, two towns and nothing between them */
const pre = () => {
  const c = new Carte(structuredClone(sc), b);
  c.C.T.a.fill(c.cl.prairie);
  c.C.R.a.fill(0);
  c.C.H.a.fill(1);
  c.eau = [];
  c.lacs = [];
  c.chemins = [];
  c.armees = [];
  for (const i of [...c.inst.values()]) if (i.s !== "ville") c.inst.delete(i.id);
  c.villes = c.villes.slice(0, 2);
  Object.assign(c.villes[0], { x: 30, z: 30 });
  Object.assign(c.villes[1], { x: 50, z: 30 });
  return c;
};
const [A, B] = [
    { x: 30, z: 30 },
    { x: 50, z: 30 },
  ],
  sud = [
    [40, 0.2],
    [40, 20],
    [40, 40],
    [40, sc.u[1] - 0.2],
  ],
  fleuve = (c, o) => {
    c.applique({ op: "river", id: "r", name: "Trial Water", points: sud, width: 1, ...o });
    return c.eau.at(-1);
  };
const pont = (c) =>
    c.applique({
      op: "road",
      id: "p",
      points: [
        [30, 32],
        [40, 32],
        [50, 32],
      ],
    }),
  sec = trajet(pre(), A, B).turns;
{
  const c = pre(),
    av = liens(c),
    r = fleuve(c),
    t = trajet(c, A, B);
  ok(
    "wading costs 86 % of a turn, once",
    Math.abs(t.turns - sec - 0.86) < 0.06 && t.wades === 1,
    `${sec} dry, ${t.turns} through the water, waded ${t.wades}`,
  );
  ok("said as such", traversee(c, r).how === "wade" && /86%/.test(traversee(c, r).text), traversee(c, r).text);
  ok("nobody is cut off", separees(c, av, liens(c)) === null);
  const w = controles(c).warnings.filter((w) => w.type === "wade");
  ok("a town reached only through the water is said", w.length === 1, w.map((w) => w.text).join());
  const f = depart(c, r.x[r.x.length >> 1], r.z[r.x.length >> 1])[0];
  ok("an army never starts in the water", f?.level === 3, f?.why);
  pont(c);
  const q = trajet(c, A, B);
  ok("a bridge makes it quick", q.wades === 0 && q.turns < sec + 0.1, q.turns + " turns");
  ok(
    "and nothing is left to say",
    !controles(c).warnings.some((w) => w.type === "wade") && traversee(c, r).bridges === 1,
    traversee(c, r).text,
  );
}
for (const w of [0.8, 1, 1.6, 2.4]) {
  const c = pre();
  fleuve(c, { width: w, crossable: true });
  const t = trajet(c, A, B);
  ok(
    `the price does not follow the width, ${w}`,
    Math.abs(t.turns - sec - 0.86) < 0.06 && t.wades === 1,
    t.turns + " turns",
  );
}
{
  const c = pre();
  c.applique({
    op: "river",
    id: "d",
    points: [
      [34, 0.2],
      [38, 20],
      [46, 40],
      [50, sc.u[1] - 0.2],
    ],
    width: 0.5,
    crossable: true,
  });
  const t = trajet(c, A, B);
  ok("a narrow slanting brook is waded too, not slipped through", t.wades === 1, `${t.turns} turns, waded ${t.wades}`);
}
{
  const c = pre(),
    av = liens(c),
    r = fleuve(c, { crossable: false }),
    m = separees(c, av, liens(c));
  ok("a closed river cuts the towns apart, and it is said", /cuts .* off from/.test(m || ""), m);
  ok("nobody crosses it", traversee(c, r).how === "closed" && trajet(c, A, B).turns === null, traversee(c, r).text);
  ok(
    "the check says it",
    controles(c).warnings.some((w) => w.type === "unreachable"),
  );
  pont(c);
  ok(
    "a bridge opens it",
    traversee(c, r).how === "bridge" && trajet(c, A, B).turns < sec + 0.1 && separees(c, av, liens(c)) === null,
    traversee(c, r).text,
  );
}
{
  const c = pre(),
    r = fleuve(c, { crossable: false });
  c.applique({ op: "water", mode: "ford", id: "g", radius: 1.2, points: [[40, 30]] });
  const t = trajet(c, A, B);
  ok(
    "a ford opens a closed river, slowly",
    traversee(c, r).how === "ford" && t.wades === 1 && t.turns > sec + 0.8,
    `${t.turns} turns. ${traversee(c, r).text}`,
  );
}
// a road over a river ships sail : the bridge is a whole block of water, whatever comes first and whichever way the road goes
{
  const large = (c, points = sud, w = 2.4) => {
      c.applique({ op: "river", id: "s", name: "Trial Water", points, width: w });
      c.applique({ op: "current", id: "k", target: "s", kind: "ships" });
    },
    touche = (p, q) => {
      const [a, b] = p,
        [u, v] = q,
        d = a % 2 ? -1 : 0;
      return a === u ? Math.abs(b - v) === 1 : Math.abs(a - u) === 1 && (v === b + d || v === b + d + 1);
    },
    uni = (L) => {
      const vu = [L[0]];
      for (const p of vu) for (const q of L) if (!vu.includes(q) && touche(p, q)) vu.push(q);
      return vu.length === L.length;
    };
  for (const [n, eau, voie] of [
    [
      "straight",
      sud,
      [
        [30, 32],
        [50, 32],
      ],
    ],
    [
      "slanting",
      sud,
      [
        [30, 26],
        [50, 38],
      ],
    ],
    [
      "river to the east",
      [
        [0.2, 40],
        [40, 40],
        [sc.u[0] - 0.2, 40],
      ],
      [
        [40, 30],
        [40, 50],
      ],
    ],
  ]) {
    const c = pre();
    large(c, eau);
    ok(`no road, no bridge, ${n}`, !pontsDeNavires(c).length);
    c.applique({ op: "road", id: "p", points: voie });
    const L = pontsDeNavires(c),
      p = L[0];
    ok(
      `a whole block of water, ${n}`,
      L.length === 1 && p.cells.length >= 6 && p.banks === 2 && uni(p.cells) && p.road.length < p.cells.length,
      `${p?.cells.length} hexes, ${p?.road.length} of road`,
    );
    ok(
      `every hex of it is water, ${n}`,
      p.cells.every(
        ([a, b]) => c.val("T", (a + 0.5) * c.UX, c.LZ - (b + 0.5 - 0.5 * (a % 2)) * c.UZ) === c.cl.fleuve_navigable,
      ),
    );
    ok("nothing to say against it", !controles(c).warnings.some((w) => w.type === "ship_bridge"));
    c.annule();
    ok("taken back with the road", !pontsDeNavires(c).length);
  }
  {
    const c = pre();
    large(c);
    c.applique({
      op: "road",
      id: "p",
      points: [
        [30, 32],
        [40, 32],
      ],
    });
    ok(
      "a road that stops in the water is said",
      controles(c).warnings.some((w) => w.type === "ship_bridge" && /other bank/.test(w.text)),
    );
  }
  {
    const c = pre();
    large(c);
    c.applique({
      op: "road",
      id: "p",
      points: [
        [38, 20],
        [39, 30],
        [38, 40],
      ],
    });
    const L = pontsDeNavires(c);
    ok("a road that skirts the shore is no bridge", !L.some((p) => p.banks > 1), `${L.length} places in the water`);
  }
  {
    const c = pre();
    fleuve(c, { crossable: false });
    pont(c);
    ok("a small river has none", !pontsDeNavires(c).length);
  }
}
// roads that knot together : a cross is said, a fork and two roads side by side are not
{
  const noeuds = (L) => {
    const c = pre();
    L.forEach((points, k) => c.applique({ op: "road", id: "n" + k, points }));
    return controles(c).warnings.filter((w) => w.type === "crossroads").length;
  };
  ok(
    "a crossroads of four is said, a fork is not",
    noeuds([
      [
        [20, 14],
        [36, 14],
      ],
      [
        [28, 6],
        [28, 22],
      ],
    ]) === 1 &&
      !noeuds([
        [
          [20, 14],
          [36, 14],
        ],
        [
          [28, 14],
          [28, 22],
        ],
      ]) &&
      !noeuds([
        [
          [20, 14],
          [36, 14],
        ],
        [
          [20, 16],
          [36, 16],
        ],
      ]),
  );
  const va = (d, r) => [28 + r * Math.cos((d * Math.PI) / 180), 14 + r * Math.sin((d * Math.PI) / 180)],
    faux = [],
    tus = [];
  for (let a = 0; a < 180; a += 20)
    for (const e of [60, 90, 120]) {
      const route = [va(a, -8), va(a, 8)];
      if (noeuds([route, [va(a, 0), va(a + e, 8)]])) faux.push([a, e]);
      if (!noeuds([route, [va(a + e, -8), va(a + e, 8)]])) tus.push([a, e]);
    }
  ok(
    "whatever the way they turn",
    !faux.length && !tus.length,
    `${faux.length} forks said, ${tus.length} crossings missed ${JSON.stringify([faux, tus]).slice(0, 200)}`,
  );
}
// what the map keeps of the march ground is what a full reading gives, after every gesture, taken back and done again
{
  const c = new Carte(structuredClone(sc), b),
    v = c.villes[0],
    neuf = () =>
      terrainDeMarche(
        Object.create(c, { marchable: { value: null, writable: true }, foule: { value: null, writable: true } }),
      ),
    meme = () => {
      const a = terrainDeMarche(c),
        z = neuf();
      return ["cout", "roc", "rt", "gue"].every((k) => a[k].every((q, i) => q === z[k][i]));
    };
  terrainDeMarche(c);
  const P = [
      [30, 40],
      [40, 44],
      [52, 40],
    ],
    L = [
      {
        op: "river",
        points: [
          [20, 45],
          [40, 50],
          [60, 46],
        ],
        width: 1.4,
        natural: true,
        bridges: true,
      },
      { op: "water", mode: "paint", radius: 3, shore: "marsh", depth: 0.8, points: P },
      { op: "water", mode: "dry", radius: 3, points: P },
      {
        op: "road",
        points: [
          [30, 30],
          [44, 34],
          [50, 28],
        ],
      },
      { op: "terrain", mode: "block", radius: 2, points: P },
      { op: "terrain", mode: "open", radius: 2, points: P },
      { op: "forest", mode: "plant", species: "auto", radius: 4, density: 1, points: P },
      {
        op: "ridge",
        points: [
          [24, 24],
          [40, 20],
          [60, 24],
        ],
        height: 4,
        width: 10,
      },
      {
        op: "pass",
        points: [
          [42, 12],
          [42, 22],
          [42, 32],
        ],
        width: 4,
        road: true,
      },
      { op: "town", name: "Newtown", x: 60, z: 54, prefab: "bretonnia_minor_level_2", yaw: 0, rank: "mineure" },
      {
        op: "bend",
        target: c.eau[0].id,
        points: [
          [c.eau[0].x[4], c.eau[0].z[4]],
          [c.eau[0].x[4], c.eau[0].z[4] - 6],
        ],
        end: "source",
      },
      { op: "current", target: c.eau[0].id, kind: "ford" },
      { op: "remove", ids: [[...c.inst.values()].find((i) => i.ville === v.nom)?.id].filter(Boolean) },
    ],
    faux = [];
  let n = 0;
  for (const [i, op] of L.entries()) {
    try {
      c.applique({ ...op, id: "k" + i });
      n++;
    } catch (e) {
      console.log("       ", op.op, "refused:", e.message);
      continue;
    }
    if (!meme()) faux.push(op.op);
    c.annule();
    if (!meme()) faux.push(op.op + " undone");
    c.refait();
    if (!meme()) faux.push(op.op + " redone");
  }
  ok("the march ground follows every gesture", !faux.length && n > 10, n + " gestures " + faux.join());
}
for (const nom of process.argv.slice(2)) {
  const { sc, b } = await charge(nom),
    c = new Carte(sc, b),
    t = performance.now(),
    k = controles(c);
  console.log(`\n${nom}, checks in ${Math.round(performance.now() - t)} ms, ${k.summary || ""}`);
  for (const r of c.eau) console.log("  ", traversee(c, r).text);
  for (const w of k.warnings)
    if (["unreachable", "wade", "army"].includes(w.type)) console.log("  ", w.level, w.type, w.hex.join(), w.text);
}
console.log(rates ? rates + " failed" : "all good");
process.exit(rates ? 1 : 0);
