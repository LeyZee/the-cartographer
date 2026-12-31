// regions.test.mjs - the land shared among the towns, borders painted by hand, provinces, and what the checks say of a bad division.   node tests/regions.test.mjs [map]
import { charge, exemple } from "../server/charger.mjs";
import { Carte, controles } from "../app/noyau.js";
import {
  alertesRegions,
  autour,
  caseP,
  enSuites,
  lieuP,
  mesureRegions,
  regionDe,
  regionEn,
  regionsDe,
  teintes,
  partageSeul,
} from "../app/regions.js";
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
    });
const c = neuve(),
  dits = (c) => {
    const l = [];
    alertesRegions(c, (type, level, x, z, text, fix) => l.push({ type, level, x, z, text, fix }));
    return l;
  },
  genre = (l, t) => l.filter((q) => q.type === t),
  empreinte = (c) => enSuites(c.C.P.a).join() + JSON.stringify(c.regions),
  mer = new Set([c.cl.mer, c.cl.lac]);
let faux = 0;
for (let k = 0; k < c.W * c.H; k += 7) {
  const [x, z] = lieuP(c, k);
  if (caseP(c, x, z) !== k) faux++;
  const v = autour(c, k);
  for (const j of v) {
    const [X, Z] = lieuP(c, j),
      d = Math.hypot(((X - x) / c.UX) * 0.866, (Z - z) / c.UZ);
    if (Math.abs(d - 1) > 0.01 || !autour(c, j).includes(k)) faux++;
  }
}
ok("a hex and its six neighbours are where they should be", !faux, faux);
ok(
  "a map without regions says nothing about them",
  !controles(c).warnings.some((w) => /^(region|province)/.test(w.type)),
);
const e0 = empreinte(c);
if (!c.regions.length) {
  const t = performance.now();
  c.applique({ id: "a", op: "regions" });
  ok(
    "the land is shared among the towns",
    c.regions.length === c.villes.length,
    `${c.regions.length} regions, ${(performance.now() - t).toFixed(0)} ms`,
  );
}
const e1 = empreinte(c),
  l1 = dits(c),
  M = mesureRegions(c);
console.log("       ", [...M.regions.values()].map((g) => `${g.r.name} ${g.n}`).join(", "));
ok(
  "no land is left to nobody, and no water given away",
  !M.nus.length &&
    c.C.P.a.every((v, k) => {
      const [x, z] = lieuP(c, k);
      return !v || !mer.has(c.val("T", x, z));
    }),
);
ok(
  "every town stands on its own land, in one piece",
  !genre(l1, "region_town").length && !genre(l1, "region_split").length,
  l1.map((q) => q.text).join(" | "),
);
ok("no border is dead straight", !genre(l1, "region_straight").length);
c.applique({ id: "a2", op: "regions" });
ok("shared again, nothing moves", empreinte(c) === e1);
c.annule();
c.applique({ id: "a3", op: "regions", all: true });
ok("shared from the start, it is the same land", empreinte(c) === e1);
c.annule();
c.annule();
ok("taken back", empreinte(c) === e0);
c.refait();
ok("and done again", empreinte(c) === e1);
{
  // the brush
  const A = [...M.regions.values()].filter((g) => g.voisins.size).sort((p, q) => q.n - p.n),
    g = A[0],
    h = M.regions.get([...g.voisins].sort((p, q) => q[1] - p[1])[0][0]),
    v = c.villes.find((v) => v.nom === h.r.town || v.en === h.r.town),
    P = [];
  for (let i = 0; i <= 30; i++) P.push([g.x + ((v.x - g.x) * i) / 30, g.z + ((v.z - g.z) * i) / 30]);
  c.applique({ id: "b", op: "claim", region: g.r.id, radius: 2, points: P, exact: true });
  const M2 = mesureRegions(c);
  ok(
    "the brush pushes a border",
    M2.regions.get(g.r.id).n > g.n && M2.regions.get(h.r.id).n < h.n,
    `${g.r.name} ${g.n} to ${M2.regions.get(g.r.id).n}`,
  );
  ok(
    "but a town keeps the ground it stands on",
    regionEn(c, v.x, v.z)?.id === h.r.id && !genre(dits(c), "region_town").length,
  );
  const d = neuve();
  if (!d.regions.length) d.applique({ id: "a", op: "regions" });
  const op = { id: "b", op: "claim", region: g.r.id, radius: 2, points: [], exact: true };
  d.ouvre(op);
  for (const p of P) {
    op.points.push(p);
    d.trait(op, ...p);
  }
  d.ferme();
  ok("by hand or played again: the same border", empreinte(d) === empreinte(c));
  c.annule();
  ok("and it can be undone", empreinte(c) === e1);
  let refus = "";
  try {
    c.applique({ id: "x", op: "claim", region: 9999, radius: 2, points: P });
  } catch (e) {
    refus = e.message;
  }
  ok("an unknown region is refused, and nothing moves", refus && empreinte(c) === e1, refus);
  // bad divisions, one after the other
  const W = c.W,
    a = c.C.P.a,
    S = a.slice(),
    dedans = [...a.keys()].filter((k) => {
      if (a[k] !== h.r.id) return false;
      const [x, z] = lieuP(c, k);
      return (
        Math.hypot(x - v.x, z - v.z) > 5 &&
        autour(c, k).length === 6 &&
        autour(c, k).every((j) => a[j] === h.r.id && autour(c, j).every((i) => a[i] === h.r.id))
      );
    }),
    k = dedans[0];
  if (k != null) {
    for (const j of [k, ...autour(c, k)]) a[j] = g.r.id;
    const w = genre(dits(c), "region_split");
    ok("a piece cut off is said, with its repair", w.some((q) => q.text.includes(g.r.name)) && w[0].fix, w[0]?.text);
    c.applique({ id: "r", ...w[0].fix });
    ok(
      "  and mended",
      a.every((v, k) => v === S[k]),
    );
    c.annule();
    a.set(S);
    for (const j of [k, ...autour(c, k), ...autour(c, k).flatMap((i) => autour(c, i))]) a[j] = 0;
    const l = genre(dits(c), "region_bare");
    ok("land without a region is said, with its repair", l.length === 1 && l[0].fix, l[0]?.text);
    if (l[0]?.fix) {
      c.applique({ id: "f", ...l[0].fix });
      ok("  and mended", !genre(dits(c), "region_bare").length);
      c.annule();
    }
    a.set(S);
  } else ok("room to try the bad divisions", false);
  a[caseP(c, v.x, v.z)] = g.r.id;
  ok(
    "a town on another's land is said",
    genre(dits(c), "region_town").some((q) => q.level === 3),
  );
  a.set(S);
}
{
  // a vassal's castle holds no region
  {
    const t = c.villes[0].nom,
      q = new Carte(structuredClone(sc), {
        ...b,
        sols: b.sols.slice(),
        relief: b.relief.slice(),
        classes: b.classes.slice(),
        routes: b.routes.slice(),
        sans: [t],
      });
    q.applique({ id: "a", op: "regions" });
    ok(
      "a map may come with its castles",
      q.villes[0].sans === 1 && !q.regions.some((r) => r.town === t) && q.regions.length === q.villes.length - 1,
    );
  }
  const d = neuve();
  d.applique({ id: "a", op: "regions" });
  const e = empreinte(d),
    t = d.regions[0].town,
    n = d.regions.length;
  d.applique({ id: "h", op: "holding", town: t, land: false });
  ok(
    "a castle holds no region, and nobody asks one of it",
    d.regions.length === n - 1 && !dits(d).some((q) => q.type === "region_town" || q.type === "region_bare"),
    dits(d)
      .map((q) => q.text)
      .join(" | "),
  );
  d.applique({ id: "s", op: "regions" });
  ok("  sharing again gives it none", d.regions.length === n - 1);
  d.annule();
  d.annule();
  ok("  taken back", empreinte(d) === e && !d.villes.some((v) => v.sans));
  d.applique({ id: "h", op: "holding", town: t, land: false });
  d.applique({ id: "i", op: "holding", town: t, land: true });
  ok("  and given land again", d.regions.length === n && !genre(dits(d), "region_town").length);
  let m = "";
  try {
    d.applique({ id: "z", op: "holding", town: "Nowhere", land: false });
  } catch (q) {
    m = q.message;
  }
  ok("  an unknown town is refused", /Nowhere/.test(m), m);
}
{
  // nobody has shared the land : what goes to the game is shared as the button would
  const d = neuve(),
    av = d.C.P.a.slice(),
    q = partageSeul(d),
    k = neuve();
  k.applique({ id: "a", op: "regions", all: true });
  ok(
    "the game gets the borders of the button",
    q.regions.length === k.regions.length && q.a.every((v, i) => v === k.C.P.a[i]),
  );
  ok("  and the map itself has not moved", !d.regions.length && d.C.P.a.every((v, i) => v === av[i]));
}
{
  // a town founded later
  const d = neuve();
  d.applique({ id: "a", op: "regions" });
  const g = [...mesureRegions(d).regions.values()].sort((p, q) => q.n - p.n)[0];
  let m = null;
  for (let x = 4; x < d.LX - 4 && !m; x += 2)
    for (let z = 4; z < d.LZ - 4; z += 2)
      if (
        regionEn(d, x, z) === g.r &&
        d.cl.prairie === d.val("T", x, z) &&
        d.villes.every((v) => Math.hypot(v.x - x, v.z - z) > 9)
      ) {
        m = [x, z];
        break;
      }
  if (m) {
    d.applique({ id: "t", op: "town", x: m[0], z: m[1], name: "Lateville" });
    ok(
      "a new town without a region is said",
      genre(dits(d), "region_town").some((q) => q.text.includes("Lateville")),
    );
    d.applique({ id: "u", op: "regions" });
    const h = mesureRegions(d).regions,
      r = d.regions.find((r) => r.town === "Lateville");
    ok(
      "it takes its part from its neighbours",
      h.get(r.id).n > 100 && !genre(dits(d), "region_town").length && !genre(dits(d), "region_split").length,
      `${h.get(r.id).n} hexes`,
    );
  } else ok("room for a new town", false);
}
{
  const ids = c.regions.map((r) => r.id),
    l = c.regions.filter((r) => mesureRegions(c).regions.get(r.id).voisins.size);
  c.applique({ id: "p", op: "province", regions: ids, province: "Test March" });
  const w = genre(dits(c), "province_big");
  ok("a province of more than four regions is said", ids.length > 4 === w.length > 0, w[0]?.text);
  c.applique({ id: "p2", op: "province", regions: [ids[0]], province: "" });
  ok("a region outside any province is said", genre(dits(c), "region_alone").length === 1);
  c.applique({ id: "p3", op: "province", regions: [ids[0]], name: "New Name" });
  ok("a region takes another name", regionDe(c, ids[0]).name === "New Name");
  c.annule();
  c.annule();
  c.annule();
  ok("all taken back", empreinte(c) === e1);
}
{
  const d = new Carte(structuredClone(sc), {
    ...b,
    ...regionsDe(JSON.parse(JSON.stringify({ regions: c.regions, runs: enSuites(c.C.P.a) })), sc.hex),
  });
  ok("written to a file and read again, the same", empreinte(d) === e1);
  {
    const T = teintes(c),
      L = [...mesureRegions(c).regions.values()].filter((g) => !g.r.void),
      pr = (r) => r.province || r.id;
    let pire = 9;
    for (const g of L)
      for (const j of g.voisins.keys()) {
        const h = regionDe(c, j);
        if (pr(h) !== pr(g.r)) {
          const p = T.get(j),
            q = T.get(g.r.id);
          pire = Math.min(pire, Math.hypot(...p.map((v, i) => v - q[i])));
        }
      }
    ok("two provinces that touch never look alike", pire > 0.2, pire.toFixed(2));
  }
  ok(
    "each region has its colour",
    new Set([...teintes(c).values()].map((q) => q.map((v) => (v * 255) | 0).join())).size === c.regions.length,
  );
}
{
  // a ruler laid across a plain
  const d = neuve();
  d.C.T.a.fill(d.cl.plaine);
  if (d.villes.length > 1) {
    d.applique({ id: "a", op: "regions" });
    const q = d.W >> 1,
      [i, j] = d.regions.map((r) => r.id);
    d.C.P.a.forEach((_, k) => {
      d.C.P.a[k] = k % d.W < q ? i : j;
    });
    const l = genre(dits(d), "region_straight");
    ok("a border drawn with a ruler is said", l.length === 1, l[0]?.text);
  }
}
{
  const t = performance.now();
  mesureRegions(c);
  console.log("        checks", (performance.now() - t).toFixed(0), "ms");
}
process.exit(rates ? 1 : 0);
