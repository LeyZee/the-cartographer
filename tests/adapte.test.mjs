// node tests/adapte.test.mjs : the ground moves over a river. The water never climbs, never hangs in the air, never lies buried ; undo and replay give the same map to the bit.
import { charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { createHash } from "node:crypto";
await exemple();
const { sc, b } = await charge(process.argv[2] || "example");
let rate = 0;
const ok = (q, m) => {
  console.log(q ? "  ok " : "  FAILED", m);
  if (!q) rate++;
};
const emp = (c) => {
  const h = createHash("md5");
  for (const k in c.C) h.update(new Uint8Array(c.C[k].a.buffer, c.C[k].a.byteOffset, c.C[k].a.byteLength));
  h.update(
    JSON.stringify([
      [...c.inst.values()].sort((a, b) => (a.id < b.id ? -1 : 1)),
      c.eau,
      c.lacs.map((l) => l.id),
      c.arb.filter((a) => !a.mort),
    ]),
  );
  return h.digest("hex");
};
const sain = (c, r) => {
  const m = r.y.at(-1) > r.y[0] + 0.01,
    y = m ? [...r.y].reverse() : r.y;
  let monte = 0,
    sec = 0,
    seche = 0,
    creve = 0;
  y.forEach((v, i) => {
    if (i) monte = Math.max(monte, v - y[i - 1]);
  });
  for (let i = 2; i < r.x.length - 2; i++) {
    const t = c.val("T", r.x[i], r.z[i]);
    if ([c.cl.lac, c.cl.mer].includes(t)) continue;
    const d = r.y[i] - c.haut(r.x[i], r.z[i]);
    if (d < 0.03) seche++;
    const l = Math.hypot(r.x[i + 1] - r.x[i - 1], r.z[i + 1] - r.z[i - 1]) || 1,
      u = -(r.z[i + 1] - r.z[i - 1]) / l,
      w = (r.x[i + 1] - r.x[i - 1]) / l;
    for (const s of [1, -1]) {
      const x = r.x[i] + s * u * (r.demi[i] + 0.5),
        z = r.z[i] + s * w * (r.demi[i] + 0.5);
      if (
        ![c.cl.riviere, c.cl.riviere_infranchissable, c.cl.lac, c.cl.mer, c.cl.fleuve_navigable].includes(
          c.val("T", x, z),
        ) &&
        c.haut(x, z) < r.y[i] - 0.12
      )
        creve++;
    }
  }
  return { monte, seche, creve };
};
const c0 = new Carte(sc, b),
  R = c0.eau.map((r) => r.id);
for (const id of R.slice(0, 5))
  for (const [nom, plus] of Object.entries({
    "a little higher": { mode: "raise", n: 8 },
    "a hill": { mode: "raise", n: 45, r: 8 },
    "a hill, gorge": { mode: "raise", n: 45, r: 8, water: "gorge" },
    "a hill, cut": { mode: "raise", n: 45, r: 8, water: "cut" },
    "a hollow": { mode: "lower", n: 14 },
    "the source raised": { mode: "raise", n: 25, source: 1 },
    levelled: { mode: "level", n: 25 },
  })) {
    const c = new Carte(sc, b),
      r = c.eau.find((q) => q.id === id),
      h = r.y.at(-1) > r.y[0] + 0.01 ? r.x.length - 1 : 0,
      i = plus.source ? h : r.x.length >> 1,
      p = [r.x[i], r.z[i]],
      av = emp(c),
      base = sain(c, r);
    if (p[0] < 4 || p[1] < 4 || p[0] > c.LX - 4 || p[1] > c.LZ - 4) continue;
    const op = {
        op: "sculpt",
        id: "s",
        mode: plus.mode,
        radius: plus.r || 4,
        strength: 0.1,
        edge: 0.5,
        adapt: true,
        ...(plus.water ? { water: plus.water } : {}),
        points: Array.from({ length: plus.n }, (_, k) => [p[0] + 0.02 * (k % 5), p[1]]),
      },
      t0 = performance.now();
    c.applique(structuredClone(op));
    const ms = (performance.now() - t0) / plus.n,
      h1 = emp(c),
      dit = c.passe.at(-1).dit || [];
    const E = c.eau.filter((q) => q.id === id || q.id.startsWith(id + "-s")),
      S = E.map((q) => sain(c, q)),
      monte = Math.max(0, ...S.map((s) => s.monte)),
      seche = S.reduce((a, s) => a + s.seche, 0),
      creve = S.reduce((a, s) => a + s.creve, 0);
    ok(
      monte < 1e-6 && seche <= base.seche + 1 && creve <= base.creve + (dit.some((d) => d.kind === "fall") ? 5 : 2),
      `${r.nom || id}, ${nom}: climbs ${monte.toFixed(3)}, dry ${seche} (${base.seche}), spilled ${creve} (${base.creve}), ${E.length} piece(s), ${ms.toFixed(2)} ms a dab, ${dit.map((d) => d.kind + (d.h ? " " + d.h.toFixed(1) : "")).join(" ")}`,
    );
    c.annule();
    ok(emp(c) === av, "undone to the bit");
    c.refait();
    if (emp(c) !== h1) ok(false, "redone");
    const d = new Carte(sc, b),
      o2 = d.eau;
    d.ouvre(op);
    op.points.forEach((q) => d.trait(op, ...q));
    d.ferme();
    ok(emp(d) === h1, "drawn live, the same");
  }
{
  const c = new Carte(sc, b),
    h = emp(c);
  c.applique({ op: "shape", id: "z", points: [[c.eau[0].x[20], c.eau[0].z[20]]], radius: 4, amount: 2, adapt: true });
  const s = sain(c, c.eau[0]);
  ok(s.monte < 1e-6 && s.creve <= sain(new Carte(sc, b), c0.eau[0]).creve, "shape_land too");
  c.annule();
  ok(emp(c) === h, "undone");
}
{
  // a stretch sleeps under a hill, and wakes when the hill is gone
  const c = new Carte(sc, b),
    r =
      c.eau.find((q) => {
        const i = q.x.length >> 1;
        return q.x.length > 60 && q.x[i] > 9 && q.z[i] > 9 && q.x[i] < c.LX - 9 && q.z[i] < c.LZ - 9;
      }) || c.eau[0],
    i = r.x.length >> 1,
    p = [r.x[i], r.z[i]],
    trait = (id, mode, n) =>
      c.applique({
        op: "sculpt",
        id,
        mode,
        radius: 8,
        strength: 0.1,
        edge: 0.5,
        adapt: true,
        water: "cut",
        points: Array.from({ length: n }, () => p),
      });
  trait("m", "raise", 45);
  ok(
    c.eau.filter((q) => q.id.startsWith(r.id)).length === 2 && c.eau.some((q) => q.apres),
    "the river sleeps under the hill",
  );
  trait("n", "lower", 45);
  const q = c.eau.find((q) => q.id === r.id),
    s = sain(c, q);
  ok(
    q.x.length === r.x.length && !q.apres && !c.eau.some((q) => q.avant),
    "it wakes when the hill is gone: " + (c.passe.at(-1).dit || []).map((d) => d.kind).join(" "),
  );
  ok(s.monte < 1e-6 && s.seche <= sain(new Carte(sc, b), r).seche + 1, "and flows as before, dry " + s.seche);
  const h = emp(c);
  c.annule();
  c.annule();
  c.refait();
  c.refait();
  ok(emp(c) === h, "undone and redone");
}
{
  // a fall follows its step, and leaves with it ; a gesture of before is replayed as it was
  const fait = (adapt, ou, mode) => {
    const c = new Carte(sc, b);
    c.applique({
      op: "ridge",
      id: "r",
      points: [
        [14, 44],
        [16, 52],
      ],
      height: 5,
      width: 9,
      mountains: false,
    });
    c.applique({
      op: "river",
      id: "v",
      points: [
        [15, 48],
        [20, 47],
        [26, 45],
        [32, 44],
      ],
      width: 0.8,
      name: "High Beck",
    });
    c.applique({ op: "water", mode: "fall", id: "f", radius: 1, points: [[19.5, 47.1]], depth: 1.2 });
    const H = [],
      h0 = emp(c);
    for (let k = 0; k < 6; k++) {
      c.applique({
        op: "sculpt",
        id: "s" + k,
        mode,
        radius: 3.5,
        strength: 0.1,
        edge: 0.5,
        adapt,
        points: Array.from({ length: 6 }, () => ou),
      });
      H.push(c.eau.at(-1).chutes?.map((f) => +(f.y - f.bas).toFixed(2))[0] ?? 0);
    }
    for (let k = 0; k < 6; k++) c.annule();
    return { H, retour: emp(c) === h0 };
  };
  for (const [nom, ou, mode] of [
    ["worn from above", [17, 47.6], "lower"],
    ["filled from below", [22, 46.4], "raise"],
  ]) {
    const { H, retour } = fait(2, ou, mode);
    ok(
      H[0] > 0.4 && H[0] < 1.14 && H.at(-1) === 0 && H.every((h, i) => !i || h <= H[i - 1] + 0.01),
      `a fall ${nom} shrinks, then goes: ${H.join(" ")}`,
    );
    ok(retour, "undone to the bit");
  }
  const v = fait(true, [17, 47.6], "lower").H;
  ok(v.at(-1) > 1, "an older gesture is replayed as it was: " + v.join(" "));
}
console.log(rate ? rate + " FAILED" : "all good");
process.exit(rate ? 1 : 0);
