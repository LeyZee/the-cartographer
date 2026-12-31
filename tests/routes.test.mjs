// node tests/routes.test.mjs [map] : a road found again under the hand, led another way, wiped off ; undone, the map is the same to the bit.
import { charge, exemple } from "../server/charger.mjs";
import { Carte, routeEn, chemin, devient, courbe } from "../app/noyau.js";
import { createHash } from "node:crypto";
await exemple();
const nom = process.argv[2] || "example",
  { sc, b } = await charge(nom);
let rate = 0;
const ok = (q, m) => {
    console.log((q ? "  ok      " : "  FAILED  ") + m);
    if (!q) rate++;
  },
  neuve = () => new Carte(sc, b),
  empreinte = (c) => {
    const h = createHash("md5");
    for (const k in c.C) h.update(new Uint8Array(c.C[k].a.buffer, c.C[k].a.byteOffset, c.C[k].a.byteLength));
    h.update(
      JSON.stringify([
        [...c.inst.values()].sort((a, b) => (a.id < b.id ? -1 : 1)),
        c.arb.filter((a) => !a.mort),
        c.chemins,
      ]),
    );
    return h.digest("hex");
  },
  bon = (f) => {
    try {
      f();
      return "";
    } catch (e) {
      return e.message;
    }
  },
  somme = (c) => c.C.R.a.reduce((s, v) => s + (v ? 1 : 0), 0);
const relie = (c, p, q) => {
  const { a, w, h } = c.C.R,
    k = ([x, z]) => Math.floor(((c.LZ - z) / c.LZ) * h) * w + Math.floor((x / c.LX) * w),
    but = k(q),
    vu = new Set([k(p)]),
    F = [k(p)];
  for (let i = 0; i < F.length; i++)
    for (let v = -1; v <= 1; v++)
      for (let u = -1; u <= 1; u++) {
        const n = F[i] + v * w + u;
        if (Math.abs(n - but) < 3) return true;
        if (a[n] && !vu.has(n)) {
          vu.add(n);
          F.push(n);
        }
      }
  return false;
};
// the painted roads of the map : every stretch can be walked
const c = neuve(),
  { a, w, h } = c.C.R,
  vus = [];
let t = 0,
  n = 0;
for (let k = 0; k < 4e5 && vus.length < 25; k++) {
  const i = Math.imul(k + 1, 2654435761) >>> 0,
    q = i % a.length;
  if (!a[q]) continue;
  const x = (((q % w) + 0.5) * c.LX) / w,
    z = c.LZ - ((((q / w) | 0) + 0.5) * c.LZ) / h,
    d = performance.now(),
    r = routeEn(c, x, z);
  t += performance.now() - d;
  n++;
  if (r && r.long > 4) vus.push(r);
}
ok(
  vus.length > 3,
  `${vus.length} stretches of road found, ${(t / n).toFixed(1)} ms each, ${Math.max(0, ...vus.map((r) => r.long)).toFixed(0)} u for the longest`,
);
ok(
  vus.every((r) => r.P.filter((p) => c.val("R", ...p)).length > r.P.length * 0.9),
  "their lines stay on the road",
);
const r = vus.reduce((m, q) => (q.long > m.long ? q : m)),
  e0 = empreinte(c),
  r0 = somme(c),
  m = r.P.length >> 1,
  [ax, az] = r.P[Math.max(0, m - 12)],
  [bx, bz] = r.P[Math.min(r.P.length - 1, m + 12)],
  l = Math.hypot(bx - ax, bz - az);
// wiped off
c.applique({ op: "unroad", id: "u1", stretch: true, points: r.P, ends: r.bouts.map((b) => (b === "cross" ? 0 : 1)) });
const r1 = somme(c);
ok(r1 < r0, `the stretch is wiped off: ${r0 - r1} pixels of road less`);
ok(
  r.P.slice(8, -8).every((p) => !c.val("R", ...p)),
  "nothing is left of it between its ends",
);
c.annule();
ok(empreinte(c) === e0, "undone, the map is the same");
c.applique({ op: "unroad", id: "u2", radius: 1, points: [r.P[m], [r.P[m][0] + 0.4, r.P[m][1]]] });
ok(!c.val("R", ...r.P[m]), "the brush wipes the road under it");
c.annule();
ok(empreinte(c) === e0, "undone, the map is the same");
ok(
  /no road/.test(bon(() => c.applique({ op: "unroad", id: "u3", radius: 0.3, points: [[0.5, 0.5]] }))),
  "an eraser far from any road is refused",
);
ok(empreinte(c) === e0, "and leaves the map as it was");
// led elsewhere
let fait = 0;
for (const s of [1, -1]) {
  const nx = (-(bz - az) / l) * s,
    nz = ((bx - ax) / l) * s,
    U = [r.P[Math.max(0, m - 12)], [r.P[m][0] + 2.2 * nx, r.P[m][1] + 2.2 * nz], r.P[Math.min(r.P.length - 1, m + 12)]],
    old = r.P.slice(Math.max(0, m - 12), m + 13),
    op = { op: "reroute", id: "r" + s, old, points: U, width: r.demi * 2 },
    w = bon(() => c.applique(structuredClone(op)));
  if (w) {
    console.log("    refused:", w);
    continue;
  }
  fait++;
  ok(c.val("R", ...U[1]), "the road passes where it was led");
  ok(
    old.slice(8, -8).filter((p) => Math.hypot(p[0] - U[1][0], p[1] - U[1][1]) > 1.6 && c.val("R", ...p)).length < 4,
    "its old bed is gone",
  );
  ok(relie(c, r.P[0], r.P.at(-1), 400), "one can still walk it from end to end");
  const h2 = createHash("md5").update(c.C.R.a).digest("hex"),
    d = neuve();
  d.applique(structuredClone(op));
  ok(createHash("md5").update(d.C.R.a).digest("hex") === h2, "played again elsewhere, the same road");
  c.annule();
  ok(empreinte(c) === e0, "undone, the map is the same");
}
ok(fait, "one side at least is free");
ok(
  /no longer/.test(
    bon(() => {
      c.applique({ op: "unroad", id: "u4", stretch: true, points: r.P });
      c.applique({ op: "reroute", id: "r9", old: r.P, points: [r.P[0], r.P.at(-1)] });
    }),
  ),
  "a road that has gone cannot be led elsewhere",
);
while (c.passe.length) c.annule();
ok(empreinte(c) === e0, "undone, the map is the same");
// it finds its way round a lake
const k = [c.LX * 0.5, c.LZ * 0.5];
let lac = null;
for (let q = 0; q < 400 && !lac; q++) {
  const x = 8 + ((q * 7.3) % (c.LX - 16)),
    z = 8 + ((q * 3.1) % (c.LZ - 16));
  if (
    !bon(() => c.applique({ op: "water", mode: "paint", id: "l" + q, radius: 2, depth: 0.5, points: [[x, z]] })) &&
    [c.cl.lac].includes(c.val("T", x, z)) &&
    [
      [-6, 0],
      [6, 0],
    ].every(([u]) => ![c.cl.lac, c.cl.mer].includes(c.val("T", x + u, z)))
  )
    lac = [x, z];
  else if (c.passe.length) c.annule();
}
if (lac) {
  const [x, z] = lac,
    U = [
      [x - 6, z],
      [x + 6, z],
    ],
    d = performance.now(),
    P = courbe(chemin(c, U)),
    ms = performance.now() - d,
    D = devient(c, P);
  ok(
    devient(c, courbe(U)).some((h) => h.kind === "blocked"),
    "a straight line would end in the lake",
  );
  ok(!D.some((h) => h.kind === "blocked"), `led by itself, it goes round it (${ms.toFixed(1)} ms, ${D.length} hexes)`);
} else ok(false, "no place for a lake");
console.log(rate ? `${rate} FAILED` : "all good");
process.exit(rate ? 1 : 0);
