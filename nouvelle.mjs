// nouvelle.mjs - an empty map, ready to be drawn on : bare land, an island or the open sea. The grounds, mountains, trees and houses are borrowed from a map that is already there.
//   node nouvelle.mjs <name> <hexes wide> <hexes high> <land|island|sea|heights> [the map whose grounds and models are used, "example" by default] [title] [picture of heights] [height of its summit] [sea, % of the picture]
// "heights" : the relief comes from a picture, the real Earth or a drawing. What is under the sea of the picture is sea ; steep land is bare rock and closed to armies.
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { exemple } from "./charger.mjs";
import { bruit, hasard, lisse } from "./app/noyau.js";
import { ICI } from "./charger.mjs";
import { litHauteurs, pose } from "./hauteurs.mjs";
const [nom, L_, H_, depart = "land", modele = "example", titre = "", image = "", sommet_ = "6", mer_ = "0"] =
    process.argv.slice(2),
  CARTES = process.env.CARTOGRAPHE_CARTES || join(ICI, "maps"),
  W = +L_,
  H = +H_,
  D = join(CARTES, nom || "", "base");
if (
  !/^[a-z0-9][a-z0-9-]*$/i.test(nom || "") ||
  ![W, H].every((v) => Number.isInteger(v) && v >= 40 && v <= 400) ||
  !["land", "island", "sea", "heights"].includes(depart) ||
  (depart === "heights" && !(image && +sommet_ >= 1 && +sommet_ <= 14 && +mer_ >= 0 && +mer_ <= 90))
) {
  console.log(
    "node nouvelle.mjs <name> <40 to 400 hexes wide> <40 to 400 high> <land|island|sea|heights> [map] [title] [picture] [summit, 1 to 14] [sea, 0 to 90 %]",
  );
  process.exit(1);
}
if (existsSync(D)) {
  console.log("A map with this name already exists");
  process.exit(1);
}
if (modele === "example") await exemple(CARTES);
const M = join(CARTES, modele, "base"),
  m = JSON.parse(await readFile(join(M, "scene.json"), "utf8"));
if (m.royaume) {
  console.log("A whole kingdom has no mountains nor trees to lend: choose another map");
  process.exit(1);
}
const UX = 0.666325,
  UZ = (UX * 2) / Math.sqrt(3),
  LX = W * UX,
  LZ = H * UZ,
  RW = Math.round(LX * 8),
  RH = Math.round(LZ * 8),
  relief = new Float32Array(RW * RH),
  g = hasard(nom),
  dx = g() * 900,
  dz = g() * 900,
  br = (x, z, q) => bruit(x + dx, z + dz, q),
  NIV = 0.5; // every name gives other ground
/** how far inside the land : below 0 the sea. The coast is broken by three sizes of noise, never a circle */
const terre =
  depart === "land"
    ? () => 9
    : depart === "sea"
      ? () => -9
      : (x, z) => {
          const t = Math.min(LX, LZ),
            a = (x / LX - 0.5) * 2,
            b = (z / LZ - 0.5) * 2;
          return (
            (0.7 -
              Math.hypot(a, b) +
              0.3 * br((x / t) * 5.5, (z / t) * 5.5, 81) +
              0.13 * br((x / t) * 14, (z / t) * 14, 82)) *
              t *
              0.5 +
            0.55 * br(x / 1.6, z / 1.6, 83) +
            Math.min(0, Math.min(x, z, LX - x, LZ - z) - 3) * 9
          );
        };
const doux = (x, z) =>
  0.95 + 0.3 * br(x / 11, z / 11, 1) + 0.13 * br(x / 4.5, z / 4.5, 2) + 0.03 * br(x / 1.4, z / 1.4, 3);
for (let j = 0; j < RH; j++)
  for (let i = 0; i < RW; i++) {
    const x = ((i + 0.5) / RW) * LX,
      z = LZ - ((j + 0.5) / RH) * LZ,
      t = terre(x, z);
    relief[j * RW + i] =
      t < 0
        ? Math.max(0.02, NIV - 0.04 - 0.44 * lisse(-t / 2.4))
        : NIV + 0.05 + (doux(x, z) - NIV - 0.05) * lisse(t / 4);
  }
const S = m.noms_sols,
  sol = (l, k) => {
    for (const n of l) for (const q of [n + k, n + 0, n]) if (S[q] != null) return S[q];
    return Object.values(S)[0];
  },
  SW = W * 8,
  SH = H * 8,
  tapis = new Uint8Array(SW * SH),
  CW = W * 4,
  CH = H * 4,
  C = m.classes,
  classes = new Uint8Array(CW * CH);
const U = {
  sable: [0, 1].map((k) => sol(["sand_rocky", "sand_tropical", "mud_dry"], k)),
  herbe: [0, 1].map((k) => sol(["grass_wet", "grass_dry"], k)),
  fleurs: [0, 1].map((k) => sol(["grass_flowers", "grass_wet"], k)),
  sec: [0, 1].map((k) => sol(["grass_dry", "grass_wet"], k)),
};
for (let j = 0; j < SH; j++)
  for (let i = 0; i < SW; i++) {
    const x = ((i + 0.5) / SW) * LX,
      z = LZ - ((j + 0.5) / SH) * LZ,
      t = terre(x, z) + 0.25 * br(x * 1.7, z * 1.7, 34),
      a = br(x / 5, z / 5, 41) + 0.4 * br(x / 1.7, z / 1.7, 42);
    tapis[j * SW + i] = (t < 0.7 ? U.sable : a > 0.5 ? U.fleurs : a < -0.62 ? U.sec : U.herbe)[
      ((i >> 4) + (j >> 4)) & 1
    ];
  }
for (let j = 0; j < CH; j++)
  for (let i = 0; i < CW; i++)
    classes[j * CW + i] = terre(((i + 0.5) / CW) * LX, LZ - ((j + 0.5) / CH) * LZ) < 0 ? C.mer : C.prairie;
let mers = depart !== "land",
  bilan = "";
if (depart === "heights")
  try {
    const I = await litHauteurs(image),
      h = pose(I, LX, LZ, RW, RH);
    let bas = 1 / 0,
      cime = -1 / 0,
      trous = 0;
    for (const v of h)
      if (v === v) {
        if (v < bas) bas = v;
        if (v > cime) cime = v;
      } else trous++;
    if (!(cime > bas)) throw Error("This picture of heights is flat: there is no relief in it");
    /* measured in metres, the sea is at 0 ; on a drawing it is a share of the greys. A place nobody measured is sea when the map has one */
    const z0 = +mer_ > 0 ? bas + ((cime - bas) * mer_) / 100 : I.metres && bas < 1 ? 0.5 : bas - 1e-6,
      eau = Float32Array.from(h, (v) => (v === v ? (v < z0 ? 1 : 0) : +mer_ > 0 || (I.metres && bas < 1) ? 1 : 0));
    let n = 0;
    for (const v of eau) n += v;
    mers = n > 0;
    if (cime <= z0) throw Error("All of this land would be under the sea");
    const flou = (a, r) => {
      const t = new Float32Array(a.length);
      for (const [L, N, p, q] of [
        [RW, RH, 1, RW],
        [RH, RW, RW, 1],
      ]) {
        for (let l = 0; l < N; l++) {
          let s = 0;
          const at = (i) => a[l * q + Math.min(L - 1, Math.max(0, i)) * p];
          for (let i = -r; i <= r; i++) s += at(i);
          for (let i = 0; i < L; i++) {
            t[l * q + i * p] = s / (2 * r + 1);
            s += at(i + r + 1) - at(i - r);
          }
        }
        a = t.slice();
      }
      return a;
    };
    const large = flou(eau, 14),
      k = +sommet_ / (cime - z0);
    for (let i = 0; i < relief.length; i++)
      relief[i] = eau[i]
        ? Math.max(0.02, NIV - 0.04 - 0.46 * lisse((large[i] - 0.45) / 0.55))
        : NIV + 0.07 + Math.max(0, (h[i] === h[i] ? h[i] : z0) - z0) * k;
    const doux2 = flou(relief, 2),
      pente = (x, z) => {
        const i = Math.min(RW - 3, Math.max(2, ((x * RW) / LX) | 0)),
          j = Math.min(RH - 3, Math.max(2, (((LZ - z) * RH) / LZ) | 0)),
          q = j * RW + i;
        return Math.hypot(doux2[q + 2] - doux2[q - 2], doux2[q + 2 * RW] - doux2[q - 2 * RW]) * 2;
      },
      mouille = (x, z) =>
        eau[
          Math.min(RH - 1, Math.max(0, (((LZ - z) * RH) / LZ) | 0)) * RW +
            Math.min(RW - 1, Math.max(0, ((x * RW) / LX) | 0))
        ] > 0,
      G = {
        roc: [0, 1].map((k) => sol(["scree_mountain", "grass_dry"], k)),
        pierre: [0, 1].map((k) => sol(["scree_flowers", "grass_dry"], k)),
      };
    let clos = 0,
      terres = 0;
    for (let j = 0; j < SH; j++)
      for (let i = 0; i < SW; i++) {
        const x = ((i + 0.5) / SW) * LX,
          z = LZ - ((j + 0.5) / SH) * LZ,
          a = br(x / 5, z / 5, 41) + 0.4 * br(x / 1.7, z / 1.7, 42),
          p = pente(x, z) + 0.1 * a,
          l = large[Math.min(RH - 1, (((LZ - z) * RH) / LZ) | 0) * RW + Math.min(RW - 1, ((x * RW) / LX) | 0)];
        tapis[j * SW + i] = (
          mouille(x, z) || (l > 0.33 && p < 0.6)
            ? U.sable
            : p > 0.85
              ? G.roc
              : p > 0.58
                ? G.pierre
                : p > 0.36 || a < -0.62
                  ? U.sec
                  : a > 0.5
                    ? U.fleurs
                    : U.herbe
        )[((i >> 4) + (j >> 4)) & 1];
      }
    for (let j = 0; j < CH; j++)
      for (let i = 0; i < CW; i++) {
        const x = ((i + 0.5) / CW) * LX,
          z = LZ - ((j + 0.5) / CH) * LZ,
          m = mouille(x, z),
          raide = !m && pente(x, z) > 1;
        classes[j * CW + i] = m ? C.mer : raide ? C.montagne : C.prairie;
        if (!m) {
          terres++;
          clos += raide;
        }
      }
    bilan = `, ${I.w} x ${I.h} points read, ${Math.round(bas)} to ${Math.round(cime)}${I.metres ? " m" : ""}, ${Math.round((100 * n) / eau.length)} % sea, ${Math.round((100 * clos) / Math.max(1, terres))} % of the land too steep for armies${trous ? `, ${Math.round((100 * trous) / h.length)} % never measured` : ""}`;
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
const garde = Object.fromEntries(
  ["sols", "noms_sols", "classes", "matieres", "modeles", "couches", "neige", "prefabs", "route"]
    .filter((k) => m[k] != null)
    .map((k) => [k, m[k]]),
);
const sc = {
  nom,
  ...(titre ? { titre: titre.slice(0, 60) } : {}),
  source: "new",
  hex: [W, H],
  origine_hex: [0, 0],
  origine: [0, 0],
  u: [LX, LZ],
  UX,
  UZ,
  relief: [RW, RH],
  ...garde,
  arbres: Object.fromEntries(Object.entries(m.arbres).map(([k, v]) => [k, { ...v, d: 0, n: 0 }])),
  instances: [],
  eau: [],
  villes: [],
  lieux: [],
  ...(!mers ? {} : { large: { nom: "The sea", y: NIV } }),
  cree: new Date().toISOString().slice(0, 16).replace("T", " "),
  modele,
};
await mkdir(D, { recursive: true });
for (const f of ["sommets.bin", "indices.bin", "textures.bin", "teintes.bin"])
  if (existsSync(join(M, f))) await copyFile(join(M, f), join(D, f));
for (let i = 0; i < (m.roches || 0); i++)
  for (const q of "cn") await copyFile(join(M, `roche-${i}-${q}.png`), join(D, `roche-${i}-${q}.png`));
const o = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
for (const [f, d] of Object.entries({
  "relief.bin": o(relief),
  "sols.bin": tapis,
  "classes.bin": classes,
  "routes.bin": new Uint8Array(CW * CH),
  "arbres.bin": Buffer.alloc(0),
  "scene.json": JSON.stringify(sc),
}))
  await writeFile(join(D, f), d); // the scene comes last : without it the map does not exist
console.log(`${nom}: ${W} x ${H} hexes, ${depart}${bilan}`);
