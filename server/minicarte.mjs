// minicarte.mjs - the minimap of a map, written as pictures : bare for the game, which lays the colours of the owners by itself, and coloured for its menu.     node server/minicarte.mjs <map> [folder for the game] [folder of the maps]
import { existsSync, readFileSync } from "node:fs";
import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import { charge } from "./charger.mjs";
import { factions } from "./factions.mjs";
import { Carte } from "../app/noyau.js";
import { cadreDe, couleursDe, dessine, forcesDe } from "../app/minicarte.js";
import { USES, calque, change, lisPng, mets, pose, troue } from "./retouches.mjs";
const bloc = (t, d) => {
  const o = Buffer.alloc(12 + d.length);
  o.writeUInt32BE(d.length);
  o.write(t, 4, "latin1");
  d.copy(o, 8);
  o.writeUInt32BE(crc32(o.subarray(4, 8 + d.length)) >>> 0, 8 + d.length);
  return o;
};
export function png(im, w, h) {
  const T = Buffer.alloc(13),
    L = Buffer.alloc((w * 4 + 1) * h);
  T.writeUInt32BE(w);
  T.writeUInt32BE(h, 4);
  T[8] = 8;
  T[9] = 6;
  for (let y = 0; y < h; y++) L.set(im.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloc("IHDR", T),
    bloc("IDAT", deflateSync(L)),
    bloc("IEND", Buffer.alloc(0)),
  ]);
}
/** the size of a sheet : its long side near `long`, both sides multiples of `m`, which the pictures of the game ask for */
export const taille = (c, long, m = 4) => {
  const k = long / Math.max(c.LX, c.LZ);
  return [c.LX, c.LZ].map((v) => Math.max(m, Math.round((v * k) / m) * m));
};
/** draws the three pictures of a map (the coloured one stands close to its open land) into its export folder, and lays the two bare ones where the game's files are prepared */
export async function ecris(c, dossier, jeu, L = factions() || [], images = "") {
  const [w, h] = taille(c, 2816, 8),
    cadre = cadreDe(c),
    [a, b] = taille({ LX: cadre[2] - cadre[0], LZ: cadre[3] - cadre[1] }, 1600),
    forces = forcesDe(c),
    dessus = (u) => {
      const f = c.campagne?.art?.[u]?.image;
      if (!f) return null;
      if (!images || !existsSync(join(images, f)))
        throw Error(
          `the picture you brought for the ${u === "zoomed" ? "zoomed-out map" : "minimap"} is no longer in the folder of the map`,
        );
      return lisPng(readFileSync(join(images, f)));
    },
    deMini = dessus("minimap"),
    nu = png(dessine(c, w, h, { forces, dessus: dessus("zoomed") }), w, h),
    petit = png(dessine(c, w / 2, h / 2, { gras: 2, forces, dessus: deMini }), w / 2, h / 2);
  await mkdir(dossier, { recursive: true });
  await writeFile(join(dossier, "parchment-zoomed-out.png"), nu);
  await writeFile(join(dossier, "parchment-minimap.png"), petit);
  await writeFile(
    join(dossier, "minimap.png"),
    png(dessine(c, a, b, { couleurs: couleursDe(c, "owners", L), cadre, forces, dessus: deMini }), a, b),
  );
  if (jeu) {
    await mkdir(jeu, { recursive: true });
    for (const n of ["parchment-zoomed-out.png", "parchment-minimap.png"])
      await copyFile(join(dossier, n), join(jeu, n));
  }
  return [w, h];
}
/** the layers of our drawing for one picture of the game, to touch up in any painting program : paper, woods, mountains, borders, what the author already drew, then all of it flat, which is the one to compare with when it comes back */
export async function calques(c, u, dossier, images) {
  const [W_, H_] = taille(c, 2816, 8),
    k = USES[u].big ? 1 : 2,
    w = W_ / k,
    h = H_ / k,
    F = forcesDe(c),
    fait = (f) => ({ w, h, a: dessine(c, w, h, { gras: k, forces: { ...F, ...f } }) }),
    P = [
      ["1-paper-coasts-relief", fait({ woods: 0, mountains: 0, borders: 0 })],
      ["2-woods", fait({ mountains: 0, borders: 0 })],
      ["3-mountains", fait({ borders: 0 })],
      ["4-borders", fait({})],
    ],
    a = c.campagne?.art?.[u],
    main =
      a?.image && existsSync(join(images, a.image)) ? mets(lisPng(readFileSync(join(images, a.image))), w, h) : null,
    L = P.map(([n, q], i) => [n, i ? calque(P[i - 1][1], q) : q]);
  if (main) L.push(["5-yours", main]);
  L.push(["all-in-one", main ? pose(P[3][1], main) : P[3][1]]);
  await mkdir(dossier, { recursive: true });
  for (const n of ["5-yours.png"]) if (!main && existsSync(join(dossier, n))) await rm(join(dossier, n));
  for (const [n, q] of L) await writeFile(join(dossier, n + ".png"), png(q.a, w, h));
  return { folder: dossier, width: w, height: h, files: L.map(([n]) => n + ".png") };
}
/** a picture brought back by its author, made ready for the game : { picture, how, note }. "over" keeps only what they drew ; "whole" takes everything */
export async function rapporte(c, u, octets, how, dossier, images) {
  const im = lisPng(octets),
    [W_, H_] = taille(c, 2816, 8),
    k = USES[u].big ? 1 : 2,
    w = W_ / k,
    h = H_ / k,
    mal = (m) => Object.assign(Error(m), { code: 400 }),
    notes = [];
  if (Math.abs(im.w / im.h / (w / h) - 1) > 0.01)
    throw mal(
      `This picture is ${im.w} x ${im.h}: it does not have the shape of the map. The ${USES[u].title} is ${w} x ${h}, or any size in the same proportions`,
    );
  if (Math.max(im.w, im.h) < Math.max(w, h) * 0.6)
    notes.push(`It is smaller than the ${w} x ${h} of the game and will look soft`);
  const q = mets(im, w, h);
  if (how === "whole") {
    if (troue(q)) notes.push("Our drawing shows through its transparent parts");
    return { picture: png(q.a, w, h), how, notes };
  }
  if (troue(q)) {
    if (!q.a.some((v, i) => i % 4 === 3 && v > 4)) throw mal("This picture is empty: nothing is drawn on it");
    return { picture: png(q.a, w, h), how: "over", notes };
  }
  const f = join(dossier, "all-in-one.png");
  if (!existsSync(f))
    throw mal(
      "This picture covers the whole map. Save the layers first and draw over them, so that only your strokes are kept, or take it as the whole picture",
    );
  const av = lisPng(readFileSync(f));
  if (av.w !== w || av.h !== h) throw mal("The map has another size since the layers were saved: save them again");
  const d = change(av, q);
  if (!d.part) throw mal("Nothing changed on this picture: it is the one that was saved");
  if (d.part > 0.6)
    notes.push("Almost everything changed: if this is a picture of your own, take it as the whole picture");
  const a = c.campagne?.art?.[u],
    avant =
      a?.how === "over" && existsSync(join(images, a.image))
        ? mets(lisPng(readFileSync(join(images, a.image))), w, h)
        : null;
  return {
    picture: png((avant ? pose(avant, d.im) : d.im).a, w, h),
    how: "over",
    notes,
    changed: +(100 * d.part).toFixed(1),
  };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const trie = process.argv.slice(2),
    qc = trie.indexOf("--layers"),
    quel = qc < 0 ? null : trie.splice(qc, 2)[1],
    [nom, jeu, table] = trie,
    C = table || process.env.CARTOGRAPHE_CARTES || join(fileURLToPath(new URL("..", import.meta.url)), "maps"),
    { sc, b } = await charge(nom, C),
    c = new Carte(sc, b),
    f = join(C, nom, "journal.json"),
    t = Date.now();
  if (existsSync(f)) for (const op of JSON.parse(readFileSync(f, "utf8")).ops) c.applique(op);
  if (quel) {
    console.log(
      JSON.stringify(
        await calques(c, quel, join(C, nom, "export", "minimap", quel + "-layers"), join(C, nom, "images")),
      ),
    );
    process.exit();
  }
  const [w, h] = await ecris(c, join(C, nom, "export", "minimap"), jeu, undefined, join(C, nom, "images"));
  console.log(`the minimap of ${nom} is drawn, ${w} x ${h}, ${((Date.now() - t) / 1000).toFixed(1)} s`);
}
