// hauteurs.test.mjs - a map made from a picture of heights : every way a tif or a png is packed gives the same land, and the land is the one of the picture.     node tests/hauteurs.test.mjs
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { deflateSync } from "node:zlib";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { litGeoTif, litPng, pose } from "../server/hauteurs.mjs";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  W = 300,
  H = 200,
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-"));
/** one mountain in the north-west, sea in the south, in metres */
const h = Float32Array.from({ length: W * H }, (_, i) => {
  const x = i % W,
    y = (i / W) | 0;
  return y > 150 ? 0 : 20 + 2400 * Math.exp(-((x - 80) ** 2 + (y - 50) ** 2) / 200) + ((x * 7 + y * 13) % 9);
});
/** a tif as the programs of maps write them : tiles or strips, plain or deflated, with either trick of neighbours, either order of bytes */
function tif({ tuile = 0, pack = false, pred = 1, entier = false, le = true, geo = true } = {}) {
  const o = entier ? 2 : 4,
    tw = tuile || W,
    th = tuile || 64,
    P = [];
  for (let ty = 0; ty < H; ty += th)
    for (let tx = 0; tx < W; tx += tw) {
      const nh = tuile ? th : Math.min(th, H - ty),
        q = Buffer.alloc(tw * nh * o);
      for (let y = 0; y < nh; y++)
        for (let x = 0; x < tw; x++) {
          const v = h[Math.min(H - 1, ty + y) * W + Math.min(W - 1, tx + x)],
            p = (y * tw + x) * o;
          entier
            ? le
              ? q.writeInt16LE(Math.round(v), p)
              : q.writeInt16BE(Math.round(v), p)
            : le
              ? q.writeFloatLE(v, p)
              : q.writeFloatBE(v, p);
        }
      if (pred === 2)
        for (let y = 0; y < nh; y++)
          for (let x = tw - 1; x > 0; x--) {
            const p = (y * tw + x) * o;
            le
              ? q.writeUInt16LE((q.readUInt16LE(p) - q.readUInt16LE(p - 2)) & 65535, p)
              : q.writeUInt16BE((q.readUInt16BE(p) - q.readUInt16BE(p - 2)) & 65535, p);
          }
      if (pred === 3)
        for (let y = 0; y < nh; y++) {
          const l = tw * o,
            d = y * l,
            t = Buffer.alloc(l);
          for (let x = 0; x < tw; x++) for (let k = 0; k < o; k++) t[k * tw + x] = q[d + x * o + (le ? o - 1 - k : k)];
          for (let i = l - 1; i > 0; i--) t[i] -= t[i - 1];
          t.copy(q, d);
        }
      P.push(pack ? deflateSync(q) : q);
    }
  const E = [
      [256, 4, [W]],
      [257, 4, [H]],
      [258, 3, [o * 8]],
      [259, 3, [pack ? 8 : 1]],
      [277, 3, [1]],
      ...(tuile ? [] : [[278, 4, [th]]]),
      [317, 3, [pred]],
      ...(tuile
        ? [
            [322, 4, [tw]],
            [323, 4, [th]],
          ]
        : []),
      [339, 3, [entier ? 2 : 3]],
      ...(geo
        ? [
            [33550, 12, [0.001, 0.001, 0]],
            [33922, 12, [0, 0, 0, 6, 60.1, 0]],
            [34735, 3, [1, 1, 0, 1, 1024, 0, 1, 2]],
          ]
        : []),
    ],
    T = { 3: 2, 4: 4, 12: 8 };
  let fin = 8;
  const DE = P.map((q) => {
    const d = fin;
    fin += q.length;
    return d;
  });
  E.push([tuile ? 324 : 273, 4, DE], [tuile ? 325 : 279, 4, P.map((q) => q.length)]);
  E.sort((a, b) => a[0] - b[0]);
  const u16 = (b, v, p) => (le ? b.writeUInt16LE(v, p) : b.writeUInt16BE(v, p)),
    u32 = (b, v, p) => (le ? b.writeUInt32LE(v, p) : b.writeUInt32BE(v, p)),
    tete = Buffer.alloc(8),
    dir = Buffer.alloc(6 + 12 * E.length),
    sup = [];
  tete.write(le ? "II" : "MM", "latin1");
  u16(tete, 42, 2);
  u32(tete, fin, 4);
  u16(dir, E.length, 0);
  let loin = fin + dir.length;
  E.forEach(([t, k, v], i) => {
    const q = 2 + 12 * i,
      b = Buffer.alloc(Math.max(4, v.length * T[k]));
    v.forEach((x, j) =>
      k === 3
        ? u16(b, x, 2 * j)
        : k === 4
          ? u32(b, x, 4 * j)
          : le
            ? b.writeDoubleLE(x, 8 * j)
            : b.writeDoubleBE(x, 8 * j),
    );
    u16(dir, t, q);
    u16(dir, k, q + 2);
    u32(dir, v.length, q + 4);
    if (b.length > 4) {
      u32(dir, loin, q + 8);
      sup.push(b);
      loin += b.length;
    } else b.copy(dir, q + 8);
  });
  return Buffer.concat([tete, ...P, dir, ...sup]);
}
const proche = (a, e) => {
  let m = 0;
  for (let i = 0; i < h.length; i++) m = Math.max(m, Math.abs(a[i] - h[i]));
  return m <= e;
};
for (const [n, o] of [
  ["strips", {}],
  ["tiles", { tuile: 128 }],
  ["tiles, deflated, floating trick", { tuile: 128, pack: true, pred: 3 }],
  ["whole metres, deflated", { pack: true, pred: 2, entier: true }],
  ["the other order of bytes", { le: false, pack: true, pred: 3 }],
  ["the other order, whole metres", { le: false, pred: 2, entier: true, tuile: 64 }],
]) {
  const I = litGeoTif(tif(o));
  ok("a tif in " + n, I.w === W && I.h === H && proche(I.a, o.entier ? 0.51 : 0) && I.metres);
}
ok(
  "a degree is narrower far from the equator",
  Math.abs(litGeoTif(tif()).ratio - 1.5 * Math.cos((60 * Math.PI) / 180)) < 0.01,
  litGeoTif(tif()).ratio.toFixed(3),
);
ok("a plain picture keeps its shape", litGeoTif(tif({ geo: false })).ratio === 1.5);
/** a grey png of 16 bits, each row with another filter */
const png = (() => {
  const l = W * 2,
    s = Buffer.alloc((l + 1) * H),
    v = Buffer.alloc(l * H);
  for (let i = 0; i < W * H; i++) v.writeUInt16BE(Math.round(h[i] * 20), i * 2);
  for (let y = 0; y < H; y++) {
    const f = y % 5;
    s[y * (l + 1)] = f;
    for (let i = 0; i < l; i++) {
      const g = i > 1 ? v[y * l + i - 2] : 0,
        u = y ? v[(y - 1) * l + i] : 0,
        c = y && i > 1 ? v[(y - 1) * l + i - 2] : 0,
        e = g + u - c,
        a = Math.abs(e - g),
        b = Math.abs(e - u),
        d = Math.abs(e - c);
      s[y * (l + 1) + 1 + i] = v[y * l + i] - [0, g, u, (g + u) >> 1, a <= b && a <= d ? g : b <= d ? u : c][f];
    }
  }
  const bloc = (t, d) => {
      const n = Buffer.alloc(4);
      n.writeUInt32BE(d.length);
      return Buffer.concat([n, Buffer.from(t, "latin1"), d, Buffer.alloc(4)]);
    },
    ih = Buffer.alloc(13);
  ih.writeUInt32BE(W, 0);
  ih.writeUInt32BE(H, 4);
  ih[8] = 16;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloc("IHDR", ih),
    bloc("IDAT", deflateSync(s)),
    bloc("IEND", Buffer.alloc(0)),
  ]);
})();
ok(
  "a png of 16 bits, all five filters",
  proche(
    litPng(png).a.map((v) => v / 20),
    0.03,
  ),
);
{
  const I = { w: 4, h: 2, ratio: 2, a: Float32Array.from([0, 1, 2, 3, 0, 1, 2, 3]) },
    o = pose(I, 1, 1, 2, 2);
  ok("a wide picture on a square map : its middle", o[0] === 1 && o[1] === 2, [...o].join());
}
try {
  await mkdir(join(D, "example"));
  await cp(await exemple(), join(D, "example", "base"), { recursive: true });
  const f = join(D, "relief.tif"),
    g = join(D, "relief.png");
  await writeFile(f, tif({ tuile: 128, pack: true, pred: 3, geo: false }));
  await writeFile(join(D, "earth.tif"), tif({ tuile: 128, pack: true, pred: 3 }));
  await writeFile(g, png);
  await writeFile(join(D, "bad.tif"), "nothing");
  const fait = (n, ...a) =>
    spawnSync(process.execPath, [join(ICI, "server/nouvelle.mjs"), n, "120", "80", "heights", "example", "", ...a], {
      env: { ...process.env, CARTOGRAPHE_CARTES: D },
      encoding: "utf8",
    });
  let r = fait("earth", join(D, "earth.tif"), "7");
  ok("the map is made", r.status === 0, (r.stdout + r.stderr).trim());
  const { sc, b } = await charge("earth", D),
    c = new Carte(sc, b);
  let m = 0,
    k = 0;
  b.relief.forEach((v, i) => {
    if (v > m) {
      m = v;
      k = i;
    }
  });
  ok("its summit is as high as asked", Math.abs(m - 7.57) < 0.15, m.toFixed(2));
  ok("it stands in the north-west", k % sc.relief[0] < sc.relief[0] * 0.45 && k / sc.relief[0] < sc.relief[1] * 0.45);
  ok(
    "the sea lies in the south",
    c.lacs.length === 1 &&
      c.val("T", c.LX / 2, 1.5) === c.cl.mer &&
      c.val("T", c.LX * 0.8, c.LZ * 0.6) === c.cl.prairie &&
      c.haut(c.LX / 2, 1.5) < sc.large.y,
  );
  ok("its steep sides are closed", b.classes.includes(c.cl.montagne));
  {
    const n0 = c.haut(c.LX * 0.8, c.LZ * 0.6);
    c.applique({ op: "shape", id: "a", radius: 2, amount: 1, points: [[c.LX * 0.8, c.LZ * 0.6]] });
    ok("and it is sculpted like any other", c.haut(c.LX * 0.8, c.LZ * 0.6) > n0);
  }
  r = fait("drawn", g, "5", "10");
  ok("a drawing, with its share of sea", r.status === 0 && /% sea/.test(r.stdout), r.stdout.trim());
  r = fait("bad", join(D, "bad.tif"));
  ok("anything else is refused in plain words", r.status === 1 && /\.tif or a \.png/.test(r.stderr), r.stderr.trim());
  r = fait("none", join(D, "none.tif"));
  ok("so is a file that is not there", r.status === 1 && /no picture/.test(r.stderr));
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await rm(D, { recursive: true, force: true });
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
