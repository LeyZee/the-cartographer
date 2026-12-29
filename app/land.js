// land.js - a whole piece of land goes elsewhere, turned if one likes : its relief, grounds, woods, towns, roads, rivers, lakes, regions and armies go with it. One gesture, one undo.
// Where it was, the ground closes from its own surroundings : the sea comes back around an island, a field closes between its neighbours.
// Without a turn the move falls on the hexes, so that every hex keeps what it holds. With a turn, each layer is read again at the middle of its cells.
import { borne, bruit, lisse } from "./noyau.js";
import { caseP, lieuP } from "./regions.js";

const net = (v) => +(+v).toFixed(4),
  phrase = (L) => {
    const l = [...new Set(L)];
    return l.length < 2 ? l[0] : l.slice(0, 4).join(", ") + (l.length > 4 ? ` and ${l.length - 4} more` : "");
  };
export const MARGE = 1.9; // how far a town stands from the outline, at least, in u : its 19 hexes and a little ground
/** the outline drawn by hand, without its double points */
export const contour = (P) => {
  const o = P.map((p) => [+p[0], +p[1]]).filter(
    (p, i, l) => !i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 0.05,
  );
  while (o.length > 3 && Math.hypot(o[0][0] - o.at(-1)[0], o[0][1] - o.at(-1)[1]) < 0.05) o.pop();
  return o;
};
const boite = (P) => [
  Math.min(...P.map((p) => p[0])),
  Math.min(...P.map((p) => p[1])),
  Math.max(...P.map((p) => p[0])),
  Math.max(...P.map((p) => p[1])),
];
/** is this place inside the outline ? */
export const dedans = (P, x, z) => {
  let d = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, az] = P[i],
      [bx, bz] = P[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) d = !d;
  }
  return d;
};
/** how far it is from the outline */
export const auBord = (P, x, z) => {
  let m = 1e9;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, az] = P[i],
      ux = P[j][0] - ax,
      uz = P[j][1] - az,
      t = borne(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1e-9), 0, 1),
      d = (x - ax - t * ux) ** 2 + (z - az - t * uz) ** 2;
    if (d < m) m = d;
  }
  return Math.sqrt(m);
};
/** the move itself, there and back. Without a turn it is brought to the nearest whole number of hexes */
export function voyage(c, op) {
  const P = contour(op.zone || []);
  if (P.length < 3) throw Error("Draw a line around the land to move first");
  const [x0, z0, x1, z1] = boite(P),
    X = (x0 + x1) / 2,
    Z = (z0 + z1) / 2,
    turn = (((+op.turn || 0) % 360) + 360) % 360,
    a = (turn * Math.PI) / 180,
    C = Math.cos(a),
    S = Math.sin(a);
  let dx = +op.dx || 0,
    dz = +op.dz || 0;
  const q = Math.round(dx / c.UX),
    r = Math.round(dz / c.UZ - q / 2);
  if (!turn) {
    dx = q * c.UX;
    dz = (r + q / 2) * c.UZ;
  }
  const va = (x, z) => [X + dx + (x - X) * C + (z - Z) * S, Z + dz - (x - X) * S + (z - Z) * C],
    vient = (x, z) => [X + (x - X - dx) * C - (z - Z - dz) * S, Z + (x - X - dx) * S + (z - Z - dz) * C];
  return { P, Q: P.map((p) => va(...p)), va, vient, turn, a, dx, dz, q, r, milieu: [X, Z] };
}

/** what may not be cut, nor covered : said before anything moves. Throws the reason, or gives what the move needs */
export function gardes(c, op) {
  const V = voyage(c, op),
    { P, Q, vient, turn } = V,
    e = c.cl;
  if (!turn && !V.dx && !V.dz) throw Error("The land would stay where it is: move it by one hex at least");
  if (Q.some(([x, z]) => x < 0 || z < 0 || x > c.LX || z > c.LZ))
    throw Error("The land would go past the edge of the map: move it less far, or make the map larger first");
  const [px0, pz0, px1, pz1] = boite(P),
    [qx0, qz0, qx1, qz1] = boite(Q),
    pris = (x, z) => x >= px0 && x <= px1 && z >= pz0 && z <= pz1 && dedans(P, x, z),
    pose = (x, z) => {
      if (x < qx0 || x > qx1 || z < qz0 || z > qz1) return null;
      const u = vient(x, z);
      return dedans(P, ...u) ? u : null;
    },
    lits = new Set([e.riviere, e.riviere_infranchissable, e.fleuve_navigable]),
    eaux = new Set([...lits, e.lac, e.mer]),
    nomDe = (v) => v.en || v.nom;

  // ---- what may not be cut, nor covered : said before anything moves
  const partent = c.villes.filter((v) => pris(v.x, v.z)),
    serrees = c.villes.filter((v) => auBord(P, v.x, v.z) < MARGE && (pris(v.x, v.z) || !partent.includes(v)));
  if (serrees.length)
    throw Error(
      `The outline runs through ${phrase(serrees.map(nomDe))}: draw it further out, so that the whole town goes or the whole town stays`,
    );
  const dessous = c.villes.filter((v) => !partent.includes(v) && (pose(v.x, v.z) || auBord(Q, v.x, v.z) < MARGE));
  if (dessous.length)
    throw Error(`${phrase(dessous.map(nomDe))} would be covered: move the land further away, or the town first`);
  const cours = new Map();
  for (const r of c.eau) {
    const n = r.x.filter((x, i) => pris(x, r.z[i])).length;
    if (n === r.x.length) cours.set(r.id, 1);
    else if (n) {
      // a river may leave the outline by the open sea it runs into
      if (r.x.every((x, i) => pris(x, r.z[i]) || c.val("T", x, r.z[i]) === e.mer)) cours.set(r.id, 1);
      else throw Error(`The river ${r.nom} would be cut in two: draw the line around all of it, or leave it out`);
    } else if (r.x.some((x, i) => pose(x, r.z[i]) && c.val("T", x, r.z[i]) !== e.mer))
      throw Error(`The river ${r.nom} would be covered: move the land further away, or take the river off first`);
  }
  const cT = c.C.T,
    kx = cT.w / c.LX,
    kz = cT.h / c.LZ,
    xT = (i) => ((i % cT.w) + 0.5) / kx,
    zT = (i) => c.LZ - (((i / cT.w) | 0) + 0.5) / kz,
    iT = (x, z) => borne(((c.LZ - z) * kz) | 0, 0, cT.h - 1) * cT.w + borne((x * kx) | 0, 0, cT.w - 1);
  const lacs = new Map();
  for (const l of c.lacs) {
    if (l.mer) continue;
    let d = 0,
      n = 0;
    for (const i of l.s) {
      n++;
      if (pris(xT(i), zT(i))) d++;
    }
    if (d === n && n) lacs.set(l.id, 1);
    else if (d)
      throw Error(`${l.nom || "A lake"} would be cut in two: draw the line around all of it, or leave it out`);
  }

  // a lake that came with the map is no list of cells : it is found by the ground class, on the line and under the piece
  for (let i = 0; i < P.length; i++) {
    const p = P[i],
      q = P[(i + 1) % P.length],
      n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) * 5) || 1;
    for (let k = 0; k < n; k++) {
      const x = p[0] + ((q[0] - p[0]) * k) / n,
        z = p[1] + ((q[1] - p[1]) * k) / n;
      if (x > 0 && z > 0 && x < c.LX && z < c.LZ && c.val("T", x, z) === e.lac)
        throw Error("A lake would be cut in two: draw the line around all of it, or leave it out");
    }
  }
  for (const i of c.inst.values())
    if (i.fixe && i.s === "eau" && !pris(i.p[0], i.p[2]) && pose(i.p[0], i.p[2]))
      throw Error("A lake would be covered: move the land further away");
  return { ...V, pris, pose, eaux, partent, cours, lacs, iT, nomDe };
}
/** why the land cannot go there, or null */
export const empeche = (c, op) => {
  try {
    gardes(c, op);
    return null;
  } catch (e) {
    return e.message;
  }
};

/** { zone : the outline, dx, dz, turn : degrees, fade : hexes over which the edge melts into the ground of arrival } */
export function deplaceTerre(c, op, { assied }) {
  const { P, Q, va, vient, turn, a, pris, pose, eaux, partent, cours, lacs, iT, nomDe } = gardes(c, op),
    e = c.cl,
    fondu = borne(op.fade ?? 2.5, 0.2, 12) * c.UX,
    [px0, pz0, px1, pz1] = boite(P),
    [qx0, qz0, qx1, qz1] = boite(Q),
    cT = c.C.T,
    kx = cT.w / c.LX,
    kz = cT.h / c.LZ;

  // ---- a picture of everything, as it was. The gesture reads there, and writes on the map
  const A = {},
    fen = (k, [x0, z0, x1, z1], m) => {
      const { w, h } = c.C[k];
      return [
        Math.max(0, Math.floor(((x0 - m) / c.LX) * w)),
        Math.max(0, Math.floor(((c.LZ - z1 - m) / c.LZ) * h)),
        Math.min(w, Math.ceil(((x1 + m) / c.LX) * w) + 1),
        Math.min(h, Math.ceil(((c.LZ - z0 + m) / c.LZ) * h) + 1),
      ];
    };
  for (const k in c.C) A[k] = c.C[k].a.slice();
  const avant = (k, x, z) => {
      const { w, h } = c.C[k];
      return A[k][borne((((c.LZ - z) / c.LZ) * h) | 0, 0, h - 1) * w + borne(((x / c.LX) * w) | 0, 0, w - 1)];
    },
    haut0 = (x, z) => c.lire(A.H, x, z),
    merDe = (x, z) => c.lacs.find((l) => l.mer && l.s.has(iT(x, z)));

  // ---- the ground around the hole, sampled just outside the line
  const T0 = [];
  {
    const L = P.reduce(
        (s, p, i) => s + Math.hypot(p[0] - P[(i + 1) % P.length][0], p[1] - P[(i + 1) % P.length][1]),
        0,
      ),
      pas = Math.max(0.6, L / 420);
    let r = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i],
        q = P[(i + 1) % P.length],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      for (; r < l; r += pas) {
        const t = r / l,
          x = p[0] + (q[0] - p[0]) * t,
          z = p[1] + (q[1] - p[1]) * t,
          nx = (q[1] - p[1]) / l,
          nz = (p[0] - q[0]) / l;
        for (const s of [1, -1]) {
          const X = x + nx * 0.45 * s,
            Z = z + nz * 0.45 * s;
          if (X > 0 && Z > 0 && X < c.LX && Z < c.LZ && !pris(X, Z)) {
            const v = avant("T", X, Z);
            T0.push({ x: X, z: Z, h: haut0(X, Z), mer: v === e.mer, eau: eaux.has(v), t: v });
            break;
          }
        }
      }
      r -= l;
    }
  }
  if (!T0.length) throw Error("The line runs along the edge of the map on every side: leave some ground around it");
  const secs = T0.filter((q) => !q.eau),
    mers = T0.filter((q) => q.mer),
    lac = mers.length ? merDe(mers[0].x, mers[0].z) : null,
    niveau = lac?.y ?? 0,
    niveauDe = (x, z) => merDe(x, z)?.y ?? niveau,
    OUVERTS = new Set([e.plaine, e.prairie, e.collines, e.bois, e.foret_dense, e.marais]);
  /** the height that closes the hole : the ground around it, each part of the line pulling by its nearness */
  const pesee = (x, z) => {
      let s = 0,
        n = 0;
      for (const q of T0) {
        const d = 1 / ((q.x - x) ** 2 + (q.z - z) ** 2 + 0.05) ** 1.25;
        s += q.h * d;
        n += d;
      }
      return s / n;
    },
    // it is a soft surface : worked out every half unit, and read in between
    GR = 0.5,
    gw = Math.ceil((px1 - px0) / GR) + 2,
    grille = new Float64Array(gw * (Math.ceil((pz1 - pz0) / GR) + 2)).fill(NaN),
    noeud = (i, j) => {
      const k = j * gw + i;
      return Number.isNaN(grille[k]) ? (grille[k] = pesee(px0 + i * GR, pz0 + j * GR)) : grille[k];
    },
    ferme = (x, z) => {
      const u = Math.max(0, (x - px0) / GR),
        v = Math.max(0, (z - pz0) / GR),
        i = u | 0,
        j = v | 0,
        f = u - i,
        g = v - j;
      return (
        (noeud(i, j) * (1 - f) + noeud(i + 1, j) * f) * (1 - g) +
        (noeud(i, j + 1) * (1 - f) + noeud(i + 1, j + 1) * f) * g
      );
    },
    proche = (L, x, z) => {
      let m = 1e9,
        o = null;
      for (const q of L) {
        const d = (q.x - x) ** 2 + (q.z - z) ** 2;
        if (d < m) {
          m = d;
          o = q;
        }
      }
      return o;
    },
    // which neighbour each cell of the hole takes after, once for every layer
    [tx0, ty0, tx1, ty1] = fen("T", [px0, pz0, px1, pz1], 0.3),
    tw = tx1 - tx0,
    modele = new Array(tw * (ty1 - ty0)),
    comme = (x, z) => {
      const X = x + 0.9 * bruit(x / 1.7, z / 1.7, 51),
        Z = z + 0.9 * bruit(x / 1.7, z / 1.7, 52),
        i = borne((x * kx) | 0, tx0, tx1 - 1) - tx0,
        j = borne(((c.LZ - z) * kz) | 0, ty0, ty1 - 1) - ty0,
        k = j * tw + i;
      if (modele[k]) return modele[k];
      const h = ferme(x, z),
        m = mers.length && (!secs.length || h < niveau - 0.02);
      return (modele[k] = { mer: m, de: proche(m ? mers : secs.length ? secs : T0, X, Z), h });
    };
  /** the land rises or sinks to its new neighbours when it leaves dry ground for dry ground ; by the sea it keeps its height */
  const med = (L) => [...L].sort((p, q) => p - q)[L.length >> 1],
    autour = Q.filter(([x, z]) => avant("T", x, z) !== e.mer).map((p) => haut0(...p)),
    leve =
      secs.length > T0.length * 0.5 && autour.length > Q.length * 0.5
        ? net(med(autour) - med(secs.map((q) => q.h)))
        : 0;

  // ---- how much of the piece shows at a place of arrival : all of it inside, nothing at the line. Its own sea does not go onto dry land
  const rive = new Float32Array(cT.w * cT.h);
  {
    // distance to the open sea inside the piece, by two passes : a shore laid on land melts like the line itself
    const [x0, y0, x1, y1] = fen("T", [px0, pz0, px1, pz1], 0.5),
      ux = 1 / kx,
      uz = 1 / kz,
      ud = Math.hypot(ux, uz);
    rive.fill(1e6);
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) if (A.T[j * cT.w + i] === e.mer) rive[j * cT.w + i] = 0;
    const lit = (i, j, d) => (i < x0 || j < y0 || i >= x1 || j >= y1 ? 1e6 : rive[j * cT.w + i] + d);
    for (let j = y0; j < y1; j++)
      for (let i = x0; i < x1; i++) {
        const k = j * cT.w + i;
        rive[k] = Math.min(rive[k], lit(i - 1, j, ux), lit(i, j - 1, uz), lit(i - 1, j - 1, ud), lit(i + 1, j - 1, ud));
      }
    for (let j = y1 - 1; j >= y0; j--)
      for (let i = x1 - 1; i >= x0; i--) {
        const k = j * cT.w + i;
        rive[k] = Math.min(rive[k], lit(i + 1, j, ux), lit(i, j + 1, uz), lit(i + 1, j + 1, ud), lit(i - 1, j + 1, ud));
      }
  }
  /** what lies there once the hole is closed */
  const fini = new Uint8Array(cT.w * cT.h);
  const laT = (x, z) => (pris(x, z) ? (comme(x, z).mer ? e.mer : e.plaine) : avant("T", x, z)),
    /** at the line, the land that was cut goes down to its new sea by a ragged shore, never by a wall */
    noie = (u, x, z) => {
      if (laT(x, z) !== e.mer || eaux.has(avant("T", ...u))) return false;
      const d = auBord(P, ...u);
      if (d > fondu * 1.6) return false;
      return d < fondu * (0.55 + 0.4 * bruit(u[0] / 1.9, u[1] / 1.9, 54) + 0.2 * bruit(u[0] / 0.7, u[1] / 0.7, 55));
    },
    /** what the piece leaves as it finds it, asked once for each cell */
    reste = (u, x, z) => {
      const k = iT(x, z);
      if (!fini[k]) fini[k] = (avant("T", ...u) === e.mer ? laT(x, z) !== e.mer : noie(u, x, z)) ? 2 : 1;
      return fini[k] === 2;
    };

  const chaque = (k, B, m, f) => {
    const b = c.touche(k, ...fen(k, B, m));
    if (!b) return;
    const { w, h, a } = c.C[k];
    for (let j = b[1]; j < b[3]; j++) {
      const z = c.LZ - ((j + 0.5) / h) * c.LZ;
      for (let i = b[0]; i < b[2]; i++) {
        const x = ((i + 0.5) / w) * c.LX;
        f(a, j * w + i, x, z);
      }
    }
  };
  const BP = [px0, pz0, px1, pz1],
    BQ = [qx0, qz0, qx1, qz1],
    S_ = new Map();
  // ---- first the hole closes
  chaque("H", BP, 0, (a, i, x, z) => {
    if (!pris(x, z)) return;
    const q = comme(x, z),
      h = ferme(x, z) + (q.mer ? 0 : 0.05 * bruit(x / 1.4, z / 1.4, 53));
    a[i] = q.mer ? Math.min(h, niveau - 0.12) : mers.length ? Math.max(h, niveau + 0.04) : h;
  });
  for (const k in c.C) {
    if (k === "H") continue;
    if (k === "P" || k === "B" || c.C[k].hex) {
      // one value a hex : at its middle, odd columns half a hex to the north
      const b = c.touche(k, ...fen(k, BP, 1)),
        { w, a } = c.C[k];
      if (b)
        for (let j = b[1]; j < b[3]; j++)
          for (let i = b[0]; i < b[2]; i++) {
            const [x, z] = lieuP(c, j * w + i);
            if (pris(x, z)) a[j * w + i] = k === "P" ? avant2(c, A.P, comme(x, z).de) : 0;
          }
      continue;
    }
    chaque(k, BP, 0, (a, i, x, z) => {
      if (!pris(x, z)) return;
      const q = comme(x, z);
      if (k === "R") a[i] = 0;
      else if (k === "T") {
        a[i] = q.mer ? e.mer : OUVERTS.has(q.de.t) ? q.de.t : e.plaine;
        S_.set(i, q.mer ? lac : null);
      } else a[i] = avant(k, q.de.x, q.de.z);
    });
  }
  // ---- then the land comes down
  const Hs = c.C.H.a.slice(),
    laH = (x, z) => c.lire(Hs, x, z);
  chaque("H", BQ, 0, (a, i, x, z) => {
    const u = pose(x, z);
    if (!u) return;
    const mer = avant("T", ...u) === e.mer,
      t = laT(x, z);
    if (mer && t !== e.mer) return;
    let d = auBord(P, ...u);
    if (t !== e.mer) d = Math.min(d, rive[iT(...u)]);
    const f = lisse(d / fondu),
      h = haut0(...u) + leve,
      v = laH(x, z) * (1 - f) + h * f;
    // a cell and its height say the same thing : dry stands above the sea, wet lies under it
    if (t === e.mer && !eaux.has(avant("T", ...u)))
      a[i] = reste(u, x, z) ? Math.min(v, niveauDe(x, z) - 0.08) : Math.max(v, niveauDe(x, z) + 0.05);
    else a[i] = v;
  });
  const bouge = [];
  for (const k in c.C) {
    if (k === "H") continue;
    if (k === "P" || k === "B" || c.C[k].hex) {
      const b = c.touche(k, ...fen(k, BQ, 1)),
        { w, a } = c.C[k];
      if (b)
        for (let j = b[1]; j < b[3]; j++)
          for (let i = b[0]; i < b[2]; i++) {
            const [x, z] = lieuP(c, j * w + i),
              u = pose(x, z);
            if (!u || reste(u, x, z)) continue;
            const v = A[k][Math.max(0, caseP(c, ...u))];
            if (k !== "P" || v) a[j * w + i] = v;
          }
      continue;
    }
    const { w, h } = c.C[k];
    chaque(k, BQ, 0, (a, i, x, z) => {
      const u = pose(x, z);
      if (!u || reste(u, x, z)) return;
      if (k === "R" && turn) {
        // a thin road read at one point a cell would break when it is turned : four are read
        const s = c.LX / w / 4,
          t = c.LZ / h / 4;
        a[i] = [
          [-s, -t],
          [s, -t],
          [-s, t],
          [s, t],
        ].some(([p, q]) => avant("R", ...vient(x + p, z + q)))
          ? 1
          : 0;
      } else a[i] = avant(k, ...u);
      if (k === "T") {
        const l = eaux.has(a[i]) ? c.lacs.find((l) => l.s.has(iT(...u))) || null : null;
        S_.set(i, l);
      }
    });
  }
  // ---- the water that is known by its cells
  if (c.lacs.length) {
    const N = new Map(c.lacs.map((l) => [l, { ...l, s: l.s.copie(), y: lacs.has(l.id) ? net(l.y + leve) : l.y }]));
    for (const [i, l] of S_) {
      for (const [v, n] of N) if (v !== l) n.s.delete(i);
      if (l) N.get(l).s.add(i);
    }
    c.lacs = [...N.values()].filter((l) => l.s.size);
  }
  // ---- rivers, roads, footpaths, places, armies
  c.eau = c.eau.map((r) => {
    if (!cours.has(r.id)) return r;
    const L = r.x.map((x, i) => va(x, r.z[i]));
    return {
      ...r,
      x: L.map((p) => net(p[0])),
      z: L.map((p) => net(p[1])),
      y: r.y.map((y) => net(y + leve)),
      ...(r.chutes
        ? {
            chutes: r.chutes.map((q) => ({
              ...deplacee(q, va, leve),
              bas: q.bas + leve,
              dx: net(q.dx * Math.cos(a) + q.dz * Math.sin(a)),
              dz: net(q.dz * Math.cos(a) - q.dx * Math.sin(a)),
            })),
          }
        : {}),
    };
  });
  let coupes = 0;
  const lignes = (L, plus) =>
    L.flatMap((r) => {
      const M = [];
      let m = null;
      for (const p of r.P) {
        const s = pris(...p) ? 1 : pose(...p) && !reste(vient(...p), ...p) ? 2 : 0;
        if (!m || m.s !== s) M.push((m = { s, P: [] }));
        m.P.push(p);
      }
      const o = M.filter((q) => q.s !== 2 && q.P.length > 1);
      if (M.length > 1) coupes++;
      return o.map((q, k) => ({
        ...r,
        id: r.id + (k ? "-" + k : ""),
        P: q.s ? q.P.map((p) => va(...p).map(net)) : q.P,
        ...(plus ? plus(r, q) : {}),
      }));
    });
  c.chemins = lignes(c.chemins);
  if (c.sentiers.length) {
    const { w, h } = c.C.S,
      ou = (i) => [(((i % w) + 0.5) / w) * c.LX, c.LZ - ((((i / w) | 0) + 0.5) / h) * c.LZ],
      la = (x, z) => borne((((c.LZ - z) / c.LZ) * h) | 0, 0, h - 1) * w + borne(((x / c.LX) * w) | 0, 0, w - 1);
    c.sentiers = lignes(c.sentiers, (r, q) => {
      const X = [],
        V = [];
      r.X.forEach((i, k) => {
        const p = ou(i);
        if (pris(...p) !== !!q.s) return;
        X.push(q.s ? la(...va(...p)) : i);
        V.push(r.V[k]);
      });
      return { X, V };
    });
  }
  const suit = (L) => L.map((q) => (pris(q.x, q.z) ? deplacee(q, va) : q));
  c.lieux = suit(c.lieux);
  c.armees = suit(c.armees);

  // ---- trees : those of the piece go, those under it fall
  const n0 = c.arb.length,
    plants = [];
  for (let i = 0; i < n0; i++) {
    const t = c.arb[i];
    if (t.mort) continue;
    if (pris(t.x, t.z)) plants.push(t);
    else {
      const u = pose(t.x, t.z);
      if (!u || reste(u, t.x, t.z)) continue;
    }
    t.mort = 1;
    c.rec.morts.push(i);
  }
  for (const t of plants) {
    const [x, z] = va(t.x, t.z);
    c.arb.push({ ...t, x: net(x), z: net(z), l: t.l + a, mort: 0 });
  }
  c.sale.arb = true;
  // ---- objects
  const O = [...c.inst.values()],
    vont = new Set(O.filter((i) => pris(i.p[0], i.p[2])).map((i) => i.id));
  let ecrases = 0;
  for (const i of O) {
    if (vont.has(i.id)) continue;
    const u = !i.fixe && pose(i.p[0], i.p[2]);
    if (u && !i.ville && !reste(u, i.p[0], i.p[2])) {
      c.ote(i.id);
      ecrases++;
    }
  }
  const cos = Math.cos(a),
    sin = Math.sin(a);
  for (const i of O) {
    if (!vont.has(i.id)) continue;
    const [x, z] = va(i.p[0], i.p[2]).map(net),
      M = i.M,
      n = {
        ...i,
        p: [
          x,
          i.fixe ? i.p[1] + leve : i.s === "mont" ? i.p[1] : i.p[1] - c.lire(c.H0, i.p[0], i.p[2]) + c.lire(c.H0, x, z),
          z,
        ],
        M: turn ? [0, 3, 6].flatMap((q) => [M[q] * cos + M[q + 2] * sin, M[q + 1], -M[q] * sin + M[q + 2] * cos]) : M,
      };
    if (i.t) {
      n.t = { ...i.t, rot: [i.t.rot[0], net((((i.t.rot[1] + turn) % 360) + 360) % 360), i.t.rot[2]] };
      if (n.t.hold === "fixed") n.t.lift = net(n.t.lift + leve);
      if (n.t.hold === "on" && !vont.has(n.t.on)) {
        n.t.hold = "ground";
        n.t.lift = 0;
        delete n.t.on;
      }
    }
    c.garde(i.id);
    c.inst.set(i.id, n);
  }
  for (const id of vont) {
    const n = c.inst.get(id);
    if (n?.t && !n.fixe && !n.ville) assied(c, n);
  }
  // ---- towns, and the quays with their three hexes of harbour
  const noms = new Set(partent.map((v) => v.nom));
  c.villes = c.villes.map((v) => {
    if (!noms.has(v.nom)) return v;
    const w = deplacee(v, va);
    if (v.port) {
      const hex = v.port.hex.map(([q, l]) => c.hex(...va(...lieuP(c, l * c.W + q))));
      if (
        new Set(hex.map(String)).size < hex.length ||
        hex.slice(0, -1).some(([q, l]) => !eaux.has(c.val("T", ...lieuP(c, l * c.W + q))))
      )
        throw Error(
          `${nomDe(v)} is a harbour: its quay would no longer touch the water there. Another place or another angle will do`,
        );
      w.port = { ...v.port, hex };
    }
    return w;
  });
  c.sale.eau = c.sale.noms = c.sale.inst = true;
  const dit = [];
  if (coupes)
    dit.push(`${coupes} road${coupes > 1 ? "s were" : " was"} cut by the outline: draw the missing stretch again`);
  if (ecrases) dit.push(`${ecrases} object${ecrases > 1 ? "s" : ""} stood where the land came down, and went away`);
  if (dit.length) c.rec.dit = [...(c.rec.dit || []), ...dit];
}
const deplacee = (q, va, leve = 0) => {
    const [x, z] = va(q.x, q.z);
    return { ...q, x: net(x), z: net(z), ...(leve && q.y != null ? { y: net(q.y + leve) } : {}) };
  },
  avant2 = (c, a, q) => {
    return a[Math.max(0, caseP(c, q.x, q.z))];
  };
