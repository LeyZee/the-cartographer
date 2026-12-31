// mers.test.mjs - the open sea shared into named regions, its brush, its checks, and the capital of a province.     node tests/mers.test.mjs [map]
import { charge, exemple } from "../server/charger.mjs";
import { Carte, controles } from "../app/noyau.js";
import { autour, caseP, capitaleDe, enSuites, lieuP, mesureRegions, regionEn } from "../app/regions.js";
import { AISE, large, mesureMers } from "../app/mers.js";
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
const refuse = (c, op) => {
    try {
      c.applique({ id: "x" + Math.random(), ...op });
      return "";
    } catch (e) {
      return e.message;
    }
  },
  empreinte = (c) => enSuites(c.C.P.a).join() + JSON.stringify(c.regions),
  genre = (c, t) => controles(c).warnings.filter((w) => w.type === t);
const c = neuve();
ok(
  "a map without open sea says so",
  /no open sea|Share the land first/.test(refuse(c, { op: "seas" })) || large(c).some((v) => v),
);
// a coast all round, and a pond of salt water inside
const W = c.W,
  H = c.H,
  T = c.C.T,
  k4 = T.w / W,
  eauLa = (q, l) => {
    for (let j = 0; j < k4; j++)
      for (let i = 0; i < k4; i++) {
        const y = Math.min(T.h - 1, Math.round((l + (q & 1 ? 0 : 0.5)) * k4) + j - (k4 >> 1));
        if (y >= 0) T.a[y * T.w + q * k4 + i] = c.cl.mer;
      }
  },
  B = 13;
const loin = c.villes.map((v) => [(v.x / c.UX) | 0, (H - v.z / c.UZ) | 0]),
  libre = (q, l) => loin.every(([a, z]) => Math.hypot(a - q, z - l) > 5);
if (!large(c).some((v) => v))
  for (let l = 0; l < H; l++)
    for (let q = 0; q < W; q++)
      if ((q < B || l < B || q >= W - B || l >= H - B || (q > 57 && q < 60 && l > 40 && l < 43)) && libre(q, l))
        eauLa(q, l);
ok("a sea needs the lands first", /Share the land first/.test(refuse(c, { op: "seas" })));
c.applique({ id: "a", op: "regions" });
const e0 = empreinte(c),
  terres = c.regions.length;
ok(
  "the sea without a name is said, with its repair",
  genre(c, "sea_bare")[0]?.fix?.op === "seas",
  genre(c, "sea_bare")[0]?.text,
);
const t = performance.now();
c.applique({ id: "s", op: "seas" });
const ms = performance.now() - t,
  M = mesureMers(c),
  eau = large(c),
  a = c.C.P.a,
  ids = new Set(M.mers.keys()),
  L = [...M.mers.values()];
console.log("        " + L.map((g) => `${g.r.name} ${g.n}, ${g.terres.size} lands`).join(" ; "));
ok("the open sea is shared", ids.size > 0 && M.nue.n === 0, `${ids.size} seas, ${ms.toFixed(0)} ms`);
ok(
  "only the sea wears their numbers",
  a.every((v, k) => ids.has(v) === !!eau[k]),
);
ok(
  "no sea touches more than five lands, or it is too small to be cut",
  L.every((g) => g.terres.size <= AISE || g.n < 400),
  L.map((g) => g.terres.size).join(),
);
ok("every sea has a name of its own", new Set(c.regions.map((r) => r.name)).size === c.regions.length);
ok("the checks have nothing left to say of it", !genre(c, "sea_bare").length);
ok("the lands have not moved", [...mesureRegions(c).regions.values()].length === terres);
const e1 = empreinte(c);
c.annule();
ok("taken back", empreinte(c) === e0);
c.refait();
ok("and done again", empreinte(c) === e1);
c.applique({ id: "s2", op: "seas" });
ok("shared again, nothing moves", empreinte(c) === e1);
c.annule();
c.applique({ id: "r", op: "regions", all: true });
ok(
  "the lands drawn anew leave the seas alone",
  a.every((v, k) => ids.has(v) === !!eau[k]) && c.regions.filter((r) => r.sea).length === ids.size,
);
c.annule();
{
  // the brush : a sea stops at the coast, a land too
  const g = L[0],
    k0 = [...a.keys()].find((k) => a[k] === g.r.id && autour(c, k).some((j) => !eau[j] && a[j])),
    [x, z] = lieuP(c, k0),
    n = mesureMers(c).mers.get(g.r.id).n;
  c.applique({ id: "b", op: "claim", region: g.r.id, radius: 5, points: [[x, z]] });
  ok(
    "the brush of a sea never climbs ashore",
    a.every((v, k) => ids.has(v) === !!eau[k]),
  );
  c.annule();
  const r = c.regions.find((r) => !r.sea);
  c.applique({ id: "b2", op: "claim", region: r.id, radius: 5, points: [[x, z]] });
  ok(
    "and the brush of a land never goes to sea",
    a.every((v, k) => ids.has(v) === !!eau[k]) && mesureMers(c).mers.get(g.r.id).n === n,
  );
  c.annule();
}
ok(
  "a sea takes a name",
  !refuse(c, { op: "province", regions: [L[0].r.id], name: "Sea of Trials" }) &&
    c.regions.some((r) => r.name === "Sea of Trials"),
);
c.annule();
ok("but no province", /no province/.test(refuse(c, { op: "province", regions: [L[0].r.id], province: "Anywhere" })));
{
  // the capital
  const R = c.regions.filter((r) => !r.sea).slice(0, 3),
    i = R.map((r) => r.id);
  ok(
    "no capital without a province",
    /province first/.test(refuse(c, { op: "province", regions: [i[1]], capital: true })),
  );
  c.applique({ id: "p", op: "province", regions: i, province: "Test March" });
  const d = capitaleDe(c, "Test March");
  ok("a province has a capital by itself", !!d, d?.name);
  c.applique({ id: "c1", op: "province", regions: [i[1]], capital: true });
  c.applique({ id: "c2", op: "province", regions: [i[2]], capital: true });
  ok(
    "one capital at a time, the last one chosen",
    c.regions
      .filter((r) => r.capital)
      .map((r) => r.id)
      .join() === String(i[2]) && capitaleDe(c, "Test March").id === i[2],
  );
  c.applique({ id: "p2", op: "province", regions: [i[2]], province: "Elsewhere" });
  ok("a region that leaves its province leads nothing any more", !c.regions.some((r) => r.capital));
  c.annule();
  ok("taken back, it leads again", capitaleDe(c, "Test March").id === i[2]);
  ok(
    "two capitals at once are refused",
    /one capital/.test(refuse(c, { op: "province", regions: i.slice(0, 2), capital: true })),
  );
}
{
  // land raised out of a sea, then shared : nobody drowns
  const k = [...a.keys()].find(
    (k) => a[k] === L[0].r.id && autour(c, k).length === 6 && autour(c, k).every((j) => eau[j]),
  );
  if (k != null) {
    const [x, z] = lieuP(c, k),
      y = Math.round((c.H - z / c.UZ) * k4),
      q = k % W;
    for (let j = -3; j < 4; j++)
      for (let i = 0; i < k4; i++) if (y + j >= 0 && y + j < T.h) T.a[(y + j) * T.w + q * k4 + i] = c.cl.prairie;
    c.applique({ id: "z", op: "regions" });
    const r = regionEn(c, x, z);
    ok("a new island joins a land", r && !r.sea, r?.name);
  }
}
{
  // a great river held by a sea, right through one land : two banks, one region ; under nobody's sea it must be said
  const d = neuve(),
    Wd = d.W,
    Hd = d.H,
    P = d.C.P.a,
    Td = d.C.T,
    k = Td.w / Wd,
    col = 30;
  d.regions = [
    { id: 1, name: "Two Banks", town: d.villes[0].nom, province: "", owner: "" },
    { id: 2, name: "The Neighbour", town: d.villes[1].nom, province: "", owner: "" },
    { id: 3, name: "River Sea", town: "", province: "", owner: "", sea: 1 },
  ];
  for (let l = 0; l < Hd; l++)
    for (let q = 0; q < Wd; q++) P[l * Wd + q] = l < 20 ? 2 : q >= col && q < col + 3 ? 3 : 1;
  Td.a.fill(d.cl.prairie);
  for (let l = 20; l < Hd; l++)
    for (let q = col; q < col + 3; q++)
      for (let j = -2; j < k + 2; j++)
        for (let i = 0; i < k; i++) {
          const y = l * k + j;
          if (y >= 20 * k + 2 && y < Td.h) Td.a[y * Td.w + q * k + i] = d.cl.fleuve_navigable;
        }
  const M = mesureRegions(d),
    g = M.regions.get(1);
  ok("a river of the sea has two banks", g.pieces.length > 1, g.pieces.map((q) => q.n).join());
  ok(
    "and they are one region",
    g.pieces.filter((q) => q.n > 20).every((q) => q.groupe === g.pieces[0].groupe) &&
      !genre(d, "region_split").some((a) => /A piece of Two Banks, [0-9]{2,}/.test(a.text)),
    genre(d, "region_split")
      .map((a) => a.text)
      .join(" | "),
  );
  d.applique({ id: "t", op: "regions", tidy: true });
  ok("tidying gives neither bank away", P.filter((v) => v === 1).length >= g.n - 40, String(g.n));
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
