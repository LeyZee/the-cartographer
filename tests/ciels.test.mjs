// node tests/ciels.test.mjs [maps] : the light of each land, what the window shows and what the game would read
import { existsSync } from "node:fs";
import { join } from "node:path";
import { charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import {
  CIELS,
  DU_JEU,
  eclaireTerres,
  fichierJeu,
  lisCiel,
  lumiereEn,
  nappe,
  partDe,
  pourEcran,
  pourJeu,
  reglages,
  zonesDe,
} from "../app/ciels.js";
let rate = 0;
const ok = (n, v, p = "") => {
    if (!v) rate++;
    console.log((v ? "  ok   " : "FAILED ") + n, v ? "" : p);
  },
  jette = (f) => {
    try {
      f();
      return "";
    } catch (e) {
      return e.message;
    }
  },
  pres = (a, b, e) => Math.abs(a - b) <= e;
const clair = (l) => {
    const v = [0.1, 0.13, 0.06],
      f = (m) => m.map((q) => q.reduce((s, x, i) => s + x * v[i], 0)),
      s = f(l.soleil),
      c = f(l.ciel);
    return [0, 1, 2].map((i) => Math.max(0, s[i] * 0.7 + c[i]));
  },
  lum = (v) => v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722;

const a = pourEcran(reglages({ mood: "steel" }));
ok(
  "cold steel gives back the light that was photographed",
  a.soleil.flat().every((x, i) => pres(x, DU_JEU.soleil.flat()[i], 0.002)) &&
    a.ciel.flat().every((x, i) => pres(x, DU_JEU.ciel.flat()[i], 0.002)) &&
    pres(a.brume[3], DU_JEU.brume[3], 0.001),
  JSON.stringify(a),
);
const T = Object.keys(CIELS).map((k) => [k, clair(pourEcran(reglages({ mood: k })))]);
console.log(T.map(([k, v]) => `${k} ${lum(v).toFixed(2)} r/b ${(v[0] / v[2]).toFixed(2)}`).join("  "));
const de = Object.fromEntries(T);
ok(
  "every light is a light",
  T.every(([, v]) => v.every((x) => x >= 0 && x < 1) && lum(v) > 0.04),
);
ok(
  "golden is warmer than steel, the marsh darker than the meadow",
  de.golden[0] / de.golden[2] > (de.steel[0] / de.steel[2]) * 1.5 && lum(de.marsh) < lum(de.meadow),
);
const m = (q) => lum(clair(pourEcran(reglages({ mood: "golden", ...q })))),
  rb = (q) => {
    const v = clair(pourEcran(reglages({ mood: "golden", ...q })));
    return v[0] / v[2];
  };
ok(
  "each setting does what it says",
  m({ sun: 1 }) > m({}) &&
    m({ sun: -1 }) < m({}) &&
    m({ shade: 1 }) > m({}) &&
    rb({ warmth: 1 }) > rb({}) &&
    rb({ warmth: -1 }) < rb({}) &&
    pourEcran(reglages({ mood: "golden", haze: 1 })).loin[0] < pourEcran(reglages({ mood: "golden" })).loin[0],
);
ok(
  "mistakes are said",
  /no light called/.test(jette(() => lisCiel("disco"))) &&
    /from -1 to 1/.test(jette(() => lisCiel({ sun: 3 }))) &&
    /no weather called/.test(jette(() => lisCiel({ weather: "frogs" }))) &&
    lisCiel({ mood: "squall", weather: "rain" }).weather === undefined,
);

// ---- a real map
const R = process.argv[2] || join(await exemple(), "..", ".."),
  N = process.argv[3] || "example";
if (!existsSync(join(R, N, "base"))) {
  console.log("no map to try");
  process.exit(1);
}
const { sc, b } = await charge(N, R),
  c = new Carte(sc, b);
if (!c.regions.length) c.applique({ op: "regions", id: "g0" });
const L = c.regions.filter((r) => !r.sea && !r.void);
ok("a map nobody lit keeps the light of the game", lumiereEn(c, 5, 5) === "game" && !zonesDe(c).length);
const r = L[0];
c.applique({ op: "light", id: "g1", regions: [r.id], light: "golden" });
let t0 = performance.now(),
  z = zonesDe(c);
const ms = performance.now() - t0;
ok(
  `its rounds cover it (${z[0].rounds.length} for ${c.W} x ${c.H}, ${ms.toFixed(0)} ms)`,
  z.length === 1 && z[0].covered > 0.9 && z[0].rounds.length < 60,
  JSON.stringify([z[0].covered, z[0].rounds.length]),
);
const o = z[0].rounds[0],
  P = partDe(c, o.x, o.z);
ok("golden reigns in the middle", P.length === 1 && P[0].light.mood === "golden");
let bord = 0,
  avant = 1;
for (let d = 0; d <= o.r1 + 3; d += 0.5) {
  const p = partDe(c, o.x + d, o.z).find((q) => q.light.mood === "golden")?.part || 0;
  bord = Math.max(bord, Math.abs(p - avant));
  avant = p;
}
ok("and it fades without a jump", bord < 0.12, bord);
t0 = performance.now();
for (let i = 0; i < 200; i++) lumiereEn(c, o.x + i * 0.05, o.z);
ok("fast enough for each frame", (performance.now() - t0) / 200 < 0.5, (performance.now() - t0) / 200);
c.applique({ op: "light", id: "g2", regions: L.map((q) => q.id), light: { mood: "marsh", haze: 0.5 } });
ok("all lands under one light", zonesDe(c).length === 1 && zonesDe(c)[0].regions.length === L.length);
c.applique({ op: "light", id: "g3", all: true, light: { mood: "marsh", haze: 0.5 } });
ok("the same light for the map needs no round at all", zonesDe(c).length === 0 && lumiereEn(c, 5, 5) !== "game");
{
  // the map comes down by the height of its sea when it leaves for the game : its mist too
  const bas = () =>
      +fichierJeu(c, "a")
        .zones.at(-1)
        .change.find((q) => String(q).includes("height_bottom"))
        .join(" ")
        .match(/height_bottom="([-.0-9]+)"$/)[1],
    avant = c.lacs,
    a0 = bas(),
    T = c.C.T.a,
    i = T.findIndex((v) => v !== c.cl.mer),
    v0 = T[i];
  T[i] = c.cl.mer;
  c.lacs = [{ s: new Set([i]), y: 0.5 }];
  const a1 = bas();
  T[i] = v0;
  c.lacs = avant;
  ok("a sea drawn at .5 brings the mist down by .5", Math.abs(a0 - a1 - 0.5) < 0.03, a0 + " " + a1);
}
{
  const plat = (l) => Object.values(l).flat(2),
    forme = (l) => JSON.stringify(l).replace(/[-.\de]+/g, "0"),
    m = lumiereEn(c, 5, 5);
  ok(
    "a mixed light is whole: the same shape, numbers only",
    forme(m) === forme(DU_JEU) && plat(m).every(Number.isFinite),
    JSON.stringify(m),
  );
}
{
  // the game mixes the areas that overlap : no more of it than in its own maps, and no land left to its bare global light
  c.applique({ op: "light", id: "g3b", regions: [r.id], light: "golden" });
  const Z = zonesDe(c, true),
    F = fichierJeu(c, "a");
  let n = 0,
    vide = 0,
    deux = 0;
  for (let j = 0; j < c.H; j += 2)
    for (let i = 0; i < c.W; i += 2) {
      const [x, z] = c.centre(i, j),
        s = Z.reduce(
          (s, q) =>
            s +
            Math.max(
              0,
              ...q.rounds.map((o) => {
                const t = Math.min(1, Math.max(0, (o.r1 - Math.hypot(x - o.x, z - o.z)) / (o.r1 - o.r0)));
                return t * t * (3 - 2 * t);
              }),
            ),
          0,
        );
      n++;
      if (s < 0.6) vide++;
      if (s > 1.5) deux++;
    }
  ok(
    "in the game, the lights lie side by side",
    Z.length === 2 && Z.at(-1).common && vide / n < 0.06 && deux / n < 0.2,
    JSON.stringify([Z.length, vide / n, deux / n]),
  );
  ok("and its global light stays its own", F.global === "Weather/campaign/combi/default.environment");
  c.annule();
}
c.annule();
c.annule();
c.annule();
ok("undone, to the very start", lumiereEn(c, 5, 5) === "game");
c.refait();
ok("and done again", zonesDe(c).length === 1);
c.applique({ op: "light", id: "g4", regions: [r.id], light: null });
ok("given back to the light of the map", zonesDe(c).length === 0);
ok(
  "an unknown region is refused",
  /no such region/.test(jette(() => eclaireTerres(c, { regions: [64999], light: "golden" }))),
);
ok(
  "the mist lies low and spares the roads",
  (() => {
    const h = Array.from({ length: 400 }, (_, i) => i / 100),
      [p, q] = nappe(h, h.slice(100, 300));
    return pres(q - p, 1.5, 0.02) && q < 3;
  })(),
);
const J = pourJeu(reglages({ mood: "squall" }), [0, 1.5]);
ok(
  "the values for the game are whole",
  J.length === 30 &&
    new Set(J.map(([x]) => x)).size === 30 &&
    J.some(([x]) => /sky_colour_scale=.*cloud_shadow_texture/.test(x)) &&
    J.every(([x, y]) => !/undefined|NaN/.test(y) && new RegExp(x)),
  JSON.stringify(J).slice(0, 300),
);
console.log(rate ? `${rate} FAILED` : "all good");
process.exit(rate ? 1 : 0);
