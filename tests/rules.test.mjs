// node tests/rules.test.mjs : snow, corruption, climate, losses and battlefields, painted over what the land says
import { charge, exemple } from "../server/charger.mjs";
import { Carte, controles } from "../app/noyau.js";
import { caseP, classeP, lieuP } from "../app/regions.js";
import {
  COUCHES,
  FIELDS,
  LOSSES,
  SIEGES,
  compte,
  corruptionSeule,
  finale,
  images,
  legendes,
  ligneDeNeige,
  peinte,
  siegeDe,
  terrainsDeBataille,
  voile,
} from "../app/rules.js";
import { CLIMATS, climatsDe } from "../app/climats.js";
import { SEMES, estMarque } from "../app/marques.js";
import { depeint, lisPeinture, peinture } from "../app/painted.js";
import { deflateSync, inflateSync } from "node:zlib";
await exemple();
const { sc, b } = await charge("example");
let rates = 0,
  id = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, v ? "" : d);
  },
  neuve = () => new Carte(sc, b),
  fais = (c, o) => c.applique({ id: "r" + ++id, by: "you", ...o }),
  ou = (a, w, h, c, x, z) => a[Math.min(h - 1, (((c.LZ - z) / c.LZ) * h) | 0) * w + (((x / c.LX) * w) | 0)],
  CL = Object.keys(CLIMATS),
  prise = (c) =>
    JSON.stringify(
      [images(c), finale(c, "climate"), finale(c, "losses"), finale(c, "battles")].map((q) =>
        q.snow
          ? [Buffer.from(q.snow).toString("base64"), Buffer.from(q.corruption).toString("base64")]
          : Buffer.from(q).toString("base64"),
      ),
    );
{
  const c = neuve();
  ok("a map nobody painted carries none of it", !Object.values(COUCHES).some((q) => c.C[q.k]));
  const v0 = prise(c),
    V = c.villes[0],
    I = images(c);
  ok(
    "the snow lies by itself above its line only",
    (() => {
      for (let j = 0; j < I.h; j++)
        for (let i = 0; i < I.w; i++) {
          const h = c.haut(((i + 0.5) / I.w) * c.LX, c.LZ - ((j + 0.5) / I.h) * c.LZ),
            s = I.snow[j * I.w + i];
          if ((h < ligneDeNeige(c) - 0.85 && s) || (h > ligneDeNeige(c) + 1.45 && s < 254)) return false;
        }
      return true;
    })(),
  );
  const coeur = ou(I.corruption, I.w, I.h, c, V.x, V.z);
  ok("corruption is strongest on a town, as in the game", coeur >= 175 && coeur <= 187, coeur);
  ok(
    "and weaker six hexes away",
    ((q) => q > 90 && q < 130)(ou(I.corruption, I.w, I.h, c, V.x + 4, V.z)),
    ou(I.corruption, I.w, I.h, c, V.x + 4, V.z),
  );
  // snow
  fais(c, { op: "mark", what: "snow", mode: "lay", points: [[20, 20]], radius: 5, strength: 1, edge: 0.4 });
  let J = images(c);
  ok("snow laid by hand", ou(J.snow, J.w, J.h, c, 20, 20) > 240, ou(J.snow, J.w, J.h, c, 20, 20));
  ok(
    "nothing outside the brush",
    J.snow.every(
      (q, k) =>
        q === I.snow[k] ||
        Math.hypot((((k % I.w) + 0.5) / I.w) * c.LX - 20, c.LZ - ((((k / I.w) | 0) + 0.5) / I.h) * c.LZ - 20) < 6.2,
    ),
  );
  c.annule();
  ok("one undo gives back the same land", prise(c) === v0);
  fais(c, { op: "mark", what: "snow", mode: "lay", points: [[V.x, V.z]], radius: 6, strength: 1, edge: 0.3 });
  J = images(c);
  ok("it stays thin on a town", ou(J.snow, J.w, J.h, c, V.x, V.z) < 110, ou(J.snow, J.w, J.h, c, V.x, V.z));
  c.annule();
  let haut = null;
  for (let k = 0; k < c.W * c.H && !haut; k++) {
    const [x, z] = lieuP(c, k);
    if (c.haut(x, z) > ligneDeNeige(c) + 1.6 && x > 4 && z > 4 && x < c.LX - 4 && z < c.LZ - 4) haut = [x, z];
  }
  if (haut) {
    fais(c, { op: "mark", what: "snow", mode: "melt", points: [haut], radius: 3, strength: 1, edge: 0.2 });
    J = images(c);
    ok("melted on a height", ou(J.snow, J.w, J.h, c, ...haut) < 20, ou(J.snow, J.w, J.h, c, ...haut));
    fais(c, { op: "mark", what: "snow", mode: "clear", points: [haut], radius: 5, strength: 1, edge: 0.1 });
    ok("and left to the height again", ou(images(c).snow, J.w, J.h, c, ...haut) > 240);
    c.annule();
    c.annule();
  }
}
{
  const c = neuve(),
    V = c.villes[0];
  fais(c, { op: "mark", what: "corruption", mode: "guard", points: [[V.x, V.z]], radius: 5, strength: 1 });
  let I = images(c);
  ok("a land kept from corruption", ou(I.corruption, I.w, I.h, c, V.x, V.z) === 0);
  fais(c, { op: "mark", what: "corruption", mode: "spread", points: [[20, 20]], radius: 4, strength: 1 });
  I = images(c);
  ok("a land it takes first", ou(I.corruption, I.w, I.h, c, 20, 20) >= 185, ou(I.corruption, I.w, I.h, c, 20, 20));
  c.annule();
  c.annule();
  ok(
    "both taken back",
    images(c).corruption.every((v, k) => v === corruptionSeule(c)[k]),
  );
}
// the hexes : each value lands on the hexes under the brush, odd columns included
{
  const c = neuve(),
    v0 = finale(c, "climate");
  ok("every hex has a climate", v0.every(Boolean));
  fais(c, { op: "mark", what: "climate", value: "snow", points: [[30, 30]], radius: 3 });
  const f = finale(c, "climate"),
    n = CL.indexOf("snow") + 1;
  let faux = 0,
    bons = 0;
  for (let k = 0; k < f.length; k++) {
    const [x, z] = lieuP(c, k),
      dans = Math.hypot(x - 30, z - 30) <= 3;
    if (dans && f[k] === n) bons++;
    else if (dans || f[k] !== v0[k]) faux++;
  }
  ok("the climate of the hexes under the brush, and no other", bons > 40 && !faux, `${bons} ${faux}`);
  fais(c, { op: "mark", what: "climate", value: "", points: [[30, 30]], radius: 6 });
  ok("given back to the land", !peinte(c, "climate") && finale(c, "climate").every((v, k) => v === v0[k]));
}
{
  const c = neuve();
  if (!c.regions.length) fais(c, { op: "regions" });
  const r = c.regions.find((r) => !r.sea),
    k0 = c.C.P.a.indexOf(r.id),
    [x, z] = lieuP(c, k0);
  fais(c, { op: "mark", what: "losses", value: "swamp", whole: true, points: [[x, z]] });
  const f = finale(c, "losses"),
    n = Object.keys(LOSSES).indexOf("swamp") + 1,
    e = c.cl;
  ok(
    "a whole region in one click",
    c.C.P.a.every((v, k) => f[k] === (v === r.id && ![e.mer, e.lac].includes(classeP(c, k)) ? n : 0)),
    String(compte(c, "losses").get("swamp")),
  );
  const q = compte(c, "losses").get("swamp");
  fais(c, { op: "mark", what: "losses", value: "reef", points: [[x, z]], radius: 3 });
  ok("a reef does not lie on dry land", compte(c, "losses").get("swamp") === q && !compte(c, "losses").get("reef"));
}
// a region painted for more than half of it hands its climate to its town ; the climate chosen for the region speaks louder
{
  const c = neuve();
  if (!c.regions.length) fais(c, { op: "regions" });
  const r = c.regions.find((r) => !r.sea),
    [x, z] = lieuP(c, c.C.P.a.indexOf(r.id)),
    dit = () => climatsDe(c).get(r.id);
  fais(c, { op: "mark", what: "climate", value: "marsh", points: [[x, z]], radius: 1 });
  ok("a patch of climate leaves the town alone", !dit(), dit());
  fais(c, { op: "mark", what: "climate", value: "desert", whole: true, points: [[x, z]] });
  ok("a whole region hands it to its town", dit() === "desert", dit());
  fais(c, { op: "province", regions: [r.id], climate: "jungle" });
  ok("the climate chosen for the region is heard first", dit() === "jungle", dit());
  c.annule();
  c.annule();
  ok("one undo takes it back", !dit(), dit());
}
{
  const c = neuve(),
    B = terrainsDeBataille(c),
    Z = new Set(Object.values(FIELDS).map((q) => q.rgb.join())),
    S = new Set(Object.values(SIEGES).map((q) => q.rgb.join())),
    tout = (a, L) => {
      for (let i = 0; i < a.length; i += 3) if (!L.has(`${a[i]},${a[i + 1]},${a[i + 2]}`)) return false;
      return true;
    };
  ok("two points a hex and one row more", B.w === c.W * 2 && B.h === c.H * 2 + 1 && B.champ.length === B.w * B.h * 3);
  ok("only colours of the game, never black", tout(B.champ, Z) && tout(B.siege, S));
  ok("each zone has its own colour", Z.size === Object.keys(FIELDS).length && S.size === Object.keys(SIEGES).length);
  const t = c.villes[0],
    d = siegeDe(c, t);
  fais(c, { op: "siege", town: t.nom, map: "dwf" });
  ok(
    "a town besieged on another map",
    siegeDe(
      c,
      c.villes.find((v) => v.nom === t.nom),
    ) === "dwf" && legendes(c).sieges.find((s) => s.town === t.nom).chosen,
  );
  c.annule();
  ok(
    "taken back",
    siegeDe(
      c,
      c.villes.find((v) => v.nom === t.nom),
    ) === d,
  );
  let e = "";
  try {
    fais(c, { op: "siege", town: t.nom, map: "nowhere" });
  } catch (q) {
    e = q.message;
  }
  ok("an unknown map says which there are", /There are: brt/.test(e), e);
  fais(c, { op: "mark", what: "battles", value: "mountain_pass", points: [[30, 30]], radius: 2 });
  const [x, z] = [30, 30],
    P = terrainsDeBataille(c),
    o = (Math.min(P.h - 2, (((c.LZ - z) / c.LZ) * c.H * 2) | 0) * P.w + (((x / c.LX) * P.w) | 0)) * 3;
  ok(
    "a pass on the picture of the battles",
    [...P.champ.slice(o, o + 3)].join() === FIELDS.mountain_pass.rgb.join(),
    [...P.champ.slice(o, o + 3)].join(),
  );
}
// the marks the brush sows : in the woods, on the rock, by the road, each its own ; off the water and the road ; never in the way of anything
{
  const c = neuve(),
    fausse = structuredClone(Object.values(c.sc.modeles)[0]);
  for (const m of SEMES) c.sc.modeles[m] = structuredClone(fausse);
  const a0 = controles(c).warnings.filter((a) => a.type === "rock_road").length,
    V = c.villes[0],
    L = () => [...c.inst.values()].filter((i) => estMarque(i.m));
  fais(c, {
    op: "dress",
    mode: "marks",
    points: [
      [V.x - 6, V.z - 4],
      [V.x, V.z - 4],
      [V.x + 6, V.z - 4],
    ],
    radius: 4,
    density: 1.4,
  });
  const n = L().length,
    e = c.cl;
  ok("marks sown", n > 20, n);
  ok(
    "not on a road, nor in the water",
    L().every((i) => !c.val("R", i.p[0], i.p[2]) && ![e.mer, e.lac, e.riviere].includes(c.val("T", i.p[0], i.p[2]))),
  );
  ok(
    "roots only in the woods",
    L().every(
      (i) =>
        !/roots/.test(i.m) ||
        [e.bois, e.foret_dense, e.foret_infranchissable, e.bois_infranchissable].includes(c.val("T", i.p[0], i.p[2])),
    ),
  );
  ok("no warning because of them", controles(c).warnings.filter((a) => a.type === "rock_road").length === a0);
  const M = L().map((i) => i.m + i.p.join());
  c.annule();
  ok("undone in one go", !L().length);
  c.refait();
  ok(
    "the same come back",
    L()
      .map((i) => i.m + i.p.join())
      .join() === M.join(),
  );
}
{
  const c = neuve();
  for (const m of SEMES) delete c.sc.modeles[m];
  let dit = "";
  try {
    fais(c, { op: "dress", mode: "marks", points: [[30, 30]], radius: 4 });
  } catch (e) {
    dit = e.message;
  }
  ok("without the game, it says so and changes nothing", /come from the game/.test(dit) && !c.passe.length, dit);
}
// played again from the list of gestures, it is the same land ; and it follows a piece of land that moves
{
  const c = neuve(),
    L = [
      {
        op: "mark",
        what: "snow",
        mode: "lay",
        points: [
          [29, 14],
          [30, 15],
        ],
        radius: 3,
        strength: 0.8,
        edge: 0.5,
      },
      { op: "mark", what: "climate", value: "marsh", points: [[29, 14]], radius: 2 },
      {
        op: "land",
        zone: Array.from({ length: 30 }, (_, i) => [29 + 4 * Math.cos(i * 0.2094), 14 + 4 * Math.sin(i * 0.2094)]),
        dx: 3 * c.UX,
        dz: c.UZ / 2,
        fade: 1,
      },
    ];
  for (const o of L) fais(c, o);
  const d = neuve();
  id -= 3;
  for (const o of structuredClone(L)) fais(d, o);
  ok("the same gestures give the same land", prise(c) === prise(d));
  const n = CL.indexOf("marsh") + 1;
  ok(
    "a climate goes with the land that moves",
    finale(c, "climate")[caseP(c, 29 + 3 * c.UX, 14 + c.UZ / 2)] === n &&
      finale(c, "climate")[caseP(c, 29 - 1, 14)] !== n,
  );
}
{
  const c = neuve(),
    t = performance.now();
  for (const w of Object.keys(COUCHES)) if (w !== "snow") voile(c, w);
  images(c);
  terrainsDeBataille(c);
  ok("all of it is worked out at once", performance.now() - t < 900, `${Math.round(performance.now() - t)} ms`);
}
// all that a hand laid leaves in one small file, and comes back on the bare land : tint, snow, rules, lights, sheet, sieges
{
  const c = neuve(),
    t = c.villes[0];
  if (!c.regions.length) fais(c, { op: "regions" });
  const terre = c.regions.map((r) => ({ ...r })),
    partage = c.C.P.a.slice();
  for (const o of [
    { op: "tint", mode: "dark", points: [[40, 20]], radius: 4, strength: 1 },
    { op: "mark", what: "snow", mode: "lay", points: [[20, 20]], radius: 4, strength: 1, edge: 0.4 },
    { op: "mark", what: "corruption", mode: "guard", points: [[30, 40]], radius: 4, strength: 1 },
    { op: "mark", what: "losses", value: "swamp", points: [[50, 30]], radius: 3 },
    { op: "mark", what: "climate", value: "marsh", points: [[50, 30]], radius: 3 },
    { op: "siege", town: t.nom, map: "emp_fort" },
    { op: "light", all: true, light: { mood: "golden" } },
    { op: "light", regions: [terre[0].id], light: { mood: "marsh", set: { contrast: 1.05 } } },
  ])
    fais(c, o);
  const j = JSON.parse(JSON.stringify(peinture(c, (b) => deflateSync(b).toString("base64")))),
    ouvre = (t) => new Uint8Array(inflateSync(Buffer.from(t, "base64"))),
    d = new Carte(sc, { ...b, regions: terre, partage, peint: await lisPeinture(j, sc.hex, ouvre) });
  ok("the same paint on the bare land", prise(d) === prise(c) && d.C.K.a.every((v, i) => v === c.C.K.a[i]));
  ok(
    "the lights, the siege and the sheet too",
    JSON.stringify([d.campagne, d.regions.map((r) => r.light || 0), siegeDe(d, d.villes[0])]) ===
      JSON.stringify([c.campagne, c.regions.map((r) => r.light || 0), "emp_fort"]),
    JSON.stringify(d.campagne),
  );
  const v = prise(d);
  fais(d, { op: "mark", what: "snow", mode: "melt", points: [[20, 20]], radius: 6, strength: 1 });
  ok("it can be painted over", prise(d) !== v);
  d.annule();
  ok("and one undo gives back what came with the file", prise(d) === v);
  ok(
    "a file made for another size is left alone",
    (await lisPeinture({ ...j, hexes: [9, 9] }, sc.hex, ouvre)) === null,
  );
  ok("a small file", JSON.stringify(j).length < 4e5, JSON.stringify(j).length);
  ok("a bare map writes no layer", !Object.keys(peinture(neuve(), String).layers).length);
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
