// traits.test.mjs - a stroke painted live and the same stroke played again from its list must give the same map, to the last pixel ; and one undo takes it all back.
import { charge, exemple } from "../server/charger.mjs";
import { Carte, bandes, bassin, coursDe, lacEn, liens, place, veille } from "../app/noyau.js";
await exemple();
const nom = process.argv[2] || "example",
  { sc, b } = await charge(nom),
  neuve = () => new Carte(structuredClone(sc), b);
let rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, d);
};
const pareil = (a, z) => {
  for (const k of ["H", "S", "T", "R"])
    for (let i = 0; i < a.C[k].a.length; i++) if (a.C[k].a[i] !== z.C[k].a[i]) return `${k} ${i}`;
  const v = (c) => JSON.stringify(c.arb.filter((q) => !q.mort).map(({ x, z, l, t, e }) => [x, z, l, t, e]));
  const w = (c) => JSON.stringify(c.lacs.map((l) => [l.y, bandes(c, l)]));
  const o = (c) =>
    JSON.stringify([...c.inst.values()].map((i) => [i.id, i.m, i.p, i.M]).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  return o(a) !== o(z) ? "objects" : v(a) !== v(z) ? "trees" : w(a) !== w(z) ? "lakes" : "";
};
const P = [];
for (let i = 0; i < 40; i++) P.push([+(40 + i * 0.5).toFixed(3), +(40 + 4 * Math.sin(i / 6)).toFixed(3)]);
for (const op of [
  ...["raise", "lower", "level", "smooth", "slope", "erode"].map((mode) => ({
    op: "sculpt",
    mode,
    radius: 3.5,
    strength: 0.12,
    edge: 0.3,
  })),
  { op: "forest", mode: "plant", species: "auto", natural: true, radius: 3, density: 1 },
  { op: "forest", mode: "clear", radius: 3 },
  ...["fields", "rocks", "flowers", "clear"].map((mode) => ({ op: "dress", mode, radius: 3, density: 1 })),
  { op: "ground", texture: "grass_wet", radius: 2 },
  { op: "terrain", mode: "block", radius: 2 },
  ...["beach", "cliff", "marsh"].map((shore) => ({ op: "water", mode: "paint", shore, radius: 3, depth: 0.8 })),
]) {
  const vif = neuve(),
    base = neuve(),
    o = { ...op, exact: true, id: "g" + op.op + op.mode, points: [] };
  let pire = 0;
  vif.ouvre(o);
  for (const p of P) {
    o.points.push(p);
    const t = performance.now();
    vif.trait(o, ...p);
    pire = Math.max(pire, performance.now() - t);
  }
  vif.ferme();
  const ecrit = JSON.parse(JSON.stringify(o)),
    rejoue = neuve();
  rejoue.applique(ecrit);
  const n = `${op.op} ${op.mode || ""}`.trim();
  ok(n + ": live and replayed are the same", !pareil(vif, rejoue), pareil(vif, rejoue));
  ok(n + ": changes the map", !!pareil(vif, base) || op.mode === "clear");
  vif.annule();
  ok(n + ": one undo takes it all back", !pareil(vif, base), pareil(vif, base));
  ok(n + ": a dab is quick", pire < 30, pire.toFixed(1) + " ms");
}
{
  const c = neuve(),
    v = c.villes[0];
  ok("nothing wrong at first", veille(c, v.x, v.z, 2) === null, veille(c, v.x, v.z, 2) || "");
  for (let i = 0; i < 12; i++)
    c.applique({
      op: "sculpt",
      mode: "raise",
      radius: 2,
      strength: 0.2,
      edge: 0,
      id: "h" + i,
      points: [[v.x + 1.2, v.z]],
    });
  ok(
    "a town on uneven ground is said at once",
    /Uneven/.test(veille(c, v.x, v.z, 2) || ""),
    veille(c, v.x, v.z, 2) || "",
  );
  ok("a town on a town is refused", place(c, v.x + 1, v.z, true).ok === 0);
  ok("a house on a meadow is fine", place(c, 40, 40, false, 0.3).ok > 0);
}
{
  const c = neuve();
  c.C.R.a.fill(0);
  const l = liens(c),
    v = c.villes[0],
    tour = [];
  for (let i = 0; i <= 40; i++) tour.push([v.x + 6 * Math.cos(i * 0.1571), v.z + 6 * Math.sin(i * 0.1571)]);
  for (const p of tour) c.applique({ op: "terrain", mode: "block", radius: 1.4, id: "t" + p, points: [p] });
  const m = liens(c);
  ok("a wall around a town cuts it off", l[0] === l[1] && m[0] !== m[1], l.join() + " -> " + m.join());
}
{
  const c = neuve(),
    t = {};
  c.applique({
    op: "forest",
    mode: "plant",
    species: "auto",
    natural: true,
    radius: 4,
    density: 1,
    exact: true,
    id: "f",
    points: P,
  });
  const n = c.arb.length - neuve().arb.length,
    tailles = new Set(c.arb.slice(-n).map((a) => a.t.toFixed(2)));
  for (const a of c.arb.slice(-n)) {
    t[c.essences[a.e]] = (t[c.essences[a.e]] || 0) + 1;
    if (c.val("R", a.x, a.z)) rates++;
  }
  ok(
    "a natural forest mixes kinds and sizes",
    Object.keys(t).length > 3 && tailles.size > 6,
    `${n} trees, ${Object.keys(t).length} kinds`,
  );
}
{
  const c = neuve(),
    A = [45, 40];
  c.applique({ op: "shape", radius: 14, amount: 3, flat: 1, id: "c9", points: [A] });
  c.applique({ op: "sculpt", mode: "lower", radius: 4, strength: 0.5, edge: 0, id: "c0", points: [A, A, A, A] });
  const y = c.haut(...A) + 0.6,
    b = bassin(c, ...A, y);
  ok("a hollow holds its water", b?.size > 50, String(b?.size));
  ok("too much runs out", bassin(c, ...A, y + 20) === null);
  c.applique({ op: "water", mode: "fill", radius: 3, level: y, id: "c1", points: [A] });
  ok("filled", Math.abs(lacEn(c, ...A)?.y - y) < 1e-6);
  const l = c.lacs[0];
  ok(
    "no water hangs over dry land",
    bandes(c, l).every(([j, a, z]) => {
      const T = c.C.T;
      return [a, z].every((i) => c.haut(((i + 0.5) / T.w) * c.LX, c.LZ - ((j + 0.5) / T.h) * c.LZ) < y + 0.05);
    }),
  );
  const R = [[A[0] + 10, A[1] + 7], [A[0] + 8, A[1] + 5], A];
  ok("a river to a lake ends well", !/nowhere/.test(coursDe(c, R) || ""), coursDe(c, R) || "");
  c.applique({ op: "river", natural: true, width: 1.4, id: "c2", keepDirection: true, points: R });
  const e = c.eau.at(-1);
  ok("it meets the lake at its level", Math.abs(e.y.at(-1) - y) < 0.02, e.y.at(-1).toFixed(3) + " / " + y.toFixed(3));
  ok(
    "it never climbs",
    e.y.every((v, i) => !i || v <= e.y[i - 1] + 1e-9),
  );
  const k = e.x.length >> 1;
  c.applique({ op: "water", mode: "ford", radius: 1, id: "c3", points: [[e.x[k], e.z[k]]] });
  ok("a ford opens the river", c.val("T", e.x[k], e.z[k]) === c.cl.riviere);
  c.applique({ op: "water", mode: "dry", radius: 9, id: "c4", points: [A] });
  ok("dried up", !lacEn(c, ...A));
  for (let i = 0; i < 6; i++) c.annule();
  ok("all undone", !pareil(c, neuve()), pareil(c, neuve()));
}
console.log(rates ? rates + " failed" : "all good");
process.exit(rates ? 1 : 0);
