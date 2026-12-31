// climats.test.mjs - the climates of the game: a desert painted on the ground is a desert for the armies, and a jungle chosen by hand slows them.
import assert from "node:assert/strict";
import { charge, exemple } from "../server/charger.mjs";
import { Carte, terrainDeMarche } from "../app/noyau.js";
import { CLIMATS, PRIX, TERRE, climatsDe, climatsPeints } from "../app/climats.js";
import { lieuP } from "../app/regions.js";
for (const [k, q] of Object.entries(CLIMATS)) {
  assert(q.name && q.hexes && /^climate_/.test(q.town), k);
  for (const [a, b] of Object.entries(q.ground)) assert(PRIX[a] && PRIX[b], `${k}: ${a} ${b}`);
}
for (const t of Object.values(TERRE)) assert(PRIX[t], t);
await exemple();
const { sc, b } = await charge("example"),
  c = new Carte(structuredClone(sc), {
    ...b,
    sols: b.sols.slice(),
    relief: b.relief.slice(),
    classes: b.classes.slice(),
    routes: b.routes.slice(),
  }),
  pas = (r, m) => {
    let s = 0,
      n = 0;
    for (let k = 0; k < c.W * c.H; k++)
      if (c.C.P.a[k] === r.id) {
        const [x, z] = lieuP(c, k),
          i = m.ou(x, z);
        if (m.cout[i] !== Infinity) {
          s += m.cout[i];
          n++;
        }
      }
    return s / n;
  };
c.applique({ id: "a", op: "regions" });
assert(c.regions.length > 1, "no region");
const [r] = c.regions,
  avant = pas(r, terrainDeMarche(c));
assert.equal(climatsPeints(c).size, 0, "nothing is painted yet");
c.applique({ id: "b", op: "province", regions: [r.id], climate: "desert" });
const d = pas(r, terrainDeMarche(c));
assert(d > avant + 10, `a desert slows an army: ${avant} then ${d}`);
c.applique({ id: "b2", op: "province", regions: [r.id], climate: "" });
assert.equal(Math.round(pas(r, terrainDeMarche(c))), Math.round(avant), "and it can be taken back");
{
  const N = c.sc.noms_sols,
    s = N[Object.keys(N).find((n) => n.startsWith("sand"))];
  assert(s != null, "no sand in the example");
  const S = c.C.S,
    q = S.w / c.W;
  for (let k = 0; k < c.W * c.H; k++)
    if (c.C.P.a[k] === r.id) {
      const a = k % c.W,
        b = (k / c.W) | 0;
      for (let y = 0; y < q * 1.5; y++)
        for (let x = 0; x < q; x++) {
          const j = b * q + y;
          if (j < S.h) S.a[j * S.w + a * q + x] = s;
        }
    }
}
assert.equal(climatsDe(c).get(r.id), "desert", "sand under the whole region says desert");
const t0 = performance.now();
climatsPeints(c);
console.log(
  `all good, ${Object.keys(CLIMATS).length} climates, a prairie at ${avant.toFixed(0)}, a desert at ${d.toFixed(0)}, read in ${(performance.now() - t0).toFixed(1)} ms`,
);
