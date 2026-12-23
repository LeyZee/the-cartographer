// fils.test.mjs - drawn roads read hex by hex : one hex wide, joined, no triangle.     node tests/fils.test.mjs
import { fil, grille, reseau } from "../app/fils.js";
import { HEX_U } from "../app/noyau.js";
import { hasard } from "../app/noyau.js";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    if (!v || !/^#/.test(n)) console.log(v ? "  ok  " : "FAILED", n, d);
  },
  W = 60,
  H = 50,
  UX = 0.666325,
  UZ = (UX * 2) / Math.sqrt(3),
  G = grille(W, H),
  hex = (x, z) => {
    const c = Math.floor(x / UX),
      r = Math.floor(H - z / UZ + (c & 1 ? 0.5 : 0));
    return c < 0 || r < 0 || c >= W || r >= H ? null : r * W + c;
  },
  lieu = (c, r) => [(c + 0.5) * UX, (H - r - (c & 1 ? 0 : 0.5)) * UZ],
  libre = () => true,
  non = () => false;
ok(
  "a hex finds itself",
  [...Array(W * H).keys()].every((k) => hex(...lieu(k % W, (k / W) | 0)) === k),
);
ok(
  "neighbours are one step away",
  G.vois(20 * W + 21).every((k) => {
    const [a, b] = lieu(21, 20),
      [x, z] = lieu(k % W, (k / W) | 0);
    return Math.abs(Math.hypot(a - x, b - z) - UZ) < 0.02;
  }),
);
const g = hasard("roads"),
  courbe = (n) => {
    let x = 4 + g() * 32,
      z = 4 + g() * 30,
      a = g() * 6.28;
    const P = [[x, z]];
    for (let i = 0; i < n; i++) {
      a += (g() - 0.5) * 0.7;
      x += 0.5 * Math.cos(a);
      z += 0.5 * Math.sin(a);
      if (x < 2 || z < 2 || x > W * UX - 2 || z > H * UZ - 2) break;
      P.push([x, z]);
    }
    return P;
  };
for (let i = 0; i < 400; i++) {
  const P = courbe(40);
  if (P.length < 8) continue;
  const l = fil(G, W, hex, P),
    S = new Set(l);
  ok(
    "#thread",
    l.every((k, j) => !j || G.vois(k).includes(l[j - 1])) &&
      !G.triangles(S).length &&
      l.every((k, j) => G.dans(k, S).length <= 2 && l[0] === hex(...P[0])),
  );
}
ok("400 lines are clean threads", !rates);
let tri = 0,
  coupes = 0,
  loin = 0,
  n = 0;
for (let i = 0; i < 400; i++) {
  const A = courbe(50),
    reste = new Set(fil(G, W, hex, A));
  if (reste.size < 15) continue;
  const m = A[A.length >> 1],
    a = g() * 6.28,
    B = Array.from({ length: 20 }, (_, k) => [m[0] + 0.5 * k * Math.cos(a), m[1] + 0.5 * k * Math.sin(a)]).filter(
      ([x, z]) => x > 2 && z > 2 && x < W * UX - 2 && z < H * UZ - 2,
    );
  if (B.length < 8) continue;
  n++;
  const r = reseau({ W, H, reste, lignes: [B], hex, ouverte: libre, pont: non });
  tri += r.triangles.length;
  if (r.coupe || G.morceaux(r.S).length > 1) coupes++;
  const f = hex(...B.at(-1));
  if (!r.S.has(f) && !G.dans(f, r.S).length) loin++;
  if (r.triangles.length && process.argv[2] === "see") {
    const T = new Set(r.triangles.flat()),
      k = r.triangles[0][0],
      c0 = k % W,
      r0 = (k / W) | 0;
    for (let y = -6; y < 7; y++)
      console.log(
        Array.from({ length: 15 }, (_, x) => {
          const q = (r0 + y) * W + c0 + x - 7;
          return T.has(q) ? "T" : r.S.has(q) ? (reste.has(q) ? "o" : "n") : reste.has(q) ? "-" : ".";
        }).join(" "),
        c0 & 1 ? "odd" : "even",
      );
    console.log(
      "triangle",
      r.triangles[0].map((k) => [k % W, (k / W) | 0, reste.has(k) ? "old" : "new", G.dans(k, r.S).length]),
    );
  }
}
ok("roads that branch off stay in one piece", !coupes && n > 200, `${n} crossroads, ${coupes} cut`);
ok("and leave no triangle", !tri, tri + " triangles");
ok("their far end is where it was drawn", !loin, loin + " lost");
{
  const reste = new Set(fil(G, W, hex, [lieu(5, 20), lieu(50, 20)])),
    a = lieu(20, 23),
    b = lieu(20, 40),
    r = reseau({ W, H, reste, lignes: [[lieu(20, 22), a, b]], hex, ouverte: libre, pont: non });
  ok("an end just short of its road is joined", G.morceaux(r.S).length === 1 && !r.triangles.length);
}
{
  const reste = new Set(fil(G, W, hex, [lieu(5, 20), lieu(50, 20)])),
    r = reseau({ W, H, reste, lignes: [[lieu(5, 30), lieu(50, 30)]], hex, ouverte: libre, pont: non });
  ok("two roads apart stay apart", G.morceaux(r.S).length === 2 && [...reste].every((k) => r.S.has(k)));
}
ok("hex size agrees with the map", Math.abs(HEX_U - Math.sqrt(UX * UZ)) < 0.01);
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
