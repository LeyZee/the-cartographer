// murs.test.mjs - can a wall be walked round ? A made-up wall across a made-up pass, whose cliffs are moved away, lowered, or cut by a ledge.   node tests/murs.test.mjs
import { charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { mesureMurs } from "../app/murs.js";
await exemple();
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  { sc, b } = await charge("example");
// a wall 6 long, .4 thick, 2 high : a box
const P = [];
for (const y of [0, 2])
  for (const [x, z] of [
    [-3, -0.2],
    [3, -0.2],
    [3, 0.2],
    [-3, 0.2],
  ])
    P.push(x, y, z, 0, 0);
const F = new Float32Array(P),
  I = new Uint32Array([4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]),
  modeles = () => ({ sommets: new Uint8Array(F.buffer), indices: I });
/** relief(x, z) : height over the floor of the pass, seen from the middle of the wall ; the road runs north and south under it */
const neuve = (relief, turn = 0) => {
  const c = new Carte(structuredClone(sc), {
      ...b,
      sols: b.sols.slice(),
      relief: b.relief.slice(),
      classes: b.classes.slice(),
      routes: b.routes.slice(),
    }),
    v = c.villes[0],
    i = [...c.inst.values()].find((i) => i.ville === v.nom);
  for (const q of [...c.inst.values()]) if (q !== i) c.inst.delete(q.id);
  c.villes = [v];
  c.eau = [];
  c.chemins = [];
  c.lacs = [];
  c.ouvre({ op: "move", id: "p" });
  c.garde(i.id);
  c.inst.set(i.id, { ...i, m: "mur", M: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [c.LX / 2, 0, c.LZ / 2] });
  v.x = c.LX / 2;
  v.z = c.LZ / 2;
  c.villes = [v];
  c.sc.modeles.mur = { d: 0, n: I.length, lo: [-3, 0, -0.2], hi: [3, 2, 0.2], sorte: "ville" };
  const t = (turn * Math.PI) / 180,
    k = Math.cos(t),
    s = Math.sin(t),
    H = c.C.H,
    T = c.C.T,
    tourne = (x, z) => [x * k - z * s, x * s + z * k];
  if (turn) c.inst.get(i.id).M = [k, 0, -s, 0, 1, 0, s, 0, k];
  for (let j = 0; j < H.h; j++)
    for (let e = 0; e < H.w; e++) {
      const [x, z] = tourne(((e + 0.5) / H.w) * c.LX - v.x, c.LZ - ((j + 0.5) / H.h) * c.LZ - v.z);
      H.a[j * H.w + e] = 1 + relief(x, z);
    }
  for (let j = 0; j < T.h; j++)
    for (let e = 0; e < T.w; e++) {
      const [x, z] = tourne(((e + 0.5) / T.w) * c.LX - v.x, c.LZ - ((j + 0.5) / T.h) * c.LZ - v.z);
      T.a[j * T.w + e] = relief(x, z) > 1 ? c.cl.infranchissable : c.cl.plaine;
      c.C.R.a[j * T.w + e] = Math.abs(x) < 0.2 ? 1 : 0;
    }
  c.ferme();
  c.marchable = null;
  c.foule = null;
  return mesureMurs(c, modeles(), v.nom);
};
const falaise =
    (large, haut = 4) =>
    (x) =>
      Math.min(haut, Math.max(0, (Math.abs(x) - large) * 6)),
  par = (r, q) => r.sides.map((s) => s[q]);
{
  const r = neuve(falaise(2.7));
  ok(
    "from cliff to cliff : closed on both sides",
    r.roads && par(r, "seen").every((q) => q === "closed") && par(r, "corner_seen").every((q) => q === "closed"),
    JSON.stringify(par(r, "angle")),
  );
  ok("no hex leads round", !r.hexes.round);
  ok(
    "the rock is higher than the wall",
    par(r, "short").every((q) => q < -1),
    par(r, "short").join(),
  );
}
{
  const r = neuve(falaise(5));
  ok(
    "two units of grass at each end : open",
    par(r, "seen").every((q) => q === "open"),
    JSON.stringify(par(r, "angle")),
  );
  ok("the hexes say so too", r.hexes.round, r.hexes.hexes + " hexes");
  ok(
    "nothing stands behind the end of the wall",
    par(r, "short").every((q) => q > 1.5),
    par(r, "short").join(),
  );
}
{
  const r = neuve((x) => (x > 0 ? falaise(2.7)(x) : falaise(5)(x))),
    s = par(r, "seen"),
    o = r.sides.findIndex((q) => q.end[0] < sc.u[0] / 2);
  ok("one side only", s.filter((q) => q === "open").length === 1 && s[o] === "open", s.join());
}
{
  const r = neuve((x) => Math.min(1.2, Math.max(0, (Math.abs(x) - 2.7) * 0.78)));
  ok(
    "a bank as steep as a roof : the eye hesitates",
    par(r, "seen").every((q) => q === "doubtful") && par(r, "short").every((q) => q > 0.5),
    JSON.stringify([par(r, "angle"), par(r, "short")]),
  );
}
{
  const a = neuve(falaise(5)),
    q = neuve(falaise(5), 40),
    z = neuve(falaise(2.7), 40);
  ok(
    "the same wall turned by 40 degrees",
    par(q, "seen").every((s) => s === "open") && par(z, "seen").every((s) => s === "closed"),
    JSON.stringify([par(q, "angle"), par(z, "angle")]),
  );
}
{
  const c = new Carte(sc, b);
  let e = "";
  try {
    mesureMurs(c, modeles(), "Nowhere");
  } catch (x) {
    e = x.message;
  }
  ok("an unknown town is said", /no town called Nowhere/.test(e), e);
}
console.log(rates ? `${rates} FAILED` : "all good");
process.exit(rates ? 1 : 0);
