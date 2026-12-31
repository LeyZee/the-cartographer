// marches.test.mjs - march times that move under the hand.     node tests/marches.test.mjs [map, for the time it takes]
import { charge, exemple } from "../server/charger.mjs";
import { Carte, trajet } from "../app/noyau.js";
import { ecarts, entre, temps } from "../app/marches.js";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  r1 = (l) => l.map((v) => (v == null ? "no way" : v.toFixed(2))).join(", ");
await exemple();
const { sc, b } = await charge(process.argv[2] || "example"),
  c = new Carte(sc, b),
  V = c.villes,
  A = V[0],
  B = [...V].sort((p, q) => Math.hypot(p.x - A.x, p.z - A.z) - Math.hypot(q.x - A.x, q.z - A.z))[1],
  M = [(A.x + B.x) / 2, (A.z + B.z) / 2];
const E = entre(c, ...M);
ok(
  "the two towns around are the first pair",
  E[0]?.includes(A) && E[0].includes(B),
  E.map((q) => q.map((v) => v.en).join(" - ")).join(" ; "),
);
const t0 = performance.now(),
  T = temps(c, E);
console.log("        " + (performance.now() - t0).toFixed(0) + " ms for " + E.length + " pairs");
{
  const t = performance.now();
  for (let i = 0; i < 5; i++) temps(c, E);
  console.log("        then " + ((performance.now() - t) / 5).toFixed(0) + " ms each time");
}
ok(
  "the same turns as the full measure",
  E.every(([a, b], i) => {
    const t = trajet(c, a, b).turns;
    return t == null ? T[i] == null : Math.abs(t - T[i]) < 0.02;
  }),
  r1(T),
);
if (!process.argv[2]) {
  // a wall of closed ground between two towns, then a road foreseen through it
  const d = Math.hypot(B.x - A.x, B.z - A.z),
    u = [(B.x - A.x) / d, (B.z - A.z) / d],
    P = Array.from({ length: 41 }, (_, i) => [M[0] - u[1] * (i - 20) * 0.5, M[1] + u[0] * (i - 20) * 0.5]),
    op = { id: "w", by: "you", op: "terrain", mode: "block", radius: 1.6, points: P };
  c.applique({ id: "v", by: "you", op: "unroad", radius: 3, points: [M] });
  c.applique(op);
  const W = temps(c, E),
    x = ecarts(E, T, W);
  ok(
    "a wall makes the march longer, and says so",
    x[0]?.change > 0 && (W[0] == null || W[0] > T[0] + 0.05),
    x.map((q) => `${q.from} to ${q.to} ${q.text}`).join(" ; "),
  );
  const R = temps(c, E, [
    [A.x, A.z],
    [B.x, B.z],
  ]);
  ok(
    "a road foreseen through it shortens it again",
    R[0] != null && (W[0] == null || R[0] < W[0] - 0.05),
    r1(W) + " / " + r1(R),
  );
  ok("  and nothing was built", r1(temps(c, E)) === r1(W));
  c.annule();
  c.annule();
  ok("taken back, the same turns", r1(temps(c, E)) === r1(T));
  ok("nothing moved, nothing said", ecarts(E, T, T).length === 0 && ecarts(E, T, T, true).length === E.length);
  const F = ecarts([[A, B]], [2], [null])[0];
  ok("a way that closes is said", /2\.0 \u2192 no way/.test(F.text) && F.change > 0, F.text);
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
