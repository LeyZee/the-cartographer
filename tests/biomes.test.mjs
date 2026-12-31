// biomes.test.mjs - the brush that paints a whole land : its table holds together, it dresses, it keeps off what matters, and one undo brings everything back.     node tests/biomes.test.mjs
import { existsSync } from "node:fs";
import { join } from "node:path";
import { Carte } from "../app/noyau.js";
import { ICI, charge } from "../server/charger.mjs";
import { APPORTE, BIOMES, GROUPES, modelesDuBiome, paysEn, vieDe } from "../app/biomes.js";
import { BOIS } from "../app/bois.js";
import { SCENES, piece } from "../app/scenes.js";
import { CIELS } from "../app/ciels.js";
import { CLIMATS } from "../app/climats.js";
import { peinte } from "../app/rules.js";
let rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, v ? "" : d);
};
for (const [k, B] of Object.entries(BIOMES))
  ok(
    `${B.name} is whole`,
    GROUPES[B.group] &&
      CIELS[B.light] &&
      CLIMATS[B.climate] &&
      B.woods.every((w) => w[0] === "auto" || w[0] === "lowland" || w[0] === "snow" || BOIS[w[0]]) &&
      B.flat.length &&
      B.steep.length &&
      B.mountains.length &&
      B.scatter.every((s) => s[1] > 0 && s[2] > 0 && s[3] >= s[2] && s[4] <= 0) &&
      existsSync(join(ICI, "app", "lands", k + ".jpg")),
    k,
  );
const g = await charge("example"),
  boite = (r, h) => ({ sorte: "objet", lo: [-r, 0, -r], hi: [r, h, r], parts: [] });
for (const m of new Set(Object.keys(BIOMES).flatMap(modelesDuBiome)))
  g.sc.modeles[m] ||= /mountain/.test(m) ? { ...boite(3, 5), sorte: "mont" } : boite(0.4, 0.5);
for (const n of ["jungle0", "jungle1", "sand_tropical0", "sand_tropical1", "scree_sandy0"])
  if (g.sc.noms_sols[n] == null) g.sc.noms_sols[n] = Math.max(...Object.values(g.sc.noms_sols)) + 1;
const c = new Carte(g.sc, g.b),
  tas = (a) => {
    let h = 7;
    for (const v of a) h = Math.imul(h ^ v, 16777619) >>> 0;
    return h;
  },
  photo = () =>
    JSON.stringify([
      tas(c.C.S.a),
      tas(c.C.T.a),
      peinte(c, "climate") && tas(c.C.D.a),
      peinte(c, "snow") && tas(c.C.N.a),
      c.arb.filter((a) => !a.mort).length,
      [...c.inst.keys()].sort().length,
      c.regions,
    ]),
  P = [
    [14, 12],
    [26, 12],
    [38, 14],
  ],
  fait = (o) => c.applique({ op: "biome", id: "essai", radius: 6, edge: 0.6, points: P, ...o });
const avant = photo(),
  routes = c.C.R.a.slice(),
  eau = new Set(["riviere", "riviere_infranchissable", "lac", "mer", "fleuve_navigable"].map((k) => c.cl[k])),
  mouille = [...c.C.T.a].map((v) => eau.has(v));
for (const land of Object.keys(BIOMES)) {
  let t = Date.now();
  fait({ land });
  t = Date.now() - t;
  const un = photo(),
    n = [...c.inst.values()].filter((i) => i.id.startsWith("essai."));
  ok(`${land} dresses the land in time`, un !== avant && t < 4000, t + " ms");
  ok(
    `${land} leaves roads and water alone`,
    routes.every((v, i) => v === c.C.R.a[i]) && [...c.C.T.a].every((v, i) => eau.has(v) === mouille[i]),
  );
  ok(
    `${land} : nothing lies on a road, nor in the water, nor in a town`,
    n.every(
      (i) =>
        i.s === "mont" ||
        (!c.val("R", i.p[0], i.p[2]) &&
          !eau.has(c.val("T", i.p[0], i.p[2])) &&
          c.villes.every((v) => Math.hypot(v.x - i.p[0], v.z - i.p[2]) > 3)),
    ),
  );
  c.annule();
  ok(`${land} is undone in one step`, photo() === avant);
  fait({ land });
  ok(`${land} comes back the same`, photo() === un);
  c.annule();
}
fait({ land: "desert", bring: ["ground"] });
const seul = [...c.inst.values()].filter((i) => i.id.startsWith("essai.")).length,
  arb = c.arb.filter((a) => !a.mort).length;
c.annule();
ok("a part can be left out", !seul && arb === c.arb.filter((a) => !a.mort).length);
fait({ land: "sylvania" });
const plein = vieDe(c, 26, 12, 6);
fait({ id: "net", mode: "clear" });
ok(
  "clear takes the stones and the woods away",
  vieDe(c, 26, 12, 4) < plein && !c.arb.some((a) => !a.mort && Math.hypot(a.x - 26, a.z - 12) < 3),
);
c.annule();
c.annule();
if (!c.regions.length) c.applique({ op: "regions", id: "pays" });
{
  const R0 = c.regions,
    id = c.C.P.a[Math.floor(c.H - 27 / c.UZ) * c.W + Math.floor(40 / c.UX)];
  fait({ id: "tout", land: "frozen", whole: true, points: [[40, 27]] });
  const R = c.regions.find((r) => r.id === id);
  ok(
    "a whole region takes the climate and the light of the land",
    R?.climate === "snow" && R?.light,
    JSON.stringify(R),
  );
  {
    const n = c.C.N,
      w = c.W,
      P = c.C.P.a;
    let dedans = 0,
      dehors = 0;
    for (let j = 0; j < n.h; j++)
      for (let i = 0; i < n.w; i++)
        if (n.a[j * n.w + i] > 175) {
          const x = ((i + 0.5) / n.w) * c.LX,
            z = c.LZ - ((j + 0.5) / n.h) * c.LZ,
            q = Math.floor(x / c.UX),
            a = ((b) => {
              for (let u = -3; u < 4; u++)
                for (let v = -3; v < 4; v++)
                  if (P[Math.max(0, Math.min(c.H - 1, b + v)) * w + Math.max(0, Math.min(w - 1, q + u))] === id)
                    return 1;
            })(Math.floor(c.H - z / c.UZ));
          a ? dedans++ : dehors++;
        }
    ok("its snow stops at its border", dedans > 500 && !dehors, dedans + " in, " + dehors + " out");
  }
  ok(
    "and its neighbours nothing",
    c.regions.filter((r) => r.id !== id).every((r) => r.climate === R0.find((q) => q.id === r.id).climate),
  );
  c.annule();
}
c.applique({ op: "biome", id: "avant", land: "cathay", radius: 6, points: P });
c.applique({
  op: "ridge",
  id: "crete",
  points: [
    [14, 12],
    [26, 12],
    [38, 14],
  ],
  width: 6,
  height: 4,
  alone: true,
  land: paysEn(c, 26, 12),
});
{
  const L = [...c.inst.values()].filter((i) => i.id.startsWith("crete.") && i.s === "mont");
  ok(
    "a range raised on a painted land wears its mountains",
    L.length > 2 && L.every((i) => /cathay|cth/.test(i.m)),
    L.length + " " + L[0]?.m,
  );
}
ok("no land is found where none was painted", paysEn(c, 70, 60) === null);
c.annule();
c.annule();
const net = photo();
for (const k of Object.keys(SCENES)) {
  let n = 0;
  try {
    c.applique({ op: "scene", id: "sc", scene: k, x: 30, z: 11, yaw: 40 });
    const L = [...c.inst.values()].filter((i) => i.id.startsWith("sc."));
    n = L.length;
    if (new Set(L.map((i) => i.t?.group)).size !== 1) n = -1;
    c.annule();
  } catch (e) {
    n = e.message;
  }
  ok(`the scene "${SCENES[k].name}" stands whole, in one group`, n >= SCENES[k].parts.length * 0.6, n);
}
ok(
  "every scene has lands of its own",
  Object.values(SCENES).every((q) => q.of.length && q.of.every((l) => BIOMES[l]) && q.parts.every((p) => piece(p[0]))),
);
ok("undone, nothing of them is left", photo() === net);
let dit = "";
try {
  fait({ land: "atlantis" });
} catch (e) {
  dit = e.message;
}
ok(
  "a land that does not exist is refused, with the list",
  /no land called/.test(dit) && Object.keys(APPORTE).length === 7,
  dit,
);
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
