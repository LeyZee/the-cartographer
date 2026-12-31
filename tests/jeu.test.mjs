// jeu.test.mjs - what the map hands to the game is what it shows : the ground under the roads, the thread of a road, bare walls, towns in ruins.     node tests/jeu.test.mjs
import { charge } from "../server/charger.mjs";
import { Carte, filDeRoute, solDuJeu } from "../app/noyau.js";
import { enRuine } from "../app/regions.js";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  { sc, b } = await charge("example"),
  neuve = () =>
    new Carte(structuredClone(sc), {
      ...b,
      sols: b.sols.slice(),
      relief: b.relief.slice(),
      classes: b.classes.slice(),
      routes: b.routes.slice(),
    });
const c = neuve(),
  N = sc.noms_sols,
  S = c.C.S,
  R = c.C.R,
  S0 = S.a.slice(),
  t0 = performance.now(),
  J = solDuJeu(c),
  ms = performance.now() - t0,
  terre = new Set([0, 1, 2, 3].map((k) => N["mud_dry" + k])),
  sous = (a) => {
    let n = 0;
    for (let i = 0; i < a.length; i++) {
      const x = (((i % S.w) + 0.5) * c.LX) / S.w,
        z = c.LZ - ((Math.floor(i / S.w) + 0.5) * c.LZ) / S.h;
      if (terre.has(a[i]) && c.val("R", x, z) && !c.villes.some((v) => Math.hypot(v.x - x, v.z - z) < 2.1)) n++;
    }
    return n;
  };
ok(
  "the earth painted under the roads is not sent to the game, which draws its own path",
  sous(S.a) > 200 && sous(J) < 0.05 * sous(S.a),
  `${sous(S.a)} dots on the map, ${sous(J)} in the game`,
);
ok(
  "the map keeps its own ground",
  S.a.every((v, i) => v === S0[i]),
);
ok("quick", ms < 900, `${ms | 0} ms`);
{
  const [x, y, X, Y] = [Math.floor(S.w * 0.3), Math.floor(S.h * 0.3), Math.floor(S.w * 0.6), Math.floor(S.h * 0.55)],
    p = solDuJeu(c, [x, y, X, Y]);
  let d = 0;
  for (let j = y; j < Y; j++) for (let i = x; i < X; i++) if (p[(j - y) * (X - x) + i - x] !== J[j * S.w + i]) d++;
  ok("a corner of the map gives the same ground as the whole", d < 6, `${d} dots`);
}
const F = filDeRoute(c);
{
  let n = 0,
    r = 0,
    hors = 0,
    gros = 0;
  for (let i = 0; i < F.length; i++) {
    if (F[i]) r++;
    if (!!F[i] !== !!R.a[i]) hors++;
    if (F[i] === 2) {
      n++;
      if (F[i + 1] === 2 && F[i + R.w] === 2 && F[i + R.w + 1] === 2) gros++;
    }
  }
  ok(
    "the thread runs in the middle of the road, one dot wide",
    !hors && n > 50 && n < 0.5 * r && gros < 0.03 * n,
    `${n} dots for ${r} of road, ${gros} thick`,
  );
}
{
  const a = neuve(),
    x = c.LX / 2,
    z = c.LZ / 2,
    H = a.C.H;
  a.C.R.a.fill(0);
  a.C.S.a.fill(N.grass_dry0);
  for (let j = 0; j < H.h; j++) for (let i = 0; i < H.w; i++) H.a[j * H.w + i] = ((i + 0.5) / H.w) * c.LX > x ? 6 : 1;
  const q = solDuJeu(a),
    nom = (X, Z) =>
      Object.keys(N).find(
        (k) => N[k] === q[Math.floor(((c.LZ - Z) / c.LZ) * S.h) * S.w + Math.floor((X / c.LX) * S.w)],
      );
  ok(
    "no grass on a wall, and grass on the flat",
    /^scree_mountain/.test(nom(x, z)) && nom(x + 3, z) === "grass_dry0",
    `${nom(x, z)}, ${nom(x + 3, z)}`,
  );
}
{
  const v = c.villes[0],
    a = {
      villes: c.villes,
      regions: [
        { id: 1, town: v.en, owner: "Ruins" },
        { id: 2, town: c.villes[1]?.nom, owner: "Bretonnia" },
      ],
    };
  ok("a town nobody holds is shown in ruins", [...enRuine(a)].join() === v.nom);
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
