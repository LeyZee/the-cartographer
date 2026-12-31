// the fires, smokes, mists, lights and sounds that are placed like objects : node tests/vie.test.mjs
import { charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { cherche, fiche, GENRES } from "../app/objets.js";
import { COMPTES, VIE, pourLeJeu, semblant, vie } from "../app/vie.js";
await exemple();
const { sc, b } = await charge("example"),
  neuve = () =>
    new Carte(structuredClone(sc), {
      ...b,
      sols: b.sols.slice(),
      relief: b.relief.slice(),
      classes: b.classes.slice(),
      routes: b.routes.slice(),
    });
let rates = 0,
  n = 0;
const ok = (m, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", m, v ? "" : d);
  },
  fais = (c, op) => {
    const id = "v" + n++;
    c.applique({ id, by: "you", ...op });
    return id + ".0";
  },
  refuse = (f) => {
    try {
      f();
      return "";
    } catch (e) {
      return e.message;
    }
  };
const L = [...VIE.keys()],
  K = new Set(GENRES.map((g) => g[0]));
ok(
  "each has a plain name, a kind of the shelf, a key and a size",
  [...VIE.values()].every((q) => q.nom && K.has(q.k) && q.cle && q.size > 0 && q.c.length === 3 && q.n > 0),
);
ok("no name twice", new Set([...VIE.values()].map((q) => q.nom)).size === L.length);
ok("no key twice", new Set([...VIE.values()].map((q) => JSON.stringify(q.cle))).size === L.length);
for (const [mot, m] of [
  ["smoke", "smoke_light"],
  ["fumee", "smoke_"],
  ["brouillard", "mist"],
  ["waterfall", "sound_waterfall"],
  ["fireflies", "fireflies"],
  ["lumiere bleue", "light_moon"],
  ["graal", "light_gold"],
  ["vent montagne", "sound_wind"],
  ["torche", "torch"],
]) {
  const r = cherche(L, { text: mot }, COMPTES).map((f) => f.m);
  ok(
    `"${mot}" finds ${m}`,
    r.slice(0, 4).some((q) => q.includes(m)),
    r.slice(0, 4).join(" "),
  );
}
ok(
  "an object keeps its own sheet",
  fiche("rigidmodels/campaign/generic_props/torches/gen_torch_01.rigid_model_v2").k === "light",
);
const c = neuve(),
  x = 40,
  z = 30,
  pose = (m, plus = {}) =>
    fais(c, { op: "place", model: "life:" + m, x, z, hold: "ground", size: vie("life:" + m).size, ...plus }),
  i = (id) => c.inst.get(id),
  jeu = (id) => pourLeJeu(i(id).m, c.mDe(i(id)));
const f = pose("fire_small"),
  l = pose("light_warm", { lift: 0.3 }),
  s = pose("sound_waterfall");
ok(
  "an effect goes to the game at the size CA gives it",
  jeu(f).t === "v" && Math.abs(jeu(f).scale - 0.54) < 1e-3 && jeu(f).key === "wh_main_campaign_brazier_fire",
  JSON.stringify(jeu(f)),
);
ok(
  "a light keeps its colour, its strength and its reach",
  jeu(l).radius === 1 && jeu(l).force === 13e5 && jeu(l).colour.join() === "255,183,94",
  JSON.stringify(jeu(l)),
);
ok("a sound carries its key alone", JSON.stringify(jeu(s)) === '{"t":"s","key":"Sound_Environment_Waterfall"}');
fais(c, { op: "move", target: f, size: 1.08 });
fais(c, { op: "move", target: l, size: 2 });
fais(c, { op: "move", target: s, size: 3 });
ok(
  "twice as large, a fire is twice as large",
  Math.abs(jeu(f).scale - 1.08) < 1e-3 && Math.abs(semblant("life:fire_small", c.mDe(i(f)), 0, 0, 0).s - 2) < 1e-2,
);
ok("a light twice as large reaches twice as far, no stronger", jeu(l).radius === 2 && jeu(l).force === 13e5);
ok("the mark of a sound keeps its size", semblant("life:sound_waterfall", c.mDe(i(s)), 0, 0, 0).s === 1);
const h = c.haut(x, z);
fais(c, { op: "sculpt", mode: "raise", points: [[x, z]], radius: 4, strength: 0.3 });
ok("they rise with the ground", Math.abs(c.yDe(i(l)) - c.haut(x, z) - 0.3) < 1e-3 && c.haut(x, z) > h + 0.05);
fais(c, { op: "swap", ids: [f], model: "life:smoke_heavy" });
ok("another in its place takes its own size", i(f).m === "life:smoke_heavy" && Math.abs(jeu(f).scale - 1) < 1e-6);
c.annule();
ok("one undo brings the fire back", i(f).m === "life:fire_small" && Math.abs(jeu(f).scale - 1.08) < 1e-3);
fais(c, { op: "move", target: s, lock: true });
ok("locked, it stays", /locked/.test(refuse(() => fais(c, { op: "remove", ids: [s] }))));
fais(c, { op: "remove", points: [[x, z]], radius: 2, kinds: ["props"] });
ok("the bulldozer takes them as objects, not the locked one", !i(f) && !i(l) && !!i(s));
ok("one that does not exist is refused", /Unknown model/.test(refuse(() => pose2("nothing"))));
function pose2(m) {
  fais(c, { op: "place", model: "life:" + m, x, z, hold: "ground", size: 1 });
}
{
  const q = structuredClone(sc);
  q.royaume = 1;
  new Carte(q, b);
  ok("the kingdom goes without", !Object.keys(q.modeles).some((m) => m.startsWith("life:")));
}
console.log(rates ? rates + " failed" : "all good");
process.exit(rates ? 1 : 0);
