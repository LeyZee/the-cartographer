// node tests/attaches.test.mjs [map] : a line tied to what is already there. The confluence is real, the crossroads counts, and what is tied comes along.
import { charge, exemple } from "../server/charger.mjs";
import { Carte, trajet } from "../app/noyau.js";
import { accroches, lies } from "../app/attaches.js";
import { prise } from "../app/adapte.js";
import { cases, noeuds } from "../app/voies.js";
import { createHash } from "node:crypto";
await exemple();
const { sc, b } = await charge(process.argv[2] || "example"),
  neuve = () => new Carte(sc, b);
let rate = 0;
const ok = (q, m) => {
    console.log(q ? "  ok " : "  FAILED", m);
    if (!q) rate++;
  },
  r3 = (p) => p.map((v) => +v.toFixed(3));
const emp = (c) => {
    const h = createHash("md5");
    for (const k in c.C) h.update(new Uint8Array(c.C[k].a.buffer, c.C[k].a.byteOffset, c.C[k].a.byteLength));
    h.update(JSON.stringify([c.eau, [...c.inst.keys()].sort()]));
    return h.digest("hex");
  },
  descend = (r) => r.y.every((v, i) => !i || v <= r.y[i - 1] + 1e-9);
let c = neuve(),
  fait = 0;
const R = c.eau.reduce((m, r) => (r.x.length > m.x.length ? r : m)),
  av = R.y.at(-1) > R.y[0] + 0.01 ? -1 : 1;
for (const u of [0.3, 0.5, 0.7])
  for (const s of [1, -1]) {
    c = neuve();
    const r = c.eau.find((q) => q.id === R.id),
      i = Math.round(r.x.length * u),
      tx = r.x[i + 2] - r.x[i - 2],
      tz = r.z[i + 2] - r.z[i - 2],
      l = Math.hypot(tx, tz),
      nx = (-tz / l) * s,
      nz = (tx / l) * s,
      lib = [r.x[i] + nx * 9, r.z[i] + nz * 9];
    if (lib.some((v) => v < 2) || lib[0] > c.LX - 2 || lib[1] > c.LZ - 2) continue;
    const A = accroches(c, "river", [r.x[i] + nx * (r.demi[i] + 0.5), r.z[i] + nz * (r.demi[i] + 0.5)], 1.2);
    ok(A.best && ["course", "lake"].includes(A.best.kind), `${u} ${s}: the river calls the line, ${A.best?.dit}`);
    if (A.best?.kind !== "course") continue;
    const h0 = emp(c),
      haut = c.haut(...lib);
    let e = null;
    try {
      c.applique({
        op: "river",
        id: "t",
        points: [lib, [r.x[i] + nx * 5, r.z[i] + nz * 5], [A.best.x, A.best.z]].map(r3),
        width: 0.8,
        natural: true,
        bridges: true,
        join: true,
      });
    } catch (x) {
      e = x.message;
    }
    if (e) {
      console.log("     refused:", e);
      continue;
    }
    fait++;
    const t = c.eau.at(-1),
      P = [t.x.at(-1), t.z.at(-1)],
      a = prise(c, ...P, "t"),
      b0 = prise(c, t.x[0], t.z[0], "t"),
      tributaire = !!a,
      j = a || b0,
      bout = tributaire ? t.y.at(-1) : t.y[0];
    ok(descend(t), "never climbs");
    ok(
      j?.r.id === r.id && Math.abs(bout - j.y) < 0.02,
      `${tributaire ? "flows into it" : "leaves it"}, level ${bout.toFixed(2)} for ${j?.y.toFixed(2)}, ground at the free end ${haut.toFixed(2)}`,
    );
    {
      const n = t.x.length,
        q = tributaire ? [t.x[n - 1] - t.x[n - 4], t.z[n - 1] - t.z[n - 4]] : [t.x[3] - t.x[0], t.z[3] - t.z[0]],
        f = [(r.x[j.k + 2] - r.x[j.k - 2]) * av, (r.z[j.k + 2] - r.z[j.k - 2]) * av],
        cs = (q[0] * f[0] + q[1] * f[1]) / Math.hypot(...q) / Math.hypot(...f);
      ok(cs > 0.25, "turned the way the water goes, cos " + cs.toFixed(2));
    }
    // the big one moves, the small one follows
    const m = 14,
      p = i - m,
      q = i + m;
    if (p > 3 && q < r.x.length - 4) {
      try {
        c.applique({
          op: "bend",
          id: "v",
          target: r.id,
          points: [
            [r.x[p], r.z[p]],
            [r.x[i] - nx * 2.4, r.z[i] - nz * 2.4],
            [r.x[q], r.z[q]],
          ].map(r3),
          follow: true,
          calm: true,
        });
        const t2 = c.eau.find((q) => q.id === "t");
        ok(
          lies(c).some((l) => l.id === "t" && l.dans === r.id) && descend(t2),
          "it follows when the other one moves" +
            (lies(c).some((l) => l.id === "t" && l.dans === r.id) ? "" : ", untied") +
            (descend(t2) ? "" : ", climbs " + Math.max(...t2.y.map((v, i) => (i ? v - t2.y[i - 1] : 0))).toFixed(3)),
        );
        c.annule();
      } catch (e) {
        console.log("     bend refused:", e.message);
      }
    }
    c.annule();
    ok(emp(c) === h0, "undone to the bit");
  }
ok(fait > 0, fait + " confluences laid");
{
  // a road into the middle of another one : a crossroads, and the marches know it
  const n0 = neuve(),
    V = n0.villes,
    S = noeuds(n0, V[0].x, V[0].z, 25);
  ok(
    S.length,
    "places to tie a road: " +
      ["end", "cross", "dot"].map((k) => S.filter((q) => q.kind === k).length + " " + k).join(", "),
  );
  const t0 = performance.now();
  for (let i = 0; i < 40; i++) accroches(n0, "road", [V[0].x + i * 0.2, V[0].z], 1.2);
  console.log("    ", ((performance.now() - t0) / 40).toFixed(2), "ms to look for them");
  let q = null;
  for (const s of S.filter((s) => s.kind === "dot")) {
    const a = accroches(n0, "road", [s.x + 0.3, s.z + 0.3], 1.1).best;
    if (a?.kind !== "course") continue;
    for (let k = 0; k < 12 && !q; k++) {
      const x = s.x + 7 * Math.cos(k * 0.524),
        z = s.z + 7 * Math.sin(k * 0.524),
        eau = [
          n0.cl.lac,
          n0.cl.mer,
          n0.cl.riviere,
          n0.cl.riviere_infranchissable,
          n0.cl.fleuve_navigable,
          n0.cl.infranchissable,
          n0.cl.montagne,
        ];
      if (
        x < 2 ||
        z < 2 ||
        x > n0.LX - 2 ||
        z > n0.LZ - 2 ||
        Array.from({ length: 14 }, (_, i) => [s.x + ((x - s.x) * (i + 1)) / 14, s.z + ((z - s.z) * (i + 1)) / 14]).some(
          (p, i) => eau.includes(n0.val("T", ...p)) || (i > 1 && n0.val("R", ...p)),
        )
      )
        continue;
      q = { a, x, z };
    }
    if (q) break;
  }
  ok(q, "a place for the test");
  if (q) {
    const c = neuve(),
      A = { x: q.x, z: q.z },
      B = V[0],
      av = trajet(c, A, B).turns;
    c.applique({
      op: "road",
      id: "r",
      kind: "road",
      square: true,
      tidy: true,
      points: [
        [q.x, q.z],
        [q.a.x, q.a.z],
      ].map(r3),
    });
    const N = noeuds(c, q.a.x, q.a.z, 10).filter(
        (k) => k.kind === "cross" && Math.hypot(k.x - q.a.x, k.z - q.a.z) < 2.2,
      ),
      ap = trajet(c, A, B).turns;
    ok(N.length === 1, "one crossroads there, " + N.length);
    ok(ap <= av + 1e-9, `the march to ${B.en || B.nom}: ${av} turns, then ${ap}`);
  }
}
{
  // a town moves, its roads come along ; without the word they stay
  let vu = 0;
  for (const v of neuve().villes) {
    const c = neuve(),
      i = [...c.inst.values()].find((i) => i.ville === v.nom);
    if (!i || i.fixe) continue;
    const atteint = (c, x, z) => {
      let n = 0;
      for (const k of cases(c, [x, z, 6])) {
        const [X, Z] = [((k % c.W) + 0.5) * c.UX, c.LZ - (((k / c.W) | 0) + 0.5 - (k % 2 ? 0.5 : 0)) * c.UZ];
        if (Math.hypot(X - x, Z - z) < 2.3) n++;
      }
      return n;
    };
    if (!atteint(c, v.x, v.z)) continue;
    const h0 = emp(c),
      eau = [
        c.cl.lac,
        c.cl.mer,
        c.cl.riviere,
        c.cl.riviere_infranchissable,
        c.cl.fleuve_navigable,
        c.cl.infranchissable,
        c.cl.montagne,
      ],
      q = [0, 1, 2, 3, 4, 5, 6, 7]
        .map((k) => [v.x + 5 * Math.cos(k * 0.785), v.z + 5 * Math.sin(k * 0.785)])
        .find(
          (p) =>
            p[0] > 4 &&
            p[1] > 4 &&
            p[0] < c.LX - 4 &&
            p[1] < c.LZ - 4 &&
            Array.from({ length: 5 }, (_, k) => k / 4).every(
              (t) => !eau.includes(c.val("T", v.x + (p[0] - v.x) * t, v.z + (p[1] - v.z) * t)),
            ) &&
            !atteint(c, ...p),
        );
    if (!q) continue;
    const autres = c.villes
        .filter((w) => w.nom !== v.nom)
        .sort((a, b) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z))
        .slice(0, 2),
      t0 = performance.now(),
      seuls = (c) =>
        noeuds(c, v.x, v.z, 14).filter(
          (k) => k.kind === "end" && !c.villes.some((w) => Math.hypot(w.x - k.x, w.z - k.z) < 2.6),
        ).length,
      s0 = seuls(c);
    c.applique({ op: "move", id: "mv", target: i.id, x: q[0], z: q[1], follow: true });
    const ms = performance.now() - t0,
      m = autres.map((w) => trajet(c, { x: q[0], z: q[1] }, w).turns);
    vu++;
    ok(
      atteint(c, ...q) > 0 && seuls(c) <= s0,
      `${v.en || v.nom} moved: its roads reach it, loose ends ${s0} then ${seuls(c)}, ${ms.toFixed(0)} ms, marches ${m.join(" ")}`,
    );
    c.annule();
    ok(emp(c) === h0, "undone to the bit");
  }
  ok(vu, vu + " towns moved");
}
{
  const { sc: s2, b: b2 } = await charge(process.argv[2] || "example"),
    k = new Carte(s2, b2),
    x = k.LX * 0.4,
    zz = k.LZ * 0.55;
  let q = null;
  const val = k.val.bind(k);
  k.val = (n, X, Z) => (n === "T" && Math.hypot(X - x - 9, Z - zz) < 3 ? k.cl.mer : val(n, X, Z));
  if (k.cl.mer != null) {
    const { raccorde } = await import("../app/attaches.js");
    const h = k.haut.bind(k);
    k.haut = (X, Z) => (X > x + 5 ? 0.7 : 0.4);
    for (const P of [
      [
        [x, zz],
        [x + 9, zz],
      ],
      [
        [x + 9, zz],
        [x, zz],
      ],
    ]) {
      q = raccorde(k, P, 0.4);
      ok(
        Math.abs(q.P.at(-1)[0] - x - 9) < 0.01,
        "the end laid in the sea stays the mouth, whichever way it was drawn and however low its spring",
      );
    }
  }
}
console.log(rate ? rate + " FAILED" : "all good");
process.exit(rate ? 1 : 0);
