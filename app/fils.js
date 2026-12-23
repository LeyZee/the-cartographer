// fils.js - the roads as the game grid wants them : threads one hex wide, crossroads in a Y, never three road hexes that all touch each other.
// A painted road is a soft band ; read hex by hex it comes out thick here and broken there. The threads follow the line that was drawn instead. The game's own tiles need this, and CAIME can stall on a thick network.
export const voisins = (c, r) => {
  const d = c & 1 ? -1 : 0;
  return [
    [c, r - 1],
    [c, r + 1],
    [c - 1, r + d],
    [c - 1, r + d + 1],
    [c + 1, r + d],
    [c + 1, r + d + 1],
  ];
}; // row 0 in the north, odd columns half a hex further north
/** everything below counts hexes as one number, row * W + column */
export function grille(W, H) {
  const V = new Map(),
    vois = (k) => {
      let v = V.get(k);
      if (!v)
        V.set(
          k,
          (v = voisins(k % W, (k / W) | 0)
            .filter(([c, r]) => c >= 0 && r >= 0 && c < W && r < H)
            .map(([c, r]) => r * W + c)),
        );
      return v;
    },
    dans = (k, S) => vois(k).filter((n) => S.has(n));
  const morceaux = (S) => {
    const reste = new Set(S),
      o = [];
    while (reste.size) {
      const [k] = reste,
        g = [k];
      reste.delete(k);
      for (let i = 0; i < g.length; i++) for (const n of vois(g[i])) if (reste.delete(n)) g.push(n);
      o.push(g);
    }
    return o;
  };
  const arcs = (k, S) => morceaux(new Set(dans(k, S))),
    triangles = (S) => {
      const o = [];
      for (const p of S) {
        const N = dans(p, S).filter((n) => n > p);
        for (const q of N) for (const s of N) if (s > q && vois(q).includes(s)) o.push([p, q, s]);
      }
      return o;
    };
  /** shortest way from one hex to any of the goals, through hexes that `libre` accepts, at most `max` steps */
  const chemin = (de, buts, libre, max = 1e9) => {
    const D = new Map([[de, -1]]);
    let f = [de];
    for (let n = 0; f.length && n <= max; n++) {
      const g = [];
      for (const k of f) {
        if (buts.has(k)) {
          const o = [k];
          while (D.get(o[0]) >= 0) o.unshift(D.get(o[0]));
          return o;
        }
        for (const v of vois(k))
          if (!D.has(v) && (buts.has(v) || libre(v))) {
            D.set(v, k);
            g.push(v);
          }
      }
      f = g;
    }
    return null;
  };
  return { vois, dans, morceaux, arcs, triangles, chemin };
}
/** the thread of one drawn line : the hexes it crosses, without a needless corner */
export function fil(G, W, hex, P) {
  const L = [];
  for (let i = 0; i < P.length; i++) {
    const [ax, az] = P[i],
      [bx, bz] = P[Math.min(i + 1, P.length - 1)],
      n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.04));
    for (let q = 0; q < n; q++) {
      const h = hex(ax + ((bx - ax) * q) / n, az + ((bz - az) * q) / n);
      if (h != null && h !== L.at(-1)) L.push(h);
    }
  }
  if (L.length < 2) return L;
  const S = new Set(L);
  return G.chemin(L[0], new Set([L.at(-1)]), (k) => S.has(k)) || L;
}
/** S0 : road hexes before the gestures. reste : those of them still there. lignes : the lines drawn since. ouverte(k), pont(k) : may a road be put there, is it over water.
 *  Only what lies near the new lines is reshaped ; the rest of the network is not ours. -> { S, triangles, seuls } */
export function reseau({ W, H, reste, lignes, hex, ouverte, pont, garder = new Set() }) {
  const G = grille(W, H),
    S = new Set(reste),
    fils = lignes.map((P) => fil(G, W, hex, P)).filter((l) => l.length),
    neuf = new Set(fils.flat()),
    seuls = [];
  for (const l of fils) for (const k of l) S.add(k);
  for (const l of fils)
    for (const b of new Set([l[0], l.at(-1)])) {
      if (reste.has(b) || G.dans(b, reste).length) continue;
      const o = G.chemin(b, reste, ouverte, 2);
      if (o)
        for (const k of o) {
          S.add(k);
          neuf.add(k);
        }
    } // an end that fell just short of its road
  let pres = new Set(neuf);
  for (let t = 0; t < 2; t++) pres = new Set([...pres].flatMap((k) => [k, ...G.vois(k)]));
  const autour = new Set(pres);
  for (let t = 0; t < 3; t++) for (const k of [...autour]) for (const n of G.vois(k)) autour.add(n);
  const ici = () => new Set([...autour].filter((k) => S.has(k))),
    avant = G.morceaux(ici()).length,
    bouts = new Set(fils.flatMap((l) => [l[0], l.at(-1)]).filter((k) => G.dans(k, S).length < 2));
  for (const k of garder) bouts.add(k);
  const amincit = () => {
    for (let n = 1; n;) {
      n = 0;
      for (const k of [...pres]
        .filter((k) => S.has(k) && !garder.has(k))
        .sort((a, b) => pont(a) - pont(b) || neuf.has(b) - neuf.has(a) || a - b)) {
        const N = G.dans(k, S).length;
        if (N > 1 && N < 6 && G.arcs(k, S).length === 1) {
          S.delete(k);
          n++;
        }
      }
    }
  };
  const zone = (l) => {
      let z = new Set(l);
      for (let t = 0; t < 2; t++) z = new Set([...z].flatMap((k) => [k, ...G.vois(k)]));
      return z;
    },
    juge = (Z, sans, ...avec) => {
      const q = new Set([...Z].filter((k) => S.has(k) && k !== sans));
      for (const k of avec) q.add(k);
      return [G.triangles(q).length, G.morceaux(q).length];
    };
  for (let t = 0; t < 5; t++) {
    amincit();
    const T = G.triangles(ici()).filter((t) => t.some((k) => pres.has(k)));
    if (!T.length) break;
    for (const t of T) {
      if (!t.every((k) => S.has(k))) continue;
      let ok = null;
      for (const p of [...t].sort((a, b) => neuf.has(b) - neuf.has(a))) {
        if (bouts.has(p) || pont(p)) continue;
        const br = G.dans(p, S).filter((n) => !t.includes(n));
        const Z = zone([p, ...t]),
          a = juge(Z),
          K = (l) => [...new Set(l)].filter((k) => k !== p && !S.has(k) && ouverte(k)),
          essaie = (...l) => {
            const b = juge(Z, p, ...l),
              g = a[0] - b[0];
            if (g > 0 && b[1] <= a[1] && (!ok || g > ok.g || (g === ok.g && l.length < ok.l.length))) ok = { p, l, g };
          };
        for (const k of K(br.flatMap(G.vois))) {
          essaie(k);
          for (const m of K(G.vois(k))) essaie(k, m);
        }
      }
      if (ok) {
        S.delete(ok.p);
        for (const k of ok.l) {
          S.add(k);
          neuf.add(k);
          pres.add(k);
        }
      }
    } // one corner of the triangle goes, its road comes in by one or two hexes beside it
  }
  amincit();
  for (const k of [...pres]) {
    if (!S.has(k) || bouts.has(k) || G.dans(k, S).length !== 1) continue;
    const br = [k];
    while (br.length < 4) {
      const N = G.dans(br.at(-1), S).filter((n) => !br.includes(n));
      if (N.length !== 1) {
        if (N.length > 1 && !br.slice(0, -1).some((q) => bouts.has(q) || reste.has(q) || pont(q)))
          for (const q of br.slice(0, -1)) S.delete(q);
        break;
      }
      br.push(N[0]);
    }
  } // a stub born of the thinning
  amincit();
  const fin = ici();
  return {
    S,
    triangles: G.triangles(fin).filter((t) => t.some((k) => pres.has(k))),
    coupe: G.morceaux(fin).length > avant,
  };
}
