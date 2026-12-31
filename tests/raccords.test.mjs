// raccords.test.mjs - the road of the land meets the gate of a town made by hand : same place, same height, same line.   node tests/raccords.test.mjs
import { charge, exemple } from "../server/charger.mjs";
import { Carte, controles } from "../app/noyau.js";
import { joints, mesureRaccords } from "../app/raccords.js";
await exemple();
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  { sc, b } = await charge("example");
const neuve = (turn = 0) => {
  const c = new Carte(structuredClone(sc), {
    ...b,
    sols: b.sols.slice(),
    relief: b.relief.slice(),
    classes: b.classes.slice(),
    routes: b.routes.slice(),
  });
  c.C.T.a.fill(c.cl.plaine);
  c.C.R.a.fill(0);
  c.C.H.a.fill(1);
  c.eau = [];
  c.chemins = [];
  c.lacs = [];
  const v = c.villes[0];
  c.villes = [v];
  const i = [...c.inst.values()].find((i) => i.ville === v.nom);
  for (const q of [...c.inst.values()]) if (q !== i) c.inst.delete(q.id);
  const m = Object.keys(c.sc.modeles).find((m) => c.sc.modeles[m].sorte === "ville" && m !== i.m) || i.m;
  c.sc.modeles["unique:essai"] = {
    ...c.sc.modeles[m],
    own: { town: "essai", level: 5, joints: [{ name: "gate", position: [1.5, 0.02, 0.4], heading: 90, width: 0.3 }] },
  };
  if (turn) c.applique({ op: "move", id: "t", target: i.id, turn });
  c.applique({ op: "model", id: "m", town: v.nom, model: "unique:essai" });
  return [c, v];
};
const route = (c, j, cote = 0, biais = 0) => {
  const [u, w] = j.dir,
    n = [w, -u],
    P = [0, 1, 2, 3, 4, 5].map((t) => [
      j.x + u * t + n[0] * (cote + biais * t),
      j.z + w * t + n[1] * (cote + biais * t),
    ]);
  c.ouvre({ op: "road", id: "r" });
  c.long("R", P, 0.16, (i) => {
    c.C.R.a[i] = 1;
  });
  c.ferme();
};
const mot = (c) =>
  controles(c)
    .warnings.filter((q) => q.type === "joint")
    .map((q) => q.text);
{
  const [c, v] = neuve(),
    [j] = joints(c, v);
  ok(
    "a joint stands where the town says",
    Math.abs(j.x - v.x - 1.5) < 0.01 && Math.abs(j.z - v.z - 0.4) < 0.01 && Math.abs(j.heading - 90) < 0.01,
    JSON.stringify(j),
  );
  ok("no road, and it is said", /No road comes to the gate/.test(mot(c)[0]), mot(c)[0]);
}
for (const turn of [0, 35, 90, -120]) {
  const [c, v] = neuve(turn),
    [j] = joints(c, v);
  ok(
    `turned by ${turn}, the joint turns with the town`,
    Math.abs(Math.hypot(j.x - v.x, j.z - v.z) - Math.hypot(1.5, 0.4)) < 0.01,
  );
  route(c, j);
  const [q] = mesureRaccords(c);
  ok("a road led to it meets it", q.ok && !mot(c).length, JSON.stringify({ gap: q.gap, step: q.step, angle: q.angle }));
}
{
  const [c, v] = neuve(),
    [j] = joints(c, v);
  route(c, j, 0.35);
  ok("a road beside it", /passes 0\.\d+ beside it/.test(mot(c)[0]), mot(c)[0]);
}
{
  const [c, v] = neuve(),
    [j] = joints(c, v);
  route(c, j, 0, 0.5);
  ok("a road askew", /degrees askew/.test(mot(c)[0]), mot(c)[0]);
}
{
  const [c, v] = neuve(),
    [j] = joints(c, v);
  route(c, j);
  c.sc.modeles["unique:essai"].own.joints[0].position[1] = 0.4;
  ok("a road below the paving", /lies 0\.\d+ below its paving/.test(mot(c)[0]), mot(c)[0]);
}
{
  const [c] = neuve();
  c.sc.modeles["unique:essai"].own.joints[0].optional = 1;
  ok("a small way in, with no road, is no fault", !mot(c).length);
}
{
  const [c] = neuve();
  delete c.sc.modeles["unique:essai"].own.joints;
  ok("a town that says nothing is left alone", !mot(c).length);
}
console.log(rates ? `${rates} FAILED` : "all good");
process.exit(rates ? 1 : 0);
