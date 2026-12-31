// seals.js : the small goals that teach the tool, read from the map itself, and how alive each region is. No window here : the tests and the AI read it too.
import { BIOMES, paysEn } from "./biomes.js";
import { BAS } from "./bois.js";
import { SCENES } from "./scenes.js";
const EAUX = ["riviere", "riviere_infranchissable", "fleuve_navigable", "lac", "mer"],
  MOYENNE = 91,
  BON = 0.75;
/** i : the picture, the tool that does it. go : what the hand does next, once the tool is out. won(f) : read in the facts below, never in what was pressed */
export const SEALS = [
  {
    k: "land",
    i: "biome",
    n: "Dress your land",
    a: "Ground, woods, rocks and mountains in one stroke.",
    go: "Choose a land on the shelf below, then paint.",
    won: (f) => f.painted,
    said: "Your land has a face.",
  },
  {
    k: "mountain",
    i: "ridge",
    n: "Raise a mountain range",
    a: "Mountains close the way. They decide where wars happen.",
    go: "Click along the range, then press Enter.",
    won: (f) => f.mountains > 2,
    said: "Armies will have to go round.",
  },
  {
    k: "water",
    i: "river",
    n: "Bring water",
    a: "A river, a lake or the sea.",
    go: "Click from the spring to the mouth, then press Enter.",
    won: (f) => f.water > 9,
    said: "Water runs through your land.",
  },
  {
    k: "towns",
    i: "town",
    n: "Found three towns",
    a: "Two rivals, and something to fight over.",
    go: "Choose a town, then click on flat ground.",
    won: (f) => f.towns > 2,
    part: (f) => [f.towns, 3],
    said: "Three towns stand.",
  },
  {
    k: "roads",
    i: "road",
    n: "Lead every road home",
    a: "Each town can be reached from the others by road.",
    go: "Click from one town to the next, then press Enter.",
    won: (f) => f.towns > 1 && f.linked === f.towns,
    part: (f) => f.towns > 1 && [f.linked, f.towns],
    said: "Every town is linked.",
  },
  {
    k: "regions",
    i: "claim",
    n: "Give each town its region",
    a: "The game asks for it. One button shares the land.",
    go: "Press the button that shares the land among the towns.",
    won: (f) => f.towns > 0 && f.held === f.towns,
    part: (f) => f.towns > 0 && [f.held, f.towns],
    said: "Every town rules its own land.",
  },
  {
    k: "pass",
    i: "pass",
    n: "Open a pass through the mountains",
    a: "At least 3 hexes wide, from one valley to the other.",
    go: "Click in one valley, then in the other, and press Enter.",
    won: (f) => f.passes > 0,
    said: "There is a way through, and a place to hold.",
  },
  {
    k: "life",
    i: "scene",
    n: "Bring a region to life",
    a: "As alive as the same land in the game.",
    go: "Choose a scene, then click on flat ground.",
    won: (f) => f.alive > 0,
    said: "One region is as alive as in the game.",
  },
  {
    k: "play",
    i: "army",
    n: "Play your map",
    a: "The red button, at the top.",
    won: (f) => f.played,
    said: "Your land is a campaign now.",
  },
];
/** what the map says of itself */
export function faits(c, V = vieDesRegions(c), played = false) {
  const eau = new Set(EAUX.map((k) => c.cl[k]));
  let water = 0,
    mountains = 0,
    plants = 0;
  for (const t of c.C.T.a) if (eau.has(t) && ++water > 9) break;
  for (const i of c.inst.values()) if (i.s === "mont" && ++mountains > 2) break;
  for (const a of c.arb) if (!a.mort && ++plants > 299) break;
  const ops = c.passe.map((r) => r.op),
    held = c.villes.filter((v) => c.regions.some((r) => !r.sea && (r.town === v.nom || r.town === v.en))).length;
  return {
    painted: plants > 299 || ops.some((o) => o.op === "biome" && o.mode !== "clear"),
    mountains,
    water,
    towns: c.villes.length,
    linked: relies(c),
    held,
    passes: ops.filter((o) => o.op === "pass").length,
    alive: V.filter((r) => r.share >= BON).length,
    played,
  };
}
/** how many towns the roads tie together : the largest group */
export function relies(c) {
  const { a, w, h } = c.C.R,
    ux = c.LX / w,
    uz = c.LZ / h,
    de = new Int32Array(a.length),
    G = [];
  let n = 0;
  for (let k = 0; k < a.length; k++) {
    if (!a[k] || de[k]) continue;
    de[k] = ++n;
    const F = [k];
    while (F.length) {
      const q = F.pop(),
        x = q % w,
        y = (q / w) | 0;
      for (let j = Math.max(0, y - 2); j <= Math.min(h - 1, y + 2); j++)
        for (let i = Math.max(0, x - 2); i <= Math.min(w - 1, x + 2); i++) {
          const p = j * w + i;
          if (a[p] && !de[p]) {
            de[p] = n;
            F.push(p);
          }
        }
    }
  }
  for (const v of c.villes) {
    const S = new Set(),
      r = 3.6;
    for (let j = Math.max(0, Math.floor((c.LZ - v.z - r) / uz)); j <= Math.min(h - 1, (c.LZ - v.z + r) / uz); j++)
      for (let i = Math.max(0, Math.floor((v.x - r) / ux)); i <= Math.min(w - 1, (v.x + r) / ux); i++)
        if (de[j * w + i]) S.add(de[j * w + i]);
    G.push(S);
  }
  const F = [];
  for (const S of G) {
    let q = { t: 1, s: new Set(S) };
    if (S.size)
      for (let k = F.length; k--;)
        if ([...F[k].s].some((n) => q.s.has(n))) {
          q = { t: q.t + F[k].t, s: new Set([...q.s, ...F[k].s]) };
          F.splice(k, 1);
        }
    F.push(q);
  }
  return Math.max(0, ...F.map((q) => q.t)); // two roads that meet in a town are one way
}
/** each region beside the same land in the game. share : 1 is as many things as there ; missing : what would help most, with the tool that brings it */
export function vieDesRegions(c) {
  const eau = new Set(EAUX.map((k) => c.cl[k])),
    D = new Map(
      c.regions
        .filter((r) => !r.sea && !r.void)
        .map((r) => [r.id, { id: r.id, name: r.name || r.town, town: r.town, hexes: 0, n: 0, low: 0, trees: 0 }]),
    ),
    P = c.C.P?.a;
  if (!P || !D.size) return [];
  const en = (x, z) => {
    const q = Math.floor(x / c.UX),
      l = Math.floor(c.H - z / c.UZ + (q & 1 ? 0.5 : 0));
    return q < 0 || l < 0 || q >= c.W || l >= c.H ? null : D.get(P[l * c.W + q]);
  };
  for (let k = 0; k < P.length; k++) {
    const r = D.get(P[k]);
    if (!r) continue;
    const q = k % c.W;
    if (!eau.has(c.val("T", (q + 0.5) * c.UX, (c.H - ((k / c.W) | 0) - (q & 1 ? 0 : 0.5)) * c.UZ))) r.hexes++;
  }
  for (const i of c.inst.values())
    if (!i.fixe && !i.ville) {
      const r = en(i.p[0], i.p[2]);
      if (r) r.n++;
    }
  const bas = c.essences.map((k) => BAS.test(k.replace(/^.*\//, "")));
  for (const a of c.arb)
    if (!a.mort) {
      const r = en(a.x, a.z);
      if (r) bas[a.e] ? r.low++ : r.trees++;
    }
  return [...D.values()]
    .filter((r) => r.hexes > 20)
    .map((r) => {
      const v = c.villes.find((v) => v.nom === r.town || v.en === r.town),
        land = v ? paysEn(c, v.x, v.z) : null,
        B = BIOMES[land],
        jeu = B?.things ?? MOYENNE,
        things = Math.round((1000 * r.n) / r.hexes),
        share = things / jeu,
        missing = [];
      if (share < BON) {
        const s = Math.ceil(((BON * jeu - things) * r.hexes) / 1000 / PIECES);
        missing.push(
          s > 12 && !land ? ["one stroke of Biome", "biome"] : [s > 1 ? `${s} scenes` : "one scene", "scene"],
        );
      }
      if (r.trees / r.hexes < 0.12 && (!B || B.woods.length)) missing.push(["woods", "forest"]);
      if (r.low / r.hexes < 0.15 && missing[0]?.[1] !== "biome") missing.push(["grass and bushes", "biome"]);
      return {
        ...r,
        land,
        there: B ? B.name : null,
        at: v ? [v.x, v.z] : null,
        things,
        game: jeu,
        share,
        word:
          share < 0.35
            ? "Rather bare"
            : share < BON
              ? "Coming to life"
              : share < 1.3
                ? "As alive as in the game"
                : "Fuller than in the game",
        missing: share < BON || missing.length ? missing : [],
      };
    })
    .sort((a, b) => a.share - b.share);
}
const PIECES = Object.values(SCENES).reduce((n, q) => n + q.parts.length, 0) / Object.keys(SCENES).length;
