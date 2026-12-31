// ciels.js - the light and the weather of the campaign, land by land. One calculation for the window and for the game : what is seen here is what is written there.
// The game lights the whole screen at once, from the point the camera looks at : one light for the map, and round areas (infinite cylinders) where another one takes over, full inside, fading at the rim.
// Where two areas cross, the game mixes them. So they lie side by side, as in its own maps, each one at half on the border.
// Nothing here needs a screen : the server reads the same file.
const PHOTO = {
    soleil: [
      [1.041, 0, 0],
      [0, 1.182, 0],
      [0, 0, 1.966],
    ],
    ciel: [
      [0.363, 0, 0],
      [0, 0.588, 0],
      [0, 0, 1.435],
    ],
    brume: [0.337, 0.467, 0.61, 0.776],
    loin: [20, 78, 0.72, 1],
    leve: [0.0011, 0, 0.02, 0.74],
    ton: [0.056, 0.064, 0.054, 0.86],
    fond: [0.545, 0.669, 0.773],
    fin: [1, 0, 0.05, 1.4],
    eclat: [1, 1, 1],
  },
  CROISE = 0.5; // CROISE : how much of a colour filter's cross terms is kept ; all of them took every blue out of sunlit grass
/** the light of the game, measured on photos of it : steel on the example map and three lights of a real land, all at once (26.12.2026) */
export const DU_JEU = PHOTO;

const N = "campaign_chaos_",
  E = "campaign_ie_",
  VENT = "campaign wind",
  PLUIE = "campaign rain",
  NEIGE = "campaign snow light",
  SEC = "dry breezy";
export const TEMPS = { wind: VENT, rain: PLUIE, snow: NEIGE, dry: SEC };
/** the ready-made lights : name, words, then sun (colour, strength), sky (strength, fill), dome, filter, haze (strength, start, colour), weather ; the sheet of mist in the low ground */
const A = (name, words, soleil, force, ciel, remplit, dome, filtre, brume, net, voile, temps, plus = {}) => ({
  name,
  words,
  soleil,
  force,
  ciel,
  remplit,
  dome,
  filtre,
  brume,
  net,
  voile,
  temps,
  haut: 28,
  sat: 1,
  con: 1.02,
  nappe: 1.2,
  nappeNet: 30,
  feux: 0.3,
  r: 1,
  v: 1,
  b: 1,
  bruit: 1,
  derive: 0.3,
  monte: 0,
  vent: 45,
  blanc: 0,
  ...plus,
});
export const CIELS = {
  steel: A(
    "Cold steel",
    "a hard blue light for a guarded pass",
    [0.92, 0.96, 0.96],
    5e4,
    44e3,
    2.6,
    "03",
    N + "norsca",
    1,
    60,
    [0.34, 0.41, 0.52],
    "wind",
    { haut: 22, sat: 0.9, con: 1.05 },
  ),
  golden: A(
    "Golden day",
    "warm sun, wheat and white stone",
    [0.98, 0.9, 0.74],
    64e3,
    44e3,
    2.9,
    "03",
    N + "ogre_kingdoms",
    0.85,
    65,
    [0.36, 0.35, 0.42],
    "wind",
  ),
  meadow: A(
    "Clear meadow",
    "a soft green day, far views",
    [0.9, 0.88, 0.68],
    44e3,
    32e3,
    2.6,
    "03",
    E + "woodelves",
    1.08,
    57,
    [0.22, 0.38, 0.34],
    "wind",
  ),
  silver: A(
    "Silver daylight",
    "wide, cool and clear",
    [0.86, 0.9, 0.92],
    52e3,
    38e3,
    2.8,
    "03",
    N + "kislev",
    0.77,
    66,
    [0.28, 0.39, 0.58],
    "wind",
  ),
  evening: A(
    "Red evening",
    "low red sun on ripe fields",
    [1, 0.8, 0.6],
    54e3,
    38e3,
    2.8,
    "03",
    N + "ogre_kingdoms",
    1.08,
    57,
    [0.46, 0.33, 0.33],
    "wind",
  ),
  shore: A(
    "White shore",
    "bright haze over pale water",
    [0.94, 0.92, 0.86],
    6e4,
    5e4,
    3.2,
    "03",
    N + "ogre_kingdoms",
    1.08,
    57,
    [0.48, 0.54, 0.62],
    "wind",
  ),
  squall: A(
    "Squalls",
    "wet rocks under a grey sky",
    [0.82, 0.88, 0.92],
    4e4,
    56e3,
    3.6,
    "02",
    N + "norsca",
    1.15,
    53,
    [0.3, 0.38, 0.45],
    "rain",
    { feux: 0.4 },
  ),
  snow: A(
    "Snow light",
    "ice white, razor clear",
    [0.9, 0.92, 0.93],
    58e3,
    46e3,
    2.6,
    "03",
    N + "kislev",
    0.77,
    66,
    [0.41, 0.5, 0.63],
    "snow",
  ),
  desert: A(
    "Hard dry sun",
    "short dark shadows, dust",
    [1, 0.88, 0.7],
    66e3,
    36e3,
    3,
    "02",
    E + "badlands",
    0.77,
    66,
    [0.36, 0.31, 0.28],
    "dry",
  ),
  embers: A(
    "Smoke and embers",
    "brown smoke, fires that show",
    [0.96, 0.78, 0.6],
    46e3,
    38e3,
    3,
    "02",
    N + "darklands",
    1.23,
    53,
    [0.33, 0.24, 0.18],
    "dry",
    { feux: 0.5 },
  ),
  oldwood: A(
    "Old wood",
    "brown gloom under wet trees",
    [0.98, 0.82, 0.56],
    42e3,
    36e3,
    3,
    "02",
    E + "woodelves",
    1.23,
    53,
    [0.22, 0.21, 0.15],
    "rain",
    { feux: 0.5 },
  ),
  deepwood: A(
    "Deep forest",
    "dark green, gold glades",
    [0.96, 0.9, 0.66],
    36e3,
    26e3,
    2.6,
    "03",
    E + "woodelves",
    1.8,
    44,
    [0.16, 0.3, 0.24],
    "wind",
    { nappe: 2, nappeNet: 15, feux: 0.5 },
  ),
  marsh: A(
    "Sick marsh",
    "a green light that is never clean",
    [0.86, 0.92, 0.62],
    34e3,
    36e3,
    3,
    "02",
    N + "sylvania",
    1.7,
    46,
    [0.27, 0.32, 0.17],
    "rain",
    { nappe: 2, nappeNet: 15, sat: 0.92, feux: 0.5 },
  ),
  faded: A(
    "Faded grey",
    "ruins, and nobody left",
    [0.76, 0.86, 1],
    36e3,
    42e3,
    3,
    "02",
    N + "sylvania",
    1.23,
    51,
    [0.27, 0.36, 0.5],
    "wind",
    { sat: 0.8, feux: 0.4 },
  ),
};
/** the colour filters of the game that suit a campaign, under a plain name */
export const FILTRES = {
  cold: ["Cold blue", N + "norsca"],
  ice: ["Clear ice", N + "kislev"],
  warm: ["Warm", N + "ogre_kingdoms"],
  green: ["Green", E + "woodelves"],
  dust: ["Dust", E + "badlands"],
  sickly: ["Sickly", N + "sylvania"],
  ash: ["Ash", N + "darklands"],
};
const VERS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"],
  pc = (v) => Math.round(v * 100) + "%",
  part = (u) => (v) => pc(v / u);
/** the workshop, idea by idea : every setting that the 46 campaign lights of the game really vary. Its name in a gesture, the setting k it moves, min and max : the smallest and the greatest value of the game, usual : its commonest one, seen : its effect was seen in the game */
export const FINS = {
  strength: {
    idea: "sun",
    k: "force",
    n: "Strength",
    min: 15e3,
    max: 12e4,
    usual: 45e3,
    log: 1,
    f: part(45e3),
    seen: 1,
  },
  colour: { idea: "sun", k: "soleil", n: "Colour", rgb: 1, pale: 0.5, seen: 1 },
  inside: {
    idea: "shadows",
    k: "remplit",
    n: "Light inside the shadows",
    min: 1,
    max: 4,
    usual: 2.5,
    f: part(2.5),
    seen: 1,
  },
  lamps: { idea: "shadows", k: "feux", n: "Torches and windows", min: 0.1, max: 0.8, usual: 0.2, f: part(0.2) },
  dome: {
    idea: "sky",
    k: "dome",
    n: "The sky it reflects",
    among: { open: ["Open sky", "03"], overcast: ["Overcast", "02"] },
  },
  sky: { idea: "sky", k: "ciel", n: "Light from the sky", min: 1e4, max: 12e4, usual: 4e4, log: 1, f: part(4e4) },
  haze: { idea: "mist", k: "brume", n: "Haze far away", min: 0.4, max: 4, usual: 1.4, log: 1, f: part(1.4), seen: 1 },
  clear: { idea: "mist", k: "net", n: "Clear until", min: 10, max: 80, usual: 36, f: (v) => Math.round(v) + "" },
  haze_colour: { idea: "mist", k: "voile", n: "Its colour", rgb: 1, pale: 1 },
  low_mist: {
    idea: "mist",
    k: "nappe",
    n: "Mist in the low ground",
    min: 0.8,
    max: 4,
    usual: 1.5,
    f: part(1.5),
    seen: 1,
  },
  climbs: {
    idea: "mist",
    k: "monte",
    n: "It climbs",
    min: -2,
    max: 4,
    usual: 0,
    f: (v) => (v > 0 ? "+" : "") + v.toFixed(1),
  },
  torn: { idea: "mist", k: "bruit", n: "Smooth or torn", min: 0, max: 1, usual: 0.5, f: pc },
  drift: { idea: "mist", k: "derive", n: "Drift", min: 0.3, max: 0.5, usual: 0.5, f: part(0.5) },
  filter: { idea: "colours", k: "filtre", n: "Filter", among: FILTRES, seen: 1 },
  vivid: { idea: "colours", k: "sat", n: "Vivid or faded", min: 0.72, max: 1.25, usual: 1, f: pc },
  contrast: { idea: "colours", k: "con", n: "Contrast", min: 0.9, max: 1.1, usual: 1, f: pc },
  red: { idea: "colours", k: "r", n: "Red", min: 0.9, max: 1.1, usual: 1, f: pc },
  green: { idea: "colours", k: "v", n: "Green", min: 0.95, max: 1.05, usual: 1, f: pc },
  blue: { idea: "colours", k: "b", n: "Blue", min: 0.95, max: 1.1, usual: 1, f: pc },
  wind: {
    idea: "weather",
    k: "vent",
    n: "Wind towards",
    min: 0,
    max: 360,
    usual: 45,
    f: (v) => VERS[Math.round(v / 45) % 8],
  },
  snow_lying: { idea: "weather", k: "blanc", n: "Snow lying on the land", min: 0, max: 0.8, usual: 0, f: part(0.8) },
};
export const DEPART = "steel",
  REGLAGES = { sun: "Sun", shade: "Shadows", warmth: "Warmth", haze: "Haze" },
  MAXI = 250,
  FONDU = (r) => Math.min(20, Math.max(6.5, r * 0.3)); // how wide a light fades : CA's areas, about .3 of their radius

// ---- what an author may say : the name of a ready-made light, four settings from -1 to 1, a weather
export function lisCiel(q) {
  if (q == null) return null;
  if (typeof q === "string") q = { mood: q };
  if (typeof q !== "object" || Array.isArray(q))
    throw Error('A light is a name such as "golden", or { mood, sun, shade, warmth, haze, weather }');
  const o = { mood: q.mood ?? DEPART };
  if (!Object.hasOwn(CIELS, o.mood))
    throw Error(`There is no light called ${o.mood}: choose among ${Object.keys(CIELS).join(", ")}`);
  for (const k in REGLAGES)
    if (q[k]) {
      if (!(typeof q[k] === "number" && Math.abs(q[k]) <= 1))
        throw Error(`"${k}" goes from -1 to 1 ; 0 leaves the light as it is`);
      o[k] = +q[k].toFixed(2);
    }
  if (q.weather != null && q.weather !== "") {
    if (!Object.hasOwn(TEMPS, q.weather))
      throw Error(`There is no weather called ${q.weather}: choose among ${Object.keys(TEMPS).join(", ")}`);
    if (q.weather !== CIELS[o.mood].temps) o.weather = q.weather;
  }
  if (q.name != null && q.name !== "") {
    if (typeof q.name !== "string" || q.name.length > 40)
      throw Error("The name of a light is a short text, 40 letters at most");
    o.name = q.name.trim();
  }
  if (q.set != null) {
    if (typeof q.set !== "object" || Array.isArray(q.set))
      throw Error('"set" holds the settings of the workshop, such as { strength: 60000, colour: [1, .9, .7] }');
    const b = reglages(o),
      S = {};
    for (const [k, v] of Object.entries(q.set)) {
      const d = Object.hasOwn(FINS, k) ? FINS[k] : null;
      if (!d) throw Error(`There is no setting called ${k}: choose among ${Object.keys(FINS).join(", ")}`);
      if (d.among) {
        if (!Object.hasOwn(d.among, v)) throw Error(`"${k}" is one of ${Object.keys(d.among).join(", ")}`);
        if (d.among[v][1] !== b[d.k]) S[k] = v;
      } else if (d.rgb) {
        if (!Array.isArray(v) || v.length !== 3 || v.some((x) => !(typeof x === "number" && x >= 0 && x <= 1)))
          throw Error(`"${k}" is a colour: three numbers from 0 to 1, red, green, blue`);
        const w = v.map((x) => +x.toFixed(3));
        if (w.some((x, i) => Math.abs(x - b[d.k][i]) > 5e-4)) S[k] = w;
      } else {
        if (!(typeof v === "number" && v >= d.min && v <= d.max))
          throw Error(
            `"${k}" goes from ${d.min} to ${d.max}, the smallest and the greatest value the game uses ; its usual one is ${d.usual}`,
          );
        if (Math.abs(v - b[d.k]) > 1e-4 * (d.max - d.min)) S[k] = +v.toPrecision(5);
      }
    }
    if (Object.keys(S).length) o.set = S;
  }
  return o;
}
/** the gesture : regions, or all for the light of the whole map ; light null gives them back to the light of the map */
export function eclaireTerres(c, op) {
  const l = lisCiel(op.light);
  if (op.all) {
    const o = { ...c.campagne };
    if (l) o.light = l;
    else delete o.light;
    c.campagne = o;
    return;
  }
  const S = new Set(op.regions);
  if (!S.size || [...S].some((i) => !c.regions.some((r) => r.id === i)))
    throw Error("There is no such region on this map");
  c.regions = c.regions.map((r) => (S.has(r.id) ? { ...r, light: l || undefined } : r));
}
/** the settings themselves : a ready-made light, moved by the author */
export function reglages(l) {
  const q = l || { mood: DEPART },
    a = CIELS[q.mood],
    chaud = (q.warmth || 0) * 0.14,
    t = (v) => [v[0] * (1 + chaud), v[1], v[2] * (1 - chaud * 1.3)].map((x) => Math.min(1, x));
  const o = {
    ...a,
    soleil: t(a.soleil),
    voile: t(a.voile),
    force: a.force * 2 ** ((q.sun || 0) * 0.7),
    remplit: a.remplit * 2 ** ((q.shade || 0) * 0.8),
    brume: Math.min(3, a.brume * 2.4 ** (q.haze || 0)),
    net: Math.max(20, a.net * (1 - (q.haze || 0) * 0.35)),
    nappe: a.nappe * 1.8 ** (q.haze || 0),
    temps: q.weather || a.temps,
  };
  for (const k in q.set || {}) {
    const d = FINS[k];
    o[d.k] = d.among ? d.among[q.set[k]][1] : q.set[k];
  }
  return o;
}
/** the value of one setting as a gesture writes it */
export const valeur = (s, k) => {
  const d = FINS[k],
    v = s[d.k];
  return d.among ? Object.keys(d.among).find((q) => d.among[q][1] === v) : v;
};
/** halfway from one light to another, t from 0 to 1 : every number goes the same part of the way ; the filter, the sky and the weather change over in the middle */
export function melange(a, b, t) {
  if (t <= 0) return lisCiel(a);
  if (t >= 1) return lisCiel(b);
  const A = reglages(a),
    B = reglages(b),
    de = t < 0.5 ? a : b,
    set = {};
  for (const k in FINS) {
    const d = FINS[k],
      p = A[d.k],
      q = B[d.k];
    set[k] = d.among
      ? valeur(t < 0.5 ? A : B, k)
      : d.rgb
        ? p.map((v, i) => v + (q[i] - v) * t)
        : Math.min(d.max, Math.max(d.min, p + (q - p) * t));
  }
  return lisCiel({ mood: de.mood, weather: (t < 0.5 ? A : B).temps, set });
}

// ---- the window. Everything is measured from the one light photographed in the game, cold steel ; each colour filter of the game is replaced by the 3 x 3 matrix closest to it (2 to 6 levels out of 255 on average)
const F = {
  [N + "norsca"]: [
    [0.52, -0.06, 0.15],
    [0, 0.65, 0.03],
    [0.1, 0.13, 0.92],
  ],
  [N + "ogre_kingdoms"]: [
    [1.01, -0.08, 0.03],
    [-0.04, 0.87, 0.04],
    [-0.02, -0.01, 1.06],
  ],
  [N + "kislev"]: [
    [0.67, -0.06, 0.14],
    [0.01, 0.76, 0],
    [0.1, 0.12, 1.02],
  ],
  [N + "sylvania"]: [
    [0.55, -0.06, 0.15],
    [0.03, 0.6, 0.13],
    [0.05, 0.04, 0.9],
  ],
  [N + "darklands"]: [
    [0.8, 0.03, -0.03],
    [0, 0.62, 0.02],
    [-0.01, -0.02, 0.62],
  ],
  [E + "woodelves"]: [
    [0.78, -0.09, 0.04],
    [-0.05, 0.75, 0.02],
    [-0.04, -0.04, 0.97],
  ],
  [E + "badlands"]: [
    [1.02, -0.06, 0.01],
    [-0.03, 0.93, 0.01],
    [-0.02, -0.04, 0.96],
  ],
};
const DOME = { "02": [119, 139.5, 228.7], "03": [209.2, 335.5, 484.2] },
  fois = (a, b) => a.map((l) => b[0].map((_, j) => l.reduce((s, v, k) => s + v * b[k][j], 0)));
const inverse = (m) => {
  const [[a, b, c], [d, e, f], [g, h, i]] = m,
    D = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  return [
    [e * i - f * h, c * h - b * i, b * f - c * e],
    [f * g - d * i, a * i - c * g, c * d - a * f],
    [d * h - e * g, b * g - a * h, a * e - b * d],
  ].map((l) => l.map((v) => v / D));
};
const LUMA = [0.2126, 0.7152, 0.0722],
  satur = (s) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => LUMA[j] * (1 - s) + (i === j ? s : 0))),
  diag = (v) => v.map((x, i) => v.map((_, j) => (i === j ? x : 0)));
const ACIER = CIELS.steel,
  SIN = (d) => Math.sin((d * Math.PI) / 180),
  nu = fois(inverse(satur(ACIER.sat)), inverse(F[ACIER.filtre]));
// How much of each setting the eye gets : the fourteen lights photographed in the game on 28 December 2026, over a meadow and a town each, against the same places here. The game evens its lights out : a sun twice as strong shows as 1.4,
// a sky or a fill twice as strong as 1.15, and an overcast sky hardly shows. One rule for all of them ; the gap went from 13.5 to 6.6 levels out of 255 (7.1 to 7.9 on a light the rule had not seen)
const VU = { force: 0.5, teint: 0.4, ciel: 0.2, remplit: 0.2, dome: 0.1 },
  PAREIL = [1, 1, 1];
/** what those photographs add to the matrix of each filter, channel by channel */
const RESTE = {
  [N + "ogre_kingdoms"]: [0.98, 1.1, 1.27],
  [E + "woodelves"]: [1.01, 1.07, 1.14],
  [N + "kislev"]: [0.98, 1.01, 1.09],
  [N + "sylvania"]: [1, 1.06, 1.1],
  [N + "darklands"]: [0.81, 0.92, 1.28],
  [E + "badlands"]: [1.05, 1.07, 1.27],
};
/** settings -> a light of rendu.js */
export function pourEcran(s) {
  const G = PHOTO,
    M = fois(fois(F[s.filtre], satur(s.sat)), nu).map((l, i) => {
      const t = l[0] + l[1] + l[2],
        o = l.map((v, j) => (i === j ? 0 : v * CROISE));
      o[i] = t - o[0] - o[1] - o[2];
      return o.map((v) => v * (RESTE[s.filtre] || PAREIL)[i]);
    }),
    sol = s.soleil.map(
      (v, i) =>
        (v / ACIER.soleil[i]) ** VU.teint *
        (s.force / ACIER.force) ** VU.force *
        (SIN(s.haut) / SIN(ACIER.haut)) ** 0.5,
    ),
    ci = DOME[s.dome].map(
      (v, i) =>
        (v / DOME[ACIER.dome][i]) ** VU.dome *
        (s.ciel / ACIER.ciel) ** VU.ciel *
        (s.remplit / ACIER.remplit) ** VU.remplit,
    );
  const v = s.voile.map((x, i) => (x * G.brume[i]) / ACIER.voile[i]),
    loin = s.net / ACIER.net,
    fort = Math.min(0.95, G.brume[3] * (s.brume / ACIER.brume) ** 0.6);
  return {
    soleil: fois(M, fois(G.soleil, diag(sol))),
    ciel: fois(M, fois(G.ciel, diag(ci))),
    brume: [...v, fort],
    loin: [G.loin[0] * loin, G.loin[1] * loin, G.loin[2], G.loin[3]],
    leve: [...M.map((l) => Math.max(0, l[0] * G.leve[0] + l[1] * G.leve[1] + l[2] * G.leve[2])), G.leve[3]],
    ton: G.ton,
    fond: G.fond.map((x, i) => Math.min(1, x * (0.5 + (0.5 * v[i]) / G.brume[i]))),
    fin: [
      s.con / ACIER.con,
      s.blanc,
      Math.min(0.5, Math.max(0, G.fin[2] + (s.nappe - ACIER.nappe) * 0.16)),
      G.fin[3] + s.monte,
    ],
    eclat: [s.r, s.v, s.b],
  }; // contrast, snow lying on the land, low mist and the height it reaches ; then the three colours
}
const mele = (L, P) => {
  const f = (a, k) =>
      Array.isArray(a[0])
        ? a[0].map((_, i) =>
            f(
              a.map((x) => x[i]),
              k,
            ),
          )
        : a.reduce((s, x, i) => s + x * P[i], 0),
    o = {};
  for (const k in L[0])
    o[k] = f(
      L.map((l) => l[k]),
      k,
    );
  return o;
};

// ---- where each light reigns
export const cleCiel = (l) =>
    l
      ? JSON.stringify([l.mood, l.sun || 0, l.shade || 0, l.warmth || 0, l.haze || 0, l.weather || "", l.set || 0])
      : "",
  communDe = (c) => c.campagne?.light || { mood: DEPART };
const faits = new WeakMap(),
  faitsJ = new WeakMap();
/** the round areas that cover the lands of each light : [{ light, regions, rounds: [{ x, z, r0, r1 }], covered }]. A land that has the light of the map needs none on the screen.
 *  jeu : the game needs areas for the light of the map too, side by side with the others, as in its own maps (common: true). Its global light stays the one of the game : with ours in its place, on 26 December 2026, every shadow lost the light of the sky */
export function zonesDe(c, jeu = false) {
  const faits_ = jeu ? faitsJ : faits,
    memo = faits_.get(c.regions);
  if (memo && memo.n === c.partageN && memo.g === cleCiel(communDe(c))) return memo.o;
  const g = cleCiel(communDe(c)),
    P = new Map();
  for (const r of c.regions)
    if (r.light && cleCiel(r.light) !== g) {
      const k = cleCiel(r.light);
      P.has(k) || P.set(k, { light: r.light, regions: [], rounds: [], covered: 1 });
      P.get(k).regions.push(r.id);
    }
  const o = [...P.values()].slice(0, MAXI - 1);
  if (!o.length) {
    if (jeu) {
      const LX = c.W * c.UX,
        LZ = c.H * c.UZ,
        r = Math.hypot(LX, LZ) / 2;
      o.push({
        light: communDe(c),
        regions: [],
        covered: 1,
        common: true,
        rounds: [
          {
            x: +(LX / 2).toFixed(3),
            z: +(LZ / 2).toFixed(3),
            r0: +Math.max(140, r + 40).toFixed(2),
            r1: +Math.max(180, r + 80).toFixed(2),
            n: 1,
          },
        ],
      });
    }
    faits_.set(c.regions, { n: c.partageN, g, o });
    return o;
  }
  if (jeu) o.push({ light: communDe(c), regions: [], rounds: [], covered: 1, common: true });
  // one pass over the map for all the lights : which one holds each hex, then how far each hex is from the rim of its light
  const { a, w, h } = c.C.P,
    X = c.UX,
    Z = c.UZ,
    d = Math.hypot(X, Z),
    deR = new Uint8Array(65536);
  if (jeu) deR.fill(o.length);
  o.forEach((z, n) => {
    for (const k of z.regions) deR[k] = n + 1;
  });
  const A = new Uint8Array(w * h);
  let x0 = w,
    x1 = -1,
    y0 = h,
    y1 = -1;
  for (let k = 0; k < A.length; k++) {
    const v = deR[a[k]];
    if (v) {
      A[k] = v;
      const q = k % w;
      if (q < x0) x0 = q;
      if (q > x1) x1 = q;
      const l = (k - q) / w;
      if (l < y0) y0 = l;
      y1 = l;
    }
  }
  const D = new Float32Array(w * h),
    v = (k, i, j, m, pas) => (i < 0 || j < 0 || i >= w || j >= h ? 1e6 : (A[m] === A[k] ? D[m] : 0) + pas);
  for (let k = 0; k < D.length; k++) if (A[k]) D[k] = 1e6;
  for (let j = y0; j <= y1; j++)
    for (let i = x0; i <= x1; i++) {
      const k = j * w + i;
      if (A[k])
        D[k] = Math.min(
          D[k],
          v(k, i - 1, j, k - 1, X),
          v(k, i, j - 1, k - w, Z),
          v(k, i - 1, j - 1, k - w - 1, d),
          v(k, i + 1, j - 1, k - w + 1, d),
        );
    }
  for (let j = y1; j >= y0; j--)
    for (let i = x1; i >= x0; i--) {
      const k = j * w + i;
      if (A[k])
        D[k] = Math.min(
          D[k],
          v(k, i + 1, j, k + 1, X),
          v(k, i, j + 1, k + w, Z),
          v(k, i + 1, j + 1, k + w + 1, d),
          v(k, i - 1, j + 1, k + w - 1, d),
        );
    }
  const cases = o.map(() => []),
    tout = new Float64Array(o.length),
    fait = new Float64Array(o.length),
    pris = new Uint8Array(w * h);
  for (let j = y0; j <= y1; j++)
    for (let i = x0; i <= x1; i++) {
      const k = j * w + i;
      if (A[k]) {
        tout[A[k] - 1]++;
        const s = (D[k] / 4) | 0;
        if (s > 1 ? i % s === 0 && j % s === 0 : (i + j) % 2 === 0 || D[k] < 3) cases[A[k] - 1].push(k);
      }
    }
  o.forEach((z, n) => {
    if (!cases[n]) return;
    for (const k of Float64Array.from(cases[n], (k) => -Math.round(D[k] * 64) * 16777216 + k)
      .sort()
      .map((q) => ((q % 16777216) + 16777216) % 16777216)) {
      if (pris[k]) continue;
      if (fait[n] >= tout[n] * (z.common ? 0.985 : 0.94) || z.rounds.length >= (z.common ? 120 : 60)) break;
      const q = k % w,
        l = (k / w) | 0,
        r0 = Math.max(2.5, D[k] + Math.min(5, D[k] * 0.3)),
        nx = Math.ceil(r0 / X),
        nz = Math.ceil(r0 / Z),
        vus = [],
        gros = Math.floor(r0 / 10);
      if (gros > 1) {
        let s = 0,
          m = 0;
        for (let j = Math.max(0, l - nz); j <= Math.min(h - 1, l + nz); j += gros)
          for (let i = Math.max(0, q - nx); i <= Math.min(w - 1, q + nx); i += gros) {
            if (Math.hypot((i - q) * X, (j - l) * Z) > r0) continue;
            m++;
            const e = j * w + i;
            if (A[e] === n + 1 && !pris[e]) s++;
          }
        if (s * gros * gros < r0 * r0 * 0.7) continue;
      } // a rough look first : a wide area is long to count hex by hex
      for (let j = Math.max(0, l - nz); j <= Math.min(h - 1, l + nz); j++)
        for (let i = Math.max(0, q - nx); i <= Math.min(w - 1, q + nx); i++) {
          const e = j * w + i;
          if (A[e] === n + 1 && !pris[e] && Math.hypot((i - q) * X, (j - l) * Z) <= r0 + 0.4) vus.push(e);
        }
      if (vus.length < Math.max(3, r0 * r0 * 0.8)) continue;
      for (const e of vus) pris[e] = 1;
      fait[n] += vus.length;
      z.rounds.push({
        x: +((q + 0.5) * X).toFixed(3),
        z: +((h - l - 0.5) * Z).toFixed(3),
        r0: +Math.max(0.5, r0 - FONDU(r0) / 2).toFixed(2),
        r1: +(r0 + FONDU(r0) / 2).toFixed(2),
        n: vus.length,
      });
    }
    z.covered = tout[n] ? fait[n] / tout[n] : 1;
  });
  // the game holds about 250 areas on one map : beyond that, the smallest go first, and no light ever loses its last one
  const tous = o.flatMap((z, n) => z.rounds.slice(1).map((q) => [q, z, n])).sort((a, b) => a[0].n - b[0].n);
  let trop = tous.length + o.length - MAXI;
  for (const [q, z, n] of tous) {
    if (trop-- <= 0) break;
    z.rounds.splice(z.rounds.indexOf(q), 1);
    fait[n] -= q.n;
    z.covered = fait[n] / tout[n];
  }
  faits_.set(c.regions, { n: c.partageN, g, o });
  return o;
}
/** the lights that share a point of the map, and how much of each */
export function partDe(c, x, z) {
  const L = zonesDe(c)
    .map((q) => ({
      light: q.light,
      part: Math.max(
        0,
        ...q.rounds.map((r) => {
          const t = Math.min(1, Math.max(0, (r.r1 - Math.hypot(x - r.x, z - r.z)) / (r.r1 - r.r0)));
          return t * t * (3 - 2 * t);
        }),
      ),
    }))
    .filter((q) => q.part > 0.002)
    .sort((a, b) => b.part - a.part);
  let reste = 1;
  for (const q of L) {
    q.part = Math.min(q.part, reste);
    reste -= q.part;
  }
  if (reste > 0.002) L.push({ light: communDe(c), part: reste });
  return L.filter((q) => q.part > 0.002);
}
/** the light of the window when the camera looks at this point. A map nobody lit keeps the light of the game as it was measured */
export function lumiereEn(c, x, z) {
  if (!c.campagne?.light && !c.regions.some((r) => r.light)) return "game";
  const L = partDe(c, x, z),
    s = L.reduce((a, q) => a + q.part, 0);
  return mele(
    L.map((q) => pourEcran(reglages(q.light))),
    L.map((q) => q.part / s),
  );
}

// ---- the game : its own light file, with ours in the place of its values. Every value is replaced exactly once, or the preparation stops
const f6 = (v) => v.toFixed(6),
  q_ = '"[^"]*"',
  rvb = (v) => `r="${f6(v[0])}" g="${f6(v[1])}" b="${f6(v[2])}"`,
  trois = `r=${q_} g=${q_} b=${q_}`;
export function pourJeu(s, [bas, haut]) {
  return [
    [" sun_direction_elevation", s.haut],
    [" sun_colour_scale", s.force],
    [" ambient_fudge_factor", s.remplit],
    [" dynamic_light_scale", s.feux],
    [" clear_distance", s.net],
    [" height_bottom", bas],
    [" height_top", haut],
    [" height_density", s.nappe],
    [" height_fog_clear_distance", s.nappeNet],
    [" noise", s.bruit],
    [" noise_scroll_speed", s.derive],
    [" wind_dir_degrees", s.vent],
    [" snowing_intensity", s.blanc],
    [" brightness_r", s.r],
    [" brightness_g", s.v],
    [" brightness_b", s.b],
  ]
    .map(([k, v]) => [k + "=" + q_, `${k}="${f6(v)}"`])
    .concat(
      [
        ["sky_colour_scale=" + q_ + " cloud_shadow_texture", `sky_colour_scale="${f6(s.ciel)}" cloud_shadow_texture`],
        ['enabled="true" density=' + q_, `enabled="true" density="${f6(s.brume)}"`],
        ["<sun_colour " + trois, "<sun_colour " + rvb(s.soleil)],
        ["<colour " + trois, "<colour " + rvb(s.voile)],
        ["campaign_sky_cloudy_0[0-9]_base_colour", `campaign_sky_cloudy_${s.dome}_base_colour`],
        ["definition_name=" + q_, `definition_name="${TEMPS[s.temps]}"`],
        ["lut_texture_file=" + q_, `lut_texture_file="${s.filtre}"`],
        ["lut_texture_file_2=" + q_, `lut_texture_file_2="${s.filtre}"`],
      ],
      ["r", "g", "b"].flatMap((k) => [
        [`contrast_${k}=${q_}`, `contrast_${k}="${f6(s.con)}"`],
        [`saturation_${k}=${q_}`, `saturation_${k}="${f6(s.sat)}"`],
      ]),
    );
}
/** the sheet of mist lies at one height for a whole light : as high as it can climb while the open ground and the roads stay as clear as in the first region judged in the game */
export function nappe(sol, routes) {
  if (!sol.length) return [-0.1, 1.4];
  const part = (L, m) => {
    let s = 0,
      n = 0;
    for (const h of L) {
      const f = Math.min(1, Math.max(0, (1.4 + m - h) / 1.5));
      s += f;
      if (f > 0.8) n++;
    }
    return [s / L.length, n / L.length];
  };
  let a = -10,
    b = 25;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2,
      r = routes.length ? part(routes, m) : [0, 0];
    if (part(sol, m)[0] <= 0.488 && r[0] <= 0.315 && r[1] <= 0.1) a = m;
    else b = m;
  }
  return [+(a - 0.1).toFixed(2), +(a + 1.4).toFixed(2)];
}
/** the height of the open sea in the tool. The whole map comes down by as much when it leaves for the game, and the mist with it */
export function niveauMer(c) {
  let n = 0,
    y = 0;
  for (const l of c.lacs || []) {
    if (l.s.size <= n) continue;
    let vu = 0,
      m = 0,
      k = 0;
    const pas = Math.max(1, (l.s.size / 2000) | 0);
    for (const t of l.s)
      if (k++ % pas === 0) {
        vu++;
        if (c.C.T.a[t] === c.cl.mer) m++;
      }
    if (m > vu / 2) {
      n = l.s.size;
      y = l.y;
    }
  }
  return y;
}
/** the light file of the whole map, ready for the preparation, or null when nobody chose a light : ours is then cold steel, as before. */
export const BASE = "Weather/campaign/combi/bretonnia.environment",
  GLOBAL = "Weather/campaign/combi/default.environment";
export function fichierJeu(c, nom) {
  if (!c.campagne?.light && !c.regions.some((r) => r.light)) return null;
  const L = zonesDe(c, true),
    clos = new Set(
      Object.keys(c.cl)
        .filter((n) => /infranchissable|montagne|riviere|lac|mer|navigable/.test(n))
        .map((n) => c.cl[n]),
    ),
    de = new Map(L.flatMap((z, i) => z.regions.map((r) => [r, i]))),
    sol = L.map(() => []),
    routes = sol.map(() => []),
    P = c.C.P.a,
    mer = niveauMer(c);
  for (let k = 0; k < c.W * c.H; k++) {
    const [x, z] = c.centre(k % c.W, (k / c.W) | 0);
    if (clos.has(c.val("T", x, z))) continue;
    const h = c.haut(x, z) - mer;
    if (h <= 0.02) continue;
    const i = de.get(P[k]) ?? L.length - 1;
    sol[i].push(h);
    if (c.val("R", x, z)) routes[i].push(h);
  }
  const un = (light, i) => ({
    env: BASE,
    light: [
      light?.mood || DEPART,
      light?.weather,
      light?.set || light?.warmth || light?.sun || light?.shade || light?.haze ? "tuned" : "",
    ]
      .filter((q) => q && q !== "clear")
      .join("_"),
    nom: `cartographer_${nom.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${i}`,
    change: ((s) =>
      pourJeu(
        s,
        nappe(sol[i], routes[i]).map((v) => +(v + s.monte).toFixed(2)),
      ))(reglages(light)),
  });
  return {
    note: "the lights chosen in The Cartographer",
    global: GLOBAL,
    zones: L.flatMap((q, i) => {
      const e = un(q.light, i);
      return q.rounds.map((o) => ({ ...e, x: o.x, z: o.z, r0: o.r0, r1: o.r1 }));
    }),
  };
}
