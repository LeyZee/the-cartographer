// parchemin.js - the same map, drawn in ink on parchment ; and the ornaments of the window (braid, knots, paper), all drawn here.
import { borne, bruit, hasard, lisse } from "./noyau.js";
import { regionEn } from "./regions.js";
const ENCRE = "#342114",
  ENCRE2 = "#5c402a",
  ROUGE = "#761e16";
/** paints the whole map into the canvas ; its size decides the level of detail */
export function peintCarte(cv, c, o = {}) {
  if (c.regions?.some((r) => r.secret)) {
    const vu = (p) => !regionEn(c, p.x, p.z)?.secret;
    c = Object.create(c, {
      villes: { value: c.villes.filter(vu) },
      lieux: { value: c.lieux.filter(vu) },
      armees: { value: (c.armees || []).filter(vu) },
    });
  } // a secret land betrays nothing
  const x = cv.getContext("2d"),
    W = cv.width,
    H = cv.height,
    e = W / c.LX,
    X = (v) => v * e,
    Y = (v) => H - v * e,
    T = c.C.T,
    k = c.cl;
  const S = borne(e / 6, 0.42, 2.6);
  // paper, washes and soft hill shading, one pixel out of two
  const q = 2,
    w = Math.ceil(W / q),
    h = Math.ceil(H / q),
    im = new ImageData(w, h),
    d = im.data,
    eau = new Set([k.lac, k.mer]),
    bois = new Set([k.bois, k.foret_dense, k.bois_infranchissable, k.foret_infranchissable, k.collines_boisees]),
    roc = new Set([k.montagne, k.infranchissable]);
  const R = c.C.R,
    rt = (i, j) => (R.a[borne(j, 0, R.h - 1) * R.w + borne(i, 0, R.w - 1)] ? 1 : 0),
    route = (u, v) => {
      const i = Math.floor(u),
        j = Math.floor(v),
        a = u - i,
        b = v - j;
      let s = 0;
      for (let y = -1; y < 3; y++)
        for (let x = -1; x < 3; x++) {
          const e = Math.max(0, 1.5 - Math.hypot(x - a, y - b));
          s += e * rt(i + x, j + y);
        }
      return s;
    };
  const cl = new Uint8Array(w * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) cl[j * w + i] = T.a[(((j / h) * T.h) | 0) * T.w + (((i / w) * T.w) | 0)];
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const px = ((i + 0.5) / w) * c.LX,
        pz = c.LZ - ((j + 0.5) / h) * c.LZ,
        v = cl[j * w + i],
        g = c.haut(borne(px - 0.5, 0, c.LX), pz) - c.haut(borne(px + 0.5, 0, c.LX), pz),
        n = bruit(px / 5, pz / 5, 3) * 5 + bruit(px / 1.1, pz / 1.1, 4) * 3;
      let r = 236,
        a = 219,
        b = 180;
      if (eau.has(v)) {
        r = 172;
        a = 186;
        b = 172;
      } else if (roc.has(v)) {
        r = 221;
        a = 200;
        b = 160;
      } else if (bois.has(v)) {
        r = 214;
        a = 207;
        b = 156;
      } else if (v === k.vallee_ou_passe) {
        r = 240;
        a = 214;
        b = 160;
      }
      const l = borne(-g * 26, -26, 20),
        t = (j * w + i) * 4;
      d[t] = r + n + l;
      d[t + 1] = a + n + l * 0.95;
      d[t + 2] = b + n + l * 0.8;
      d[t + 3] = 255;
      const ro = lisse(borne((route(((i + 0.5) / w) * R.w - 0.5, ((j + 0.5) / h) * R.h - 0.5) - 1.1) / 0.9, 0, 1));
      if (ro) {
        d[t] += (138 - d[t]) * ro * 0.85;
        d[t + 1] += (88 - d[t + 1]) * ro * 0.85;
        d[t + 2] += (44 - d[t + 2]) * ro * 0.85;
      }
      if ((i && j && eau.has(v) !== eau.has(cl[j * w + i - 1])) || (j && eau.has(v) !== eau.has(cl[(j - 1) * w + i]))) {
        d[t] = 74;
        d[t + 1] = 62;
        d[t + 2] = 48;
      }
    }
  const tmp = new OffscreenCanvas(w, h);
  tmp.getContext("2d").putImageData(im, 0, 0);
  x.imageSmoothingEnabled = true;
  x.drawImage(tmp, 0, 0, W, H);
  x.lineCap = x.lineJoin = "round";
  // rivers
  for (const r of c.eau) {
    x.beginPath();
    let sec = false;
    r.x.forEach((v, i) => {
      const mer = c.val("T", v, r.z[i]) === k.mer;
      if (mer && !sec) return;
      sec ? x.lineTo(X(v), Y(r.z[i])) : x.moveTo(X(v), Y(r.z[i]));
      sec = !mer;
    });
    const l = Math.max(1.1 * S, 2 * r.demi[r.demi.length >> 1] * e);
    x.strokeStyle = "#4a3e30";
    x.lineWidth = l + 1.3 * S;
    x.stroke();
    x.strokeStyle = "#aebcab";
    x.lineWidth = l;
    x.stroke();
  }
  // woods and peaks, from north to south so that the nearest stands in front
  const F = [],
    pas = (3.1 * S) / e,
    vu = new Set();
  for (const a of c.arb) {
    if (a.mort || c.essences[a.e].startsWith("shrubs") || c.essences[a.e].startsWith("grass")) continue;
    const K = ((a.x / pas) | 0) + ":" + ((a.z / pas) | 0);
    if (vu.has(K)) continue;
    vu.add(K);
    F.push([a.z, a.x, 0, c.essences[a.e].includes("mtn") || c.essences[a.e].includes("snow")]);
  }
  for (const i of c.inst.values())
    if (i.s === "mont") {
      const r = c.rayon(i);
      if (r > 0.8) F.push([i.p[2] - r * 0.25, i.p[0], r, i]);
    }
  if (c.sc.royaume) {
    const p2 = ((o.noms === false ? 11 : 6.5) * S) / e,
      m = Math.round(c.LX / p2),
      n = Math.round(c.LZ / p2);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < m; i++) {
        const X0 = (i + 0.5 + 0.35 * bruit(i * 1.7, j * 1.7, 5)) * p2,
          Z0 = (j + 0.5 + 0.35 * bruit(i * 1.7, j * 1.7, 6)) * p2;
        if (bois.has(c.val("T", X0, Z0))) F.push([Z0, X0, 0, false]);
        else if (roc.has(c.val("T", X0, Z0)) && c.haut(X0, Z0) > 2.2) {
          const y = c.haut(X0, Z0),
            q = p2 * 1.5;
          if (
            [
              [q, 0],
              [-q, 0],
              [0, q],
              [0, -q],
            ].every(([a, b]) => c.haut(borne(X0 + a, 0, c.LX), borne(Z0 + b, 0, c.LZ)) <= y + 0.2)
          )
            F.push([Z0 - 0.5, X0, borne(y * 0.42, 2.2, 5.2), { id: "k" + i + "." + j, y }]);
        }
      }
  }
  F.sort((a, b) => b[0] - a[0]);
  for (const [z, px, r, i] of F)
    r && i.y
      ? pic(x, X(px), Y(z), r * e * 1.25, i.y * 0.9 * e, S, i.id, i.y > (c.sc.neige || 99))
      : r
        ? pic(
            x,
            X(px),
            Y(z),
            r * e * 1.25,
            c.hauteurObjet(i) * e * 1.05,
            S,
            i.id,
            c.haut(i.p[0], i.p[2]) + c.hauteurObjet(i) > (c.sc.neige || 99),
          )
        : arbre(x, X(px), Y(z), 2.1 * S, i);
  // towns and names
  const police = o.police || "'Goudy Old Style','High Tower Text',Georgia,serif";
  x.textAlign = "center";
  const mot = (t, a, b, s, it, col = ENCRE) => {
    x.font = `${it ? "italic " : ""}${s}px ${police}`;
    x.lineWidth = Math.max(2.2, s * 0.26);
    x.strokeStyle = "rgba(240,226,190,.86)";
    x.strokeText(t, a, b);
    x.fillStyle = col;
    x.fillText(t, a, b);
  };
  if (o.noms !== false && !o.nu)
    for (const l of c.lieux) {
      x.fillStyle = ROUGE;
      x.beginPath();
      const a = X(l.x),
        b = Y(l.z),
        s = 2.2 * S;
      x.moveTo(a, b - s);
      x.lineTo(a + s, b);
      x.lineTo(a, b + s);
      x.lineTo(a - s, b);
      x.fill();
      mot(l.nom, a, b + 9 * S, Math.max(9, 6.6 * S), true, ENCRE2);
    }
  const pris = [],
    libre = (t, a, b, s) => {
      if (!c.sc.royaume) return true;
      x.font = `${s}px ${police}`;
      const l = x.measureText(t).width / 2 + 2;
      if (pris.some((r) => a - l < r[2] && a + l > r[0] && b - s < r[3] && b + 3 > r[1])) return false;
      pris.push([a - l, b - s, a + l, b + 3]);
      return true;
    },
    fin = c.sc.royaume ? 0.8 : 1;
  for (const v of [...c.villes].sort((a, b) => (b.rang === "majeure") - (a.rang === "majeure"))) {
    const g = v.rang === "majeure" || v.unique;
    ville(x, X(v.x), Y(v.z), (g ? 9 : 6) * S * fin, g);
    if (o.noms !== false && libre(v.en, X(v.x), Y(v.z) + (g ? 13 : 11) * S, Math.max(g ? 12 : 10, (g ? 9.4 : 7.4) * S)))
      mot(v.en, X(v.x), Y(v.z) + (g ? 13 : 11) * S, Math.max(g ? 12 : 10, (g ? 9.4 : 7.4) * S));
  }
  if (!o.nu)
    for (const v of c.armees || []) {
      const a = X(v.x),
        b = Y(v.z),
        s = 2.6 * S * fin;
      x.lineWidth = 0.7 * S;
      x.strokeStyle = ENCRE;
      x.fillStyle = v.kind === "invasion" ? ENCRE : ROUGE;
      x.beginPath();
      x.moveTo(a, b);
      x.lineTo(a, b - 3 * s);
      x.lineTo(a + 1.9 * s, b - 2.3 * s);
      x.lineTo(a, b - 1.6 * s);
      x.fill();
      x.stroke();
    }
  (o.alertes || []).forEach((a, i) => {
    const p = X(a.x),
      r = Y(a.z),
      s = 5.5 * S;
    x.beginPath();
    x.arc(p, r, s, 0, 7);
    x.fillStyle = a.level > 1 ? "#9b1c17" : "#a8772a";
    x.fill();
    x.lineWidth = S * 0.8;
    x.strokeStyle = "#f3e4bf";
    x.stroke();
    x.fillStyle = "#fff6e0";
    x.font = `bold ${7 * S}px ${police}`;
    x.fillText(i + 1, p, r + 2.4 * S);
  });
}
function arbre(x, a, b, s, pin) {
  x.fillStyle = pin ? "#78804f" : "#8f9258";
  x.strokeStyle = ENCRE;
  x.lineWidth = Math.max(0.6, s * 0.2);
  x.beginPath();
  if (pin) {
    x.moveTo(a - s * 0.7, b);
    x.lineTo(a, b - s * 2.2);
    x.lineTo(a + s * 0.7, b);
    x.closePath();
  } else x.arc(a, b - s * 0.8, s * 0.95, 0, 7);
  x.fill();
  x.stroke();
  x.fillStyle = "rgba(52,33,20,.28)";
  x.beginPath();
  pin
    ? (x.moveTo(a, b - s * 2), x.lineTo(a + s * 0.6, b), x.lineTo(a, b))
    : x.arc(a + s * 0.25, b - s * 0.7, s * 0.62, -1.2, 1.9);
  x.fill();
}
/** one engraved peak : lit face, shaded face with hatching, snow, and a foot that melts into the paper */
function pic(x, a, b, r, h, S, id, neige) {
  r = Math.max(r, 3 * S);
  h = Math.max(h, r * 0.85);
  const g = hasard(id),
    n = 9,
    cre = (p, q, f, c = 1.12) => {
      const o = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          m = i && i < n ? f : 0;
        o.push([p[0] + (q[0] - p[0]) * t + (g() - 0.5) * m, p[1] + (q[1] - p[1]) * t ** c + (g() - 0.5) * m]);
      }
      return o;
    };
  const s = [a + (g() - 0.5) * r * 0.4, b - h],
    L = cre(s, [a - r, b], r * 0.12, 0.86),
    D = cre(s, [a + r, b], r * 0.12, 0.86),
    C = cre(s, [a + r * 0.2, b - h * 0.06], r * 0.24),
    tr = (P) => P.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))),
    fin = (P) => [...P].reverse().forEach((p) => x.lineTo(...p));
  const pied = [
      [a + r * 0.55, b + h * 0.05],
      [a, b + h * 0.07],
      [a - r * 0.55, b + h * 0.05],
    ],
    corps = () => {
      x.beginPath();
      tr(L);
      [...pied].reverse().forEach((p) => x.lineTo(...p));
      fin(D);
      x.closePath();
    },
    ombre = () => {
      x.beginPath();
      tr(C);
      x.lineTo(a + r * 0.5, b + h * 0.04);
      fin(D);
      x.closePath();
    },
    fond = (c, bas) => {
      const q = x.createLinearGradient(0, b - h, 0, b + h * 0.07);
      q.addColorStop(0, `rgba(${c},1)`);
      q.addColorStop(0.62, `rgba(${c},1)`);
      q.addColorStop(1, `rgba(${c},${bas})`);
      return q;
    };
  corps();
  x.fillStyle = fond("226,205,164", 0);
  x.fill();
  ombre();
  x.fillStyle = fond("164,133,98", 0);
  x.fill();
  if (neige) {
    x.save();
    corps();
    x.clip();
    const bord = [];
    for (let i = 0; i <= 10; i++)
      bord.push([a - r + (r * i) / 5, b - h * (0.6 + (i % 2 ? 0.1 : -0.05) + (g() - 0.5) * 0.06)]);
    const haut = () => {
      x.beginPath();
      x.moveTo(a - r, b - h * 1.2);
      bord.forEach((p) => x.lineTo(...p));
      x.lineTo(a + r, b - h * 1.2);
      x.closePath();
    };
    haut();
    x.fillStyle = "#f5efe0";
    x.fill();
    ombre();
    x.clip();
    haut();
    x.fillStyle = "#cfc8b8";
    x.fill();
    x.restore();
  }
  x.save();
  ombre();
  x.clip();
  x.strokeStyle = "rgba(52,33,20,.55)";
  x.lineWidth = Math.max(0.4, 0.3 * S);
  x.beginPath();
  const pas = Math.max(2.2 * S, h * 0.075);
  for (let y = b - h * 0.9; y < b - h * 0.08; y += pas) {
    const t = (y - b + h) / h,
      X0 = s[0] + (a + r * 0.2 - s[0]) * t;
    x.moveTo(X0, y);
    x.lineTo(X0 + r * (0.16 + 0.5 * t) * (0.7 + g() * 0.5), y + r * (0.12 + 0.32 * t));
  }
  x.stroke();
  x.restore();
  x.strokeStyle = ENCRE;
  x.lineWidth = Math.max(0.7, 0.6 * S);
  x.beginPath();
  tr(L);
  x.stroke();
  x.beginPath();
  tr(D);
  x.stroke();
  x.lineWidth = Math.max(0.5, 0.4 * S);
  x.beginPath();
  tr(C.slice(0, -1));
  for (const t of [0.3, 0.52]) {
    const p = C[Math.round(t * n)];
    x.moveTo(...p);
    x.lineTo(p[0] - r * 0.16, p[1] + h * 0.16);
    x.lineTo(p[0] - r * 0.2, p[1] + h * 0.3);
  }
  x.stroke();
}
function ville(x, a, b, s, g) {
  x.save();
  x.translate(a, b);
  x.lineWidth = Math.max(0.8, s * 0.09);
  x.strokeStyle = ENCRE;
  const m = (p, q, w, h, f) => {
      x.fillStyle = f || "#f0e2bd";
      x.fillRect(p, q, w, h);
      x.strokeRect(p, q, w, h);
    },
    t = (p, q, w, h) => {
      x.beginPath();
      x.moveTo(p - w * 0.15, q);
      x.lineTo(p + w / 2, q - h);
      x.lineTo(p + w * 1.15, q);
      x.closePath();
      x.fillStyle = "#4c6484";
      x.fill();
      x.stroke();
    };
  if (g) {
    m(-s * 0.2, -s * 1.2, s * 0.4, s * 1.2);
    t(-s * 0.2, -s * 1.2, s * 0.4, s * 0.6);
    m(-s * 0.85, -s * 0.8, s * 0.36, s * 0.8);
    t(-s * 0.85, -s * 0.8, s * 0.36, s * 0.5);
    m(s * 0.49, -s * 0.8, s * 0.36, s * 0.8);
    t(s * 0.49, -s * 0.8, s * 0.36, s * 0.5);
    m(-s * 0.7, -s * 0.42, s * 1.4, s * 0.42);
    x.fillStyle = ENCRE;
    x.beginPath();
    x.arc(0, -s * 0.12, s * 0.13, Math.PI, 0);
    x.lineTo(s * 0.13, 0);
    x.lineTo(-s * 0.13, 0);
    x.fill();
    x.strokeStyle = ENCRE;
    x.beginPath();
    x.moveTo(0, -s * 1.8);
    x.lineTo(0, -s * 2.2);
    x.stroke();
    x.fillStyle = ROUGE;
    x.beginPath();
    x.moveTo(0, -s * 2.2);
    x.lineTo(s * 0.4, -s * 2.08);
    x.lineTo(0, -s * 1.95);
    x.fill();
  } else {
    for (const [p, q] of [
      [-s * 0.75, 0],
      [s * 0.1, 0],
      [-s * 0.3, s * 0.32],
    ]) {
      m(p, q - s * 0.42, s * 0.62, s * 0.42);
      x.beginPath();
      x.moveTo(p - s * 0.08, q - s * 0.42);
      x.lineTo(p + s * 0.31, q - s * 0.85);
      x.lineTo(p + s * 0.7, q - s * 0.42);
      x.closePath();
      x.fillStyle = "#a5452f";
      x.fill();
      x.stroke();
    }
  }
  x.restore();
}

// ---- ornaments
const noeud = () => {
  const o = (a) => `<ellipse rx="33" ry="14.500" transform="rotate(${a})"/>`,
    c = (a, k) =>
      `<g fill="none"><g stroke="${ENCRE}" stroke-width="10.500">${o(a)}</g><g stroke="${k}" stroke-width="6.800">${o(a)}</g></g>`,
    r = "#8e2820",
    b = "#3a5274";
  return `<clipPath id="n"><path d="M-9-34H9V-8H-9zM-9 8H9V34H-9z"/></clipPath>${c(45, b)}${c(-45, r)}<g clip-path="url(#n)">${c(45, b)}</g><circle r="6" fill="#e2b954" stroke="${ENCRE}" stroke-width="2.200"/>${[
    [0, -30],
    [30, 0],
    [0, 30],
    [-30, 0],
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.600" fill="#fbf3dc" stroke="${ENCRE}" stroke-width="1.600"/>`)
    .join("")}`;
};
const uri = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
function tresse(v) {
  // one period of the braid : two cords crossing, a golden bead in each eye
  const L = 72,
    h = 26,
    m = h / 2,
    A = 6.4,
    p = (s, a, b) => {
      let d = "";
      for (let i = 0; i <= 24; i++) {
        const t = a + ((b - a) * i) / 24;
        d += (i ? "L" : "M") + (t * L).toFixed(2) + " " + (m + s * A * Math.sin(t * 2 * Math.PI)).toFixed(2);
      }
      return d;
    },
    c = (d, k) =>
      `<path d="${d}" fill="none" stroke="${ENCRE}" stroke-width="5.4"/><path d="${d}" fill="none" stroke="${k}" stroke-width="3.4"/>`,
    r = "#8e2820",
    b = "#3a5274",
    g = `<g>${c(p(1, -0.02, 1.02), r)}${c(p(-1, -0.02, 1.02), b)}${c(p(1, 0.4, 0.6), r)}${[0.25, 0.75].map((t) => `<circle cx="${t * L}" cy="${m}" r="2.6" fill="#c4943d" stroke="${ENCRE}" stroke-width="1"/>`).join("")}</g>`;
  return uri(
    v
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="${h}" height="${L}"><g transform="translate(${h} 0) rotate(90)">${g}</g></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${h}">${g}</svg>`,
  );
}
export function ornements() {
  const s = document.documentElement.style;
  s.setProperty("--tresse-h", tresse(false));
  s.setProperty("--tresse-v", tresse(true));
  s.setProperty(
    "--coin",
    uri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-42 -42 84 84"><rect x="-41" y="-41" width="82" height="82" fill="#ecdcb6" stroke="${ENCRE}" stroke-width="3"/><rect x="-36" y="-36" width="72" height="72" fill="url(#o)" stroke="${ENCRE}" stroke-width="1.600"/><defs><linearGradient id="o" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f7e09a"/><stop offset=".5" stop-color="#d9ac4a"/><stop offset="1" stop-color="#f0d083"/></linearGradient></defs><g transform="scale(.94)">${noeud()}</g></svg>`,
    ),
  );
  const n = 320,
    cv = document.createElement("canvas");
  cv.width = cv.height = n;
  const x = cv.getContext("2d"),
    im = x.createImageData(n, n),
    boucle = (i, j, k, g) => {
      const u = i / k,
        v = j / k,
        N = n / k,
        a = i / n,
        b = j / n,
        f = (p, q) => bruit(p, q, g);
      return (f(u, v) * (1 - a) + f(u - N, v) * a) * (1 - b) + (f(u, v - N) * (1 - a) + f(u - N, v - N) * a) * b;
    },
    g = hasard("papier");
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const v = boucle(i, j, 80, 1) * 7 + boucle(i, j, 20, 2) * 4 + boucle(i, j, 5, 3) * 2.4 + (g() - 0.5) * 5,
        t = (j * n + i) * 4;
      im.data[t] = 234 + v;
      im.data[t + 1] = 217 + v;
      im.data[t + 2] = 179 + v * 0.9;
      im.data[t + 3] = 255;
    }
  x.putImageData(im, 0, 0);
  s.setProperty("--papier", `url(${cv.toDataURL("image/png")})`);
}
