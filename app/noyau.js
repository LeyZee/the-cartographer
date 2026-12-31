// noyau.js - the map itself and everything one can do to it. The same file runs in the window and in the server: same gestures, same result.
// Local units: x to the east, z to the north, y up, in game units (u). Raster row 0 is the northern edge.
import { avecVie, vie } from "./vie.js";
import { lie, suivent, tampon } from "./jumeaux.js";
import { jouable } from "./jouable.js";
import { eclaireTerres } from "./ciels.js";
import { alertesDetours } from "./detours.js";
import { BAS, BOIS, semisDuBois } from "./bois.js";
import { peintPays, vetMonts } from "./biomes.js";
import { placeScene } from "./scenes.js";
import { PEUPLES, VILLES_DU_JEU, peupleDuModele, rangDuModele } from "./peuples.js";
import { CLIMATS, PRIX, TERRE, climatsDe } from "./climats.js";
import { alertesRaccords } from "./raccords.js";
import { effaceSentiers, sentier, surSentier } from "./sentiers.js";
import { adoucit, limites, naturel, peint } from "./sols.js";
import { teint } from "./teinte.js";
import { deplaceTerre } from "./land.js";
import { choisitSiege, marqueSol } from "./rules.js";
import { depeint } from "./painted.js";
import { SEMIS, estMarque, taille as tailleMarque } from "./marques.js";
import { pose as poseFiche } from "./fiches.js";
import { pose as poseCampagne } from "./campagne.js";
import { RANGS_ROUTE, alertesRoutes, cases, redresse, trace } from "./voies.js";
import { alertesRegions, autour, caseP, lieuP, nomme, partage, reclame, tient } from "./regions.js";
import { alertesMers, partageMers } from "./mers.js";
import { alertesCotes, choisitCotes, ouvreQuai, peintCote } from "./cotes.js";
import { LOIN, disque19, malPose, modeleDePort, quaiProche } from "./ports.js";
import { arrive, lies, noue, raccorde, routesSuivent, suit } from "./attaches.js";
import { conclut, prise, releve, repond } from "./adapte.js";
import { alertesPonts, carre, dansLit, posePonts, seuil, surTablier } from "./ponts.js";
export const lisse = (t) => {
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return t * t * (3 - 2 * t);
};
export const borne = (v, a, b) => (v < a ? a : v > b ? b : v);
/** the hex of the game under a place : the odd columns stand half a hex further north */
export const hexDe = (c, x, z) => {
    const q = Math.floor(x / c.UX);
    return [q, Math.floor(c.H - z / c.UZ + (q & 1 ? 0.5 : 0))];
  },
  centreDe = (c, q, l) => [(q + 0.5) * c.UX, (c.H - l - (q & 1 ? 0 : 0.5)) * c.UZ];
const FLOU = [0.0044, 0.054, 0.242, 0.3992, 0.242, 0.054, 0.0044];
/** the slope of the ground, in degrees, as the terrain scripts measure it : a light blur, then the difference over one hex */
export function degres(c, x, z) {
  const s = c.UX / 2;
  let gx = 0,
    gz = 0;
  for (let j = -3; j < 4; j++)
    for (let i = -3; i < 4; i++) {
      const w = FLOU[i + 3] * FLOU[j + 3],
        X = x + i * s,
        Z = z + j * s;
      gx += w * (c.haut(X + s, Z) - c.haut(X - s, Z));
      gz += w * (c.haut(X, Z + s) - c.haut(X, Z - s));
    }
  return (Math.atan(Math.hypot(gx, gz) / (2 * s)) * 180) / Math.PI;
}
export const HEX_U = 0.7165; // mean width of a hex, in u
export const POINTS_PAR_TOUR = 2100; // a guess, never timed in the game
const GUE = 0.86 * POINTS_PAR_TOUR; // marched in game on 22.12.2026 : wading an open river takes 86 % of a turn, the same way by road 6.5 %, and no army stops in the water
const TUILE = 64;
/** the gestures that may raise land out of the water */
export const EMERGENT = new Set(["sculpt", "shape", "ridge"]);
export function hasard(s) {
  let a = 2166136261;
  for (const c of String(s)) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const h2 = (i, j, s) => {
  let a = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0;
  a = Math.imul(a ^ (a >>> 13), 1274126177);
  return (((a ^ (a >>> 16)) >>> 0) / 4294967296) * 2 - 1;
};
/** where the corner of the map stood when the gesture was made : carried into a larger region, a ridge keeps its shape (porte.js) */
export let DU = [0, 0];
export function bruit(x, z, s) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = lisse(x - i),
    v = lisse(z - j);
  return (
    (h2(i, j, s) * (1 - u) + h2(i + 1, j, s) * u) * (1 - v) + (h2(i, j + 1, s) * (1 - u) + h2(i + 1, j + 1, s) * u) * v
  );
}
/** how an object stands : { rot [pitch, yaw, roll] in degrees, size [x, y, z], lift, hold, lean, on, group, lock }. hold "ground" : lift above the ground, "fixed" : lift is the height itself, "on" : lift above the foot of the object "on". lean : how much of the slope it takes, 0 to 1.
 * The rolls come first, then the pitch, then the yaw ; then the slope. The rows of the matrix are where the three axes go */
const fois = (A, B) =>
  [0, 3, 6].flatMap((i) => [0, 1, 2].map((j) => A[i] * B[j] + A[i + 1] * B[j + 3] + A[i + 2] * B[j + 6]));
export function dressee(rot, size, n = null, lean = 0) {
  const [p, y, r] = rot.map((a) => (a * Math.PI) / 180),
    [cp, sp, cy, sy, cr, sr] = [Math.cos(p), Math.sin(p), Math.cos(y), Math.sin(y), Math.cos(r), Math.sin(r)];
  let M = fois(fois([cr, sr, 0, -sr, cr, 0, 0, 0, 1], [1, 0, 0, 0, cp, sp, 0, -sp, cp]), [
    cy,
    0,
    -sy,
    0,
    1,
    0,
    sy,
    0,
    cy,
  ]);
  if (n && lean) {
    const a = Math.acos(Math.min(1, n[1])) * lean,
      l = Math.hypot(n[0], n[2]);
    if (l > 1e-6) {
      const kx = n[2] / l,
        kz = -n[0] / l,
        c = Math.cos(a),
        s = Math.sin(a),
        t = 1 - c;
      M = fois(M, [c + kx * kx * t, kz * s, kx * kz * t, -kz * s, c, kx * s, kx * kz * t, -kx * s, c + kz * kz * t]);
    }
  }
  return M.map((v, i) => v * size[(i / 3) | 0]);
}
/** the way back : what an object placed before all this looks like in those words */
export function couchee(M) {
  const size = [0, 3, 6].map((i) => Math.hypot(M[i], M[i + 1], M[i + 2]) || 1e-6),
    R = M.map((v, i) => v / size[(i / 3) | 0]),
    d = 180 / Math.PI,
    net = (v) => +(+v.toFixed(3) || 0).toFixed(3);
  if (
    R[0] * (R[4] * R[8] - R[5] * R[7]) - R[1] * (R[3] * R[8] - R[5] * R[6]) + R[2] * (R[3] * R[7] - R[4] * R[6]) <
    0
  ) {
    size[0] *= -1;
    for (const i of [0, 1, 2]) R[i] *= -1;
  }
  return {
    rot: [Math.asin(Math.max(-1, Math.min(1, -R[7]))) * d, Math.atan2(R[6], R[8]) * d, Math.atan2(R[1], R[4]) * d].map(
      net,
    ),
    size: size.map((v) => +v.toFixed(5)),
  };
}
export function matrice(lacet, sx, sy, sz) {
  const l = (lacet * Math.PI) / 180,
    c = Math.cos(l),
    s = Math.sin(l);
  return [sx * c, 0, -sx * s, 0, sy, 0, sz * s, 0, sz * c];
}
/** smooth curve through the points, one sample every `pas` u */
export function courbe(P, pas = 0.25) {
  P = P.filter((p, i) => !i || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 1e-3);
  if (P.length < 2) return P.map((p) => [p[0], p[1]]);
  const o = [],
    n = P.length,
    g = (i) =>
      i < 0
        ? [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]]
        : i >= n
          ? [2 * P[n - 1][0] - P[n - 2][0], 2 * P[n - 1][1] - P[n - 2][1]]
          : P[i];
  for (let i = 0; i < n - 1; i++) {
    const a = g(i - 1),
      b = g(i),
      c = g(i + 1),
      d = g(i + 2),
      t1 = Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1e-3,
      t2 = Math.sqrt(Math.hypot(c[0] - b[0], c[1] - b[1])) || 1e-3,
      t3 = Math.sqrt(Math.hypot(d[0] - c[0], d[1] - c[1])) || 1e-3,
      m = Math.max(1, Math.ceil((t2 * t2) / pas));
    const T = (k) => {
        const m1 = c[k] - b[k] + t2 * ((b[k] - a[k]) / t1 - (c[k] - a[k]) / (t1 + t2)),
          m2 = c[k] - b[k] + t2 * ((d[k] - c[k]) / t3 - (d[k] - b[k]) / (t2 + t3));
        return [m1, m2];
      },
      X = T(0),
      Z = T(1);
    for (let j = 0; j < m; j++) {
      const t = j / m,
        t2_ = t * t,
        t3_ = t2_ * t,
        A = 2 * t3_ - 3 * t2_ + 1,
        B = t3_ - 2 * t2_ + t,
        C = -2 * t3_ + 3 * t2_,
        D = t3_ - t2_;
      o.push([A * b[0] + B * X[0] + C * c[0] + D * X[1], A * b[1] + B * Z[0] + C * c[1] + D * Z[1]]);
    }
  }
  o.push([P[n - 1][0], P[n - 1][1]]);
  return o;
}
const longueurs = (c) => {
  const s = [0];
  for (let i = 1; i < c.length; i++) s.push(s[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
  return s;
};
export const moyenne = (v, r) =>
  v.map((_, i) => {
    let s = 0,
      n = 0;
    for (let k = Math.max(0, i - r); k <= Math.min(v.length - 1, i + r); k++) {
      s += v[k];
      n++;
    }
    return s / n;
  });

export class Cases {
  constructor(w, d) {
    this.w = w;
    this.size = d ? d.size : 0;
    this.t = new Map(d ? d.t : []);
    this.moi = new Set();
  }
  has(i) {
    const x = i % this.w,
      y = (i / this.w) | 0,
      q = this.t.get((y >> 6) * 4096 + (x >> 6));
    return !!q && q[(y & 63) * 64 + (x & 63)] === 1;
  }
  met(i, v) {
    const x = i % this.w,
      y = (i / this.w) | 0,
      k = (y >> 6) * 4096 + (x >> 6),
      p = (y & 63) * 64 + (x & 63);
    let q = this.t.get(k);
    if ((q ? q[p] : 0) === v) return false;
    if (!this.moi.has(k)) {
      q = q ? q.slice() : new Uint8Array(4096);
      this.t.set(k, q);
      this.moi.add(k);
    }
    q[p] = v;
    this.size += v ? 1 : -1;
    return true;
  }
  add(i) {
    this.met(i, 1);
    return this;
  }
  delete(i) {
    return this.met(i, 0);
  }
  copie() {
    this.moi = new Set();
    return new Cases(this.w, this);
  }
  /** row by row : [row, first cell, last cell] */
  bandes() {
    const o = [],
      R = new Map();
    for (const k of this.t.keys()) {
      const b = (k / 4096) | 0;
      R.has(b) || R.set(b, []);
      R.get(b).push(k % 4096);
    }
    for (const b of [...R.keys()].sort((a, z) => a - z)) {
      const l = R.get(b).sort((a, z) => a - z),
        Q = l.map((a) => this.t.get(b * 4096 + a));
      for (let y = 0; y < 64; y++) {
        let d = -1,
          f = -2;
        l.forEach((a, n) => {
          const q = Q[n];
          for (let x = 0; x < 64; x++)
            if (q[y * 64 + x]) {
              const X = a * 64 + x;
              if (X !== f + 1) {
                if (d >= 0) o.push([b * 64 + y, d, f]);
                d = X;
              }
              f = X;
            }
        });
        if (d >= 0) o.push([b * 64 + y, d, f]);
      }
    }
    return o;
  }
  *[Symbol.iterator]() {
    for (const [y, a, z] of this.bandes()) for (let x = a; x <= z; x++) yield y * this.w + x;
  }
}

export class Carte {
  constructor(sc, b) {
    avecVie(sc);
    this.sc = sc;
    this.base = b.sommets ? b : { dessus: b.dessus };
    [this.LX, this.LZ] = sc.u;
    [this.W, this.H] = sc.hex;
    this.UX = sc.UX;
    this.UZ = sc.UZ;
    this.cl = sc.classes;
    const [w, h] = sc.relief;
    this.H0 = b.relief;
    this.S0 = b.sols;
    this.C = {
      H: { a: b.relief.slice(), w, h },
      S: { a: b.sols.slice(), w: this.W * (sc.res?.sols || 8), h: this.H * (sc.res?.sols || 8) },
      T: { a: b.classes.slice(), w: this.W * 4, h: this.H * 4 },
      R: { a: b.routes.slice(), w: this.W * 4, h: this.H * 4 },
      P: { a: b.partage ? b.partage.slice() : new Uint16Array(this.W * this.H), w: this.W, h: this.H },
      B: { a: b.cotes ? b.cotes.slice() : new Uint8Array(this.W * this.H), w: this.W, h: this.H },
    };
    this.regions = (b.regions || []).map((r) => ({ ...r }));
    this.clos = b.clos || null;
    this.inst = new Map(sc.instances.map((i) => [i.id, i]));
    this.villes = sc.villes.map((v) => ({
      ...v,
      ...(b.sans?.includes(v.nom) || b.sans?.includes(v.en) ? { sans: 1 } : {}),
    }));
    this.lieux = sc.lieux.map((l, i) => ({ id: "l" + i, ...l }));
    this.eau = sc.eau.map((e, i) => ({ id: "e" + i, ...e }));
    this.chemins = [];
    this.sentiers = [];
    this.lacs = [];
    if (sc.large) {
      const s = new Cases(this.W * 4),
        a = this.C.T.a;
      for (let i = 0; i < a.length; i++) if (a[i] === sc.classes.mer) s.add(i);
      if (s.size) this.lacs.push({ id: "sea", nom: sc.large.nom, y: sc.large.y, s, mer: 1 });
    }
    this.armees = (sc.armees || []).map((a) => ({ ...a }));
    this.fiches = {};
    this.campagne = {};
    this.essences = Object.keys(sc.arbres);
    this.arb = [];
    this.essences.forEach((k, e) => {
      const { d, n } = sc.arbres[k];
      for (let i = d; i < d + n; i++)
        this.arb.push({
          x: b.arbres[4 * i],
          z: b.arbres[4 * i + 1],
          l: b.arbres[4 * i + 2],
          t: b.arbres[4 * i + 3],
          e,
          mort: 0,
        });
    });
    depeint(this, b.peint);
    this.passe = [];
    this.futur = [];
    this.rec = null;
    this.sale = {};
    this.toutSale();
  }
  toutSale() {
    for (const k in this.C) this.sale[k] = [0, 0, this.C[k].w, this.C[k].h];
    this.sale.inst = this.sale.arb = this.sale.eau = this.sale.noms = true;
  }
  // ---- reading
  hex(x, z) {
    const [q, l] = hexDe(this, x, z);
    return [q, l === this.H && z >= 0 ? l - 1 : l];
  }
  centre(c, r) {
    return [(c + 0.5) * this.UX, (this.H - r - 0.5) * this.UZ];
  }
  lire(a, x, z) {
    const { w, h } = this.C.H,
      i = borne((x / this.LX) * w - 0.5, 0, w - 1.001),
      j = borne(((this.LZ - z) / this.LZ) * h - 0.5, 0, h - 1.001),
      i0 = i | 0,
      j0 = j | 0,
      u = i - i0,
      v = j - j0,
      k = j0 * w + i0;
    return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + w] * (1 - u) + a[k + w + 1] * u) * v;
  }
  haut(x, z) {
    return this.lire(this.C.H.a, x, z);
  }
  /** where the game's camera rests over a place. It has its own height map, the highest point of each block of two hexes ; the mean of the blocks around was the closest to twelve photos (22.12.2026, 0.23 u off on average) : a fit, not the game's own formula */
  visee(x, z) {
    const { UX, UZ } = this.sc,
      q = Math.floor(x / UX / 2),
      r = Math.floor((this.LZ - z) / UZ / 2);
    let s = 0,
      n = 0;
    for (let j = r - 1; j <= r + 1; j++)
      for (let i = q - 1; i <= q + 1; i++) {
        if (i < 0 || j < 0 || i * 2 * UX >= this.LX || j * 2 * UZ >= this.LZ) continue;
        let m = -9;
        for (let v = 0; v < 8; v++)
          for (let u = 0; u < 8; u++)
            m = Math.max(
              m,
              this.haut(
                Math.min((i + (u + 0.5) / 8) * 2 * UX, this.LX),
                Math.max(this.LZ - (j + (v + 0.5) / 8) * 2 * UZ, 0),
              ),
            );
        s += m > 0 ? m : 1.03;
        n++;
      }
    return n ? s / n : this.haut(x, z);
  }
  ecart(x, z) {
    return this.lire(this.C.H.a, x, z) - this.lire(this.H0, x, z);
  }
  val(k, x, z) {
    const c = this.C[k];
    return c.a[
      borne((((this.LZ - z) / this.LZ) * c.h) | 0, 0, c.h - 1) * c.w + borne(((x / this.LX) * c.w) | 0, 0, c.w - 1)
    ];
  }
  classe(x, z) {
    const v = this.val("T", x, z);
    return Object.keys(this.cl).find((k) => this.cl[k] === v) || "?";
  }
  /** the slope of the ground under an object, felt over its own width */
  normale(x, z, r = 0.3) {
    r = borne(r, 0.15, 2);
    const h = (a, b) => this.haut(borne(a, 0, this.LX), borne(b, 0, this.LZ)),
      a = (h(x - r, z) - h(x + r, z)) / (2 * r),
      b = (h(x, z - r) - h(x, z + r)) / (2 * r),
      l = Math.hypot(a, 1, b);
    return [a / l, 1 / l, b / l];
  }
  /** the matrix it is drawn and exported with : leaning objects follow the ground as it changes */
  mDe(i) {
    const t = i.t;
    return t?.lean && t.hold !== "fixed" && i.s !== "mont"
      ? dressee(t.rot, t.size, this.normale(i.p[0], i.p[2], this.rayon(i)), t.lean)
      : i.M;
  }
  yDe(i) {
    const t = i.t;
    if (t?.hold === "fixed") return t.lift;
    if (t?.hold === "on") {
      const q = this.inst.get(t.on);
      if (q && q !== i) return this.yDe(q) + t.lift;
    }
    return i.fixe ? i.p[1] : i.s === "mont" ? this.haut(i.p[0], i.p[2]) + i.p[1] : i.p[1] + this.ecart(i.p[0], i.p[2]);
  }
  rayon(i) {
    const m = this.sc.modeles[i.m],
      M = i.M,
      ex = Math.max(-m.lo[0], m.hi[0]),
      ez = Math.max(-m.lo[2], m.hi[2]);
    return (ex * Math.hypot(M[0], M[2]) + ez * Math.hypot(M[6], M[8])) / 2;
  }
  hauteurObjet(i) {
    return this.sc.modeles[i.m].hi[1] * i.M[4];
  }
  // ---- recording : tiles are copied the first time a gesture touches them
  touche(k, x0, y0, x1, y1) {
    const c = this.C[k];
    x0 = Math.max(0, x0);
    y0 = Math.max(0, y0);
    x1 = Math.min(c.w, x1);
    y1 = Math.min(c.h, y1);
    if (x1 <= x0 || y1 <= y0) return null;
    for (let b = (y0 / TUILE) | 0; (b <= (y1 - 1) / TUILE) | 0; b++)
      for (let a = (x0 / TUILE) | 0; (a <= (x1 - 1) / TUILE) | 0; a++) {
        const q = k + ":" + a + ":" + b;
        if (!this.rec.t.has(q)) this.rec.t.set(q, this.copie(k, a, b));
      }
    this.salir(k, x0, y0, x1, y1);
    return [x0, y0, x1, y1];
  }
  salir(k, x0, y0, x1, y1) {
    if (k === "P") this.partageN = (this.partageN || 0) + 1;
    if (k === "T" || k === "R") {
      const f = this.foule;
      this.foule = f
        ? [Math.min(f[0], x0), Math.min(f[1], y0), Math.max(f[2], x1), Math.max(f[3], y1)]
        : [x0, y0, x1, y1];
    }
    const s = this.sale[k];
    this.sale[k] = s
      ? [Math.min(s[0], x0), Math.min(s[1], y0), Math.max(s[2], x1), Math.max(s[3], y1)]
      : [x0, y0, x1, y1];
  }
  copie(k, a, b) {
    const c = this.C[k],
      x = a * TUILE,
      y = b * TUILE,
      w = Math.min(TUILE, c.w - x),
      h = Math.min(TUILE, c.h - y),
      o = new c.a.constructor(w * h);
    for (let j = 0; j < h; j++) o.set(c.a.subarray((y + j) * c.w + x, (y + j) * c.w + x + w), j * w);
    return o;
  }
  echange(k, a, b, o) {
    const n = this.copie(k, a, b),
      c = this.C[k],
      x = a * TUILE,
      y = b * TUILE,
      w = Math.min(TUILE, c.w - x),
      h = Math.min(TUILE, c.h - y);
    for (let j = 0; j < h; j++) c.a.set(o.subarray(j * w, j * w + w), (y + j) * c.w + x);
    this.salir(k, x, y, x + w, y + h);
    return n;
  }
  ouvre(op) {
    DU = op.du || [0, 0];
    this.rec = {
      op,
      t: new Map(),
      i: new Map(),
      a0: this.arb.length,
      a1: 0,
      morts: [],
      v: this.villes,
      l: this.lieux,
      e: this.eau,
      w: this.lacs,
      c: this.chemins,
      u: this.sentiers,
      s: this.armees,
      f: this.fiches,
      cp: this.campagne,
      r: this.regions,
      n: 0,
    };
    this.futur = [];
  }
  ferme() {
    const r = this.rec;
    if (r.lits) {
      r.dit = conclut(this, (o) => GESTES[o.op](this, o));
      r.riv = r.lits = null;
    }
    if (r.op.emerge) emerge(this);
    delete r.op.g;
    delete r.op.v;
    delete r.op.m;
    r.a1 = this.arb.length;
    this.passe.push(r);
    this.rec = null;
    DU = [0, 0];
    return r;
  }
  garde(id) {
    if (!this.rec.i.has(id)) this.rec.i.set(id, this.inst.get(id) || null);
    this.sale.inst = true;
  }
  pose(m, x, z, lacet, e, s, plus = {}) {
    if (!this.sc.modeles[m]) return null;
    const id = `${this.rec.op.id}.${this.rec.n++}`,
      [sx, sy, sz] = Array.isArray(e) ? e : [e, e, e];
    this.garde(id);
    const i = {
      id,
      m,
      M: matrice(lacet, sx, sy, sz),
      p: [x, s === "mont" ? 0 : this.haut(x, z) - this.ecart(x, z) + (plus.dy || 0), z],
      s,
      ...plus,
    };
    this.inst.set(id, i);
    return i;
  }
  ote(id) {
    const i = this.inst.get(id);
    if (!i) return;
    this.garde(id);
    this.inst.delete(id);
    if (i.ville) {
      this.villes = this.villes.filter((v) => v.nom !== i.ville);
      this.sale.noms = true;
    }
  }
  plante(x, z, e, g, t = 0.45) {
    if (x < 0.1 || z < 0.1 || x > this.LX - 0.1 || z > this.LZ - 0.1) return;
    this.arb.push({ x, z, l: g() * 6.283, t, e, mort: 0 });
    this.sale.arb = true;
  }
  coupe(f) {
    for (let i = 0; i < this.arb.length; i++) {
      const a = this.arb[i];
      if (!a.mort && f(a.x, a.z)) {
        a.mort = 1;
        this.rec.morts.push(i);
        this.sale.arb = true;
      }
    }
  }
  annule() {
    const r = this.passe.pop();
    if (!r) return null;
    this.bascule(r);
    if (r.a1 > r.a0) {
      r.semis = this.arb.splice(r.a0);
      this.sale.arb = true;
    }
    for (const i of r.morts) this.arb[i] && ((this.arb[i].mort = 0), (this.sale.arb = true));
    this.futur.push(r);
    return r.op;
  }
  refait() {
    const r = this.futur.pop();
    if (!r) return null;
    if (r.neuf) {
      const fu = this.futur;
      try {
        this.applique(r.op);
      } finally {
        this.futur = fu;
      }
      return r.op;
    }
    this.bascule(r);
    if (r.semis) {
      this.arb.push(...r.semis);
      this.sale.arb = true;
    }
    for (const i of r.morts) {
      this.arb[i].mort = 1;
      this.sale.arb = true;
    }
    this.passe.push(r);
    return r.op;
  }
  bascule(r) {
    for (const [q, o] of r.t) {
      const [k, a, b] = q.split(":");
      r.t.set(q, this.echange(k, +a, +b, o));
    }
    for (const [id, o] of r.i) {
      const n = this.inst.get(id) || null;
      o ? this.inst.set(id, o) : this.inst.delete(id);
      r.i.set(id, n);
      this.sale.inst = true;
    }
    [this.villes, r.v] = [r.v, this.villes];
    [this.lieux, r.l] = [r.l, this.lieux];
    [this.eau, r.e] = [r.e, this.eau];
    [this.lacs, r.w] = [r.w, this.lacs];
    [this.chemins, r.c] = [r.c, this.chemins];
    [this.sentiers, r.u] = [r.u, this.sentiers];
    [this.armees, r.s] = [r.s, this.armees];
    [this.fiches, r.f] = [r.f, this.fiches];
    [this.campagne, r.cp] = [r.cp, this.campagne];
    [this.regions, r.r] = [r.r, this.regions];
    this.sale.eau = this.sale.noms = true;
  }
  // ---- walking over the pixels of a layer around a disc or a curve
  disque(k, x, z, r, f) {
    const c = this.C[k],
      kx = c.w / this.LX,
      kz = c.h / this.LZ,
      b = this.touche(
        k,
        Math.floor((x - r) * kx),
        Math.floor((this.LZ - z - r) * kz),
        Math.ceil((x + r) * kx) + 1,
        Math.ceil((this.LZ - z + r) * kz) + 1,
      );
    if (!b) return;
    for (let j = b[1]; j < b[3]; j++) {
      const dz = this.LZ - (j + 0.5) / kz - z;
      for (let i = b[0]; i < b[2]; i++) {
        const dx = (i + 0.5) / kx - x,
          d = Math.hypot(dx, dz);
        if (d < r) f(j * c.w + i, d, x + dx, z + dz);
      }
    }
  }
  /** f(index, distance, rank along the curve, x, z) for each pixel closer than r to the curve */
  long(k, P, r, f) {
    const c = this.C[k],
      kx = c.w / this.LX,
      kz = c.h / this.LZ;
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (const [x, z] of P) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    const bx = Math.max(0, Math.floor((x0 - r) * kx)),
      by = Math.max(0, Math.floor((this.LZ - z1 - r) * kz)),
      ex = Math.min(c.w, Math.ceil((x1 + r) * kx) + 1),
      ey = Math.min(c.h, Math.ceil((this.LZ - z0 + r) * kz) + 1),
      w = ex - bx,
      h = ey - by;
    if (w <= 0 || h <= 0) return;
    const D = new Float32Array(w * h).fill(r),
      T = new Float32Array(w * h).fill(-1),
      n = Math.max(P.length - 1, 1);
    for (let s = 0; s < n; s++) {
      const [ax, az] = P[s],
        [px, pz] = P[Math.min(s + 1, P.length - 1)],
        ux = px - ax,
        uz = pz - az,
        l2 = ux * ux + uz * uz || 1e-9;
      const i0 = Math.max(bx, Math.floor((Math.min(ax, px) - r) * kx)),
        i1 = Math.min(ex, Math.ceil((Math.max(ax, px) + r) * kx) + 1),
        j0 = Math.max(by, Math.floor((this.LZ - Math.max(az, pz) - r) * kz)),
        j1 = Math.min(ey, Math.ceil((this.LZ - Math.min(az, pz) + r) * kz) + 1);
      for (let j = j0; j < j1; j++) {
        const z = this.LZ - (j + 0.5) / kz;
        for (let i = i0; i < i1; i++) {
          const x = (i + 0.5) / kx,
            t = borne(((x - ax) * ux + (z - az) * uz) / l2, 0, 1),
            d = Math.hypot(x - ax - t * ux, z - az - t * uz),
            q = (j - by) * w + i - bx;
          if (d < D[q]) {
            D[q] = d;
            T[q] = s + t;
          }
        }
      }
    }
    for (let b = by; b < ey; b += TUILE - (b % TUILE))
      for (let a = bx; a < ex; a += TUILE - (a % TUILE)) {
        let vu = false;
        const B = Math.min(ey, (Math.floor(b / TUILE) + 1) * TUILE),
          A = Math.min(ex, (Math.floor(a / TUILE) + 1) * TUILE);
        for (let j = b; j < B && !vu; j++)
          for (let i = a; i < A; i++)
            if (T[(j - by) * w + i - bx] >= 0) {
              vu = true;
              break;
            }
        if (vu) this.touche(k, a, b, A, B);
      }
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const q = j * w + i;
        if (T[q] >= 0) f((j + by) * c.w + i + bx, D[q], T[q], (i + bx + 0.5) / kx, this.LZ - (j + by + 0.5) / kz);
      }
  }
  pres(P, x, z) {
    let m = 1e9,
      k = 0;
    for (let i = 0; i < P.length; i++) {
      const d = Math.hypot(P[i][0] - x, P[i][1] - z);
      if (d < m) {
        m = d;
        k = i;
      }
    }
    return [m, k];
  }
  sol(n, x, z) {
    const N = this.sc.noms_sols,
      q =
        n +
        (n.startsWith("underlay")
          ? Math.floor(bruit((x - DU[0]) / 3, (z - DU[1]) / 3, 21) + 1) % 2
          : borne(Math.floor(bruit((x - DU[0]) / 3, (z - DU[1]) / 3, 21) * 1.6 + 2), 0, 3));
    return N[q] ?? N[n + "0"] ?? N[n];
  }
  // ---- gestures
  applique(op) {
    if (!Object.hasOwn(GESTES, op.op)) throw Error("Unknown gesture: " + op.op);
    const fu = this.futur;
    this.ouvre(op);
    try {
      GESTES[op.op](this, op);
      suivent(this, op, { assied });
    } catch (e) {
      this.rec.lits = null;
      this.ferme();
      this.annule();
      this.futur = fu;
      throw e;
    }
    return this.ferme();
  } // a refused gesture leaves everything as it was, what can be redone included
  /** the map without one gesture : the later ones are played again on top. What no longer fits comes back in `lost` */
  sans(id) {
    const k = this.passe.findIndex((r) => r.op.id === id);
    if (k < 0) return null;
    const fu = this.futur.map((r) => ({ op: r.op, neuf: 1 })),
      op = this.passe[k].op,
      l = this.passe.slice(k + 1).map((r) => structuredClone(r.op)),
      lost = [];
    while (this.passe.length > k) this.annule();
    for (const o of l)
      try {
        this.applique(o);
      } catch (e) {
        lost.push({ op: o, why: e.message });
      }
    this.futur = [...fu, { op, neuf: 1 }];
    return { op, lost };
  }
  /** the same map with one gesture made otherwise, at the same place in the order */
  remplace(id, op) {
    const k = this.passe.findIndex((r) => r.op.id === id);
    if (k < 0) return null;
    const l = this.passe.slice(k + 1).map((r) => structuredClone(r.op)),
      lost = [];
    while (this.passe.length > k) this.annule();
    for (const o of [op, ...l])
      try {
        this.applique(o);
      } catch (e) {
        lost.push({ op: o, why: e.message });
      }
    this.futur = [];
    return { op, lost };
  }
  /** a stroke in progress : same dabs, one by one */
  trait(op, x, z) {
    TOUCHES[op.op](this, op, x, z);
  }
  /** a place where the ground moves, and the rivers there that answer it. A gesture made before that rule does not carry the word */
  remue(op, x, z, r, f) {
    if (op.adapt && this.eau.length) releve(this, x, z, r);
    f();
    if (op.adapt) repond(this);
  }
}
/** bytes written as text, runs of the same value shortened : [value, count] pairs */
const octets = (s) => {
  const b = Uint8Array.from(atob(s.slice(1)), (q) => q.charCodeAt(0));
  if (s[0] !== "r") return b;
  let n = 0;
  for (let i = 1; i < b.length; i += 2) n += b[i] + 1;
  const o = new Uint8Array(n);
  n = 0;
  for (let i = 0; i < b.length; i += 2) {
    o.fill(b[i], n, n + b[i + 1] + 1);
    n += b[i + 1] + 1;
  }
  return o;
};
const pts = (op) => {
  if (
    !Array.isArray(op.points) ||
    !op.points.length ||
    op.points.some((p) => !Number.isFinite(p[0]) || !Number.isFinite(p[1]))
  )
    throw Error("This gesture needs a list of points");
  return op.points;
};
const seme = (P) => (P.length > 1 ? courbe(P, 0.8) : P),
  traces = (op) => (op.exact ? pts(op) : seme(pts(op))); // exact : drawn live by a hand, every dab is already in the list
/** which trees grow at this height : deciduous below, conifers above, snow on the tops, with a soft and uneven limit */
const ETAGES = {
  lowland: ["tree_large_01", "tree_large_02", "tree_large_03", "tree_large_04", "tree_small_01", "tree_small_02"],
  mountain: ["tree_large_mtn_01", "tree_large_mtn_02", "tree_large_mtn_04", "tree_small_03"],
  snow: ["tree_small_snow_01", "tree_small_snow_02", "tree_small_snow_03", "tree_small_snow_04"],
  shrubs: ["shrubs_01", "shrubs_02", "shrubs_03", "shrubs_04"],
};
const essences = (c, k) => (ETAGES[k] || []).map((n) => c.essences.indexOf(n)).filter((e) => e >= 0),
  pente = (c, x, z, d = 0.4) =>
    Math.hypot(c.haut(x + d, z) - c.haut(x - d, z), c.haut(x, z + d) - c.haut(x, z - d)) / (2 * d);
function boisNaturel(c, op, x, z) {
  const B = Object.hasOwn(BOIS, String(op.species)) ? BOIS[op.species] : null,
    r = op.radius,
    e = c.cl,
    base = 0.62 / Math.sqrt((op.density || 1) * (B?.thick || 1)),
    n = Math.ceil(((3.1416 * r * r) / (base * base)) * 0.55),
    sn = c.sc.neige || 99;
  op.g ??= hasard(op.id);
  if (!op.v) {
    const bas = op.sown && !B?.low && c.essences.map((n) => BAS.test(n));
    op.v = c.arb.filter((a) => !a.mort && !(bas && bas[a.e])).map((a) => [a.x, a.z]);
  }
  op.m ??= {
    k: Object.fromEntries(Object.keys(ETAGES).map((k) => [k, essences(c, k)])),
    b: B && semisDuBois(op.species, c.essences),
    monts: [...c.inst.values()].filter((i) => i.s === "mont").map((i) => [i.p[0], i.p[2], (c.rayon(i) * 0.72) ** 2]),
  };
  if (B && !op.m.b.tas.length)
    throw Error("The trees of this land come from the game. Show where it is: Help, then Tools and folders");
  const pr = op.v.filter((a) => Math.abs(a[0] - x) < r + 1 && Math.abs(a[1] - z) < r + 1),
    monts = op.m.monts.filter((m) => (m[0] - x) ** 2 + (m[1] - z) ** 2 < (r + 14) ** 2),
    g = op.g,
    bord = (X, Z) =>
      r *
      (op.loose
        ? borne(
            0.66 +
              0.62 * bruit((X - DU[0]) / 4.2, (Z - DU[1]) / 4.2, 19) +
              0.16 * bruit((X - DU[0]) / 1.5, (Z - DU[1]) / 1.5, 14),
            0,
            1,
          )
        : 0.8 + 0.2 * bruit((X - DU[0]) / 1.5, (Z - DU[1]) / 1.5, 14)); // loose : bays, tongues and gaps, so that a line of points never makes a roll of trees
  for (let k = 0; k < n; k++) {
    const t = g() * 6.283,
      q = r * Math.sqrt(g()),
      X = x + q * Math.cos(t),
      Z = z + q * Math.sin(t),
      u = g(),
      w = g();
    if (q > bord(X, Z) || (op.masque && !op.masque(X, Z))) continue;
    const lis = q > r * 0.74,
      clair = Math.max(0, -bruit((X - DU[0]) / 2.8, (Z - DU[1]) / 2.8, 15) - 0.15),
      pas = base * (1 + 1.5 * clair) * (lis ? 1.12 : 1);
    if (
      pr.some((p) => (p[0] - X) ** 2 + (p[1] - Z) ** 2 < pas * pas) ||
      c.val("R", X, Z) ||
      [e.riviere, e.riviere_infranchissable, e.lac, e.mer, e.fleuve_navigable].includes(c.val("T", X, Z)) ||
      c.villes.some((v) => (v.x - X) ** 2 + (v.z - Z) ** 2 < 4.8) ||
      monts.some((m) => (m[0] - X) ** 2 + (m[1] - Z) ** 2 < m[2]) ||
      pente(c, X, Z) > 0.62 + 0.4 * w
    )
      continue;
    const hh = (c.haut(X, Z) + 0.9 * bruit((X - DU[0]) / 2.2, (Z - DU[1]) / 2.2, 16)) / sn,
      et =
        op.species !== "auto"
          ? op.species || "lowland"
          : (op.snow === "seen" ? hh > 1 || (c.sc.noms_sols && blanc(c).has(c.val("S", X, Z))) : hh > 0.84)
            ? "snow"
            : hh > 0.36
              ? "mountain"
              : "lowland",
      L = B
        ? lis && u < 0.3 && op.m.b.lisiere.length
          ? op.m.b.lisiere
          : op.m.b.tas
        : lis && u < 0.3 && op.m.k.shrubs.length
          ? op.m.k.shrubs
          : op.m.k[et].length
            ? op.m.k[et]
            : op.m.k.lowland;
    if (!L?.length) continue;
    const e1 =
      L[
        borne(
          Math.floor(
            (((bruit((X - DU[0]) / 3.1, (Z - DU[1]) / 3.1, 17) + 1) / 2) * 0.75 + g() * 0.5 - 0.12) * L.length,
          ),
          0,
          L.length - 1,
        )
      ];
    c.plante(X, Z, e1, g, 0.45 * (lis ? 0.62 + 0.4 * w : 0.78 + 0.46 * w));
    op.v.push([X, Z]);
    pr.push([X, Z]); // the same kinds stand together
  }
  if (op.species === "shrubs" || (B && !B.wood)) return;
  const T = c.C.T.a,
    S = c.C.S.a;
  c.disque("T", x, z, r, (i, d, X, Z) => {
    if (
      d < bord(X, Z) * 0.95 &&
      (!op.masque || op.masque(X, Z)) &&
      [e.plaine, e.prairie].includes(T[i]) &&
      !c.val("R", X, Z)
    )
      T[i] = e.bois;
  });
  if (!B?.bare && !op.keep)
    c.disque("S", x, z, r, (i, d, X, Z) => {
      if (
        d < bord(X, Z) * (0.94 + 0.1 * bruit((X - DU[0]) * 1.7, (Z - DU[1]) * 1.7, 4)) &&
        (!op.masque || op.masque(X, Z)) &&
        !c.val("R", X, Z)
      ) {
        const v = c.sol("underlay_forest", X, Z);
        if (v != null) S[i] = v;
      }
    });
}
/** the trees under the brush change their kind and keep their place : what stands there already right is left alone, and so is what this gesture has just changed */
function changeBois(c, op, x, z) {
  const B = Object.hasOwn(BOIS, String(op.species)) ? BOIS[op.species] : null,
    r = op.radius,
    sn = c.sc.neige || 99;
  if (B && c.sc.royaume) throw Error("The woods of the other lands belong to a region: open one in detail first");
  op.g ??= hasard(op.id);
  op.m ??= {
    fin: c.arb.length,
    k: Object.fromEntries(Object.keys(ETAGES).map((k) => [k, essences(c, k)])),
    b: B && semisDuBois(op.species, c.essences),
    h: new Set(HERBES(c)),
  };
  if (B && !op.m.b.tas.length)
    throw Error("The trees of this land come from the game. Show where it is: Help, then Tools and folders");
  for (let i = 0; i < op.m.fin; i++) {
    const a = c.arb[i];
    if (a.mort || op.m.h.has(a.e) || Math.hypot(a.x - x, a.z - z) >= r) continue;
    const X = a.x,
      Z = a.z,
      hh = (c.haut(X, Z) + 0.9 * bruit((X - DU[0]) / 2.2, (Z - DU[1]) / 2.2, 16)) / sn;
    const et =
        op.species && op.species !== "auto"
          ? op.species
          : (op.snow === "seen" ? hh > 1 || (c.sc.noms_sols && blanc(c).has(c.val("S", X, Z))) : hh > 0.84)
            ? "snow"
            : hh > 0.36
              ? "mountain"
              : "lowland",
      L = B ? op.m.b.tas : op.m.k[et]?.length ? op.m.k[et] : op.m.k.lowland;
    if (!L?.length || L.includes(a.e)) continue;
    const e =
      L[
        borne(
          Math.floor(
            (((bruit((X - DU[0]) / 3.1, (Z - DU[1]) / 3.1, 17) + 1) / 2) * 0.75 + op.g() * 0.5 - 0.12) * L.length,
          ),
          0,
          L.length - 1,
        )
      ];
    a.mort = 1;
    c.rec.morts.push(i);
    c.plante(X, Z, e, op.g, 0.45 * (0.78 + 0.46 * op.g()));
  }
}
/** the grounds covered with snow : white trees grow there and above the snow line, not on every high hill */
const blanc = (c) =>
  (c.solsBlancs ??= new Set(
    Object.entries(c.sc.noms_sols || {})
      .filter(([n]) => /^snow/.test(n))
      .map(([, v]) => v),
  ));
/** fields in parcels that share one lie of the land, boulders in heaps, flowers in drifts. What a dab has already covered is not covered twice */
/** a parcel w by d under a model of crop at scale s : as many rows side by side as it takes, each a little longer or shorter than its neighbour. The game's rows are .3 to .4 of their model (measured on Immortal Empires), never stretched over a whole parcel : seen in the game on 25.12.2026, they stood taller than the houses */
const rangs = (q, w, d, s, g) => {
  const X = q.hi[0] - q.lo[0],
    Y = q.hi[2] - q.lo[2],
    nx = borne(Math.round(w / (X * s)), 1, 6),
    nz = borne(Math.round(d / (Y * s)), 1, 6),
    o = [];
  for (let a = 0; a < nx; a++)
    for (let b = 0; b < nz; b++) {
      const sx = (w / nx / X) * 0.92,
        sz = (d / nz / Y) * (0.8 + 0.24 * g()),
        sy = s * (0.88 + 0.24 * g());
      o.push({
        x: ((a + 0.5) * w) / nx - w / 2 - ((q.lo[0] + q.hi[0]) / 2) * sx,
        z: ((b + 0.5) * d) / nz - d / 2 - ((q.lo[2] + q.hi[2]) / 2) * sz + (g() - 0.5) * 0.05,
        size: [sx, sy, sz].map(net3),
      });
    }
  return o;
};
const CULTURES = [
    ["farm_wheat", 0.24],
    ["farm_wheat", 0.24],
    ["farm_crop", 0.18],
    ["farm_vineyard", 0.27],
  ],
  CHAMP = [0.62, 0.66],
  modelesDe = (c, r) =>
    Object.keys(c.sc.modeles)
      .filter((m) => c.sc.modeles[m].sorte === "objet" && !c.sc.modeles[m].plus && r.test(m))
      .sort();
const PARURE = /farm_(wheat|crop|vineyard)|rocks\/|gen_rock|stone_0/,
  HERBES = (c) => c.essences.map((n, e) => (/^(shrubs|grass)_/.test(n) ? e : -1)).filter((e) => e >= 0);
function pare(c, op, x, z) {
  const r = op.radius,
    e = c.cl,
    mode = op.mode,
    g = (op.g ??= hasard(op.id)),
    den = op.density || 1,
    bord = (X, Z) => r * (0.86 + 0.14 * bruit((X - DU[0]) / 1.4, (Z - DU[1]) / 1.4, 51));
  if (mode === "clear") {
    const B = new Set(HERBES(c));
    for (const i of [...c.inst.values()])
      if (i.s === "objet" && !i.fixe && (PARURE.test(i.m) || estMarque(i.m)) && Math.hypot(i.p[0] - x, i.p[2] - z) < r)
        c.ote(i.id);
    for (let i = 0; i < c.arb.length; i++) {
      const a = c.arb[i];
      if (!a.mort && B.has(a.e) && Math.hypot(a.x - x, a.z - z) < r) {
        a.mort = 1;
        c.rec.morts.push(i);
        c.sale.arb = true;
      }
    }
    return;
  }
  const m = (op.m ??= (() => {
    let a = 0,
      d0 = 14;
    const k = pts(op)[0];
    for (let j = -28; j <= 28; j++)
      for (let i = -28; i <= 28; i++) {
        const X = k[0] + i / 2,
          Z = k[1] + j / 2,
          d = Math.hypot(i, j) / 2;
        if (d < d0 && c.val("R", X, Z)) {
          d0 = d;
          let s = -1;
          for (let q = 0; q < 24; q++) {
            const t = q * 0.1309,
              n = [-2.4, -1.6, -0.8, 0.8, 1.6, 2.4].filter((u) =>
                c.val("R", X + u * Math.cos(t), Z + u * Math.sin(t)),
              ).length;
            if (n > s) {
              s = n;
              a = t;
            }
          }
        }
      } // the furrows follow the nearest road
    return {
      a,
      o: k,
      vus: new Set(),
      cult: CULTURES.map(([q, h]) => {
        const r = new RegExp(q),
          jeu = op.rows
            ? Object.keys(c.sc.modeles)
                .filter((m) => c.sc.modeles[m].sorte === "objet" && !Object.hasOwn(CROQUIS, m) && r.test(m))
                .sort()
            : [];
        return [jeu.length ? jeu : modelesDe(c, r), h, jeu.length > 0];
      }),
      roc: ((l) => (l.length ? l : modelesDe(c, /rocks\/|gen_rock|stone_0/)))(
        op.rows
          ? Object.values(CROQUIS)
              .map((q) => q[0])
              .filter((m) => /gen_rocks\//.test(m) && c.sc.modeles[m])
          : [],
      ),
      fl: HERBES(c).filter((q) => /^shrubs_0/.test(c.essences[q])),
      sol: Object.fromEntries(Object.entries(SEMIS).map(([k, l]) => [k, l.filter((m) => c.sc.modeles[m])])),
      occ: [...c.inst.values()]
        .filter((i) => !i.fixe && i.s !== "ville" && !estMarque(i.m))
        .map((i) => [i.p[0], i.p[2], i.s === "mont" ? c.rayon(i) * 0.72 : Math.min(0.9, c.rayon(i) * 0.8)]),
    };
  })());
  if (mode === "marks" && !Object.values(m.sol).some((l) => l.length))
    throw Error("These marks come from the game: they are still being fetched, or it was not found on this computer");
  if (
    (mode === "rocks" && !m.roc.length) ||
    (mode === "fields" && !m.cult.some((q) => q[0].length)) ||
    (mode === "flowers" && !m.fl.length)
  )
    throw Error("This map has no model for that");
  const eau = eaux(c),
    pris = (X, Z, d) => m.occ.some((q) => (q[0] - X) ** 2 + (q[1] - Z) ** 2 < (q[2] + d) ** 2),
    route = (X, Z, d) => {
      for (let k = 0; k < 9; k++) if (c.val("R", X + ((k % 3) - 1) * d, Z + (((k / 3) | 0) - 1) * d)) return true;
      return false;
    },
    mouille = (X, Z, d) =>
      eau.includes(c.val("T", X, Z)) ||
      eau.includes(c.val("T", X + d, Z)) ||
      eau.includes(c.val("T", X - d, Z)) ||
      eau.includes(c.val("T", X, Z + d)) ||
      eau.includes(c.val("T", X, Z - d)),
    ville = (X, Z, d) => c.villes.some((v) => (v.x - X) ** 2 + (v.z - Z) ** 2 < d * d),
    dedans = (X, Z) => X > 0.5 && Z > 0.5 && X < c.LX - 0.5 && Z < c.LZ - 0.5;
  if (mode === "fields") {
    const ca = Math.cos(m.a),
      sa = Math.sin(m.a),
      [pa, pb] = CHAMP,
      u0 = (x - m.o[0]) * ca + (z - m.o[1]) * sa,
      v0 = -(x - m.o[0]) * sa + (z - m.o[1]) * ca,
      S = c.C.S.a,
      T = c.C.T.a,
      L = 6,
      H = 5,
      faits = [];
    for (let j = Math.floor((v0 - r) / pb); j <= Math.ceil((v0 + r) / pb); j++)
      for (let i = Math.floor((u0 - r) / pa); i <= Math.ceil((u0 + r) / pa); i++) {
        const X = m.o[0] + i * pa * ca - j * pb * sa,
          Z = m.o[1] + i * pa * sa + j * pb * ca,
          k = i + "," + j;
        if (m.vus.has(k) || Math.hypot(X - x, Z - z) > (op.rows ? bord(X, Z) : r)) continue;
        const P = Math.floor(j / H),
          dec = Math.floor(3 * hasard("r" + P)()),
          Q = Math.floor((i + dec) / L),
          t = hasard(op.id + Q + ":" + P),
          sorte = t(),
          semee = t() < 0.82 * den,
          haie = (((i + dec) % L) + L) % L === 0 || ((j % H) + H) % H === 0;
        m.vus.add(k);
        if (
          !semee ||
          !dedans(X, Z) ||
          route(X, Z, 0.42) ||
          mouille(X, Z, 0.5) ||
          ville(X, Z, 1.95) ||
          pris(X, Z, 0.3) ||
          pente(c, X, Z, 0.4) > 0.42
        )
          continue;
        if (haie) {
          if (m.fl.length && g() < 0.16) c.plante(X, Z, m.fl[(g() * m.fl.length) | 0], g, 0.22 + 0.08 * g());
          continue;
        }
        c.coupe((a, b) => (a - X) ** 2 + (b - Z) ** 2 < 0.3);
        faits.push([X, Z]);
        const [ms, h, vrai] = m.cult[(sorte * m.cult.length) | 0];
        if (!ms.length) continue;
        const n = ms[(t() * ms.length) | 0],
          q = c.sc.modeles[n];
        if (vrai)
          for (const a of rangs(q, pa * 1.03, pb * 1.06, h / (q.hi[1] - q.lo[1]), g))
            c.pose(n, X + a.x * ca - a.z * sa, Z + a.x * sa + a.z * ca, -m.a * 57.2958, a.size, "objet");
        else
          c.pose(
            n,
            X,
            Z,
            -m.a * 57.2958,
            [(pa * 1.03) / (q.hi[0] - q.lo[0]), h / (q.hi[1] - q.lo[1]), (pb * 1.06) / (q.hi[2] - q.lo[2])],
            "objet",
          );
        m.occ.push([X, Z, 0.1]);
      }
    for (const [X, Z] of faits) {
      c.disque("S", X, Z, 0.56, (i, d, a, b) => {
        if (d < 0.47 + 0.09 * bruit((a - DU[0]) * 3, (b - DU[1]) * 3, 52)) {
          const v = c.sol("grass_dry", a, b);
          if (v != null) S[i] = v;
        }
      });
      c.disque("T", X, Z, 0.4, (i) => {
        if ([e.bois, e.foret_dense].includes(T[i])) T[i] = e.prairie;
      });
    }
    return;
  }
  if (mode === "marks") {
    const pas = 1.25 / Math.sqrt(den),
      n = Math.ceil(((3.1416 * r * r) / (pas * pas)) * 0.7),
      P = (op.v ??= [...c.inst.values()].filter((i) => estMarque(i.m)).map((i) => [i.p[0], i.p[2]])),
      bois = [e.bois, e.foret_dense, e.foret_infranchissable, e.bois_infranchissable],
      dur = [e.montagne, e.infranchissable, e.vallee_ou_passe];
    for (let k = 0; k < n; k++) {
      const t = g() * 6.283,
        q = r * Math.sqrt(g()),
        X = x + q * Math.cos(t),
        Z = z + q * Math.sin(t),
        a = g(),
        b = g(),
        w = g(),
        f = bruit((X - DU[0]) / 3, (Z - DU[1]) / 3, 57);
      if (
        q > bord(X, Z) ||
        !dedans(X, Z) ||
        P.some((p) => (p[0] - X) ** 2 + (p[1] - Z) ** 2 < pas * pas) ||
        mouille(X, Z, 0.45) ||
        c.val("R", X, Z)
      )
        continue;
      const T = c.val("T", X, Z),
        pres = route(X, Z, 0.8),
        ou = bois.includes(T) ? "wood" : dur.includes(T) || pente(c, X, Z, 0.5) > 0.5 ? "rock" : pres ? "road" : "open";
      if (ou === "open" && f < 0.1) continue;
      const l = m.sol[ou].length ? m.sol[ou] : Object.values(m.sol).find((l) => l.length),
        M = l[(a * l.length) | 0];
      P.push([X, Z]);
      c.pose(M, X, Z, b * 360, Math.min(2.4, tailleMarque(M)) * (0.7 + 0.6 * w), "objet");
    }
    return;
  }
  const roc = mode === "rocks",
    pas = (roc ? 0.95 : 0.62) / Math.sqrt(den),
    n = Math.ceil(((3.1416 * r * r) / (pas * pas)) * 0.6);
  op.v ??= [];
  const pr = op.v.filter((a) => Math.abs(a[0] - x) < r + 2 && Math.abs(a[1] - z) < r + 2);
  for (let k = 0; k < n; k++) {
    const t = g() * 6.283,
      q = r * Math.sqrt(g()),
      X = x + q * Math.cos(t),
      Z = z + q * Math.sin(t),
      a = g(),
      b = g(),
      w = g(),
      f = bruit((X - DU[0]) / 2.4, (Z - DU[1]) / 2.4, roc ? 53 : 54);
    if (q > bord(X, Z) || f < -0.28 || !dedans(X, Z) || pr.some((p) => (p[0] - X) ** 2 + (p[1] - Z) ** 2 < pas * pas))
      continue;
    op.v.push([X, Z]);
    pr.push([X, Z]);
    if (route(X, Z, roc ? 0.62 : 0.3) || mouille(X, Z, roc ? 0.4 : 0.25) || ville(X, Z, 2.1) || pris(X, Z, 0.05))
      continue;
    if (!roc) {
      c.plante(
        X,
        Z,
        m.fl[
          borne(
            ((((bruit((X - DU[0]) / 2, (Z - DU[1]) / 2, 55) + 1) / 2) * 0.7 + a * 0.6 - 0.15) * m.fl.length) | 0,
            0,
            m.fl.length - 1,
          )
        ],
        g,
        0.24 + 0.2 * w,
      );
      continue;
    }
    const pierre = (X, Z, l) => {
        if (!dedans(X, Z) || route(X, Z, 0.3 + l / 2) || mouille(X, Z, 0.3) || ville(X, Z, 2)) return;
        const n = m.roc[(g() * m.roc.length) | 0],
          q = c.sc.modeles[n],
          s = l / Math.max(q.hi[0] - q.lo[0], q.hi[2] - q.lo[2]);
        c.pose(n, X, Z, g() * 360, [s, s * (0.8 + 0.3 * g()), s], "objet", { dy: -0.06 * l });
      },
      l = 0.3 + 0.5 * b * b + 0.22 * Math.max(0, f);
    c.coupe((a, b) => (a - X) ** 2 + (b - Z) ** 2 < l * l * 0.4);
    pierre(X, Z, l);
    if (l > 0.42)
      for (let k = 0, n = 1 + ((w * 3) | 0); k < n; k++) {
        const t = g() * 6.283,
          d = l * (0.62 + 0.5 * g());
        pierre(X + d * Math.cos(t), Z + d * Math.sin(t), l * (0.3 + 0.25 * g()));
      } // the small ones lie at the foot of the big one
  }
  const S = c.C.S.a,
    sol = roc ? null : "grass_flowers";
  if (sol)
    c.disque("S", x, z, r, (i, d, X, Z) => {
      if (
        d < bord(X, Z) &&
        bruit((X - DU[0]) / 2.4, (Z - DU[1]) / 2.4, 54) > 0.02 &&
        !c.val("R", X, Z) &&
        !eau.includes(c.val("T", X, Z)) &&
        pente(c, X, Z) < 0.6
      ) {
        const v = op.calm
          ? bruit((X - DU[0]) / 1.1, (Z - DU[1]) / 1.1, 56) > 0.12
            ? c.sc.noms_sols.grass_flowers3
            : null
          : c.sol(sol, X, Z);
        if (v != null) S[i] = v;
      }
    });
}
/** what goes wrong under the brush, said at once : cheap enough for every few pictures */
export function veille(c, x, z, r, adapt) {
  for (const a of c.armees)
    if (Math.hypot(a.x - x, a.z - z) < r + 0.6) {
      const f = depart(c, a.x, a.z)[0];
      if (f?.level > 1) return `${a.nom} would start ${f.why}`;
    }
  for (const v of c.villes)
    if (!v.unique && Math.hypot(v.x - x, v.z - z) < r + 1.4) {
      let lo = 1e9,
        hi = -1e9;
      for (let k = 0; k < 24; k++) {
        const y = c.haut(
          v.x + (k % 2 ? 1.4 : 0.8) * Math.cos(k * 0.2618),
          v.z + (k % 2 ? 1.4 : 0.8) * Math.sin(k * 0.2618),
        );
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
      if (hi - lo > 0.75) return `Uneven ground under ${v.en}`;
    }
  if (!adapt)
    for (const e of c.eau)
      for (let i = 0; i < e.x.length; i += 2)
        if ((e.x[i] - x) ** 2 + (e.z[i] - z) ** 2 < r * r && c.haut(e.x[i], e.z[i]) > e.y[i] + 0.15)
          return `This buries ${e.nom || "the river"}`;
  if (c.lacs.length) {
    const n = borne(Math.ceil(r / 0.4), 2, 14);
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++) {
        const X = x + (i / n) * r,
          Z = z + (j / n) * r,
          l = (X - x) ** 2 + (Z - z) ** 2 < r * r && lacEn(c, X, Z);
        if (l && c.haut(X, Z) > l.y + 0.25) return `This buries ${l.nom}`;
      }
  }
  const n = borne(Math.ceil(r / 0.5), 2, 16);
  for (let j = -n; j <= n; j++)
    for (let i = -n; i <= n; i++) {
      const X = x + (i / n) * r,
        Z = z + (j / n) * r;
      if (
        (X - x) ** 2 + (Z - z) ** 2 < r * r &&
        c.val("R", X, Z) &&
        pente(c, X, Z, 0.5) > 0.85 &&
        !c.villes.some((v) => Math.hypot(v.x - X, v.z - Z) < 2.5)
      )
        return "The road gets too steep";
    }
  return null;
}
/** which towns can reach which : one number per town, the same number when an army can walk between them ; sec : without ever wading a river */
export function liens(c, m = terrainDeMarche(c), sec = false) {
  const lab = new Int32Array(m.w * m.h),
    p = new Int32Array(m.w * m.h);
  return c.villes.map((v, i) => {
    const s = m.ou(v.x, v.z);
    if (lab[s]) return lab[s];
    let n = 0;
    p[n++] = s;
    lab[s] = i + 1;
    while (n) {
      const k = p[--n],
        a = k % m.w,
        b = (k / m.w) | 0;
      for (let q = 0; q < 4; q++) {
        const X = a + (q === 0) - (q === 1),
          Y = b + (q === 2) - (q === 3),
          j = Y * m.w + X;
        if (X >= 0 && Y >= 0 && X < m.w && Y < m.h && !lab[j] && m.cout[j] !== Infinity && !(sec && m.gue[j])) {
          lab[j] = i + 1;
          p[n++] = j;
        }
      }
    }
    return i + 1;
  });
}
/** the towns together, by the numbers of liens : the largest company first */
const compagnies = (V, L) => {
    const o = new Map();
    L.forEach((l, i) => (o.get(l) || o.set(l, []).get(l)).push(V[i]));
    return [...o.values()].sort((a, b) => b.length - a.length);
  },
  noms = (L) =>
    L.length > 3
      ? `${L[0].en}, ${L[1].en} and ${L.length - 2} others`
      : L.map((v) => v.en)
          .join(" and ")
          .replace(/ and (?=.* and )/, ", ");
/** the towns a gesture has just parted from the others : liens before, liens after ; or null */
export function separees(c, av, ap) {
  for (const g of new Set(av)) {
    const V = c.villes.filter((_, i) => av[i] === g),
      C = compagnies(
        V,
        ap.filter((_, i) => av[i] === g),
      );
    if (C.length > 1) return `This cuts ${noms(C.at(-1))} off from ${noms(C[0])}`;
  }
  return null;
}
/** the bridges armies take over a river ships sail, as the game wants them : a block of water hexes round the file of the road. The 43 bridges of the Immortal Empires all have 6 hexes of water or more, 8 most often ; a mere file of 2 or 3 was never seen there. Read on that map, not yet tried in game with ours.
Always worked out from the land as it is, so the block is whole after any gesture. Hexes are [column, row from the north], the odd columns stand half a hex further north. banks : how many sides of the water the road reaches ; a road that only clips the shore has one. {cells, road, banks, x, z} */
export function pontsDeNavires(c) {
  const T = c.C.T,
    R = c.C.R,
    g = T.w / c.W,
    e = c.cl,
    W = c.W,
    H = c.H,
    haut = (a, b) => Math.round((b - 0.5 * (a % 2)) * g),
    sol = new Map(),
    classe = (k) => {
      let v = sol.get(k);
      if (v == null) {
        const a = k % W,
          b = (k / W) | 0;
        sol.set(k, (v = T.a[Math.min(T.h - 1, Math.max(0, haut(a, b) + (g >> 1))) * T.w + a * g + (g >> 1)]));
      }
      return v;
    };
  const voisins = (k) => {
    const a = k % W,
      b = (k / W) | 0,
      o = [];
    for (const [u, v] of a % 2
      ? [
          [0, -1],
          [0, 1],
          [-1, -1],
          [-1, 0],
          [1, -1],
          [1, 0],
        ]
      : [
          [0, -1],
          [0, 1],
          [-1, 0],
          [-1, 1],
          [1, 0],
          [1, 1],
        ])
      if (a + u >= 0 && a + u < W && b + v >= 0 && b + v < H) o.push((b + v) * W + a + u);
    return o;
  };
  const rt = (k) => {
      const a = k % W,
        j0 = haut(a, (k / W) | 0);
      let n = 0;
      for (let j = Math.max(0, j0); j < Math.min(T.h, j0 + g); j++)
        for (let i = a * g; i < (a + 1) * g; i++) n += R.a[j * R.w + i] ? 1 : 0;
      return n >= g * g * 0.3;
    },
    eau = (k) => [e.fleuve_navigable, e.mer].includes(classe(k)),
    mouille = eaux(c);
  const files = new Set();
  for (let j = 0, q = 0; j < T.h; j++)
    for (let i = 0; i < T.w; i++, q++)
      if (R.a[q] && T.a[q] === e.fleuve_navigable) {
        const a = (i / g) | 0,
          b = Math.min(H - 1, Math.floor(j / g + 0.5 * (a % 2))),
          k = b * W + a;
        if (!files.has(k) && classe(k) === e.fleuve_navigable && rt(k)) files.add(k);
      }
  const groupes = (S) => {
    const vu = new Set(),
      o = [];
    for (const s of S) {
      if (vu.has(s)) continue;
      const p = [s],
        l = [];
      vu.add(s);
      while (p.length) {
        const k = p.pop();
        l.push(k);
        for (const q of voisins(k))
          if (S.has(q) && !vu.has(q)) {
            vu.add(q);
            p.push(q);
          }
      }
      o.push(l);
    }
    return o;
  };
  const tout = new Set();
  for (const f of groupes(files)) {
    let S = new Set(f);
    for (let t = 0; t < 2 && (!t || S.size < 6); t++)
      for (const k of [...S]) for (const q of voisins(k)) if (eau(q)) S.add(q);
    for (const k of S) tout.add(k);
  }
  return groupes(tout).map((l) => {
    const S = new Set(l),
      road = l.filter((k) => files.has(k)),
      rives = new Set();
    for (const k of road) for (const q of voisins(k)) if (!S.has(q) && !eau(q) && rt(q)) rives.add(q);
    const d = (k) => [k % W, (k / W) | 0],
      A = road.map((k) => k % W),
      B = road.map((k) => (k / W) | 0),
      [a0, a1, b0, b1] = [Math.min(...A) - 5, Math.max(...A) + 5, Math.min(...B) - 5, Math.max(...B) + 5],
      vu = new Set();
    let cotes = 0;
    for (const s of rives) {
      if (vu.has(s)) continue;
      cotes++;
      vu.add(s);
      const p = [s];
      while (p.length)
        for (const q of voisins(p.pop())) {
          const [a, b] = d(q);
          if (a >= a0 && a <= a1 && b >= b0 && b <= b1 && !vu.has(q) && !mouille.includes(classe(q))) {
            vu.add(q);
            p.push(q);
          }
        }
    }
    const m = road.map((k) => {
        const [a, b] = d(k);
        return [(a + 0.5) * c.UX, c.LZ - (b + 0.5 - 0.5 * (a % 2)) * c.UZ];
      }),
      s = (i) => m.reduce((t, p) => t + p[i], 0) / m.length;
    return {
      cells: l.sort((a, b) => a - b).map(d),
      road: road.sort((a, b) => a - b).map(d),
      banks: cotes,
      x: s(0),
      z: s(1),
    };
  });
}
const pontsFaibles = (c, dit) => {
  for (const p of pontsDeNavires(c))
    if (p.banks < 2)
      dit(
        "ship_bridge",
        2,
        p.x,
        p.z,
        "This road goes onto a river ships sail without reaching the other bank: lead it across, or keep it off the water",
      );
    else if (p.cells.length < 6)
      dit(
        "ship_bridge",
        2,
        p.x,
        p.z,
        `The water is too small here for a bridge over ships: ${p.cells.length} hexes, the game has never fewer than 6`,
      );
};
/** how an army crosses this river : how much of it is open, how many bridges carry a road over it */
export function traversee(c, r) {
  const e = c.cl;
  let ouvert = 0,
    clos = 0,
    gues = 0,
    ponts = 0,
    pont = 9,
    gue = 9;
  r.x.forEach((x, i) => {
    const z = r.z[i],
      pas = i ? Math.hypot(x - r.x[i - 1], z - r.z[i - 1]) : 0,
      v = c.val("T", x, z);
    pont += pas;
    gue += pas;
    const p = Math.max(i - 1, 0),
      q = Math.min(i + 1, r.x.length - 1),
      l = Math.hypot(r.x[q] - r.x[p], r.z[q] - r.z[p]) || 1,
      nx = -(r.z[q] - r.z[p]) / l,
      nz = (r.x[q] - r.x[p]) / l,
      R = r.demi[i] + 0.5,
      rive = () => {
        for (let d = -R; d <= R; d += 0.15)
          if (
            [e.riviere_infranchissable, e.fleuve_navigable, e.infranchissable, e.montagne].includes(
              c.val("T", x + nx * d, z + nz * d),
            )
          )
            return false;
        return true;
      };
    if (c.val("R", x, z)) {
      if (pont > 0.8) ponts++;
      pont = 0;
    } else if (v === e.riviere) {
      ouvert++;
      if (rive()) {
        if (gue > 0.8) gues++;
        gue = 0;
      }
    } else if (v === e.riviere_infranchissable || v === e.fleuve_navigable) clos++;
  });
  const nom = /^(new )?river$/i.test(r.nom || "river") ? null : r.nom,
    n = nom || "This river",
    P = ponts > 1 ? `its ${ponts} bridges` : "its bridge",
    lent = "about 86% of a turn, and no army can stop in the water",
    how = clos > ouvert ? (ponts ? "bridge" : gues ? "ford" : "closed") : "wade";
  return {
    how,
    bridges: ponts,
    text:
      how === "closed"
        ? `${n} is closed to armies and has no bridge: nobody can cross it`
        : how === "bridge"
          ? `${n} is closed to armies: they cross only by ${P}${gues ? `, or slowly by ${gues > 1 ? gues + " fords" : "a ford"}` : ""}`
          : how === "ford"
            ? `${n} is closed to armies, except by ${gues > 1 ? gues + " fords" : "a ford"}: ${lent}`
            : `Armies wade ${nom || "this river"}: ${lent}${ponts ? `. By ${P} it is quick` : ". A road over it makes it quick"}`,
  };
}
/** the shaking of a hand goes, the ends stay where they were put */
const calme = (P) =>
  P.map((_, i) => {
    const r = Math.min(i, P.length - 1 - i, 5);
    let x = 0,
      z = 0;
    for (let k = i - r; k <= i + r; k++) {
      x += P[k][0];
      z += P[k][1];
    }
    return [x / (2 * r + 1), z / (2 * r + 1)];
  });
/** a river about to be drawn : what is wrong with it, or null */
export function coursDe(c, Q, large = 0) {
  let P = Q;
  if (large && Q.length > 1)
    try {
      P = raccorde(c, Q, large / 2).P;
    } catch (e) {
      return e.message;
    }
  P = calme(courbe(P));
  if (P.length < 4) return null;
  const y = (p) => lacEn(c, ...p)?.y ?? c.haut(...p);
  if (!large && y(P[0]) < y(P.at(-1))) P = P.reverse();
  const [x, z] = P.at(-1),
    sol = P.map(y);
  let b = 1e9,
    creux = 0;
  for (const h of sol) {
    b = Math.min(b, h);
    creux = Math.max(creux, h - b);
  }
  if (creux > 1.6) return `It has to cross higher ground: it would cut a gorge ${creux.toFixed(1)} deep`;
  const fin =
    x < 1.2 ||
    z < 1.2 ||
    x > c.LX - 1.2 ||
    z > c.LZ - 1.2 ||
    P.slice(-8).some((p) => [c.cl.lac, c.cl.mer].includes(c.val("T", ...p))) ||
    c.eau.some((r) => r.x.some((X, i) => Math.hypot(X - x, r.z[i] - z) < r.demi[i] + 1.2));
  return fin ? null : "It ends nowhere: lead it to a lake, the sea, another river or the edge";
}
/** can this stand here ? {ok, why} ; ok : 1 yes, .5 it can but look again, 0 no */
export function place(c, x, z, ville, r = 1.79) {
  const e = c.cl,
    eau = [e.riviere_infranchissable, e.riviere, e.lac, e.mer, e.fleuve_navigable],
    clos = [e.montagne, e.infranchissable];
  if (x < r || z < r || x > c.LX - r || z > c.LZ - r) return { ok: 0, why: "Too close to the edge of the map" };
  if (ville)
    for (const v of c.villes)
      if (Math.hypot(v.x - x, v.z - z) < 5.5 * HEX_U)
        return { ok: 0, why: `Too close to ${v.en}: a town needs its own 19 hexes` };
  let w = 0,
    m = 0,
    k = 0,
    rt = 0,
    lo = 1e9,
    hi = -1e9;
  for (let a = 0; a < 3; a++)
    for (let b = 0; b < (a ? 12 : 1); b++) {
      const X = x + ((r * a) / 2) * Math.cos(b * 0.5236),
        Z = z + ((r * a) / 2) * Math.sin(b * 0.5236),
        v = c.val("T", X, Z),
        y = c.haut(X, Z);
      k++;
      if (eau.includes(v)) w++;
      if (clos.includes(v)) m++;
      if (c.val("R", X, Z)) rt++;
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
  if (w) return { ok: ville ? 0 : 0.5, why: ville ? "Water runs through its hexes" : "It stands in the water" };
  if (!ville) return rt ? { ok: 0.5, why: "It stands on the road" } : { ok: 1 };
  if (m > k * 0.4) return { ok: 0, why: "This is closed rock: no army could reach it" };
  return hi - lo > 2.5 ? { ok: 0.5, why: "Steep: the ground will be cut to stand it here" } : { ok: 1 };
}
let lot_ = { i: new Int32Array(0), v: new Float32Array(0) };
const lot = (c, x, z, r) => {
  const n = Math.ceil(((2 * r * c.C.H.w) / c.LX + 4) * ((2 * r * c.C.H.h) / c.LZ + 4));
  if (lot_.i.length < n) lot_ = { i: new Int32Array(n), v: new Float32Array(n) };
  return lot_;
}; // room to work, kept from one dab to the next
/** the lakes, free to be changed by the gesture in hand : the lists of the gestures before stay whole */
const lacsDe = (c) => {
  if (c.lacs === c.rec.w) c.lacs = c.lacs.map((l) => ({ ...l, s: l.s.copie() }));
  c.sale.eau = true;
  return c.lacs;
};
const caseT = (c, x, z) => {
  const T = c.C.T;
  return borne((((c.LZ - z) / c.LZ) * T.h) | 0, 0, T.h - 1) * T.w + borne(((x / c.LX) * T.w) | 0, 0, T.w - 1);
};
export const lacEn = (c, x, z) => {
  if (!c.lacs.length) return null;
  const k = caseT(c, x, z);
  return c.lacs.find((l) => l.s.has(k)) || null;
};
/** the water of a lake, row by row : [row, first cell, last cell] */
export const bandes = (c, l) => l.s.bandes();
/** the sheet of water one sees : the cells of the lake, then the low ground beside them, as far as it lies under the water, eight cells at most. Cut at its own cells, it showed their stairs along every beach (seen in the game on 25.12.2026) ; so far, the ground itself draws the line of the shore */
export const RIVAGE = 8;
export function nappe(c, l) {
  const L = l.s.bandes(),
    T = c.C.T,
    w = T.w,
    h = T.h,
    kx = c.LX / w,
    kz = c.LZ / h,
    R = new Map();
  for (const [j, a, z] of L) (R.get(j) || R.set(j, []).get(j)).push([a, z]);
  const vu = new Set(),
    eau = new Set([c.cl.riviere, c.cl.riviere_infranchissable, c.cl.fleuve_navigable]),
    f = [],
    met = (x, y, o) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const k = y * w + x;
      if (vu.has(k) || l.s.has(k)) return;
      vu.add(k);
      if (eau.has(T.a[k]) || c.haut((x + 0.5) * kx, c.LZ - (y + 0.5) * kz) >= l.y + 0.01) return;
      o.push(k);
    };
  // the cells just outside : the two ends of each row, and what the rows above and below do not cover
  for (const [j, a, z] of L) {
    met(a - 1, j, f);
    met(z + 1, j, f);
    for (const y of [j - 1, j + 1]) {
      let x = a;
      for (const [p, q] of R.get(y) || []) {
        if (q < x) continue;
        if (p > z) break;
        for (; x < p; x++) met(x, y, f);
        x = Math.max(x, q + 1);
      }
      for (; x <= z; x++) met(x, y, f);
    }
  }
  const o = [...f];
  for (let n = 1, g = f; n < RIVAGE && g.length; n++) {
    const s = [];
    for (const k of g) {
      const x = k % w,
        y = (k / w) | 0;
      met(x - 1, y, s);
      met(x + 1, y, s);
      met(x, y - 1, s);
      met(x, y + 1, s);
    }
    o.push(...s);
    g = s;
  }
  o.sort((a, b) => a - b);
  for (let i = 0; i < o.length;) {
    const d = o[i];
    let e = d;
    i++;
    while (i < o.length && o[i] === e + 1 && o[i] % w) e = o[i++];
    L.push([(d / w) | 0, d % w, e % w]);
  }
  return L;
}
/** the hollow around a point, filled up to y : its cells, or null when the water would run out */
export function bassin(c, x, z, y, max = 60000) {
  const T = c.C.T,
    kx = c.LX / T.w,
    kz = c.LZ / T.h,
    d = caseT(c, x, z),
    h = (k) => c.haut(((k % T.w) + 0.5) * kx, c.LZ - (((k / T.w) | 0) + 0.5) * kz),
    s = new Set([d]),
    p = [d];
  if (h(d) >= y) return new Set();
  while (p.length) {
    const k = p.pop(),
      a = k % T.w,
      b = (k / T.w) | 0;
    if (!a || !b || a === T.w - 1 || b === T.h - 1 || s.size > max) return null;
    for (const q of [k - 1, k + 1, k - T.w, k + T.w])
      if (!s.has(q) && h(q) < y) {
        s.add(q);
        p.push(q);
      }
  }
  return s;
}
/** beach, cliff or marsh : width of the bank, how it climbs, how deep the water may be, where the bed starts to drop */
const RIVES = {
  beach: { b: 1.6, k: 0.22, q: 0.3, max: 9, f: 0.6 },
  cliff: { b: 0.8, k: 3.2, q: 5, max: 9, f: 0.18 },
  marsh: { b: 2.2, k: 0.1, q: 0.16, max: 0.28, f: 0.7 },
};
const CHUTE = 0.55;
/** the foot of a mountain is laid over the ground like a cloth : over a narrow bed it hides the water (seen in game, 22.12.2026). It steps aside, or shrinks where it cannot */
function degage(c, i, V, l) {
  const r = c.rayon(i),
    [d, j] = c.pres(V, i.p[0], i.p[2]),
    veut = r * 0.95 + l;
  if (d >= veut || d < r * 0.4) return;
  const [x, z] = V[j],
    libre = (X, Z, R) =>
      X > R * 0.5 &&
      Z > R * 0.5 &&
      X < c.LX - R * 0.5 &&
      Z < c.LZ - R * 0.5 &&
      c.pres(V, X, Z)[0] >= veut * 0.97 &&
      !c.villes.some((v) => Math.hypot(v.x - X, v.z - Z) < 2.3 + R * 0.7) &&
      ![0, 1, 2, 3, 4, 5, 6, 7].some((q) => {
        const u = X + R * 0.6 * Math.cos(q * 0.7854),
          w = Z + R * 0.6 * Math.sin(q * 0.7854);
        return c.val("R", u, w) || eaux(c).includes(c.val("T", u, w));
      });
  for (const t of [0, 0.25, -0.25, 0.5, -0.5]) {
    const a = Math.atan2(i.p[2] - z, i.p[0] - x) + t,
      X = x + veut * Math.cos(a),
      Z = z + veut * Math.sin(a);
    if (Math.hypot(X - i.p[0], Z - i.p[2]) < r * 0.45 && libre(X, Z, r))
      return GESTES.move(c, { target: i.id, x: X, z: Z });
  }
  GESTES.move(c, { target: i.id, grow: Math.max(0.6, (d - l) / (r * 0.95)) });
}
/** a waterfall : what the river goes down by over the next hexes is gathered in one step. The water above stays level, the bed below is dug, nothing is ever flooded */
function chute(c, op, x, z) {
  const e = c.cl,
    H = c.C.H.a,
    T = c.C.T.a,
    lits = [e.riviere, e.riviere_infranchissable, e.fleuve_navigable];
  let m0 = 1e9,
    f = null;
  for (const q of c.eau)
    for (let i = 0; i < q.x.length; i++) {
      const d = Math.hypot(q.x[i] - x, q.z[i] - z) - q.demi[i];
      if (d < m0) {
        m0 = d;
        f = [q, i];
      }
    }
  if (m0 > 1.2) throw Error("A waterfall lies on a river: click on one");
  const [r, i0] = f,
    n = r.x.length,
    monte = r.y[n - 1] > r.y[0] + 0.01,
    sens = (v) => (monte ? [...v].reverse() : [...v]),
    Q = sens(r.x.map((x, i) => [x, r.z[i]])),
    D = sens(r.demi),
    Y = sens(r.y),
    k = monte ? n - 1 - i0 : i0,
    S = longueurs(Q),
    L = Q[k];
  if (c.val("T", ...L) === e.fleuve_navigable) throw Error("Ships sail this river: a waterfall would stop them");
  if (S[k] < 0.6 || S[n - 1] - S[k] < 0.8) throw Error("Too close to the end of the river");
  if ((r.chutes || []).some((q) => Math.hypot(q.x - L[0], q.z - L[1]) < 1.4))
    throw Error("There is already a waterfall here");
  const arrets = [
    ...c.eau
      .filter((q) => q !== r)
      .flatMap((q) => [
        [q.x[0], q.z[0]],
        [q.x.at(-1), q.z.at(-1)],
      ]),
    ...(r.chutes || []).map((q) => [q.x, q.z]),
    ...[...c.inst.values()].filter((i) => i.m.includes("bridge")).map((i) => [i.p[0], i.p[2]]),
  ];
  let m = k;
  for (let j = k + 1; j < n && S[j] - S[k] <= 10; j++) {
    if (
      c.val("R", ...Q[j]) ||
      [e.lac, e.mer].includes(c.val("T", ...Q[j])) ||
      arrets.some((a) => Math.hypot(a[0] - Q[j][0], a[1] - Q[j][1]) < D[j] + 0.9)
    )
      break;
    m = j;
    if (op.depth && Y[k] - Y[j] >= op.depth) break;
  }
  const bas = op.depth ? Math.max(Y[m], Y[k] - op.depth) : Y[m],
    h = Y[k] - bas;
  if (h < 0.35)
    throw Error(
      `Too flat for a waterfall: the river goes down by only ${h.toFixed(1)} from here. Try a stream that comes down from the hills, or higher up`,
    );
  // half of the falls of the game's own map are .42 or larger, 1.1 u from bank to bank : a thinner stream spreads before it drops. Seen in game on 22.12.2026, a fall of .24 is lost among the trees
  const ample = Math.max(D[k], CHUTE),
    sauf = (j) => c.val("R", ...Q[j]) || arrets.some((a) => Math.hypot(a[0] - Q[j][0], a[1] - Q[j][1]) < D[j] + 0.9);
  let h0 = k;
  while (h0 > 0 && S[k] - S[h0 - 1] <= 3.2 && !sauf(h0 - 1)) h0--;
  let fin = k;
  while (fin + 1 < n && S[fin + 1] - S[k] <= 2.4 && !sauf(fin + 1)) fin++;
  for (let j = h0; j <= fin; j++)
    D[j] = Math.max(
      D[j],
      D[j] +
        (ample - D[j]) *
          lisse(
            1 -
              (j <= k ? (S[k] - S[j]) / Math.max(S[k] - S[h0], 0.1) : (S[j] - S[k]) / Math.max(S[fin] - S[k], 0.1)) **
                2,
          ),
    );
  const dl = D[k],
    loin = (X, Z) => !c.val("R", X, Z) && !c.villes.some((v) => Math.hypot(v.x - X, v.z - Z) < 2.3);
  const A = Q.slice(h0, k + 1);
  if (A.length > 1) {
    const ici = (t) => {
      const j = Math.min(h0 + Math.round(t), k);
      return [D[j], Y[j]];
    }; // the brook above : a bed as wide as its water, and banks low enough to see it from the game's camera
    c.long("H", A, dl + 1.7, (i, d, t, X, Z) => {
      const [b, y] = ici(t);
      if (loin(X, Z))
        H[i] = Math.min(
          H[i],
          d < b * 1.1
            ? y + 0.05 - 0.35 * lisse((b * 1.1 - d) / (b * 0.6))
            : y + 0.05 + 0.32 * (d - b * 1.1) + 6 * Math.max(0, d - b - 1.1),
        );
    });
    const lit = c.val("T", ...Q[h0]);
    if (lits.includes(lit))
      c.long("T", A, dl, (i, d, t, X, Z) => {
        if (d < ici(t)[0] && loin(X, Z) && ![e.lac, e.mer].includes(T[i])) T[i] = lit;
      });
  }
  {
    const V = Q.slice(h0, Math.min(n, k + 12));
    for (const i of [...c.inst.values()]) if (i.s === "mont" && !i.fixe) degage(c, i, V, dl + 0.35);
  }
  const p = Q[Math.max(k - 1, 0)],
    s = Q[Math.min(k + 2, n - 1)],
    l = Math.hypot(s[0] - p[0], s[1] - p[1]) || 1,
    dx = (s[0] - p[0]) / l,
    dz = (s[1] - p[1]) / l,
    a = Math.max(0, k - 8),
    W = Q.slice(a, Math.min(n, m + 3)),
    creux = (t) => {
      const j = Math.min(a + (t | 0), n - 1),
        y = Y[j] + ((Y[j + 1] ?? Y[j]) - Y[j]) * (t - (t | 0));
      return a + t <= k + 0.02 ? 0 : Math.max(0, y - bas);
    },
    lar = Math.max(...D.slice(a, m + 3)),
    pente = (q) => 0.35 + q * 0.5,
    R = lar * 1.2 + pente(h);
  c.long("H", W, R, (i, d, t) => {
    const q = creux(t);
    if (q > 0.005) H[i] -= q * (1 - lisse((d - D[Math.min(a + Math.round(t), n - 1)] * 1.2) / pente(q)));
  });
  const g = Math.max(0.5, dl * 1.9);
  c.disque("H", L[0] + dx * (g * 0.88), L[1] + dz * (g * 0.88), g, (i, d) => {
    H[i] = Math.min(H[i], bas + 0.12 - 0.55 * lisse((1 - d / g) * 2.4));
  }); // the pool, wider than the river
  c.long("S", W, R, (i, d, t, X, Z) => {
    const q = creux(t),
      b = D[Math.min(a + Math.round(t), n - 1)];
    if (
      !c.val("R", X, Z) &&
      ((q > 0.25 && d < b + pente(q) * (0.75 + 0.25 * bruit((X - DU[0]) * 1.6, (Z - DU[1]) * 1.6, 51))) ||
        Math.hypot(X - L[0], Z - L[1]) < dl + 0.55 + 0.25 * bruit((X - DU[0]) * 1.6, (Z - DU[1]) * 1.6, 52))
    )
      c.C.S.a[i] = c.sol("scree_mountain", X, Z);
  });
  c.long("T", W, R, (i, d, t, X, Z) => {
    const q = creux(t),
      b = D[Math.min(a + Math.round(t), n - 1)];
    if (lits.includes(T[i])) {
      if (Math.hypot(X - L[0], Z - L[1]) < dl + 0.4) T[i] = e.riviere_infranchissable;
    } else if (q > 0.9 && d > b && d < b + pente(q) * 0.7 && !c.val("R", X, Z)) T[i] = e.infranchissable;
  });
  const pres = (X, Z) => {
    const [d, j] = c.pres(W, X, Z);
    return d - D[a + j] - (j + a > k ? 0.3 : 0.1);
  };
  c.coupe((X, Z) => pres(X, Z) < 0.1);
  for (const i of [...c.inst.values()])
    if (
      !i.fixe &&
      i.s !== "ville" &&
      !i.m.includes("bridge") &&
      pres(i.p[0], i.p[2]) < (i.s === "mont" ? c.rayon(i) * 0.4 : 0.1)
    )
      c.ote(i.id);
  const met = (v, w, u) => sens([...v.slice(0, k + 1), w, ...v.slice(k + 1).map(u || ((q) => q))]),
    P = met(Q, [L[0] + dx * 0.1, L[1] + dz * 0.1]);
  c.eau = c.eau.map((q) =>
    q === r
      ? {
          ...r,
          x: P.map((q) => q[0]),
          z: P.map((q) => q[1]),
          demi: met(
            D.map((v, i) => (i > k ? v * (1 + 0.4 * lisse(1 - (S[i] - S[k]) / 1.6)) : v)),
            dl * 1.4,
          ),
          y: met(Y, bas, (q) => Math.min(q, bas)),
          chutes: [...(r.chutes || []), { id: op.id, x: L[0], z: L[1], y: Y[k], bas, demi: dl, dx, dz }],
        }
      : q,
  );
  c.sale.eau = c.sale.noms = true;
}
function sculpte(c, op, x, z) {
  const a = c.C.H.a,
    r = op.radius,
    f = op.strength ?? 0.1,
    w = c.C.H.w,
    h = c.C.H.h,
    dur = 1 - 0.85 * (op.edge || 0),
    F = (d) => lisse((1 - d / r) / dur);
  if (op.mode === "slope" && op.angle != null) {
    // from wide steps to the finest one : what is too steep slides down, both ways, and the rest stays
    const u = w / c.LX,
      tg = (Math.tan((op.angle * Math.PI) / 180) * 0.97) / u,
      l = lot(c, x, z, r),
      P = [];
    for (let k = Math.max(1, Math.round(r * u * 0.4)); k > 1; k >>= 1) P.push(k);
    P.push(1, 1, 1, 1, 1);
    for (const k of P) {
      let n = 0;
      const m = tg * k;
      c.disque("H", x, z, r, (i, d) => {
        const X = i % w,
          Y = (i / w) | 0,
          y = a[i],
          e = a[Y * w + Math.min(X + k, w - 1)] - y,
          o = a[Y * w + Math.max(X - k, 0)] - y,
          s = a[Math.min(Y + k, h - 1) * w + X] - y,
          t = a[Math.max(Y - k, 0) * w + X] - y,
          gx = Math.max(Math.abs(e), Math.abs(o)),
          gy = Math.max(Math.abs(s), Math.abs(t)),
          g = Math.hypot(gx, gy);
        if (g <= m) return;
        const ax = m * Math.max(gx / g, 0.2),
          ay = m * Math.max(gy / g, 0.2),
          q = (v, b) => (v > b ? v - b : v < -b ? v + b : 0);
        l.i[n] = i;
        l.v[n++] = y + (q(e, ax) + q(o, ax) + q(s, ay) + q(t, ay)) * 0.24 * Math.min(1, F(d) * f * 12);
      });
      for (let q = 0; q < n; q++) a[l.i[q]] = l.v[q];
    }
    return;
  }
  if (op.mode === "raise" || op.mode === "lower") {
    const s = op.mode === "raise" ? f : -f;
    c.disque("H", x, z, r, (i, d) => {
      a[i] = borne(a[i] + s * F(d), op.edge == null ? -1 : Math.min(a[i], 0), 30);
    });
  } else if (op.mode === "level" && op.edge != null) {
    op.level ??= +c.haut(x, z).toFixed(3);
    c.disque("H", x, z, r, (i, d) => {
      a[i] += (op.level - a[i]) * F(d) * Math.min(1, f * 4);
    });
  } else if (op.mode === "slope" || op.mode === "erode") {
    const u = w / c.LX,
      k = Math.max(1, Math.round(r * u * 0.06)),
      max = (Math.tan((27 * Math.PI) / 180) * k) / u,
      l = lot(c, x, z, r);
    let n = 0;
    if (op.mode === "slope") {
      c.disque("H", x, z, r, (i, d) => {
        const X = i % w,
          Y = (i / w) | 0,
          y = a[i];
        let s = 0;
        for (let q = 0; q < 4; q++) {
          const g =
            a[
              borne(Y + (q === 2 ? k : q === 3 ? -k : 0), 0, h - 1) * w +
                borne(X + (q === 0 ? k : q === 1 ? -k : 0), 0, w - 1)
            ] - y;
          if (g > max) s += g - max;
          else if (g < -max) s += g + max;
        }
        l.i[n] = i;
        l.v[n++] = y + s * 0.24 * F(d) * Math.min(1, f * 6);
      });
      for (let q = 0; q < n; q++) a[l.i[q]] = l.v[q];
    } else {
      c.disque("H", x, z, r, (i, d, X, Z) => {
        const g =
            (Math.hypot(
              a[Math.min(i + 1, a.length - 1)] - a[Math.max(i - 1, 0)],
              a[Math.min(i + w, a.length - 1)] - a[Math.max(i - w, 0)],
            ) *
              u) /
            2,
          crete =
            1 - Math.abs(bruit((X - DU[0]) / 1.15 + 0.4 * bruit(X - DU[0], Z - DU[1], 23), (Z - DU[1]) / 1.15, 22)) * 2;
        const p = i % w,
          o = (i / w) | 0,
          K = 3 * k,
          dev =
            a[i] -
            (a[o * w + Math.min(p + K, w - 1)] +
              a[o * w + Math.max(p - K, 0)] +
              a[Math.min(o + K, h - 1) * w + p] +
              a[Math.max(o - K, 0) * w + p]) /
              4,
          trop = Math.sign(dev) * Math.max(0, Math.abs(dev) - 0.32);
        l.i[n] = i;
        l.v[n++] = borne(
          a[i] +
            F(d) *
              (f * (0.25 + Math.min(1, g)) * (0.62 * crete + 0.42 * bruit((X - DU[0]) / 0.42, (Z - DU[1]) / 0.42, 24)) -
                0.45 * trop),
          -1,
          30,
        );
      });
      for (let q = 0; q < n; q++) a[l.i[q]] = l.v[q];
      const S = c.C.S.a;
      c.disque("S", x, z, r, (i, d, X, Z) => {
        if (
          d < r * 0.92 &&
          !c.val("R", X, Z) &&
          pente(c, X, Z, 0.2) > 0.72 + 0.3 * bruit((X - DU[0]) * 1.6, (Z - DU[1]) * 1.6, 25)
        ) {
          const v = c.sol("scree_mountain", X, Z);
          if (v != null) S[i] = v;
        }
      });
    }
  } else if (op.mode === "level") {
    op.level ??= +c.haut(x, z).toFixed(3);
    c.disque("H", x, z, r, (i, d) => {
      a[i] += (op.level - a[i]) * lisse((1 - d / r) * 1.6) * Math.min(1, f * 3);
    });
  } else if (op.mode === "roughen")
    c.disque("H", x, z, r, (i, d, X, Z) => {
      a[i] = Math.max(
        -1,
        a[i] +
          f *
            lisse(1 - d / r) *
            (0.7 * bruit((X - DU[0]) / 1.3, (Z - DU[1]) / 1.3, 5) +
              0.5 * bruit((X - DU[0]) / 0.5, (Z - DU[1]) / 0.5, 6)),
      );
    });
  else if (op.mode === "smooth") {
    const k = Math.max(1, Math.round(r * (c.sc.royaume ? w / c.LX : 8) * 0.14)),
      l = lot(c, x, z, r);
    let nb = 0;
    c.disque("H", x, z, r, (i, d) => {
      const X = i % w,
        Y = (i / w) | 0;
      let s = 0,
        n = 0;
      for (let v = -2; v <= 2; v++)
        for (let u = -2; u <= 2; u++) {
          s += a[borne(Y + v * k, 0, h - 1) * w + borne(X + u * k, 0, w - 1)];
          n++;
        }
      l.i[nb] = i;
      l.v[nb++] = a[i] + (s / n - a[i]) * F(d) * Math.min(1, f * 4);
    });
    for (let q = 0; q < nb; q++) a[l.i[q]] = l.v[q];
  }
}
/** the ground a gesture has raised above a lake or the sea comes out of the water : a beach at its edge, grass above, rock where it is steep. What the gesture did not raise stays as it was */
function emerge(c) {
  if (!c.lacs.length) return;
  const H = c.C.H,
    T = c.C.T,
    e = c.cl,
    sorti = [],
    vus = new Set(),
    kx = c.LX / T.w,
    kz = c.LZ / T.h,
    fx = H.w / T.w,
    fz = H.h / T.h;
  for (const [q, vieux] of c.rec.t) {
    const [k, a, b] = q.split(":");
    if (k !== "H") continue;
    const x0 = a * TUILE,
      y0 = b * TUILE,
      l = Math.min(TUILE, H.w - x0),
      h = Math.min(TUILE, H.h - y0);
    for (let j = Math.max(0, Math.floor(y0 / fz - 0.5)); j < T.h && (j + 0.5) * fz < y0 + h; j++)
      for (let i = Math.max(0, Math.floor(x0 / fx - 0.5)); i < T.w && (i + 0.5) * fx < x0 + l; i++) {
        const X = Math.floor((i + 0.5) * fx),
          Y = Math.floor((j + 0.5) * fz);
        if (X < x0 || Y < y0) continue;
        const t = j * T.w + i;
        if (vus.has(t) || (T.a[t] !== e.lac && T.a[t] !== e.mer)) continue;
        vus.add(t);
        const y = H.a[Y * H.w + X],
          lac = c.lacs.find((m) => m.s.has(t));
        if (lac && y > lac.y + 0.05 && y > vieux[(Y - y0) * l + X - x0] + 0.02) sorti.push([t, y - lac.y]);
      }
  }
  if (!sorti.length) return;
  const L = lacsDe(c),
    S = c.C.S,
    n = Math.max(1, Math.round(S.w / T.w));
  let x0 = T.w,
    y0 = T.h,
    x1 = 0,
    y1 = 0;
  for (const [t] of sorti) {
    const i = t % T.w,
      j = (t / T.w) | 0;
    x0 = Math.min(x0, i);
    x1 = Math.max(x1, i);
    y0 = Math.min(y0, j);
    y1 = Math.max(y1, j);
  }
  c.touche("T", x0, y0, x1 + 1, y1 + 1);
  c.touche("S", x0 * n, y0 * n, (x1 + 1) * n, (y1 + 1) * n);
  for (const [t, de] of sorti) {
    const i = t % T.w,
      j = (t / T.w) | 0,
      x = (i + 0.5) * kx,
      z = c.LZ - (j + 0.5) * kz,
      g = degres(c, x, z);
    for (const m of L) m.s.delete(t);
    T.a[t] = g > 42 ? e.infranchissable : g > 13 ? e.collines : e.prairie;
    for (let v = 0; v < n; v++)
      for (let u = 0; u < n; u++) {
        const X = (i + (u + 0.5) / n) * kx,
          Z = c.LZ - (j + (v + 0.5) / n) * kz,
          s = c.sol(
            g > 38
              ? "scree_mountain"
              : de < 0.16 + 0.06 * bruit((X - DU[0]) * 1.7, (Z - DU[1]) * 1.7, 34)
                ? "sand_rocky"
                : "grass_wet",
            X,
            Z,
          );
        if (s != null) S.a[(j * n + v) * S.w + i * n + u] = s;
      }
  }
  for (const [id, avant] of c.rec.i) {
    const i = !avant && c.inst.get(id);
    if (i?.s === "mont")
      c.disque("T", i.p[0], i.p[2], c.rayon(i) * 0.7, (k, d, X, Z) => {
        if (!c.val("R", X, Z) && !eaux(c).includes(T.a[k])) T.a[k] = e.infranchissable;
      });
  }
  c.lacs = L.filter((m) => m.s.size);
}
const TOUCHES = {
  water(c, op, x, z) {
    if (op.mode === "fall") return chute(c, op, x, z);
    const e = c.cl,
      r = op.radius || 1.2,
      H = c.C.H.a,
      T = c.C.T.a,
      S = c.C.S.a,
      mode = op.mode || "paint",
      pris = (X, Z) => c.val("R", X, Z) || c.villes.some((v) => (v.x - X) ** 2 + (v.z - Z) ** 2 < 5.8),
      mouille = [e.lac, e.mer];
    if (mode === "dry") {
      const L = lacsDe(c);
      c.disque("H", x, z, r, (i, d, X, Z) => {
        const l = lacEn(c, X, Z);
        if (l) H[i] = Math.max(H[i], l.y + 0.1 + 0.05 * bruit(X - DU[0], Z - DU[1], 31));
      });
      c.disque("S", x, z, r, (i, d, X, Z) => {
        if (mouille.includes(c.val("T", X, Z)))
          S[i] = c.sol(
            d > r - 0.75 + 0.3 * bruit((X - DU[0]) * 1.7, (Z - DU[1]) * 1.7, 34) ? "sand_rocky" : "grass_wet",
            X,
            Z,
          );
        else if (d < r - 0.9 && op.exact !== true && L.some((l) => l.mer) && c.sol("sand_rocky", X, Z) === S[i])
          S[i] = c.sol("grass_wet", X, Z);
      });
      c.disque("T", x, z, r, (i) => {
        if (mouille.includes(T[i])) {
          T[i] = e.plaine;
          for (const l of L) l.s.delete(i);
        }
      });
      c.lacs = L.filter((l) => l.s.size);
      return;
    }
    if (mode === "ford") {
      let m = 1e9,
        f = null;
      for (const q of c.eau)
        for (let i = 0; i < q.x.length; i++) {
          const d = Math.hypot(q.x[i] - x, q.z[i] - z) - q.demi[i];
          if (d < m) {
            m = d;
            f = [q, i];
          }
        }
      if (m > 1.2) throw Error("A ford lies on a river: click on one");
      const [q, i] = f,
        X = q.x[i],
        Z = q.z[i],
        g = Math.max(r, 0.8),
        y = q.y[i];
      c.disque("H", X, Z, g, (k, d) => {
        const t = lisse((1 - d / g) * 2);
        H[k] = Math.max(H[k], H[k] + (y - 0.07 - H[k]) * t);
      });
      c.disque("T", X, Z, g, (k) => {
        if (T[k] === e.riviere_infranchissable) T[k] = e.riviere;
      });
      c.disque("S", X, Z, g + 0.4, (k, d, a, b) => {
        if (d < g + 0.3 * bruit((a - DU[0]) * 2, (b - DU[1]) * 2, 32) && !c.val("R", a, b))
          S[k] = c.sol("sand_rocky", a, b);
      });
      return;
    }
    const L = lacsDe(c),
      la = op.level == null ? lacEn(c, x, z) : null;
    op.level ??= +(la ? la.y : Math.max(0.12, c.haut(x, z) - 0.1)).toFixed(3);
    const y = op.level,
      cl = op.sea || la?.mer || L.find((q) => q.id === op.g?.lac)?.mer ? e.mer : e.lac,
      w = RIVES[op.shore] || RIVES.beach,
      vieux = new Set(L);
    op.g ??= {};
    let l = L.find((q) => q.id === (op.g.lac ?? op.id) || q === la || (q.y === y && q.s.has(caseT(c, x, z))));
    if (!l)
      L.push(
        (l = {
          id: op.id,
          nom: op.name || (op.sea ? "New sea" : "New lake"),
          y,
          s: new Cases(c.C.T.w),
          ...(op.sea ? { mer: 1 } : {}),
        }),
      );
    op.g.lac = l.id;
    const prend = (i) => {
      for (const q of L) if (q !== l) q.s.delete(i);
      l.s.add(i);
      T[i] = cl;
    };
    if (mode === "fill") {
      if (y < 0.06) throw Error("Too low: the game has nothing under the level of the sea");
      const b = bassin(c, x, z, y);
      if (!b) throw Error("The water would run out of this hollow: raise its rim, or fill it lower");
      if (!b.size) throw Error("There is no hollow to fill here: lower the land first");
      const n = c.C.T.w,
        kx = c.LX / n,
        kz = c.LZ / c.C.T.h;
      let x0 = 1e9,
        x1 = 0,
        y0 = 1e9,
        y1 = 0;
      for (const i of b) {
        x0 = Math.min(x0, i % n);
        x1 = Math.max(x1, i % n);
        y0 = Math.min(y0, (i / n) | 0);
        y1 = Math.max(y1, (i / n) | 0);
      }
      c.touche("T", x0, y0, x1 + 1, y1 + 1);
      for (const i of b) if (!c.C.R.a[i]) prend(i);
      const dans = (X, Z) => l.s.has(caseT(c, X, Z));
      const mx = ((x0 + x1 + 1) / 2) * kx,
        mz = c.LZ - ((y0 + y1 + 1) / 2) * kz,
        R2 = (Math.hypot(x1 - x0 + 2, y1 - y0 + 2) / 2) * Math.max(kx, kz) + 0.5;
      c.disque("S", mx, mz, R2, (i, d, X, Z) => {
        if (
          !c.val("R", X, Z) &&
          (dans(X, Z) || dans(X + 0.35, Z) || dans(X - 0.35, Z) || dans(X, Z + 0.35) || dans(X, Z - 0.35))
        )
          S[i] = c.sol(op.shore === "marsh" ? "mud_wet" : "sand_rocky", X, Z);
      });
      c.coupe(dans);
      for (const i of [...c.inst.values()]) if (!i.fixe && i.s === "objet" && dans(i.p[0], i.p[2])) c.ote(i.id);
      return;
    }
    const D = Math.min(op.depth || 0.8, w.max),
      ch = [];
    {
      const q = c.C.R,
        kx = c.LX / q.w,
        kz = c.LZ / q.h,
        R2 = r + 1.4;
      for (let j = Math.max(0, ((c.LZ - z - R2) / kz) | 0); j < Math.min(q.h, (c.LZ - z + R2) / kz); j++)
        for (let i = Math.max(0, ((x - R2) / kx) | 0); i < Math.min(q.w, (x + R2) / kx); i++)
          if (q.a[j * q.w + i]) ch.push((i + 0.5) * kx, c.LZ - (j + 0.5) * kz);
    }
    const bord = (X, Z) => {
      const b = r * (0.9 + 0.1 * bruit((X - DU[0]) / 1.1, (Z - DU[1]) / 1.1, 33));
      if (!ch.length) return b;
      let m = 9;
      for (let i = 0; i < ch.length; i += 2) {
        const d = (ch[i] - X) ** 2 + (ch[i + 1] - Z) ** 2;
        if (d < m) m = d;
      }
      return m >= 9
        ? b
        : Math.min(b, Math.hypot(X - x, Z - z) + Math.sqrt(m) - 0.95 - 0.12 * bruit(X - DU[0], Z - DU[1], 41));
    };
    c.disque("H", x, z, r + w.b, (i, d, X, Z) => {
      if (pris(X, Z)) return;
      const R = bord(X, Z),
        q = d - R;
      if (q < 0) H[i] = Math.min(H[i], Math.max(0.02, y - 0.04 - D * lisse(-q / (r * w.f))));
      else {
        const v = c.val("T", X, Z);
        if (mouille.includes(v)) return;
        H[i] = Math.min(H[i], y + 0.05 + w.k * q + w.q * q * q + (q > w.b * 0.8 ? (q - w.b * 0.8) * 14 : 0));
        if (![e.riviere, e.riviere_infranchissable].includes(v))
          H[i] = Math.max(H[i], y + 0.06 - Math.max(0, q - 0.5) * 0.5);
      }
    });
    c.disque("T", x, z, r + 1, (i, d, X, Z) => {
      if (pris(X, Z)) return;
      if (d < bord(X, Z)) prend(i);
      else if (op.shore === "marsh" && [e.plaine, e.prairie, e.collines].includes(T[i]) && d < bord(X, Z) + 0.9)
        T[i] = e.marais;
    });
    c.disque("S", x, z, r + 1.8, (i, d, X, Z) => {
      if (pris(X, Z)) return;
      const q = d - bord(X, Z) + 0.3 * bruit((X - DU[0]) * 1.7, (Z - DU[1]) * 1.7, 34);
      if (
        q > (op.shore === "marsh" ? 1.3 : op.shore === "cliff" ? 0.7 : 0.55) ||
        (q > 0 && mouille.includes(c.val("T", X, Z)))
      )
        return;
      S[i] = c.sol(
        op.shore === "marsh"
          ? q < 0.1
            ? "mud_wet"
            : "marsh"
          : op.shore === "cliff" && q > -0.2
            ? "scree_mountain"
            : op.calm && q > 0.05 && bruit((X - DU[0]) / 1.3, (Z - DU[1]) / 1.3, 37) < 0.42
              ? "grass_wet"
              : "sand_rocky",
        X,
        Z,
      );
    });
    c.coupe((X, Z) => {
      const d = Math.hypot(X - x, Z - z);
      return d < r + 0.3 && d < bord(X, Z) + 0.15 && !pris(X, Z);
    });
    for (const i of [...c.inst.values()])
      if (
        !i.fixe &&
        i.s !== "ville" &&
        !i.m.includes("bridge") &&
        Math.hypot(i.p[0] - x, i.p[2] - z) < r * 0.95 + (i.s === "mont" ? c.rayon(i) * 0.5 : 0)
      )
        c.ote(i.id);
    c.lacs = L.filter((q) => q.s.size);
  },
  sculpt(c, op, x, z) {
    c.remue(op, x, z, op.radius, () => sculpte(c, op, x, z));
  },
  claim(c, op, x, z) {
    reclame(c, op, x, z);
  },
  coast(c, op, x, z) {
    peintCote(c, op, x, z);
  },
  tint(c, op, x, z) {
    teint(c, op, x, z);
  },
  mark(c, op, x, z) {
    marqueSol(c, op, x, z);
  },
  biome(c, op, x, z) {
    peintPays(c, op, x, z, { boisNaturel });
  },
  ground(c, op, x, z) {
    (op.mode === "natural" ? naturel : op.mode === "blend" ? adoucit : peint)(c, op, x, z);
  },
  unroad(c, op, x, z) {
    const r = op.radius;
    if (
      efface(
        c,
        (k, m, f) => c.disque(k, x, z, r + m, (i, d, X, Z) => f(i, X, Z)),
        () => true,
      ) + effaceSentiers(c, x, z, r)
    )
      op.m = 1;
  },
  bulldoze(c, op, x, z) {
    rase(c, op, x, z);
  },
  terrain(c, op, x, z) {
    const v = op.mode === "open" ? c.cl[op.class || "prairie"] : c.cl[op.class || "infranchissable"],
      a = c.C.T.a,
      e = c.cl;
    c.disque("T", x, z, op.radius, (i) => {
      if (![e.riviere, e.riviere_infranchissable, e.lac, e.mer, e.fleuve_navigable].includes(a[i])) a[i] = v;
    });
  },
  dress(c, op, x, z) {
    if (c.sc.royaume) throw Error("Fields, rocks and flowers belong to a region: open one in detail first");
    pare(c, op, x, z);
  },
  forest(c, op, x, z) {
    const r = op.radius;
    if (op.mode === "clear") {
      c.coupe((X, Z) => Math.hypot(X - x, Z - z) < r);
      const T = c.C.T.a,
        e = c.cl;
      c.disque("T", x, z, r, (i) => {
        if ([e.bois, e.foret_dense, e.foret_infranchissable, e.bois_infranchissable].includes(T[i])) T[i] = e.prairie;
      });
      if (c.sc.royaume)
        c.disque("S", x, z, r, (i, d, X, Z) => {
          if (!c.C.S.a[i] && d < r * (0.9 + 0.1 * bruit(X - DU[0], Z - DU[1], 4)))
            c.C.S.a[i] = c.sol("grass_wet", X, Z);
        });
      return;
    }
    if (op.mode === "change") return changeBois(c, op, x, z);
    if (Object.hasOwn(BOIS, String(op.species)) && c.sc.royaume)
      throw Error("The woods of the other lands belong to a region: open one in detail first");
    if ((op.natural || Object.hasOwn(BOIS, String(op.species))) && !c.sc.royaume) return boisNaturel(c, op, x, z);
    op.g ??= hasard(op.id);
    const L = {
      mountain: ["tree_large_mtn_01", "tree_large_mtn_02", "tree_large_mtn_04", "tree_small_03"],
      lowland: ["tree_large_01", "tree_large_02", "tree_large_03", "tree_large_04", "tree_small_01", "tree_small_02"],
      snow: ["tree_small_snow_01", "tree_small_snow_02", "tree_small_snow_03", "tree_small_snow_04"],
      shrubs: ["shrubs_01", "shrubs_02", "shrubs_03", "shrubs_04"],
    }[op.species === "auto" ? "lowland" : op.species || "lowland"]
      .map((n) => c.essences.indexOf(n))
      .filter((e) => e >= 0);
    const pas = 0.62 / Math.sqrt(op.density || 1),
      e = c.cl,
      n = Math.ceil(((3.1416 * r * r) / (pas * pas)) * 0.55);
    op.v ??= c.arb.filter((a) => !a.mort).map((a) => [a.x, a.z]);
    const pr = op.v.filter((a) => Math.abs(a[0] - x) < r + 1 && Math.abs(a[1] - z) < r + 1);
    for (let k = 0; k < (L.length ? n : 0); k++) {
      const t = op.g() * 6.283,
        q = r * Math.sqrt(op.g()),
        X = x + q * Math.cos(t),
        Z = z + q * Math.sin(t),
        u = op.g();
      if (pr.some((p) => (p[0] - X) ** 2 + (p[1] - Z) ** 2 < pas * pas) || c.val("R", X, Z)) continue;
      const cl = c.val("T", X, Z);
      if (
        [e.riviere, e.riviere_infranchissable, e.lac, e.mer].includes(cl) ||
        c.villes.some((v) => Math.hypot(v.x - X, v.z - Z) < 2.2)
      )
        continue;
      c.plante(X, Z, L[(u * L.length) | 0], op.g);
      op.v.push([X, Z]);
      pr.push([X, Z]);
    }
    if (op.species !== "shrubs") {
      const T = c.C.T.a,
        S = c.C.S.a;
      if (c.sc.royaume)
        return c.disque("T", x, z, r, (i, d, X, Z) => {
          if (
            d < r * (0.88 + 0.12 * bruit((X - DU[0]) / 1.5, (Z - DU[1]) / 1.5, 4)) &&
            [e.plaine, e.prairie, e.collines].includes(T[i]) &&
            !c.val("R", X, Z) &&
            !c.villes.some((v) => Math.hypot(v.x - X, v.z - Z) < 3)
          )
            T[i] = e.bois;
        });
      c.disque("T", x, z, r * 0.9, (i, d, X, Z) => {
        if ([e.plaine, e.prairie].includes(T[i]) && !c.val("R", X, Z)) T[i] = e.bois;
      });
      c.disque("S", x, z, r, (i, d, X, Z) => {
        if (d < r * (0.85 + 0.2 * bruit((X - DU[0]) * 1.5, (Z - DU[1]) * 1.5, 4)) && !c.val("R", X, Z))
          S[i] = c.sol("underlay_forest", X, Z);
      });
    }
  },
};
function plie(c, op) {
  const U = pts(op);
  if (U.length < 2) throw Error("Give a place on the river, then where it should go");
  const loin = (r) =>
    Math.min(
      ...[U[0], U.at(-1)].map((p) => {
        const [d, i] = c.pres(
          r.x.map((x, i) => [x, r.z[i]]),
          ...p,
        );
        return d - r.demi[i];
      }),
    );
  let r = c.eau.find((r) => r.id === op.target);
  if (!r || loin(r) > 1.6)
    r = c.eau.reduce(
      (m, q) => {
        const d = loin(q);
        return d < m[0] ? [d, q] : m;
      },
      [1.6, null],
    )[1];
  if (!r) throw Error("No river here: the first or the last point must lie on it");
  const n = r.x.length,
    monte = r.y[n - 1] > r.y[0] + 0.01,
    sens = (v) => (monte ? [...v].reverse() : [...v]),
    Q = sens(r.x.map((x, i) => [x, r.z[i]])),
    D = sens(r.demi),
    Y = sens(r.y);
  let V = U.map((p) => [p[0], p[1]]),
    [da, ia] = c.pres(Q, ...V[0]),
    [db, ib] = c.pres(Q, ...V.at(-1)),
    libre = null;
  const pres = (d, i) => d < D[i] + 1.6;
  if (!pres(da, ia) || !pres(db, ib) || (op.join && op.end)) {
    if (!pres(da, ia)) {
      V.reverse();
      ia = ib;
    }
    const f = V.at(-1);
    if (
      op.end
        ? op.end === "source"
        : Math.hypot(f[0] - Q[0][0], f[1] - Q[0][1]) < Math.hypot(f[0] - Q[n - 1][0], f[1] - Q[n - 1][1])
    ) {
      libre = "source";
      V.reverse();
      ib = ia;
      ia = 0;
      V[V.length - 1] = Q[ib];
    } else {
      libre = "mouth";
      ib = n - 1;
      V[0] = Q[ia];
    }
  } else {
    if (ia > ib) {
      V.reverse();
      [ia, ib] = [ib, ia];
    }
    V[0] = Q[ia];
    V[V.length - 1] = Q[ib];
  }
  if (op.join && libre === "mouth") {
    const a = prise(c, ...V.at(-1), r.id, 0);
    if (a) V = arrive(c, V, a, D[ib]);
  }
  if (ib - ia < 2) throw Error("The two ends are too close to each other on the river");
  const vers = (i, s) => {
      let k = i;
      while (k + s >= 0 && k + s < n && Math.hypot(Q[k][0] - Q[i][0], Q[k][1] - Q[i][1]) < 1.6) k += s;
      return k === i ? null : Q[k];
    },
    av = libre === "source" ? null : vers(ia, -1),
    ap = libre === "mouth" ? null : vers(ib, 1),
    ligne = courbe([...(av ? [av] : []), ...V, ...(ap ? [ap] : [])]),
    i0 = av ? c.pres(ligne, ...V[0])[1] : 0,
    i1 = ap ? c.pres(ligne, ...V.at(-1))[1] : ligne.length - 1,
    P = ligne.slice(i0, i1 + 1);
  if (P.length < 4) throw Error("This bend is too short");
  const m = P.length,
    S = longueurs(P),
    L = S[m - 1],
    e = c.cl,
    a = c.C.H.a,
    T = c.C.T.a,
    lits = [e.riviere, e.riviere_infranchissable, e.fleuve_navigable],
    garde = [...Q.slice(0, ia), ...Q.slice(ib + 1)],
    larg = Math.max(...D.slice(ia, ib + 1));
  for (const [x, z] of P) if (x < 0 || z < 0 || x > c.LX || z > c.LZ) throw Error("The river would leave the map");
  for (const v of c.villes)
    if (!v.unique && c.pres(P, v.x, v.z)[0] < larg + 1.2)
      throw Error(`The river would run through ${v.en}: lead it further away`);
  P.forEach(([x, z], i) => {
    if (
      (libre === "source" || S[i] > 3 + larg) &&
      (libre === "mouth" || L - S[i] > 3 + larg) &&
      garde.length &&
      c.pres(garde, x, z)[0] < 2 * larg + 0.3
    )
      throw Error("The river would run into itself: make the bend wider or longer");
  });
  const compte = {};
  for (let i = ia; i <= ib; i++) {
    const v = c.val("T", ...Q[i]);
    if (lits.includes(v)) compte[v] = (compte[v] || 0) + 1;
  }
  const classe = +(
    Object.keys(compte).sort((x, y) => compte[y] - compte[x])[0] ??
    (larg > 0.55 * c.UX * 1.6 ? e.riviere_infranchissable : e.riviere)
  );
  // ---- the old bed : from one bank to the other
  const O = Q.slice(ia, ib + 1),
    no = O.length,
    rive = (i) => Math.max(0.7, D[ia + i] * 1.7),
    R = O.map((_, i) => D[ia + i] * 1.36 + rive(i) + 0.25),
    nor = O.map((_, i) => {
      const p = O[Math.max(i - 1, 0)],
        q = O[Math.min(i + 1, no - 1)],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
    }),
    bord = (s) =>
      O.map((p, i) => {
        const x = p[0] + s * nor[i][0] * R[i],
          z = p[1] + s * nor[i][1] * R[i],
          t = c.val("T", x, z),
          eau = [...lits, e.lac, e.mer].includes(t);
        return {
          h: eau || x < 0 || z < 0 || x > c.LX || z > c.LZ ? null : c.haut(x, z),
          t: eau || t === e.vallee_ou_passe ? e.prairie : t,
          s: c.val("S", x, z),
          eau,
        };
      }),
    G = bord(1),
    W = bord(-1),
    voisins = c.eau
      .filter((q) => q !== r)
      .flatMap((q) => q.x.map((x, i) => [x, q.z[i], q.demi[i]]))
      .filter((q) => O.some((p, i) => Math.hypot(p[0] - q[0], p[1] - q[1]) < R[i] + 3 * q[2] + 1));
  const hG = moyenne(
      O.map((_, i) => G[i].h ?? W[i].h ?? Y[ia + i] + 0.3),
      3,
    ),
    hW = moyenne(
      O.map((_, i) => W[i].h ?? G[i].h ?? Y[ia + i] + 0.3),
      3,
    ),
    Rm = Math.max(...R),
    cote = (t, x, z) => {
      const k = borne(Math.round(t), 0, no - 1);
      return [k, (x - O[k][0]) * nor[k][0] + (z - O[k][1]) * nor[k][1] >= 0 ? 1 : -1];
    },
    bout = (t) => (t <= 0 && av) || (t >= no - 1 && ap),
    autre = (x, z) => {
      let w = 1;
      for (const q of voisins)
        w = Math.min(w, lisse((Math.hypot(q[0] - x, q[1] - z) - q[2] - 0.1) / Math.max(0.7, q[2] * 1.7)));
      return w;
    };
  vite(c, "H", O, Rm, (i, d, t, x, z) => {
    if (bout(t) || [e.lac, e.mer].includes(c.val("T", x, z))) return;
    const [k, s] = cote(t, x, z),
      q = d / R[k];
    if (q >= 1) return;
    const h = hW[k] + ((hG[k] - hW[k]) * (s * q + 1)) / 2 + 0.03 * bruit((x - DU[0]) * 1.4, (z - DU[1]) * 1.4, 41),
      w = (1 - lisse((q - 0.75) / 0.25)) * autre(x, z);
    a[i] += (h - a[i]) * w;
  });
  vite(c, "S", O, larg + 1.05, (i, d, t, x, z) => {
    if (bout(t) || [e.lac, e.mer].includes(c.val("T", x, z))) return;
    const [k, s] = cote(t, x, z);
    if (d < D[ia + k] + 1.05 && autre(x, z) > 0.5) {
      const b = s > 0 ? G[k] : W[k];
      c.C.S.a[i] = b.eau ? c.sol("grass_wet", x, z) : b.s;
    }
  });
  vite(c, "T", O, larg * 1.4 + 0.35, (i, d, t, x, z) => {
    if (bout(t)) return;
    const [k, s] = cote(t, x, z);
    if (d < D[ia + k] * 1.4 + 0.35 && lits.includes(T[i]) && autre(x, z) > 0.1) T[i] = (s > 0 ? G[k] : W[k]).t;
  });
  const reste = [...garde, ...voisins];
  for (const i of [...c.inst.values()])
    if (
      !i.fixe &&
      i.m.includes("bridge") &&
      c.pres(O, i.p[0], i.p[2])[0] < larg + 0.6 &&
      c.pres(reste, i.p[0], i.p[2])[0] > larg + 0.4
    )
      c.ote(i.id);
  // ---- the new one : level with what it leaves and what it joins, never climbing
  const ya = Y[ia],
    yb = Y[ib],
    lac =
      libre === "mouth"
        ? [...P]
            .reverse()
            .slice(0, 8)
            .map((p) => lacEn(c, ...p))
            .find(Boolean)
        : null;
  let fin = libre === "mouth" ? null : yb;
  if (lac) fin = lac.y;
  else if (libre === "mouth")
    for (const q of c.eau)
      if (q !== r) {
        const [d, k] = c.pres(
          q.x.map((x, i) => [x, q.z[i]]),
          ...P[m - 1],
        );
        if (d < q.demi[k] + 1.2) fin = q.y[k];
      }
  if (fin != null && libre !== "source") fin = Math.min(fin, ya);
  const sol = moyenne(
    P.map((p) => c.haut(...p) - 0.14),
    10,
  );
  let b = libre === "source" ? 1e9 : ya,
    y = sol.map((h) => (b = Math.min(b, h)));
  if (fin != null) y = y.map((v) => Math.max(v, fin));
  y = moyenne(y, 6).map((v, i) => {
    if (libre !== "source") v += (ya - v) * lisse(1 - S[i] / 3);
    return fin == null ? v : v + (fin - v) * lisse((S[i] - L + 3) / 3);
  });
  for (let i = 1; i < m; i++) y[i] = Math.min(y[i], y[i - 1]);
  if (fin != null) y = y.map((v) => Math.max(v, fin));
  const demi = P.map((_, i) => {
      const u = S[i] / L,
        k = ia + u * (ib - ia),
        f = k | 0,
        w = D[f] + ((D[f + 1] ?? D[f]) - D[f]) * (k - f);
      return (
        w *
        (op.spring && libre === "source" ? 0.28 + 0.72 * lisse(S[i] / Math.min(L * 0.75, 7)) : 1) *
        (1 + 0.1 * bruit(S[i] / 2.3, 7.5, 35) * lisse(S[i] / 2) * lisse((L - S[i]) / 2))
      );
    }),
    dans = (x, z) => [e.lac, e.mer].includes(c.val("T", x, z)),
    Rn = larg * 1.1 + Math.max(0.7, larg * 1.7) + 0.3;
  vite(c, "H", P, Rn, (i, d, t, x, z) => {
    if (dans(x, z)) return;
    const k = Math.round(t),
      q = demi[k],
      f = Math.max(0.7, q * 1.7),
      l = lisse((d - q) / f),
      h =
        a[i] * l + (y[k] + 0.14) * (1 - l) - (0.3 + 0.5 * Math.min(q, 0.6)) * (1 - lisse((d - q * 0.55) / (q * 0.65)));
    a[i] = lits.includes(c.val("T", x, z)) ? Math.min(a[i], h) : h;
  });
  vite(c, "T", P, larg * 1.1 + 0.2, (i, d, t) => {
    if (d < demi[Math.round(t)] + 0.05 && T[i] !== e.lac && T[i] !== e.mer) T[i] = classe;
  });
  vite(c, "S", P, larg * 1.1 + 1.1, (i, d, t, x, z) => {
    if (dans(x, z)) return;
    const q = d - demi[Math.round(t)],
      u = bruit((x - DU[0]) / 1.3, (z - DU[1]) / 1.3, 37);
    if (q < 0.22 + 0.5 * Math.max(0, u) + 0.14 * bruit((x - DU[0]) * 2, (z - DU[1]) * 2, 12))
      c.C.S.a[i] = c.sol(
        q > 0 && u < -0.1 ? "mud_wet" : op.calm && q > 0 && u < 0.42 ? "grass_wet" : "sand_rocky",
        x,
        z,
      );
    else if (q < 0.7 + 0.3 * bruit(x - DU[0], z - DU[1], 38) && !c.val("R", x, z))
      c.C.S.a[i] = c.sol("grass_wet", x, z);
  });
  c.coupe((x, z) => {
    const [d, k] = c.pres(P, x, z);
    return d < demi[k] + 0.35;
  });
  for (const i of [...c.inst.values()])
    if (!i.fixe && i.s !== "ville" && !i.m.includes("bridge")) {
      const [d, k] = c.pres(P, i.p[0], i.p[2]);
      if (d < demi[k] + (i.s === "mont" ? c.rayon(i) * 0.55 : 0.25)) c.ote(i.id);
    }
  const F = (x, y) => sens([...x.slice(0, ia), ...y, ...x.slice(ib + 1)]),
    C = F(Q, P);
  c.eau = c.eau.map((q) =>
    q === r
      ? {
          ...r,
          x: C.map((p) => p[0]),
          z: C.map((p) => p[1]),
          demi: F(D, demi),
          y: F(Y, y),
          ...(r.chutes
            ? {
                chutes: r.chutes.filter((q) => {
                  const k = c.pres(Q, q.x, q.z)[1];
                  return k < ia || k > ib;
                }),
              }
            : {}),
        }
      : q,
  );
  c.sale.eau = c.sale.noms = true;
  for (const q of c.chemins) ponts(c, q.P);
  pontsPeints(c, P, demi, y);
}
/** how a mountain is turned so that none of its twins nearby looks the same way : two alike side by side are what the eye finds first */
export const capSeul = (c, m, x, z, cap) => {
  const lac = (M) => (Math.atan2(-M[2], M[0]) * 180) / Math.PI,
    V = [];
  for (const i of c.inst.values())
    if (i.s === "mont" && i.m === m && Math.hypot(i.p[0] - x, i.p[2] - z) < 14) V.push(lac(i.M));
  if (!V.length) return cap;
  const e = (t) => {
    const a = lac(matrice(t, 1, 1, 1));
    return Math.min(...V.map((q) => Math.abs(((((a - q) % 360) + 540) % 360) - 180)));
  };
  let bon = cap,
    max = e(cap);
  for (const t of [0, 180, 30, -30, 210, 150, 60, -60, 240, 120, 90, -90]) {
    const n = e(cap + t);
    if (n >= 28) return cap + t;
    if (n > max) {
      max = n;
      bon = cap + t;
    }
  }
  return bon;
};
const GESTES = {
  /** the light of some lands, or of the whole map (all) : ciels.js. light null gives them back */
  light(c, op) {
    eclaireTerres(c, op);
  },
  sculpt(c, op) {
    for (const [x, z] of pts(op)) TOUCHES.sculpt(c, op, x, z);
  },
  ground(c, op) {
    for (const [x, z] of traces(op)) TOUCHES.ground(c, op, x, z);
  },
  tint(c, op) {
    for (const [x, z] of traces(op)) TOUCHES.tint(c, op, x, z);
  },
  mark(c, op) {
    for (const [x, z] of traces(op)) marqueSol(c, op, x, z);
  },
  siege(c, op) {
    choisitSiege(c, op);
  },
  /** a whole land at once : its ground, its woods, its rocks, its mountains and its snow (biomes.js) */
  biome(c, op) {
    const P = pts(op);
    for (const [x, z] of op.exact || P.length < 2 || op.whole ? P : courbe(P, Math.max(0.8, op.radius * 0.4)))
      TOUCHES.biome(c, op, x, z);
    delete op.m;
  },
  /** whose land it is : painted by hand, shared out among the towns, or named */
  claim(c, op) {
    for (const [x, z] of traces(op)) reclame(c, op, x, z);
  },
  regions(c, op) {
    partage(c, op);
  },
  seas(c, op) {
    partageMers(c, op);
  },
  /** where one lands : painted by hand, or read from the shore */
  coast(c, op) {
    for (const [x, z] of traces(op)) peintCote(c, op, x, z);
    if (!op.m)
      throw Error(
        "There is no coast here: a beach or a cliff lies where the land meets the sea, or a river ships sail",
      );
  },
  coasts(c, op) {
    choisitCotes(c, op);
  },
  province(c, op) {
    nomme(c, op);
  },
  holding(c, op) {
    tient(c, op);
  },
  terrain(c, op) {
    for (const [x, z] of traces(op)) TOUCHES.terrain(c, op, x, z);
  },
  /** everything under the brush goes, by families. A town or an army goes only when it is named */
  bulldoze(c, op) {
    delete op.m;
    delete op.g;
    for (const [x, z] of traces(op)) TOUCHES.bulldoze(c, op, x, z);
    const parti = c.rec.parti;
    for (const n of op.towns || []) {
      const i = [...c.inst.values()].find((i) => i.ville === n);
      if (!i) throw Error("There is no town called " + n);
      c.ote(i.id);
      parti.towns.push(n);
      parti.near.delete(n);
      op.m = 1;
    }
    for (const id of op.armies || []) {
      const a = c.armees.find((a) => a.id === id);
      if (!a) throw Error("There is no such army on the map");
      c.armees = c.armees.filter((q) => q !== a);
      parti.armies.push(a.nom);
      parti.camps.delete(id);
      c.sale.noms = true;
      op.m = 1;
    }
    if (!op.m)
      throw Error(
        parti.near.size
          ? `Only ${[...parti.near].join(", ")} stands here: a town goes when it is named`
          : "There is nothing to remove here",
      );
  },
  /** a road wiped off, by a brush (points and radius) or a whole stretch (the line of the road, `stretch`) */
  unroad(c, op) {
    let n = 0;
    if (op.stretch) n = sansRoute(c, pts(op), op.ends ?? [1, 1], 0, op.road);
    else {
      delete op.m;
      for (const [x, z] of traces(op)) TOUCHES.unroad(c, op, x, z);
      n = op.m;
    }
    if (!n) throw Error("There is no road here to wipe off");
  },
  /** a stretch of road takes another way between two places of it : the old one goes, the new one is laid */
  reroute(c, op) {
    const O = op.old;
    if (!Array.isArray(O) || O.length < 2 || O.some((p) => !Number.isFinite(p[0]) || !Number.isFinite(p[1])))
      throw Error('This gesture needs "old", the line of the road as it runs today');
    const U = pts(op);
    if (U.length < 2) throw Error("Give the road at least two places");
    const Q = courbe(O, 0.3);
    if (
      Q.filter((p) =>
        [
          [0, 0],
          [0.2, 0],
          [-0.2, 0],
          [0, 0.2],
          [0, -0.2],
        ].some((q) => surRoute(c, p[0] + q[0], p[1] + q[1])),
      ).length <
      Q.length * 0.6
    )
      throw Error("The road is no longer where this gesture found it");
    const P = courbe(op.free ? U : chemin(c, U));
    if (devient(c, P).filter((h) => h.kind === "blocked").length)
      throw Error("The road would run into the water of a lake or a sea");
    const de = routeDessinee(c, ...Q[Q.length >> 1]);
    sansRoute(c, O, [0, 0], op.clean ? 0.3 : 0);
    route(c, P, (op.width || 0.6) / 2, op.name, op.kind, op.square);
    if (de) c.chemins = [...c.chemins.slice(0, -1), { ...c.chemins.at(-1), de }];
  },
  dress(c, op) {
    for (const [x, z] of traces(op)) TOUCHES.dress(c, op, x, z);
    delete op.g;
    delete op.v;
    delete op.m;
  },
  forest(c, op) {
    for (const [x, z] of traces(op)) TOUCHES.forest(c, op, x, z);
    delete op.g;
    delete op.v;
    delete op.m;
  },
  /** one soft shape along a line : amount added (or a target height), in u */
  shape(c, op) {
    const P = courbe(pts(op)),
      a = c.C.H.a,
      r = op.radius;
    if (op.adapt && c.eau.length)
      releve(
        c,
        ...P[P.length >> 1],
        r + Math.max(...P.map((p) => Math.hypot(p[0] - P[P.length >> 1][0], p[1] - P[P.length >> 1][1]))),
      );
    c.long("H", P.length > 1 ? P : [P[0], P[0]], r, (i, d) => {
      const f = lisse((1 - d / r) * (1 + (op.flat || 0)));
      a[i] = borne(op.target != null ? a[i] + (op.target - a[i]) * f : a[i] + op.amount * f, -1, 30);
    });
  },
  /** a mountain range : foothills, a soft swell, then the game's own mountains standing on it */
  ridge(c, op) {
    const P = courbe(pts(op)),
      S = longueurs(P),
      L = S.at(-1),
      w = op.width / 2,
      a = c.C.H.a,
      g = hasard(op.id),
      s = [...op.id].reduce((q, k) => (q * 31 + k.charCodeAt(0)) | 0, 7) & 1023,
      e = c.cl,
      bout = (t) => lisse((Math.min(S[t | 0], L - S[t | 0]) + w * 0.5) / w);
    c.long("H", P, w * 1.7, (i, d, t, x, z) => {
      const n = bruit((x - DU[0]) / 3, (z - DU[1]) / 3, s),
        f = bruit((x - DU[0]) / 1.1, (z - DU[1]) / 1.1, s + 1),
        b = bout(t) * abri(c, x, z);
      a[i] +=
        b *
        (op.height * 0.34 * lisse(1 - d / (w * (1.05 + 0.2 * n))) * (1 + 0.3 * f) +
          op.height * 0.09 * lisse(1 - Math.abs(d - w * 1.15) / (w * 0.55)) * (1 + 0.8 * n));
    });
    c.long("T", P, w * 1.1, (i, d, t, x, z) => {
      if (
        d < w * (0.82 + 0.14 * bruit((x - DU[0]) / 2, (z - DU[1]) / 2, s)) * bout(t) &&
        abri(c, x, z) > 0.5 &&
        !c.val("R", x, z) &&
        ![e.riviere, e.riviere_infranchissable, e.lac, e.mer].includes(c.C.T.a[i])
      )
        c.C.T.a[i] = e.infranchissable;
      else if (d < w * 1.6 && c.C.T.a[i] === e.prairie) c.C.T.a[i] = e.collines;
    });
    c.long("S", P, w * 1.2, (i, d, t, x, z) => {
      if (
        d < w * (0.95 + 0.25 * bruit(x - DU[0], z - DU[1], s + 2)) * bout(t) &&
        abri(c, x, z) > 0.3 &&
        !c.val("R", x, z)
      )
        c.C.S.a[i] = c.sol("scree_mountain", x, z);
    });
    c.coupe((x, z) => c.pres(P, x, z)[0] < w * 0.75);
    if (op.mountains === false) return;
    const M = (k) => `rigidmodels/campaign/generic_props/mountains/empire/empire_mountain_0${k}.wsmodel`,
      tas = w > 6 ? [1, 2, 3, 4] : w > 3.6 ? [2, 4, 5, 6] : [5, 7, 8, 9],
      pose = [];
    let av = 0;
    const range = (dec, ech, l) => {
      for (let q = w * 0.35 * bout(0); q < L;) {
        let k = l[(g() * l.length) | 0];
        if (k === av) k = l[(l.indexOf(k) + 1) % l.length];
        av = k;
        const m = c.sc.modeles[M(k)];
        if (!m) break;
        const i = Math.min(
            P.length - 1,
            S.findIndex((v) => v >= q),
          ),
          t = P[Math.min(i + 1, P.length - 1)],
          b = P[Math.max(i - 1, 0)],
          tx = t[0] - b[0],
          tz = t[1] - b[1],
          n = Math.hypot(tx, tz) || 1,
          o = dec * w * (1 + 0.25 * (g() - 0.5)),
          x = P[i][0] - (tz / n) * o,
          z = P[i][1] + (tx / n) * o,
          fx = Math.min(1.15, (w * ech * 1.25) / Math.max(m.hi[2], 1)),
          sy = borne((op.height * ech * (0.75 + 0.4 * g()) * bout(i)) / m.hi[1], 0.3, 1.6);
        if (
          !c.val("R", x, z) &&
          c.C.T.a.length &&
          !c.villes.some((v) => Math.hypot(v.x - x, v.z - z) < 3 + m.hi[2] * fx * 0.7)
        ) {
          const cap = (Math.atan2(-tz, tx) * 180) / Math.PI + (g() < 0.5 ? 180 : 0) + 30 * (g() - 0.5);
          c.pose(M(k), x, z, op.alone ? capSeul(c, M(k), x, z, cap) : cap, [fx, sy, fx], "mont");
        }
        q += m.hi[0] * fx * 1.15;
      }
    };
    range(0, 0.85, tas);
    if (w > 2.6) {
      range(0.62, 0.5, [6, 7, 8, 9]);
      range(-0.62, 0.5, [6, 7, 8, 9]);
    }
    if (op.land) vetMonts(c, op, op.land);
  },
  /** a ramp : the same climb all the way, from the ground of its first point to the ground of its last. Its sides are as wide as the step they hide ; towns and water keep their ground */
  ramp(c, op) {
    const P = courbe(pts(op)),
      s = longueurs(P),
      L = s.at(-1),
      w = (op.width || 2.4) / 2,
      a = c.C.H.a,
      e = c.cl;
    if (L < 0.5) throw Error("This ramp is too short");
    const h0 = c.haut(...P[0]),
      h1 = c.haut(...P.at(-1)),
      y = s.map((q) => h0 + ((h1 - h0) * q) / L),
      eau = [e.riviere, e.riviere_infranchissable, e.fleuve_navigable, e.lac, e.mer],
      mouille = (x, z) => eau.includes(c.val("T", x, z));
    if (P.some((p) => mouille(...p)))
      throw Error("A ramp cannot cross water: stop it on the bank, or draw a road, which builds its own bridge");
    const cote = (dh) => Math.min(7, Math.max(1, dh * 1.5)),
      R = w + cote(Math.max(...P.map((p, i) => Math.abs(c.haut(...p) - y[i]))) * 1.4),
      ville = (x, z) => {
        let k = 1;
        for (const v of c.villes) k = Math.min(k, lisse((Math.hypot(v.x - x, v.z - z) - 1.9) / 1.2));
        return k;
      };
    c.long("H", P, R, (i, d, t, x, z) => {
      if (mouille(x, z)) return;
      const j = Math.min(t | 0, y.length - 1),
        Y = y[j] + ((y[j + 1] ?? y[j]) - y[j]) * (t - j),
        f = d <= w ? 1 : lisse(1 - (d - w) / cote(Math.abs(a[i] - Y)));
      a[i] += (Y - a[i]) * f * ville(x, z);
    });
    for (const i of [...c.inst.values()])
      if (!i.fixe && i.s === "mont" && c.pres(P, i.p[0], i.p[2])[0] < w + c.rayon(i) * 0.55) c.ote(i.id);
    if (op.open !== false) {
      const clos = [e.montagne, e.infranchissable];
      c.long("T", P, w, (i, d) => {
        if (d < w && clos.includes(c.C.T.a[i])) c.C.T.a[i] = e.vallee_ou_passe;
      });
    }
  },
  /** the banks of a bridge that stands already : the ground under its line moves by the amounts given, from one end to the other ; the water between them is never raised */
  banks(c, op) {
    const P = pts(op),
      D = op.deltas,
      a = c.C.H.a,
      e = c.cl,
      eau = [e.riviere, e.riviere_infranchissable, e.fleuve_navigable, e.lac, e.mer];
    if (D?.length !== P.length) throw Error("One amount for each point of the bridge");
    c.long("H", P, 1.7, (i, d, t, x, z) => {
      const j = Math.min(t | 0, D.length - 1),
        v = D[j] + ((D[j + 1] ?? D[j]) - D[j]) * (t - j);
      if (v > 0 && t > 0.9 && t < D.length - 1.9 && eau.includes(c.val("T", x, z))) return;
      a[i] += v * (d <= 0.7 ? 1 : lisse(1.7 - d));
    });
  },
  /** a pass : an even floor from one end to the other, walls, nothing left standing in the way */
  pass(c, op) {
    const P = courbe(pts(op)),
      S = longueurs(P),
      L = S.at(-1),
      w = op.width / 2,
      a = c.C.H.a,
      e = c.cl,
      g = hasard(op.id),
      h0 = c.haut(...P[0]),
      h1 = c.haut(...P.at(-1)),
      lin = S.map((s) => h0 + ((h1 - h0) * s) / L),
      dou = moyenne(
        P.map((p) => c.haut(...p)),
        24,
      ),
      fond = moyenne(
        lin.map((v, i) => Math.min(v + (op.rise || 0) * Math.sin((Math.PI * S[i]) / L), dou[i] + 0.05)),
        12,
      ),
      larg = (x, z) => w * (1 + 0.16 * bruit((x - DU[0]) / 2.2, (z - DU[1]) / 2.2, 77));
    const avant = P.map((p, i) => {
      const b = P[Math.max(i - 1, 0)],
        t = P[Math.min(i + 1, P.length - 1)],
        n = Math.hypot(t[0] - b[0], t[1] - b[1]) || 1,
        nx = -(t[1] - b[1]) / n,
        nz = (t[0] - b[0]) / n;
      return { nx, nz };
    });
    const creuse = op.fit
        ? P.map(
            (p, i) =>
              +[-w - 1.6, -w - 0.5, 0, w + 0.5, w + 1.6].some((q) => {
                const X = p[0] + avant[i].nx * q,
                  Z = p[1] + avant[i].nz * q;
                return c.val("T", X, Z) === e.infranchissable || c.haut(X, Z) - fond[i] > 0.5;
              }),
          )
        : null,
      coupe = creuse?.some(Boolean) ? moyenne(creuse, Math.max(2, Math.round(1.6 / (L / P.length)))) : null; // where it really cuts the rock : elsewhere the meadow stays a meadow
    c.long("H", P, w + 2.6, (i, d, t, x, z) => {
      const l = larg(x, z),
        f = lisse((d - l) / 1.5),
        y = fond[Math.round(t)] + 0.05 * bruit((x - DU[0]) / 1.5, (z - DU[1]) / 1.5, 3);
      a[i] = y * (1 - f) + a[i] * f;
    });
    for (const i of [...c.inst.values()]) {
      if (i.fixe || i.s === "ville" || i.m.includes("bridge")) continue;
      const d = c.pres(P, i.p[0], i.p[2])[0],
        r = i.s === "mont" ? Math.max(c.rayon(i) * 0.72, 0.6) : 0.5;
      if (d < w + r) {
        if (i.s === "mont" && d > w * 0.9 + r * 0.35 && d > 1e-3) {
          const [, k] = c.pres(P, i.p[0], i.p[2]),
            q = (w + r) / d,
            n = { ...i, p: [P[k][0] + (i.p[0] - P[k][0]) * q, i.p[1], P[k][1] + (i.p[2] - P[k][1]) * q] };
          if (
            c.pres(P, n.p[0], n.p[2])[0] >= (w + r) * 0.97 &&
            !c.val("R", n.p[0], n.p[2]) &&
            !c.villes.some((v) => Math.hypot(v.x - n.p[0], v.z - n.p[2]) < 2.5 + r)
          ) {
            c.garde(i.id);
            c.inst.set(i.id, n);
            continue;
          }
        }
        c.ote(i.id);
      }
    }
    c.coupe((x, z) => c.pres(P, x, z)[0] < w * 0.95);
    const eau = [e.riviere, e.riviere_infranchissable, e.lac, e.mer];
    c.long("T", P, w * 1.2, (i, d, t, x, z) => {
      if (d < larg(x, z) && !eau.includes(c.C.T.a[i])) c.C.T.a[i] = e.vallee_ou_passe;
    });
    c.long("S", P, w + 1.4, (i, d, t, x, z) => {
      if (
        (!coupe || coupe[Math.round(t)] > 0.45 + 0.4 * bruit((x - DU[0]) * 0.9, (z - DU[1]) * 0.9, 12)) &&
        d < larg(x, z) + 0.7 + 0.5 * bruit((x - DU[0]) * 1.4, (z - DU[1]) * 1.4, 8)
      )
        c.C.S.a[i] = c.sol(
          d < w * 0.75 && bruit(x - DU[0], z - DU[1], 31) > -0.1 ? op.ground || "grass_tundra" : "scree_mountain",
          x,
          z,
        );
    });
    if (op.cliffs !== false)
      for (const cote of [1, -1]) {
        let der = -9;
        for (let i = 0; i < P.length; i++) {
          if (S[i] - der < 2.1 || S[i] < 0.8 || L - S[i] < 0.8) continue;
          const { nx, nz } = avant[i],
            x = P[i][0] + nx * cote * (w + 0.95),
            z = P[i][1] + nz * cote * (w + 0.95);
          if (
            c.haut(x + nx * cote * 1.2, z + nz * cote * 1.2) - fond[i] < 1.15 ||
            c.val("R", x, z) ||
            c.pres(P, x, z)[0] < w + 0.6 ||
            eau.includes(c.val("T", x, z))
          )
            continue;
          der = S[i];
          c.pose(
            "rigidmodels/campaign/generic_props/gen_cliffs_tall/gen_cliff_tall_" +
              ["large_02", "large_01", "medium", "medium"][(g() * 4) | 0] +
              ".rigid_model_v2",
            x,
            z,
            -90 - (Math.atan2(nz * cote, -nx * cote) * 180) / Math.PI + 24 * (g() - 0.5),
            0.8 + 0.3 * g(),
            "objet",
            { dy: Math.max(-1.4, fond[i] - c.haut(x, z) - 0.4) },
          );
        }
      }
    if (op.road) route(c, P, 0.3);
  },
  /** a river runs from its higher end to its lower one, digs its bed and never climbs */
  river(c, op) {
    if (op.snap) op = noue(c, "river", op);
    const lien = op.join && op.points?.length > 1 ? raccorde(c, pts(op), op.width / 2, op.keepDirection) : null,
      { tete, pied } = lien || {};
    let P = courbe(lien ? lien.P : pts(op));
    if (P.length < 2) throw Error("A river needs at least two points");
    if (op.natural) P = calme(P);
    const niv = (p) => lacEn(c, ...p)?.y ?? c.haut(...p),
      dansLac = (x, z) => [c.cl.lac, c.cl.mer].includes(c.val("T", x, z));
    if (!lien && !op.keepDirection && niv(P[0]) < niv(P.at(-1))) P = P.reverse();
    const le = [...P]
      .reverse()
      .slice(0, 8)
      .map((p) => lacEn(c, ...p))
      .find(Boolean);
    const demi = op.width / 2,
      a = c.C.H.a,
      e = c.cl,
      S = longueurs(P),
      L = S.at(-1);
    let fin = null;
    for (const v of c.villes)
      if (!v.unique && c.pres(P, v.x, v.z)[0] < demi + 1.2)
        throw Error(`The river would run through ${v.en}: draw it further away`);
    for (const r of c.eau) {
      let m = 1e9,
        k = 0;
      r.x.forEach((x, i) => {
        const d = Math.hypot(x - P.at(-1)[0], r.z[i] - P.at(-1)[1]);
        if (d < m) {
          m = d;
          k = i;
        }
      });
      if (m < r.demi[k] + 1.2) fin = r.y[k];
    }
    if (pied) fin = pied.y;
    else if (le) fin = le.y;
    const sol = moyenne(
      P.map((p) => {
        const l = lacEn(c, ...p);
        return l ? l.y + 0.14 : c.haut(...p);
      }),
      10,
    );
    let y = [],
      b = tete ? tete.y : 1e9;
    for (const h of sol) {
      b = Math.min(b, h - 0.14);
      y.push(b);
    }
    if (fin != null) y = y.map((v, i) => Math.max(v, fin)).map((v, i) => v + (fin - v) * lisse((S[i] - L + 3) / 3));
    y = moyenne(y, 6);
    if (fin != null && op.natural) y = y.map((v, i) => v + (fin - v) * lisse((S[i] - L + 3) / 3));
    for (let i = 1; i < y.length; i++) y[i] = Math.min(y[i], y[i - 1]);
    if (tete) y = y.map((v, i) => v + (Math.max(tete.y, fin ?? -9) - v) * lisse(1 - S[i] / 3)).map((v, i, l) => v);
    for (let i = 1; tete && i < y.length; i++) y[i] = Math.min(y[i], y[i - 1]);
    const d0_ = (i) =>
        demi *
        (op.source === false || tete ? 1 : 0.35 + 0.65 * lisse(S[i] / Math.min(L * 0.4, 12))) *
        (op.natural ? 1 + 0.26 * bruit(S[i] / 2.3, 7.5, 35) + 0.1 * bruit(S[i] / 0.8, 3.5, 36) : 1),
      d_ = (i) => {
        let v = d0_(i);
        if (tete?.bout) v += (tete.demi - v) * lisse(1 - S[i] / 4);
        if (pied?.bout) v += (pied.demi - v) * lisse(1 - (L - S[i]) / 4);
        return v;
      },
      rive = Math.max(0.7, demi * 1.7);
    const large = Math.max(op.natural ? demi * 1.36 : demi, tete?.bout ? tete.demi : 0, pied?.bout ? pied.demi : 0),
      lits = [e.riviere, e.riviere_infranchissable, e.fleuve_navigable];
    c.long("H", P, large + rive + 0.3, (i, d, t, x, z) => {
      if (dansLac(x, z)) return;
      const k = Math.round(t),
        q = d_(k),
        r = lisse((d - q) / rive),
        h =
          a[i] * r +
          (y[k] + 0.14) * (1 - r) -
          (0.3 + 0.5 * Math.min(q, 0.6)) * (1 - lisse((d - q * 0.55) / (q * 0.65)));
      a[i] = lits.includes(c.val("T", x, z)) ? Math.min(a[i], h) : h;
    }); // a bank never rises in the bed of the river it joins
    c.long("T", P, large + 0.2, (i, d, t) => {
      if (
        d < d_(Math.round(t)) + 0.05 &&
        ![e.lac, e.mer, e.riviere_infranchissable, e.fleuve_navigable].includes(c.C.T.a[i])
      )
        c.C.T.a[i] =
          op.crossable === false || (op.crossable == null && op.width > 1.1) ? e.riviere_infranchissable : e.riviere;
    });
    c.long("S", P, large + 1.1, (i, d, t, x, z) => {
      if (dansLac(x, z)) return;
      const q = d - d_(Math.round(t));
      if (!op.natural) {
        if (q < 0.28 + 0.14 * bruit((x - DU[0]) * 2, (z - DU[1]) * 2, 12)) c.C.S.a[i] = c.sol("sand_rocky", x, z);
        return;
      }
      const u = bruit((x - DU[0]) / 1.3, (z - DU[1]) / 1.3, 37);
      if (q < 0.22 + 0.5 * Math.max(0, u) + 0.14 * bruit((x - DU[0]) * 2, (z - DU[1]) * 2, 12))
        c.C.S.a[i] = c.sol(
          q > 0 && u < -0.1 ? "mud_wet" : op.calm && q > 0 && u < 0.42 ? "grass_wet" : "sand_rocky",
          x,
          z,
        );
      else if (q < 0.7 + 0.3 * bruit(x - DU[0], z - DU[1], 38) && !c.val("R", x, z))
        c.C.S.a[i] = c.sol("grass_wet", x, z);
    });
    c.coupe((x, z) => {
      const [d, k] = c.pres(P, x, z);
      return d < d_(k) + 0.35;
    });
    for (const i of [...c.inst.values()])
      if (!i.fixe && i.s !== "ville" && !i.m.includes("bridge")) {
        const [d, k] = c.pres(P, i.p[0], i.p[2]);
        if (d < d_(k) + (i.s === "mont" ? c.rayon(i) * 0.55 : 0.25)) c.ote(i.id);
      }
    c.eau = [
      ...c.eau,
      {
        id: op.id,
        nom: op.name || (tete?.bout ? tete.r.nom : pied?.bout ? pied.r.nom : "") || "New river",
        x: P.map((p) => p[0]),
        z: P.map((p) => p[1]),
        demi: P.map((_, i) => d_(i)),
        y,
      },
    ];
    c.sale.eau = c.sale.noms = true;
    for (const r of c.chemins) ponts(c, r.P);
    if (op.bridges)
      pontsPeints(
        c,
        P,
        P.map((_, i) => d_(i)),
        y,
      );
    if (op.natural && !c.sc.royaume) {
      const g = hasard(op.id),
        B = essences(c, "shrubs");
      if (B.length)
        for (let i = 2; i < P.length - 2; i++)
          if (bruit(S[i] / 3, 1.5, 39) > -0.15 && g() < 0.5) {
            const s = g() < 0.5 ? 1 : -1,
              tx = P[i + 1][0] - P[i - 1][0],
              tz = P[i + 1][1] - P[i - 1][1],
              q = Math.hypot(tx, tz) || 1,
              f = d_(i) + 0.3 + 0.5 * g(),
              x = P[i][0] - ((s * tz) / q) * f,
              z = P[i][1] + ((s * tx) / q) * f;
            if (
              !eaux(c).includes(c.val("T", x, z)) &&
              !c.val("R", x, z) &&
              !c.villes.some((v) => Math.hypot(v.x - x, v.z - z) < 2.2)
            )
              c.plante(x, z, B[(g() * B.length) | 0], g, 0.3 + 0.15 * g());
          }
    }
  },
  /** a stretch of a river takes another course between two places of it, or its end goes elsewhere : the old bed is filled from its banks, the rest does not move */
  bend(c, op) {
    const L = op.follow ? lies(c) : [];
    plie(c, op);
    if (L.length) suit(c, L, (o) => plie(c, o));
  },
  /** who crosses a river, from its source to its mouth : armies on foot, armies by its bridges only, or ships */
  current(c, op) {
    const r = c.eau.find((r) => r.id === op.target),
      e = c.cl;
    if (!r) throw Error("There is no such river on the map");
    const v = { ford: e.riviere, deep: e.riviere_infranchissable, ships: e.fleuve_navigable }[op.kind],
      lits = [e.riviere, e.riviere_infranchissable, e.fleuve_navigable],
      T = c.C.T.a;
    if (v == null) throw Error("A river is crossed on foot, by its bridges, or sailed");
    if (op.kind === "ships" && r.chutes?.length) throw Error("A waterfall on this river stops the ships");
    const P = r.x.map((x, i) => [x, r.z[i]]),
      m = Math.max(...r.demi);
    if (op.kind === "ships" && 2 * m < 1.6 * c.UX)
      throw Error("Too narrow for ships: a river they sail is at least 2 hexes wide");
    c.long("T", P, m + 0.35, (i, d, t) => {
      if (lits.includes(T[i]) && d < r.demi[Math.min(Math.round(t), P.length - 1)] + 0.35) T[i] = v;
    });
  },
  water(c, op) {
    for (const [x, z] of op.mode === "paint" || op.mode === "dry" || !op.mode ? traces(op) : pts(op).slice(0, 1))
      TOUCHES.water(c, op, x, z);
  },
  road(c, op) {
    if (op.kind === "foot") {
      if (op.snap) op = noue(c, "foot", op);
      const r = sentier(c, op.guide ? chemin(c, pts(op)) : pts(op), op);
      if (r) c.rec.dit = [...(c.rec.dit || []), r];
      return;
    }
    if (op.snap) op = noue(c, "road", op);
    let P = courbe(op.guide ? chemin(c, pts(op)) : pts(op));
    if (P.length < 2) throw Error("A road needs at least two points");
    if (op.tidy) P = courbe(redresse(c, P, { force: 1 })?.P || P);
    route(c, P, (op.width || RANGS_ROUTE[op.kind]?.width || 0.6) / 2, op.name, op.kind, op.square);
  },
  town(c, op) {
    let q0 = null;
    const m =
      op.unique && c.sc.modeles["unique:" + op.unique]
        ? "unique:" + op.unique
        : allureDe(c, op.prefab || "bretonnia_minor_level_2");
    if (!c.sc.modeles[m]) throw Error("Unknown town model: " + op.prefab);
    if (c.villes.some((v) => v.nom === op.name)) throw Error(`There is already a town called ${op.name}`);
    if (op.harbour) {
      q0 = quaiVoulu(c, op.name, op.x, op.z);
      op = { ...op, x: q0.x, z: q0.z };
      quai(c, q0);
    } else {
      ausec(c, op.x, op.z);
      socle(c, op.x, op.z);
    }
    const i = c.pose(m, op.x, op.z, op.yaw || 0, c.sc.echelle || 1, "ville", { ville: op.name });
    c.villes = [
      ...c.villes,
      {
        nom: op.name,
        en: op.name,
        x: op.x,
        z: op.z,
        pays: op.dukedom || "",
        rang: op.rank || "mineure",
        prefab: op.prefab || (m.startsWith("ville:") ? m.slice(6) : undefined),
        neuf: 1,
        arbres: PEUPLES[op.people || peupleDuModele(op.prefab)]?.trees || "BRETONNIA",
        ...(op.people ? { peuple_choisi: op.people } : {}),
        ...(op.vassal ? { sans: 1 } : {}),
      },
    ];
    c.sale.noms = true;
    if (q0) GESTES.harbour(c, { town: op.name, landing: op.landing }, q0);
    return i;
  },
  /** a town takes a quay, or leaves it : { town, on, x, z }. It goes to the nearest shore where one fits, wears the harbour of its people when it is at hand, and looks at the water */
  harbour(c, op, pret) {
    const v = c.villes.find((v) => v.nom === op.town || v.en === op.town),
      i = v && [...c.inst.values()].find((i) => i.ville === v.nom);
    if (!i) throw Error("There is no town called " + op.town);
    if (op.on === false) {
      if (!v.port) throw Error(`${v.en || v.nom} is no harbour`);
      c.garde(i.id);
      const m = v.port.avant && c.sc.modeles["ville:" + v.port.avant] ? "ville:" + v.port.avant : i.m,
        { port, ...r } = v;
      c.inst.set(i.id, { ...i, m });
      c.villes = c.villes.map((q) =>
        q === v ? { ...r, ...(m.startsWith("ville:") ? { prefab: m.slice(6) } : {}) } : q,
      );
      c.sale.noms = true;
      const s = auSec(c, v);
      if (!s) throw Error(`No dry ground within ${LOIN} hexes for ${v.en || v.nom}: it stays a harbour`);
      return GESTES.move(c, { target: i.id, x: s[0], z: s[1], follow: true });
    }
    const q = pret || quaiVoulu(c, v.nom, op.x ?? v.x, op.z ?? v.z),
      rues = !pret && Math.hypot(q.x - v.x, q.z - v.z) > 0.8 ? routesSuivent(c, v, { x: q.x, z: q.z }) : null;
    if (!pret) quai(c, q, i.id);
    c.garde(i.id);
    const de = i.m.startsWith("ville:") ? i.m.slice(6) : null,
      pm = de && modeleDePort(de),
      m = pm && c.sc.modeles["ville:" + pm] ? "ville:" + pm : i.m,
      k = Math.hypot(i.M[0], i.M[2]),
      n = {
        ...i,
        m,
        M: matrice((q.cap * 180) / Math.PI, k, k, k),
        p: [q.x, c.haut(q.x, q.z) - c.ecart(q.x, q.z), q.z],
      };
    c.inst.set(i.id, n);
    const h = (j) => [j % c.W, (j / c.W) | 0];
    c.villes = c.villes.map((w) =>
      w.nom === v.nom
        ? {
            ...w,
            x: q.x,
            z: q.z,
            ...(m !== i.m ? { prefab: m.slice(6) } : {}),
            port: {
              hex: [...q.eau, q.plage].map(h),
              ...(q.fleuve ? { fleuve: 1 } : {}),
              ...(m !== i.m ? { avant: de } : v.port?.avant ? { avant: v.port.avant } : {}),
            },
          }
        : w,
    );
    c.sale.noms = true;
    if (rues)
      rues(
        (P, bouts) => sansRoute(c, P, bouts),
        (U, w, tel) => route(c, courbe(tel ? U : chemin(c, U)), w, null, null, true),
      );
    if (op.landing)
      ouvreQuai(
        c,
        c.villes.find((w) => w.nom === v.nom),
      );
    c.rec.dit = [
      ...(c.rec.dit || []),
      `${v.en || v.nom} has its quay on the ${q.fleuve ? "river" : "sea"}` +
        (q.loin ? `, ${q.loin} hex${q.loin > 1 ? "es" : ""} from where it was asked` : ""),
    ];
  },
  place(c, op) {
    const m = c.sc.modeles[op.model];
    if (!m) throw Error("Unknown model: " + op.model);
    const s = m.sorte === "mont" ? "mont" : "objet";
    if (op.hold) {
      if (op.on) porteur(c, op.on, null);
      const t = tenue(op, { rot: [0, 0, 0], size: [1, 1, 1], lift: 0, hold: "ground" }, s),
        i = c.pose(op.model, op.x, op.z, 0, 1, s, { t });
      assied(c, i);
    } else c.pose(op.model, op.x, op.z, op.yaw || 0, op.scale || 1, s, { dy: op.dy || 0 });
    if (s === "mont" && op.block !== false) {
      const r =
        Math.min(m.hi[0], m.hi[2]) *
        (op.hold
          ? Array.isArray(op.size)
            ? op.size[0]
            : op.size || 1
          : Array.isArray(op.scale)
            ? op.scale[0]
            : op.scale || 1) *
        0.7;
      c.disque("T", op.x, op.z, r, (i, d, x, z) => {
        if (!c.val("R", x, z)) c.C.T.a[i] = c.cl.infranchissable;
      });
      c.coupe((x, z) => Math.hypot(x - op.x, z - op.z) < r);
    }
  },
  /** a small place made of many objects (scenes.js) : it moves as one */
  scene(c, op) {
    placeScene(c, op);
  },
  move(c, op) {
    if (op.inside) {
      const L = (op.targets || [op.target])
        .map((id) => c.inst.get(id))
        .filter((i) => i && i.s === "mont" && !i.fixe && !i.t?.lock);
      if (!L.length) throw Error("Nothing to move under these names");
      for (const i of L) {
        const [x, z] = dedansCarte(c, i);
        GESTES.move(c, { op: "move", target: i.id, x: net3(x), z: net3(z) });
      }
      return;
    } // each by its own way, unlike a group
    if (op.turns) {
      op.targets.forEach((id, k) => {
        const i = c.inst.get(id);
        if (i && !i.fixe && !i.t?.lock) GESTES.move(c, { op: "move", target: id, turn: op.turns[k] });
      });
      return;
    } // each by its own turn
    if (op.targets) return ensemble(c, op);
    const i = c.inst.get(op.target);
    if (!i || i.fixe) throw Error("Nothing to move under this name");
    if (i.t?.lock && op.lock !== false) throw Error("It is locked: unlock it first");
    if (i.t || CHAMPS.some((k) => op[k] !== undefined)) {
      if (i.ville) throw Error("A town stands on its own ground: it can be moved, turned and resized, not lifted");
      return redresseObjet(c, i, op);
    }
    const V0 = op.follow && i.ville && c.villes.find((v) => v.nom === i.ville),
      port0 = i.ville && c.villes.find((v) => v.nom === i.ville)?.port;
    if (port0 && Math.hypot((op.x ?? i.p[0]) - i.p[0], (op.z ?? i.p[2]) - i.p[2]) > 0.3)
      return GESTES.harbour(c, { town: i.ville, x: op.x ?? i.p[0], z: op.z ?? i.p[2], landing: op.landing });
    const rues = V0 && Math.hypot((op.x ?? V0.x) - V0.x, (op.z ?? V0.z) - V0.z) > 0.8 ? routesSuivent(c, V0, op) : null;
    c.garde(i.id);
    const x = op.x ?? i.p[0],
      z = op.z ?? i.p[2],
      n = {
        ...i,
        M: i.M,
        p: [x, i.s === "mont" ? i.p[1] : i.p[1] - c.lire(c.H0, i.p[0], i.p[2]) + c.lire(c.H0, x, z), z],
      };
    if (op.turn || op.grow) {
      const a = ((op.turn || 0) * Math.PI) / 180,
        k = op.grow || 1,
        C = Math.cos(a),
        s = Math.sin(a),
        M = i.M;
      n.M = [0, 3, 6].flatMap((q) => [(M[q] * C + M[q + 2] * s) * k, M[q + 1] * k, (-M[q] * s + M[q + 2] * C) * k]);
    }
    if (i.ville) {
      if (Math.hypot(x - i.p[0], z - i.p[2]) > 0.3) {
        if (!i.m.startsWith("unique:")) ausec(c, x, z);
        socle(c, x, z, i.id);
        n.p[1] = c.haut(x, z) - c.ecart(x, z);
      }
      c.villes = c.villes.map((v) => (v.nom === i.ville ? { ...v, x, z } : v));
      c.sale.noms = true;
    }
    c.inst.set(i.id, n);
    if (i.s === "mont") {
      rouvre(c, [i]);
      c.disque("T", x, z, c.rayon(n) * 0.7, (k, d, X, Z) => {
        if (!c.val("R", X, Z) && !eaux(c).includes(c.C.T.a[k])) c.C.T.a[k] = c.cl.infranchissable;
      });
    }
    if (rues)
      rues(
        (P, bouts) => sansRoute(c, P, bouts),
        (U, w, tel) => route(c, courbe(tel ? U : chemin(c, U)), w, null, null, true),
      );
  },
  /** linked copies (jumeaux.js) : what one of them becomes, the others become */
  link(c, op) {
    lie(c, op, { tenueDe });
  },
  stamp(c, op) {
    tampon(c, op, { assied });
  },
  /** a whole piece of land goes elsewhere, with all that stands on it (land.js) */
  land(c, op) {
    deplaceTerre(c, op, { assied });
  },
  /** the same objects again, a little further : { ids, dx, dz }. What stood on one of them stands on its copy */
  copy(c, op) {
    const L = [...new Set(op.ids || [])].map((id) => c.inst.get(id)).filter((i) => i && !i.ville && !i.fixe),
      neufs = new Map(),
      gr = new Map();
    if (!L.length) throw Error("Nothing to copy: a town is founded, not copied");
    if (L.length > 400) throw Error("Copy 400 objects at most at once");
    const dx = op.dx || 0,
      dz = op.dz || 0;
    if (L.some((i) => i.p[0] + dx < 0 || i.p[2] + dz < 0 || i.p[0] + dx > c.LX || i.p[2] + dz > c.LZ))
      throw Error("The copy would fall off the map");
    for (const i of L) {
      const x = i.p[0] + dx,
        z = i.p[2] + dz,
        n = c.pose(i.m, x, z, 0, 1, i.s, i.t ? { t: { ...i.t } } : {});
      if (!n) continue;
      neufs.set(i.id, n.id);
      n.M = i.M;
      n.p = [x, i.s === "mont" ? i.p[1] : i.p[1] - c.lire(c.H0, i.p[0], i.p[2]) + c.lire(c.H0, x, z), z];
      if (i.dy) n.dy = i.dy;
      const g = i.t?.group;
      if (g) {
        gr.has(g) || gr.set(g, op.id + "g" + gr.size);
        n.t.group = gr.get(g);
      }
      if (n.t) delete n.t.lock;
      if (i.s === "mont")
        c.disque("T", x, z, c.rayon(n) * 0.7, (k, d, X, Z) => {
          if (!c.val("R", X, Z) && !eaux(c).includes(c.C.T.a[k])) c.C.T.a[k] = c.cl.infranchissable;
        });
    }
    for (const id of neufs.values()) {
      const n = c.inst.get(id);
      if (n.t?.hold === "on" && neufs.has(n.t.on)) n.t.on = neufs.get(n.t.on);
    }
    for (const id of neufs.values()) {
      const n = c.inst.get(id);
      if (n.t) assied(c, n);
    }
  },
  /** another model for a town : one of the game, or one made by hand ("unique:"), which brings its own rock and stands at its own size. The town keeps its place, its facing, its land and its owner */
  model(c, op) {
    const v = c.villes.find((v) => v.nom === op.town) || c.villes.find((v) => v.en === op.town),
      i = v && [...c.inst.values()].find((i) => i.ville === v.nom),
      sien = op.model.startsWith("ville:") ? allureDe(c, op.model.slice(6)) : op.model,
      m = c.sc.modeles[sien];
    if (!i) throw Error("There is no town called " + op.town);
    if (!m || m.sorte !== "ville")
      throw Error(
        `Unknown town model: ${op.model}. This map has ${Object.keys(c.sc.modeles)
          .filter((q) => c.sc.modeles[q].sorte === "ville")
          .join(", ")}`,
      );
    if (i.m === sien && (sien === op.model || v.prefab === op.model.slice(6))) throw Error("It has this model already");
    const un = op.model.startsWith("unique:"),
      a = Math.atan2(i.M[2], i.M[0]),
      k = un ? 1 : c.sc.echelle || 1,
      C = Math.cos(a) * k,
      s = Math.sin(a) * k;
    c.garde(i.id);
    c.inst.set(i.id, { ...i, m: sien, M: [C, 0, s, 0, k, 0, -s, 0, C] });
    c.villes = c.villes.map((q) => {
      if (q !== v) return q;
      const { unique, ...r } = q;
      return un ? { ...r, unique: op.model.slice(7) } : { ...r, prefab: op.model.slice(6) };
    });
    if (v.port?.avant)
      c.villes = c.villes.map((q) =>
        q.nom === v.nom ? { ...q, port: { hex: v.port.hex, ...(v.port.fleuve ? { fleuve: 1 } : {}) } } : q,
      );
    c.sale.noms = true;
  },
  /** other objects in the place of these : { ids, or like : every free one of that model ; model, fire }. Each keeps its place, its facing, how it is held, and the room it took on the ground */
  swap(c, op) {
    const m = c.sc.modeles[op.model];
    if (!m) throw Error("Unknown model: " + op.model);
    const L = [
      ...new Set([
        ...(op.ids || []),
        ...(op.like ? [...c.inst.values()].filter((i) => i.m === op.like && !i.t?.lock).map((i) => i.id) : []),
      ]),
    ]
      .map((id) => c.inst.get(id))
      .filter((i) => i && !i.ville && !i.fixe);
    if (!L.length)
      throw Error(op.like ? "There is none of these on the map" : "Nothing to replace: a town has its own tool");
    if (L.some((i) => i.t?.lock)) throw Error("It is locked: unlock it first");
    if (L.some((i) => (i.s === "mont") !== (m.sorte === "mont")))
      throw Error(
        "A mountain closes the ground under it, an object does not: a mountain takes the place of a mountain, an object that of an object",
      );
    const V = [],
      N = [];
    for (const i of L) {
      if (i.m === op.model) continue;
      c.garde(i.id);
      const n = { ...i, m: op.model, p: [...i.p], t: { ...tenueDe(c, i) } },
        r = c.rayon(i) / Math.max(c.rayon(n), 1e-6);
      n.t.size =
        vie(op.model) || vie(i.m)
          ? Array(3).fill(vie(op.model)?.size || 1)
          : n.t.size.map((v) => net3(borne(v * r, 0.01, 40)));
      if (op.scale) n.t.size = Array(3).fill(net3(borne(op.scale, 0.01, 40)));
      if (op.fire) n.t.fire = true;
      else delete n.t.fire;
      if (op.rows && !i.ville) {
        const q0 = c.sc.modeles[i.m],
          M = i.M,
          l = (k) => Math.hypot(M[k], M[k + 2]),
          a0 = l(0),
          b0 = l(6),
          y = tenueDe(c, i).rot[1],
          w = a0 * (q0.hi[0] - q0.lo[0]),
          d = b0 * (q0.hi[2] - q0.lo[2]),
          g = hasard(i.id);
        for (const [k, r] of rangs(m, w, d, n.t.size[1], g).entries()) {
          const X = i.p[0] + (r.x * M[0]) / a0 + (r.z * M[6]) / b0,
            Z = i.p[2] + (r.x * M[2]) / a0 + (r.z * M[8]) / b0,
            t = { ...n.t, rot: [n.t.rot[0], y, n.t.rot[2]], size: r.size };
          if (!k) {
            n.p[0] = X;
            n.p[2] = Z;
            n.t = t;
          } else N.push(c.pose(op.model, X, Z, y, r.size, "objet", { t }));
        }
      }
      c.inst.set(i.id, n);
      V.push(i);
      N.push(n);
    }
    if (!N.length) throw Error("They are this object already");
    for (const n of N) assied(c, n);
    for (const i of c.inst.values())
      if (i.t?.hold === "on" && N.some((n) => n.id === i.t.on)) {
        c.garde(i.id);
        const q = { ...i, p: [...i.p] };
        c.inst.set(i.id, q);
        assied(c, q);
      }
    if (m.sorte === "mont") {
      rouvre(c, V);
      for (const n of N)
        c.disque("T", n.p[0], n.p[2], c.rayon(n) * 0.7, (k, d, X, Z) => {
          if (!c.val("R", X, Z) && !eaux(c).includes(c.C.T.a[k])) c.C.T.a[k] = c.cl.infranchissable;
        });
    }
  },
  /** the ground comes to the foot of these objects, which do not move : { target or targets, edge how far it takes to join the land around }. Roads and water stay as they are */
  /** a wall in one stroke (rempart.js) : { pieces [{ model, x, z, yaw, size, lift }] }. Each one is an object like any other afterwards */
  rampart(c, op) {
    const L = op.pieces || [];
    if (!L.length) throw Error("A wall needs at least one piece");
    if (L.length > 600) throw Error("600 pieces at most in one stroke");
    for (const p of L) {
      const m = c.sc.modeles[p.model];
      if (!m) throw Error("Unknown model: " + p.model);
      if (m.sorte === "mont" || m.sorte === "ville") throw Error("A wall is made of objects");
      if (!(p.x >= 0 && p.z >= 0 && p.x <= c.LX && p.z <= c.LZ)) throw Error("The wall would leave the map");
    }
    for (const p of L)
      assied(
        c,
        c.pose(p.model, p.x, p.z, 0, 1, "objet", {
          t: tenue(
            { rot: [0, p.yaw || 0, 0], size: p.size || [1, 1, 1], lift: p.lift || 0 },
            { rot: [0, 0, 0], size: [1, 1, 1], lift: 0, hold: "ground" },
            "objet",
          ),
        }),
      );
  },
  bed(c, op) {
    const L = [...new Set(op.targets || [op.target])]
        .map((id) => c.inst.get(id))
        .filter((i) => i && !i.fixe && !i.ville && i.s !== "mont" && i.t?.hold !== "on"),
      a = c.C.H.a,
      eau = eaux(c);
    if (!L.length)
      throw Error(
        "Nothing here the ground could be brought to: a town, a mountain, or what stands on another object, keeps its own",
      );
    if (L.length > 400) throw Error("400 objects at most at once");
    const P = L.map((i) => {
      const m = c.sc.modeles[i.m],
        M = c.mDe(i),
        y = c.yDe(i),
        k = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => [
          q & 1 ? m.hi[0] : m.lo[0],
          q & 2 ? m.hi[1] : m.lo[1],
          q & 4 ? m.hi[2] : m.lo[2],
        ]),
        pied = y + Math.min(...k.map((p) => p[0] * M[1] + p[1] * M[4] + p[2] * M[7])),
        n = Math.hypot(M[0], M[2]) || 1,
        u = [M[0] / n, M[2] / n],
        X = k.map((p) => p[0] * M[0] + p[1] * M[3] + p[2] * M[6]),
        Z = k.map((p) => p[0] * M[2] + p[1] * M[5] + p[2] * M[8]),
        U = X.map((x, q) => x * u[0] + Z[q] * u[1]),
        V = X.map((x, q) => -x * u[1] + Z[q] * u[0]);
      return {
        i,
        y,
        pied: Math.max(pied, 0.02),
        u,
        a0: Math.min(...U),
        a1: Math.max(...U),
        b0: Math.min(...V),
        b1: Math.max(...V),
      };
    });
    const D = new Map();
    for (const p of P) {
      const [x, , z] = p.i.p,
        saut = Math.abs(p.pied - c.haut(x, z)),
        bord = op.edge || Math.max(0.5, saut * 2.2),
        r = Math.hypot(Math.max(-p.a0, p.a1), Math.max(-p.b0, p.b1)) + bord;
      c.disque("H", x, z, r, (k, d, X, Z) => {
        const dx = X - x,
          dz = Z - z,
          s = dx * p.u[0] + dz * p.u[1],
          t = -dx * p.u[1] + dz * p.u[0],
          e = Math.hypot(Math.max(p.a0 - s, 0, s - p.a1), Math.max(p.b0 - t, 0, t - p.b1)) / bord;
        if (e >= 1 || c.val("R", X, Z) || eau.includes(c.val("T", X, Z))) return;
        const q = D.get(k);
        if (!q || e < q[0]) D.set(k, [e, p.pied]);
      });
    }
    if (!D.size) throw Error("The ground here is a road or water: it stays as it is");
    for (const [k, [e, y]] of D) a[k] = y + (a[k] - y) * lisse(e);
    for (const p of P) {
      if (p.i.t?.hold === "fixed") continue;
      const n = { ...p.i, p: [...p.i.p], t: { ...tenueDe(c, p.i) } };
      c.garde(p.i.id);
      n.t.lift = net3(p.y - c.haut(n.p[0], n.p[2]));
      c.inst.set(n.id, n);
      assied(c, n);
    }
  },
  remove(c, op) {
    const partis = [];
    if (op.ids) {
      for (const id of op.ids) {
        const i = c.inst.get(id);
        if (i?.t?.lock) throw Error("It is locked: unlock it first");
        if (i && !i.fixe) {
          c.ote(id);
          i.s === "mont" && partis.push(i);
        } else if (c.lieux.some((l) => l.id === id))
          ((c.lieux = c.lieux.filter((l) => l.id !== id)), (c.sale.noms = true));
        else if (c.armees.some((a) => a.id === id))
          ((c.armees = c.armees.filter((a) => a.id !== id)), (c.sale.noms = true));
      }
      return rouvre(c, partis);
    }
    const P = pts(op),
      r = op.radius || 1,
      k = op.kinds || ["mountains", "props"];
    for (const i of [...c.inst.values()])
      if (
        !i.fixe &&
        !i.t?.lock &&
        (i.s === "ville" ? k.includes("towns") : i.s === "mont" ? k.includes("mountains") : k.includes("props")) &&
        c.pres(P, i.p[0], i.p[2])[0] < r
      ) {
        c.ote(i.id);
        i.s === "mont" && partis.push(i);
      }
    rouvre(c, partis);
    if (k.includes("trees")) c.coupe((x, z) => c.pres(P, x, z)[0] < r);
  },
  /** a region worked out in detail comes back to the kingdom : its land, its mountains, its rivers and its towns, seen from afar */
  region(c, op) {
    const [c0, l0, w, h] = op.frame,
      x0 = c0 * c.UX,
      z1 = (c.H - l0) * c.UZ,
      L = w * c.UX,
      P = h * c.UZ,
      z0 = z1 - P,
      dans = (x, z, m = 0) => x > x0 + m && z > z0 + m && x < x0 + L - m && z < z1 - m,
      H = new Int16Array(octets(op.h).buffer),
      [hw, hh] = op.hs,
      lit = (x, z) => {
        const i = borne(((x - x0) / L) * hw - 0.5, 0, hw - 1.001),
          j = borne(((z1 - z) / P) * hh - 0.5, 0, hh - 1.001),
          a = i | 0,
          b = j | 0,
          u = i - a,
          v = j - b,
          k = b * hw + a;
        return ((H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + hw] * (1 - u) + H[k + hw + 1] * u) * v) / 500;
      };
    const zone = (k, f) => {
        const q = c.C[k],
          b = c.touche(
            k,
            Math.floor((x0 / c.LX) * q.w),
            Math.floor(((c.LZ - z1) / c.LZ) * q.h),
            Math.ceil(((x0 + L) / c.LX) * q.w),
            Math.ceil(((c.LZ - z0) / c.LZ) * q.h),
          );
        if (b)
          for (let j = b[1]; j < b[3]; j++)
            for (let i = b[0]; i < b[2]; i++) {
              const x = ((i + 0.5) / q.w) * c.LX,
                z = c.LZ - ((j + 0.5) / q.h) * c.LZ;
              if (dans(x, z)) q.a[j * q.w + i] = f(x, z, q.a[j * q.w + i]);
            }
      },
      B = {};
    for (const k of ["T", "S", "R"]) B[k] = octets(op[k.toLowerCase()]);
    const R = 2,
      de = (k, x, z) =>
        B[k][
          borne((((z1 - z) / P) * h * R) | 0, 0, h * R - 1) * w * R + borne((((x - x0) / L) * w * R) | 0, 0, w * R - 1)
        ];
    zone("H", (x, z, v) => {
      const f = lisse(Math.min(x - x0, z - z0, x0 + L - x, z1 - z) / 3);
      return v + (lit(x, z) - v) * f;
    });
    for (const k of ["T", "S", "R"]) zone(k, (x, z) => de(k, x, z));
    for (const i of [...c.inst.values()]) if (!i.fixe && dans(i.p[0], i.p[2])) c.ote(i.id);
    for (const m of op.mounts || [])
      if (c.sc.modeles[m[0]]) {
        const id = `${op.id}.${c.rec.n++}`;
        c.garde(id);
        c.inst.set(id, { id, m: m[0], M: m.slice(4), p: [m[1] + x0, m[2], m[3] + z0], s: "mont" });
      }
    c.eau = [
      ...c.eau.flatMap((r) => {
        const l = [];
        let g = null;
        r.x.forEach((x, i) => {
          if (dans(x, r.z[i])) return void (g = null);
          g || l.push((g = []));
          g.push(i);
        });
        return l.length === 1 && l[0].length === r.x.length
          ? [r]
          : l
              .filter((g) => g.length > 1)
              .map((g, n) => ({
                ...r,
                id: r.id + "/" + n,
                x: g.map((i) => r.x[i]),
                z: g.map((i) => r.z[i]),
                y: g.map((i) => r.y[i]),
                demi: g.map((i) => r.demi[i]),
                ...(r.chutes
                  ? {
                      chutes: r.chutes.filter(
                        (q) => !dans(q.x, q.z) && g.some((i) => Math.hypot(r.x[i] - q.x, r.z[i] - q.z) < 0.05),
                      ),
                    }
                  : {}),
              }));
      }),
      ...(op.rivers || []).map((r, n) => ({
        id: op.id + "r" + n,
        nom: r.nom,
        x: r.x.map((v) => v + x0),
        z: r.z.map((v) => v + z0),
        y: r.y,
        demi: r.demi,
        ...(r.falls ? { chutes: r.falls.map((q) => ({ ...q, x: q.x + x0, z: q.z + z0 })) } : {}),
      })),
    ];
    c.sale.eau = c.sale.noms = true;
    for (const v of op.towns || []) {
      c.villes = c.villes.filter((q) => q.nom !== v.nom);
      for (const i of [...c.inst.values()]) if (i.ville === v.nom) c.ote(i.id);
      const m =
          "ville:" +
          (c.sc.modeles["ville:" + v.prefab]
            ? v.prefab
            : v.rang === "majeure"
              ? "bretonnia_major_level_3"
              : "bretonnia_minor_level_2"),
        x = v.x + x0,
        z = v.z + z0;
      c.pose(m, x, z, 0, c.sc.echelle || 1, "ville", { ville: v.nom });
      c.villes = [...c.villes, { ...v, unique: 0, x, z }];
    }
    if (op.armies) {
      const n = new Set(op.armies.map((a) => a.nom));
      c.armees = [
        ...c.armees.filter((a) => !n.has(a.nom) && !dans(a.x, a.z)),
        ...op.armies.map((a) => ({ ...a, x: a.x + x0, z: a.z + z0 })),
      ];
    }
  },
  /** where a lord or an army stands on the first turn, or where an invasion comes in. With a target, that one is moved */
  army(c, op) {
    if (op.target) {
      if (!c.armees.some((a) => a.id === op.target)) throw Error("There is no such army on the map");
      c.armees = c.armees.map((a) =>
        a.id === op.target
          ? { ...a, x: op.x, z: op.z, nom: op.name || a.nom, kind: op.kind || a.kind, faction: op.faction ?? a.faction }
          : a,
      );
    } else {
      if (!op.name) throw Error("Give this army a name first");
      if (c.armees.some((a) => a.nom.toLowerCase() === op.name.toLowerCase()))
        throw Error(`${op.name} is already on the map: drag the banner to move it`);
      c.armees = [
        ...c.armees,
        { id: op.id, nom: op.name, faction: op.faction || "", kind: op.kind || "start", x: op.x, z: op.z },
      ];
    }
    c.sale.noms = true;
  },
  sheet(c, op) {
    poseFiche(c, op);
  },
  campaign(c, op) {
    poseCampagne(c, op);
  },
  landmark(c, op) {
    c.lieux = [...c.lieux, { id: op.id, nom: op.name, x: op.x, z: op.z }];
    c.sale.noms = true;
  },
};
/** the gestures that lay grounds by themselves. "calm" says they were made since 22.12.2026 : no meadow full of red dots, no unbroken band of dark sand by the water. The others are replayed as they were */
export const CALMES = new Set(["river", "bend", "water", "dress", "ground"]);
/** what a gesture made from today on takes with it, whoever makes it : the hand in the window or a helper through the server. One read again from an older map stays as it was */
export function marqueNeuve(c, op) {
  if (CALMES.has(op.op)) op.calm = true;
  if (op.op === "bend") op.spring = true;
  if (op.op === "pass") op.fit = true;
  if (op.op === "dress") op.rows = true;
  if (
    ["harbour", "coasts"].includes(op.op) ||
    (op.op === "town" && op.harbour) ||
    (op.op === "move" && c.villes.some((v) => v.port && v.nom === c.inst.get(op.target)?.ville))
  )
    op.landing = true;
  if (op.landing || op.op === "coast") op.soft = true;
  return op;
}
const eaux = (c) => [c.cl.riviere, c.cl.riviere_infranchissable, c.cl.lac, c.cl.mer, c.cl.fleuve_navigable];
/** 0 on a town, 1 away from it : ranges leave the towns standing on their own ground */
const abri = (c, x, z) => {
  let m = 1;
  for (const v of c.villes) {
    const d = Math.abs(v.x - x) + Math.abs(v.z - z);
    if (d < 7) m = Math.min(m, lisse((Math.hypot(v.x - x, v.z - z) - 1.9) / 2));
  }
  return m;
};
function ausec(c, x, z) {
  for (let k = 0; k < 24; k++)
    for (const r of [0, 0.9, 1.7])
      if (eaux(c).includes(c.val("T", x + r * Math.cos(k * 0.2618), z + r * Math.sin(k * 0.2618))))
        throw Error("Too close to the water: levelling the town would bury the river. Move it a few hexes away");
}
/** where a mountain no longer stands, the ground opens again, unless it is steep or another one covers it */
function rouvre(c, L) {
  for (const i of L) {
    const M = [...c.inst.values()]
      .filter((q) => q.s === "mont" && Math.hypot(q.p[0] - i.p[0], q.p[2] - i.p[2]) < c.rayon(q) + c.rayon(i))
      .map((q) => [q.p[0], q.p[2], c.rayon(q) * 0.7]);
    c.disque("T", i.p[0], i.p[2], c.rayon(i) * 0.8, (k, d, x, z) => {
      if (
        c.C.T.a[k] === c.cl.infranchissable &&
        !M.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2]) &&
        Math.hypot(c.haut(x + 0.4, z) - c.haut(x - 0.4, z), c.haut(x, z + 0.4) - c.haut(x, z - 0.4)) < 0.5
      )
        c.C.T.a[k] = c.cl.collines;
    });
  }
}
/** the hollow that would swallow a town : the game stands it on the lowest ground within two and a half units of its middle (seen in the game at two towns on 23.12.2026 ; the distance was measured at Montfort on 24.12.2026). Whether the bed of a river counts is not known yet : water is left out */
export function creux(c, x, z) {
  const E = new Set(eaux(c)),
    m = [];
  let bas = 1e9,
    X = x,
    Z = z;
  for (let b = -2.6; b <= 2.601; b += 0.2)
    for (let a = -2.6; a <= 2.601; a += 0.2) {
      const r = Math.hypot(a, b);
      if (r > 2.5 || E.has(c.val("T", x + a, z + b))) continue;
      const y = c.haut(x + a, z + b);
      if (r <= 0.8) m.push(y);
      if (y < bas) {
        bas = y;
        X = x + a;
        Z = z + b;
      }
    }
  if (!m.length) return null;
  m.sort((p, q) => p - q);
  return {
    de: m[m.length >> 1] - bas,
    x: X,
    z: Z,
    vers: ["east", "north-east", "north", "north-west", "west", "south-west", "south", "south-east"][
      Math.round((Math.atan2(Z - z, X - x) / Math.PI) * 4 + 8) % 8
    ],
  };
}
/** says it of one town ; true when it was said */
function enfonce(c, a, dit) {
  const trou = creux(c, a.x, a.z);
  if (trou?.de > 0.35)
    dit(
      "sunk",
      2,
      trou.x,
      trou.z,
      `${a.en} would sink by ${trou.de.toFixed(1)} units in the game: it stands a town on the lowest ground within 4 hexes, and there is a hollow to the ${trou.vers}. ${a.unique ? "Fill it, or move the town, unless its own model was made for that height" : "Fill it, or move the town"}`,
    );
  return trou?.de > 0.35;
}
function socle(c, x, z, sauf) {
  const a = c.C.H.a;
  let s = 0,
    n = 0;
  for (let k = 0; k < 16; k++) {
    s += c.haut(x + 1.3 * Math.cos(k * 0.39), z + 1.3 * Math.sin(k * 0.39));
    n++;
  }
  const y = Math.max(s / n, 0.15);
  c.disque("H", x, z, 3.6, (i, d) => {
    a[i] = y + (a[i] - y) * lisse((d - 1.9) / 1.7);
  });
  c.disque("T", x, z, 1.9, (i) => {
    c.C.T.a[i] = c.cl.plaine;
  });
  c.disque("S", x, z, 2.4, (i, d, X, Z) => {
    if (d < 1.9 + 0.4 * bruit((X - DU[0]) * 1.6, (Z - DU[1]) * 1.6, 14)) c.C.S.a[i] = c.sc.noms_sols.mud_dry1;
  });
  c.coupe((X, Z) => Math.hypot(X - x, Z - z) < 2.5);
  for (const i of [...c.inst.values()])
    if (
      i.id !== sauf &&
      !i.fixe &&
      i.s !== "ville" &&
      Math.hypot(i.p[0] - x, i.p[2] - z) < 2.1 + (i.s === "mont" ? c.rayon(i) * 0.6 : 0)
    )
      c.ote(i.id);
}
/** the nearest hex where a town of the land may stand, away from the water and from the other towns */
function auSec(c, v) {
  const vu = new Set([caseP(c, v.x, v.z)]);
  let f = [...vu];
  for (let r = 0; r <= LOIN; r++) {
    const g = [];
    for (const k of f) {
      const [x, z] = lieuP(c, k);
      try {
        ausec(c, x, z);
        if (
          disque19(c, k) &&
          !c.villes.some((q) => q.nom !== v.nom && Math.hypot(q.x - x, q.z - z) < 4.2) &&
          c.val("T", x, z) !== c.cl.infranchissable
        )
          return [x, z];
      } catch {}
      for (const j of autour(c, k))
        if (!vu.has(j)) {
          vu.add(j);
          g.push(j);
        }
    }
    f = g;
  }
  return null;
}
const quaiVoulu = (c, nom, x, z) => {
  const q = quaiProche(c, x, z, nom);
  if (q) return q;
  const w = quaiProche(c, x, z, nom, 60);
  throw Error(
    `No quay fits within ${LOIN} hexes: a harbour wants the open sea, or a river ships sail, with room for the 16 hexes of its houses. ` +
      (w
        ? `The nearest place for one is hex ${w.k % c.W}, ${(w.k / c.W) | 0}, ${w.loin} hexes away: found a new town there, as a harbour`
        : "There is none within 60 hexes"),
  );
};
/** levels the 16 hexes of a harbour and the beach, low enough for its quay. The water in front is left as it is, the few wet hexes under the houses are filled */
function quai(c, q, sauf) {
  const a = c.C.H.a,
    D = disque19(c, q.k),
    nous = new Set([q.k, ...D.un, ...D.anneau]);
  for (const j of q.eau) nous.delete(j);
  const h = (X, Z) => caseP(c, X, Z),
    eau = new Set([c.cl.mer, c.cl.fleuve_navigable]),
    comble = new Set(q.comble);
  const [ex, ez] = lieuP(c, q.eau[0]),
    lac = lacEn(c, ex, ez),
    bas = lac?.y ?? Math.max(0.06, c.haut(ex, ez) + 0.12);
  for (const j of comble) {
    const [X, Z] = lieuP(c, j);
    TOUCHES.water(c, { mode: "dry", radius: 0.62, exact: true }, X, Z);
  }
  let s = 0;
  for (let k = 0; k < 16; k++) s += c.haut(q.x + 1.3 * Math.cos(k * 0.39), q.z + 1.3 * Math.sin(k * 0.39));
  const y = borne(s / 16, bas + 0.12, bas + 0.45),
    sec = (X, Z) => {
      const j = h(X, Z);
      return nous.has(j) || (!eau.has(c.val("T", X, Z)) && !q.eau.includes(j));
    };
  c.disque("H", q.x, q.z, 3.6, (i, d, X, Z) => {
    if (sec(X, Z)) a[i] = Math.max(nous.has(h(X, Z)) ? bas + 0.06 : -1, y + (a[i] - y) * lisse((d - 1.9) / 1.7));
  });
  c.disque("T", q.x, q.z, 2.6, (i, d, X, Z) => {
    if (nous.has(h(X, Z))) c.C.T.a[i] = c.cl.plaine;
  });
  c.disque("S", q.x, q.z, 2.4, (i, d, X, Z) => {
    if (sec(X, Z) && d < 1.9 + 0.4 * bruit((X - DU[0]) * 1.6, (Z - DU[1]) * 1.6, 14))
      c.C.S.a[i] = c.sc.noms_sols[h(X, Z) === q.plage && c.sc.noms_sols.sand_rocky != null ? "sand_rocky" : "mud_dry1"];
  });
  c.coupe((X, Z) => Math.hypot(X - q.x, Z - q.z) < 2.5);
  for (const i of [...c.inst.values()])
    if (
      i.id !== sauf &&
      !i.fixe &&
      i.s !== "ville" &&
      Math.hypot(i.p[0] - q.x, i.p[2] - q.z) < 2.1 + (i.s === "mont" ? c.rayon(i) * 0.6 : 0)
    )
      c.ote(i.id);
}
/** a whole stretch goes, half a road wider than its line ; at an end where other roads go on, what they need stays */
/** the drawn road that runs here, by the name of the gesture that laid it, or null : a road once cut in two keeps one name */
const souche = (id) => String(id).replace(/(-\d+)+$/, "");
/** the road a piece belongs to : what was led elsewhere or smoothed keeps the name of the road it was part of */
const lignee = (q) => q.de || souche(q.id);
export function routeDessinee(c, x, z, r = 0.6) {
  let d0 = r,
    n = null;
  for (const q of c.chemins)
    for (let k = 0; k + 1 < q.P.length; k++) {
      const [ax, az] = q.P[k],
        dx = q.P[k + 1][0] - ax,
        dz = q.P[k + 1][1] - az,
        t = borne(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1),
        d = Math.hypot(ax + dx * t - x, az + dz * t - z);
      if (d < d0 - 1e-6) {
        d0 = d;
        n = lignee(q);
      }
    }
  return n;
}
/** road : the drawn road that goes. What belongs to another drawn road stays, even where the two touch ; "" keeps every drawn road. */
function sansRoute(c, O, libres, marge = 0, road) {
  const P = courbe(O, 0.3),
    S = longueurs(P),
    L = S.at(-1),
    px = c.LX / c.C.R.w;
  let demi = 0;
  for (const [x, z] of P.filter((_, i) => i % 3 === 1)) {
    let m = 9;
    for (let k = 0; k < 8; k++) {
      const t = (k * Math.PI) / 8;
      let n = 0;
      for (const s of [1, -1])
        for (let q = 1; q < 12 && surRoute(c, x + s * q * px * Math.cos(t), z + s * q * px * Math.sin(t)); q++) n++;
      m = Math.min(m, n);
    }
    demi = Math.max(demi, Math.min((m * px) / 2 + px, 1.1));
  }
  demi = Math.max(demi, 0.3) + marge;
  const g = demi * 1.1;
  const autres = road === undefined ? null : new Set();
  if (autres) {
    const w = (c.LX / c.C.R.w) * 0.75,
      elle = (q) => souche(q.id) === road || lignee(q) === road;
    for (const q of c.chemins)
      if (!elle(q) && q.P.length > 1)
        c.long("R", q.P, (q.demi || 0.3) + w, (i) => {
          autres.add(i);
        });
  }
  const rang = new Map();
  c.long("R", P, demi + 0.05, (i, d, t) => rang.set(i, t));
  const s = (t) => {
    const k = Math.min(t | 0, S.length - 2);
    return S[k] + (t - k) * (S[k + 1] - S[k]);
  };
  return efface(
    c,
    (k, m, f) => c.long(k, P, demi + 0.05 + m, (i, d, t, x, z) => f(i, x, z)),
    (i) => {
      if (autres?.has(i)) return false;
      const t = rang.get(i);
      if (t == null) return false;
      const q = s(t);
      return (libres[0] || q > g) && (libres[1] || L - q > g);
    },
  );
}
/** droit : the road and its bridges are laid as one line, on the hexes. A gesture made before that rule does not carry the word, and is replayed as it was */
function route(c, P, demi, nom, rang, droit) {
  let D = [];
  if (droit) ({ P, D } = carre(c, P, droit >= 2));
  const a = c.C.H.a,
    y = moyenne(
      P.map((p) => {
        const t = D.find((t) => surTablier(t, ...p));
        return t ? seuil(t) : c.haut(...p);
      }),
      D.length ? 2 : 5,
    ),
    e = c.cl,
    eau = [e.riviere, e.riviere_infranchissable, e.fleuve_navigable, e.lac, e.mer],
    mouille = (x, z) => eau.includes(c.val("T", x, z));
  c.long("H", P, 1.3, (i, d, t, x, z) => {
    if (mouille(x, z) || (D.length && dansLit(D, x, z))) return;
    for (const v of c.villes) if (Math.hypot(v.x - x, v.z - z) < 2) return;
    const f = lisse((d - 0.4) / 0.9);
    a[i] = y[Math.round(t)] * (1 - f) + a[i] * f;
  });
  /* earth on scree or on red waste is hardly seen : there the road is of dark earth. From square 3 on, for a gesture made before is replayed as it was */ const S_ =
      c.sc.noms_sols,
    pales =
      droit >= 3 && S_.mud_wet1 != null
        ? new Set(
            Object.keys(S_)
              .filter((k) => /^(scree_mountain|scree_sandy|wasteland_badlands)\d$/.test(k))
              .map((k) => S_[k]),
          )
        : null,
    terre = (i) => (pales?.has(c.C.S.a[i]) ? S_.mud_wet1 : S_.mud_dry1);
  c.long("S", P, demi + 0.15, (i, d, t, x, z) => {
    if (d < demi + 0.08 * bruit((x - DU[0]) * 3, (z - DU[1]) * 3, 15) && !mouille(x, z) && trace(rang, x, z))
      c.C.S.a[i] = terre(i);
  });
  c.long("R", P, demi, (i) => {
    c.C.R.a[i] = 1;
  });
  c.long("T", P, 0.42, (i) => {
    if (!eau.includes(c.C.T.a[i])) c.C.T.a[i] = c.C.T.a[i] === e.vallee_ou_passe ? e.vallee_ou_passe : e.plaine;
  });
  c.coupe((x, z) => c.pres(P, x, z)[0] < 0.7);
  for (const i of [...c.inst.values()])
    if (
      !i.fixe &&
      i.s !== "ville" &&
      !i.m.includes("bridge") &&
      c.pres(P, i.p[0], i.p[2])[0] < (i.s === "mont" ? c.rayon(i) * 0.6 : 0.45)
    )
      c.ote(i.id);
  c.chemins = [...c.chemins, { id: c.rec.op.id, nom: nom || "", P, demi: net3(demi), ...(rang ? { rang } : {}) }];
  posePonts(c, D);
  ponts(c, P);
}
// ---- the roads as they lie on the ground, painted or drawn : found again under the hand, led elsewhere, wiped off
const surRoute = (c, x, z) => x > 0 && z > 0 && x < c.LX && z < c.LZ && c.val("R", x, z);
/** the stretch of road under a place, from one crossroads or dead end to the next : {P, i, demi, bouts}. null when there is no road within r */
export function routeEn(c, x, z, r = 0.9, max = 60) {
  const px = c.LX / c.C.R.w;
  let d0 = r,
    o = null;
  for (let b = -r; b <= r; b += px)
    for (let a = -r; a <= r; a += px) {
      const d = Math.hypot(a, b);
      if (d < d0 && surRoute(c, x + a, z + b)) {
        d0 = d;
        o = [x + a, z + b];
      }
    }
  if (!o) return null;
  const pas = px * 2,
    coupe1 = (p, u) => {
      const L = (s) => {
        let k = 0;
        while (k < 14 && surRoute(c, p[0] + s * u[0] * px * 0.5 * (k + 1), p[1] + s * u[1] * px * 0.5 * (k + 1))) k++;
        return k * px * 0.5;
      };
      return [L(1), L(-1)];
    },
    centre = (p, t) => {
      const n = [-t[1], t[0]],
        [a, b] = coupe1(p, n),
        k = borne((a - b) / 2, -pas, pas);
      return [p[0] + n[0] * k, p[1] + n[1] * k];
    };
  let dir = [1, 0],
    fin = 1e9;
  for (let k = 0; k < 16; k++) {
    const t = (k * Math.PI) / 16,
      [a, b] = coupe1(o, [Math.cos(t), Math.sin(t)]);
    if (a + b < fin) {
      fin = a + b;
      dir = [-Math.sin(t), Math.cos(t)];
    }
  }
  o = centre(o, dir);
  const demi = Math.max(px, fin / 2),
    rho = Math.max(demi * 2 + px * 2, px * 5);
  /** the ways out around a place, as angles : one arc of road on the ring is one way */
  const sorties = (p) => {
    const n = 72,
      v = Array.from({ length: n }, (_, k) =>
        surRoute(c, p[0] + rho * Math.cos((k * 2 * Math.PI) / n), p[1] + rho * Math.sin((k * 2 * Math.PI) / n)),
      ),
      l = [];
    const z0 = v.findIndex((q) => !q);
    if (z0 < 0) return [];
    for (let k = 1, d = -1; k <= n; k++) {
      const q = v[(z0 + k) % n] && k < n;
      if (q && d < 0) d = k;
      if (!q && d >= 0) {
        l.push([d, k - 1]);
        d = -1;
      }
    }
    const u = [];
    for (const q of l)
      if (u.length && q[0] - u.at(-1)[1] < 6) u.at(-1)[1] = q[1];
      else u.push(q);
    if (u.length > 1 && u[0][0] + n - u.at(-1)[1] < 6) {
      const q = u.pop();
      u[0][0] = q[0] - n;
    } // steps of a slanted edge are not ways
    return u
      .map((q) => ((z0 + (q[0] + q[1]) / 2) * 2 * Math.PI) / n)
      .filter((g) => {
        let s = 0;
        for (let k = 1; k < 7; k++) {
          const X = p[0] + ((rho * k) / 7) * Math.cos(g),
            Z = p[1] + ((rho * k) / 7) * Math.sin(g),
            v = px * 0.7;
          if (
            surRoute(c, X, Z) ||
            surRoute(c, X + v, Z) ||
            surRoute(c, X - v, Z) ||
            surRoute(c, X, Z + v) ||
            surRoute(c, X, Z - v)
          )
            s++;
        }
        return s > 4;
      });
  }; // what lies across a gap is another road
  const marche = (t0) => {
    let p = o,
      t = t0,
      s = 0;
    const L = [],
      fini = (b) => [L, b];
    while (s < max) {
      const A = sorties(p).map((a) => [Math.cos(a), Math.sin(a)]),
        av = A.filter((q) => q[0] * t[0] + q[1] * t[1] > -0.35);
      if (A.length > 2 && av.length > 1) return fini("cross");
      if (!av.length) {
        let q = p;
        for (let k = 0; k < 40; k++) {
          const w = [q[0] + t[0] * px * 0.5, q[1] + t[1] * px * 0.5];
          if (!surRoute(c, ...w)) break;
          q = w;
        }
        if (q !== p) L.push(q);
        return fini("end");
      }
      const g = av.reduce((m, q) => (q[0] * t[0] + q[1] * t[1] > m[0] * t[0] + m[1] * t[1] ? q : m)),
        l = Math.hypot(t[0] + g[0], t[1] + g[1]) || 1;
      t = [(t[0] + g[0]) / l, (t[1] + g[1]) / l];
      const w = centre([p[0] + t[0] * pas, p[1] + t[1] * pas], t),
        m = Math.hypot(w[0] - p[0], w[1] - p[1]) || 1;
      if (L.length > 12 && Math.hypot(w[0] - o[0], w[1] - o[1]) < pas) return fini("ring");
      t = [(t[0] + (w[0] - p[0]) / m) / 2, (t[1] + (w[1] - p[1]) / m) / 2];
      const q = Math.hypot(...t) || 1;
      t = [t[0] / q, t[1] / q];
      p = w;
      s += m;
      L.push(p);
    }
    return fini("far");
  };
  const [av, ba] = marche(dir),
    [ar, bb] = ba === "ring" ? [[], "ring"] : marche([-dir[0], -dir[1]]),
    P = [...ar.reverse(), o, ...av];
  return { P, i: ar.length, demi, bouts: [bb, ba], long: longueurs(P).at(-1) };
}
/** the way a road would take between places : it goes round lakes, seas and cliffs, and crosses a river straight. `libre` keeps the line as it is given */
export function chemin(c, U) {
  const pas = 0.36,
    e = c.cl,
    cout = new Map(),
    dur = {
      [e.mer]: 60,
      [e.lac]: 60,
      [e.infranchissable]: 14,
      [e.riviere]: 5,
      [e.riviere_infranchissable]: 7,
      [e.fleuve_navigable]: 9,
      [e.montagne]: 14,
      [e.marais]: 2,
    },
    O = [U[0]],
    K0 = [];
  for (let q = 0; q + 1 < U.length; q++) {
    if (q) K0.push([O.length - 1, U[q]]);
    const A = U[q],
      B = U[q + 1],
      l = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (l < pas * 3) {
      O.push(B);
      continue;
    }
    const m = 3 + l * 0.6,
      x0 = Math.max(0.3, Math.min(A[0], B[0]) - m),
      z0 = Math.max(0.3, Math.min(A[1], B[1]) - m),
      w = Math.ceil((Math.min(c.LX - 0.3, Math.max(A[0], B[0]) + m) - x0) / pas),
      h = Math.ceil((Math.min(c.LZ - 0.3, Math.max(A[1], B[1]) + m) - z0) / pas);
    if (w * h > 160000) {
      O.push(B);
      continue;
    }
    const G = new Float32Array(w * h).fill(1e9),
      D = new Int32Array(w * h).fill(-1),
      n = (p) =>
        borne(Math.round((p[1] - z0) / pas - 0.5), 0, h - 1) * w + borne(Math.round((p[0] - x0) / pas - 0.5), 0, w - 1),
      xz = (k) => [x0 + ((k % w) + 0.5) * pas, z0 + (((k / w) | 0) + 0.5) * pas],
      K = new Float32Array(w * h).fill(-1),
      eauLibre = (x, z) => {
        const t = c.val("T", x, z);
        return t === e.lac || t === e.mer;
      },
      prix = (k) => {
        if (K[k] < 0) {
          const [x, z] = xz(k);
          let v =
            1 +
            (dur[c.val("T", x, z)] || 0) +
            (eauLibre(x + 0.55, z) || eauLibre(x - 0.55, z) || eauLibre(x, z + 0.55) || eauLibre(x, z - 0.55)
              ? 12
              : 0) +
            3 * Math.max(0, pente(c, x, z) - 0.25);
          for (const t of c.villes)
            if (
              Math.hypot(t.x - x, t.z - z) < 1.6 &&
              Math.hypot(t.x - A[0], t.z - A[1]) > 1.7 &&
              Math.hypot(t.x - B[0], t.z - B[1]) > 1.7
            )
              v += 8;
          const t = borne(((x - A[0]) * (B[0] - A[0]) + (z - A[1]) * (B[1] - A[1])) / (l * l), 0, 1);
          K[k] = v + 0.12 * Math.hypot(x - A[0] - t * (B[0] - A[0]), z - A[1] - t * (B[1] - A[1]));
        }
        return K[k];
      };
    const a = n(A),
      b = n(B),
      T = [[0, a]],
      [bx, bz] = [b % w, (b / w) | 0],
      pousse = (v) => {
        let i = T.length;
        T.push(v);
        while (i) {
          const p = (i - 1) >> 1;
          if (T[p][0] <= v[0]) break;
          T[i] = T[p];
          i = p;
        }
        T[i] = v;
      },
      tire = () => {
        const r = T[0],
          v = T.pop();
        if (T.length) {
          let i = 0;
          for (;;) {
            let j = 2 * i + 1;
            if (j >= T.length) break;
            if (j + 1 < T.length && T[j + 1][0] < T[j][0]) j++;
            if (T[j][0] >= v[0]) break;
            T[i] = T[j];
            i = j;
          }
          T[i] = v;
        }
        return r;
      };
    G[a] = 0;
    while (T.length) {
      const [f, k] = tire();
      if (k === b) break;
      const i = k % w,
        j = (k / w) | 0;
      if (f > G[k] + Math.hypot(i - bx, j - bz) + 1e-3) continue;
      for (let v = -1; v <= 1; v++)
        for (let u = -1; u <= 1; u++) {
          if ((!u && !v) || i + u < 0 || j + v < 0 || i + u >= w || j + v >= h) continue;
          const q = k + v * w + u,
            g = G[k] + ((u && v ? 1.4142 : 1) * (prix(k) + prix(q))) / 2;
          if (g < G[q] - 1e-6) {
            G[q] = g;
            D[q] = k;
            pousse([g + Math.hypot(i + u - bx, j + v - bz), q]);
          }
        }
    }
    if (D[b] < 0) {
      O.push(B);
      continue;
    }
    let L = [];
    for (let k = b; k >= 0; k = D[k]) L.push(xz(k));
    L.reverse();
    L[0] = A;
    L[L.length - 1] = B;
    for (let t = 0; t < 4; t++)
      L = L.map((p, i) =>
        i && i < L.length - 1
          ? [(L[i - 1][0] + 2 * p[0] + L[i + 1][0]) / 4, (L[i - 1][1] + 2 * p[1] + L[i + 1][1]) / 4]
          : p,
      );
    O.push(...L.filter((_, i) => i && i % 3 === 0 && i < L.length - 2), B);
  }
  let D = O;
  for (let t = 0; t < 5; t++)
    D = D.map((p, i) =>
      i && i < D.length - 1
        ? [(D[i - 1][0] + 2 * p[0] + D[i + 1][0]) / 4, (D[i - 1][1] + 2 * p[1] + D[i + 1][1]) / 4]
        : p,
    );
  for (const [k, p] of K0) {
    const dx = p[0] - D[k][0],
      dz = p[1] - D[k][1];
    D = D.map((q, i) => {
      const w = i && i < D.length - 1 ? lisse(1 - Math.abs(i - k) / 6) : 0;
      return w ? [q[0] + dx * w, q[1] + dz * w] : q;
    });
  }
  const bleu = (P) => courbe(P, 0.3).filter((p) => [e.lac, e.mer].includes(c.val("T", ...p))).length;
  return bleu(D) > bleu(O) ? O : D; // no corner where the hand held it, and it still passes there
}
/** hex by hex, what a line becomes if a road is laid on it : road, bridge, opens (closed rock), steep, blocked (a lake or the sea), town */
export function devient(c, P) {
  const e = c.cl,
    L = [];
  for (const [x, z] of P) {
    if (x <= 0 || z <= 0 || x >= c.LX || z >= c.LZ) continue;
    const h = c.hex(x, z),
      d = L.at(-1),
      t = c.val("T", x, z),
      k = [e.lac, e.mer].includes(t)
        ? "blocked"
        : [e.riviere, e.riviere_infranchissable, e.fleuve_navigable].includes(t)
          ? "bridge"
          : c.villes.some((v) => Math.hypot(v.x - x, v.z - z) < 1.5)
            ? "town"
            : [e.infranchissable, e.montagne].includes(t)
              ? "opens"
              : pente(c, x, z) > 0.6
                ? "steep"
                : "road",
      r = ["road", "town", "steep", "opens", "bridge", "blocked"];
    if (d && d.hex[0] === h[0] && d.hex[1] === h[1]) {
      if (r.indexOf(k) > r.indexOf(d.kind)) d.kind = k;
      d.P.push([x, z]);
    } else L.push({ hex: h, kind: k, P: [[x, z]] });
  }
  return L;
}
/** the roads that stop near these places, far from any town or landmark */
export function sansBut(c, P, r = 1.5) {
  const L = [],
    vus = [];
  for (const p of P)
    for (let k = 0; k < 16; k++) {
      const x = p[0] + r * Math.cos(k * 0.3927),
        z = p[1] + r * Math.sin(k * 0.3927);
      if (vus.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.7)) continue;
      const R = routeEn(c, x, z, 0.45, 6);
      if (R) vus.push([x, z]);
      if (R)
        R.bouts.forEach((b, i) => {
          const q = i ? R.P.at(-1) : R.P[0];
          if (
            b === "end" &&
            Math.hypot(q[0] - p[0], q[1] - p[1]) < r + 2 &&
            !L.some((m) => Math.hypot(m[0] - q[0], m[1] - q[1]) < 1.5) &&
            !c.villes.some((v) => Math.hypot(v.x - q[0], v.z - q[1]) < 3.4) &&
            !c.lieux.some((v) => Math.hypot(v.x - q[0], v.z - q[1]) < 2.5) &&
            Math.min(q[0], q[1], c.LX - q[0], c.LZ - q[1]) > 1.5
          )
            L.push(q);
        });
    }
  return L;
}
/** the ground a road leaves behind : its colour is taken from both sides */
function deroute(c, garde, S0, R0) {
  const px = c.LX / c.C.S.w,
    eau = eaux(c);
  for (const [i, x, z] of S0) {
    let v = null;
    for (let r = 0.35; r < 2.6 && v == null; r += 0.22)
      for (let k = 0; k < 8 && v == null; k++) {
        const a = k * 0.7854,
          X = x + r * Math.cos(a),
          Z = z + r * Math.sin(a),
          X2 = x + (r + 0.35) * Math.cos(a),
          Z2 = z + (r + 0.35) * Math.sin(a);
        if (X2 < 0 || Z2 < 0 || X2 > c.LX || Z2 > c.LZ || R0(X, Z) || R0(X2, Z2) || eau.includes(c.val("T", X2, Z2)))
          continue;
        v = c.val("S", X2 + px, Z2);
      }
    if (v != null) garde.push([i, v]);
  }
}
/** the ground as the game must receive it, and as it is shown. The game draws the path of its roads itself : a band of earth painted under it makes two roads side by side (seen in game on 23.12.2026, Parravon).
 * Under the roads, the earth gives way to the ground of both sides, with grass trodden here and there, and dry grass where a bridge lands. The map keeps its own ground : nothing here is written back.
 * box : [x0, y0, x1, y1] in pixels of the ground ; the answer is that box, row by row from the north */
export function solDuJeu(c, box = [0, 0, c.C.S.w, c.C.S.h]) {
  const S = c.C.S,
    N = c.sc.noms_sols || {},
    B = 24,
    x0 = Math.max(0, box[0] - B),
    y0 = Math.max(0, box[1] - B),
    x1 = Math.min(S.w, box[2] + B),
    y1 = Math.min(S.h, box[3] + B),
    w = x1 - x0,
    h = y1 - y0,
    l = box[2] - box[0],
    o = new Uint8Array(l * (box[3] - box[1])),
    a = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) a.set(S.a.subarray((y0 + j) * S.w + x0, (y0 + j) * S.w + x1), j * w);
  const rend = () => {
      for (let j = box[1]; j < box[3]; j++)
        o.set(a.subarray((j - y0) * w + box[0] - x0, (j - y0) * w + box[0] - x0 + l), (j - box[1]) * l);
      return o;
    },
    terre = new Set([0, 1, 2, 3].map((k) => N["mud_dry" + k]).filter((v) => v != null));
  if (c.sc.royaume) return rend();
  // no grass holds on a wall : steeper than 50 degrees the face is bare rock, for the grass would be drawn out into stripes
  const roche = [3, 3, 1].map((k) => N["scree_mountain" + k]),
    Q = c.C.H,
    tendre = new Set(
      Object.entries(N)
        .filter(([n]) => /^(grass|underlay|mud)/.test(n))
        .map(([, v]) => v),
    ),
    qx = Q.w / S.w,
    qz = Q.h / S.h,
    ux = c.LX / Q.w,
    uz = c.LZ / Q.h,
    kx = Math.max(1, Math.round(0.16 / ux)),
    kz = Math.max(1, Math.round(0.16 / uz));
  if (roche.every((v) => v != null))
    for (let j = 0; j < h; j++) {
      const J = Math.min(Q.h - 1, Math.floor((y0 + j + 0.5) * qz)),
        n = Math.max(0, J - kz) * Q.w,
        s = Math.min(Q.h - 1, J + kz) * Q.w;
      for (let i = 0; i < w; i++) {
        const k = j * w + i;
        if (!tendre.has(a[k])) continue;
        const I = Math.min(Q.w - 1, Math.floor((x0 + i + 0.5) * qx)),
          dz = (Q.a[n + I] - Q.a[s + I]) / (2 * kz * uz),
          dx = (Q.a[J * Q.w + Math.min(Q.w - 1, I + kx)] - Q.a[J * Q.w + Math.max(0, I - kx)]) / (2 * kx * ux),
          p = dx * dx + dz * dz;
        if (p > 0.8) {
          const X = ((x0 + i) / S.w) * c.LX,
            Z = ((y0 + j) / S.h) * c.LZ;
          if (Math.sqrt(p) > 1.2 + 0.3 * bruit((X - DU[0]) * 1.9, (Z - DU[1]) * 1.9, 61))
            a[k] = roche[Math.min(2, Math.floor((bruit((X - DU[0]) / 1.6, (Z - DU[1]) / 1.6, 62) + 1) * 1.5))];
        }
      }
    }
  if (!terre.size) return rend();
  const R = c.C.R,
    fx = R.w / S.w,
    fz = R.h / S.h,
    px = c.LX / S.w,
    pz = c.LZ / S.h,
    pt = (i) => [x0 + (i % w), y0 + Math.floor(i / w)],
    ici = (i) => [(x0 + (i % w) + 0.5) * px, c.LZ - (y0 + Math.floor(i / w) + 0.5) * pz],
    pas = Math.max(1, Math.round(0.42 / px)),
    pre = new Uint8Array(w * h);
  let F = [],
    G = [];
  for (let i = 0; i < a.length; i++)
    if (R.a[Math.floor((y0 + Math.floor(i / w)) * fz) * R.w + Math.floor((x0 + (i % w)) * fx)]) {
      pre[i] = 1;
      F.push(i);
    }
  if (!F.length) return rend();
  const tour = (i) => {
    const x = i % w,
      t = [];
    if (x) t.push(i - 1);
    if (x < w - 1) t.push(i + 1);
    if (i >= w) t.push(i - w);
    if (i + w < a.length) t.push(i + w);
    return t;
  };
  for (let k = 0; k < pas; k++) {
    G = [];
    for (const i of F)
      for (const q of tour(i))
        if (!pre[q]) {
          pre[q] = 1;
          G.push(q);
        }
    F = G;
  }
  const eau = eaux(c),
    villes = c.villes.filter((v) => !v.sans),
    garde = (x, z) => villes.some((v) => Math.hypot(v.x - x, v.z - z) < 2),
    T = [...c.inst.values()]
      .filter((i) => i.m.includes("bridge"))
      .map((i) => ({ x: i.p[0], z: i.p[2], l: 6.15 * Math.hypot(i.M[0], i.M[2]) })),
    fond = new Uint8Array(w * h);
  let reste = 0;
  for (let i = 0; i < a.length; i++)
    if (pre[i] && terre.has(a[i]) && !garde(...ici(i))) {
      fond[i] = 1;
      reste++;
    }
  if (!reste) return rend();
  // the ground comes in from the edges, one pixel at a time ; a grain of chance keeps the seam in the middle from being a line
  F = [];
  for (let i = 0; i < a.length; i++)
    if (fond[i] && tour(i).some((q) => !fond[q] && !eau.includes(c.val("T", ...ici(q))))) F.push(i);
  const vu = new Uint8Array(w * h),
    creux = [];
  for (let k = 0; F.length && k < 3 * B; k++) {
    G = [];
    const pose = [];
    for (const i of new Set(F)) {
      if (vu[i]) continue;
      if (k && h2(...pt(i), 91 + k) < -0.4) {
        G.push(i);
        continue;
      }
      const t = tour(i).filter((q) => (fond[q] ? vu[q] : !eau.includes(c.val("T", ...ici(q)))));
      if (t.length) pose.push([i, a[t[Math.floor(((h2(...pt(i), 57) + 1) / 2.001) * t.length)]]]);
    }
    for (const [i, v] of pose) {
      a[i] = v;
      vu[i] = 1;
      if (k > 1) creux.push(i);
    }
    for (const [i] of pose) for (const q of tour(i)) if (fond[q] && !vu[q]) G.push(q);
    F = G;
  }
  const herbe = new Set(
      Object.entries(N)
        .filter(([n]) => /^grass/.test(n))
        .map(([, v]) => v),
    ),
    foule = N.grass_dry1,
    seuil = N.grass_dry3 ?? foule;
  if (foule != null)
    for (const i of creux) {
      const [x, z] = ici(i);
      if (
        herbe.has(a[i]) &&
        bruit((x - DU[0]) / 1.1, (z - DU[1]) / 1.1, 58) + 0.5 * bruit((x - DU[0]) * 2.4, (z - DU[1]) * 2.4, 59) > -0.1
      )
        a[i] = foule;
    }
  if (seuil != null && T.length)
    for (let i = 0; i < a.length; i++)
      if (fond[i]) {
        const [x, z] = ici(i),
          d = Math.min(...T.map((t) => Math.abs(Math.hypot(x - t.x, z - t.z) - t.l))),
          n = Math.min(...T.map((t) => Math.hypot(x - t.x, z - t.z) - t.l));
        if (d < 0.45 + 0.2 * bruit((x - DU[0]) * 4, (z - DU[1]) * 4, 60) && n < 0.7) a[i] = seuil;
      }
  return rend();
}
/** the thread in the middle of the roads, 2 on the thread and 1 on the rest of the road : the game draws a narrow path, however wide the road is painted. Same box as solDuJeu(), in pixels of the roads */
export function filDeRoute(c, box = [0, 0, c.C.R.w, c.C.R.h]) {
  const R = c.C.R,
    B = 24,
    x0 = Math.max(0, box[0] - B),
    y0 = Math.max(0, box[1] - B),
    x1 = Math.min(R.w, box[2] + B),
    y1 = Math.min(R.h, box[3] + B),
    w = x1 - x0 + 2,
    h = y1 - y0 + 2,
    a = new Uint8Array(w * h),
    o = new Uint8Array((box[2] - box[0]) * (box[3] - box[1]));
  let L = [];
  for (let j = 0; j < h - 2; j++)
    for (let i = 0; i < w - 2; i++)
      if (R.a[(y0 + j) * R.w + x0 + i]) {
        const k = (j + 1) * w + i + 1;
        a[k] = 1;
        L.push(k);
      }
  const tout = L,
    V = [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1];
  for (let n = 0, change = true; change && n < 40; n++) {
    change = false;
    for (const p of [0, 1]) {
      const M = [];
      for (const k of L) {
        let b = 0,
          t = 0;
        for (let q = 0; q < 8; q++) {
          const u = a[k + V[q]];
          b += u;
          if (!u && a[k + V[(q + 1) & 7]]) t++;
        }
        if (b < 2 || b > 6 || t !== 1) continue;
        const [N, , E, , S, , O] = V.map((q) => a[k + q]);
        if (p ? N * E * O || N * S * O : N * E * S || E * S * O) continue;
        M.push(k);
      }
      for (const k of M) a[k] = 0;
      if (M.length) {
        change = true;
        L = L.filter((k) => a[k]);
      }
    }
  } // Zhang and Suen's thinning
  const bouts = L.filter((k) => V.reduce((s, q) => s + a[k + q], 0) === 1);
  for (const k of bouts) {
    const C = [k];
    let p = k,
      fin = false;
    for (; C.length < 5;) {
      const n = V.map((q) => p + q).filter((q) => a[q] && !C.includes(q));
      if (n.length !== 1) {
        fin = n.length > 1;
        break;
      }
      C.push((p = n[0]));
    }
    if (fin) for (const q of C.slice(0, -1)) a[q] = 0;
  } // the short thorns a square corner leaves
  const fil = new Set(L.filter((k) => a[k]));
  for (const k of tout) {
    const i = (k % w) - 1 + x0,
      j = Math.floor(k / w) - 1 + y0;
    if (i >= box[0] && i < box[2] && j >= box[1] && j < box[3])
      o[(j - box[1]) * (box[2] - box[0]) + i - box[0]] = fil.has(k) ? 2 : 1;
  }
  return o;
}
/** wipes the road off where dans(x, z, d) says so : ground, passage, bridges, and what is known of the drawn roads */
function efface(c, zone, dans, marge = 0.3) {
  const R = c.C.R,
    vu = [],
    S0 = [];
  zone("R", 0, (i) => {
    if (R.a[i] && dans(i)) vu.push(i);
  });
  if (!vu.length) return 0;
  const M = new Set(vu),
    rx = R.w / c.LX,
    rz = R.h / c.LZ,
    ici = (x, z) => Math.floor((c.LZ - z) * rz) * R.w + Math.floor(x * rx),
    pr = (x, z) => {
      let m = false,
        g = false;
      for (let v = -2; v <= 2; v++)
        for (let u = -2; u <= 2; u++) {
          const X = x + u / rx,
            Z = z + v / rz;
          if (X < 0 || Z < 0 || X >= c.LX || Z >= c.LZ) continue;
          const k = ici(X, Z);
          if (M.has(k)) m = true;
          else if (R.a[k] && Math.abs(u) < 2 && Math.abs(v) < 2) g = true;
        }
      return m && !g;
    };
  const chemins = new Set(
    [
      c.sc.noms_sols.mud_dry0,
      c.sc.noms_sols.mud_dry1,
      c.sc.noms_sols.mud_dry2,
      c.sc.noms_sols.mud_dry3,
      c.sc.noms_sols.mud_wet1,
    ].filter((v) => v != null),
  );
  zone("S", marge, (i, x, z) => {
    if (chemins.has(c.C.S.a[i]) && pr(x, z)) S0.push([i, x, z]);
  });
  const neuf = [];
  deroute(c, neuf, S0, (x, z) => R.a[ici(x, z)]);
  for (const [i, v] of neuf) c.C.S.a[i] = v;
  for (const i of vu) R.a[i] = 0;
  for (const i of [...c.inst.values()])
    if (!i.fixe && i.m.includes("bridge") && M.has(ici(i.p[0], i.p[2]))) c.ote(i.id);
  const L = [];
  let coupe = false;
  for (const r of c.chemins) {
    let s = [];
    const l = [];
    for (const p of r.P)
      if (M.has(ici(...p))) {
        coupe = true;
        if (s.length > 1) l.push(s);
        s = [];
      } else s.push(p);
    if (s.length > 1) l.push(s);
    l.forEach((P, k) =>
      L.push(l.length === 1 && P.length === r.P.length ? r : { ...r, id: r.id + (k ? "-" + k : ""), P }),
    );
  }
  if (coupe) c.chemins = L;
  return vu.length;
}
/** the same as long(), three points out of four spared : a hand that pulls needs its answer at once */
const vite = (c, k, P, r, f) => {
  const n = P.length,
    I = P.map((_, i) => i).filter((i) => (i % 4 === 0 && i < n - 2) || i === n - 1);
  return c.long(
    k,
    I.map((i) => P[i]),
    r,
    (i, d, t, x, z) => {
      const q = Math.min(t | 0, I.length - 1),
        s = I[Math.min(q + 1, I.length - 1)];
      f(i, d, I[q] + (t - q) * (s - I[q]), x, z);
    },
  );
};
/** a road that was painted, not drawn, is only a colour on the ground : where a new bed cuts it, it gets its bridge all the same */
function pontsPeints(c, P, demi, y) {
  const m = "rigidmodels/campaign/generic_props/bridges/bridge_stone.rigid_model_v2";
  if (!c.sc.modeles[m]) return;
  const S = longueurs(P);
  for (let i = 0; i < P.length; i++) {
    if (!c.val("R", ...P[i])) continue;
    let j = i;
    while (j + 1 < P.length && c.val("R", ...P[j + 1])) j++;
    const k = (i + j) >> 1,
      [x, z] = P[k],
      d = demi[k],
      r = d + 1.1,
      long = S[j] - S[i];
    i = j;
    if (
      long > 2.4 + 2 * d ||
      [...c.inst.values()].some((q) => q.m === m && Math.hypot(q.p[0] - x, q.p[2] - z) < 1.2 + d)
    )
      continue;
    let xx = 0,
      zz = 0,
      xz = 0,
      n = 0;
    for (let b = -12; b <= 12; b++)
      for (let a = -12; a <= 12; a++) {
        const u = (a / 12) * r,
          v = (b / 12) * r;
        if (u * u + v * v < r * r && u * u + v * v > d * d * 0.6 && c.val("R", x + u, z + v)) {
          xx += u * u;
          zz += v * v;
          xz += u * v;
          n++;
        }
      }
    if (n < 4) continue;
    const t = 0.5 * Math.atan2(2 * xz, xx - zz),
      ux = Math.cos(t),
      uz = Math.sin(t),
      p = P[Math.max(k - 2, 0)],
      q = P[Math.min(k + 2, P.length - 1)],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
      biais = Math.abs(ux * (q[1] - p[1]) - uz * (q[0] - p[0])) / l,
      o = c.pose(
        m,
        x,
        z,
        (Math.atan2(-uz, ux) * 180) / Math.PI,
        [((2 * d) / Math.max(biais, 0.5) + 0.5) / 13.9, 0.065, 0.055],
        "objet",
      );
    o.p[1] = y[k] + 0.02 - c.ecart(x, z);
  }
}
function ponts(c, P) {
  const m = "rigidmodels/campaign/generic_props/bridges/bridge_stone.rigid_model_v2";
  if (!c.sc.modeles[m]) return;
  for (const r of c.eau)
    for (let i = 0; i + 1 < P.length; i++)
      for (let k = 0; k + 1 < r.x.length; k++) {
        const [ax, az] = P[i],
          ux = P[i + 1][0] - ax,
          uz = P[i + 1][1] - az,
          cx = r.x[k],
          cz = r.z[k],
          vx = r.x[k + 1] - cx,
          vz = r.z[k + 1] - cz,
          D = ux * vz - uz * vx;
        if (Math.abs(D) < 1e-9) continue;
        const s = ((cx - ax) * vz - (cz - az) * vx) / D,
          t = ((cx - ax) * uz - (cz - az) * ux) / D;
        if (s < 0 || s >= 1 || t < 0 || t >= 1) continue;
        const x = ax + s * ux,
          z = az + s * uz,
          d = r.demi[k],
          L = 2 * d + 0.5;
        if ([...c.inst.values()].some((q) => q.m === m && Math.hypot(q.p[0] - x, q.p[2] - z) < 1.2)) continue;
        const b = c.pose(m, x, z, (Math.atan2(-uz, ux) * 180) / Math.PI, [L / 13.9, 0.065, 0.055], "objet");
        b.p[1] = r.y[k] + 0.02 - c.ecart(x, z);
      }
}
// ================================================================ the bulldozer
/** what it can take away. Towns and armies are asked for by name */
export const RASE = ["objects", "trees", "mountains", "roads", "water"];
/** the models under the brush : an object goes when its middle is under it, or when the hand points inside a big one */
export function sousRase(c, x, z, r, kinds = RASE) {
  const K = new Set(kinds),
    L = [];
  for (const i of c.inst.values()) {
    if (i.fixe || i.t?.lock) continue;
    const pont = i.m.includes("bridge");
    if (!(i.ville ? K.has("towns") : i.s === "mont" ? K.has("mountains") : pont ? K.has("roads") : K.has("objects")))
      continue;
    const d = Math.hypot(i.p[0] - x, i.p[2] - z);
    if (d < r || d < (i.ville ? 1.2 : c.rayon(i) * 0.6)) L.push(i);
  }
  return L;
}
/** what stands under the brush before it goes, in plain words : what the label beside the hand says. It reads the map and changes nothing */
export function devantLame(c, x, z, r, kinds = [...RASE, "towns", "armies"]) {
  const a = (k) => kinds.includes(k),
    L = sousRase(c, x, z, r, kinds),
    nb = (n, s) => (n ? [`${n} ${s}${n > 1 ? "s" : ""}`] : []),
    e = c.cl,
    bois = [e.bois, e.foret_dense, e.foret_infranchissable, e.bois_infranchissable],
    n = { arbres: 0, bois: 0, route: 0, lac: 0 },
    pas = Math.max(0.12, r / 14);
  if (a("trees")) for (const t of c.arb || []) if (!t.mort && Math.hypot(t.x - x, t.z - z) < r) n.arbres++;
  for (let u = -r; u <= r; u += pas)
    for (let v = -r; v <= r; v += pas) {
      const X = x + u,
        Z = z + v;
      if (u * u + v * v > r * r || X < 0 || Z < 0 || X > c.LX || Z > c.LZ) continue;
      if (c.val("R", X, Z)) n.route++;
      const t = c.val("T", X, Z);
      if (bois.includes(t)) n.bois++;
      if (t === e.lac || t === e.mer) n.lac++;
    }
  const eaux1 = a("water")
    ? [
        ...new Set(
          c.eau
            .filter((q) => {
              for (let i = 0; i < q.x.length; i++) {
                const p = Math.max(i - 1, 0),
                  dx = q.x[i] - q.x[p],
                  dz = q.z[i] - q.z[p],
                  l = dx * dx + dz * dz,
                  k = l ? borne(((x - q.x[p]) * dx + (z - q.z[p]) * dz) / l, 0, 1) : 0;
                if (Math.hypot(q.x[p] + dx * k - x, q.z[p] + dz * k - z) < Math.max(r, q.demi[i] + 0.2)) return true;
              }
              return false;
            })
            .map((q) => q.nom || "a river"),
        ),
      ]
    : [];
  return [
    ...new Set(L.filter((i) => i.ville).map((i) => c.villes.find((v) => v.nom === i.ville)?.en || i.ville)),
    ...(a("armies") ? c.armees.filter((q) => Math.hypot(q.x - x, q.z - z) < r).map((q) => q.nom || "an army") : []),
    ...eaux1.slice(0, 2),
    ...(a("water") && n.lac ? ["open water"] : []),
    ...(a("roads") && n.route ? ["a road"] : []),
    ...(a("roads") && surSentier(c, x, z, r) ? ["a footpath"] : []),
    ...nb(L.filter((i) => !i.ville && i.s !== "mont" && i.m.includes("bridge")).length, "bridge"),
    ...nb(L.filter((i) => i.s === "mont").length, "mountain"),
    ...nb(L.filter((i) => !i.ville && i.s !== "mont" && !i.m.includes("bridge")).length, "object"),
    ...(a("trees") ? (n.arbres ? nb(n.arbres, "tree") : n.bois ? ["woods"] : []) : []),
  ];
}
/** a river as the bulldozer sees it : close points, both banks as they were when the gesture began, and how much of each place is gone */
function litsDe(c, q) {
  const X = [],
    D = [],
    Y = [];
  for (let i = 0; i < q.x.length; i++) {
    const m = i ? Math.max(1, Math.ceil(Math.hypot(q.x[i] - q.x[i - 1], q.z[i] - q.z[i - 1]) / 0.35)) : 1;
    for (let k = 1; k <= m; k++) {
      const t = k / m,
        e = (v, p) => (i ? v[i - 1] + (v[i] - v[i - 1]) * t : v[i]);
      X.push([e(q.x), e(q.z)]);
      D.push(e(q.demi));
      Y.push(e(q.y));
    }
  }
  const n = X.length,
    R = D.map((d) => d * 1.36 + Math.max(0.7, d * 1.7) + 0.25),
    S = longueurs(X),
    nor = X.map((_, i) => {
      const p = X[Math.max(i - 1, 0)],
        s = X[Math.min(i + 1, n - 1)],
        l = Math.hypot(s[0] - p[0], s[1] - p[1]) || 1;
      return [-(s[1] - p[1]) / l, (s[0] - p[0]) / l];
    }),
    E = eaux(c);
  const bord = (s) =>
      X.map((p, i) => {
        const x = p[0] + s * nor[i][0] * R[i],
          z = p[1] + s * nor[i][1] * R[i],
          t = c.val("T", x, z),
          eau = E.includes(t) || x < 0 || z < 0 || x > c.LX || z > c.LZ;
        return {
          h: eau ? null : c.haut(x, z),
          t: eau || t === c.cl.vallee_ou_passe ? c.cl.prairie : t,
          s: c.val("S", x, z),
          eau,
        };
      }),
    G = bord(1),
    W = bord(-1);
  return {
    q,
    X,
    D,
    Y,
    R,
    S,
    nor,
    G,
    W,
    hG: moyenne(
      X.map((_, i) => G[i].h ?? W[i].h ?? Y[i] + 0.3),
      3,
    ),
    hW: moyenne(
      X.map((_, i) => W[i].h ?? G[i].h ?? Y[i] + 0.3),
      3,
    ),
    parti: new Float32Array(n),
    Rm: Math.max(...R),
  };
}
/** the rivers whose middle passes under the brush : cut from bank to bank, never half of one. The bed closes level with its banks, and what is left of the river thins out before it stops */
function raseEau(c, g, x, z, r) {
  g.L ??= c.rec.e.map((q) => ({
    q,
    x0: Math.min(...q.x) - 5,
    x1: Math.max(...q.x) + 5,
    z0: Math.min(...q.z) - 5,
    z1: Math.max(...q.z) + 5,
  }));
  let fait = false;
  const e = c.cl,
    lits = [e.riviere, e.riviere_infranchissable, e.fleuve_navigable],
    H = c.C.H.a,
    T = c.C.T.a;
  g.L.forEach((l, no) => {
    if (x < l.x0 - r || x > l.x1 + r || z < l.z0 - r || z > l.z1 + r) return;
    if (!l.X) l = g.L[no] = { ...litsDe(c, l.q), ...{ x0: l.x0, x1: l.x1, z0: l.z0, z1: l.z1 } };
    const n = l.X.length,
      neuf = l.parti.slice();
    let a = n,
      b = -1;
    for (let k = 0; k < n; k++) {
      const rr = Math.max(r, l.D[k] + 0.2),
        d = Math.hypot(l.X[k][0] - x, l.X[k][1] - z);
      if (d >= rr) continue;
      const v = lisse((rr - d) / Math.min(0.8, rr * 0.5));
      if (v > neuf[k]) {
        neuf[k] = v;
        a = Math.min(a, k);
        b = Math.max(b, k);
      }
    }
    if (b < 0) return;
    for (let k = 0; k < n;) {
      if (neuf[k] >= 0.5) {
        k++;
        continue;
      }
      let m = k;
      while (m + 1 < n && neuf[m + 1] < 0.5) m++;
      if (l.S[m] - l.S[k] < 1.2 && m - k + 1 < n) {
        for (let i = k; i <= m; i++) neuf[i] = 1;
        a = Math.min(a, k);
        b = Math.max(b, m);
      }
      k = m + 1;
    } // a puddle left between two passes goes with the rest
    const i0 = Math.max(0, a - 2),
      i1 = Math.min(n - 1, b + 2),
      O = l.X.slice(i0, i1 + 1),
      autres = [];
    g.L.forEach((m, k) => {
      if (k === no || m.x0 > l.x1 || m.x1 < l.x0 || m.z0 > l.z1 || m.z1 < l.z0) return;
      const P = m.X || m.q.x.map((v, i) => [v, m.q.z[i]]),
        D = m.D || m.q.demi;
      P.forEach((p, i) => {
        if (!(m.parti?.[i] >= 0.5) && O.some((o) => Math.hypot(o[0] - p[0], o[1] - p[1]) < l.Rm + 3 * D[i] + 1))
          autres.push([p[0], p[1], D[i]]);
      });
    });
    const autre = (X, Z) => {
        let w = 1;
        for (const q of autres)
          w = Math.min(w, lisse((Math.hypot(q[0] - X, q[1] - Z) - q[2] - 0.1) / Math.max(0.7, q[2] * 1.7)));
        return w;
      },
      cote = (t, X, Z) => {
        const k = borne(i0 + Math.round(t), 0, n - 1);
        return [k, (X - l.X[k][0]) * l.nor[k][0] + (Z - l.X[k][1]) * l.nor[k][1] >= 0 ? 1 : -1];
      },
      au = (v, t) => {
        const f = borne(i0 + t, 0, n - 1),
          k = f | 0;
        return v[k] + ((v[k + 1] ?? v[k]) - v[k]) * (f - k);
      },
      mer = (X, Z) => [e.lac, e.mer].includes(c.val("T", X, Z)),
      bout = (t) => (t <= 0 && i0 > 0) || (t >= O.length - 1 && i1 < n - 1),
      dm = Math.max(...l.D.slice(i0, i1 + 1));
    if (O.length > 1) {
      c.long("H", O, l.Rm, (i, d, t, X, Z) => {
        if (bout(t) || mer(X, Z)) return;
        const [k, s] = cote(t, X, Z),
          q = d / l.R[k];
        if (q >= 1) return;
        const v0 = au(l.parti, t),
          v = au(neuf, t);
        if (v <= v0) return;
        const h =
          l.hW[k] + ((l.hG[k] - l.hW[k]) * (s * q + 1)) / 2 + 0.03 * bruit((X - DU[0]) * 1.4, (Z - DU[1]) * 1.4, 41);
        H[i] += (h - H[i]) * (1 - (1 - v) / (1 - v0)) * (1 - lisse((q - 0.75) / 0.25)) * autre(X, Z);
      });
      c.long("S", O, dm + 1.05, (i, d, t, X, Z) => {
        if (bout(t) || mer(X, Z)) return;
        const [k, s] = cote(t, X, Z);
        if (neuf[k] >= 0.5 && d < l.D[k] + 1.05 && !c.val("R", X, Z) && autre(X, Z) > 0.5) {
          const b = s > 0 ? l.G[k] : l.W[k];
          c.C.S.a[i] = b.eau ? c.sol("grass_wet", X, Z) : b.s;
        }
      });
      c.long("T", O, dm * 1.4 + 0.35, (i, d, t, X, Z) => {
        if (bout(t)) return;
        const [k, s] = cote(t, X, Z);
        if (neuf[k] >= 0.5 && d < l.D[k] * 1.4 + 0.35 && lits.includes(T[i]) && autre(X, Z) > 0.1)
          T[i] = (s > 0 ? l.G[k] : l.W[k]).t;
      });
    }
    for (const i of [...c.inst.values()])
      if (!i.fixe && !i.t?.lock && i.m.includes("bridge")) {
        const [d, k] = c.pres(l.X, i.p[0], i.p[2]);
        if (d < l.D[k] + 0.6 && neuf[k] >= 0.5) {
          c.ote(i.id);
          c.rec.parti.objects++;
        }
      }
    l.parti = neuf;
    g.eau = true;
    fait = true;
    c.rec.parti.rivers.add(l.q.nom || "a river");
  });
  if (!fait) return false;
  c.eau = g.L.flatMap((l) => {
    if (!l.parti || !l.parti.some((v) => v >= 0.5)) return [l.q];
    const n = l.X.length,
      L = [];
    for (let k = 0; k < n;) {
      if (l.parti[k] >= 0.5) {
        k++;
        continue;
      }
      let m = k;
      while (m + 1 < n && l.parti[m + 1] < 0.5) m++;
      const I = Array.from({ length: m - k + 1 }, (_, i) => k + i),
        fin = (i) => Math.min(k > 0 ? l.S[i] - l.S[k] : 9, m < n - 1 ? l.S[m] - l.S[i] : 9),
        p = {
          ...l.q,
          ...(L.length ? { id: l.q.id + "-" + k } : {}),
          x: I.map((i) => l.X[i][0]),
          z: I.map((i) => l.X[i][1]),
          demi: I.map((i) => l.D[i] * (0.3 + 0.7 * lisse(fin(i) / Math.max(1.2, l.D[i] * 2.5)))),
          y: I.map((i) => l.Y[i]),
        };
      if (l.q.chutes)
        p.chutes = l.q.chutes.filter((q) => {
          const i = c.pres(l.X, q.x, q.z)[1];
          return i >= k && i <= m;
        });
      L.push(p);
      k = m + 1;
    }
    return L;
  });
  c.sale.eau = c.sale.noms = true;
  return true;
}
function rase(c, op, x, z) {
  const r = op.radius,
    K = op.kinds || RASE,
    a = (k) => K.includes(k),
    g = (op.g ??= {}),
    p = (c.rec.parti ??= {
      objects: 0,
      trees: 0,
      woods: 0,
      mountains: 0,
      roads: 0,
      lakes: 0,
      rivers: new Set(),
      towns: [],
      armies: [],
      near: new Set(),
      camps: new Set(),
    });
  let fait = 0;
  {
    const monts = [];
    for (const i of sousRase(
      c,
      x,
      z,
      r,
      K.filter((k) => k !== "towns"),
    )) {
      c.ote(i.id);
      fait++;
      if (i.s === "mont") {
        monts.push(i);
        p.mountains++;
      } else p.objects++;
    }
    if (monts.length) rouvre(c, monts);
  }
  if (a("trees")) {
    const n = c.rec.morts.length,
      e = c.cl,
      T = c.C.T.a;
    let b = 0;
    c.disque("T", x, z, r, (i) => {
      if (
        T[i] === e.bois ||
        T[i] === e.foret_dense ||
        T[i] === e.foret_infranchissable ||
        T[i] === e.bois_infranchissable
      )
        b++;
    });
    p.woods += b;
    fait += b;
    TOUCHES.forest(c, { ...op, op: "forest", mode: "clear", g: null }, x, z);
    p.trees += c.rec.morts.length - n;
    fait += c.rec.morts.length - n;
    if (!c.sc.royaume) {
      const S = c.C.S.a,
        U = (g.sous ??= new Set(
          Object.entries(c.sc.noms_sols)
            .filter(([n]) => n.startsWith("underlay"))
            .map(([, v]) => v),
        ));
      let vus = 0;
      c.disque("S", x, z, r, (i) => {
        if (U.has(S[i])) vus++;
      });
      if (vus)
        c.disque("S", x, z, r, (i, d, X, Z) => {
          if (U.has(S[i]) && d < r * (0.9 + 0.1 * bruit((X - DU[0]) * 1.7, (Z - DU[1]) * 1.7, 4)))
            S[i] = c.sol(bruit((X - DU[0]) / 2.2, (Z - DU[1]) / 2.2, 42) > 0.35 ? "grass_dry" : "grass_wet", X, Z);
        });
    }
  }
  if (a("roads")) {
    const n = efface(
      c,
      (k, m, f) => c.disque(k, x, z, r + m, (i, d, X, Z) => f(i, X, Z)),
      () => true,
    );
    const s = effaceSentiers(c, x, z, r);
    p.roads += n;
    p.foot = (p.foot || 0) + s;
    fait += n + s;
  }
  if (a("water")) {
    let n = 0;
    const T = c.C.T.a;
    c.disque("T", x, z, r, (i) => {
      if (T[i] === c.cl.lac || T[i] === c.cl.mer) n++;
    });
    if (n) {
      TOUCHES.water(c, { ...op, op: "water", mode: "dry" }, x, z);
      p.lakes += n;
      fait += n;
    }
    if (raseEau(c, g, x, z, r)) fait++;
  }
  for (const v of c.villes) if (Math.hypot(v.x - x, v.z - z) < Math.max(r, 1.2)) p.near.add(v.nom);
  for (const q of c.armees) if (Math.hypot(q.x - x, q.z - z) < r) p.camps.add(q.id);
  if (fait) op.m = 1;
}
/** what a pass of the bulldozer took away, in plain words, and what it left because nobody named it */
export function bilanRase(c, rec) {
  const p = rec?.parti;
  if (!p) return null;
  const nb = (n, s, t) => (n ? [`${n} ${n > 1 ? t || s + "s" : s}`] : []),
    l = [
      ...p.towns.map((n) => "the town of " + n),
      ...p.armies,
      ...nb(p.objects, "object"),
      ...nb(p.mountains, "mountain"),
      ...(p.trees ? nb(p.trees, "tree") : p.woods ? ["woods"] : []),
      ...(p.roads ? ["a road"] : []),
      ...(p.foot ? ["a footpath"] : []),
      ...(p.rivers.size ? [p.rivers.size > 1 ? `${p.rivers.size} rivers cut` : "a river cut"] : []),
      ...(p.lakes ? ["water"] : []),
    ];
  return {
    gone: l,
    towns: [...p.near].filter((n) => c.villes.some((v) => v.nom === n)),
    armies: [...p.camps].filter((id) => c.armees.some((a) => a.id === id)),
  };
}

export const GESTES_CONNUS = Object.keys(GESTES),
  GESTES_TRAIT = Object.keys(TOUCHES);

// ================================================================ checks
/** exact distance to the nearest closed cell, cells kx wide and kz high, in u */
function eloignement(f, w, h, kx, kz) {
  const D = new Float32Array(w * h),
    n = Math.max(w, h),
    v = new Int32Array(n),
    z = new Float64Array(n + 1),
    g = new Float64Array(n);
  const passe = (o, p, l, k) => {
    let q = 0;
    for (let i = 0; i < l; i++) g[i] = D[o + i * p];
    v[0] = 0;
    z[0] = -1e20;
    z[1] = 1e20;
    for (let i = 1; i < l; i++) {
      let s;
      do {
        const r = v[q];
        s = (g[i] + i * i * k - (g[r] + r * r * k)) / (2 * k * (i - r));
      } while (s <= z[q] && --q >= 0);
      q++;
      v[q] = i;
      z[q] = s;
      z[q + 1] = 1e20;
    }
    q = 0;
    for (let i = 0; i < l; i++) {
      while (z[q + 1] < i) q++;
      D[o + i * p] = (i - v[q]) ** 2 * k + g[v[q]];
    }
  };
  for (let i = 0; i < w * h; i++) D[i] = f[i] ? 0 : 1e6;
  for (let i = 0; i < w; i++) passe(i, w, h, kz * kz);
  for (let j = 0; j < h; j++) passe(j * w, 1, w, kx * kx);
  for (let i = 0; i < w * h; i++) D[i] = Math.sqrt(D[i]);
  return D;
}
class Tas {
  constructor() {
    this.k = [];
    this.v = [];
  }
  get n() {
    return this.k.length;
  }
  push(k, v) {
    let i = this.k.length;
    this.k.push(k);
    this.v.push(v);
    while (i) {
      const p = (i - 1) >> 1;
      if (this.k[p] <= k) break;
      this.k[i] = this.k[p];
      this.v[i] = this.v[p];
      i = p;
    }
    this.k[i] = k;
    this.v[i] = v;
  }
  pop() {
    const k0 = this.k[0],
      v0 = this.v[0],
      k = this.k.pop(),
      v = this.v.pop(),
      n = this.k.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && this.k[c + 1] < this.k[c]) c++;
        if (this.k[c] >= k) break;
        this.k[i] = this.k[c];
        this.v[i] = this.v[c];
        i = c;
      }
      this.k[i] = k;
      this.v[i] = v;
    }
    return [k0, v0];
  }
}
/** what an army sees : cells of half a hex (one hex on the whole kingdom), cost, closed or not. The card keeps it, and only what a gesture touched since is read again */
export function terrainDeMarche(c) {
  const f = c.sc.royaume ? 1 : 2,
    w = c.W * f,
    h = c.H * f,
    g = c.C.T.w / w,
    kx = c.LX / w,
    kz = c.LZ / h,
    T = c.C.T,
    R = c.C.R,
    e = c.cl,
    M = c.marchable,
    S = M || {
      cout: new Float32Array(w * h),
      roc: new Uint8Array(w * h),
      rt: new Uint8Array(w * h),
      gue: new Uint8Array(w * h),
    },
    F = M ? c.foule || [0, 0, 0, 0] : [0, 0, T.w, T.h],
    prix = new Uint8Array(256).fill(80),
    met = (n, ...l) => {
      for (const q of l) if (q != null) prix[q] = n;
    },
    Ta = T.a,
    Ra = R.a,
    tw = T.w,
    moitie = (g * g) / 2;
  for (const [n, t] of Object.entries(TERRE)) met(PRIX[t], e[n]);
  met(2, e.riviere);
  met(1, e.riviere_infranchissable, e.lac, e.mer, e.fleuve_navigable);
  met(0, e.montagne, e.infranchissable, e.foret_infranchissable, e.bois_infranchissable); // 0 rock, 1 deep water, 2 a river to wade, else what a hex costs
  {
    const { cout, roc, rt, gue } = S,
      i1 = Math.min(w, Math.ceil(F[2] / g)),
      j1 = Math.min(h, Math.ceil(F[3] / g));
    for (let j = (F[1] / g) | 0; j < j1; j++)
      for (let i = (F[0] / g) | 0; i < i1; i++) {
        let r = 0,
          p = 0,
          n = 0,
          s = 0,
          u = 0;
        for (let b = 0; b < g; b++)
          for (let a = 0, q = (g * j + b) * tw + g * i; a < g; a++, q++) {
            const v = prix[Ta[q]];
            if (Ra[q]) r++;
            if (v > 2) s += v;
            else if (v === 0) p++;
            else if (v === 1) n++;
            else {
              u++;
              s += 80;
            }
          }
        const k = j * w + i;
        rt[k] = r > 0;
        roc[k] = p >= moitie && !r;
        gue[k] = u > 0 && !r;
        cout[k] = r ? 80 : p + n >= moitie ? Infinity : s / (g * g - p - n);
      }
  }
  c.marchable = S;
  c.foule = null;
  const cout = S.cout.slice(),
    roc = S.roc.slice(),
    rt = S.rt.slice(),
    gue = S.gue.slice();
  {
    const parle = new Map();
    for (const [id, n] of climatsDe(c))
      if (Object.keys(CLIMATS[n].ground).length) {
        const p = new Uint8Array(256);
        for (const [q, t] of Object.entries(TERRE)) {
          const u = CLIMATS[n].ground[t];
          if (u && e[q] != null) p[e[q]] = PRIX[u];
        }
        parle.set(id, p);
      } // under a desert or in a jungle the same land costs an army more
    if (parle.size) {
      const P = c.C.P.a,
        r = c.sc.royaume;
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const k = j * w + i;
          if (rt[k] || cout[k] === Infinity) continue;
          const q = (i / f) | 0,
            l = Math.floor((j + 0.5) / f + (q & 1 && !r ? 0.5 : 0)),
            p = l < c.H && parle.get(P[l * c.W + q]);
          const n = p && p[Ta[(g * j + (g >> 1)) * tw + g * i + (g >> 1)]];
          if (n) cout[k] = n;
        }
    }
  }
  for (const v of c.villes) {
    const a = v.x / kx,
      b = (c.LZ - v.z) / kz;
    const t = 1.5 * f;
    for (let j = (b - t) | 0; j <= b + t; j++)
      for (let i = (a - t) | 0; i <= a + t; i++)
        if (i >= 0 && j >= 0 && i < w && j < h) {
          cout[j * w + i] = 80;
          roc[j * w + i] = gue[j * w + i] = 0;
        }
  }
  return habille({ w, h, kx, kz, LZ: c.LZ, cout, roc, rt, gue });
}
/** the same land with its two rulers : a worker receives it without them */
export function habille(m) {
  const { w, h, kx, kz, LZ } = m;
  return {
    ...m,
    ou: (x, z) => borne(((LZ - z) / kz) | 0, 0, h - 1) * w + borne((x / kx) | 0, 0, w - 1),
    xz: (k) => [((k % w) + 0.5) * kx, LZ - (((k / w) | 0) + 0.5) * kz],
  };
}
/** every cell some town can be marched to from : what is outside is cut off */
export function atteint(c, m = terrainDeMarche(c), sec = false) {
  const v = new Uint8Array(m.w * m.h),
    p = new Int32Array(m.w * m.h);
  let n = 0;
  for (const q of c.villes) {
    const k = m.ou(q.x, q.z);
    if (!v[k]) {
      v[k] = 1;
      p[n++] = k;
    }
  }
  while (n) {
    const k = p[--n],
      a = k % m.w,
      b = (k / m.w) | 0;
    for (let q = 0; q < 4; q++) {
      const X = a + (q === 0) - (q === 1),
        Y = b + (q === 2) - (q === 3),
        j = Y * m.w + X;
      if (X >= 0 && Y >= 0 && X < m.w && Y < m.h && !v[j] && m.cout[j] !== Infinity && !(sec && m.gue[j])) {
        v[j] = 1;
        p[n++] = j;
      }
    }
  }
  return v;
}
/** a region held by somebody and that no army can come to : the minimap leaves it bare, and its author must know why. Worked out only when a town is cut off */
/** the model a town wears : its own, or, on a computer without the game, one of the same rank that the map already has. The town keeps the name of its own for later */
function allureDe(c, prefab) {
  const M = c.sc.modeles,
    m = "ville:" + prefab;
  if (M[m] || !VILLES_DU_JEU.includes(prefab)) return m;
  const L = Object.keys(M).filter((q) => q.startsWith("ville:")),
    g = rangDuModele(prefab);
  return L.find((q) => rangDuModele(q.slice(6)) === g) || L[0] || m;
}
function sansAllure(c, dit) {
  const L = c.villes.filter(
    (v) => v.prefab && !v.unique && !c.sc.modeles["ville:" + v.prefab] && VILLES_DU_JEU.includes(v.prefab),
  );
  if (L.length)
    dit(
      "stand_in",
      1,
      L[0].x,
      L[0].z,
      `${L.length > 3 ? L.length + " towns" : L.map((v) => v.en || v.nom).join(", ")} borrowed the walls of another town: the look of their own people is read in the game and its Assembly Kit`,
    );
}
/** the objects drawn for the example alone : the game has none of them, and their nearest kin in it */
const B_ = "rigidmodels/campaign/settlements/bretonnia/",
  G_ = "rigidmodels/campaign/generic_props/",
  P_ = "rigidmodels/campaign/vegetation/shrubs/";
export const CROQUIS = {
  [B_ + "brt_farm_vineyard.rigid_model_v2"]: [P_ + "farm_vineyard_01.wsmodel", "vineyards", 0.3, 1],
  [B_ + "brt_farm_wheat.rigid_model_v2"]: [P_ + "farm_wheat_02.wsmodel", "wheat fields", 0.32, 1],
  [B_ + "brt_farm_crop.rigid_model_v2"]: [P_ + "farm_crop_01.wsmodel", "crop fields", 0.34, 1],
  [G_ + "rocks/example_rock_1.rigid_model_v2"]: [
    G_ + "gen_rocks/gen_large_rocks_low_03.rigid_model_v2",
    "large rocks",
    0.42,
  ],
  [G_ + "rocks/example_rock_2.rigid_model_v2"]: [
    G_ + "gen_rocks/gen_small_rocks_low_02.rigid_model_v2",
    "small rocks",
    0.4,
  ],
  [B_ + "example_menhirs.rigid_model_v2"]: [G_ + "rocks/wef_standing_stone_01.rigid_model_v2", "standing stones"],
  [B_ + "example_windmill.rigid_model_v2"]: [B_ + "brt_house_box_tower_2.rigid_model_v2", "windmills"],
  [B_ + "example_grail_chapel.rigid_model_v2"]: [B_ + "brt_lotl_statue.rigid_model_v2", "chapels"],
};
function croquis(c, al, dit) {
  const m = new Map();
  for (const i of c.inst.values())
    if (!i.t?.lock && !i.fixe && Object.hasOwn(CROQUIS, i.m)) m.set(i.m, [...(m.get(i.m) || []), i]);
  for (const [k, l] of m) {
    const [par, mot, scale, rows] = CROQUIS[k];
    dit(
      "sketch",
      1,
      l[0].p[0],
      l[0].p[2],
      `The ${mot} of the example are only a drawing: the game has no such object (${l.length} on this map)`,
    );
    al.at(-1).fix = {
      op: "swap",
      like: k,
      model: par,
      ...(scale ? { scale } : {}),
      ...(rows ? { rows: true } : {}),
      note: { title: `Took the ${mot} of the game` },
    };
  }
}
function enDecor(c, al, dit) {
  if (!c.regions.length || !al.some((q) => q.type === "unreachable")) return;
  for (const r of jouable(c).cut) {
    const v = c.villes.find((v) => v.nom === r.town || v.en === r.town);
    dit(
      "scenery",
      2,
      v.x,
      v.z,
      `${r.name} shows as scenery on the minimap: no army can come to it, by land or by sea. Open a way, or say in Borders that it is always played`,
    );
  }
}
/** the peaks that may stand before a place, with their radius */
const sommets = (c, x, z) => {
  const M = [];
  for (const i of c.inst.values()) {
    if (!i.p) break;
    if (!i.fixe && i.s === "mont" && Math.hypot(i.p[0] - x, i.p[2] - z) < 12) M.push([i, c.rayon(i)]);
  }
  return M;
};
/** does high ground stand between this point and the player ? The camera of the game looks north, from the south, down a slope of .75 */
const cachee = (c, x, y, z, M, marge = 0.25) => {
  for (let d = 0.75; d < 6; d += 0.4) {
    const Z = z - d;
    if (Z < 0) break;
    let h = c.haut(x, Z);
    for (const [i, r] of M) {
      const q = Math.hypot(i.p[0] - x, i.p[2] - Z);
      if (q < r) h = Math.max(h, c.haut(x, Z) + i.p[1] + c.hauteurObjet(i) * (1 - q / r));
    }
    if (h - y > marge + 0.75 * d) return true;
  }
  return false;
};
/** can an army start here ? What is wrong, worst first : 3 it would ruin the game, 2 it hurts, 1 have a look. None of these limits was timed in the game */
export function depart(c, x, z, { m, A, sec, invasion } = {}) {
  const e = c.cl,
    F = [],
    dit = (level, why) => F.push({ level, why }),
    v = c.val("T", x, z),
    dur = [e.montagne, e.infranchissable, e.foret_infranchissable, e.bois_infranchissable],
    eau = [e.riviere_infranchissable, e.lac, e.mer, e.fleuve_navigable],
    clos = [...dur, ...eau],
    hx = (d) => Math.max(1, Math.round(d / HEX_U));
  if (x < 2.1 * c.UX || z < 2.1 * c.UZ || x > c.LX - 2.1 * c.UX || z > c.LZ - 2.1 * c.UZ)
    dit(3, "on the closed edge of the map");
  else if (
    !invasion &&
    !c.sc.morceau_de &&
    (x < 12 * c.UX || z < 17 * c.UZ || x > c.LX - 12 * c.UX || z > c.LZ - 17 * c.UZ)
  )
    dit(2, "in the dark haze the game lays along the edge");
  if (eau.includes(v)) dit(3, "in the water");
  else if (v === e.riviere && !c.val("R", x, z)) dit(3, "in a river: an army can wade it, never stand in it");
  else if (dur.includes(v)) dit(3, "inside closed rock");
  else {
    let d = 9;
    for (let r = 0.35; r < 2.2 && d === 9; r += 0.3)
      for (let k = 0; k < 16; k++)
        if (clos.includes(c.val("T", x + r * Math.cos(k * 0.3927), z + r * Math.sin(k * 0.3927)))) {
          d = r;
          break;
        }
    if (d < 1.1) dit(2, `with closed ground ${hx(d)} hex${hx(d) > 1 ? "es" : ""} away`);
  }
  const g = pente(c, x, z, 0.5);
  if (g > 0.6) dit(g > 1 ? 3 : 2, `on a slope of ${Math.round(Math.atan(g) * 57.3)} degrees`);
  const y = c.haut(x, z),
    M = [];
  let pris = 0;
  for (const i of c.inst.values()) {
    if (!i.p) break;
    const d = Math.hypot(i.p[0] - x, i.p[2] - z);
    if (i.fixe || d > 12 || i.s === "ville" || i.m.includes("bridge")) continue;
    const r = c.rayon(i);
    if (i.s === "mont") {
      M.push([i, r]);
      if (d < r * 0.62 + 0.3) pris = 3;
    } else if (r > 0.22 && d < r * 0.6 + 0.3) pris = Math.max(pris, 2);
  }
  if (pris) dit(pris, pris > 2 ? "under a mountain" : "against a rock or a house");
  for (const q of c.villes) if (Math.hypot(q.x - x, q.z - z) < 1.95) dit(2, `inside the walls of ${q.en}`);
  if (!pris && cachee(c, x, y, z, M)) dit(2, "hidden from the player by the high ground before it");
  if ([e.bois, e.foret_dense, e.collines_boisees].includes(v)) {
    let n = 0;
    for (const a of c.arb) if (!a.mort && Math.abs(a.x - x) < 0.8 && Math.abs(a.z - z) < 0.8) n++;
    if (n > 3 || c.sc.royaume) dit(1, "among the trees");
  }
  if (m && !F.some((f) => f.level > 2)) {
    let n = 0;
    for (let k = 0; k < 6; k++) {
      let ok = 1;
      for (let r = 0.4; r < 2.9 && ok; r += 0.35) {
        const X = x + r * Math.cos(k * 1.0472 + 0.5236),
          Z = z + r * Math.sin(k * 1.0472 + 0.5236);
        if (X > 0 && Z > 0 && X < c.LX && Z < c.LZ && m.cout[m.ou(X, Z)] === Infinity) ok = 0;
      }
      n += ok;
    }
    if (A && !A[m.ou(x, z)]) dit(3, "cut off from every town");
    else if (sec && !sec[m.ou(x, z)]) dit(1, "where every way to a town wades a river");
    if ((!A || A[m.ou(x, z)]) && n < 3)
      dit(n ? 1 : 2, n ? `with only ${n} way${n > 1 ? "s" : ""} out` : "hemmed in on every side");
  }
  if (!invasion) {
    let p = c.villes.some((q) => Math.hypot(q.x - x, q.z - z) < 8);
    for (let r = 0; r < 2.6 && !p; r += 0.35)
      for (let k = 0; k < 16 && !p; k++) p = !!c.val("R", x + r * Math.cos(k * 0.3927), z + r * Math.sin(k * 0.3927));
    if (!p) dit(1, "far from any road or town");
  }
  return F.sort((a, b) => b.level - a.level);
}
/** every army against the land, and against the others */
function departs(c, m, dit) {
  if (!c.armees.length) return [];
  const A = atteint(c, m),
    sec = atteint(c, m, true);
  return c.armees.map((a, i) => {
    const F = depart(c, a.x, a.z, { m, A, sec, invasion: a.kind === "invasion" }),
      b = c.armees.find((b, j) => j !== i && Math.hypot(b.x - a.x, b.z - a.z) < 1.6 * HEX_U);
    if (b) F.push({ level: 2, why: `on the same ground as ${b.nom}` });
    const level = Math.max(0, ...F.map((f) => f.level));
    if (level)
      dit(
        "army",
        level,
        a.x,
        a.z,
        `${a.nom} ${a.kind === "invasion" ? "comes in" : "starts"} ${F.slice(0, 3)
          .map((f) => f.why)
          .join(", ")}`,
      );
    return { id: a.id, level, why: F.map((f) => f.why) };
  });
}
/** towns no army reaches from the others, and towns reached only through the water. bord(v) : the way may go on outside this map */
function coupures(c, m, dit, bord) {
  const V = c.villes;
  if (V.length < 2) return;
  const L = liens(c, m),
    S = liens(c, m, true),
    C = compagnies(V, L);
  for (const g of C) {
    const g0 = C[0],
      v = g[0];
    if (g !== g0 && g.length > 1 && !bord?.(v))
      dit(
        "unreachable",
        3,
        v.x,
        v.z,
        `${noms(g)} are cut off from ${noms(g0)}: no army can go from one side to the other by land`,
      );
    const D = compagnies(
      g,
      S.filter((_, i) => g.includes(V[i])),
    );
    for (const d of D.slice(1))
      if (!bord?.(d[0]))
        dit(
          "wade",
          2,
          d[0].x,
          d[0].z,
          `Every way from ${noms(d)} to ${noms(D[0])} wades a river: about 86% of a turn each time. A road over it would open the way`,
        );
  }
}
const VOIS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
/** feuille : a sheet of memory the caller lends for many short marches in a row ; each one wipes only what the one before wrote */
export function marche(m, x, z, buts, fin = Infinity, feuille = null) {
  if (feuille && !feuille.D)
    Object.assign(feuille, {
      D: new Float64Array(m.w * m.h).fill(Infinity),
      V: new Int32Array(m.w * m.h).fill(-1),
      sales: [],
    });
  else if (feuille) {
    for (const i of feuille.sales) {
      feuille.D[i] = Infinity;
      feuille.V[i] = -1;
    }
    feuille.sales = [];
  }
  const sales = feuille?.sales,
    D = feuille?.D || new Float64Array(m.w * m.h).fill(Infinity),
    V = feuille?.V || new Int32Array(m.w * m.h).fill(-1),
    t = new Tas(),
    d = m.ou(x, z),
    reste = buts && new Set(buts.map((b) => m.ou(b.x, b.z)));
  D[d] = 0;
  sales?.push(d);
  t.push(0, d);
  while (t.n) {
    const [k, i] = t.pop();
    if (k > D[i]) continue;
    if (k > fin) break;
    if (reste?.delete(i) && !reste.size) break;
    const a = i % m.w,
      b = (i / m.w) | 0;
    for (const [u, v] of VOIS) {
      const X = a + u,
        Y = b + v;
      if (X < 0 || Y < 0 || X >= m.w || Y >= m.h) continue;
      const j = Y * m.w + X;
      if (m.cout[j] === Infinity || (u && v && m.cout[b * m.w + X] === Infinity && m.cout[Y * m.w + a] === Infinity))
        continue;
      const q =
        k +
        (((m.cout[i] + m.cout[j]) / 2) * Math.hypot(u * m.kx, v * m.kz)) / HEX_U +
        (!m.gue[i] && (m.gue[j] || (u && v && m.gue[b * m.w + X] && m.gue[Y * m.w + a])) ? GUE : 0);
      if (q < D[j]) {
        if (sales && D[j] === Infinity) sales.push(j);
        D[j] = q;
        V[j] = i;
        t.push(q, j);
      }
    }
  }
  return {
    D,
    V,
    tours: (x, z) => D[m.ou(x, z)] / POINTS_PAR_TOUR,
    chemin: (x, z) => {
      const o = [];
      for (let k = m.ou(x, z); k >= 0; k = V[k]) o.push(m.xz(k));
      return o.reverse();
    },
  };
}
/** the widest way from one point to all others : clearance at its tightest place, and where */
function plusLarge(m, E, x, z) {
  const B = new Float32Array(m.w * m.h),
    P = new Int32Array(m.w * m.h).fill(-1),
    t = new Tas(),
    d = m.ou(x, z);
  B[d] = 1e3;
  t.push(-1e3, d);
  while (t.n) {
    const [k, i] = t.pop();
    if (-k < B[i]) continue;
    const a = i % m.w,
      b = (i / m.w) | 0;
    for (let q = 0; q < 4; q++) {
      const X = a + VOIS[q][0],
        Y = b + VOIS[q][1];
      if (X < 0 || Y < 0 || X >= m.w || Y >= m.h) continue;
      const j = Y * m.w + X;
      if (m.cout[j] === Infinity) continue;
      const l = Math.min(B[i], E[j]);
      if (l > B[j]) {
        B[j] = l;
        P[j] = l < B[i] ? j : P[i];
        t.push(-l, j);
      }
    }
  }
  return { B, P };
}
export function trajet(c, A, B, m = terrainDeMarche(c)) {
  const r = marche(m, A.x, A.z),
    t = r.tours(B.x, B.z);
  if (!Number.isFinite(t)) return { turns: null };
  const E = eloignement(m.roc, m.w, m.h, m.kx, m.kz),
    l = plusLarge(m, E, A.x, A.z),
    k = m.ou(B.x, B.z),
    q = l.P[k];
  let wades = 0;
  for (let i = k; r.V[i] >= 0; i = r.V[i]) {
    const p = r.V[i],
      a = i % m.w,
      b = (i / m.w) | 0,
      a0 = p % m.w,
      b0 = (p / m.w) | 0;
    if (!m.gue[p] && (m.gue[i] || (a !== a0 && b !== b0 && m.gue[b0 * m.w + a] && m.gue[b * m.w + a0]))) wades++;
  }
  return {
    turns: +t.toFixed(2),
    wades,
    narrowest_hex: Math.min(99, +((2 * l.B[k]) / HEX_U).toFixed(1)),
    narrowest_at: q >= 0 ? m.xz(q) : null,
    path: r.chemin(B.x, B.z),
  };
}
/** the whole kingdom : what matters at this scale, in one sweep instead of one march per pair of towns */
/** the band along the edge where the game lays a dark storm : it hid a harbour in the game on 25.12.2026. Its width is a guess from the pictures, ten to fifteen hexes, not a measure */
export const TEMPETE = 15;
function presDuBord(c, dit) {
  if (c.sc.morceau_de) return;
  for (const v of c.villes) {
    const [q, l] = c.hex(v.x, v.z),
      d = Math.max(0, Math.min(q, l, c.W - 1 - q, c.H - 1 - l));
    if (d < TEMPETE)
      dit(
        "rim",
        v.port ? 2 : 1,
        v.x,
        v.z,
        `${v.en || v.nom} stands ${d} hexes from the edge of the map: the game lays a dark storm there and may hide it. Keep a town ${TEMPETE} hexes inside`,
      );
  }
}
function voisinage(m, V, E) {
  const N = m.w * m.h;
  // the land floods from its widest places to its tightest : where two towns meet is the narrowest place between them
  const Q = 2000,
    rang = new Int32Array(N),
    nb = new Int32Array(Q + 2);
  for (let i = 0; i < N; i++) nb[(rang[i] = m.cout[i] === Infinity ? Q + 1 : Q - Math.min(Q, (E[i] * 60) | 0))]++;
  for (let i = 0, s = 0; i < Q + 2; i++) {
    const n = nb[i];
    nb[i] = s;
    s += n;
  }
  const ordre = new Int32Array(N);
  for (let i = 0; i < N; i++) ordre[nb[rang[i]]++] = i;
  const P = new Int32Array(N).fill(-1),
    taille = new Int32Array(N),
    v1 = new Map(),
    pere = (i) => {
      while (P[i] !== i) i = P[i] = P[P[i]];
      return i;
    },
    lien = V.map(() => []),
    chez = new Map();
  V.forEach((v, i) => {
    const k = m.ou(v.x, v.z);
    chez.has(k) || chez.set(k, i);
  });
  for (const i of ordre) {
    if (m.cout[i] === Infinity) break;
    P[i] = i;
    taille[i] = 1;
    if (chez.has(i)) v1.set(i, chez.get(i));
    const a = i % m.w,
      b = (i / m.w) | 0;
    for (let q = 0; q < 4; q++) {
      const X = a + VOIS[q][0],
        Y = b + VOIS[q][1];
      if (X < 0 || Y < 0 || X >= m.w || Y >= m.h || P[Y * m.w + X] < 0) continue;
      let r = pere(i),
        s = pere(Y * m.w + X);
      if (r === s) continue;
      if (taille[r] < taille[s]) [r, s] = [s, r];
      const x = v1.get(r),
        y = v1.get(s);
      if (x != null && y != null) {
        const l = (2 * E[i]) / HEX_U;
        lien[x].push([y, l, i]);
        lien[y].push([x, l, i]);
      } else if (y != null) v1.set(r, y);
      P[s] = r;
      taille[r] += taille[s];
    }
  }
  const serre = (i, j) => {
    const f = [[i, -1, 99, -1]];
    while (f.length) {
      const [k, d, l, o] = f.pop();
      if (k === j) return [l, o];
      for (const [n, q, ou] of lien[k]) if (n !== d) f.push([n, k, Math.min(l, q), q < l ? ou : o]);
    }
    return null;
  };
  return {
    lien,
    serre,
    pere,
    taille,
    v1,
    proches: (i, n = 4) =>
      V.map((b, j) => [Math.hypot(V[i].x - b.x, V[i].z - b.z), j])
        .filter((q) => q[1] !== i)
        .sort((p, q) => p[0] - q[0])
        .slice(0, n)
        .filter(([, j]) => serre(i, j)),
  };
}
function controlesRoyaume(c) {
  const m = terrainDeMarche(c),
    N = m.w * m.h,
    V = c.villes,
    al = [],
    routes = [],
    dit = (type, level, x, z, text) =>
      al.push({ type, level, x: +x.toFixed(2), z: +z.toFixed(2), hex: c.hex(x, z), text }),
    E = eloignement(m.roc, m.w, m.h, m.kx, m.kz);
  presDuBord(c, dit);
  const { lien, serre, pere, taille, v1 } = voisinage(m, V, E),
    feuille = {};
  V.forEach((a, i) => {
    enfonce(c, a, dit);
    const pr = V.map((b, j) => [Math.hypot(a.x - b.x, a.z - b.z), j])
        .filter((q) => q[1] !== i)
        .sort((p, q) => p[0] - q[0]),
      neufs = pr.slice(0, 4).filter(([, j]) => serre(i, j) && !routes.some((r) => r.i === j && r.j === i));
    if (!lien[i].length && V.length > 1) dit("unreachable", 3, a.x, a.z, `No army can reach ${a.en} by land`);
    for (const [d, j] of pr) {
      if (d > 5.5 * HEX_U) break;
      if (j > i) dit("overlap", 3, a.x, a.z, `${a.en} and ${V[j].en} share the same hexes (a town needs 19)`);
    }
    if (neufs.length) {
      const r = marche(
        m,
        a.x,
        a.z,
        neufs.map(([, j]) => V[j]),
        Infinity,
        feuille,
      );
      for (const [, j] of neufs) {
        const t = r.tours(V[j].x, V[j].z),
          [l, k] = serre(i, j);
        routes.push({
          i,
          j,
          from: a.en,
          to: V[j].en,
          turns: Number.isFinite(t) ? +t.toFixed(1) : null,
          narrowest_hex: Math.min(99, +l.toFixed(1)),
          at: k >= 0 ? m.xz(k).map((v) => +v.toFixed(1)) : null,
        });
      }
    }
  });
  alertesRegions(c, (type, niveau, x, z, texte, fix) => {
    dit(type, niveau, x, z, texte);
    if (fix) al.at(-1).fix = fix;
  });
  for (const q of [alertesPorts, alertesCotes])
    q(c, (type, niveau, x, z, texte, fix) => {
      dit(type, niveau, x, z, texte);
      al.at(-1).fix = fix;
    });
  alertesMers(c, (type, niveau, x, z, texte, fix) => {
    dit(type, niveau, x, z, texte);
    if (fix) al.at(-1).fix = fix;
  });
  coupures(c, m, dit);
  enDecor(c, al, dit);
  pontsFaibles(c, dit);
  const armies = departs(c, m, dit),
    vus = new Set();
  lien.forEach((l, i) => {
    for (const [j, w, k] of l)
      if (w < 3 && j > i && !vus.has(k)) {
        vus.add(k);
        const [x, z] = m.xz(k),
          [a, b] = [...V].sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z));
        dit(
          "narrow",
          2,
          x,
          z,
          `The way near ${a.en} and ${b.en} is only about ${Math.max(1, w).toFixed(0)} hexes wide here`,
        );
      }
  });
  const lab = new Uint8Array(N);
  for (let s = 0; s < N; s++) {
    if (m.cout[s] === Infinity) continue;
    const r = pere(s);
    if (lab[r]) continue;
    lab[r] = 1;
    if (taille[r] > 60 && !v1.has(r)) {
      const [x, z] = m.xz(r);
      if (c.classe(x, z) !== "ether")
        dit("pocket", 1, x, z, `${taille[r]} hexes of open land are cut off: no army can enter`);
    }
  }
  const o = { army: -1, unreachable: 0, overlap: 1, sunk: 1.2, wade: 1.5, ship_bridge: 1.7, narrow: 2, pocket: 3 };
  al.sort((a, b) => b.level - a.level || (o[a.type] ?? 2.5) - (o[b.type] ?? 2.5));
  return {
    warnings: al,
    armies,
    routes: routes.map(({ i, j, ...r }) => r).sort((a, b) => (a.turns ?? 99) - (b.turns ?? 99)),
    summary: {
      towns: V.length,
      mountains: [...c.inst.values()].filter((i) => i.s === "mont").length,
      rivers: c.eau.length,
    },
  };
}
const alertesPorts = (c, dit) => {
  for (const v of c.villes) {
    const m = v.port && malPose(c, v);
    if (m)
      dit(
        "port_bad",
        2,
        v.x,
        v.z,
        `${v.en || v.nom} ${m}: a harbour has 16 dry hexes and 3 of quay, two of them in the water`,
        { op: "harbour", town: v.nom, note: { title: `Set the quay of ${v.en || v.nom} again` } },
      );
  }
};
/** where a mountain has to stand for its foot to stay on the map : [x, z, how far that is] */
const dedansCarte = (c, i) => {
  const r = c.rayon(i) * 0.9,
    x = borne(i.p[0], Math.min(r, c.LX / 2), Math.max(c.LX - r, c.LX / 2)),
    z = borne(i.p[2], Math.min(r, c.LZ / 2), Math.max(c.LZ - r, c.LZ / 2));
  return [x, z, Math.hypot(x - i.p[0], z - i.p[2])];
};
export function controles(c) {
  if (c.sc.royaume) return controlesRoyaume(c);
  const m = terrainDeMarche(c),
    E = eloignement(m.roc, m.w, m.h, m.kx, m.kz),
    al = [],
    routes = [],
    dit = (type, niveau, x, z, texte) =>
      al.push({ type, level: niveau, x: +x.toFixed(2), z: +z.toFixed(2), hex: c.hex(x, z), text: texte }),
    N = m.w * m.h,
    vu = new Map(),
    bordP = (x, z, d) => x < d || z < d || x > c.LX - d || z > c.LZ - d,
    V = c.villes;
  for (const l of limites(c)) {
    dit(
      "hard_edge",
      1,
      l.x,
      l.z,
      `Meadow and rock meet with nothing in between, over ${l.hexes} hexes: soften the border`,
    );
    al.at(-1).fix = l.fix;
  }
  {
    const S = cases(c),
      avec = (type, niveau, x, z, texte, fix) => {
        dit(type, niveau, x, z, texte);
        if (fix) al.at(-1).fix = fix;
      };
    alertesRoutes(c, avec, S);
    alertesPonts(c, avec, S);
    alertesDetours(c, avec, S);
    alertesRaccords(c, dit);
    alertesRegions(c, avec);
    alertesMers(c, avec);
    alertesPorts(c, avec);
    alertesCotes(c, avec);
  }
  // towns : reach, turns, narrowest place
  const G = V.length > 40 ? voisinage(m, V, E) : null,
    dites = new Set(),
    feuille = {},
    etroit = (a, b, larg, q) => {
      if (larg < 3 && q >= 0 && !vu.has(q)) {
        vu.set(q, 1);
        const [x, z] = m.xz(q);
        if (![...vu.keys()].some((k2) => k2 !== q && Math.hypot(m.xz(k2)[0] - x, m.xz(k2)[1] - z) < 5))
          dit("narrow", 2, x, z, `The way from ${a.en} to ${b.en} is only ${larg.toFixed(1)} hexes wide here`);
      }
    }; // past forty towns, each one is measured to its nearest only
  V.forEach((a, i) => {
    let relie = 0,
      r;
    if (G) {
      relie = G.lien[i].length;
      const L = G.proches(i)
        .map((q) => q[1])
        .filter((j) => !dites.has(Math.min(i, j) + "," + Math.max(i, j)));
      r =
        L.length || (!relie && c.sc.morceau_de)
          ? marche(m, a.x, a.z, relie ? L.map((j) => V[j]) : undefined, Infinity, feuille)
          : null;
      for (const j of L) {
        dites.add(Math.min(i, j) + "," + Math.max(i, j));
        const b = V[j],
          t = r.tours(b.x, b.z),
          [larg, q] = G.serre(i, j),
          va = Number.isFinite(t);
        routes.push({
          from: a.en,
          to: b.en,
          turns: va ? +t.toFixed(1) : null,
          narrowest_hex: va ? Math.min(99, +larg.toFixed(1)) : null,
          at: q >= 0 ? m.xz(q).map((v) => +v.toFixed(1)) : null,
        });
        if (va) etroit(a, b, larg, q);
      }
    } else {
      r = marche(m, a.x, a.z);
      const l = plusLarge(m, E, a.x, a.z);
      V.forEach((b, j) => {
        if (i === j) return;
        const t = r.tours(b.x, b.z);
        if (Number.isFinite(t)) relie++;
        if (j > i) {
          const k = m.ou(b.x, b.z),
            q = l.P[k],
            larg = (2 * l.B[k]) / HEX_U;
          routes.push({
            from: a.en,
            to: b.en,
            turns: Number.isFinite(t) ? +t.toFixed(1) : null,
            narrowest_hex: Number.isFinite(t) ? Math.min(99, +larg.toFixed(1)) : null,
            at: q >= 0 ? m.xz(q).map((v) => +v.toFixed(1)) : null,
          });
          if (Number.isFinite(t)) etroit(a, b, larg, q);
        }
      });
    }
    const sort =
      !relie &&
      c.sc.morceau_de &&
      r.D.some((d, k) => d < Infinity && (k % m.w < 2 || k % m.w >= m.w - 2 || k < 2 * m.w || k >= N - 2 * m.w)); // in a region, the way may go through the land around it
    if (!relie && !sort && V.length > 1)
      dit("unreachable", 3, a.x, a.z, `No army can reach ${a.en}: every way is closed`);
    let lo = 1e9,
      hi = -1e9;
    for (let k = 0; k < 24; k++) {
      const y = c.haut(
        a.x + (k % 2 ? 1.4 : 0.8) * Math.cos(k * 0.2618),
        a.z + (k % 2 ? 1.4 : 0.8) * Math.sin(k * 0.2618),
      );
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    if (!enfonce(c, a, dit) && hi - lo > 0.75 && !a.unique && !a.port)
      dit(
        "uneven",
        2,
        a.x,
        a.z,
        `The ground under ${a.en} climbs ${(hi - lo).toFixed(1)} units: its houses will hang in the air`,
      );
    let pied = 99;
    for (let u = -7; u <= 7; u += 0.3)
      for (let v = -7; v <= 7; v += 0.3) {
        const d = Math.hypot(u, v);
        if (d < pied && !bordP(a.x + u, a.z + v, 0) && m.rt[m.ou(a.x + u, a.z + v)]) pied = d;
      } // the game map refuses a town no road touches ; it lets its roads wander a little beside the line, so near the limit nobody can tell before
    if (pied > (a.unique ? 7 : 2.4))
      dit("no_road", 2, a.x, a.z, `No road touches ${a.en}: the game map needs one, draw a road up to it`);
    else if (pied > 1.75 && !a.unique)
      dit("no_road", 1, a.x, a.z, `The road only brushes ${a.en}: bring it up to the houses, the game map may miss it`);
    for (const b of V.slice(i + 1))
      if (Math.hypot(a.x - b.x, a.z - b.z) < 5.5 * HEX_U)
        dit("overlap", 3, a.x, a.z, `${a.en} and ${b.en} share the same hexes (a town needs 19)`);
  });
  const sorties = new Set();
  if (c.sc.morceau_de) {
    const L = liens(c, m);
    V.forEach((v, i) => {
      if (sorties.has(L[i])) return;
      const D = marche(m, v.x, v.z).D;
      if (D.some((d, k) => d < Infinity && (k % m.w < 2 || k % m.w >= m.w - 2 || k < 2 * m.w || k >= N - 2 * m.w)))
        sorties.add(L[i]);
    });
    coupures(c, m, dit, (v) => sorties.has(L[V.indexOf(v)]));
  } else coupures(c, m, dit);
  pontsFaibles(c, dit);
  const armies = departs(c, m, dit);
  // pockets of open land no road leads to
  const lab = new Int32Array(N);
  let n = 0;
  for (let s = 0; s < N; s++) {
    if (lab[s] || m.cout[s] === Infinity) continue;
    n++;
    const p = [s];
    lab[s] = n;
    let nb = 0,
      sx = 0,
      sz = 0,
      bord = !V.length;
    while (p.length) {
      const i = p.pop(),
        a = i % m.w,
        b = (i / m.w) | 0;
      nb++;
      sx += a;
      sz += b;
      if (a < 2 || b < 2 || a > m.w - 3 || b > m.h - 3) bord = true;
      for (let q = 0; q < 4; q++) {
        const X = a + VOIS[q][0],
          Y = b + VOIS[q][1],
          j = Y * m.w + X;
        if (X >= 0 && Y >= 0 && X < m.w && Y < m.h && !lab[j]) {
          if (m.cout[j] !== Infinity) {
            lab[j] = n;
            p.push(j);
          } else if (!bord && c.val("T", ...m.xz(j)) === c.cl.mer) bord = true; /* a shore : ships land there */
        }
      }
    }
    const u2 = nb * m.kx * m.kz;
    if (!bord && u2 > 5 && !V.some((v) => lab[m.ou(v.x, v.z)] === n)) {
      const x = (sx / nb + 0.5) * m.kx,
        z = c.LZ - (sz / nb + 0.5) * m.kz;
      dit("pocket", 1, x, z, `${Math.round(u2 / (c.UX * c.UZ))} hexes of open land are walled in: nobody can enter`);
    }
  }
  // more than three roads out of one place : the game has almost no tile for it (4 crossroads on 31,257 road hexes at Creative Assembly) and draws a stump or a grey square. A small ring finds the places, then two bands around each, one a little further for the sharp crossings, count its arms : the pieces of road that leave the centre and go through the band. A winding road that brushes the ring twice stays one arm. On our first map it found the two knots the game drew badly and five it drew well : a word, not an alarm
  {
    const R = 4,
      cour = [];
    for (let q = 0; q < 48; q++) {
      const a = (q * Math.PI) / 24,
        p = [Math.round(R * Math.cos(a)), Math.round(R * Math.sin(a))];
      if (!cour.some((o) => o[0] === p[0] && o[1] === p[1])) cour.push(p);
    }
    const vus = [];
    for (let b = R + 2; b < m.h - R - 2; b++)
      for (let a = R + 2; a < m.w - R - 2; a++) {
        if (!m.rt[b * m.w + a]) continue;
        const est = ([u, v]) => m.rt[(b + v) * m.w + a + u];
        let g = 0,
          av = est(cour.at(-1));
        for (const q of cour) {
          const t = est(q);
          if (t && !av) g++;
          av = t;
        }
        if (g < 4) continue;
        const [x, z] = m.xz(b * m.w + a);
        if (V.some((v) => Math.hypot(v.x - x, v.z - z) < 2.9) || vus.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3))
          continue;
        const lie = new Set([b * m.w + a]),
          p = [b * m.w + a];
        while (p.length) {
          const k = p.pop();
          for (const [u, v] of VOIS) {
            const j = k + u + v * m.w,
              d = Math.max(Math.abs((j % m.w) - a), Math.abs(((j / m.w) | 0) - b));
            if (d <= R + 4 && m.rt[j] && !lie.has(j)) {
              lie.add(j);
              p.push(j);
            }
          }
        }
        const loin = (k) => Math.hypot((k % m.w) - a, ((k / m.w) | 0) - b),
          bras = (r) => {
            const bande = new Set([...lie].filter((k) => loin(k) > r && loin(k) < r + 3.2));
            let l = 0;
            for (const s of [...bande]) {
              if (!bande.delete(s)) continue;
              let bout = 0;
              const f = [s];
              while (f.length) {
                const k = f.pop();
                bout = Math.max(bout, loin(k));
                for (const [u, v] of VOIS) {
                  const j = k + u + v * m.w;
                  if (bande.delete(j)) f.push(j);
                }
              }
              if (bout > r + 2.4) l++;
            }
            return l;
          },
          l = Math.max(bras(2.6), bras(4.6));
        if (l > 3) {
          vus.push([x, z]);
          dit(
            "crossroads",
            1,
            x,
            z,
            `${l} roads meet in one spot: the game may leave a grey square there. Let them meet a few hexes apart`,
          );
        }
      }
  }
  // roads that stop in the middle of nowhere
  const bouts = [],
    rx = [];
  for (let k = -5; k < 5; k++) rx.push([k, -5]);
  for (let k = -5; k < 5; k++) rx.push([5, k]);
  for (let k = 5; k > -5; k--) rx.push([k, 5]);
  for (let k = 5; k > -5; k--) rx.push([-5, k]);
  for (let b = 6; b < m.h - 6; b++)
    for (let a = 6; a < m.w - 6; a++) {
      if (!m.rt[b * m.w + a]) continue;
      let g = 0,
        av = m.rt[(b + rx[39][1]) * m.w + a + rx[39][0]];
      for (const [u, v] of rx) {
        const q = m.rt[(b + v) * m.w + a + u];
        if (q && !av) g++;
        av = q;
      }
      if (g === 1) bouts.push(m.xz(b * m.w + a));
    }
  const pris = [];
  for (const [x, z] of bouts) {
    if (
      bordP(x, z, 2.6) ||
      pris.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.5) ||
      V.some((v) => Math.hypot(v.x - x, v.z - z) < (v.unique ? 7 : 3.4)) ||
      c.lieux.some((v) => Math.hypot(v.x - x, v.z - z) < 2.5)
    )
      continue;
    pris.push([x, z]);
    dit("dead_end", 2, x, z, "This road leads nowhere: take it on to a town or a landmark, or wipe off its end");
  }
  // empty land : more than 2.5 u from any tree, rock, town or water
  const pl = new Uint8Array(N),
    met = (x, z, r) => {
      const a = x / m.kx,
        b = (c.LZ - z) / m.kz,
        ra = r / m.kx,
        rb = r / m.kz;
      for (let j = Math.max(0, (b - rb) | 0); j <= Math.min(m.h - 1, b + rb); j++)
        for (let i = Math.max(0, (a - ra) | 0); i <= Math.min(m.w - 1, a + ra); i++) pl[j * m.w + i] = 1;
    };
  for (const a of c.arb) if (!a.mort) met(a.x, a.z, 0.1);
  for (const i of c.inst.values()) if (!i.fixe && !estMarque(i.m)) met(i.p[0], i.p[2], c.rayon(i) * 0.75);
  for (const r of c.eau) r.x.forEach((x, k) => met(x, r.z[k], r.demi[k]));
  const T = c.C.T;
  for (let j = 0; j < m.h; j++)
    for (let i = 0; i < m.w; i++) {
      const v = T.a[2 * j * T.w + 2 * i];
      if ([c.cl.riviere, c.cl.riviere_infranchissable, c.cl.lac, c.cl.mer].includes(v)) pl[j * m.w + i] = 1;
    }
  const F = eloignement(pl, m.w, m.h, m.kx, m.kz),
    v2 = new Uint8Array(N);
  for (let i = 0; i < N; i++) v2[i] = F[i] > 2.5;
  const F2 = eloignement(v2, m.w, m.h, m.kx, m.kz);
  let vide = 0;
  const vides = [];
  lab.fill(0);
  for (let s = 0; s < N; s++) {
    if (lab[s] || F2[s] >= 2.5 || pl[s]) continue;
    const p = [s];
    lab[s] = 1;
    let nb = 0,
      best = s;
    while (p.length) {
      const i = p.pop(),
        a = i % m.w,
        b = (i / m.w) | 0;
      nb++;
      if (F[i] > F[best]) best = i;
      for (let q = 0; q < 4; q++) {
        const X = a + VOIS[q][0],
          Y = b + VOIS[q][1],
          j = Y * m.w + X;
        if (X >= 0 && Y >= 0 && X < m.w && Y < m.h && !lab[j] && F2[j] < 2.5 && !pl[j]) {
          lab[j] = 1;
          p.push(j);
        }
      }
    }
    const u2 = nb * m.kx * m.kz;
    if (u2 > 12) {
      vide += u2;
      const [x, z] = m.xz(best);
      vides.push([u2, x, z]);
    }
  }
  vides.sort((a, b) => b[0] - a[0]);
  vides
    .slice(0, 8)
    .forEach(([u2, x, z]) =>
      dit(
        "empty",
        1,
        x,
        z,
        `Bare land: about ${Math.round(u2 / (c.UX * c.UZ))} hexes without a tree, a rock or a stream`,
      ),
    );
  // water that climbs or floats
  for (const r of c.eau) {
    let pire = 0,
      k = 0,
      haut = 0,
      kh = 0,
      y = r.y[0];
    const descend = r.y.at(-1) <= r.y[0];
    for (let i = 1; i < r.x.length; i++) {
      const d = descend ? r.y[i] - y : y - r.y[i];
      if (d > pire) {
        pire = d;
        k = i;
      }
      y = descend ? Math.min(y, r.y[i]) : Math.max(y, r.y[i]);
      if (
        i > 1 &&
        i < r.x.length - 2 &&
        !bordP(r.x[i], r.z[i], 1) &&
        !r.chutes?.some((q) => Math.hypot(q.x - r.x[i], q.z - r.z[i]) < q.demi + 0.6)
      ) {
        const g = r.y[i] - c.haut(r.x[i], r.z[i]);
        if (g > 1.1 && g > haut) {
          haut = g;
          kh = i;
        }
        if (g < -0.12 && -g > haut) {
          haut = -g;
          kh = -i;
        }
      }
    }
    if (pire > 0.15)
      dit(
        "river",
        3,
        r.x[k],
        r.z[k],
        `${r.nom} flows uphill here, by ${pire.toFixed(1)} units: lower the ground ahead of it, or pull it aside`,
      );
    if (haut)
      dit(
        "river",
        2,
        r.x[Math.abs(kh)],
        r.z[Math.abs(kh)],
        kh < 0
          ? `${r.nom} runs under the ground here: lower the ground, or pull the river aside`
          : `${r.nom} hangs ${haut.toFixed(1)} units above its bed: raise the ground under it, or pull the river aside`,
      );
  }
  // a waterfall nobody sees : behind high ground, or turned away. The camera looks north until the player turns it
  for (const r of c.eau)
    for (const q of r.chutes || []) {
      const y = (q.y + q.bas) / 2,
        x = q.x + q.dx * 0.3,
        z = q.z + q.dz * 0.3,
        n = /^(new )?river$/i.test(r.nom || "river") ? "This waterfall" : `The waterfall of ${r.nom}`;
      if (cachee(c, x, y, z, sommets(c, x, z), 0.05))
        dit(
          "fall_hidden",
          2,
          q.x,
          q.z,
          `${n} is hidden from the player by the high ground south of it: lower that ground, or move the waterfall`,
        );
      else if (q.dz > 0.5)
        dit(
          "fall_hidden",
          1,
          q.x,
          q.z,
          `${n} falls away from the player, who sees it from behind: a stream that comes down towards the south shows it best`,
        );
    }
  // steep roads, buried roads, repeated peaks
  const R = c.C.R,
    raid = [];
  for (let j = 4; j < R.h - 4; j += 3)
    for (let i = 4; i < R.w - 4; i += 3)
      if (R.a[j * R.w + i]) {
        const x = ((i + 0.5) * c.LX) / R.w,
          z = c.LZ - ((j + 0.5) * c.LZ) / R.h;
        if (V.some((v) => Math.hypot(v.x - x, v.z - z) < (v.unique ? 8 : 2.5))) continue;
        const g = Math.hypot(c.haut(x + 0.5, z) - c.haut(x - 0.5, z), c.haut(x, z + 0.5) - c.haut(x, z - 0.5));
        if (
          g > 0.85 &&
          ![c.cl.riviere, c.cl.riviere_infranchissable].includes(c.val("T", x, z)) &&
          !raid.some((p) => Math.hypot(p[0] - x, p[1] - z) < 4) &&
          !c.eau.some((r) => r.x.some((X, k) => Math.hypot(X - x, r.z[k] - z) < r.demi[k] + 1.2))
        ) {
          raid.push([x, z]);
          dit("steep", 1, x, z, `The road is very steep here (${Math.round(Math.atan(g) * 57.3)} degrees)`);
        }
      }
  // a rock lying across the road : the army would march through the stone
  const cail = [];
  for (const i of c.inst.values()) {
    if (i.fixe || i.s !== "objet" || !/rock/.test(i.m) || /bridge|cliff/.test(i.m) || estMarque(i.m)) continue;
    const r = c.rayon(i) * 0.6,
      [x, , z] = i.p;
    if (r < 0.22 || V.some((v) => Math.hypot(v.x - x, v.z - z) < 2.5)) continue;
    let n = 0,
      k = 0;
    for (let b = -4; b <= 4; b++)
      for (let a = -4; a <= 4; a++) {
        const X = x + (a / 4) * r,
          Z = z + (b / 4) * r;
        if (a * a + b * b <= 16 && X > 0 && Z > 0 && X < c.LX && Z < c.LZ) {
          k++;
          if (c.val("R", X, Z)) n++;
        }
      }
    if (n > k * 0.25 && !cail.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2)) {
      cail.push([x, z]);
      dit("rock_road", 2, x, z, "A rock lies across the road here: move it or take the road round it");
    }
  }
  // twin peaks : one warning a peak. Its turn keeps it clear of all its twins as they stand, and of those that the other warnings would turn, so that one repair never makes another
  const M = [...c.inst.values()].filter((i) => i.s === "mont");
  let rep = 0;
  {
    const lac = (i) => (Math.atan2(-i.M[2], i.M[0]) * 180) / Math.PI,
      ecart = (p, q) => Math.abs(((((p - q) % 360) + 540) % 360) - 180),
      prevu = new Map();
    let dits = 0;
    for (let i = 0; i < M.length; i++) {
      const a = M[i],
        V = M.filter((b) => b !== a && b.m === a.m && Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]) < 14);
      if (V.some((b) => ecart(lac(a), lac(b)) < 25)) rep++;
      if (dits > 39 || a.t?.lock || !V.some((b) => (!prevu.has(b) || b.t?.lock) && ecart(lac(a), lac(b)) < 25))
        continue;
      const la = V.map(lac),
        eux = V.filter((b) => prevu.has(b)).map((b) => prevu.get(b));
      let m = null;
      for (let t = 40; t < 360; t += 10) {
        const e = Math.min(...la.map((q) => ecart(lac(a) + t, q))),
          f = Math.min(180, ...eux.map((q) => ecart(lac(a) + t, q))),
          n = (e >= 25) * 1e4 + (f >= 25) * 1e3 + Math.min(e, f, 60);
        if (!m || n > m.n + 0.001) m = { n, t, e };
      }
      dits++;
      dit(
        "repeated",
        1,
        a.p[0],
        a.p[2],
        "Two identical peaks stand side by side: turn this one, or put another mountain in its place",
      );
      if (m.e >= 25) {
        prevu.set(a, lac(a) + m.t);
        al.at(-1).fix = { op: "move", follow: true, target: a.id, turn: m.t, note: { title: "Turned a twin peak" } };
      }
    }
  }
  for (let i = al.length; i--;)
    if (
      al[i].type === "unlinked" &&
      al.some((q) => q.type === "no_road" && q.level === 2 && q.x === al[i].x && q.z === al[i].z)
    )
      al.splice(i, 1); // said once is enough
  // past the edge there is no ground for a mountain to lie on : its foot hangs in the air
  {
    const L = [];
    for (const i of c.inst.values())
      if (i.s === "mont" && !i.fixe) {
        const [x, z, d] = dedansCarte(c, i);
        if (d > 0.15) L.push([d, i, x, z]);
      }
    L.sort((p, q) => q[0] - p[0]);
    for (const [d, i, x, z] of L.slice(0, 1)) {
      dit(
        "off_edge",
        1,
        borne(i.p[0], 0.5, c.LX - 0.5),
        borne(i.p[2], 0.5, c.LZ - 0.5),
        `${L.length > 1 ? `${L.length} mountains go past the edge of the map, this one the furthest, by` : "A mountain goes past the edge of the map by"} ${Math.max(1, Math.round(d / HEX_U))} ${Math.round(d / HEX_U) > 1 ? "hexes" : "hex"}: there is no ground there, its foot would hang in the air`,
      );
      {
        const T = L.filter((q) => !q[1].t?.lock).map((q) => q[1].id);
        if (T.length)
          al.at(-1).fix = {
            op: "move",
            inside: true,
            targets: T,
            note: {
              title:
                T.length > 1 ? `Brought ${T.length} mountains back on the map` : "Brought a mountain back on the map",
            },
          };
      }
    }
  }
  enDecor(c, al, dit);
  sansAllure(c, dit);
  presDuBord(c, dit);
  croquis(c, al, dit);
  const ordre = {
    sketch: 1.05,
    rim: 1.18,
    stand_in: 9.5,
    scenery: 0.5,
    port_bad: 1.15,
    sunk: 1.17,
    river_join: 2.1,
    bridge_long: 2.75,
    peak_road: 4.4,
    off_edge: 4.5,
    tree_slope: 6.5,
    landing_none: 1.16,
    land_alone: 6.3,
    coast_point: 2.32,
    landing_shut: 2.3,
    landing_gate: 2.95,
    coast_bare: 2.97,
    unlinked: 2.85,
    region_town: 1.2,
    sea_bare: 6.05,
    sea_coasts: 6.25,
    capital_small: 6.35,
    region_split: 2.95,
    region_bare: 2.96,
    province_split: 2.97,
    region_alone: 6.1,
    region_small: 6.2,
    province_big: 6.3,
    region_straight: 6.4,
    army: -1,
    unreachable: 0,
    overlap: 1,
    river: 2,
    wade: 2.5,
    ship_bridge: 2.7,
    no_road: 2.8,
    fall_hidden: 2.9,
    narrow: 3,
    uneven: 4,
    rock_road: 4.5,
    crossroads: 4.7,
    dead_end: 5,
    road_wet: 2.65,
    bridge_off: 2.6,
    joint: 2.55,
    steep: 6,
    pocket: 7,
    empty: 8,
    repeated: 9,
  };
  al.sort((a, b) => b.level - a.level || ordre[a.type] - ordre[b.type]);
  return {
    warnings: al,
    armies,
    routes: routes.sort((a, b) => (a.turns ?? 99) - (b.turns ?? 99)),
    summary: {
      towns: V.length,
      empty_percent: +((100 * vide) / (c.LX * c.LZ)).toFixed(1),
      mountains: M.length,
      repeated_percent: +((100 * rep) / Math.max(M.length, 1)).toFixed(0),
      trees: c.arb.filter((a) => !a.mort).length,
      rivers: c.eau.length,
    },
  };
}

// ---- how an object of the game is held : see dressee
const CHAMPS = ["rot", "size", "lift", "hold", "lean", "on", "group", "lock", "fire"],
  net3 = (v) => +(+v).toFixed(4);
function porteur(c, id, i) {
  let q = c.inst.get(id),
    n = 0;
  if (!q) throw Error("The object to stand on is not on the map");
  while (q) {
    if (q === i || n++ > 20) throw Error("Two objects cannot stand on each other");
    q = q.t?.hold === "on" ? c.inst.get(q.t.on) : null;
  }
}
function tenue(op, t0, s) {
  const t = { ...t0 },
    trois = (v, d, n) => {
      const a = Array.isArray(v) ? v : [d[0], d[1], d[2]].map((q, k) => (n === "rot" ? (k === 1 ? v : q) : v));
      if (a.length !== 3 || !a.every(Number.isFinite)) throw Error(`"${n}" wants three numbers`);
      return a.map(net3);
    };
  if (op.rot !== undefined) t.rot = trois(op.rot, t.rot, "rot");
  if (op.size !== undefined) {
    t.size = trois(op.size, [1, 1, 1], "size");
    if (t.size.some((v) => v < 0.01 || v > 40)) throw Error("An object is between 1 % and 40 times its own size");
  }
  if (op.lift !== undefined) {
    if (!Number.isFinite(op.lift) || Math.abs(op.lift) > 60) throw Error("It cannot go that high, nor that deep");
    t.lift = net3(op.lift);
  }
  if (op.hold !== undefined) {
    if (!["ground", "fixed", "on"].includes(op.hold))
      throw Error("An object holds to the ground, to its height or to another object");
    t.hold = op.hold;
  }
  if (op.on !== undefined) t.on = op.on;
  if (t.hold !== "on") delete t.on;
  else if (!t.on) throw Error("Say which object it stands on");
  if (op.lean !== undefined) t.lean = borne(+op.lean || 0, 0, 1);
  if (!t.lean) delete t.lean;
  for (const k of ["group", "lock", "fire"])
    if (op[k] !== undefined) {
      if (op[k]) t[k] = op[k];
      else delete t[k];
    }
  if (s === "mont") {
    if (t.hold !== "ground")
      throw Error("A mountain is laid over the ground: it can be turned, resized, raised or sunk, not hung");
    t.rot = [0, t.rot[1], 0];
    delete t.lean;
  }
  return t;
}
/** its matrix and its height, from how it is held. The height is kept from the ground of the first day, like every object */
function assied(c, i) {
  const { rot, size, lift, hold } = i.t;
  i.M = dressee(rot, size);
  i.p[1] =
    i.s === "mont"
      ? lift
      : hold === "ground"
        ? c.lire(c.H0, i.p[0], i.p[2]) + lift
        : c.yDe(i) - c.ecart(i.p[0], i.p[2]);
  return i;
}
/** how any object is held, in those words, even one placed before they existed */
export const tenueDe = (c, i) =>
  i.t || { ...couchee(i.M), lift: net3(i.s === "mont" ? i.p[1] : c.yDe(i) - c.haut(i.p[0], i.p[2])), hold: "ground" };
function redresseObjet(c, i, op) {
  const t0 = tenueDe(c, i);
  if (op.on) porteur(c, op.on, i);
  const t = tenue(op, t0, i.s);
  if (op.turn) t.rot = [t.rot[0], net3(t.rot[1] + op.turn), t.rot[2]];
  if (op.grow) t.size = t.size.map((v) => net3(v * op.grow));
  const x = op.x ?? i.p[0],
    z = op.z ?? i.p[2],
    n = { ...i, t, p: [x, 0, z] };
  c.garde(i.id);
  c.inst.set(i.id, n);
  assied(c, n);
  // what stands on it comes along, turned with it
  const a = ((t.rot[1] - t0.rot[1]) * Math.PI) / 180,
    C = Math.cos(a),
    S = Math.sin(a),
    k = Math.cbrt(Math.abs((t.size[0] * t.size[1] * t.size[2]) / (t0.size[0] * t0.size[1] * t0.size[2])));
  for (const q of [...c.inst.values()])
    if (q.t?.hold === "on" && q.t.on === i.id) {
      const dx = (q.p[0] - i.p[0]) * k,
        dz = (q.p[2] - i.p[2]) * k;
      redresseObjet(c, q, {
        x: x + dx * C + dz * S,
        z: z - dx * S + dz * C,
        turn: (a * 180) / Math.PI,
        lift: q.t.lift * k,
      });
    }
  if (i.s === "mont") {
    rouvre(c, [i]);
    c.disque("T", x, z, c.rayon(n) * 0.7, (k, d, X, Z) => {
      if (!c.val("R", X, Z) && !eaux(c).includes(c.C.T.a[k])) c.C.T.a[k] = c.cl.infranchissable;
    });
  }
}
/** several objects as one : { targets, dx, dz, turn, grow, raise, group, lock }. They turn and grow round their middle, each keeps its own way of holding */
function ensemble(c, op) {
  const T = new Set(op.targets),
    L = [...T].map((id) => c.inst.get(id)).filter((i) => i && !i.fixe && !i.ville);
  if (!L.length) throw Error("Nothing to move under these names");
  if (op.lock !== false && L.some((i) => i.t?.lock)) throw Error("One of them is locked: unlock it first");
  const n = L.length,
    X = L.reduce((s, i) => s + i.p[0], 0) / n,
    Z = L.reduce((s, i) => s + i.p[2], 0) / n,
    a = ((op.turn || 0) * Math.PI) / 180,
    C = Math.cos(a),
    S = Math.sin(a),
    k = op.grow || 1,
    bouge = op.dx || op.dz || op.turn || op.grow;
  for (const i of L) {
    const porte = i.t?.hold === "on" && T.has(i.t.on),
      q = {};
    if (bouge && !porte) {
      const dx = (i.p[0] - X) * k,
        dz = (i.p[2] - Z) * k;
      q.x = net3(X + (op.dx || 0) + dx * C + dz * S);
      q.z = net3(Z + (op.dz || 0) - dx * S + dz * C);
      if (q.x < 0 || q.z < 0 || q.x > c.LX || q.z > c.LZ) throw Error("One of them would fall off the map");
      if (op.turn) q.turn = op.turn;
      if (op.grow) q.grow = op.grow;
    }
    if (porte && op.grow) q.grow = op.grow;
    if (op.raise && !porte)
      q.lift = net3((i.t ? i.t.lift : i.s === "mont" ? i.p[1] : c.yDe(i) - c.haut(i.p[0], i.p[2])) + op.raise);
    for (const f of ["group", "lock", "fire"]) if (op[f] !== undefined) q[f] = op[f];
    if (Object.keys(q).length) redresseObjet(c, c.inst.get(i.id), q);
  } // what stands on one of them may have come along already
}
