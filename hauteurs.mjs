// hauteurs.mjs - reads a picture of heights : a GeoTIFF of the real Earth (Copernicus, SRTM, QGIS), or a grey tif or png from any drawing program. It only reads.
// Answers {w, h, a, metres, ratio} : first row in the north, NaN where nothing was measured, ratio = true width of the land over its height.
import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";
import { lzw } from "./projet.mjs";
const MAX = 12e7,
  refus = (q) => Error("This picture of heights cannot be read: " + q);

/** the bytes of a picture packed with the "difference with the neighbour" trick, put right in place */
function redresse(q, pred, w, h, o, le) {
  const l = w * o;
  if (pred === 2)
    for (let y = 0; y < h; y++)
      for (let x = 1; x < w; x++) {
        const i = y * l + x * o;
        if (o === 1) q[i] += q[i - 1];
        else if (o === 2)
          le
            ? q.writeUInt16LE((q.readUInt16LE(i) + q.readUInt16LE(i - 2)) & 65535, i)
            : q.writeUInt16BE((q.readUInt16BE(i) + q.readUInt16BE(i - 2)) & 65535, i);
        else
          le
            ? q.writeUInt32LE((q.readUInt32LE(i) + q.readUInt32LE(i - 4)) >>> 0, i)
            : q.writeUInt32BE((q.readUInt32BE(i) + q.readUInt32BE(i - 4)) >>> 0, i);
      }
  if (pred === 3) {
    const t = Buffer.alloc(l);
    for (let y = 0; y < h; y++) {
      const d = y * l;
      for (let i = 1; i < l; i++) q[d + i] += q[d + i - 1];
      for (let x = 0; x < w; x++) for (let k = 0; k < o; k++) t[x * o + (le ? o - 1 - k : k)] = q[d + k * w + x];
      t.copy(q, d);
    }
  }
  return q;
}
export function litGeoTif(b) {
  const s = b.toString("latin1", 0, 2),
    le = s === "II",
    r16 = (p) => (le ? b.readUInt16LE(p) : b.readUInt16BE(p)),
    r32 = (p) => (le ? b.readUInt32LE(p) : b.readUInt32BE(p)),
    rd = (p) => (le ? b.readDoubleLE(p) : b.readDoubleBE(p));
  if ((!le && s !== "MM") || r16(2) !== 42) throw refus("it is not a plain tif");
  const E = {},
    T = { 1: 1, 2: 1, 3: 2, 4: 4, 12: 8 },
    p = r32(4);
  for (let n = r16(p), i = 0; i < n; i++) {
    const q = p + 2 + 12 * i,
      t = r16(q + 2),
      c = r32(q + 4),
      l = T[t];
    if (!l || c > 4e6) continue;
    const a = c * l > 4 ? r32(q + 8) : q + 8;
    E[r16(q)] =
      t === 2
        ? b.toString("latin1", a, a + c).replace(/\0.*$/s, "")
        : Array.from({ length: c }, (_, k) =>
            t === 3 ? r16(a + 2 * k) : t === 4 ? r32(a + 4 * k) : t === 12 ? rd(a + 8 * k) : b[a + k],
          );
  }
  const w = E[256]?.[0],
    h = E[257]?.[0],
    bits = E[258]?.[0] ?? 1,
    cp = E[259]?.[0] ?? 1,
    spp = E[277]?.[0] ?? 1,
    pred = E[317]?.[0] ?? 1,
    fmt = E[339]?.[0] ?? 1,
    o = bits / 8;
  if (!w || !h || w * h > MAX) throw refus("it is empty, or larger than 120 million points");
  if (spp !== 1) throw refus("it has several colours, a height is a single grey");
  if (![8, 16, 32].includes(bits) || ![1, 2, 3].includes(fmt)) throw refus(`its points are of ${bits} bits`);
  if (![1, 5, 8, 32946].includes(cp)) throw refus("its packing is unknown; save it again as LZW or Deflate");
  if (![1, 2, 3].includes(pred)) throw refus("its packing is unknown");
  const tuile = !!E[322],
    tw = tuile ? E[322][0] : w,
    th = tuile ? E[323][0] : Math.min(E[278]?.[0] ?? h, h),
    D = tuile ? E[324] : E[273],
    N = tuile ? E[325] : E[279],
    cols = Math.ceil(w / tw),
    a = new Float32Array(w * h).fill(NaN);
  if (!D || !N || D.length < cols * Math.ceil(h / th)) throw refus("a part of it is missing");
  const lit = fmt === 3 ? (bits === 32 ? "Float32" : null) : (fmt === 2 ? "Int" : "UInt") + bits;
  if (!lit) throw refus("its points are of an unknown kind");
  const f = "read" + (lit === "Float32" ? "Float" : lit) + (bits === 8 ? "" : le ? "LE" : "BE"),
    vide = E[42113] == null ? NaN : parseFloat(E[42113]);
  D.forEach((d, k) => {
    if (!N[k]) return;
    const tx = (k % cols) * tw,
      ty = Math.floor(k / cols) * th,
      nh = tuile ? th : Math.min(th, h - ty),
      n = tw * nh * o,
      src = b.subarray(d, d + N[k]);
    let q = cp === 1 ? Buffer.from(src) : cp === 5 ? lzw(src, n) : inflateSync(src);
    if (q.length < n) throw refus("it is cut short");
    if (pred > 1) q = redresse(q, pred, tw, nh, o, le);
    for (let y = 0; y < nh && ty + y < h; y++)
      for (let x = 0; x < tw && tx + x < w; x++) {
        const v = q[f]((y * tw + x) * o);
        a[(ty + y) * w + tx + x] = v === vide || v < -12000 ? NaN : v;
      }
  });
  const S = E[33550],
    C = E[33922],
    G = E[34735],
    degres =
      G &&
      Array.from({ length: G.length >> 2 }, (_, i) => G.slice(i * 4, i * 4 + 4)).some(
        (g) => g[0] === 1024 && g[3] === 2,
      ),
    lat = S && C ? C[4] + C[1] * S[1] - (h / 2) * S[1] : 0;
  return {
    w,
    h,
    a,
    metres: !!S,
    ratio: (w / h) * (S ? (S[0] / S[1]) * (degres ? Math.cos((lat * Math.PI) / 180) : 1) : 1),
  };
}
export function litPng(b) {
  let p = 8,
    w,
    h,
    bits,
    type;
  const Z = [];
  while (p + 8 <= b.length) {
    const n = b.readUInt32BE(p),
      t = b.toString("latin1", p + 4, p + 8),
      d = b.subarray(p + 8, p + 8 + n);
    p += 12 + n;
    if (t === "IHDR") {
      w = d.readUInt32BE(0);
      h = d.readUInt32BE(4);
      bits = d[8];
      type = d[9];
      if (d[12]) throw refus("it is an interlaced png");
    } else if (t === "IDAT") Z.push(d);
    else if (t === "IEND") break;
  }
  const can = { 0: 1, 2: 3, 4: 2, 6: 4 }[type];
  if (!w || !h || w * h > MAX) throw refus("it is empty, or larger than 120 million points");
  if (!can || ![8, 16].includes(bits)) throw refus("save it as a grey png of 8 or 16 bits");
  const o = (can * bits) / 8,
    l = w * o,
    s = inflateSync(Buffer.concat(Z)),
    a = new Float32Array(w * h);
  if (s.length < (l + 1) * h) throw refus("it is cut short");
  let av = Buffer.alloc(l);
  for (let y = 0; y < h; y++) {
    const f = s[y * (l + 1)],
      q = s.subarray(y * (l + 1) + 1, (y + 1) * (l + 1));
    for (let i = 0; i < l; i++) {
      const g = i >= o ? q[i - o] : 0,
        u = av[i],
        c = i >= o ? av[i - o] : 0;
      let v = 0;
      if (f === 1) v = g;
      else if (f === 2) v = u;
      else if (f === 3) v = (g + u) >> 1;
      else if (f === 4) {
        const e = g + u - c,
          x = Math.abs(e - g),
          z = Math.abs(e - u),
          t = Math.abs(e - c);
        v = x <= z && x <= t ? g : z <= t ? u : c;
      }
      q[i] += v;
    }
    av = q;
    for (let x = 0; x < w; x++) {
      const i = x * o,
        v = (k) => (bits === 16 ? q.readUInt16BE(i + 2 * k) : q[i + k]);
      a[y * w + x] = can < 3 ? v(0) : (v(0) + v(1) + v(2)) / 3;
    }
  }
  return { w, h, a, metres: false, ratio: w / h };
}
export async function litHauteurs(f) {
  let b;
  try {
    b = await readFile(f);
  } catch {
    throw Error("There is no picture of heights at this place: " + f);
  }
  const s = b.toString("latin1", 0, 4);
  if (s.startsWith("II") || s.startsWith("MM")) return litGeoTif(b);
  if (s === "\x89PNG") return litPng(b);
  throw refus("a .tif or a .png is needed");
}

/** the picture laid on a map of LX by LZ : the middle of it is kept when the shapes differ, never stretched. Each point is the mean of what it covers */
export function pose(I, LX, LZ, RW, RH) {
  const m = LX / LZ,
    larg = I.ratio > m ? m / I.ratio : 1,
    haut = I.ratio > m ? 1 : I.ratio / m,
    x0 = ((1 - larg) / 2) * I.w,
    y0 = ((1 - haut) / 2) * I.h,
    kx = (larg * I.w) / RW,
    ky = (haut * I.h) / RH,
    o = new Float32Array(RW * RH),
    v = (x, y) => I.a[Math.min(I.h - 1, Math.max(0, y)) * I.w + Math.min(I.w - 1, Math.max(0, x))];
  for (let j = 0; j < RH; j++)
    for (let i = 0; i < RW; i++) {
      const X = x0 + (i + 0.5) * kx,
        Y = y0 + (j + 0.5) * ky;
      let s = 0,
        n = 0;
      if (kx > 1.5 || ky > 1.5) {
        const a = Math.floor(X - kx / 2),
          b = Math.max(a + 1, Math.floor(X + kx / 2)),
          c = Math.floor(Y - ky / 2),
          d = Math.max(c + 1, Math.floor(Y + ky / 2));
        for (let y = c; y < d; y++)
          for (let x = a; x < b; x++) {
            const q = v(x, y);
            if (q === q) {
              s += q;
              n++;
            }
          }
      } else {
        const a = Math.floor(X - 0.5),
          c = Math.floor(Y - 0.5),
          f = X - 0.5 - a,
          g = Y - 0.5 - c;
        for (const [x, y, p] of [
          [a, c, (1 - f) * (1 - g)],
          [a + 1, c, f * (1 - g)],
          [a, c + 1, (1 - f) * g],
          [a + 1, c + 1, f * g],
        ]) {
          const q = v(x, y);
          if (q === q) {
            s += q * p;
            n += p;
          }
        }
      }
      o[j * RW + i] = n > 1e-6 ? s / n : NaN;
    }
  return o;
}
