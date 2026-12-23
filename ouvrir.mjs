// ouvrir.mjs - opens a project made with CAIME (map.hex) or Terry (.terry, .layer, .tif) as a map of this tool. The project is only read : what is drawn here never goes back into it.
//   node ouvrir.mjs --see <file or folder>                       what the project holds, as JSON, with a small picture
//   node ouvrir.mjs <name> <look> <column,row,width,height | all> <file or folder> [second file or folder]
// Its hexes and its ground are often in two places : give both. "look" is the map whose grounds, trees and houses are borrowed.
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { exemple, ICI } from "./charger.mjs";
import { bruit, hasard, lisse } from "./app/noyau.js";
import { litBois, litHex, litTerry, trouve } from "./projet.mjs";
const UX = 0.666325,
  UZ = (UX * 2) / Math.sqrt(3),
  MAX = 480,
  dit = (m) => {
    console.log(m);
    process.exit(1);
  },
  A = process.argv.slice(2),
  voir = A[0] === "--see";
if (A.length < (voir ? 2 : 4))
  dit("node ouvrir.mjs <name> <look> <column,row,width,height | all> <file or folder> [second file or folder]");
const F = {};
try {
  for (const c of A.slice(voir ? 1 : 3)) {
    const t = await trouve(c);
    F.hex ??= t.hex;
    F.terry ??= t.terry;
  }
} catch (e) {
  dit(e.message);
}
/** a map.hex and a Terry project of one map bear the same folder name, in two places of the kit */
if (F.hex && !F.terry) {
  const n = basename(dirname(F.hex)),
    q = join(dirname(F.hex), "../../../terrain/campaigns", n, n + ".terry");
  if (existsSync(q)) F.terry = q;
} else if (F.terry && !F.hex) {
  const q = join(dirname(F.terry), "../../../EmpireDesignData/campaign_maps", basename(dirname(F.terry)), "map.hex");
  if (existsSync(q)) F.hex = q;
}
let h = null,
  y = null;
try {
  h = F.hex ? litHex(await readFile(F.hex)) : null;
} catch (e) {
  dit(`${basename(F.hex)}: ${e.message}`);
}
const notes = [];
const NOMS = h ? [...h.solsTerre, ...h.solsMer] : [],
  BOIS = (n) => /forest|jungle|wood/.test(n),
  genreDe = (n) =>
    /sea|ocean|lake|river/.test(n)
      ? "mer"
      : /hill/.test(n) && BOIS(n)
        ? "collines_boisees"
        : /dense|jungle/.test(n)
          ? "foret_dense"
          : BOIS(n)
            ? "bois"
            : /marsh|swamp/.test(n)
              ? "marais"
              : /mountain/.test(n)
                ? "montagne"
                : /hill/.test(n)
                  ? "collines"
                  : /plain/.test(n)
                    ? "plaine"
                    : "prairie",
  GEN = NOMS.map(genreDe);
/** the class of a hex of the project */
const classeDe = (i) => {
  const s = GEN[h.sol[i]] || "prairie";
  if (h.genre[i] === 1) return "mer";
  if (h.riviere[i]) return h.ferme[i] ? "riviere_infranchissable" : "riviere";
  if (h.ferme[i])
    return s === "foret_dense"
      ? "foret_infranchissable"
      : s === "bois" || s === "collines_boisees"
        ? "bois_infranchissable"
        : "infranchissable";
  return s === "mer" ? "prairie" : s;
};
if (voir) {
  if (F.terry && !h) y = await litTerry(F.terry);
  const W = h ? h.W : y.haut ? Math.round(y.haut.w / 8) : 0,
    H = h ? h.H : y.haut ? Math.floor(y.haut.h / 8) : 0,
    k = Math.max(1, Math.ceil(Math.max(W, H) / 300)),
    w = Math.ceil(W / k),
    g = Math.ceil(H / k),
    C = {
      mer: "m",
      riviere: "r",
      riviere_infranchissable: "r",
      infranchissable: "i",
      montagne: "i",
      foret_infranchissable: "f",
      bois_infranchissable: "f",
      foret_dense: "f",
      bois: "f",
      collines_boisees: "f",
    };
  let v = "";
  if (h)
    for (let j = 0; j < g; j++)
      for (let i = 0; i < w; i++) {
        const q = (H - 1 - Math.min(H - 1, j * k)) * W + Math.min(W - 1, i * k);
        v += h.place[q] === 0 ? "v" : h.route[q] ? "t" : C[classeDe(q)] || "p";
      }
  console.log(
    JSON.stringify({
      hexes: [W, H],
      hex: F.hex || null,
      terry: F.terry || null,
      title: h?.carte || y?.nom,
      towns: h ? new Set(h.region.filter((r, i) => h.place[i] === 0)).size : 0,
      whole: W <= MAX && H <= MAX,
      max: MAX,
      picture: { w, h: g, cells: v },
    }),
  );
  process.exit(0);
}
const [nom, modele, cadre] = A,
  CARTES = process.env.CARTOGRAPHE_CARTES || join(ICI, "maps"),
  D = join(CARTES, nom, "base");
if (!/^[a-z0-9][a-z0-9-]*$/i.test(nom)) dit("A map name uses letters, digits and dashes");
if (existsSync(D)) dit("A map with this name already exists");
if (modele === "example") await exemple(CARTES);
const Mo = join(CARTES, modele, "base"),
  m = JSON.parse(
    await readFile(join(Mo, "scene.json"), "utf8").catch(() =>
      dit("There is no map called " + modele + " to take the grounds and models from"),
    ),
  );
if (m.royaume) dit("A whole kingdom has no mountains nor trees to lend: choose another map");
if (F.terry) {
  try {
    y = await litTerry(F.terry);
  } catch (e) {
    notes.push("The Terry project could not be read: " + e.message);
  }
  if (y) {
    notes.push(...y.notes);
    if (h && y.haut && Math.abs(y.haut.w / y.haut.h - h.W / (h.H + 0.5)) > 0.02)
      dit(`The ground of the Terry project (${y.haut.w} x ${y.haut.h}) is not that of these hexes (${h.W} x ${h.H})`);
  }
}
if (!h && !y?.haut) dit("This project has no hexes and no painted ground");
const GW = h ? h.W : Math.round(y.haut.w / 8),
  GH = h ? h.H : Math.floor(y.haut.h / 8);
let [c0, r0, W, H] = cadre === "all" ? [0, 0, GW, GH] : cadre.split(",").map(Number);
if (![c0, r0, W, H].every(Number.isInteger)) dit("The frame is column,row,width,height, in whole hexes");
c0 -= c0 & 1; // an even column first : odd ones stand half a hex higher
if (W < 40 || H < 40 || W > MAX || H > MAX)
  dit(`A frame of 40 to ${MAX} hexes each way is needed: this project has ${GW} x ${GH}`);
if (c0 < 0 || r0 < 0 || c0 + W > GW || r0 + H > GH) dit(`This frame goes beyond the project, ${GW} x ${GH} hexes`);
const LX = W * UX,
  LZ = H * UZ,
  B0 = GH - r0 - H,
  X0 = c0 * UX,
  Z0 = B0 * UZ,
  g = hasard(nom),
  C = m.classes,
  S = m.noms_sols; // B0 : the row of the project, from the south, that is the first of the frame
const hexDe = (x, z) => {
    const c = Math.min(W - 1, Math.max(0, (x / UX) | 0)),
      r = Math.min(GH - 1, Math.max(0, Math.floor(z / UZ - 0.5 * (c & 1)) + B0));
    return r * GW + c + c0;
  },
  milieu = (i) => {
    const c = i % GW,
      r = (i / GW) | 0;
    return [(c + 0.5) * UX - X0, (r + 0.5 + 0.5 * (c & 1)) * UZ - Z0];
  };
const lit = (t, x, z, k) => {
    const a = (((x + X0) / UX) * t.w) / GW - 0.5,
      b = t.h - ((z + Z0) / UZ) * k - 0.5,
      i = Math.min(t.w - 1, Math.max(0, a)),
      j = Math.min(t.h - 1, Math.max(0, b)),
      i0 = i | 0,
      j0 = j | 0,
      i1 = Math.min(t.w - 1, i0 + 1),
      j1 = Math.min(t.h - 1, j0 + 1),
      u = i - i0,
      v = j - j0;
    return (
      (t.a[j0 * t.w + i0] * (1 - u) + t.a[j0 * t.w + i1] * u) * (1 - v) +
      (t.a[j1 * t.w + i0] * (1 - u) + t.a[j1 * t.w + i1] * u) * v
    );
  },
  point = (t, x, z, k) =>
    t.a[
      Math.min(t.h - 1, Math.max(0, Math.floor(t.h - ((z + Z0) / UZ) * k))) * t.w +
        Math.min(t.w - 1, Math.max(0, Math.floor((((x + X0) / UX) * t.w) / GW)))
    ];
// ---- the hexes
const CLN = h ? Array.from({ length: GW * GH }, (_, i) => classeDe(i)) : null,
  CW = W * 4,
  CH = H * 4,
  classes = new Uint8Array(CW * CH),
  aMer =
    h &&
    CLN.some(
      (n, i) => n === "mer" && i % GW >= c0 && i % GW < c0 + W && ((i / GW) | 0) >= B0 && ((i / GW) | 0) < B0 + H,
    );
/** the names of the grounds in the numbers Terry paints with : the first number of each, and how many follow */
const JEU = {
    grass_dry: [42, 4],
    grass_flowers: [46, 4],
    grass_tundra: [50, 4],
    grass_wet: [54, 4],
    marsh: [65, 4],
    mud_dry: [73, 4],
    mud_wet: [84, 4],
    sand_rocky: [94, 4],
    sand_tropical: [98, 4],
    scree_flowers: [106, 4],
    scree_mountain: [110, 4],
    scree_sandy: [114, 4],
    snow: [122, 4],
    underlay_forest: [126, 2],
    underlay_forest_flowers: [128, 2],
    wasteland_badlands: [136, 4],
    wasteland_chaos: [140, 4],
  },
  PEINT = new Map();
for (const [n, [d, k]] of Object.entries(JEU))
  for (let i = 0; i < k; i++) {
    const v = S[n + i] ?? S[n + 0];
    if (v != null) PEINT.set(d + i, { v, n });
  }
for (let j = 0; j < CH; j++)
  for (let i = 0; i < CW; i++) {
    const x = ((i + 0.5) / 4) * UX,
      z = LZ - ((j + 0.5) / 4) * UZ;
    let n = "prairie";
    if (h) n = CLN[hexDe(x, z)];
    else {
      const p = y.sols && PEINT.get(point(y.sols, x, z, 8))?.n;
      n = /forest/.test(p) ? "bois" : /marsh/.test(p) ? "marais" : /mountain|snow/.test(p) ? "montagne" : "prairie";
    }
    classes[j * CW + i] = C[n] ?? C.prairie;
  }
const classeEn = (x, z) =>
  classes[
    Math.min(CH - 1, Math.max(0, (((LZ - z) / UZ) * 4) | 0)) * CW + Math.min(CW - 1, Math.max(0, ((x / UX) * 4) | 0))
  ];
// ---- the ground : the painted one, or one drawn from the kinds of hexes
const RW = Math.round(LX * 8),
  RH = Math.round(LZ * 8),
  relief = new Float32Array(RW * RH),
  NIV = y?.haut ? 0 : 0.5,
  dx = g() * 900,
  dz = g() * 900,
  br = (x, z, q) => bruit(x + dx, z + dz, q);
if (y?.haut)
  for (let j = 0; j < RH; j++)
    for (let i = 0; i < RW; i++) {
      const x = ((i + 0.5) / RW) * LX,
        z = LZ - ((j + 0.5) / RH) * LZ,
        mer = h && classeEn(x, z) === C.mer;
      relief[j * RW + i] = mer ? Math.min(NIV - 0.04, y.fond ? lit(y.fond, x, z, 8) : NIV - 0.4) : lit(y.haut, x, z, 8);
    }
else {
  const roc = (x, z) => GEN[h.sol[hexDe(x, z)]] === "montagne";
  const E = {
      mer: 0.06,
      riviere: 0.62,
      riviere_infranchissable: 0.55,
      plaine: 0.85,
      prairie: 0.92,
      marais: 0.7,
      bois: 1,
      foret_dense: 1.1,
      collines: 1.5,
      collines_boisees: 1.5,
      montagne: 2.3,
      infranchissable: 2.6,
      foret_infranchissable: 1.3,
      bois_infranchissable: 1.3,
    },
    de = Object.fromEntries(Object.entries(E).map(([n, v]) => [C[n], v]));
  let a = Float32Array.from(classes, (v, i) =>
      v === C.infranchissable && !roc((((i % CW) + 0.5) / 4) * UX, LZ - ((((i / CW) | 0) + 0.5) / 4) * UZ)
        ? 0.95
        : (de[v] ?? 0.9),
    ),
    b = new Float32Array(a.length);
  for (let t = 0; t < 3; t++)
    for (const [n, l, p, q] of [
      [CH, CW, CW, 1],
      [CW, CH, 1, CW],
    ]) {
      const R = 3;
      for (let j = 0; j < n; j++) {
        let s = 0;
        const o = j * p,
          k = (i) => a[o + Math.min(l - 1, Math.max(0, i)) * q];
        for (let i = -R; i <= R; i++) s += k(i);
        for (let i = 0; i < l; i++) {
          b[o + i * q] = s / (2 * R + 1);
          s += k(i + R + 1) - k(i - R);
        }
      }
      [a, b] = [b, a];
    }
  const T = { w: CW, h: CH, a },
    l2 = (x, z) => {
      const i = Math.min(CW - 1.001, Math.max(0, (x / UX) * 4 - 0.5)),
        j = Math.min(CH - 1.001, Math.max(0, ((LZ - z) / UZ) * 4 - 0.5)),
        u = i % 1,
        v = j % 1,
        o = (j | 0) * CW + (i | 0);
      return (a[o] * (1 - u) + a[o + 1] * u) * (1 - v) + (a[o + CW] * (1 - u) + a[o + CW + 1] * u) * v;
    };
  for (let j = 0; j < RH; j++)
    for (let i = 0; i < RW; i++) {
      const x = ((i + 0.5) / RW) * LX,
        z = LZ - ((j + 0.5) / RH) * LZ,
        v = l2(x, z),
        c = classeEn(x, z);
      relief[j * RW + i] =
        c === C.mer
          ? Math.min(NIV - 0.04, v)
          : Math.max(
              NIV + 0.05,
              v + (0.09 * br(x / 4.5, z / 4.5, 2) + 0.03 * br(x / 1.4, z / 1.4, 3)) * lisse((v - NIV) * 3),
            );
    }
  notes.push("No painted ground: the relief is drawn from the kinds of hexes, as a first draft");
}
const haut = (x, z) => {
  const i = Math.min(RW - 1.001, Math.max(0, (x / LX) * RW - 0.5)),
    j = Math.min(RH - 1.001, Math.max(0, ((LZ - z) / LZ) * RH - 0.5)),
    u = i % 1,
    v = j % 1,
    o = (j | 0) * RW + (i | 0);
  return (relief[o] * (1 - u) + relief[o + 1] * u) * (1 - v) + (relief[o + RW] * (1 - u) + relief[o + RW + 1] * u) * v;
};
const SW = W * 8,
  SH = H * 8,
  tapis = new Uint8Array(SW * SH),
  sol = (...l) =>
    [0, 1].map((k) => {
      for (const n of l) for (const q of [n + k, n + 0]) if (S[q] != null) return S[q];
      return Object.values(S)[0];
    }),
  U = {
    mer: sol("sand_rocky", "sand_tropical"),
    roc: sol("scree_mountain", "scree_sandy", "mud_dry"),
    bois: sol("underlay_forest", "grass_wet"),
    marais: sol("marsh", "mud_wet"),
    fleurs: sol("grass_flowers", "grass_wet"),
    herbe: sol("grass_wet", "grass_dry"),
    sec: sol("grass_dry", "grass_wet"),
  },
  PAR = {};
for (const [k, l] of Object.entries({
  mer: ["mer", "lac"],
  roc: ["montagne", "infranchissable"],
  bois: ["bois", "foret_dense", "foret_infranchissable", "bois_infranchissable", "collines_boisees"],
  marais: ["marais"],
}))
  for (const n of l) PAR[C[n]] = U[k];
let etrange = 0;
for (let j = 0; j < SH; j++)
  for (let i = 0; i < SW; i++) {
    const x = ((i + 0.5) / 8) * UX,
      z = LZ - ((j + 0.5) / 8) * UZ,
      p = y?.sols && PEINT.get(point(y.sols, x, z, 8));
    if (p) {
      tapis[j * SW + i] = p.v;
      continue;
    }
    if (y?.sols) etrange++;
    const a = br(x / 5, z / 5, 41) + 0.4 * br(x / 1.7, z / 1.7, 42),
      X = x + 0.12 * br(x * 2, z * 2, 5),
      Z = z + 0.12 * br(x * 2, z * 2, 6),
      K = classeEn(X, Z),
      q = K === C.infranchissable && h && GEN[h.sol[hexDe(X, Z)]] !== "montagne" ? null : PAR[K];
    tapis[j * SW + i] = (q || (a > 0.5 ? U.fleurs : a < -0.6 ? U.sec : U.herbe))[((i >> 4) + (j >> 4)) & 1];
  }
if (etrange > SW * SH * 0.005)
  notes.push(
    `${Math.round((100 * etrange) / (SW * SH))} % of the ground is painted with something the map "${modele}" does not have: other grounds stand in`,
  );
// ---- roads, rivers and towns, from the hexes
const VOIS = [
    [
      [0, 1],
      [1, 0],
      [1, -1],
      [0, -1],
      [-1, -1],
      [-1, 0],
    ],
    [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
      [-1, 1],
    ],
  ],
  routes = new Uint8Array(CW * CH),
  dans = (i) => {
    const c = (i % GW) - c0,
      r = ((i / GW) | 0) - B0;
    return c >= 0 && r >= 0 && c < W && r < H;
  },
  voisins = (M, i) => {
    const o = [];
    for (let d = 0; d < 6; d++)
      if ((M[i] >> d) & 1) {
        const [a, b] = VOIS[(i % GW) & 1][d],
          c = (i % GW) + a,
          r = ((i / GW) | 0) + b,
          j = r * GW + c;
        if (c >= 0 && r >= 0 && c < GW && r < GH && (M[j] >> ((d + 3) % 6)) & 1) o.push(j);
      }
    return o;
  };
/** the lines of a network of hexes, from one fork or end to the next */
const fils = (M) => {
  const N = new Map(),
    o = [],
    vu = new Set();
  for (let i = 0; i < GW * GH; i++) if (M[i] && dans(i)) N.set(i, voisins(M, i).filter(dans));
  const proche = (a, b) => {
    let f = [a];
    const vu = new Set(f);
    for (let t = 0; t < 7 && f.length; t++) {
      const n = [];
      for (const p of f)
        for (const q of N.get(p))
          if (!(p === a && q === b) && !vu.has(q)) {
            if (q === b) return true;
            vu.add(q);
            n.push(q);
          }
      f = n;
    }
    return false;
  };
  for (const [a, v] of N)
    for (const b of [...v])
      if (a < b && proche(a, b)) {
        N.set(
          a,
          N.get(a).filter((q) => q !== b),
        );
        N.set(
          b,
          N.get(b).filter((q) => q !== a),
        );
      }
  for (const [a, v] of [...N])
    if (v.length === 1 && N.get(v[0]).length > 2) {
      N.set(
        v[0],
        N.get(v[0]).filter((q) => q !== a),
      );
      N.delete(a);
    }
  const droit = (a, b, c) => {
    const [p, q, r] = [a, b, c].map(milieu),
      u = [q[0] - p[0], q[1] - p[1]],
      w = [r[0] - q[0], r[1] - q[1]];
    return (u[0] * w[0] + u[1] * w[1]) / Math.hypot(...u) / Math.hypot(...w);
  };
  const cle = (a, b) => (a < b ? a + "," + b : b + "," + a),
    suit = (a, b) => {
      const l = [a, b];
      vu.add(cle(a, b));
      for (;;) {
        const c = N.get(b)
          .filter((q) => q !== a && !vu.has(cle(b, q)))
          .sort((p, q) => droit(a, b, q) - droit(a, b, p))[0];
        if (c == null || (N.get(b).length > 2 && droit(a, b, c) < 0.4)) break;
        vu.add(cle(b, c));
        l.push(c);
        [a, b] = [b, c];
      }
      return l;
    };
  for (const p of [1, 3, 0])
    for (const [i, v] of N)
      if (p === 1 ? v.length === 1 : p === 3 ? v.length > 2 : 1)
        for (const j of v) if (!vu.has(cle(i, j))) o.push(suit(i, j));
  return o;
};
const doux = (P, n = 2) => {
    for (let t = 0; t < n; t++) {
      const q = [P[0]];
      for (let i = 0; i + 1 < P.length; i++) {
        const [a, b] = [P[i], P[i + 1]];
        q.push(
          [a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25],
          [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75],
        );
      }
      q.push(P.at(-1));
      P = q;
    }
    return P;
  },
  pas = (P, d) => {
    const o = [P[0]];
    let r = d;
    for (let i = 0; i + 1 < P.length; i++) {
      let [a, b] = P[i];
      const [c, e] = P[i + 1];
      let l = Math.hypot(c - a, e - b);
      while (l >= r && l > 0) {
        a += ((c - a) * r) / l;
        b += ((e - b) * r) / l;
        o.push([a, b]);
        l -= r;
        r = d;
      }
      r -= l;
    }
    if (Math.hypot(o.at(-1)[0] - P.at(-1)[0], o.at(-1)[1] - P.at(-1)[1]) > d * 0.3) o.push(P.at(-1));
    return o;
  };
const eau = [],
  villes = [],
  inst = [];
let nr = 0;
if (h) {
  for (const l of fils(h.route)) {
    nr++;
    for (const [x, z] of pas(doux(l.map(milieu)), 0.08))
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++) {
          const a = (((x / UX) * 4) | 0) + i,
            b = ((((LZ - z) / UZ) * 4) | 0) + j;
          if (a < 0 || b < 0 || a >= CW || b >= CH) continue;
          if (Math.hypot(((a + 0.5) / 4) * UX - x, LZ - ((b + 0.5) / 4) * UZ - z) < 0.17) routes[b * CW + a] = 1;
        }
  }
  for (const l of fils(h.riviere)) {
    const P = pas(doux(l.map(milieu)), 0.22);
    if (P.length < 3) continue;
    const k = 0.5;
    let Y = P.map(
      ([x, z]) =>
        Math.min(
          ...[
            [0, 0],
            [k, 0],
            [-k, 0],
            [0, k],
            [0, -k],
          ].map((q) => haut(x + q[0], z + q[1])),
        ) + (y?.haut ? 0.1 : -0.02),
    );
    for (let t = 0; t < 12; t++)
      Y = Y.map((v, i) => (Y[Math.max(0, i - 1)] + v + Y[Math.min(Y.length - 1, i + 1)]) / 3);
    if (Y[0] < Y.at(-1)) {
      P.reverse();
      Y.reverse();
    }
    for (let t = 1; t < Y.length; t++) Y[t] = Math.min(Y[t], Y[t - 1]);
    const r = (v) => +v.toFixed(3);
    eau.push({
      nom: `River ${eau.length + 1}`,
      x: P.map((p) => r(p[0])),
      z: P.map((p) => r(p[1])),
      demi: P.map(() => 0.42),
      y: Y.map((v) => r(Math.max(NIV, v))),
    });
  }
  const simple = (n) => {
      const l = n.split(" "),
        k = l.length / 2;
      return Number.isInteger(k) && l.slice(0, k).join() === l.slice(k).join() ? l.slice(0, k).join(" ") : n;
    },
    pre = ((l) => {
      if (l.length < 2) return 0;
      const s = l[0].split("_");
      let k = 0;
      while (k < s.length - 1 && l.every((q) => q.split("_")[k] === s[k])) k++;
      return k;
    })([...new Set(h.terres)]),
    beau = (n) =>
      n
        .split("_")
        .slice(pre)
        .map((q) => q.charAt(0).toUpperCase() + q.slice(1))
        .join(" ") || n,
    P = new Map(),
    pf = Object.keys(m.prefabs || {}),
    petit = pf.find((p) => /minor|town/.test(p)) || pf[0];
  for (let i = 0; i < GW * GH; i++)
    if (h.place[i] === 0 && dans(i)) {
      const k = h.region[i];
      if (!P.has(k)) P.set(k, []);
      P.get(k).push(milieu(i));
    }
  for (const [k, l] of P) {
    const x = l.reduce((s, p) => s + p[0], 0) / l.length,
      z = l.reduce((s, p) => s + p[1], 0) / l.length,
      n = simple(beau(h.terres[k] || h.mers[k - h.terres.length] || "town_" + k));
    if (!petit || !m.modeles["ville:" + petit] || villes.some((v) => v.nom === n)) continue;
    villes.push({ nom: n, en: n, x: +x.toFixed(3), z: +z.toFixed(3), pays: n, rang: "mineure", prefab: petit });
    inst.push({
      id: "",
      m: "ville:" + petit,
      M: [1, 0, 0, 0, 1, 0, 0, 0, 1],
      p: [+x.toFixed(4), +haut(x, z).toFixed(4), +z.toFixed(4)],
      s: "ville",
      ville: n,
    });
  }
  if (P.size) notes.push("The hexes say where towns stand, not what they look like: each one is shown as a small town");
}
// ---- the objects of Terry that this map has the models of, and the woods
let absents = 0,
  cours = 0;
const manque = {};
for (const o of y?.objets || []) {
  const x = o.p[0] - X0,
    z = o.p[2] - Z0;
  if (!(x > 0 && z > 0 && x < LX && z < LZ)) continue;
  const q = m.modeles[o.m];
  if (!q) {
    if (/\/(river|sea|lake|water)[^/]*$/.test(o.m)) cours++;
    else {
      absents++;
      manque[o.m] = (manque[o.m] || 0) + 1;
    }
    continue;
  }
  inst.push({
    id: "",
    m: o.m,
    M: o.M.map((v) => +v.toFixed(5)),
    p: [+x.toFixed(4), +o.p[1].toFixed(4), +z.toFixed(4)],
    s: q.sorte === "mont" && o.drape ? "mont" : "objet",
  });
}
if (!y) {
  const L = Object.entries(m.modeles)
      .filter(([, v]) => v.sorte === "mont")
      .map(([k]) => k),
    mis = [];
  let n = 0;
  if (L.length)
    for (const R of [7.5, 5, 3.2, 2])
      for (let z = 1; z < LZ - 1; z += R * 0.8)
        for (let x = 1; x < LX - 1; x += R * 0.8) {
          const a = x + (g() - 0.5) * R * 0.7,
            b = z + (g() - 0.5) * R * 0.7,
            c_ = L[(g() * L.length) | 0],
            q = m.modeles[c_];
          if (
            mis.some((p) => Math.hypot(p[0] - a, p[1] - b) < (p[2] + R) * 0.62) ||
            !Array.from({ length: 12 }, (_, k) => k * 0.5236).every((t) =>
              [0.55, 0.95].every((f) => {
                const X = a + R * f * Math.cos(t),
                  Z = b + R * f * Math.sin(t);
                return (
                  X > 0.3 &&
                  Z > 0.3 &&
                  X < LX - 0.3 &&
                  Z < LZ - 0.3 &&
                  GEN[h.sol[hexDe(X, Z)]] === "montagne" &&
                  h.ferme[hexDe(X, Z)]
                );
              }),
            )
          )
            continue;
          mis.push([a, b, R]);
          const e = ((2 * R) / Math.max(q.hi[0] - q.lo[0], q.hi[2] - q.lo[2])) * (0.9 + 0.2 * g()),
            t = g() * 6.283,
            c = Math.cos(t) * e,
            s = Math.sin(t) * e;
          inst.push({
            id: "",
            m: c_,
            M: [c, 0, -s, 0, e, 0, s, 0, c].map((v) => +v.toFixed(5)),
            p: [+a.toFixed(4), 0, +b.toFixed(4)],
            s: "mont",
          });
          n++;
        }
  if (n) notes.push(`${n} mountains stand on the closed mountain hexes, to be placed again by hand`);
}
inst.forEach((i, k) => {
  i.id = "b" + k;
});
if (absents)
  notes.push(
    `${absents} object${absents > 1 ? "s have" : " has"} no model in the map "${modele}" and ${absents > 1 ? "are" : "is"} not shown: ${Object.entries(
      manque,
    )
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => `${k.split("/").at(-1).split(".")[0]} (${v})`)
      .join(", ")}${Object.keys(manque).length > 3 ? "…" : ""}`,
  );
if (cours) notes.push(`The water painted in Terry is drawn from the river hexes instead`);
const ES = Object.keys(m.arbres),
  semis = new Map(ES.map((e) => [e, []])),
  famille = (l) => l.filter((e) => semis.has(e)),
  PLAINE = famille([
    "tree_large_01",
    "tree_large_02",
    "tree_large_03",
    "tree_large_04",
    "tree_small_01",
    "tree_small_02",
  ]),
  PIN = famille(["tree_large_mtn_01", "tree_large_mtn_02", "tree_large_mtn_04", "tree_small_03"]),
  BUIS = famille(["shrubs_01", "shrubs_02", "shrubs_03", "shrubs_04"]),
  ESPECES = new Map();
if (y?.arbres?.palette) {
  const f = join(dirname(F.terry), "../../../db/campaign_tree_ids.xml"),
    t = existsSync(f) ? await readFile(f, "utf8") : "";
  const par = {};
  for (const [e] of t.matchAll(/<campaign_tree_ids [\s\S]*?<\/campaign_tree_ids>/g)) {
    const v = (k) => e.match(new RegExp(`<${k}>([^<]*)`))?.[1];
    (par[["colour_r", "colour_g", "colour_b"].map(v).join()] ??= []).push(v("tree_id"));
  }
  y.arbres.palette.forEach((c, i) => {
    if (i === 255) return;
    const l = par[c.join()] || [],
      n = l.join(" ");
    if (!t) return;
    ESPECES.set(
      i,
      /grass|rock/.test(n) || !n
        ? []
        : l.some((e) => semis.has(e))
          ? famille(l)
          : /shrub|bush/.test(n)
            ? BUIS
            : /mtn|snow|pine|spruce|_03/.test(n)
              ? PIN
              : PLAINE,
    );
  });
}
const foret = new Set(
  ["bois", "foret_dense", "foret_infranchissable", "bois_infranchissable", "collines_boisees"].map((n) => C[n]),
);
let na = 0;
const plante = (l, x, z) => {
  if (
    !l.length ||
    x <= 0 ||
    z <= 0 ||
    x >= LX ||
    z >= LZ ||
    routes[Math.min(CH - 1, (((LZ - z) / UZ) * 4) | 0) * CW + Math.min(CW - 1, ((x / UX) * 4) | 0)]
  )
    return;
  semis.get(l[(g() * l.length) | 0]).push(x, z, g() * 6.283, 0.45 * (0.85 + 0.3 * g()));
  na++;
};
if (y?.arbres && ESPECES.size) {
  for (let j = 0; j < H * 2; j++)
    for (let i = 0; i < W * 2; i++) {
      const x = ((i + g()) / 2) * UX,
        z = LZ - ((j + g()) / 2) * UZ,
        l = ESPECES.get(point(y.arbres, x, z, 2));
      if (l && g() < 0.218) plante(l, x, z);
    }
} else
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++)
      for (let k = 0; k < 2; k++) {
        const x = (i + g()) * UX,
          z = LZ - (j + g()) * UZ;
        if (foret.has(classeEn(x, z)) && g() < 0.62) plante(haut(x, z) > 1.7 ? PIN : PLAINE, x, z);
      }
const arbres = {},
  semes = [];
let d = 0;
for (const e of ES) {
  const l = semis.get(e);
  arbres[e] = { ...m.arbres[e], d, n: l.length / 4 };
  for (const v of l) semes.push(v);
  d += l.length / 4;
}
const garde = Object.fromEntries(
    ["sols", "noms_sols", "classes", "matieres", "modeles", "couches", "neige", "prefabs", "route"]
      .filter((k) => m[k] != null)
      .map((k) => [k, m[k]]),
  ),
  titre = h?.carte || y?.nom || nom,
  sc = {
    nom,
    source: "project",
    projet: { titre, hex: !!h, terry: !!y, cadre: [c0, r0, W, H], sur: [GW, GH], notes },
    hex: [W, H],
    origine_hex: [c0, r0],
    origine: [0, 0],
    u: [LX, LZ],
    UX,
    UZ,
    relief: [RW, RH],
    ...garde,
    arbres,
    instances: inst,
    eau,
    villes,
    lieux: [],
    ...(aMer ? { large: { nom: "The sea", y: NIV } } : {}),
    cree: new Date().toISOString().slice(0, 16).replace("T", " "),
    modele,
  };
await mkdir(D, { recursive: true });
for (const f of ["sommets.bin", "indices.bin", "textures.bin", "teintes.bin"])
  if (existsSync(join(Mo, f))) await copyFile(join(Mo, f), join(D, f));
for (let i = 0; i < (m.roches || 0); i++)
  for (const q of "cn") await copyFile(join(Mo, `roche-${i}-${q}.png`), join(D, `roche-${i}-${q}.png`));
const o = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
for (const [f, v] of Object.entries({
  "relief.bin": o(relief),
  "sols.bin": tapis,
  "classes.bin": classes,
  "routes.bin": routes,
  "arbres.bin": o(Float32Array.from(semes)),
  "scene.json": JSON.stringify(sc),
}))
  await writeFile(join(D, f), v); // the scene comes last : without it the map does not exist
console.log(
  JSON.stringify({
    hexes: [W, H],
    of: [GW, GH],
    towns: villes.length,
    roads: nr,
    rivers: eau.length,
    objects: inst.length - villes.length,
    trees: na,
    notes,
  }),
);
