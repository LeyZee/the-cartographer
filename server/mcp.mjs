// mcp.mjs - the same gestures as the window, for an AI. Standard MCP over stdio, no library ; starts the map server when it is not running.
// With words after it, the same tools on the command line, for a script : node mcp.mjs guide, tools, help <tool>, <tool> '{...}', run <file>, stop
import { ouverture } from "../app/ouverture.js";
import { campagne } from "../app/campagne.js";
import http from "node:http";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { join } from "node:path";
import { ICI } from "./charger.mjs";
import { marqueDe, tableOuverte } from "./reglages.mjs";
import { HEX_U, borne, hexDe as hexVrai } from "../app/noyau.js";
import { SIGNES } from "../app/lecture.js";
import { GUIDE, REMEDES } from "./guide.mjs";
import { CLIMATS } from "../app/climats.js";
import { CIELS, TEMPS, FINS, lisCiel, melange } from "../app/ciels.js";
import { FIELDS, LOSSES, SIEGES } from "../app/rules.js";
import { BOIS } from "../app/bois.js";
import { APPORTE, BIOMES } from "../app/biomes.js";
import { SCENES } from "../app/scenes.js";
import { PEUPLES, VILLES_DU_JEU as VILLES, peupleDuModele, rangDuModele } from "../app/peuples.js";
import { GENRES, cherche, feux, fiche, nu } from "../app/objets.js";
import { COMPTES, vie } from "../app/vie.js";
import { readFile } from "node:fs/promises";

let PORT = +(process.env.CARTOGRAPHE_PORT || 4530),
  U = `http://127.0.0.1:${PORT}`;
const QUI = (process.env.CARTOGRAPHE_NAME || "AI").slice(0, 24),
  CARTES = process.env.CARTOGRAPHE_CARTES || join(ICI, "maps"),
  SERVEUR = join(ICI, "serveur.mjs");
// ---- the server
const brut = (chemin, corps) =>
  new Promise((bon, non) => {
    const q = http.request(
      U + chemin,
      {
        agent: false /* a line of its own : one kept open may be closed by the server at the very moment it is used again, and the gesture would be lost */,
        method: corps ? "POST" : "GET",
        headers: corps ? { "x-cartographe": "1", "content-type": "application/json" } : {},
      },
      (r) => {
        const l = [];
        r.on("data", (d) => l.push(d));
        r.on("end", () => {
          const b = Buffer.concat(l);
          if (r.headers["content-type"]?.startsWith("image/")) return bon(b);
          let j;
          try {
            j = JSON.parse(b.toString());
          } catch {
            return non(Error("Unreadable answer from the map server"));
          }
          r.statusCode >= 400 ? non(Error(j.error || "Error " + r.statusCode)) : bon(j);
        });
      },
    );
    q.on("error", non);
    corps && q.write(JSON.stringify(corps));
    q.end();
  });
let depart = null;
const debout = () =>
  brut("/api/ping").then((r) => {
    if (r.app !== "cartographe" || (r.maps && r.maps !== marqueDe(CARTES)))
      throw Error("Port " + PORT + " is used by other maps, or by another program");
  });
const rejoint = async () => {
  const o = await tableOuverte(CARTES);
  if (o && o.port !== PORT) {
    PORT = o.port;
    U = `http://127.0.0.1:${PORT}`;
  }
  return debout();
};
async function veille() {
  try {
    return await rejoint();
  } catch {} // nobody there, or not our maps : the server started here finds a free place by itself
  // the very first start of a fresh copy draws the example map before it answers : up to a minute on a slow computer
  depart ||= (async () => {
    let parti = false,
      apres = 0;
    const s = spawn(process.execPath, [SERVEUR, "--port", String(PORT), "--repos"], {
      env: { ...process.env, CARTOGRAPHE_CARTES: CARTES },
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    });
    s.on("exit", () => {
      parti = true;
    });
    s.on("error", () => {
      parti = true;
    });
    s.unref();
    for (let i = 0; i < 600; i++) {
      await new Promise((r) => setTimeout(r, 150));
      try {
        return await rejoint();
      } catch {}
      if (parti && ++apres > 40) break;
    }
    throw Error("The map server did not start");
  })().finally(() => {
    depart = null;
  });
  return depart;
}
const api = async (c, b) => {
  await veille();
  return brut(c, b);
};

// ---- hexes outside, engine units inside
let courante = process.env.CARTOGRAPHE_MAP || null;
const etats = new Map(),
  connus = new Map();
/** on the command line every call is a program of its own : nothing is remembered from one to the next */
const LIGNE = process.argv.length > 2,
  enUsage = (n) =>
    LIGNE ? `Give "map": "${n}" in every call from here, or --map ${n} after it.` : "It is now the map in use.";
async function carte(a) {
  let n = a.map || courante;
  if (!n) {
    const l = (await api("/api/cartes")).map((m) => m.name);
    if (!l.length) throw Error("There is no map yet: node server/exemple.mjs draws the example");
    if (l.length > 1)
      throw Error(
        `Which map? Give "map", one of: ${l.join(", ")}.${LIGNE ? " On the command line each call stands alone, so give it every time." : ""}`,
      );
    n = l[0];
  }
  const e = await api(`/api/carte/${n}/etat`);
  courante = n;
  const k = { n, e, UX: e.u[0] / e.hex[0], UZ: e.u[1] / e.hex[1], H: e.hex[1], W: e.hex[0] };
  etats.set(n, k);
  return k;
}
const vers = (k, p, quoi = "position") => {
    if (typeof p === "string") {
      const s = p.toLowerCase(),
        l = [
          ...k.e.towns.map((t) => ({ n: t.en, f: t.nom, x: t.x, z: t.z })),
          ...k.e.landmarks.map((t) => ({ n: t.nom, x: t.x, z: t.z })),
        ],
        t = l.find((t) => t.n.toLowerCase() === s || t.f?.toLowerCase() === s);
      if (!t) throw Error(`No town or landmark called "${p}". Known: ${l.map((t) => t.n).join(", ")}`);
      return [t.x, t.z];
    }
    if (!Array.isArray(p) || p.length < 2 || !p.every(Number.isFinite))
      throw Error(`A ${quoi} is [column, row] in hexes, or the name of a town or landmark`);
    if (p[0] < 0 || p[1] < 0 || p[0] > k.W || p[1] > k.H)
      throw Error(`Hex ${p.join(", ")} is off the map, which is ${k.W} columns by ${k.H} rows`);
    return [
      +(Math.min(k.W - 0.01, p[0] + 0.5) * k.UX).toFixed(3),
      +(
        Math.max(0.01, k.H - p[1] - (Number.isInteger(p[0]) && p[0] & 1 ? 0 : 0.5)) * k.UZ -
        (p[1] === 0 && p[0] & 1 ? 0.01 : 0)
      ).toFixed(3),
    ]; // every odd column sits half a hex higher
  },
  hexDe = (k, x, z) => {
    const [q, l] = hexVrai(k, x, z);
    return [q, borne(l, 0, k.H - 1)];
  },
  u = (h) => (h == null ? undefined : +(h * HEX_U).toFixed(3)),
  ligne = (k, P) => {
    if (!Array.isArray(P) || !P.length) throw Error("points is a list of [column, row] hexes");
    return (Number.isFinite(P[0]) ? [P] : P).map((p) => vers(k, p, "point"));
  };
const CLASSES = {
  plaine: "plain",
  prairie: "meadow",
  collines: "hills",
  bois: "woods",
  foret_dense: "deep forest",
  marais: "marsh",
  montagne: "mountain, closed to armies",
  infranchissable: "rock, closed to armies",
  vallee_ou_passe: "pass",
  riviere: "river armies wade (86% of a turn, they never stop in it)",
  riviere_infranchissable: "deep river, closed to armies",
  fleuve_navigable: "navigable river",
  lac: "lake",
  mer: "sea",
  foret_infranchissable: "closed forest",
  bois_infranchissable: "closed woods",
  collines_boisees: "wooded hills",
};
const paysDe = (k, n) => {
  const s = String(n).toLowerCase(),
    r = k.e.regions.find((r) => r.name?.toLowerCase() === s || r.town?.toLowerCase() === s);
  if (!r && k.blanc) return { id: String(n) };
  if (!r)
    throw Error(
      k.e.regions.length
        ? `No region called "${n}". list_regions gives them`
        : "This map has no region yet: share_land draws them",
    );
  return r;
};
const net = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

// ---- every gesture : what the AI writes -> what the core applies
const routeDe = async (k, p) => {
  const j = await api(`/api/carte/${k.n}/road?x=${p[0]}&z=${p[1]}`);
  return j.road && { ...j.road, drawn: j.drawn };
};
const POINTS = {
    type: "array",
    minItems: 1,
    maxItems: 400,
    description: "[column, row], row 0 is north, or names. A smooth curve passes through them",
    items: { anyOf: [{ type: "array", items: { type: "number" }, minItems: 2, maxItems: 2 }, { type: "string" }] },
  },
  LIEU = {
    description: "[column, row] in hexes, or the name of a town or landmark",
    anyOf: [{ type: "array", items: { type: "number" }, minItems: 2, maxItems: 2 }, { type: "string" }],
  },
  N = (d, a, b) => net({ type: "number", description: d, minimum: a, maximum: b }),
  S = (d, e) => net({ type: "string", description: d, enum: e }),
  B = (d) => ({ type: "boolean", description: d });
const SOLS = [
  "grass_dry",
  "grass_flowers",
  "grass_tundra",
  "grass_wet",
  "marsh",
  "mud_dry",
  "mud_wet",
  "sand_rocky",
  "sand_tropical",
  "scree_flowers",
  "scree_mountain",
  "scree_sandy",
  "snow",
  "underlay_forest",
  "underlay_forest_flowers",
  "wasteland_badlands",
  "wasteland_chaos",
];
/** how an object is held : the same words for placing and for moving */
/** the sheet of a model by its path or its file name ; one of the game that this map does not have yet is brought */
const modeleDe = async (k, nom, apporte = true) => {
  if (apporte && /^rigidmodels\/campaign\//.test(nom) && !k.e.models.some((m) => m.model === nom)) {
    await api(`/api/carte/${k.n}/objets`, { model: nom });
    k.e.models = (await api(`/api/carte/${k.n}/etat`)).models;
  }
  const l = k.e.models,
    m =
      l.find((m) => m.model === nom) ||
      l.find((m) => [m.model.split("/").pop(), m.model.split("/").pop().split(".")[0]].includes(nom)) ||
      l.find((m) => m.model === "life:" + nom);
  if (!m) {
    const p = nom
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((q) => q.length > 3),
      v = [...new Set(l.map((m) => m.model.split("/").pop()))]
        .filter((n) => p.some((q) => n.toLowerCase().includes(q)))
        .slice(0, 8);
    throw Error(
      `Unknown model "${nom}". ${v.length ? "Near it on this map: " + v.join(", ") + ". " : ""}list_library has them all, by family, people or word`,
    );
  }
  return m;
};
const TENUE = {
  pitch: N("Tip it forward or back, in degrees", -180, 180),
  roll: N("Tip it to one side, in degrees", -180, 180),
  stretch: {
    type: "array",
    items: { type: "number", minimum: 0.01, maximum: 40 },
    minItems: 3,
    maxItems: 3,
    description: "Width, tallness and depth one by one, 1 is the size of the model. Instead of scale",
  },
  height: N(
    "Over what holds it: 0 stands on it, 1 floats a little over a hex higher, -0.3 is sunk in. With hold fixed, the height itself, as inspect gives it",
    -30,
    40,
  ),
  hold: S(
    "ground: it follows the land when it changes. fixed: it stays at its height whatever the land does. on: it stands on another object and goes where that one goes",
    ["ground", "fixed", "on"],
  ),
  on: S("With hold on: the id of the object it stands on"),
  lit: B("A torch, a brazier, a candle or a chimney burns. True by default when it is placed"),
  slope: N(
    "How much it leans with the slope: 0 upright like a house, 1 laid on the hill like a field or a fence",
    0,
    1,
  ),
};
const tenu = (a) => ({
  ...(a.stretch ? { size: a.stretch } : a.scale != null ? { size: a.scale } : {}),
  ...(a.height != null ? { lift: a.height } : {}),
  ...(a.hold || a.on ? { hold: a.hold || "on" } : {}),
  ...(a.on ? { on: a.on } : {}),
  ...(a.lit != null ? { fire: a.lit } : {}),
  ...(a.slope != null ? { lean: a.slope } : {}),
});
const G = {
  shape_land: [
    "Raise, hollow or level the land along a line or at a point, with a soft edge. It needs amount or level. For whole ranges prefer raise_mountains. A river under it answers by itself: it digs its bed again, goes round what is too high or stops there, and falls where the ground leaves a step.",
    {
      points: POINTS,
      rivers: S(
        "What a river does when the land rises too high over it (default auto: round the hill if there is a way close by, else it stops)",
        ["auto", "gorge", "around", "cut"],
      ),
      radius: N("Reach of the shape on each side, in hexes", 0.5, 50),
      amount: N("Height to add, negative to dig. 1 is a hill, 3 a high hill, 6 a mountain", -10, 15),
      level: N("Instead of amount: bring the land to this height (plains are near 0.5)", -1, 25),
      flat: N("0 for a rounded top, 2 for a flat one", 0, 4),
    },
    ["points", "radius"],
    (k, a) => ({
      op: "shape",
      points: ligne(k, a.points),
      radius: u(a.radius),
      amount: a.amount,
      target: a.level,
      flat: a.flat,
      adapt: 2,
      water: a.rivers,
    }),
  ],
  share_land: [
    "Regions: share the land among the towns, each one taking what its armies reach first, so that borders fall on rivers and crests. Land that already has a region keeps it; a town founded since then takes its part from its neighbours.",
    {
      start_again: B("Forget every border and draw them all anew"),
      tidy: B("Only give the pieces cut off from their region to the neighbour around them"),
      seas: B(
        "Share the open sea instead: each part gets a name, no town and no owner, and touches five regions at most. The lands come first",
      ),
    },
    [],
    (k, a) =>
      a.seas
        ? { op: "seas", ...(a.start_again ? { all: true } : {}) }
        : { op: "regions", ...(a.tidy ? { tidy: true } : a.start_again ? { all: true } : {}) },
  ],
  claim_land: [
    "Give the land along a line, or at a point, to a region: this is how a border is pushed onto a stream, a crest or a wood. The 19 hexes of another town never change hands.",
    { region: S("Name of the region, or of its town"), points: POINTS, radius: N("In hexes", 0.5, 30) },
    ["region", "points", "radius"],
    (k, a) => ({ op: "claim", region: paysDe(k, a.region).id, points: ligne(k, a.points), radius: u(a.radius) }),
  ],
  set_holding: [
    "Say whether a town holds a region. A vassal's castle or a hill fort holds none: it stands on the land of a town, the checks stop asking a region of it, and any land it had goes to its neighbours.",
    {
      town: S("Name of the town, the castle or the fort"),
      holds_a_region: B("true for a town, false for a castle or a fort"),
    },
    ["town", "holds_a_region"],
    (k, a) => ({ op: "holding", town: a.town, land: a.holds_a_region }),
  ],
  set_light: [
    "Light and weather of some regions, or of the whole map. The screen takes the light of the land the camera looks at, and passes softly to the next. The game lights its map the same way. set goes to the last detail; mix goes part of the way to another light. look shows it.",
    {
      light: S(
        "A ready-made light. " +
          Object.entries(CIELS)
            .map(([k, q]) => k + ": " + q.words)
            .join("; ") +
          ". none gives these lands back to the light of the map",
        [...Object.keys(CIELS), "none"],
      ),
      regions: {
        type: "array",
        items: { type: "string" },
        minItems: 1,
        maxItems: 400,
        description: "Names of regions, of their towns, or of whole provinces. Leave it out to light the whole map",
      },
      sun: N("Strength of the sun, -1 to 1", -1, 1),
      shade: N("Light left in the shadows, -1 to 1", -1, 1),
      warmth: N("From cold, -1, to warm, 1", -1, 1),
      haze: N("From clear, -1, to misty, 1", -1, 1),
      weather: S("Another weather than the one of this light", Object.keys(TEMPS)),
      set: {
        type: "object",
        description: `Fine settings of the game's own light file, smallest..greatest (usual) of its 46 campaign lights: ${Object.entries(
          FINS,
        )
          .map(
            ([k, d]) =>
              k +
              " " +
              (d.among
                ? Object.keys(d.among).join("|")
                : d.rgb
                  ? "[r,g,b] 0..1"
                  : d.min + ".." + d.max + (d.usual != null ? " (" + d.usual + ")" : "")),
          )
          .join("; ")}. Seen in the game: ${Object.keys(FINS)
          .filter((k) => FINS[k].seen)
          .join(", ")}; the others not yet`,
      },
      mix: {
        type: "object",
        additionalProperties: false,
        required: ["with", "part"],
        description: "Go part of the way from this light to another",
        properties: {
          with: S("The other ready-made light", Object.keys(CIELS)),
          part: N("0 is this light, 1 the other", 0, 1),
        },
      },
      name: S("A name for this light, 40 letters at most"),
    },
    ["light"],
    async (k, a) => ({
      op: "light",
      ...(a.regions
        ? {
            regions: [
              ...new Set(
                a.regions.flatMap((n) => {
                  const P = k.e.regions.filter(
                    (r) => !r.sea && r.province && r.province.toLowerCase() === n.trim().toLowerCase(),
                  );
                  return P.length ? P.map((r) => r.id) : [paysDe(k, n).id];
                }),
              ),
            ],
          }
        : { all: true }),
      light:
        a.light === "none"
          ? null
          : ((q) => (a.mix ? net({ ...melange(q, { mood: a.mix.with }, a.mix.part), name: a.name }) : q))(
              lisCiel(
                net({
                  mood: a.light,
                  sun: a.sun,
                  shade: a.shade,
                  warmth: a.warmth,
                  haze: a.haze,
                  weather: a.weather,
                  set: a.set,
                  name: a.name,
                }),
              ),
            ),
    }),
  ],
  set_province: [
    "Put regions in a province, or give one region another name. The provinces of the game hold four regions at most, side by side.",
    {
      regions: {
        type: "array",
        items: { type: "string" },
        minItems: 1,
        maxItems: 50,
        description: "Names of regions, or of their towns",
      },
      province: S("Name of the province; empty takes them out of theirs"),
      name: S("Another name, for one region or one sea"),
      capital: B("true: this one region leads its province. Choose the one whose town is a city"),
      owner: S(
        'Who holds them: a name, or the name or key of a faction of the game (list_factions). Empty leaves it to nobody, and a test gives it a free faction of the same people; "Ruins" asks for a ruin',
      ),
      climate: S("What the game takes the land for; without it the ground decides", Object.keys(CLIMATS)),
      secret: B("true: a hideout, never shown on the minimap nor on the pictures made for the game"),
      playable: S(
        "Whether its land wears its colour on the minimap. auto, the default: yes where an army can stand and reach its town, by land or by sea; the rest is scenery, bare parchment. always: for a land reached by a portal or a script. never: scenery",
        ["auto", "always", "never"],
      ),
    },
    ["regions"],
    async (k, a) => {
      let f;
      if (a.owner) {
        const n = a.owner.trim().toLowerCase(),
          l = (await api("/api/factions")).filter((q) => q.key === n || q.name.toLowerCase() === n);
        if (l.length > 1 && !l.some((q) => q.key === n)) {
          const d = l.filter((q) => q.start);
          if (d.length !== 1)
            throw Error(`Several factions bear this name, give the key: ${l.map((q) => q.key).join(", ")}`);
          f = d[0];
        } else f = l[0];
      }
      return {
        op: "province",
        regions: a.regions.map((n) => paysDe(k, n).id),
        province: a.province,
        name: a.name,
        owner: f ? f.name : a.owner,
        faction: f?.key,
        climate: a.climate,
        capital: a.capital,
        secret: a.secret,
        play: a.playable && { auto: "", always: "yes", never: "no" }[a.playable],
      };
    },
  ],
  smooth_land: [
    "Smooth, or roughen, the land along a line, or bring its slopes down to an angle.",
    {
      points: POINTS,
      radius: N("In hexes", 0.5, 20),
      strength: N("0.1 light, 0.5 strong", 0.02, 1),
      roughen: B("Roughen instead of smoothing"),
      steepest: N(
        "Instead of smoothing: no slope steeper than this many degrees, the rest is left alone. 17 suits a place where armies stop. Repeat it on high cliffs",
        3,
        60,
      ),
    },
    ["points", "radius"],
    (k, a) => ({
      op: "sculpt",
      ...(a.steepest != null ? { mode: "slope", angle: a.steepest } : { mode: a.roughen ? "roughen" : "smooth" }),
      points: ligne(k, a.points),
      radius: u(a.radius),
      strength: a.strength ?? 0.3,
      adapt: 2,
    }),
  ],
  raise_mountains: [
    "Raise a mountain range along a crest line: foothills, rock, snow, closed ground, and the game's own mountains standing on it.",
    {
      points: POINTS,
      height: N("4 is a good range, 7 a towering one", 1, 12),
      width: N("Full width with its foothills, in hexes", 3, 40),
      mountains: B("Stand the game's mountain models on it (default true)"),
    },
    ["points"],
    (k, a) => ({
      op: "ridge",
      points: ligne(k, a.points),
      height: a.height ?? 4.2,
      width: u(a.width ?? 11),
      mountains: a.mountains ?? true,
    }),
  ],
  carve_pass: [
    "Carve a pass that armies can walk, from one valley to another. Keep it at least 3 hexes wide.",
    {
      points: POINTS,
      width: N(
        "Width of the floor, in hexes. The passage check measures comes out a little narrower: 4.3 for 5",
        1.5,
        15,
      ),
      rise: N("How much it climbs in its middle", 0, 5),
      cliffs: B("Cliffs on both sides (default true)"),
      road: B("A road along the floor"),
    },
    ["points"],
    (k, a) => ({
      op: "pass",
      points: ligne(k, a.points),
      width: u(a.width ?? 4.5),
      rise: a.rise ?? 0.6,
      cliffs: a.cliffs ?? true,
      road: a.road ?? false,
    }),
  ],
  fix_bridge: [
    "Bring both banks of a bridge to the height of its deck, when check says the ground covers it or that it hangs. One gesture, exact; the bridge itself does not move.",
    { bridge: LIEU },
    ["bridge"],
    async (k, a) => {
      const [x, z] = vers(k, a.bridge),
        l = (await controle(k)).warnings
          .filter((w) => w.fix)
          .map((w) => [Math.hypot(w.x - x, w.z - z), w])
          .sort((p, q) => p[0] - q[0]);
      if (!l.length) throw Error("Every bridge meets its banks");
      if (l[0][0] > u(8))
        throw Error(`No bridge to fix within 8 hexes: the nearest is at hex ${l[0][1].hex.join(", ")}`);
      return l[0][1].fix;
    },
  ],
  build_ramp: [
    "Build a ramp: an even climb from the ground of the first point to the ground of the last. Use it where an army must reach a plateau, a terrace or a town on a height.",
    {
      points: POINTS,
      width: N("Width in hexes, 3 lets an army breathe", 1.5, 15),
      open: B("Open it to armies, even through closed rock (default true)"),
    },
    ["points"],
    (k, a) => ({ op: "ramp", points: ligne(k, a.points), width: u(a.width ?? 3.6), open: a.open ?? true }),
  ],
  move_land: [
    "Move a whole piece of land, turned if you like: its relief, grounds, woods, towns, roads, whole rivers and lakes, regions and armies go with it. The hole closes by itself, with sea around an island. It refuses to cut a town, a lake or a river, to cover a town, and to leave the map.",
    {
      outline: {
        ...POINTS,
        minItems: 3,
        description: "The line around the land, [column, row] hexes, at least 3 hexes away from any town",
      },
      by: {
        type: "array",
        items: { type: "number" },
        minItems: 2,
        maxItems: 2,
        description: "How far: columns east, rows south",
      },
      turn: N("Degrees, clockwise seen from above", -360, 360),
      edge: N("Hexes over which its edge melts into the new ground, default 2.5", 0.5, 12),
    },
    ["outline"],
    (k, a) => ({
      op: "land",
      zone: ligne(k, a.outline),
      dx: +((a.by?.[0] || 0) * k.UX).toFixed(3),
      dz: +(-(a.by?.[1] || 0) * k.UZ).toFixed(3),
      turn: a.turn || 0,
      fade: a.edge ?? 2.5,
    }),
  ],
  draw_river: [
    "Draw a river. It digs its bed and flows from its higher end to its lower one without ever climbing. Existing roads that meet it are bridged. An end within 1.5 hexes of a river, a lake, the sea or the edge is tied to it: a real confluence, at the right level, turned the way the water goes. The answer says what each end was tied to.",
    {
      points: POINTS,
      width: N("In hexes: 0.8 a stream, 1.4 a river, 3 a great river", 0.4, 8),
      name: S("Name of the river"),
      crossable: B(
        "Whether armies can wade it: about 86% of a turn, and no army can stop in the water. By default only narrow ones; wide ones are crossed by their bridges. A road over any river makes it quick.",
      ),
      keep_direction: B("Flow in the order of the points, whatever the ground says"),
      attach: B("Tie the ends to what lies within 1.5 hexes (default true)"),
    },
    ["points"],
    (k, a) => ({
      op: "river",
      natural: true,
      bridges: true,
      join: true,
      snap: a.attach === false ? undefined : u(1.5),
      points: ligne(k, a.points),
      width: u(a.width ?? 1.4),
      name: a.name,
      crossable: a.crossable,
      keepDirection: a.keep_direction,
    }),
  ],
  bend_river: [
    "Give a river that is already on the map another course. The first and the last point lie on the river, the others say where it goes between them: only that stretch changes, its old bed is filled. To move its source or its mouth, put one end of the line on the river and the other where it should start or end. A new source is a narrow spring that widens downstream. Bridges of drawn roads follow; a road that was painted on the first map may need a bridge or a ford: run check.",
    {
      points: POINTS,
      river: S("Name of the river, when two run close to each other"),
      end: S(
        "When one end of the line is not on the river: is it the new source or the new mouth? By default the nearer one",
        ["source", "mouth"],
      ),
    },
    ["points"],
    (k, a) => {
      const q =
        a.river &&
        (k.e.rivers || []).find((r) => r.id === a.river || (r.name || "").toLowerCase() === a.river.toLowerCase());
      if (a.river && !q) throw Error("There is no river called " + a.river);
      return {
        op: "bend",
        follow: true,
        join: true,
        points: ligne(k, a.points),
        target: q?.id,
        name: q?.name,
        end: a.end,
      };
    },
  ],
  set_river: [
    "Say who crosses a river, from its source to its mouth: armies on foot, armies by its bridges only, or ships. Ships need 2 hexes of width. For now the export only closes such a river to armies: ships cannot enter it in the game yet.",
    {
      river: S("Name of the river"),
      crossing: S(
        "ford: armies wade it, about 86% of a turn (some 2,160 points, seen in game, when the best lord has 2,518). An army that has marched before is turned back and loses the movement it had left, so give a way that matters a bridge. deep: only by its bridges. ships: navigable, armies use its bridges",
        ["ford", "deep", "ships"],
      ),
    },
    ["river", "crossing"],
    (k, a) => {
      const q = (k.e.rivers || []).find(
        (r) => r.id === a.river || (r.name || "").toLowerCase() === a.river.toLowerCase(),
      );
      if (!q) throw Error("There is no river called " + a.river);
      return { op: "current", target: q.id, name: q.name, kind: a.crossing };
    },
  ],
  draw_road: [
    "Draw a road. Cross a river straight and where it is narrow, 1.2 hexes or less: the game lays its bridge over one hex of water, so put a point of the road just before and one just after. It evens the ground, clears trees and builds bridges over water: the road straightens to the way of its hexes one hex before the bridge and one after, and the deck lies on that line. Over a river ships sail, the bridge is a block of at least 6 water hexes, laid by itself: the answer gives its size and says if it misses a bank. That rule was read on the Immortal Empires, not yet tried in game with a map from here.",
    {
      points: POINTS,
      kind: S(
        "A great road is wide and beaten, a path is a trace in the grass, a foot path is only drawn: it changes no hex and no march, builds no bridge, and leads from a road to a gate, a farm, a chapel or a quay (default road)",
        ["great", "road", "path", "foot"],
      ),
      width: N("In hexes; by default the kind decides", 0.16, 2),
      name: S("Name of the road"),
      attach: B(
        "Tie the ends to the town, road end, crossroads or road within 1.5 hexes: a real crossroads (default true)",
      ),
      find_the_way: B("Go round lakes, cliffs and steep ground between the points (default false: the line as given)"),
    },
    ["points"],
    (k, a) => ({
      op: "road",
      points: ligne(k, a.points),
      snap: a.attach === false ? undefined : u(1.5),
      ...(a.width ? { width: u(a.width) } : {}),
      kind: a.kind || "road",
      tidy: true,
      square: 3,
      name: a.name,
      guide: a.find_the_way || undefined,
    }),
  ],
  move_road: [
    "Lead a road that is already on the map, painted or drawn, another way. The first and the last point lie on that road, the others say where it goes between them. It goes round lakes and cliffs by itself and bridges the rivers it meets; the old bed is wiped off. Both ends must be on the same stretch, between two crossroads.",
    { points: POINTS, straight: B("Follow the line exactly, without going round anything") },
    ["points"],
    async (k, a) => {
      const P = ligne(k, a.points),
        r = await routeDe(k, P[0]);
      if (P.length < 2 || !r) throw Error("The first point must lie on a road");
      const pres = (p) =>
          r.P.reduce(
            (m, q, i) => {
              const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
              return d < m[0] ? [d, i] : m;
            },
            [1e9, 0],
          ),
        [, i] = pres(P[0]),
        [e, j] = pres(P.at(-1));
      if (e > 1.5)
        throw Error(
          "The last point is not on the same stretch of road: a crossroads lies between them. Move each side on its own",
        );
      if (Math.abs(i - j) < 3) throw Error("The two ends are too close to each other");
      const old = r.P.slice(Math.min(i, j), Math.max(i, j) + 1).map((p) => p.map((v) => +v.toFixed(3)));
      return {
        op: "reroute",
        old,
        points: [r.P[i], ...P.slice(1, -1), r.P[j]].map((p) => p.map((v) => +v.toFixed(3))),
        width: +(r.demi * 2).toFixed(3),
        square: 3,
        free: a.straight || undefined,
      };
    },
  ],
  smooth_road: [
    "Put a road that wanders back in the line of the game's own roads: its small bends go, it never turns by 120 degrees between two hexes, and it keeps its ends, its bridges and its distance from the other roads. The hexes themselves are corrected, since the game lays its road on them. Give one point on the road; the stretch goes from one crossroads or dead end to the next.",
    { points: POINTS, strength: N("2 by default; more pulls it straighter", 0.5, 12) },
    ["points"],
    async (k, a) => {
      const P = ligne(k, a.points),
        q = await api(`/api/carte/${k.n}/road?x=${P[0][0]}&z=${P[0][1]}&smooth=${a.strength ?? 2}`),
        f = (L) => L.map((p) => p.map((v) => +v.toFixed(3)));
      if (!q.road) throw Error("There is no road at this place");
      if (!q.smooth) throw Error("Nothing better fits here: the road is too short, or closed in by rock and water");
      return {
        op: "reroute",
        old: f(q.smooth.old),
        points: f(q.smooth.P),
        width: +(q.road.demi * 2).toFixed(3),
        free: true,
        clean: true,
        square: 3,
      };
    },
  ],
  erase_road: [
    "Wipe a road off the map: its drawing, its passage and its bridges. With one point and no radius, the whole stretch goes, from one crossroads or dead end to the next, and never another drawn road, even one that touches it; with a radius, only what lies under the line.",
    { points: POINTS, radius: N("In hexes: a brush instead of a whole stretch", 0.5, 20) },
    ["points"],
    async (k, a) => {
      const P = ligne(k, a.points);
      if (a.radius) return { op: "unroad", points: P, radius: u(a.radius) };
      const r = await routeDe(k, P[0]);
      if (!r) throw Error("There is no road at this place");
      return {
        op: "unroad",
        stretch: true,
        points: r.P.map((p) => p.map((v) => +v.toFixed(3))),
        ends: r.bouts.map((b) => (b === "cross" ? 0 : 1)),
        road: r.drawn || "",
      };
    },
  ],
  bulldoze: [
    "Take away everything under a brush, along a line or at a point: objects, trees, mountains, roads with their bridges, rivers, lakes and seas. A river is cut from bank to bank, its bed closes level with the banks, and both ends thin out. One undo brings all of it back. A town or an army stays unless it is named: the answer lists those left under the brush. The relief itself does not move.",
    {
      points: POINTS,
      radius: N("In hexes", 0.5, 24),
      kinds: {
        type: "array",
        items: { type: "string", enum: ["objects", "trees", "mountains", "roads", "water"] },
        description: "Only these families (default all)",
      },
      towns: { type: "array", items: { type: "string" }, description: "Towns to raze, by name" },
      armies: { type: "array", items: { type: "string" }, description: "Armies to remove, by id" },
    },
    ["points", "radius"],
    (k, a) => ({
      op: "bulldoze",
      points: ligne(k, a.points),
      radius: u(a.radius),
      ...(a.kinds ? { kinds: a.kinds } : {}),
      ...(a.towns?.length ? { towns: a.towns } : {}),
      ...(a.armies?.length ? { armies: a.armies } : {}),
    }),
  ],
  tint_ground: [
    "Tint the ground without changing its texture: wide soft patches that break its repetition. land does it by itself (damp ground darker, backs of hills lighter, roadsides worn). The game's own map keeps three quarters of its land neutral and uses next to no colour. Not seen in game yet.",
    {
      points: POINTS,
      radius: N("In hexes. Wide is better: 6 to 20", 1, 40),
      mode: S("Default land", ["land", "light", "dark", "colour", "clear"]),
      colour: S("#rrggbb, with mode colour"),
      strength: N("Default 0.5", 0.05, 1),
      soft_edge: N("Default 0.8", 0.35, 1),
    },
    ["points", "radius"],
    (k, a) => ({
      op: "tint",
      points: ligne(k, a.points),
      radius: u(a.radius),
      mode: a.mode || (a.colour ? "colour" : "land"),
      colour: a.colour,
      strength: a.strength ?? 0.5,
      edge: a.soft_edge ?? 0.8,
    }),
  ],
  paint_snow: [
    "Lay snow on the ground, or melt it: more or less than the height alone gives. Thin on roads and around towns.",
    {
      points: POINTS,
      radius: N("In hexes", 0.5, 40),
      mode: S("Default lay. clear: as the height says", ["lay", "melt", "clear"]),
      strength: N("Default 0.8", 0.05, 1),
      soft_edge: N("Default 0.5", 0.1, 1),
    },
    ["points", "radius"],
    (k, a) => ({
      op: "mark",
      what: "snow",
      points: ligne(k, a.points),
      radius: u(a.radius),
      mode: a.mode || "lay",
      strength: a.strength ?? 0.8,
      edge: a.soft_edge ?? 0.5,
    }),
  ],
  set_land_rule: [
    "Say hex by hex what the land does, over what it says by itself: its climate, the losses of armies that stop there, the kind of battlefield, the look of corruption. guide rules says how to choose.",
    {
      rule: S("Which one", ["climate", "losses", "battles", "corruption"]),
      value: S(
        "Empty: as the land says. corruption: spread or guard. The others: a key; a wrong one gets the whole list back",
      ),
      points: POINTS,
      radius: N("In hexes, default 3", 0.5, 40),
      whole_region: B("Fill the whole region under each point instead"),
    },
    ["rule", "points"],
    (k, a) => ({
      op: "mark",
      what: a.rule,
      points: ligne(k, a.points),
      radius: u(a.radius ?? 3),
      ...(a.rule === "corruption" ? { mode: a.value || "clear", strength: 1 } : { value: a.value || "" }),
      ...(a.whole_region ? { whole: true } : {}),
    }),
  ],
  set_siege_map: [
    "Which map of the game a town is besieged on. By itself, that of its people.",
    { town: S("Its name"), siege_map: S("Empty: that of its people", ["", ...Object.keys(SIEGES)]) },
    ["town"],
    (k, a) => ({ op: "siege", town: a.town, map: a.siege_map || "" }),
  ],
  dress: [
    "Fields (wheat, crops, vines, in parcels along the nearest road), rocks (boulders in heaps), marks (mud, stones and roots laid flat on the ground, by where they fall; they come from the game) or flowers and bushes, along a line or at a point. They keep off roads, water and towns. Clear removes them and leaves the trees. A whole kingdom is too large for them: open a region of it first.",
    {
      points: POINTS,
      radius: N("In hexes", 0.5, 30),
      mode: S("What to lay down", ["fields", "rocks", "marks", "flowers", "clear"]),
      density: N("Default 1", 0.2, 3),
    },
    ["points", "radius", "mode"],
    (k, a) => ({ op: "dress", points: ligne(k, a.points), radius: u(a.radius), mode: a.mode, density: a.density ?? 1 }),
  ],
  paint_land: [
    "Dress a place as a whole land of the game, in one gesture: its grounds, woods, rocks, the shape of its mountains, its snow and its climate, in the amounts measured on the game's own map. Relief first, then this, then roads, towns and touches by hand. Roads, water and towns are kept; the trees and rocks of before leave.",
    {
      land: S("Which land. Not needed to clear", Object.keys(BIOMES)),
      points: POINTS,
      radius: N("In hexes, default 8", 1, 40),
      density: N("How full: 1 is as in the game", 0.3, 2),
      soft_edge: N("Default 0.6. Low: a clear border", 0, 1),
      only: {
        type: "array",
        items: { type: "string", enum: Object.keys(APPORTE) },
        description: "Bring only these parts. All by default",
      },
      whole_region: B("The whole region under each point, with its light too"),
      clear: B("Back to a bare meadow instead"),
    },
    ["points"],
    (k, a) => ({
      op: "biome",
      ...(a.clear ? { mode: "clear" } : { land: a.land }),
      points: ligne(k, a.points),
      radius: u(a.radius ?? 8),
      density: a.density ?? 1,
      edge: a.soft_edge ?? 0.6,
      ...(a.only?.length ? { bring: a.only } : {}),
      ...(a.whole_region ? { whole: true } : {}),
    }),
  ],
  forest: [
    "Plant or clear trees along a line or at a point, or change the kind of those that stand there: same places, other trees.",
    {
      points: POINTS,
      radius: N("In hexes", 0.5, 30),
      mode: S("Default plant", ["plant", "change", "clear"]),
      species: S(
        "Default auto: broad trees below, conifers above, snowy ones on the tops. The others are the woods of the other lands of the game, each planted as the game plants it: paint the ground to match (paint_ground)",
        ["auto", "lowland", "mountain", "snow", "shrubs", ...Object.keys(BOIS)],
      ),
      density: N("1 is the game's own density", 0.2, 3),
      even: B("true: the same width all along. By default the edge has bays, tongues and gaps, as a wood has"),
    },
    ["points", "radius"],
    (k, a) => ({
      op: "forest",
      sown: true,
      points: ligne(k, a.points),
      radius: u(a.radius),
      mode: a.mode || "plant",
      species: a.species || "auto",
      natural: true,
      ...(!a.even && (a.mode || "plant") === "plant" ? { loose: true } : {}),
      snow: "seen",
      density: a.density ?? 1,
    }),
  ],
  draw_water: [
    "Lakes and seas. paint digs a basin along the points and fills it; fill pours water into a hollow that is already there; ford opens a crossing on a river; fall makes a waterfall at the first point, which must lie on a river that goes downhill there (depth limits its height); dry takes the water away. Lakes are closed to armies.",
    {
      points: POINTS,
      radius: N("In hexes", 0.8, 40),
      mode: S("Default paint", ["paint", "fill", "ford", "dry", "fall"]),
      shore: S("Default beach", ["beach", "cliff", "marsh"]),
      depth: N("In height units, default 0.8", 0.05, 6),
      level: N("Height of the water. By default just under the ground at the first point", 0, 30),
      sea: B("Sea instead of lake"),
      name: S("Name of the lake"),
    },
    ["points", "radius"],
    (k, a) => ({
      op: "water",
      points: ligne(k, a.points),
      radius: u(a.radius),
      mode: a.mode || "paint",
      shore: a.shore || "beach",
      depth: a.depth,
      level: a.level,
      sea: a.sea || undefined,
      name: a.name,
    }),
  ],
  natural_ground: [
    "Lay natural ground along the points: meadow, dry grass, earth, stones and rock, each where the slope and the rock beside it ask for it (a soft hilltop stays grass), with the widths and the grained borders measured on the game's own mountains. Roads, water and banks, woods, towns, mud, sand and snow are kept. Use it after the relief of a place is done; it can be laid again.",
    {
      points: POINTS,
      radius: N("In hexes", 1, 50),
      step_width: N(
        "Width of the band of dry grass, earth and stones under the cliffs: 1 is the game's own, 2 twice as wide",
        0.4,
        2.5,
      ),
      rock: N("More rock above 0, less below", -1, 1),
    },
    ["points", "radius"],
    (k, a) => ({
      op: "ground",
      mode: "natural",
      points: ligne(k, a.points),
      radius: u(a.radius),
      width: a.step_width,
      rock: a.rock,
    }),
  ],
  soften_border: [
    "Soften the border between two grounds that meet too sharply: the grounds in between come in.",
    { points: POINTS, radius: N("In hexes", 1, 20), width: N("1 by default, 2 twice as wide", 0.4, 2.5) },
    ["points", "radius"],
    (k, a) => ({ op: "ground", mode: "blend", points: ligne(k, a.points), radius: u(a.radius), width: a.width }),
  ],
  paint_ground: [
    "Paint one of the game's ground textures.",
    {
      points: POINTS,
      radius: N("In hexes", 0.5, 30),
      texture: S(
        "Ground texture. The ones with flowers, and wasteland_badlands, carry red dots that make a large stretch look spotted from afar: small touches only. sand_rocky is dark: no unbroken band of it along a river or round a town",
        SOLS,
      ),
      strength: N("1 covers, lower sprays", 0.1, 1),
      soft_edge: N("0 a clear edge, 1 a very soft one", 0, 1),
    },
    ["points", "radius", "texture"],
    (k, a) => ({
      op: "ground",
      points: ligne(k, a.points),
      radius: u(a.radius),
      texture: a.texture,
      strength: a.strength,
      edge: a.soft_edge,
    }),
  ],
  set_passable: [
    "Open or close ground to armies, without changing how it looks.",
    { points: POINTS, radius: N("In hexes", 0.5, 20), open: B("true opens, false closes") },
    ["points", "radius", "open"],
    (k, a) => ({ op: "terrain", points: ligne(k, a.points), radius: u(a.radius), mode: a.open ? "open" : "block" }),
  ],
  set_town_model: [
    "Give a town another model: one of the game, or one made by hand for this place, with its own rock, walls and bridge. The town keeps its place, its land and its owner. An unknown name lists which ones there are.",
    {
      town: S("The town"),
      model: S("A game model such as bretonnia_major_level_3, or the key of a town made by hand"),
    },
    ["town", "model"],
    async (k, a) => {
      const L = await api("/api/towns"),
        f = L.find((q) => q.key === a.model.toLowerCase());
      if (f) return { op: "model", town: a.town, model: (await api(`/api/carte/${k.n}/towns`, { key: f.key })).model };
      if (!VILLES.includes(a.model) && !k.e.models.some((m) => m.model === "ville:" + a.model))
        throw Error(
          `Unknown town model. Made by hand: ${L.map((q) => q.key).join(", ") || "none"}. Of the game: ${VILLES.join(", ")}`,
        );
      return { op: "model", town: a.town, model: "ville:" + a.model };
    },
  ],
  place_town: [
    "Found a town. The ground is levelled and cleared for its 19 hexes. Keep it 4 hexes or more away from a river bed, which the levelling would cover; leave at least 6 hexes of open approach, and link it with draw_road.",
    {
      name: S("Name shown on the map"),
      at: LIEU,
      people: S(
        "Whose town it is. Without it: the people of its owner, else of the town nearest by",
        Object.values(PEUPLES).map((p) => p.people),
      ),
      size: S("town by default", ["city", "town"]),
      model: S(
        "One precise model of the game, such as empire_town_3, instead of people and size. A wrong name answers with those that exist",
      ),
      owner: S(
        "Who holds it: any faction of the game by its name or key (list_factions), or a name of your own. Without one, a neighbour of its people takes it in the game",
      ),
      facing: N("Degrees", -360, 360),
      harbour: B("true: it goes to the nearest shore where a quay fits, and looks at the water"),
    },
    ["name", "at"],
    async (k, a) => {
      if (a.model && !VILLES.includes(a.model)) {
        const d = a.model.split("_")[0].slice(0, 4).toLowerCase(),
          L = VILLES.filter((v) => v.startsWith(d));
        throw Error(
          `Unknown town model "${a.model}". ${L.length ? "Of this people: " + L.join(", ") : "Of the game: " + VILLES.join(", ")}`,
        );
      }
      const [x, z] = vers(k, a.at),
        simple = (n) =>
          String(n || "")
            .trim()
            .toLowerCase()
            .replace(/^the /, ""),
        cle = (n) =>
          Object.keys(PEUPLES).find((p) => n && (p === simple(n) || simple(PEUPLES[p].people) === simple(n)));
      if (a.people && !cle(a.people))
        throw Error(
          `Unknown people "${a.people}". The game has: ${Object.values(PEUPLES)
            .map((p) => p.people)
            .join(", ")}`,
        );
      let p = a.people ? cle(a.people) : a.model ? peupleDuModele(a.model) : null;
      if (!p && a.owner) {
        const n = a.owner.trim().toLowerCase();
        p = cle((await api("/api/factions")).find((f) => f.key === n || f.name.toLowerCase() === n)?.people);
      }
      if (!p) {
        const v = [...k.e.towns].sort((q, r) => Math.hypot(q.x - x, q.z - z) - Math.hypot(r.x - x, r.z - z))[0];
        p = (v && (v.peuple_choisi || peupleDuModele(v.prefab))) || "brt";
      }
      const m = a.model || PEUPLES[p][a.size === "city" ? "city" : "town"][0];
      return {
        op: "town",
        name: a.name,
        x,
        z,
        prefab: m,
        people: p,
        dukedom: a.owner,
        yaw: a.facing ?? 0,
        rank: rangDuModele(m),
        ...(a.harbour ? { harbour: true } : {}),
      };
    },
  ],
  shape_coast: [
    "Where a fleet can land. An army goes from the sea to the land by a beach or a harbour, and nowhere else; a cliff is closed. Paint a stretch of the shore along the points, or leave the points out to decide the whole coast from its shape: low open ground becomes a beach here and there, never at the gates of a town, the rest is a cliff. The ground follows: sand that rises gently, or rock above the water. The game's own great map has 25% of beach.",
    {
      points: POINTS,
      kind: {
        type: "string",
        enum: ["beach", "cliff"],
        description: "With points: what this shore becomes. Beach by default",
      },
      radius: N("In hexes, 3 by default", 0.5, 20),
      start_again: B("Without points: forget what was decided before"),
    },
    [],
    (k, a) =>
      a.points
        ? { op: "coast", mode: a.kind || "beach", points: ligne(k, a.points), radius: u(a.radius ?? 3) }
        : { op: "coasts", ...(a.start_again ? { all: true } : {}), shape: true },
  ],
  set_harbour: [
    "Make a town a harbour, or take it back from the shore. A harbour is 16 hexes of dry land and 3 of quay side by side: two in the water, one on the beach. The town goes to the nearest place where they fit, 8 hexes away at most, on the open sea or on a river ships sail; its roads follow, and it wears the harbour of its people.",
    { town: S("The town"), harbour: B("true by default; false takes it back inland") },
    ["town"],
    (k, a) => ({ op: "harbour", town: a.town, ...(a.harbour === false ? { on: false } : {}) }),
  ],
  draw_wall: [
    "Draw a whole wall in one gesture: whole pieces of one model meet without a gap along the line, a tower of the same family stands at each corner, and the wall goes down a slope in steps. Each piece stays an object of its own.",
    {
      wall: S("Model of one straight piece of wall, from list_library"),
      points: POINTS,
      towers: B("False for a wall without towers"),
      closed: B("The wall comes back to its first point"),
      scale: N("1 is the size of the model", 0.05, 40),
    },
    ["wall", "points"],
    async (k, a) => {
      const m = await modeleDe(k, a.wall),
        P = a.points.map((p) => vers(k, p)),
        r = await api(
          `/api/carte/${k.n}/rampart?wall=${encodeURIComponent(m.model)}&points=${encodeURIComponent(JSON.stringify(P))}&scale=${a.scale || 1}${a.towers === false ? "&tower=no" : ""}${a.closed == null ? "" : "&closed=" + (a.closed ? 1 : 0)}`,
        );
      return { op: "rampart", pieces: r.pieces, note: { title: "Drew a wall" } };
    },
  ],
  place_scene: [
    "Set down a small place composed with care out of the game's own objects: a farm, a camp, a shrine. It clears the trees where it stands and moves as one afterwards. Flat ground, beside a road and not on it. paint_land sows them by itself.",
    {
      scene: S("Which one", Object.keys(SCENES)),
      at: LIEU,
      facing: N("Degrees", -360, 360),
      size: N("1 by default", 0.3, 3),
    },
    ["scene", "at"],
    (k, a) => {
      const [x, z] = vers(k, a.at);
      return { op: "scene", scene: a.scene, x, z, yaw: a.facing || 0, size: a.size ?? 1 };
    },
  ],
  place_object: [
    "Place one object or one mountain of the game, standing, tipped over, raised or on another object. See list_library for the models.",
    {
      model: S("Model path from list_library, or its file name"),
      at: LIEU,
      facing: N("Degrees", -360, 360),
      scale: N("1 is the size of the model", 0.05, 40),
      ...TENUE,
      join: B(
        "A wall, a tower, a fence or a bridge joins the end of the one that stands nearest to at, without a gap, and turns the corner if at lies to one side",
      ),
    },
    ["model", "at"],
    async (k, a) => {
      const m = await modeleDe(k, a.model),
        [x, z] = vers(k, a.at);
      if (a.join) {
        const size = a.stretch || Array(3).fill(a.scale || 1),
          q = await api(
            `/api/carte/${k.n}/joint?model=${encodeURIComponent(m.model)}&x=${x}&z=${z}&yaw=${a.facing || 0}&size=${JSON.stringify(size)}`,
          );
        return { op: "place", model: m.model, x: q.x, z: q.z, hold: "ground", rot: [0, q.yaw, 0], size, lift: q.lift };
      }
      return {
        op: "place",
        model: m.model,
        x,
        z,
        hold: "ground",
        rot: [a.pitch || 0, a.facing || 0, a.roll || 0],
        ...tenu({
          scale: vie(m.model)?.size || 1,
          ...(vie(m.model)?.k === "lamp" ? { height: 0.3 } : {}),
          ...a,
          lit: a.lit !== false && !!feux(m.model),
        }),
      };
    },
  ],
  move_object: [
    "Move, turn, tip over, resize, raise, lock or group objects, or move a town. Ids come from inspect. With ids, several go as one, round their middle.",
    {
      id: S("Id of the object"),
      ids: {
        type: "array",
        items: { type: "string" },
        minItems: 1,
        maxItems: 400,
        description: "Several objects, instead of id",
      },
      to: LIEU,
      by: {
        type: "array",
        items: { type: "number" },
        minItems: 2,
        maxItems: 2,
        description: "Instead of to: columns east, rows south",
      },
      turn: N("Degrees to add", -360, 360),
      grow: N("Factor", 0.05, 20),
      facing: N("Degrees, absolute", -360, 360),
      ...TENUE,
      scale: N("1 is the size of the model", 0.05, 40),
      raise: N("Added to its height", -30, 30),
      lock: B("Locked against mistakes"),
      group: S("A name: the person takes the whole group together. Empty to leave it"),
    },
    [],
    async (k, a) => {
      if (!a.id === !a.ids) throw Error("Give id, or ids");
      const c = { turn: a.turn, grow: a.grow, lock: a.lock, group: a.group === "" ? null : a.group },
        by = a.by && [+(a.by[0] * k.UX).toFixed(3), +(-a.by[1] * k.UZ).toFixed(3)];
      if (a.ids) {
        if (a.to || a.facing != null || a.pitch != null || a.roll != null || Object.keys(tenu(a)).length)
          throw Error(
            "Several objects take by, turn, grow, raise, lock and group. Anything else goes one object at a time",
          );
        return { op: "move", targets: a.ids, ...(by ? { dx: by[0], dz: by[1] } : {}), ...c, raise: a.raise };
      }
      const o =
          by || a.raise != null || a.facing != null || a.pitch != null || a.roll != null
            ? await api(`/api/carte/${k.n}/objet?id=${encodeURIComponent(a.id)}`)
            : null,
        [x, z] = a.to ? vers(k, a.to) : by ? [o.x + by[0], o.z + by[1]] : [],
        r = o?.rot;
      return {
        op: "move",
        follow: true,
        target: a.id,
        x,
        z,
        ...c,
        ...(a.facing != null || a.pitch != null || a.roll != null
          ? { rot: [a.pitch ?? r[0], a.facing ?? r[1], a.roll ?? r[2]] }
          : {}),
        ...tenu(a),
        ...(a.raise != null ? { lift: o.lift + a.raise } : {}),
      };
    },
  ],
  replace_objects: [
    "Another object in the place of these ones: each keeps its place, its facing, how it is held, and the room it took on the ground. Give ids, or like: the model of every object to replace on the whole map. A mountain only takes the place of a mountain.",
    {
      ids: { type: "array", items: { type: "string" }, maxItems: 2000 },
      like: S("Or a model: every object of this kind on the map"),
      model: S("The new object, from list_library"),
    },
    ["model"],
    async (k, a) => {
      if (!a.ids?.length && !a.like) throw Error("Say which objects, with ids or like");
      const m = (await modeleDe(k, a.model)).model;
      return {
        op: "swap",
        ...(a.ids?.length ? { ids: a.ids } : {}),
        ...(a.like ? { like: (await modeleDe(k, a.like, false)).model } : {}),
        model: m,
        ...(feux(m) ? { fire: true } : {}),
      };
    },
  ],
  copy_objects: [
    "The same objects again, a little further, each turned, sized and held as the first ones are. A good way to repeat a farm, a camp or a row of graves: then turn the copy, so that no two look alike.",
    {
      ids: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 400 },
      by: {
        type: "array",
        items: { type: "number" },
        minItems: 2,
        maxItems: 2,
        description: "How many columns east and rows south",
      },
    },
    ["ids", "by"],
    (k, a) => ({ op: "copy", ids: a.ids, dx: +(a.by[0] * k.UX).toFixed(3), dz: +(-a.by[1] * k.UZ).toFixed(3) }),
  ],
  link_objects: [
    "Link objects into a set, such as a farm: what changes in one copy changes in all, wherever each stands and however it is turned. Copy it with place_copy. All the pieces of a copy moved together move that copy alone. With a piece of a set among the ids, the others join it, in every copy.",
    {
      ids: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 400 },
      apart: B("These copies become ordinary objects again"),
    },
    ["ids"],
    (k, a) => ({ op: "link", targets: a.ids, ...(a.apart ? { off: true } : {}) }),
  ],
  place_copy: [
    "Place one more copy of a linked set (see link_objects). Turn each copy, so that no two look alike.",
    {
      like: S("Id of any piece of the set, from inspect"),
      at: LIEU,
      turn: N("Degrees. By default as the copy given", -360, 360),
      scale: N("1 is the first copy's size", 0.05, 20),
    },
    ["like", "at"],
    (k, a) => {
      const [x, z] = vers(k, a.at);
      return {
        op: "stamp",
        like: a.like,
        x,
        z,
        ...(a.turn != null ? { turn: a.turn } : {}),
        ...(a.scale ? { size: a.scale } : {}),
      };
    },
  ],
  ground_to_object: [
    "Bring the ground to the foot of objects that stand too high or too low: they do not move, the land rises or sinks under them and joins the land around. Roads and water stay.",
    {
      ids: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 400 },
      edge: N("How far the ground takes to join the land around. By default twice the step", 0.2, 8),
    },
    ["ids"],
    (k, a) => ({ op: "bed", targets: a.ids, ...(a.edge ? { edge: a.edge } : {}) }),
  ],
  remove_objects: [
    "Remove objects by id (from inspect).",
    { ids: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 500 } },
    ["ids"],
    (k, a) => ({ op: "remove", ids: a.ids }),
  ],
  place_army: [
    "Say where a lord or an army stands on the first turn, or where an invasion comes in. Flat, open, in sight, on a road or before its town; never in rock, water, woods or behind a mountain. Use the name of an army already there to move it.",
    { name: S("Name of the lord or army"), at: LIEU, faction: S("Whose army"), invasion: B("It comes in later") },
    ["name", "at"],
    (k, a) => {
      const [x, z] = vers(k, a.at),
        v = (k.e.armies || []).find((q) => q.nom.toLowerCase() === a.name.toLowerCase() || q.id === a.name);
      return net({
        op: "army",
        target: v?.id,
        name: v ? undefined : a.name,
        faction: a.faction,
        kind: a.invasion == null ? undefined : a.invasion ? "invasion" : "start",
        x,
        z,
      });
    },
  ],
  set_minimap: [
    "The minimap, or the map seen from very far (zoomed). Both follow the map by themselves. path brings the author's picture: over keeps only their strokes, whole takes it as it is. woods, mountains, borders: strength of our drawing. colours: on the drawing only, the game keeps its own. See it with parchment.",
    {
      use: S("Which picture", ["minimap", "zoomed"]),
      path: S("PNG on this computer, same proportions"),
      how: S("Default over", ["over", "whole"]),
      automatic: B("Back to our drawing"),
      woods: N("1 as drawn", 0, 2),
      mountains: N("As woods", 0, 2),
      borders: N("As woods", 0, 2),
      colours: { type: "object", description: "Faction or owner: #rrggbb, or null", additionalProperties: true },
    },
    [],
    async (k, a) => {
      const art = {},
        u = a.use || "minimap";
      for (const q of ["woods", "mountains", "borders"]) if (a[q] != null) art[q] = a[q];
      if (a.path && a.automatic) throw Error("Bring a picture or go back to the drawing, not both");
      if (a.automatic) art[u] = null;
      if (a.path) {
        const p = await api(`/api/carte/${k.n}/art`, { use: u, how: a.how || "over", path: a.path });
        art[u] = { image: p.image, how: p.how };
      }
      if (a.colours) art.colours = a.colours;
      if (!Object.keys(art).length)
        throw Error("Nothing to change: give a path, automatic, colours, woods, mountains or borders");
      return { op: "campaign", art };
    },
  ],
  edit_campaign: [
    "Change the campaign sheet: only the fields you give. An empty text, or 0 for a victory, gives the field back to the map, which fills it by itself. Read it first with campaign_sheet. Nothing is drawn on the map.",
    {
      name: S("Name of the campaign, 60 letters at most"),
      description: S("Two or three sentences for the menu, about 200 letters"),
      short_victory: {
        type: "integer",
        minimum: 0,
        maximum: 2000,
        description: "Regions to hold for the short victory",
      },
      long_victory: { type: "integer", minimum: 0, maximum: 2000, description: "Regions to hold for the long victory" },
      show: {
        type: "array",
        items: { type: "string" },
        description: "Lords or factions to offer in the menu, by name or key",
      },
      hide: { type: "array", items: { type: "string" }, description: "Lords or factions to keep out of the menu" },
      first_message: {
        type: "object",
        description: "The message that opens on turn one, for every lord: { title, hello }. null takes it away",
        properties: { title: { type: "string" }, hello: { type: "string" } },
      },
      pages: {
        type: "array",
        description:
          "The page of a lord in the menu, one entry each. Only the fields you give change; null gives a field back to the map",
        items: {
          type: "object",
          required: ["lord"],
          properties: {
            lord: { type: "string", description: "Lord or faction, by name or key" },
            text: {
              type: "string",
              description: "Who they are, what they want, what stands in the way: two or three sentences",
            },
            level: { type: "string", enum: ["easy", "normal", "hard"] },
            star: { type: "boolean", description: "A good first choice. Only one lord can have it" },
            title: { type: "string", description: "Title of their own first message" },
            hello: { type: "string", description: "Their own first message" },
            tale: { type: "string", description: "What is read while the game loads" },
            gold: { type: "integer", description: "Gold on turn one" },
          },
        },
      },
    },
    [],
    async (k, a) => {
      const o = { op: "campaign" };
      if (a.name != null) o.name = a.name || null;
      if (a.description != null) o.text = a.description || null;
      if (a.short_victory != null) o.short = a.short_victory || null;
      if (a.long_victory != null) o.long = a.long_victory || null;
      if (a.show?.length || a.hide?.length) {
        const L = (await laCampagne(k)).lords;
        o.lords = {};
        for (const [l, v] of [
          [a.show || [], true],
          [a.hide || [], false],
        ])
          for (const n of l) {
            const q = n.trim().toLowerCase(),
              f = L.find((f) => [f.key, f.faction, f.name].some((t) => t?.toLowerCase() === q));
            if (!f)
              throw Error(
                `No lord and no faction called "${n}" here. There are: ${L.map((f) => f.name || f.faction).join(", ") || "none yet"}`,
              );
            if (v && !f.can) throw Error(`${f.name || f.faction} cannot be offered: ${f.why}`);
            o.lords[f.key] = v;
          }
      }
      if (a.first_message !== undefined) o.hello = a.first_message;
      if (a.pages?.length) {
        const L = (await laCampagne(k)).lords;
        o.pages = {};
        for (const { lord, ...p } of a.pages) {
          const q = String(lord || "")
              .trim()
              .toLowerCase(),
            f = L.find((f) => [f.key, f.faction, f.name].some((t) => t?.toLowerCase() === q));
          if (!f)
            throw Error(
              `No lord and no faction called "${lord}" here. There are: ${L.map((f) => f.name || f.faction).join(", ") || "none yet"}`,
            );
          o.pages[f.key] = p;
        }
      }
      return o;
    },
  ],
  write_sheet: [
    "Write the sheet of a town or a landmark: free text, and fields of your own such as Population or Ruler. It takes the place of the sheet before, so read it first with read_sheet and keep what must stay; its picture stays by itself. Empty text and no field wipes it. Never present as lore what you invented.",
    {
      name: S("Name of the town or the landmark"),
      text: S("What to say of it"),
      fields: {
        type: "array",
        description: "Up to 12 lines",
        items: {
          type: "object",
          properties: { name: S("Such as Population"), value: S("Such as 4,000") },
          required: ["name", "value"],
        },
      },
    },
    ["name"],
    (k, a) => {
      const v = k.e.sheets.find((f) => f.name.toLowerCase() === a.name.trim().toLowerCase()),
        vide = !a.text?.trim() && !a.fields?.length;
      return {
        op: "sheet",
        name: a.name,
        text: a.text || "",
        fields: (a.fields || []).map((f) => [f.name, f.value]),
        ...(v?.image && !vide ? { image: v.image } : {}),
      };
    },
  ],
  name_landmark: [
    "Write the name of a landmark on the map.",
    { name: S("Name"), at: LIEU },
    ["name", "at"],
    (k, a) => {
      const [x, z] = vers(k, a.at);
      return { op: "landmark", name: a.name, x, z };
    },
  ],
};
/** what can be said of any gesture */
const DIRE = { title: S("For the history"), why: S("Source or reason"), proposed: B("Undecided, default true") };
const cle = (w) => `${w.type}|${Math.round(w.x / 2)}|${Math.round(w.z / 2)}`,
  remede = (w) => (w.fix ? `fix_warnings with type ${w.type}` : REMEDES[w.type]),
  dit = (w) => `${w.level > 1 ? "!" : "-"} [${w.type}] ${w.text} (hex ${w.hex.join(", ")})`;
/** warnings kind by kind, each kind with what to do about it */
const parGenre = (L) => {
  const G = new Map();
  for (const w of L) {
    const q = remede(w) || "",
      c = w.type + "|" + q;
    G.has(c) || G.set(c, [q, []]);
    G.get(c)[1].push(w);
  }
  return [...G.values()].map(([q, l]) => l.map(dit).join("\n") + (q ? `\n  -> ${q}` : "")).join("\n");
};
async function controle(k) {
  const r = await api(`/api/carte/${k.n}/controles`);
  connus.set(k.n, r);
  return r;
}
const compte = (r) => {
  const f = r.warnings.filter((w) => w.level > 1).length;
  return `${f} serious and ${r.warnings.length - f} minor warnings on the map`;
};
/** a camera that frames these points */
function cadre(k, P, zoom = 1) {
  const X = P.map((p) => p[0]),
    Z = P.map((p) => p[1]),
    x = (Math.min(...X) + Math.max(...X)) / 2,
    z = (Math.min(...Z) + Math.max(...Z)) / 2,
    l =
      Math.max(25, Math.max(Math.max(...X) - Math.min(...X), (Math.max(...Z) - Math.min(...Z)) * 1.4) * 0.72 + 9) /
      zoom;
  return { x, z, d: +(l * 0.74).toFixed(2), h: +(l * 0.67).toFixed(2), cap: 0 };
}
const photo = async (k, d) => ({
    type: "image",
    data: (await api(`/api/carte/${k.n}/image`, { width: 1120, height: 640, ...d })).toString("base64"),
    mimeType: "image/png",
  }),
  texte = (t) => ({ type: "text", text: t });
/** the gesture an AI asked for, in the words of the core */
async function opDe(k, nom, a) {
  const g = G[nom];
  if (!g) throw Error(`Unknown gesture "${nom}". Known: ${Object.keys(G).join(", ")}`);
  a ||= {};
  if (nom === "place_town" && a.dukedom != null) {
    a.owner ??= a.dukedom;
    delete a.dukedom;
  }
  for (const q in a)
    if (!g[1][q] && !["map", "picture", "dry_run", ...Object.keys(DIRE)].includes(q))
      throw Error(`${nom} does not know "${q}". It takes: ${Object.keys(g[1]).join(", ")}`);
  for (const q of g[2]) if (a[q] == null) throw Error(`${nom} needs "${q}"`);
  if (nom === "shape_land" && (a.amount == null) === (a.level == null))
    throw Error('shape_land needs either "amount" or "level"');
  return net({
    ...(await g[3](k, a)),
    ...(a.title || a.why ? { note: { title: a.title, why: a.why, proposed: a.proposed ?? true } } : {}),
  });
}
/** nothing is kept : what these gestures would do, and what they would bring */
async function repete(k, liste) {
  const L = [],
    D = liste.map(([nom]) => ({ nom }));
  k.blanc = true;
  k.e = { ...k.e, towns: [...k.e.towns], landmarks: [...k.e.landmarks] };
  for (const [i, [nom, a]] of liste.entries())
    try {
      const op = await opDe(k, nom, a);
      L.push([i, op]);
      if (op.op === "town") k.e.towns.push({ nom: op.name, en: op.name, x: op.x, z: op.z, prefab: op.prefab });
      if (op.op === "landmark") k.e.landmarks.push({ nom: op.name, x: op.x, z: op.z });
    } catch (e) {
      D[i].why = e.message;
    }
  const r = L.length
    ? await api(`/api/carte/${k.n}/repete`, { ops: L.map((q) => q[1]), by: QUI })
    : { results: [], none: true };
  r.results.forEach((w, j) => {
    if (w) D[L[j][0]].why = w;
  });
  const non = D.filter((d) => d.why).length;
  const T = [
    "REHEARSAL: nothing was kept.",
    ...D.map((d, i) => `${i + 1}. ${d.nom} would be ${d.why ? "REFUSED: " + d.why : "accepted"}`),
    ...(non && D.length > 1
      ? [
          `${non} of ${D.length} would be refused. One that leans on another refused gesture may pass once the first is corrected.`,
        ]
      : []),
  ];
  if (non === D.length) throw Error(T.join("\n"));
  if (!r.warnings) T.push("The warnings of a whole kingdom are not rehearsed: run check afterwards.");
  else {
    const avant = await controle(k),
      va = new Set(avant.warnings.map(cle)),
      vb = new Set(r.warnings.map(cle)),
      n = r.warnings.filter((w) => !va.has(cle(w))),
      s = avant.warnings.filter((w) => !vb.has(cle(w)));
    T.push(n.length ? "IT WOULD BRING:\n" + parGenre(n) : "It would bring no new warning.");
    if (s.length) T.push("It would solve:\n" + s.map(dit).join("\n"));
  }
  return [texte(T.join("\n"))];
}
const laCampagne = async (k) => {
  const [l, F] = await Promise.all([api(`/api/carte/${k.n}/regions`), api("/api/factions").catch(() => [])]);
  return campagne({
    written: k.e.campaign,
    title: k.e.title,
    land: k.e.land,
    stale: k.e.stale,
    regions: l,
    towns: k.e.towns,
    armies: k.e.armies,
    factions: F,
  });
};
/** gestures after which a name, a place or a river may have changed */
const NOMMENT = new Set([
  "place_town",
  "name_landmark",
  "share_land",
  "set_province",
  "set_light",
  "set_harbour",
  "set_holding",
  "move_object",
  "remove_objects",
  "bulldoze",
  "draw_river",
  "bend_river",
]);
async function gestes(k, liste, voir, blanc) {
  if (blanc) return repete(k, liste);
  const avant = connus.get(k.n) && connus.get(k.n).seq === k.e.seq ? connus.get(k.n) : await controle(k),
    faits = [],
    P = [],
    cours = [];
  let rate = null,
    vieux = false;
  for (const [i, [nom, a]] of liste.entries())
    try {
      if (vieux) {
        k.e = await api(`/api/carte/${k.n}/etat`);
        vieux = false;
      }
      const op = await opDe(k, nom, a),
        r = await api(`/api/carte/${k.n}/op`, { op, by: QUI });
      faits.push(
        `${nom} done, gesture ${r.id}` +
          (r.touches ? `. CAREFUL: it changes ${r.touches}` : "") +
          (r.place ? `. CAREFUL: ${r.place}. find_places gives hexes that suit a town, undo takes this one back` : "") +
          (r.gone ? `. Gone: ${r.gone.join(", ") || "nothing"}` : "") +
          (r.towns_left ? `. Still standing: ${r.towns_left.join(", ")}; name them in "towns" to raze them` : "") +
          (r.armies_left ? `. Armies left: ${r.armies_left.join(", ")}` : "") +
          (r.crossing && (nom !== "draw_river" || liste.length < 2) ? `. ${r.crossing}` : "") +
          (r.water ? `. ${r.water}` : "") +
          (r.followed ? `. ${r.followed}` : "") +
          (r.bridges_over_ships || [])
            .map((b) =>
              b.reaches_both_banks
                ? `. Bridge over a river ships sail: ${b.water_hexes} water hexes${b.water_hexes < 6 ? ", TOO FEW, the game has never fewer than 6" : ""}`
                : ". CAREFUL: it goes onto a river ships sail without reaching the other bank, no bridge there",
            )
            .join("") +
          (nom === "carve_pass" && a.width < 3 ? ". CAREFUL: under 3 hexes, an army may not fit" : ""),
      );
      if (op.points) P.push(...op.points);
      else if (op.x != null) P.push([op.x, op.z]);
      if (nom === "draw_river" && r.crossing && liste.length > 1) cours.push([faits.length - 1, r.id, r.crossing]);
      vieux = NOMMENT.has(nom);
    } catch (e) {
      const q = liste.slice(i + 1).map(([n]) => n);
      rate =
        `${nom} was refused: ${e.message}` +
        (faits.length ? "\nThe gestures before it stand; undo takes them back." : "") +
        (q.length
          ? `\nNOT DONE, because of it: ${q.join(", ")}. Correct ${nom}, then send it again with ${q.length > 1 ? "these " + q.length : "this one"} only.`
          : "");
      break;
    }
  if (!faits.length) throw Error(rate);
  const ap = await controle(k),
    fin = await api(`/api/carte/${k.n}/etat`);
  ap.seq = fin.seq;
  for (const [i, id, t] of cours) faits[i] += ". " + (fin.rivers.find((q) => q.id === id)?.crossing || t); // who crosses is said at the end, once the roads have laid their bridges
  const va = new Set(avant.warnings.map(cle)),
    vb = new Set(ap.warnings.map(cle)),
    neufs = ap.warnings.filter((w) => !va.has(cle(w))),
    regles = avant.warnings.filter((w) => !vb.has(cle(w)));
  const T = [
      ...faits,
      ...(rate ? [rate] : []),
      neufs.length ? "NEW WARNINGS:\n" + parGenre(neufs) : "No new warning.",
      ...(regles.length ? ["Solved:\n" + regles.map(dit).join("\n")] : []),
      compte(ap),
    ],
    C = [texte(T.join("\n"))];
  C.refused = !!rate;
  if (voir !== false && liste.some(([n]) => n !== "edit_campaign" && n !== "write_sheet"))
    try {
      C.push(await photo(k, cadre(k, P.length ? P : [[k.e.u[0] / 2, k.e.u[1] / 2]])));
    } catch (e) {
      C.push(texte("The picture could not be drawn: " + e.message));
    }
  return C;
}
/** the exact repairs, round after round : a map only shows the first of its warnings, and one repair may uncover another */
async function repare(k, a) {
  const avant = await controle(k),
    faits = new Map(),
    rates = new Map(),
    vus = new Set(),
    P = [];
  let ap = avant,
    reste = a.limit || 40;
  for (let t = 0; t < 12 && reste > 0; t++) {
    let n = 0;
    for (const w of ap.warnings) {
      if (!w.fix || (a.type && w.type !== a.type) || reste < 1) continue;
      const q = JSON.stringify(w.fix);
      if (vus.has(q)) continue;
      vus.add(q);
      try {
        const r = await api(`/api/carte/${k.n}/op`, { op: w.fix, by: QUI });
        faits.set(w.type, [...(faits.get(w.type) || []), r.id]);
        P.push([w.x, w.z]);
        n++;
        reste--;
      } catch (e) {
        rates.set(w.type, `${e.message} (hex ${w.hex.join(", ")})`);
      }
    }
    if (!n) break;
    ap = await controle(k);
  }
  if (!faits.size && !rates.size)
    return [
      texte(
        a.type ? `No warning of the kind "${a.type}" has an exact repair now.` : "No warning has an exact repair now.",
      ),
    ];
  const va = new Set(avant.warnings.map(cle)),
    neufs = ap.warnings.filter((w) => !va.has(cle(w)) && !(w.fix && !vus.has(JSON.stringify(w.fix)))),
    encore = ap.warnings.filter(
      (w) => w.fix && (!a.type || w.type === a.type) && !vus.has(JSON.stringify(w.fix)),
    ).length;
  const T = [
      ...[...faits].map(([t, l]) => `${t}: ${l.length} mended, gestures ${l.join(" ")}`),
      ...[...rates].map(([t, m]) => `${t}: one could not be mended: ${m}`),
      neufs.length ? "NEW WARNINGS:\n" + parGenre(neufs) : "No new warning.",
      ...(encore ? [`${encore} more can be mended the same way: call it again`] : []),
      compte(ap),
    ],
    C = [texte(T.join("\n"))];
  if (a.picture !== false && P.length)
    try {
      C.push(await photo(k, cadre(k, P)));
    } catch (e) {
      C.push(texte("The picture could not be drawn: " + e.message));
    }
  return C;
}
/** the picture of a map just opened. It is only a picture : without it the map is there all the same */
const vueDe = async (k, a, d) => {
  if (a.picture === false) return [];
  try {
    return [await photo(k, d)];
  } catch (e) {
    return [texte("The picture could not be drawn: " + e.message)];
  }
};
const tours = (r) => (r.turns == null ? "closed, no army can go" : `${(+r.turns).toFixed(1)} turns`),
  large = (r) =>
    r.narrowest_hex == null
      ? ""
      : r.narrowest_hex >= 99
        ? ", open country"
        : `, narrowest ${r.narrowest_hex} hexes` + (r.narrowest_hex < 3 ? " (TOO NARROW)" : "");
const CADRE = {
    type: "array",
    items: { type: "number" },
    minItems: 4,
    maxItems: 4,
    description: "Column and row of the north-west corner, width, height, in hexes",
  },
  donnees = (t, data) => Object.assign([texte(t)], { data });
const OUT = {
  guide: [
    "How to work here, for an AI that has never seen this map table: everything in one page, with the whole recipe of a small region. Read it once, first.",
    { subject: S("Only one subject, to read again. Left out, the whole page", Object.keys(GUIDE)) },
    [],
    async (k, a) => {
      if (a.subject && !GUIDE[a.subject]) throw Error("Subjects: " + Object.keys(GUIDE).join(", "));
      return [texte(a.subject ? GUIDE[a.subject] : page())];
    },
    true,
  ],
  read_area: [
    "A frame of the map without a picture, one value a hex: terrain as letters, or height, slope or region as numbers. The first number of a line is its row, and the line above gives the first column. 4,800 values at most in one answer: every takes one hex out of n for a larger land.",
    {
      frame: CADRE,
      layer: S("terrain by default", ["terrain", "height", "slope", "region"]),
      every: N("One hex out of n each way, 1 by default", 1, 50),
    },
    ["frame"],
    async (k, a) => {
      const r = await api(
          `/api/carte/${k.n}/cases?frame=${a.frame}&layer=${a.layer || "terrain"}&every=${a.every || 1}`,
        ),
        lu = new Set(r.rows.join("")),
        [q, l, w, h] = r.frame,
        n = r.every;
      return donnees(
        [
          `Columns ${q} to ${q + w - 1}, rows ${l} (north) to ${l + h - 1}${n > 1 ? `, one hex out of ${n}` : ""}. ${r.layer}${{ height: ", in units", slope: ", in degrees: 17 is steep for an army at rest, over 40 a cliff" }[r.layer] || ""}. The first value of each line is column ${q}.`,
          ...r.rows.map((v, i) => `${String(l + i * n).padStart(4)} ${typeof v === "string" ? v : v.join(" ")}`),
          ...(r.layer === "terrain"
            ? [
                "Letters: " +
                  [
                    ...(lu.has("O") ? ["O town"] : []),
                    ...(lu.has("+") ? ["+ road"] : []),
                    ...(lu.has("B") ? ["B a road over a river, by its bridge or its ford: armies pass"] : []),
                    ...Object.entries(SIGNES)
                      .filter(([, s]) => lu.has(s))
                      .map(([t, s]) => `${s} ${CLASSES[t] || t}`),
                  ].join("; "),
              ]
            : []),
          ...(r.regions
            ? [
                "Regions: " +
                  (Object.entries(r.regions)
                    .map(([i, t]) => `${i} ${t}`)
                    .join(", ") || "none drawn") +
                  ". 0 belongs to nobody.",
              ]
            : []),
          ...(r.towns.length ? ["Towns: " + r.towns.map((t) => `${t.name} at ${t.hex.join(", ")}`).join("; ")] : []),
        ].join("\n"),
        r,
      );
    },
  ],
  read_line: [
    "From a place to another, or along points: every hex a line crosses, in order: height, slope, terrain, road, town, region, and whether an army passes. Use it before a road, a pass or a river, to see what the ground does.",
    {
      points: {
        ...POINTS,
        minItems: 2,
        description: "Corners of the line, joined by straight stretches: [column, row], or names of towns or landmarks",
      },
      from: LIEU,
      to: LIEU,
    },
    [],
    async (k, a) => {
      if (!a.points && (a.from == null || a.to == null)) throw Error('read_line needs "points", or "from" and "to"');
      const r = await api(`/api/carte/${k.n}/ligne`, { points: ligne(k, a.points || [a.from, a.to]) }),
        t = (v) => v.toFixed(1),
        H = r.map((q) => q.height),
        ferme = r.filter((q) => q.armies === "closed").length;
      return donnees(
        [
          `${r.length} hexes, height ${t(Math.min(...H))} to ${t(Math.max(...H))}, steepest ${Math.max(...r.map((q) => q.slope))} degrees, ${ferme ? ferme + " closed to armies" : "open to armies from end to end"}`,
          "hex: height, slope, terrain",
          ...r.map(
            (q) =>
              `${q.hex.join(",")}: ${t(q.height)}, ${q.slope}, ${(CLASSES[q.terrain] || q.terrain).split(/,| \(| armies/)[0]}${q.road ? ", road" : ""}${q.town ? ", town " + q.town : ""}${q.region ? ", in " + q.region : ""}${q.armies === "closed" ? ", CLOSED" : q.armies === "wade" ? ", waded" : ""}`,
          ),
        ].join("\n"),
        r,
      );
    },
  ],
  find_places: [
    "Where a town fits in a frame, the best first: 19 dry, open and nearly level hexes, no river bed within 4 hexes, armies able to come there from the towns that exist. Then place_town on the hex you choose.",
    {
      frame: CADRE,
      apart: N("Hexes to keep from other towns and between the answers, 12 by default", 6, 100),
      limit: N("8 by default", 1, 40),
    },
    ["frame"],
    async (k, a) => {
      const r = await api(`/api/carte/${k.n}/places?frame=${a.frame}&apart=${a.apart || 12}&limit=${a.limit || 8}`);
      return donnees(
        r.length
          ? r
              .map(
                (p) =>
                  `${p.hex.join(", ")}: height ${p.height}, uneven by ${p.uneven}, ${Math.round(p.open_sides * 100)}% of its sides open, ${p.road_hexes == null ? "no road within 12 hexes" : p.road_hexes ? `a road ${p.road_hexes} hexes away` : "on a road"}${p.nearest_town ? `, ${p.town_hexes} hexes from ${p.nearest_town}` : ""}`,
              )
              .join("\n")
          : "Nothing fits in this frame: the ground is closed, broken, wet or too near another town. Try a larger frame, a smaller apart, or level the land with shape_land.",
        r,
      );
    },
  ],
  fix_warnings: [
    "Mend the warnings that have an exact repair: bridges and banks, rivers that stop on dry land, objects the game does not have, borders between grounds, twin peaks, stray pieces of regions, quays, seas and coasts without a decision. check says which ones. It goes on until none is left or the limit is reached; each repair is a gesture that undo takes back.",
    {
      type: S("Only this kind, the word in brackets in check. Without it, every kind"),
      limit: N("Repairs at most, 40 by default", 1, 200),
      picture: B("Default true"),
    },
    [],
    async (k, a) => repare(k, a),
  ],
  list_factions: [
    "The factions of the game, read from the Assembly Kit on this computer: name, people and key. Those marked ready have a lord in the Immortal Empires, which a new campaign can start from.",
    { search: S("Part of a name, a people or a key"), ready: B("Only those ready to start (default true)") },
    [],
    async (k, a) => {
      const n = (a.search || "").toLowerCase(),
        tout = await api("/api/factions"),
        l = tout.filter(
          (f) => (a.ready === false || f.start) && `${f.name} ${f.people} ${f.key}`.toLowerCase().includes(n),
        );
      if (!tout.length)
        return [texte("No Assembly Kit was found on this computer: factions can only be written by name.")];
      return [
        texte(
          l.length
            ? `${l.length} factions\n` +
                l
                  .slice(0, 150)
                  .map(
                    (f) =>
                      `${f.name} (${f.people}${f.playable ? ", playable" : ""}${f.start ? "" : ", not ready"}): ${f.key}`,
                  )
                  .join("\n") +
                (l.length > 150 ? "\nThe list is longer: narrow the search" : "")
            : "No faction matches",
        ),
      ];
    },
    true,
  ],
  map_overview: [
    "Start here. The map in one answer: size, towns with their hexes, rivers, landmarks, marches between towns in turns, warnings, last gestures, and the parchment map as a picture.",
    {},
    [],
    async (k) => {
      const e = k.e,
        r = await controle(k);
      r.seq = e.seq;
      return [
        texte(
          [
            `Map "${k.n}": ${k.W} columns by ${k.H} rows of hexes. Column 0 is the west edge, row 0 the NORTH edge. ${e.objects} objects, ${e.trees} trees, ${e.roads} drawn roads.`,
            "TOWNS\n" +
              e.towns
                .map(
                  (t) =>
                    `${t.en} at ${hexDe(k, t.x, t.z).join(", ")} (${t.pays === "Nains" ? "Dwarfs" : t.pays || "no land"}, ${t.rang === "majeure" ? "major" : "minor"})`,
                )
                .join("\n"),
            "RIVERS\n" +
              e.rivers
                .map(
                  (q) =>
                    `${q.name || "unnamed"}: from ${hexDe(k, ...q.from).join(", ")} to ${hexDe(k, ...q.to).join(", ")}, ${(q.width / HEX_U).toFixed(1)} hexes wide. ${q.crossing}`,
                )
                .join("\n"),
            "LORDS AND ARMIES\n" +
              ((e.armies || [])
                .map((q) => {
                  const j = (r.armies || []).find((w) => w.id === q.id);
                  return `${q.nom}${q.faction ? " (" + q.faction + ")" : ""} ${q.kind === "invasion" ? "comes in" : "starts"} at ${hexDe(k, q.x, q.z).join(", ")}${j?.level > 1 ? ": " + j.why.join(", ") : ""}`;
                })
                .join("\n") || "none placed"),
            "LANDMARKS\n" + e.landmarks.map((q) => `${q.nom} at ${hexDe(k, q.x, q.z).join(", ")}`).join("\n"),
            "MARCHES\n" + r.routes.map((q) => `${q.from} to ${q.to}: ${tours(q)}${large(q)}`).join("\n"),
            "WARNINGS\n" + (r.warnings.map(dit).join("\n") || "none"),
            "LAST GESTURES\n" +
              (e.last.map((o) => `${o.id} ${o.gesture}${o.name ? " " + o.name : ""} by ${o.by}`).join("\n") || "none"),
          ].join("\n\n"),
        ),
        await photo(k, { parchment: true, warnings: r.warnings, width: 1200, height: 1000 }),
      ];
    },
  ],
  look: [
    "See the map in 3D, from the camera you choose.",
    {
      at: LIEU,
      view: S(
        "game is the campaign camera (default); far, near; above looks almost straight down; whole shows all the map",
        ["game", "far", "near", "above", "whole"],
      ),
      heading: N("Degrees: 0 looks north, 90 east", -360, 360),
      army_view: B("Colour what armies can cross: red closed, gold road, blue deep water"),
      slopes: B("Colour the steep ground: yellow over 17 degrees, orange over 27, red over 40"),
      contours: B("Height lines"),
      regions: B("Colour the regions: one hue for a province, a red line around it"),
      light: S(
        "game (default) is the cold light seen in the game; neutral is white and almost without mist, to judge a colour",
        ["game", "neutral"],
      ),
      compare: B("Before and now, side by side"),
      width: N("Pixels", 320, 2000),
      height: N("Pixels", 200, 1400),
    },
    [],
    async (k, a) => {
      const [x, z] =
          a.view === "whole"
            ? [k.e.u[0] / 2, k.e.u[1] * 0.42]
            : vers(k, a.at ?? k.e.towns[0]?.en ?? [k.W / 2, k.H / 2]),
        V = {
          game: [23.64, 17.88],
          far: [40, 40],
          near: [9, 6.5],
          above: [9, 48],
          whole: [k.e.u[1] * 0.46, k.e.u[1] * 0.92],
        }[a.view || "game"];
      return [
        await photo(
          k,
          net({
            x,
            z,
            d: V[0],
            h: V[1],
            cap: a.heading || 0,
            play: a.army_view,
            slopes: a.slopes,
            contours: a.contours,
            regions: a.regions,
            light: a.light,
            compare: a.compare,
            width: a.width || (a.compare ? 860 : 1120),
            height: a.height || 640,
          }),
        ),
        texte(`Looking at hex ${hexDe(k, x, z).join(", ")}, ${a.view || "game"} view.`),
      ];
    },
  ],
  campaign_sheet: [
    "What a player reads and chooses in the menu of the game: name, description, lords, victories, picture. It opens already filled from the map. Then what will happen in the game: STOPS keeps anybody from playing it, KNOW is good to know. Change it with edit_campaign.",
    {},
    [],
    async (k) => {
      const s = await laCampagne(k),
        y = (q) => (s.yours.includes(q) ? "written" : "from the map"),
        dit = (l) =>
          s.happens
            .filter((h) => h.level === l)
            .map((h) => `  ${h.what}. ${h.then}`)
            .join("\n");
      return [
        texte(
          [
            `NAME (${y("name")})\n  ${s.name}`,
            `DESCRIPTION (${y("text")})\n  ${s.text}`,
            "LORDS\n" +
              (s.lords
                .map(
                  (l) =>
                    `  ${l.shown ? "shown " : l.can ? "hidden" : "cannot be chosen"}  ${l.name ? l.name + ", " : ""}${l.faction} (${l.key})${l.home ? ", from " + l.home : ""}${l.why ? ": " + l.why : ""}`,
                )
                .join("\n") || "  nobody yet"),
            `VICTORY\n  short: hold ${s.victory.short} of ${s.victory.regions} regions (${y("short")})\n  long: hold ${s.victory.long} of ${s.victory.regions} regions (${y("long")})`,
            "PICTURE\n  " + (s.picture ? "a picture of the author" : "the parchment map"),
            s.ready ? "" : "STOPS\n" + dit("stops"),
            "KNOW\n" + dit("know"),
          ]
            .filter(Boolean)
            .join("\n\n"),
        ),
      ];
    },
  ],
  start_sheet: [
    "The first turn on one sheet, faction by faction: its capital, its other regions, its lords and how far they stand from home, and what is still missing (no lord, no start screen in the game, a town without a region, a province too large).",
    {},
    [],
    async (k) => {
      const [l, F] = await Promise.all([api(`/api/carte/${k.n}/regions`), api("/api/factions").catch(() => [])]),
        o = ouverture({ regions: l, towns: k.e.towns, armies: k.e.armies, factions: F }),
        ou = (p) => hexDe(k, ...p).join(", ");
      return [
        texte(
          [
            ...o.factions.map((f) =>
              [
                `${f.name}${f.key && f.key !== f.name ? ` (${f.key})` : ""}`,
                f.capital ? `  capital: ${f.capital}, at ${ou(f.regions.find((r) => r.name === f.capital).at)}` : "",
                f.regions.length > 1
                  ? `  also holds: ${f.regions
                      .filter((r) => r.name !== f.capital)
                      .map((r) => r.name)
                      .join(", ")}`
                  : "",
                ...f.lords.map(
                  (a) =>
                    `  lord: ${a.name}, at ${ou(a.at)}${a.away != null ? `, ${Math.round(a.away / HEX_U)} hexes from the nearest town of its own` : ""}${a.played ? ". You play this one" : ""}`,
                ),
                ...f.later.map((a) => `  comes in later: ${a.name}, at ${ou(a.at)}`),
                ...f.missing.map((m) => "  missing: " + m),
              ]
                .filter(Boolean)
                .join("\n"),
            ),
            o.ruins.length
              ? "HELD BY NOBODY. In a test, a free faction of the same people takes each; if none is free, it starts as a ruin\n  " +
                o.ruins.join(", ")
              : "",
            o.map.length ? "THE MAP\n  " + o.map.join("\n  ") : "",
          ]
            .filter(Boolean)
            .join("\n\n") ||
            "Nobody holds anything on this map yet: place_town, share_land, then set_province with an owner.",
        ),
      ];
    },
  ],
  list_regions: [
    "Every region: its hexes, its province, its owner and its neighbours, province by province. look with regions true shows them in colour.",
    {},
    [],
    async (k) => {
      const l = await api(`/api/carte/${k.n}/regions`),
        P = new Map(),
        nom = (i) => l.find((r) => r.id === i)?.name || "Region " + i;
      if (!l.length) return [texte("This map has no region yet: share_land draws them.")];
      for (const r of l) {
        const p = r.sea ? "SEAS" : r.province || (r.void ? "LAND WITHOUT A TOWN" : "NO PROVINCE");
        P.has(p) || P.set(p, []);
        P.get(p).push(r);
      }
      return [
        texte(
          [...P]
            .map(
              ([p, l]) =>
                `${p}\n` +
                l
                  .map(
                    (r) =>
                      `  ${r.name}${r.capital ? " (capital)" : ""}: ${r.hexes} hexes${r.pieces > 1 ? " in " + r.pieces + " pieces" : ""}${r.owner ? ", held by " + r.owner : ""}${r.middle ? ", around " + hexDe(k, ...r.middle).join(", ") : ""}. Next to ${r.neighbours.map(nom).join(", ") || "nobody"}`,
                  )
                  .join("\n"),
            )
            .join("\n"),
        ),
      ];
    },
  ],
  minimap_layers: [
    "Save the drawing as transparent PNG layers in the folder of the map: paper, woods, mountains, borders, all-in-one. Paint over all-in-one, or on an empty layer of that size, then set_minimap brings it back.",
    { use: S("Which picture", ["minimap", "zoomed"]) },
    [],
    async (k, a) => {
      const r = await api(`/api/carte/${k.n}/layers`, { use: a.use || "minimap" });
      return [texte(`${r.width} x ${r.height}, in ${r.folder}\n` + r.files.map((f) => "  " + f).join("\n"))];
    },
  ],
  parchment: [
    "The parchment map, with numbered warnings if wanted. Or the minimap of the game, which follows the map by itself: without names, coloured by province or by owner, a secret region never on it.",
    {
      warnings: B("Pin the warnings (default true)"),
      minimap: S("The minimap in place of the parchment: which colours, or bare as the game receives it", [
        "provinces",
        "owners",
        "bare",
      ]),
    },
    [],
    async (k, a) => [
      await photo(k, {
        parchment: true,
        minimap: a.minimap,
        warnings: a.warnings === false ? [] : (await controle(k)).warnings,
        width: 1500,
        height: 1200,
      }),
    ],
  ],
  check: [
    "Every warning (passes under 3 hexes, unreachable towns, dead-end roads, rivers that vanish, empty land, repeated peaks) and every march in turns. Run it before saying that work is finished.",
    {},
    [],
    async (k) => {
      const r = await controle(k),
        j = await api(`/api/carte/${k.n}/journal`),
        li = j.ops.filter((o) => o.alert);
      r.seq = k.e.seq;
      return [
        texte(
          [
            compte(r),
            ...(j.terrain?.newer
              ? ["A newer terrain is ready (File, Fetch the newest terrain): ask the person before fetching it."]
              : []),
            ...li.map(
              (o) =>
                `CONFLICT level ${o.alert.level}, gesture ${o.id} (${o.op}${o.name ? " " + o.name : ""}): ${o.alert.why}. Use settle_gesture.`,
            ),
            ...(j.aside.length
              ? [
                  `${j.aside.length} gestures are set aside: ${j.aside
                    .slice(-12)
                    .map((q) => `${q.op.id} (${q.op.op}, ${q.why})`)
                    .join("; ")}`,
                ]
              : []),
            parGenre(r.warnings),
            "",
            ...r.routes.map((q) => `${q.from} to ${q.to}: ${tours(q)}${large(q)}`),
          ].join("\n"),
        ),
      ];
    },
  ],
  inspect: [
    "What is at a hex: height, slope, ground, whether armies pass, and the objects around with their ids.",
    { at: LIEU, radius: N("Reach for the objects, in hexes", 1, 30) },
    ["at"],
    async (k, a) => {
      const [x, z] = vers(k, a.at),
        r = await api(`/api/carte/${k.n}/point?x=${x}&z=${z}&r=${u(a.radius || 5)}`);
      return [
        texte(
          `Hex ${r.hex.join(", ")}: height ${r.height}, slope ${r.slope_degrees} degrees, ${r.road && /^riviere/.test(r.terrain) ? "a road crosses the river here, by its bridge or its ford: armies pass" : CLASSES[r.terrain] || r.terrain}, ground ${r.ground}${r.road ? ", on a road" : ""}\n` +
            (r.objects
              .map(
                (o) =>
                  `${o.id}  ${o.town ? "town " + o.town : fiche(o.model).n + ", " + o.model.split("/").pop()}${o.held ? ", " + o.held : ""}  at ${hexDe(k, o.x, o.z).join(", ")}, ${(o.distance / HEX_U).toFixed(1)} hexes away`,
              )
              .join("\n") || "No object around."),
        ),
      ];
    },
  ],
  read_sheet: [
    "What the author wrote about a town or a landmark, or which places have a sheet when no name is given.",
    { name: S("Name of a town or a landmark") },
    [],
    async (k, a) => {
      const L = k.e.sheets,
        f = a.name && L.find((f) => f.name.toLowerCase() === a.name.trim().toLowerCase());
      return [
        texte(
          f
            ? [
                f.name,
                ...(f.text ? [f.text] : []),
                ...(f.fields || []).map(([n, v]) => n + ": " + v),
                ...(f.image ? ["It has a picture."] : []),
              ].join("\n")
            : a.name
              ? "Nothing is written about " + a.name + "."
              : L.length
                ? "Sheets: " + L.map((f) => f.name).join(", ")
                : "No place has a sheet yet.",
        ),
      ];
    },
  ],
  check_walls: [
    "Can the walls of a town that holds a pass be walked round? Answers twice: what the hexes let an army do, and what the eye believes from the picture. For each side: the gentlest way round, the slope it asks (under 30 degrees the eye sees a way, over 42 a cliff), the corner at the very end of the wall, and how far the wall stands above the ground it ends on. The way is drawn on the picture.",
    { town: S("Name of the town") },
    ["town"],
    async (k, a) => {
      const r = await api(`/api/carte/${k.n}/murs?town=${encodeURIComponent(a.town)}`),
        h = (p) => `[${hexDe(k, ...p).join(", ")}]`;
      if (!r.roads) return [texte(`${r.town}: ${r.why}.`)];
      const mot = { open: "a way round is seen", doubtful: "the eye hesitates", closed: "closed" },
        l = r.sides.map(
          (s) =>
            `${s.side}: ${mot[s.seen]}${s.angle != null ? `, the gentlest way asks ${s.angle} degrees over ${s.length} units, worst at ${h(s.worst)}` : ""}. Corner of the wall at ${s.end ? h(s.end) : "?"}: ${s.seen === "open" ? "open too" : mot[s.corner_seen]}${s.corner != null ? `, ${s.corner} degrees` : ""}. The wall stands ${Math.abs(s.short).toFixed(2)} ${s.short > 0 ? "above" : "below"} what it ends on.`,
        ),
        L = r.sides.filter((s) => s.way?.length > 1).map((s) => s.way);
      return [
        texte(
          [
            r.town,
            r.hexes.round
              ? `Hexes: an army can go round in ${r.hexes.hexes} hexes, by ${h(r.hexes.by)}. The final word is the prepared map, which also closes the hexes under rock.`
              : "Hexes: no way round within 15 hexes.",
            ...l,
          ].join("\n"),
        ),
        await photo(k, { ...cadre(k, L.length ? L.flat() : r.sides.flatMap((s) => (s.end ? [s.end] : []))), lines: L }),
      ];
    },
  ],
  measure_march: [
    "The fastest march of an army between two places: turns, and the narrowest point on the way. Shown on a picture.",
    { from: LIEU, to: LIEU },
    ["from", "to"],
    async (k, a) => {
      const A = vers(k, a.from),
        Z = vers(k, a.to),
        r = await api(`/api/carte/${k.n}/trajet`, { from: { x: A[0], z: A[1] }, to: { x: Z[0], z: Z[1] }, path: true }),
        P = r.path || [A, Z];
      return [
        texte(
          `${tours(r)}${r.wades ? `, of which ${r.wades > 1 ? r.wades + " rivers waded" : "one river waded"} at about 86% of a turn each` : ""}${large(r)}${r.narrowest_at ? ` at hex ${hexDe(k, ...r.narrowest_at).join(", ")}` : ""}`,
        ),
        await photo(k, { ...cadre(k, P), lines: r.path ? [r.path] : [] }),
      ];
    },
  ],
  undo: [
    "Take back your own last gestures; what others did since stays. Give an id (from history) to take back one gesture only.",
    {
      count: N("How many", 1, 100),
      id: S("Only this gesture"),
      even_from_others: B("Only when the person asked for it"),
    },
    [],
    async (k, a) => {
      if (a.id) {
        const o = (await api(`/api/carte/${k.n}/journal`)).ops.find((o) => o.id === a.id);
        if (o && o.by !== QUI && !a.even_from_others)
          throw Error(`This gesture was made by "${o.by}", not by you: ask before taking it back`);
      }
      const r = a.id
        ? await api(`/api/carte/${k.n}/enlever`, { id: a.id })
        : await api(`/api/carte/${k.n}/annuler`, { n: a.count || 1, by: QUI, force: !!a.even_from_others });
      return [
        texte(
          r.undone.length
            ? "Taken back: " + r.undone.map((o) => `${o.gesture} (${o.by})`).join(", ")
            : "Nothing to undo.",
        ),
      ];
    },
  ],
  redo: [
    "Do again what was just undone.",
    { count: N("How many", 1, 100) },
    [],
    async (k, a) => {
      const r = await api(`/api/carte/${k.n}/refaire`, { n: a.count || 1 });
      return [texte(r.redone.length ? "Done again: " + r.redone.map((o) => o.gesture).join(", ") : "Nothing to redo.")];
    },
  ],
  history: [
    "Every gesture made on the map, with who made it.",
    {},
    [],
    async (k) => {
      const r = await api(`/api/carte/${k.n}/journal`);
      return [
        texte(
          r.ops
            .map(
              (o, i) =>
                `${i + 1}. ${o.id} ${o.op}${o.name ? " " + o.name : ""}${o.mode ? " " + o.mode : ""} ${o.note ? `"${[o.note.title, o.note.why].filter(Boolean).join(": ")}"${o.note.proposed ? " (proposed)" : ""} ` : ""}by ${o.by}, ${new Date(o.at).toISOString().slice(0, 16).replace("T", " ")}`,
            )
            .join("\n") || "No gesture yet.",
        ),
      ];
    },
  ],
  see_objects: [
    "Pictures of objects of the game, to choose before placing them. 8 at most, by their full paths from list_library.",
    { models: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 8 } },
    ["models"],
    async (k, a) => {
      const o = [];
      for (const m of a.models.slice(0, 8)) {
        if (vie(m)) {
          o.push(
            texte(
              `${m}: ${vie(m).nom}. ${vie(m).t === "s" ? "A sound, heard in the game" : "It has no shape: place it, then look"}.`,
            ),
          );
          continue;
        }
        o.push(texte(m));
        o.push(
          await api("/api/objet?m=" + encodeURIComponent(m)).then(
            (b) => ({ type: "image", data: b.toString("base64"), mimeType: "image/jpeg" }),
            (e) => texte(e.message),
          ),
        );
      }
      return o;
    },
  ],
  list_library: [
    "The objects that can be placed: with whole_game about 2800 of the game, else those this map uses already. Each has a plain name, a kind and a people. The kinds fx, lamp and sound are fires, smokes, mists, lights and sounds of the game, placed like objects (life:...). search forgives misspellings, and reads English and French words: torch, field, graveyard, cliff. Without search, kind nor people, lists the kinds. place_object brings a new one to the map by itself; see_objects shows it first.",
    {
      search: S("Words: what it is, what it looks like, or its file name"),
      kind: S(
        "One kind only",
        GENRES.map((g) => g[0]),
      ),
      people: S("Bretonnia, Empire, Dwarfs, Wood Elves, Vampires..."),
      light: B("Only what gives light"),
      whole_game: B("Look through the whole game"),
      limit: N("60 by default", 1, 300),
    },
    [],
    async (k, a) => {
      const ici = new Map(k.e.models.filter((m) => !m.model.includes(":") || vie(m.model)).map((m) => [m.model, m])),
        use = await poses(),
        L = a.whole_game
          ? [...new Set([...(await api("/api/objets")).map((q) => q[0]), ...ici.keys()])]
          : [...ici.keys()],
        gens =
          a.people &&
          [...new Set(L.map((m) => fiche(m).p))].find((p) => p && p.toLowerCase() === a.people.toLowerCase());
      if (a.people && !gens)
        return [
          texte(
            "No such people here. There are: " +
              [...new Set(L.map((m) => fiche(m).p))].filter(Boolean).sort().join(", "),
          ),
        ];
      if (!a.search && !a.kind && !a.people && !a.light && a.whole_game)
        return [
          texte(
            "Kinds: " + GENRES.map(([q, n]) => `${q} (${n}, ${L.filter((m) => fiche(m).k === q).length})`).join(", "),
          ),
        ];
      const r = cherche(L, { text: a.search, kind: a.kind, people: gens, light: a.light }, use),
        n = a.limit || 60;
      return [
        texte(
          r.length
            ? r
                .slice(0, n)
                .map((f) => {
                  const u = use[nu(f.m)],
                    q = ici.get(f.m);
                  return `${f.n}  [${f.k}${f.p ? ", " + f.p : ""}${f.light ? ", gives light" : ""}${u ? `, the game's map holds ${u}` : ""}${q ? (vie(f.m) ? `, size ${vie(f.m).size} by default` : `, on this map, ${q.size.map((v) => (v / HEX_U).toFixed(1)).join(" x ")} hexes`) : ""}]  ${f.m}`;
                })
                .join("\n") + (r.length > n ? `\n... and ${r.length - n} more: narrow the search` : "")
            : "Nothing under these words.",
        ),
      ];
    },
  ],
  final_render: [
    "The view painted by Blender, with softer light and shadows. Takes one to three minutes; use look for everything else.",
    { at: LIEU, view: S("Default game", ["game", "far", "near"]), heading: N("Degrees", -360, 360) },
    ["at"],
    async (k, a) => {
      const [x, z] = vers(k, a.at),
        V = { game: [23.64, 17.88], far: [40, 40], near: [9, 6.5] }[a.view || "game"],
        r = await api(`/api/carte/${k.n}/rendu`, {
          cams: [{ nom: "ai", x, z, d: V[0], h: V[1], cap: a.heading || 0 }],
        });
      return [
        {
          type: "image",
          data: (await api(`/cartes/${k.n}/renders/render_ai.jpg?${Date.now()}`)).toString("base64"),
          mimeType: "image/jpeg",
        },
        texte(r.files[0]),
      ];
    },
  ],
  play_map: [
    "Take the map to the game, as the button Play my map does: hexes, land, pack, first turn, then the game opens on it. It takes a few minutes, and the game opens on the person's screen: ask before you start it. how: status (default, says where it is and what is missing), play, mod (makes the finished pack and puts it in the game's launcher) or stop.",
    { how: S("Default status", ["status", "play", "mod", "stop"]) },
    [],
    async (k, a) => {
      const h = a.how || "status",
        p =
          h === "status"
            ? await api(`/api/carte/${k.n}/play`)
            : (await api(`/api/carte/${k.n}/play`, h === "stop" ? { stop: true } : { go: h }),
              await api(`/api/carte/${k.n}/play`));
      const n = p.needs,
        L = [
          ["the game", n.game.state],
          ["the Assembly Kit", n.kit.state],
          ["CAIME", n.caime.state],
          ["the two helpers", n.helpers.state],
        ]
          .filter((q) => q[1] !== "ready")
          .map((q) => `${q[0]}: ${q[1]}`);
      return [
        texte(
          [
            L.length ? "Still missing: " + L.join(", ") : "Everything it needs is here.",
            p.run?.stopped
              ? `It stopped: ${p.run.stopped.what} ${p.run.stopped.then}`
              : p.run
                ? `On its way: ${p.report.at(-1)?.step || p.run.now}`
                : p.playing
                  ? "The game is open on it."
                  : p.played
                    ? `Last played ${p.played.when}${p.played.stale ? ", and the map changed since" : ""}.`
                    : "Never played yet.",
            p.mod.made ? `In the launcher${p.mod.stale ? ", from an older drawing" : ""}.` : "",
            ...p.report.flatMap((s) => (s.notes || []).map((t) => "- " + t)),
          ]
            .filter(Boolean)
            .join("\n"),
        ),
      ];
    },
  ],
  export_map: [
    "Write the map as files: heights, ground, terrain and roads as pictures, objects as a Terry layer, and the rest in map.json. Nothing goes into the game or its kit.",
    {},
    [],
    async (k) => {
      const r = await api(`/api/carte/${k.n}/exporter`, {});
      return [texte(`${r.folder}\n${r.log}`)];
    },
  ],
  this_computer: [
    "Whether the game and its Assembly Kit are on this computer, where, and what to do when one is missing. Drawing needs neither; the models of the game and a trial in the game need them. With game, the folder that holds Warhammer3.exe is set by hand, as the person gave it; an empty text gives the search back.",
    { game: S("Folder of the game, only when the person gave it") },
    [],
    async (k, a) => {
      const m = await api("/api/machine", a.game === undefined ? undefined : { game: a.game }),
        dit = {
          ready: "ready",
          update: "ready, Steam has an update waiting",
          coming: "Steam is installing it",
          away: "its disk is not plugged in",
          missing: "not found",
        },
        l = (n, e) =>
          `${n}: ${dit[e.state]}${e.percent != null ? `, ${e.percent} %` : ""}${e.path ? `, ${e.path}` : ""}`;
      return [
        texte(
          [
            l("The game", m.game),
            l("The Assembly Kit", m.kit),
            ...(m.wrong ? [`The folder set by hand is no longer the game: ${m.wrong}`] : []),
            ...(m.game.state === "missing"
              ? ["Ask the person where the game is, then call this again with game. Drawing works without it."]
              : m.kit.state === "missing"
                ? [
                    "The kit is free. Ask the person to install it with Steam: steam://install/1880380. Drawing works without it.",
                  ]
                : []),
          ].join("\n"),
        ),
      ];
    },
    true,
  ],
  list_maps: [
    "The maps that exist, with their size and their towns.",
    {},
    [],
    async () => [
      texte(
        (await api("/api/cartes"))
          .map((m) => `${m.name}: ${m.hexes.join(" x ")} hexes, ${m.gestures} gestures, towns ${m.towns.join(", ")}`)
          .join("\n") || "None.",
      ),
    ],
    true,
  ],
  return_points: [
    "The map as it was at earlier dates: one point is kept by itself every ten minutes of drawing. Alone, lists them. With back_to, the whole map returns to that point; what stands now becomes a point too, so that this can be undone. It also takes away the gestures the person made since: ask them first.",
    { back_to: S("The date of a point, exactly as listed") },
    [],
    async (k, a) => {
      if (a.back_to) {
        const r = await api(`/api/carte/${k.n}/return`, { id: a.back_to });
        return [
          texte(`The map is back to ${r.gestures} gestures. What stood before is the newest point of return_points.`),
        ];
      }
      const r = await api(`/api/carte/${k.n}/points`);
      return [
        texte(
          [
            r.folder ? `Kept in ${r.folder}` : "",
            ...r.points.map((p) => p.id),
            r.points.length ? "" : "No return point yet.",
          ]
            .filter(Boolean)
            .join("\n"),
        ),
      ];
    },
  ],
  new_map: [
    "Begin a map: bare land, an island, the open sea to raise land from, or the relief of a picture of heights (a GeoTIFF of the real Earth, or a grey tif or png). Its grounds, mountains, trees and houses are those of a map that is already there.",
    {
      name: S("Letters, digits and dashes"),
      title: S("Its name as people read it"),
      folder: S("Where its folder goes, only when the person said it. Left out: in their Documents"),
      width: N(
        "In hexes, an even number. The game's largest map is 1440 x 970; above 731520 hexes in all, every preparation is slow",
        40,
        2048,
      ),
      height: N("In hexes", 40, 2047),
      start: { type: "string", enum: ["land", "island", "sea", "heights"], description: "land by default" },
      coast: S(
        "With land: the sides where the sea lies, any of n, e, s and w together, such as 'sw'. Left out, the land runs to every edge",
      ),
      path: S(
        "With heights: the .tif or .png on this computer. The middle is kept when its shape is not that of the map",
      ),
      summit: N(
        "With heights: how high the highest summit stands, 6 by default; the game's own mountains reach 5 to 9",
        1,
        14,
      ),
      sea: N(
        "With heights: the part of the heights that lies under the sea, in %. 0 by default; a GeoTIFF knows its own sea",
        0,
        90,
      ),
      picture: B("Default true"),
      look: S(
        "Where the grounds, trees and houses come from: 'game' for those of the game itself (the default when a whole kingdom is on this table), 'example' for the free ones, or the name of a map",
      ),
    },
    ["name", "width", "height"],
    async (k, a) => {
      await api("/api/nouvelle", {
        source: "new",
        name: a.name,
        ...(a.title ? { title: a.title } : {}),
        folder: a.folder || "auto",
        width: Math.round(a.width),
        height: Math.round(a.height),
        start: a.start || "land",
        ...(a.coast ? { coast: a.coast.toLowerCase() } : {}),
        look: a.look || "example",
        ...(a.start === "heights" ? { path: a.path, summit: a.summit, sea: a.sea } : {}),
      });
      const n = await carte({ map: a.name });
      return [
        texte(`${a.name} is open: ${n.W} x ${n.H} hexes, empty. ${enUsage(a.name)}`),
        ...(await vueDe(n, a, { x: n.e.u[0] / 2, z: n.e.u[1] * 0.42, d: n.e.u[1] * 0.8, h: n.e.u[1] * 0.7 })),
      ];
    },
    true,
  ],
  open_project: [
    "Open a map made with CAIME (map.hex) or Terry (.terry), as a copy: the project itself is only read, never changed. Without a path, lists the projects found on this computer. With a path and no name, says what the project holds. The largest maps of the game open whole; give a frame to take only a part.",
    {
      path: S("The folder of the project, or its map.hex or .terry file"),
      name: S("Name of the new map: letters, digits and dashes"),
      picture: B("Default true"),
      look: S(
        "Where the grounds, trees and houses come from: 'game' for those of the game itself (the default when a whole kingdom is on this table), 'example' for the free ones, or the name of a map",
      ),
      frame: {
        type: "array",
        items: { type: "integer" },
        minItems: 4,
        maxItems: 4,
        description:
          "Only this part: column and row of the north-west corner, width, height, in hexes. 40 at least each way",
      },
    },
    [],
    async (k, a) => {
      if (!a.path) {
        const l = await api("/api/projets");
        return [
          texte(
            l.length
              ? l.map((q) => `${q.name}  (${q.game})\n  ${q.path}`).join("\n")
              : "No project was found: give its path",
          ),
        ];
      }
      if (!a.name) {
        const p = await api("/api/projet", { path: a.path });
        return [
          texte(
            `${p.title}: ${p.hexes.join(" x ")} hexes, ${p.towns} towns. Hexes: ${p.hex ? "yes" : "no"}. Ground painted in Terry: ${p.terry ? "yes" : "no"}. ${p.whole ? "It can be opened whole." : `Too large to be opened whole: give a frame of ${p.max} hexes a side at most.`} Give a name to open it.`,
          ),
        ];
      }
      const r = await api("/api/nouvelle", {
          source: "project",
          name: a.name,
          folder: "auto",
          path: a.path,
          look: a.look || "example",
          frame: a.frame,
        }),
        n = await carte({ map: a.name });
      return [
        texte(
          [
            `${a.name} is open: ${n.W} x ${n.H} hexes, ${r.towns} towns, ${r.roads} roads, ${r.rivers} rivers, ${r.objects} objects, ${r.trees} trees. It is a copy. ${enUsage(a.name)}`,
            ...r.notes.map((t) => "- " + t),
          ].join("\n"),
        ),
        ...(await vueDe(n, a, { x: n.e.u[0] / 2, z: n.e.u[1] * 0.42, d: n.e.u[1] * 0.8, h: n.e.u[1] * 0.7 })),
      ];
    },
    true,
  ],
  settle_gesture: [
    "After a new terrain, check lists the gestures that no longer agree with the land. keep: it stays as it is. redo: again at the new height (only for what aims at a level). aside: it leaves the map and waits. back: a gesture set aside returns. Settle only your own gestures, unless the person asked for theirs.",
    {
      id: S("Name of the gesture, from check. all, with keep: every one of them, once you have looked at the map"),
      how: S("What to do", ["keep", "redo", "aside", "back"]),
    },
    ["id", "how"],
    async (k, a) => {
      await api(`/api/carte/${k.n}/regler`, { id: a.id, how: a.how });
      return [texte("Done. Look at the place and run check.")];
    },
  ],
  draw_many: [
    "Several gestures in one call, in order, with one check and one picture at the end. The best way to compose a place: relief first, then water, roads, towns, forests, details.",
    {
      gestures: {
        type: "array",
        minItems: 1,
        maxItems: 60,
        items: {
          type: "object",
          properties: { tool: S("Name of a drawing tool", Object.keys(G)), args: { type: "object" } },
          required: ["tool", "args"],
        },
      },
      picture: B("Default true"),
      dry_run: B("Nothing is kept: says which gestures would be refused, and the warnings they would bring"),
    },
    ["gestures"],
    (k, a) =>
      gestes(
        k,
        a.gestures.map((g) => [g.tool, g.args]),
        a.picture,
        a.dry_run,
      ),
  ],
};
/** the whole guide in one answer. On the command line, where no client shows the tools, their parameters come with it */
const page = () =>
  [
    ...Object.entries(GUIDE)
      .filter(([q]) => LIGNE || q !== "code")
      .map(([q, t]) => q.toUpperCase() + "\n" + t),
    ...(LIGNE ? ["EVERY TOOL AND ITS PARAMETERS\n" + signes()] : []),
  ].join("\n\n");
const signe = (o) => {
  const d = o.inputSchema,
    g = G[o.name];
  return (
    o.name +
    "(" +
    Object.entries(d.properties)
      .filter(([q]) => q !== "map" && q !== "picture" && !(g && (DIRE[q] || q === "dry_run")))
      .map(
        ([q, p]) =>
          q +
          (d.required?.includes(q) ? "*" : "") +
          (p.enum
            ? p.enum.length > 30
              ? " one of " + p.enum.length + ", see help"
              : " " + p.enum.join("|")
            : p.minimum != null
              ? ` ${p.minimum}..${p.maximum ?? ""}`
              : p.type === "boolean"
                ? " true|false"
                : ""),
      )
      .join(", ") +
    ")"
  );
};
const signes = () =>
  `* is needed. at, from, to: [column, row] or a name. points: a list of them. Every tool also takes map. Those that draw also take title, why, proposed, picture and dry_run. help <tool> says what one parameter means.
` + OUTILS.map(signe).join("\n");
const MAP = { map: S("Default: the last one") },
  LIT = new Set([
    "map_overview",
    "start_sheet",
    "campaign_sheet",
    "look",
    "parchment",
    "check",
    "inspect",
    "measure_march",
    "read_sheet",
    "history",
    "list_library",
    "see_objects",
    "list_regions",
    "list_maps",
    "final_render",
    "guide",
    "read_area",
    "read_line",
    "list_factions",
    "find_places",
  ]),
  schema = (p, r) => ({
    type: "object",
    properties: { ...p, ...MAP },
    ...(r?.length ? { required: r } : {}),
    additionalProperties: false,
  });
const OUTILS = [
  ...Object.entries(OUT).map(([name, [description, p, r]]) => ({
    name,
    description,
    inputSchema: schema(p, r),
    annotations: { readOnlyHint: LIT.has(name), openWorldHint: false },
  })),
  ...Object.entries(G).map(([name, [description, p, r]]) => ({
    name,
    description,
    inputSchema: schema({ ...p, ...DIRE, picture: B("Default true"), dry_run: B("Keeps nothing") }, r),
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  })),
];
const CONSIGNES = `The Cartographer: a live 3D campaign map for Total War: Warhammer 3, of any land and any people of the game, that a person and you shape together. The person may have it open: your gestures appear there at once under a blue seal, and theirs reach you.
New here? Call guide once, first: it holds everything, with a whole recipe. How to work: 1) map_overview, then look at the place, or read_area and read_line, which give it in letters and numbers. 2) Compose with draw_many: relief, water, roads, towns, forests, ground, details. 3) Look at the picture that comes back, from the game camera and from above, and judge it like an artist. 4) Fix every new warning you caused. 5) check, then show compare.
Every drawing tool answers with the new warnings it caused and a picture; picture: false leaves it out, dry_run: true keeps nothing.
Rules of the map: positions are [column, row] hexes, row 0 is north. A town covers 19 hexes and needs 6 hexes of open approach. A pass needs at least 3 hexes, 5 is comfortable. Ranges follow a crest and never stand alone like cones: join them by passes. Rivers go from mountains to the sea. Forests gather at the foot of mountains, not in scattered dots. Avoid emptiness, not distance.
Everything can be undone; never undo the gestures of the person unless they ask. Do not present an invented place as Warhammer lore.`;
/** how often the game's own map uses each object, when that is known */
let usage = null;
const poses = async () =>
  (usage ||= await readFile(join(ICI, "app", "poses.json"), "utf8")
    .then((t) => ({ ...JSON.parse(t), ...COMPTES }))
    .catch(() => ({})));
// ---- the protocol
const rep = (id, result, error) =>
  process.stdout.write(JSON.stringify(error ? { jsonrpc: "2.0", id, error } : { jsonrpc: "2.0", id, result }) + "\n");
let suite = Promise.resolve(),
  encours = 0,
  fini = false;
const sort = () => {
  if (fini && !encours) process.exit(0);
};
async function appelle(p) {
  const n = p?.name,
    a = p?.arguments || {};
  try {
    if (G[n]) {
      const { picture, map, dry_run, ...r } = a;
      return { content: await gestes(await carte(a), [[n, r]], picture, dry_run) };
    }
    const o = OUT[n];
    if (!o) throw Error("Unknown tool: " + n);
    for (const q in a)
      if (!o[1][q] && q !== "map" && !(q === "picture" && !a[q]))
        throw Error(`${n} does not know "${q}". It takes: ${[...Object.keys(o[1]), "map"].join(", ")}`);
    for (const q of o[2]) if (a[q] == null) throw Error(`${n} needs "${q}"`);
    return { content: await o[3](o[4] ? null : await carte(a), a) };
  } catch (e) {
    return { content: [texte(e.message)], isError: true };
  }
}
// ---- the command line
const mots = process.argv.slice(2),
  entree = async (s) => {
    const { readFileSync } = await import("node:fs"),
      t =
        s == null
          ? "{}"
          : s === "-"
            ? readFileSync(0, "utf8")
            : s[0] === "@"
              ? (() => {
                  try {
                    return readFileSync(s.slice(1), "utf8");
                  } catch (e) {
                    throw Error(`${s.slice(1)} ${e.code === "ENOENT" ? "is not there" : "cannot be read"}`);
                  }
                })()
              : s;
    try {
      return JSON.parse(t.replace(/^\ufeff/, ""));
    } catch (e) {
      throw Error(
        "These parameters are not JSON: " +
          e.message +
          '. In a shell that eats quotes, write them in a file and give "@file.json", with its quotes',
      );
    }
  };
async function commande() {
  const opt = (n) => {
      const i = mots.indexOf(n);
      if (i < 0) return null;
      return mots.splice(i, n === "--json" ? 1 : 2)[1] ?? true;
    },
    brutes = opt("--json"),
    out = opt("--out"),
    table = opt("--map"),
    [n, s] = mots,
    dis = (r) => {
      const im = r.content.find((c) => c.type === "image");
      console.log(
        brutes
          ? JSON.stringify(
              r.content.data ?? {
                ok: !r.isError,
                text: r.content
                  .filter((c) => c.text)
                  .map((c) => c.text)
                  .join("\n"),
              },
            )
          : r.content
              .filter((c) => c.text)
              .map((c) => c.text)
              .join("\n"),
      );
      return im;
    },
    joue = async (tool, args = {}) => {
      const avec = G[tool] || ["draw_many", "fix_warnings", "new_map", "open_region", "open_project"].includes(tool);
      const r = await appelle({
          name: tool,
          arguments: avec && !out && args.picture == null ? { ...args, picture: false } : args,
        }),
        im = dis(r);
      if (im && typeof out === "string") {
        const { writeFileSync } = await import("node:fs");
        writeFileSync(out, Buffer.from(im.data, "base64"));
        brutes || console.log("Picture: " + out);
      }
      const bon = !r.isError && !r.content.refused;
      if (!bon) process.exitCode = 1;
      return bon;
    };
  if (typeof table === "string") courante = table;
  if (n === "stop") {
    if (
      !(await rejoint().then(
        () => true,
        () => false,
      ))
    )
      return console.log("The map server is not running.");
    const r = await brut("/api/arret", {});
    return console.log(r.text);
  }
  if (n === "guide" && s && !/^[-@{]/.test(s)) return void (await joue("guide", { subject: s }));
  if (n === "tools")
    return console.log(OUTILS.map((o) => `${o.name.padEnd(17)} ${o.description.split(/(?<=\.)\s/)[0]}`).join("\n"));
  if (n === "help" && mots.length > 2) {
    const l = mots.slice(1);
    for (const m of l) {
      mots.splice(0, mots.length, "help", m);
      console.log("\n" + m.toUpperCase());
      await commande();
    }
    return;
  }
  if (n === "help") {
    const o = OUTILS.find((o) => o.name === s);
    if (!o && (!s || ["run", "tools", "help", "stop"].includes(s)))
      return console.log(GUIDE.code + (s ? "" : "\n\n" + signes()));
    if (!o) throw Error("Unknown tool: " + s + ". The command tools lists them");
    const d = o.inputSchema;
    if (brutes) return console.log(JSON.stringify(o));
    const t = (p) =>
      p.enum
        ? p.enum.map((v) => JSON.stringify(v)).join(" | ")
        : p.anyOf
          ? "[column, row] or a name"
          : p.type === "array"
            ? "list"
            : p.type;
    return console.log(
      [
        o.description,
        "",
        ...Object.entries(d.properties).map(
          ([q, p]) =>
            `  ${(q + (d.required?.includes(q) ? " *" : "")).padEnd(15)} ${t(p)}${p.minimum != null ? `, ${p.minimum} to ${p.maximum ?? "any"}` : ""}${p.description ? ". " + p.description : ""}`,
        ),
        "",
        "* needed",
      ].join("\n"),
    );
  }
  if (n === "run") {
    const L = await entree(s && s !== "-" && s[0] !== "@" ? "@" + s : s);
    if (!Array.isArray(L)) throw Error('A run is a list of {"tool": "...", "args": {...}}');
    for (let i = 0; i < L.length;) {
      const q = L[i],
        seul = (p) => brutes || !G[p.tool] || p.args?.picture != null || p.args?.dry_run;
      let j = i + 1;
      if (!seul(q)) while (j < L.length && j - i < 60 && !seul(L[j]) && L[j].args?.map === q.args?.map) j++; // gestures that follow each other go together : one check for all of them, not two for each
      brutes || console.log(j - i > 1 ? `\n# ${i + 1} to ${j}. ${j - i} gestures` : `\n# ${i + 1}. ${q.tool}`);
      if (
        !(j - i > 1
          ? await joue("draw_many", {
              ...(q.args?.map ? { map: q.args.map } : {}),
              gestures: L.slice(i, j).map((p) => {
                const { map, ...args } = p.args || {};
                return { tool: p.tool, args };
              }),
            })
          : await joue(q.tool, q.args))
      ) {
        if (j < L.length)
          console.error(
            j + 1 === L.length
              ? `Step ${L.length} of the file was not run.`
              : `Steps ${j + 1} to ${L.length} of the file were not run.`,
          );
        return;
      }
      i = j;
    }
    return;
  }
  await joue(n, await entree(s));
}
if (mots.length)
  await commande().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
else
  createInterface({ input: process.stdin })
    .on("line", (l) => {
      if (!l.trim()) return;
      let m;
      try {
        m = JSON.parse(l);
      } catch {
        return rep(null, null, { code: -32700, message: "Parse error" });
      }
      if (m.id === undefined || !m.method) return;
      if (m.method === "initialize")
        return rep(m.id, {
          protocolVersion: ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"].includes(m.params?.protocolVersion)
            ? m.params.protocolVersion
            : "2025-06-18",
          capabilities: { tools: {} },
          serverInfo: { name: "cartographer", title: "The Cartographer", version: "1.0.0" },
          instructions: CONSIGNES,
        });
      if (m.method === "ping") return rep(m.id, {});
      if (m.method === "tools/list") return rep(m.id, { tools: OUTILS });
      if (m.method === "tools/call") {
        encours++;
        suite = suite
          .then(() => appelle(m.params))
          .then((r) => rep(m.id, r))
          .finally(() => {
            encours--;
            sort();
          });
        return;
      }
      rep(m.id, null, { code: -32601, message: "Method not found" });
    })
    .on("close", () => {
      fini = true;
      sort();
    });
