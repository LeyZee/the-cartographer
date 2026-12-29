// ciels-vue.js - a small landscape under each light, painted with the very numbers the window lights the land with (ciels.js)
const L3 = [0.2126, 0.7152, 0.0722],
  fois = (m, a) => m.map((l) => l[0] * a[0] + l[1] * a[1] + l[2] * a[2]),
  ecran = (c) => {
    c = Math.min(1, Math.max(0, c));
    return 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
  };
const bruit = (x) => {
  const i = Math.floor(x),
    t = x - i,
    h = (n) => {
      const s = Math.sin(n * 127.1) * 43758.5453;
      return s - Math.floor(s);
    },
    u = t * t * (3 - 2 * t);
  return h(i) * (1 - u) + h(i + 1) * u;
};
// from far to near : height of the crest, its relief, its colour as the ground wears it, how far it stands
const PLANS = [
  [0.4, 0.2, 5.5, [0.17, 0.17, 0.16], 0.86, 3],
  [0.55, 0.13, 4, [0.1, 0.13, 0.06], 0.5, 11],
  [0.7, 0.09, 3, [0.15, 0.16, 0.06], 0.22, 23],
  [0.86, 0.07, 2.4, [0.12, 0.15, 0.05], 0.04, 41],
];
/** l : a light of rendu.js ; weather : rain and snow leave their mark */
export function vignette(toile, l, temps) {
  const w = toile.width,
    h = toile.height,
    g = toile.getContext("2d"),
    im = g.createImageData(w, h),
    d = im.data,
    voile = l.brume.slice(0, 3),
    net = Math.min(1.15, 15.1 / Math.max(5, l.loin[0]));
  const crete = PLANS.map(([y, a, f, , , s]) =>
    Array.from(
      { length: w + 1 },
      (_, x) => h * (y - a * (bruit((x / w) * f + s) - 0.5) - a * 0.35 * (bruit((x / w) * f * 3 + s * 2) - 0.5)),
    ),
  );
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let k = PLANS.length - 1;
      while (k >= 0 && y < crete[k][x]) k--;
      let c;
      if (k < 0) {
        const t = Math.min(1, y / (h * 0.5)),
          s = Math.max(0, 1 - Math.hypot(x / w - 0.26, (y / h - 0.16) * 0.62) * 3.4) ** 2;
        c = l.fond.map((v, i) => {
          const q = v * v;
          return (
            q * (0.62 + 0.38 * t) +
            voile[i] * 0.35 * t +
            (s * 0.5 * Math.max(0, l.soleil[i][0] + l.soleil[i][1] + l.soleil[i][2])) / 4
          );
        });
      } else {
        const [, , f, a, loin] = PLANS[k],
          p = (((crete[k][x + 1] - crete[k][x]) * 26) / w) * 4,
          grain = 0.86 + 0.28 * bruit(x * 0.9 + y * 7.7 + k * 31),
          jour = Math.max(0.04, Math.min(1.25, 0.72 - p * 0.55)),
          A = a.map((v) => v * grain),
          S = fois(l.soleil, A),
          C = fois(l.ciel, A);
        c = S.map((v, i) => Math.max(0, v * jour + C[i]));
        const m = c[0] * L3[0] + c[1] * L3[1] + c[2] * L3[2];
        c = c.map((v) => m + (v - m) * l.ton[3]);
        const b = Math.min(0.96, loin * net) * l.brume[3];
        c = c.map((v, i) => v + (voile[i] - v) * b);
      }
      const o = (y * w + x) * 4;
      for (let i = 0; i < 3; i++) d[o + i] = ecran(c[i]);
      d[o + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  const noir = fois(l.ciel, [0.05, 0.05, 0.05]).map((v) => ecran(v) | 0),
    T = (x, y, e) => {
      g.beginPath();
      g.moveTo(x, y - e);
      g.lineTo(x + e * 0.3, y);
      g.lineTo(x - e * 0.3, y);
      g.fill();
    };
  g.fillStyle = `rgb(${noir})`;
  for (let i = 0; i < 9; i++) {
    const x = w * (0.05 + 0.034 * i + 0.012 * bruit(i * 5.3)),
      e = h * (0.1 + 0.07 * bruit(i * 3.1));
    T(x, crete[3][x | 0] + 2, e);
  }
  const tx = (w * 0.72) | 0,
    ty = crete[2][tx] + 1,
    e = h * 0.15;
  g.fillRect(tx - e * 0.24, ty - e, e * 0.48, e);
  g.beginPath();
  g.moveTo(tx - e * 0.34, ty - e);
  g.lineTo(tx, ty - e * 1.75);
  g.lineTo(tx + e * 0.34, ty - e);
  g.fill();
  if (temps === "rain") {
    g.strokeStyle = "rgba(225,235,245,.3)";
    g.lineWidth = Math.max(0.6, w / 190);
    for (let i = 0; i < 46; i++) {
      const x = bruit(i * 9.7) * w * 1.1,
        y = bruit(i * 4.3 + 2) * h;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - w * 0.02, y + h * 0.13);
      g.stroke();
    }
  }
  if (temps === "snow") {
    g.fillStyle = "rgba(255,255,255,.85)";
    for (let i = 0; i < 44; i++) {
      g.beginPath();
      g.arc(bruit(i * 9.7) * w, bruit(i * 4.3 + 2) * h, (w / 190) * (0.7 + bruit(i * 2.2)), 0, 7);
      g.fill();
    }
  }
}
