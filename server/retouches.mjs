// retouches.mjs - the pictures an author draws for the game : read a PNG, keep only what was drawn over ours, cut our drawing into layers. No canvas : the window, an AI and the preparation get the same picture.
import { inflateSync } from "node:zlib";
export { mets } from "../app/minicarte.js";
export const USES = { minimap: { big: false, title: "minimap" }, zoomed: { big: true, title: "zoomed-out map" } };
const mal = (m) => Object.assign(Error(m), { code: 400 });
/** a PNG as plain pixels : { w, h, a } with four values a pixel. Eight bits a channel, or a palette, not interlaced : what every painting program writes by default */
export function lisPng(b) {
  if (b.length < 33 || b.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a")
    throw mal("This picture must be a PNG file");
  let i = 8,
    T = null,
    pal = null,
    tr = null;
  const D = [];
  while (i + 8 <= b.length) {
    const n = b.readUInt32BE(i),
      t = b.toString("latin1", i + 4, i + 8),
      d = b.subarray(i + 8, i + 8 + n);
    if (t === "IHDR") T = d;
    else if (t === "PLTE") pal = d;
    else if (t === "tRNS") tr = d;
    else if (t === "IDAT") D.push(d);
    else if (t === "IEND") break;
    i += 12 + n;
  }
  if (!T || T.length < 13) throw mal("This PNG file is damaged");
  const w = T.readUInt32BE(0),
    h = T.readUInt32BE(4),
    bits = T[8],
    type = T[9],
    c = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  if (!w || !h || w > 8192 || h > 8192) throw mal("A picture is 8192 pixels wide and high at most");
  if (!c || T[12] || !(bits === 8 || (type === 3 && [1, 2, 4].includes(bits))))
    throw mal("Save this picture as an ordinary PNG: 8 bits a channel, not interlaced");
  const l = Math.ceil((w * c * bits) / 8),
    p = Math.max(1, (c * bits) >> 3);
  let s;
  try {
    s = inflateSync(Buffer.concat(D), { maxOutputLength: (l + 1) * h + 64 });
  } catch {
    throw mal("This PNG file is damaged");
  }
  if (s.length < (l + 1) * h) throw mal("This PNG file is cut short");
  const a = new Uint8Array(w * h * 4);
  let av = new Uint8Array(l),
    li = new Uint8Array(l);
  for (let y = 0, q = 0; y < h; y++) {
    const f = s[y * (l + 1)],
      o = y * (l + 1) + 1;
    for (let x = 0; x < l; x++) {
      const g = x >= p ? li[x - p] : 0,
        u = av[x],
        z = x >= p ? av[x - p] : 0;
      let v = s[o + x];
      if (f === 1) v += g;
      else if (f === 2) v += u;
      else if (f === 3) v += (g + u) >> 1;
      else if (f === 4) {
        const e = g + u - z,
          A = Math.abs(e - g),
          B = Math.abs(e - u),
          C = Math.abs(e - z);
        v += A <= B && A <= C ? g : B <= C ? u : z;
      }
      li[x] = v;
    }
    for (let x = 0; x < w; x++, q += 4) {
      if (type === 3) {
        const k = bits === 8 ? li[x] : (li[(x * bits) >> 3] >> (8 - bits - ((x * bits) % 8))) & ((1 << bits) - 1);
        a[q] = pal?.[3 * k] ?? 0;
        a[q + 1] = pal?.[3 * k + 1] ?? 0;
        a[q + 2] = pal?.[3 * k + 2] ?? 0;
        a[q + 3] = tr && k < tr.length ? tr[k] : 255;
        continue;
      }
      const e = x * c,
        gris = c < 3;
      a[q] = li[e];
      a[q + 1] = gris ? li[e] : li[e + 1];
      a[q + 2] = gris ? li[e] : li[e + 2];
      a[q + 3] = c === 2 ? li[e + 1] : c === 4 ? li[e + 3] : 255;
    }
    [av, li] = [li, av];
  }
  return { w, h, a };
}
/** true when something of the sheet shows through */
export const troue = (im) => {
  let n = 0;
  for (let q = 3; q < im.a.length; q += 4) if (im.a[q] < 250) n++;
  return n > (im.a.length / 4) * 0.002;
};
/** b laid over a */
export function pose(a, b) {
  const o = Uint8Array.from(a.a);
  for (let q = 0; q < o.length; q += 4) {
    const f = b.a[q + 3] / 255,
      g = (o[q + 3] / 255) * (1 - f),
      t = f + g;
    if (!f) continue;
    for (let i = 0; i < 3; i++) o[q + i] = Math.round((b.a[q + i] * f + o[q + i] * g) / t);
    o[q + 3] = Math.round(t * 255);
  }
  return { w: a.w, h: a.h, a: o };
}
/** what changed between our picture and the one brought back : the new points where they differ, one point around them so that no thin edge of ours shows, nothing elsewhere. { im, part } : part is the share that changed */
export function change(av, ap, seuil = 14) {
  const { w, h } = av,
    m = new Uint8Array(w * h);
  let n = 0;
  for (let q = 0; q < m.length; q++) {
    const p = q * 4;
    if (
      Math.max(Math.abs(av.a[p] - ap.a[p]), Math.abs(av.a[p + 1] - ap.a[p + 1]), Math.abs(av.a[p + 2] - ap.a[p + 2])) >
      seuil
    ) {
      m[q] = 1;
      n++;
    }
  }
  const o = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const q = y * w + x;
      let v = m[q] ? 255 : 0;
      if (!v && ((x && m[q - 1]) || (x < w - 1 && m[q + 1]) || (y && m[q - w]) || (y < h - 1 && m[q + w]))) v = 128;
      if (v) {
        const p = q * 4;
        o[p] = ap.a[p];
        o[p + 1] = ap.a[p + 1];
        o[p + 2] = ap.a[p + 2];
        o[p + 3] = v;
      }
    }
  return { im: { w, h, a: o }, part: n / m.length };
}
/** the thinnest layer that turns picture a into picture b, both opaque : laid back over a, it gives b again */
export function calque(a, b) {
  const o = new Uint8Array(a.a.length);
  for (let q = 0; q < o.length; q += 4) {
    let f = 0;
    for (let i = 0; i < 3; i++) {
      const x = a.a[q + i],
        y = b.a[q + i];
      f = Math.max(f, y > x ? (y - x) / (255 - x) : y < x ? (x - y) / x : 0);
    }
    if (!f) continue;
    const k = Math.ceil(f * 255) / 255;
    o[q + 3] = Math.round(k * 255);
    for (let i = 0; i < 3; i++)
      o[q + i] = Math.max(0, Math.min(255, Math.round((b.a[q + i] - a.a[q + i] * (1 - k)) / k)));
  }
  return { w: a.w, h: a.h, a: o };
}
