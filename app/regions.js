// regions.js - whose land it is : every hex of land belongs to one region, every region to one town, and a province holds a few of them.
// The layer P keeps one region number per hex, first row at the north, as the game's own files do. 0 : sea, lake, or land nobody holds yet.
import { DU, borne, bruit } from "./noyau.js";
const TOUR = 2.75; // in hexes : the 19 hexes of a town stay in its own region
/** the hex under a place, as a rank in the layer, or -1. On the whole kingdom the grid is drawn square, elsewhere every other column stands half a hex higher */
export const caseP = (c, x, z) => {
  const q = Math.floor(x / c.UX),
    l = Math.floor(c.H - z / c.UZ + (q & 1 && !c.sc.royaume ? 0.5 : 0));
  return q < 0 || l < 0 || q >= c.W || l >= c.H ? -1 : l * c.W + q;
};
export const lieuP = (c, k) => {
  const q = k % c.W,
    l = (k / c.W) | 0;
  return [(q + 0.5) * c.UX, (c.H - l - (c.sc.royaume ? 0.5 : q & 1 ? 0 : 0.5)) * c.UZ];
};
/** the six neighbours of a hex, those on the map */
export function autour(c, k, o = []) {
  const q = k % c.W,
    l = (k / c.W) | 0,
    d = q & 1 ? -1 : 0;
  let n = 0;
  const met = (a, b) => {
    if (a >= 0 && b >= 0 && a < c.W && b < c.H) o[n++] = b * c.W + a;
  };
  met(q, l - 1);
  met(q, l + 1);
  met(q - 1, l + d);
  met(q - 1, l + d + 1);
  met(q + 1, l + d);
  met(q + 1, l + d + 1);
  o.length = n;
  return o;
}
export const mouille = (c) => {
  const s = new Uint8Array(256);
  for (const n of ["lac", "mer", "ether"]) if (c.cl[n] != null) s[c.cl[n]] = 1;
  return s;
};
export const classeP = (c, k) => {
  const T = c.C.T,
    q = k % c.W,
    l = (k / c.W) | 0,
    m = T.w / c.W;
  return T.a[Math.min(T.h - 1, Math.round((l + (c.sc.royaume ? 0.5 : q & 1 ? 0 : 0.5)) * m)) * T.w + q * m + (m >> 1)];
};
/** the towns nobody holds : the game shows them in ruins, and so does the map */
export const enRuine = (c) =>
  new Set(
    (c.regions || [])
      .filter((r) => r.town && /^ruins?$/i.test(r.owner || ""))
      .flatMap((r) => c.villes.filter((v) => v.nom === r.town || v.en === r.town).map((v) => v.nom)),
  );
export const regionDe = (c, id) => c.regions.find((r) => r.id === id),
  regionEn = (c, x, z) => {
    const k = caseP(c, x, z);
    return k < 0 ? null : regionDe(c, c.C.P.a[k]) || null;
  };
const villeDe = (c, r) => (r.sea ? undefined : c.villes.find((v) => v.nom === r.town || v.en === r.town)),
  siege = (c, v) => {
    const o = [],
      n = 3;
    for (let a = -n; a <= n; a++)
      for (let b = -n; b <= n; b++) {
        const k = caseP(c, v.x + a * c.UX, v.z + b * c.UZ);
        if (k >= 0) {
          const [x, z] = lieuP(c, k);
          if (Math.hypot((x - v.x) / c.UX, (z - v.z) / c.UZ) < TOUR) o.push(k);
        }
      }
    return new Set(o);
  };
/** the brush : what is under it goes to one region. The ground of another town is left to it */
export function reclame(c, op, x, z) {
  const id = op.region | 0;
  if (id && !regionDe(c, id)) throw Error("There is no such region on this map");
  op.g ??= new Set(
    c.regions
      .filter((r) => r.id !== id)
      .map((r) => villeDe(c, r))
      .filter(Boolean)
      .flatMap((v) => [...siege(c, v)]),
  );
  const a = c.C.P.a,
    eau = regionDe(c, id)?.sea ? new Uint8Array(256).fill(1).fill(0, c.cl.mer, c.cl.mer + 1) : mouille(c),
    r = op.radius,
    q = Math.floor(x / c.UX),
    l = Math.floor(c.H - z / c.UZ),
    nx = Math.ceil(r / c.UX) + 1,
    nz = Math.ceil(r / c.UZ) + 1;
  const b = c.touche("P", q - nx, l - nz, q + nx + 1, l + nz + 2);
  if (!b) return;
  for (let j = b[1]; j < b[3]; j++)
    for (let i = b[0]; i < b[2]; i++) {
      const k = j * c.W + i,
        [X, Z] = lieuP(c, k);
      if (Math.hypot(X - x, Z - z) <= Math.max(r, c.UZ * 0.5) && !eau[classeP(c, k)] && !op.g.has(k)) a[k] = id;
    }
}
/** what a border would rather follow : leaving one hex for the next costs more over a river, on a mountain, up a slope and at the edge of a wood. On open ground a slight unevenness keeps it from running straight */
function prix(c) {
  const N = c.W * c.H,
    p = new Uint8Array(N),
    e = c.cl,
    dur = new Uint8Array(256);
  for (const n of ["riviere", "riviere_infranchissable", "fleuve_navigable"]) if (e[n] != null) dur[e[n]] = 34;
  for (const n of ["montagne", "infranchissable"]) if (e[n] != null) dur[e[n]] = 20;
  for (const n of ["lac", "mer", "ether"]) if (e[n] != null) dur[e[n]] = 24;
  for (const n of ["foret_dense", "foret_infranchissable", "bois_infranchissable"]) if (e[n] != null) dur[e[n]] = 3;
  for (let k = 0; k < N; k++) {
    const [x, z] = lieuP(c, k),
      g = Math.hypot(c.haut(x + 0.5, z) - c.haut(x - 0.5, z), c.haut(x, z + 0.5) - c.haut(x, z - 0.5));
    p[k] =
      4 +
      Math.round((bruit((x - DU[0]) / 2.4, (z - DU[1]) / 2.4, 71) + 1) * 1.5) +
      dur[classeP(c, k)] +
      Math.min(16, (g * 14) | 0);
  }
  return p;
}
/** shares the land among the towns : each one takes what it reaches first, so the borders fall on rivers and crests. `all` starts again from nothing, otherwise what is held stays as it is */
function pousse(c, R, a, p, large) {
  const N = c.W * c.H,
    D = new Float64Array(N).fill(Infinity),
    Q = [],
    o = new Uint16Array(N),
    v = [],
    tenu = new Uint8Array(N),
    met = (k, d, id) => {
      if (d < D[k]) {
        D[k] = d;
        o[k] = id;
        (Q[d] ||= []).push(k);
      }
    };
  if (a)
    for (let k = 0; k < N; k++)
      if (a[k] && !large.has(a[k])) {
        met(k, 0, a[k]);
        tenu[k] = 1;
      }
  for (const r of R) {
    const t = villeDe(c, r);
    if (t)
      for (const k of siege(c, t))
        if (!tenu[k]) {
          met(k, 0, r.id);
          tenu[k] = 1;
        }
  }
  for (let d = 0; d < Q.length; d++) {
    const l = Q[d];
    if (!l) continue;
    for (let i = 0; i < l.length; i++) {
      const k = l[i];
      if (D[k] !== d) continue;
      for (const j of autour(c, k, v)) met(j, d + p[j], o[k]);
    }
    Q[d] = null;
  }
  // a border grown hex by hex is ragged : where most of the neighbours are of one other land, the hex joins it
  for (let tour = 0; tour < 3; tour++) {
    const s = o.slice();
    for (let k = 0; k < N; k++) {
      if (tenu[k]) continue;
      let m = 0;
      for (const j of autour(c, k, v)) {
        if (s[j] === s[k]) continue;
        let q = 0;
        for (const i of v) if (s[i] === s[j]) q++;
        if (q >= 4) m = s[j];
      }
      if (m) o[k] = m;
    }
  }
  return o;
}
/** the pieces cut off from their region go to the neighbour that touches them most ; islands, and the piece that holds the town, stay */
function range(c) {
  c.touche("P", 0, 0, c.W, c.H);
  const a = c.C.P.a,
    v = [],
    eau = mouille(c);
  for (const g of mesureRegions(c).regions.values()) {
    const t = villeDe(c, g.r),
      chef = t && a[caseP(c, t.x, t.z)] === g.r.id ? new Set(siege(c, t)) : null,
      P = g.pieces.map((q) => {
        const l = [q.k],
          vu = new Set(l);
        for (let i = 0; i < l.length; i++)
          for (const j of autour(c, l[i], v))
            if (a[j] === g.r.id && !vu.has(j) && !eau[classeP(c, j)]) {
              vu.add(j);
              l.push(j);
            }
        return [q, l];
      }),
      tete = (chef && P.find(([, l]) => l.some((k) => chef.has(k)))) || P[0];
    for (const p of P) if (p !== tete && p[0].a && p[0].groupe !== tete[0].groupe) for (const k of p[1]) a[k] = p[0].a;
  }
}
export function partage(c, op) {
  if (op.tidy) return range(c);
  if (!c.villes.some((v) => !v.sans)) throw Error("Found a town first: a region is the land of a town");
  const N = c.W * c.H,
    a = c.C.P.a,
    eau = mouille(c);
  let n = c.regions.reduce((m, r) => Math.max(m, r.id), 0),
    R = c.regions.filter((r) => !op.all || r.sea || villeDe(c, r));
  const large = new Set(R.filter((r) => r.sea).map((r) => r.id)),
    neufs = new Set(),
    vide = !c.regions.some((r) => !r.sea);
  for (const v of c.villes)
    if (!v.sans && !R.some((r) => r.town === v.nom || r.town === v.en))
      neufs.add(n + 1) &&
        R.push({ id: ++n, name: v.en || v.nom, town: v.en || v.nom, province: "", owner: v.pays || "" });
  if (n > 65000) throw Error("Too many regions");
  c.regions = R;
  c.touche("P", 0, 0, c.W, c.H);
  if (op.all || large.size)
    for (let k = 0; k < N; k++) if (large.has(a[k]) ? classeP(c, k) !== c.cl.mer : op.all) a[k] = 0;
  const p = prix(c);
  if (!op.all && !vide && neufs.size) {
    const t = pousse(c, R, null, p, large);
    for (let k = 0; k < N; k++) if (neufs.has(t[k]) && !eau[classeP(c, k)]) a[k] = t[k];
  }
  const o = pousse(c, R, op.all ? null : a, p, large);
  for (let k = 0; k < N; k++)
    if (eau[classeP(c, k)]) {
      if (op.all && !large.has(a[k])) a[k] = 0;
    } else if (op.all || !a[k]) a[k] = o[k];
}
/** the same sharing for a map whose land nobody has shared yet : what goes to the game follows the rivers too. The map itself does not change */
export function partageSeul(c) {
  const v = Object.create(c, {
    regions: { value: [], writable: true },
    C: { value: { ...c.C, P: { ...c.C.P, a: new Uint16Array(c.C.P.a.length) } } },
    touche: { value: () => {} },
  });
  partage(v, { all: true });
  return { regions: v.regions, a: v.C.P.a };
}
/** gives regions a province, a name, an owner, the faction of the game that plays it, a climate or a colour on the game's map. A new owner without its faction forgets the old one's */
export function nomme(c, op) {
  const S = new Set(op.regions);
  if (!S.size || [...S].some((i) => !regionDe(c, i))) throw Error("There is no such region on this map");
  if (
    (op.province || op.owner || op.faction || op.climate || op.capital || op.secret || op.play) &&
    [...S].some((i) => regionDe(c, i).sea)
  )
    throw Error("A sea has a name and a colour: no province, no owner, no climate");
  if (op.name != null && S.size > 1) throw Error("A name belongs to one region");
  if (op.rgb) {
    if (S.size > 1) throw Error("A colour belongs to one region: the game tells them apart by it");
    const j = c.regions.find((r) => !S.has(r.id) && r.rgb?.join() === op.rgb.join());
    if (j) throw Error(`${j.name} already has this colour: the game tells regions apart by it`);
  }
  const P = op.capital != null && (op.province ?? regionDe(c, op.regions[0]).province);
  if (op.capital != null) {
    if (S.size > 1) throw Error("A province has one capital");
    if (op.capital && !P) throw Error("Give this region a province first: a capital leads one");
    if (op.capital && !villeDe(c, regionDe(c, op.regions[0]))) throw Error("A capital is a town: this region has none");
  }
  c.regions = c.regions.map((r) =>
    S.has(r.id)
      ? {
          ...r,
          ...(op.province != null ? { province: op.province } : {}),
          ...(op.capital != null
            ? { capital: op.capital ? 1 : undefined }
            : op.province != null && op.province !== r.province
              ? { capital: undefined }
              : {}),
          ...(op.name ? { name: op.name } : {}),
          ...(op.owner != null ? { owner: op.owner } : {}),
          ...(op.climate != null ? { climate: op.climate || undefined } : {}),
          ...(op.rgb ? { rgb: [...op.rgb] } : {}),
          ...(op.secret != null ? { secret: op.secret ? 1 : undefined } : {}),
          ...(op.play != null ? { play: op.play || undefined } : {}),
          ...(op.faction != null || (op.owner != null && op.owner !== r.owner)
            ? { faction: op.faction || undefined }
            : {}),
        }
      : op.capital && r.capital && r.province === P
        ? { ...r, capital: undefined }
        : r,
  );
}
/** one pass over the land : for each region its hexes, its pieces, its neighbours and its middle, then the straight stretches of border */
export function mesureRegions(c) {
  const N = c.W * c.H,
    a = c.C.P.a,
    eau = mouille(c),
    I = new Map(
      c.regions
        .filter((r) => !r.sea)
        .map((r) => [r.id, { r, n: 0, x: 0, z: 0, pieces: [], voisins: new Map(), enface: new Set() }]),
    ),
    nus = [],
    vu = new Uint8Array(N),
    v = [],
    terre = new Uint8Array(N),
    franc = new Uint8Array(N),
    e = c.cl,
    F = new Set([e.riviere, e.riviere_infranchissable, e.fleuve_navigable, e.montagne, e.infranchissable]);
  const mers = new Set(c.regions.filter((r) => r.sea).map((r) => r.id)),
    flot = mers.size ? new Uint8Array(N) : null,
    de = flot && new Int32Array(N).fill(-1),
    tout = [];
  for (let k = 0; k < N; k++) {
    const t = classeP(c, k);
    terre[k] = eau[t] ? 0 : 1;
    franc[k] = F.has(t) ? 1 : 0;
    if (flot && mers.has(a[k]) && [e.fleuve_navigable, e.riviere, e.riviere_infranchissable].includes(t)) {
      flot[k] = 1;
      terre[k] = 0;
    }
  }
  for (let s = 0; s < N; s++) {
    if (vu[s] || !terre[s]) continue;
    const id = a[s],
      g = I.get(id),
      rang = tout.length,
      p = [s],
      pres = new Map();
    vu[s] = 1;
    let n = 0,
      X = 0,
      Z = 0,
      mieux = s;
    while (p.length) {
      const k = p.pop();
      n++;
      if (de) de[k] = rang;
      const [x, z] = lieuP(c, k);
      X += x;
      Z += z;
      for (const j of autour(c, k, v)) {
        if (!terre[j]) continue;
        if (a[j] === id) {
          if (!vu[j]) {
            vu[j] = 1;
            p.push(j);
          }
        } else if (g && I.has(a[j])) {
          g.voisins.set(a[j], (g.voisins.get(a[j]) || 0) + 1);
          if (!I.get(a[j]).r.void) pres.set(a[j], (pres.get(a[j]) || 0) + 1);
        }
      }
    }
    const [x0, z0] = lieuP(c, mieux),
      q = {
        n,
        x: X / n,
        z: Z / n,
        x0,
        z0,
        k: s,
        a: [...pres].sort((p, q) => q[1] - p[1])[0]?.[0] || 0,
        groupe: rang,
        id,
      };
    tout.push(q);
    if (!g) {
      nus.push(q);
      continue;
    }
    g.n += n;
    g.x += X;
    g.z += Z;
    g.pieces.push(q);
  }
  if (flot) {
    // from both banks the land walks over the water, one hex at a time : where two shores meet they face each other, and the two halves of one region are one
    const tete = (i) => {
        while (tout[i].groupe !== i) i = tout[i].groupe;
        return i;
      },
      joint = (p, q) => {
        if (p === q) return;
        const A = tout[p],
          B = tout[q];
        if (A.id === B.id) {
          const x = tete(p),
            y = tete(q);
          if (x !== y) tout[Math.max(x, y)].groupe = Math.min(x, y);
        } else {
          I.get(A.id)?.enface.add(B.id);
          I.get(B.id)?.enface.add(A.id);
        }
      };
    let file = [];
    for (let k = 0; k < N; k++)
      if (flot[k])
        for (const j of autour(c, k, v))
          if (terre[j]) {
            if (de[k] < 0) {
              de[k] = de[j];
              file.push(k);
            } else joint(de[k], de[j]);
          }
    for (let n = 0; n < 6 && file.length; n++) {
      const suite = [];
      for (const k of file)
        for (const j of autour(c, k, v))
          if (flot[j]) {
            if (de[j] < 0) {
              de[j] = de[k];
              suite.push(j);
            } else joint(de[k], de[j]);
          }
      file = suite;
    }
    for (let i = 0; i < tout.length; i++) tout[i].groupe = tete(i);
  }
  for (const g of I.values()) {
    if (g.n) {
      g.x /= g.n;
      g.z /= g.n;
    }
    g.pieces.sort((q, r) => r.n - q.n);
  }
  const droits = [],
    ligne = (n, m, en, pas) => {
      for (let i = 0; i < n; i++) {
        let d = 0,
          av = -1;
        for (let j = 0; j <= m; j++) {
          let t = -1;
          if (j < m) {
            const k = en(i, j),
              h = k + pas;
            if (terre[k] && terre[h] && a[k] && a[h] && a[k] !== a[h] && !franc[k] && !franc[h])
              t = a[k] * 65536 + a[h];
          }
          if (t !== av) {
            if (av >= 0 && j - d > 20) {
              const [x, z] = lieuP(c, en(i, (d + j) >> 1));
              droits.push({ n: j - d, x, z, a: (av / 65536) | 0, b: av % 65536 });
            }
            d = j;
            av = t;
          }
        }
      }
    };
  ligne(c.W - 1, c.H, (i, j) => j * c.W + i, 1);
  ligne(c.H - 1, c.W, (i, j) => i * c.W + j, c.W);
  return { regions: I, nus, droits };
}
/** a bad division, said before the game does. An island is no stray piece : nobody else touches it. Nothing on a map that has no region yet */
/** a vassal's castle or a hill fort stands on the land of others : it holds no region, and nobody asks one of it. land true gives it one */
export function tient(c, op) {
  const v = c.villes.find((v) => v.nom === op.town || v.en === op.town);
  if (!v) throw Error(`There is no town called ${op.town}`);
  if (!op.land && c.regions.length && c.villes.every((q) => q === v || q.sans))
    throw Error("One town at least must hold the land");
  c.villes = c.villes.map((q) => (q === v ? { ...q, sans: op.land ? 0 : 1 } : q));
  c.sale.noms = true;
  if (!c.regions.length) return;
  const r = op.land ? null : c.regions.find((r) => r.town === v.nom || r.town === v.en);
  if (r) {
    c.touche("P", 0, 0, c.W, c.H);
    const a = c.C.P.a;
    for (let k = 0; k < a.length; k++) if (a[k] === r.id) a[k] = 0;
    c.regions = c.regions.filter((q) => q !== r);
  }
  if (r || op.land) partage(c, {});
}
/** the capital of a province : the one chosen, else its first great town, else its first town */
export const capitaleDe = (c, n) => {
  const L = c.regions.filter((r) => r.province === n && villeDe(c, r));
  return L.find((r) => r.capital) || L.find((r) => villeDe(c, r).rang === "majeure") || L[0] || null;
};
export function alertesRegions(c, dit) {
  if (!c.regions.some((r) => !r.sea)) return null;
  const M = mesureRegions(c),
    L = [...M.regions.values()].filter((g) => !g.r.void),
    nom = (r) => r.name || `Region ${r.id}`,
    P = new Map(),
    tenues = new Map();
  for (const v of c.villes) {
    if (v.sans) continue;
    const r = regionEn(c, v.x, v.z),
      q = L.find((g) => villeDe(c, g.r) === v)?.r;
    if (!q) {
      dit(
        "region_town",
        2,
        v.x,
        v.z,
        `${v.en || v.nom} has no region of its own: share out the land, or say that this castle holds none`,
      );
      continue;
    }
    if (r !== q)
      dit(
        "region_town",
        3,
        v.x,
        v.z,
        `${v.en || v.nom} stands outside its own region${r ? `, on the land of ${nom(r)}` : ""}: paint the ground under it`,
      );
  }
  const tailles = L.filter((g) => g.n)
      .map((g) => g.n)
      .sort((a, b) => a - b),
    med = tailles[tailles.length >> 1] || 0;
  for (const g of L) {
    const r = g.r;
    if (!villeDe(c, r)) {
      if (g.n) dit("region_town", 2, g.pieces[0].x0, g.pieces[0].z0, `${nom(r)} has no town: a region needs one`);
      if (!g.n) continue;
    }
    if (!g.n) continue;
    if (g.voisins.size && g.n < Math.max(57, med / 8))
      dit(
        "region_small",
        1,
        g.x,
        g.z,
        `${nom(r)} is very small: ${g.n} hexes, when half the regions have more than ${med}`,
      );
    for (const q of g.pieces.slice(1))
      if (q.a && q.groupe !== g.pieces[0].groupe)
        dit(
          "region_split",
          q.n > 2 ? 2 : 1,
          q.x0,
          q.z0,
          `A piece of ${nom(r)}, ${q.n} ${q.n > 1 ? "hexes" : "hex"}, is cut off from the rest: give it to ${nom(regionDe(c, q.a) || { id: q.a })}`,
          { op: "regions", tidy: true, note: { title: "Gave the stray pieces to their neighbours" } },
        );
    if (r.province) {
      P.has(r.province) || P.set(r.province, []);
      P.get(r.province).push(g);
    } else tenues.set(r.id, g);
  }
  if (P.size) for (const g of tenues.values()) dit("region_alone", 1, g.x, g.z, `${nom(g.r)} belongs to no province`);
  for (const [n, l] of P) {
    const g0 = l[0];
    if (l.length > 4)
      dit("province_big", 1, g0.x, g0.z, `${n} holds ${l.length} regions: the provinces of the game hold four at most`);
    const vus = new Set([g0.r.id]),
      p = [g0];
    while (p.length) {
      const g = p.pop();
      for (const q of l)
        if (!vus.has(q.r.id) && (g.voisins.has(q.r.id) || g.enface.has(q.r.id))) {
          vus.add(q.r.id);
          p.push(q);
        }
    }
    const loin = l.filter((g) => !vus.has(g.r.id) && g.voisins.size);
    if (loin.length)
      dit(
        "province_split",
        2,
        loin[0].x,
        loin[0].z,
        `${n} is in pieces: ${loin.map((g) => nom(g.r)).join(" and ")} does not touch the rest of it`,
      );
    const k = l.find((g) => g.r.capital),
      v = k && villeDe(c, k.r);
    if (v && v.rang !== "majeure" && l.some((g) => villeDe(c, g.r)?.rang === "majeure"))
      dit(
        "capital_small",
        1,
        v.x,
        v.z,
        `${nom(k.r)} leads ${n}, and it is a small town beside a great one: the capital holds the most buildings`,
      );
  }
  for (const q of M.nus
    .filter((q) => q.n >= 12)
    .sort((a, b) => b.n - a.n)
    .slice(0, 12))
    dit(
      "region_bare",
      2,
      q.x0,
      q.z0,
      `${q.n} hexes of land belong to nobody: the game wants a region under every hex`,
      { op: "regions", note: { title: "Shared out the land nobody held" } },
    );
  for (const q of M.droits.sort((a, b) => b.n - a.n).slice(0, 20))
    dit(
      "region_straight",
      1,
      q.x,
      q.z,
      `The border between ${[q.a, q.b].map((i) => nom(regionDe(c, i) || { id: i })).join(" and ")} runs dead straight for ${q.n} hexes: let it follow a stream, a crest or a wood`,
    );
  return M;
}
/** regions.json : { regions: [{ id, name, town, province, owner }], runs: [id, length, id, length...] } row by row from the north -> what a map starts with. closed, in the same way and with 1 for closed : hexes the campaign shuts though the ground looks open */
export function regionsDe(j, [w, h]) {
  const a = new Uint16Array(w * h);
  let k = 0;
  for (let i = 0; i < j.runs.length; i += 2) {
    a.fill(j.runs[i], k, k + j.runs[i + 1]);
    k += j.runs[i + 1];
  }
  if (k !== w * h) throw Error("regions.json does not have the size of its map");
  let clos = null;
  if (j.closed) {
    clos = new Uint8Array(w * h);
    k = 0;
    for (let i = 0; i < j.closed.length; i += 2) {
      clos.fill(j.closed[i], k, k + j.closed[i + 1]);
      k += j.closed[i + 1];
    }
  }
  return { regions: j.regions, partage: a, sans: j.without || [], clos };
}
export function enSuites(a) {
  const o = [];
  for (let k = 0; k < a.length;) {
    let j = k + 1;
    while (j < a.length && a[j] === a[k]) j++;
    o.push(a[k], j - k);
    k = j;
  }
  return o;
}
/** the pigments of a painted map, hue, saturation, lightness : no violet */
const PIGMENTS = [
  [0.02, 0.58, 0.46],
  [0.125, 0.68, 0.56],
  [0.24, 0.42, 0.36],
  [0.56, 0.48, 0.58],
  [0.075, 0.38, 0.28],
  [0.46, 0.42, 0.36],
  [0.1, 0.42, 0.8],
  [0.33, 0.38, 0.56],
  [0.6, 0.46, 0.36],
  [0.055, 0.66, 0.64],
  [0.985, 0.42, 0.72],
  [0.17, 0.5, 0.46],
];
const enRVB = ([h, s, l]) =>
    [0, 8, 4].map((n) => {
      const q = (n + h * 12) % 12;
      return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(q - 3, 9 - q, 1));
    }),
  ecart = (a, b) => Math.hypot((a[0] - b[0]) * 0.8, a[1] - b[1], (a[2] - b[2]) * 0.6),
  faites = new WeakMap();
/** the colour of a region, 0 to 1 : one pigment for a province, one shade for each of its regions. Two provinces that touch never wear pigments that look alike ; a border pushed by hand changes no colour */
export function teintes(c) {
  if (faites.has(c.regions)) return faites.get(c.regions);
  const cle = (r) => r.province || "\u0000" + r.id,
    de = new Map(c.regions.filter((r) => !r.void && !r.sea).map((r) => [r.id, cle(r)])),
    P = new Map([...new Set(de.values())].map((n) => [n, new Set()])),
    a = c.C.P.a,
    vus = new Set(),
    lie = (p, q) => {
      if (p === q || !p || !q) return;
      const k = p < q ? p * 65536 + q : q * 65536 + p;
      if (vus.has(k)) return;
      vus.add(k);
      const m = de.get(p),
        n = de.get(q);
      if (m && n && m !== n) {
        P.get(m).add(n);
        P.get(n).add(m);
      }
    };
  for (let j = 0, k = 0; j < c.H; j++)
    for (let i = 0; i < c.W; i++, k++) {
      for (let d = 1; d < 4; d++) {
        if (i + d < c.W) lie(a[k], a[k + d]);
        if (j + d < c.H) lie(a[k], a[k + d * c.W]);
      }
    } // three hexes : a river between two lands does not part them for the eye
  const rvb = PIGMENTS.map(enRVB),
    pris = new Map(),
    sert = PIGMENTS.map(() => 0),
    reste = new Set(P.keys());
  while (reste.size) {
    let n = null,
      m = -1;
    for (const p of reste) {
      let s = P.get(p).size / 1e3;
      for (const q of P.get(p)) if (pris.has(q)) s++;
      if (s > m) {
        m = s;
        n = p;
      }
    }
    reste.delete(n);
    let bon = 0,
      b = -1;
    const v = [...P.get(n)].filter((q) => pris.has(q)).map((q) => rvb[pris.get(q)]);
    rvb.forEach((q, i) => {
      const s = Math.min(0.42, ...v.map((p) => ecart(p, q))) - 0.012 * sert[i];
      if (s > b) {
        b = s;
        bon = i;
      }
    });
    pris.set(n, bon);
    sert[bon]++;
  }
  const rang = new Map(),
    o = new Map();
  for (const r of c.regions) {
    if (r.void) {
      o.set(r.id, [0.42, 0.38, 0.32]);
      continue;
    }
    if (r.sea) {
      const k = rang.get("\u0001") || 0;
      rang.set("\u0001", k + 1);
      o.set(
        r.id,
        enRVB([0.5 + 0.018 * (k % 7), 0.34 + 0.05 * (k % 3), 0.4 + 0.055 * ((k * 3) % 5) + ((k * 2e-3) % 0.02)]),
      );
      continue;
    }
    const p = cle(r),
      k = rang.get(p) || 0,
      [h, s, l] = PIGMENTS[pris.get(p)];
    rang.set(p, k + 1);
    o.set(r.id, enRVB([h, s, borne(l + [0, 0.055, -0.055, 0.1, -0.1][k % 5], 0.18, 0.88)]));
  }
  faites.set(c.regions, o);
  return o;
}
/** where the name of each province may be written : places on its own land, the middle first */
export function placesDe(c) {
  const de = new Map(c.regions.filter((r) => r.province).map((r) => [r.id, r.province])),
    P = new Map(),
    a = c.C.P.a,
    s = Math.max(1, Math.round(Math.sqrt((c.W * c.H) / 2e5)));
  for (let j = s >> 1; j < c.H; j += s)
    for (let i = s >> 1; i < c.W; i += s) {
      const k = j * c.W + i,
        n = de.get(a[k]);
      if (n) P.has(n) ? P.get(n).push(lieuP(c, k)) : P.set(n, [lieuP(c, k)]);
    }
  for (const [n, l] of P) {
    const x = l.reduce((s, p) => s + p[0], 0) / l.length,
      z = l.reduce((s, p) => s + p[1], 0) / l.length,
      d = l
        .map((p) => [Math.hypot(p[0] - x, p[1] - z), p])
        .sort((p, q) => p[0] - q[0])
        .map((q) => q[1]),
      m = Math.min(22, d.length);
    P.set(
      n,
      Array.from({ length: m }, (_, i) => d[Math.floor((i / m) ** 1.5 * d.length * 0.8)]),
    );
  }
  return P;
}
