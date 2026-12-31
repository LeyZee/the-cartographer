// projet.mjs - reads the projects of other map editors : the hexes (map.hex) and a Terry folder (.terry, .layer, .tif). It only reads : nothing here can write.
import { open, readdir, readFile, stat } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
/** map.hex, versions 0x0D, 0x12, 0x13 and 0x14 : the size, the names, and one value per hex. Row 0 is the south, odd columns stand half a hex further north */
export function litHex(b) {
  try {
    return cases(b);
  } catch (e) {
    throw e instanceof RangeError ? Error("This map of hexes is cut short, or damaged") : e;
  }
}
function cases(b) {
  let p = 0;
  const i32 = () => {
      const v = b.readInt32LE(p);
      p += 4;
      return v;
    },
    mot = () => {
      const n = i32();
      if (n < 0 || n > 4096) throw Error("This file is not a map of hexes, or it is damaged");
      const s = b.toString("latin1", p, p + n);
      p += n;
      return s;
    },
    mots = () => {
      const n = i32();
      if (n < 0 || n > 65535) throw Error("This file is not a map of hexes, or it is damaged");
      return Array.from({ length: n }, mot);
    },
    nombres = () => {
      const n = i32();
      p += 4 * n;
    };
  if (b.length < 64) throw Error("This file is not a map of hexes");
  i32();
  const v = i32();
  if (![0x0d, 0x12, 0x13, 0x14].includes(v))
    throw Error(`This map of hexes is of a version this tool cannot read (${v})`);
  if (v >= 0x12) p += 8;
  const jeu = mot(),
    carte = mot();
  if (jeu === "phar" && v === 0x14) throw Error("The maps of Pharaoh Dynasties cannot be read yet");
  const terres = mots(),
    mers = mots(),
    solsTerre = mots(),
    solsMer = mots(),
    climats = mots(),
    usures = mots();
  if (v === 0x13 || v === 0x14) mots();
  if (v === 0x12 || v === 0x14)
    for (let n = i32(); n > 0; n--) {
      mot();
      p += 4;
    }
  nombres();
  nombres();
  const W = b.readUInt32LE(p),
    H = b.readUInt32LE(p + 4),
    pas = v === 0x0d ? 8 : 16,
    N = W * H;
  p += 8;
  if (!W || !H || W > 8192 || H > 8192 || p + N * pas > b.length)
    throw Error("This map of hexes is cut short, or damaged");
  const o = {
    version: v,
    jeu,
    carte,
    W,
    H,
    terres,
    mers,
    solsTerre,
    solsMer,
    climats,
    usures,
    genre: new Uint8Array(N),
    region: new Int16Array(N),
    ferme: new Uint8Array(N),
    place: new Int8Array(N),
    bati: new Uint8Array(N),
    route: new Uint8Array(N),
    riviere: new Uint8Array(N),
    pont: new Uint8Array(N),
    sol: new Int8Array(N),
    climat: new Int8Array(N),
  };
  for (let i = 0; i < N; i++, p += pas) {
    const a = b[p],
      c = b[p + 1],
      d = b[p + 2],
      e = b[p + 3],
      f = b[p + 4],
      g = b[p + 5],
      h = b[p + 6],
      k = b[p + 7];
    o.genre[i] = a & 3;
    o.region[i] = ((c << 5) | (a >> 3)) - 1;
    o.ferme[i] = (d >> 3) & 1;
    o.place[i] = (d >> 4) - 1;
    o.bati[i] = e & 1;
    o.pont[i] = e >> 7;
    o.route[i] = (e >> 1) & 63;
    o.riviere[i] = f & 63;
    o.sol[i] = (((h & 7) << 4) | (g >> 4)) - 1;
    o.climat[i] = (k >> 1) - 1;
  }
  return o; // genre : 0 land, 1 sea, 2 beach, 3 cliff
}
/** one band of a tif, unpacked. LZW as tif files write it : codes from the high bit, a table that grows one code early */
export function lzw(b, taille) {
  const o = Buffer.allocUnsafe(taille),
    av = new Uint16Array(4097),
    der = new Uint8Array(4097),
    lon = new Uint16Array(4097);
  for (let i = 0; i < 256; i++) {
    der[i] = i;
    lon[i] = 1;
  }
  let p = 0,
    tas = 0,
    nb = 0,
    bits = 9,
    n = 258,
    prec = -1,
    q = 0;
  const pose = (c) => {
      const l = lon[c];
      for (let k = q + l - 1, d = c; k >= q; k--, d = av[d]) if (k < taille) o[k] = der[d];
      q += l;
    },
    tete = (c) => {
      while (lon[c] > 1) c = av[c];
      return der[c];
    };
  while (q < taille) {
    while (nb < bits) {
      if (p >= b.length) return o.fill(0, q);
      tas = ((tas << 8) | b[p++]) & 0xffffff;
      nb += 8;
    }
    const c = (tas >> (nb - bits)) & ((1 << bits) - 1);
    nb -= bits;
    if (c === 257) break;
    if (c === 256) {
      bits = 9;
      n = 258;
      prec = -1;
      continue;
    }
    if (prec < 0) pose(c);
    else {
      if (c > n || n > 4096) throw Error("A picture of the project is damaged");
      av[n] = prec;
      lon[n] = lon[prec] + 1;
      der[n] = c === n ? tete(prec) : tete(c);
      n++;
      pose(c);
    }
    prec = c;
    bits = n + 1 >= 2048 ? 12 : n + 1 >= 1024 ? 11 : n + 1 >= 512 ? 10 : 9;
  }
  return q < taille ? o.fill(0, q) : o;
}
/** a tif of one value per point, 8 bits, 16 bits or float : what Terry writes. North is the first row */
export function litTif(b) {
  const le = b.toString("latin1", 0, 2) === "II";
  if (!le || b.readUInt16LE(2) !== 42) throw Error("This picture is not a tif this tool can read");
  const E = {},
    T = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8 };
  let p = b.readUInt32LE(4);
  for (let n = b.readUInt16LE(p), i = 0; i < n; i++) {
    const q = p + 2 + 12 * i,
      t = b.readUInt16LE(q + 2),
      c = b.readUInt32LE(q + 4),
      l = T[t];
    if (!l) continue;
    const a = c * l > 4 ? b.readUInt32LE(q + 8) : q + 8;
    E[b.readUInt16LE(q)] =
      t === 5 || t === 2
        ? []
        : Array.from({ length: c }, (_, k) =>
            t === 3 ? b.readUInt16LE(a + 2 * k) : t === 4 ? b.readUInt32LE(a + 4 * k) : b[a + k],
          );
  }
  const w = E[256][0],
    h = E[257][0],
    bits = E[258]?.[0] ?? 1,
    cp = E[259]?.[0] ?? 1,
    spp = E[277]?.[0] ?? 1,
    L = Math.min(E[278]?.[0] ?? h, h),
    pr = E[317]?.[0] ?? 1,
    fmt = E[339]?.[0] ?? 1;
  if (
    spp !== 1 ||
    ![8, 16, 32].includes(bits) ||
    (bits === 32 && fmt !== 3) ||
    !E[273] ||
    ![1, 5].includes(cp) ||
    (pr !== 1 && !(pr === 2 && bits === 8))
  )
    throw Error("This tif is packed in a way this tool cannot read");
  const o = bits / 8,
    ligne = w * o,
    tout = Buffer.alloc(ligne * h);
  E[273].forEach((d, k) => {
    const n = Math.min(L, h - k * L) * ligne;
    if (n <= 0) return;
    const s = b.subarray(d, d + E[279][k]),
      q = cp === 5 ? lzw(s, n) : s.subarray(0, n);
    q.copy(tout, k * L * ligne);
  });
  if (pr === 2) for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) tout[y * w + x] += tout[y * w + x - 1];
  const A = tout.buffer.slice(tout.byteOffset, tout.byteOffset + tout.length),
    a = bits === 32 ? new Float32Array(A) : bits === 16 ? new Uint16Array(A) : new Uint8Array(A),
    pal = E[320];
  return {
    w,
    h,
    a,
    palette: pal && Array.from({ length: 256 }, (_, i) => [pal[i] >> 8, pal[i + 256] >> 8, pal[i + 512] >> 8]),
  };
}
const att = (s, n) => s.match(new RegExp(`\\b${n}="([^"]*)"`))?.[1],
  trois = (s) => (s || "0 0 0").trim().split(/\s+/).map(Number);
/** the turn of a Terry object, degrees around x, y, z, and its three sizes. Rows are the axes of the model */
export function pose(r, s) {
  const [a, b, c] = r.map((v) => (v * Math.PI) / 180),
    X = Math.cos(a),
    x = Math.sin(a),
    Y = Math.cos(b),
    y = Math.sin(b),
    Z = Math.cos(c),
    z = Math.sin(c);
  const m = (P, Q) =>
      [0, 1, 2].flatMap((i) =>
        [0, 1, 2].map((j) => P[3 * i] * Q[j] + P[3 * i + 1] * Q[3 + j] + P[3 * i + 2] * Q[6 + j]),
      ),
    R = m(m([1, 0, 0, 0, X, x, 0, -x, X], [Y, 0, -y, 0, 1, 0, y, 0, Y]), [Z, z, 0, -z, Z, 0, 0, 0, 1]);
  return R.map((v, i) => v * s[(i / 3) | 0]);
}
/** the objects of a layer file : model, place, turn, and whether it lies on the ground */
export function litObjets(t) {
  const o = [];
  for (const m of t.matchAll(/<entity\b[\s\S]*?<\/entity>/g)) {
    const e = m[0],
      f = e.match(/<ECMesh\b[^>]*>/)?.[0],
      q = e.match(/<ECTransform\b[^>]*>/)?.[0];
    if (!f || !q) continue;
    const p = trois(att(q, "position")),
      s = att(q, "scale") ? trois(att(q, "scale")) : [1, 1, 1],
      M = pose(trois(att(q, "rotation")), s);
    if (![...p, ...M].every(Number.isFinite)) continue;
    o.push({
      m: (att(f, "model_path") || "").replaceAll("\\", "/").toLowerCase(),
      p,
      M,
      drape: /<ECPropHeightPatch\b[^>]*apply_height_patch="true"/i.test(e),
    });
  }
  return o;
}
/** the files of a project, from any of them or from its folder : {hex, terry, dossier} */
export async function trouve(chemin) {
  let s;
  try {
    s = await stat(chemin);
  } catch {
    throw Error("There is nothing at " + chemin);
  }
  const d = s.isDirectory() ? chemin : dirname(chemin),
    l = await readdir(d),
    o = { dossier: d };
  const e = s.isDirectory() ? "" : extname(chemin).toLowerCase();
  if (e && ![".hex", ".terry"].includes(e))
    throw Error("Choose a map.hex file, a .terry file, or the folder that holds one");
  o.hex =
    e === ".hex"
      ? chemin
      : l.includes("map.hex")
        ? join(d, "map.hex")
        : l.find((f) => /\.hex$/i.test(f)) &&
          join(
            d,
            l.find((f) => /\.hex$/i.test(f)),
          );
  const t = e === ".terry" ? basename(chemin) : l.find((f) => /\.terry$/i.test(f));
  if (t) o.terry = join(d, t);
  else if (l.some((f) => /\.height\.[0-9a-f]+\.tif$/i.test(f)))
    o.terry = join(d, l.find((f) => /\.height\.[0-9a-f]+\.tif$/i.test(f)).replace(/\.height\..*$/i, ".terry"));
  if (!o.hex && !o.terry) throw Error("No map.hex and no .terry in this folder");
  return o;
}
/** what a Terry folder says of the ground : {haut, fond, sols, arbres : tifs or nothing, objets, calques} */
export async function litTerry(f) {
  const d = dirname(f),
    n = basename(f).replace(/\.terry$/i, ""),
    l = (await readdir(d)).filter((q) => q.toLowerCase().startsWith(n.toLowerCase() + ".")),
    o = { nom: n, notes: [], objets: [], calques: 0 };
  const xml = await readFile(f, "utf8").catch(() => "");
  for (const [k, t] of Object.entries({ haut: "height", fond: "sea_height", sols: "blend", arbres: "tree" })) {
    const q = l.filter(
        (q) =>
          q
            .slice(n.length + 1)
            .toLowerCase()
            .startsWith(t + ".") && /\.tif$/i.test(q),
      ),
      id = q.map((q) => [q, q.split(".").at(-2)]),
      ok = id.filter(([, i]) => !xml || xml.includes(`id="${i}" name="base"`)).concat(id)[0];
    if (!ok) continue;
    try {
      o[k] = litTif(await readFile(join(d, ok[0])));
    } catch (e) {
      o.notes.push(`${ok[0]}: ${e.message}`);
    }
    if (q.length > 1) o.notes.push(`${t}: ${q.length} painted layers, only the base one is read`);
  }
  for (const q of l.filter((q) => /\.layer$/i.test(q))) {
    o.calques++;
    for (const x of litObjets(await readFile(join(d, q), "utf8"))) o.objets.push(x);
  }
  return o;
}
/** the colours of the woods, from tree_database.xml beside map.hex : [[r, g, b, folder]] */
export const litBois = (t) =>
  [...t.matchAll(/<TREE_TYPE([\s\S]*?)\/>/g)].map(([, s]) => [
    ...["red", "green", "blue"].map((k) => +(s.match(new RegExp(`${k}='(\\d+)'`))?.[1] ?? -1)),
    (s.match(/spring_folder='([^']*)'/)?.[1] || "").split("/").at(-1).toLowerCase(),
  ]);
