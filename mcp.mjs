// mcp.mjs - the same gestures as the window, for an AI. Standard MCP over stdio, no library ; starts the map server when it is not running.
import http from "node:http";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { join } from "node:path";
import { ICI } from "./charger.mjs";
import { HEX_U } from "./app/noyau.js";
import { CLIMATS } from "./app/regions.js";

const PORT = +(process.env.CARTOGRAPHE_PORT || 4520),
  QUI = (process.env.CARTOGRAPHE_NAME || "AI").slice(0, 24),
  U = `http://127.0.0.1:${PORT}`;
// ---- the server
const brut = (chemin, corps) =>
  new Promise((bon, non) => {
    const q = http.request(
      U + chemin,
      {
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
    if (r.app !== "cartographe") throw Error("Port " + PORT + " is used by another program");
  });
async function veille() {
  try {
    return await debout();
  } catch (e) {
    if (e.code !== "ECONNREFUSED") throw e;
  }
  depart ||= (async () => {
    spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT), "--repos"], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    }).unref();
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 150));
      try {
        return await debout();
      } catch {}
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
async function carte(a) {
  const n = a.map || courante || (await api("/api/cartes"))[0]?.name;
  if (!n) throw Error("There is no map yet: node exemple.mjs draws the example");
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
      +(Math.max(0.01, k.H - p[1] - 0.5) * k.UZ).toFixed(3),
    ];
  },
  hexDe = (k, x, z) => [Math.floor(x / k.UX), Math.floor(k.H - z / k.UZ)],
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
const routeDe = async (k, p) => (await api(`/api/carte/${k.n}/road?x=${p[0]}&z=${p[1]}`)).road;
const POINTS = {
    type: "array",
    minItems: 1,
    maxItems: 400,
    description:
      "Line of points, each [column, row] in hexes (column grows to the east, row grows to the SOUTH) or the name of a town or landmark. A smooth curve passes through them.",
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
  ],
  VILLES = [
    "bretonnia_major_level_3",
    "bretonnia_minor_level_2",
    "empire_town_2",
    "empire_mountain_fort",
    "dwarf_major_2",
    "dwarf_minor_2",
  ];
const G = {
  shape_land: [
    "Raise, hollow or level the land along a line or at a point, with a soft edge. For whole ranges prefer raise_mountains. A river under it answers by itself: it digs its bed again, goes round what is too high or stops there, and falls where the ground leaves a step.",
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
    },
    [],
    (k, a) => ({ op: "regions", ...(a.tidy ? { tidy: true } : a.start_again ? { all: true } : {}) }),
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
      name: S("Another name, for one region"),
      owner: S(
        "Who holds them: a name, or the name or key of a faction of the game (list_factions). Empty leaves a ruin",
      ),
      climate: S("What the game takes the land for; without it the ground decides", Object.keys(CLIMATS)),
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
      };
    },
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
      width: N("Width of the floor, in hexes", 1.5, 15),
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
    "Give a river that is already on the map another course. The first and the last point lie on the river, the others say where it goes between them: only that stretch changes, its old bed is filled. To move its source or its mouth, put one end of the line on the river and the other where it should start or end. Bridges of drawn roads follow; a road that was painted on the first map may need a bridge or a ford: run check.",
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
    "Draw a road. It evens the ground, clears trees and builds bridges over water: the road straightens to the way of its hexes one hex before the bridge and one after, and the deck lies on that line. Over a river ships sail, the bridge is a block of at least 6 water hexes, laid by itself: the answer gives its size and says if it misses a bank. That rule was read on the Immortal Empires, not yet tried in game with a map from here.",
    {
      points: POINTS,
      kind: S("A great road is wide and beaten, a path is a trace in the grass (default road)", [
        "great",
        "road",
        "path",
      ]),
      width: N("In hexes; by default the kind decides", 0.5, 2),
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
      square: true,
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
        square: true,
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
        square: true,
      };
    },
  ],
  erase_road: [
    "Wipe a road off the map: its drawing, its passage and its bridges. With one point and no radius, the whole stretch goes, from one crossroads or dead end to the next; with a radius, only what lies under the line.",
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
      };
    },
  ],
  dress: [
    "Fields (wheat, crops, vines, in parcels along the nearest road), rocks (boulders in heaps) or flowers and bushes, along a line or at a point. They keep off roads, water and towns. Clear removes them and leaves the trees. On the map of a region only.",
    {
      points: POINTS,
      radius: N("In hexes", 0.5, 30),
      mode: S("What to lay down", ["fields", "rocks", "flowers", "clear"]),
      density: N("Default 1", 0.2, 3),
    },
    ["points", "radius", "mode"],
    (k, a) => ({ op: "dress", points: ligne(k, a.points), radius: u(a.radius), mode: a.mode, density: a.density ?? 1 }),
  ],
  forest: [
    "Plant or clear trees along a line or at a point.",
    {
      points: POINTS,
      radius: N("In hexes", 0.5, 30),
      mode: S("Default plant", ["plant", "clear"]),
      species: S("Default auto: broad trees below, conifers above, snowy ones on the tops", [
        "auto",
        "lowland",
        "mountain",
        "snow",
        "shrubs",
      ]),
      density: N("1 is the game's own density", 0.2, 3),
    },
    ["points", "radius"],
    (k, a) => ({
      op: "forest",
      points: ligne(k, a.points),
      radius: u(a.radius),
      mode: a.mode || "plant",
      species: a.species || "auto",
      natural: true,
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
  place_town: [
    "Found a town. The ground is levelled and cleared for its 19 hexes. Keep it 4 hexes or more away from a river bed, which the levelling would cover; leave at least 6 hexes of open approach, and link it with draw_road.",
    {
      name: S("Name shown on the map"),
      at: LIEU,
      model: S("Game model, by default a small Bretonnian town", VILLES),
      dukedom: S("Bretonnian dukedom, or the land it belongs to"),
      facing: N("Degrees", -360, 360),
    },
    ["name", "at"],
    (k, a) => {
      const [x, z] = vers(k, a.at),
        m = a.model || "bretonnia_minor_level_2";
      return {
        op: "town",
        name: a.name,
        x,
        z,
        prefab: m,
        dukedom: a.dukedom,
        yaw: a.facing ?? 0,
        rank: /major|town|fort/.test(m) ? "majeure" : "mineure",
      };
    },
  ],
  place_object: [
    "Place one object or one mountain of the game. See list_library for the models.",
    {
      model: S("Model path from list_library, or its file name"),
      at: LIEU,
      facing: N("Degrees", -360, 360),
      scale: N("1 is the size of the model", 0.05, 4),
    },
    ["model", "at"],
    async (k, a) => {
      if (/^rigidmodels\/campaign\//.test(a.model) && !k.e.models.some((m) => m.model === a.model)) {
        await api(`/api/carte/${k.n}/objets`, { model: a.model });
        k.e.models = (await api(`/api/carte/${k.n}/etat`)).models;
      }
      const [x, z] = vers(k, a.at),
        l = k.e.models,
        m = l.find((m) => m.model === a.model) || l.find((m) => m.model.split("/").pop().split(".")[0] === a.model);
      if (!m) throw Error(`Unknown model "${a.model}": use list_library`);
      return { op: "place", model: m.model, x, z, yaw: a.facing ?? 0, scale: a.scale ?? 1 };
    },
  ],
  move_object: [
    "Move, turn or resize an object or a town. Ids come from inspect.",
    { id: S("Id of the object"), to: LIEU, turn: N("Degrees to add", -360, 360), grow: N("Factor", 0.2, 5) },
    ["id"],
    (k, a) => {
      const [x, z] = a.to ? vers(k, a.to) : [];
      return { op: "move", follow: true, target: a.id, x, z, turn: a.turn, grow: a.grow };
    },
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
const DIRE = {
  title: S("A short name for this gesture, as a person would write it in the history"),
  why: S("Why it is made: the source, the rule or the reason"),
  proposed: B("Not decided yet by the person (default true)"),
};
const cle = (w) => `${w.type}|${Math.round(w.x / 2)}|${Math.round(w.z / 2)}`,
  dit = (w) => `${w.level > 1 ? "!" : "-"} ${w.text} (hex ${w.hex.join(", ")})`;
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
async function gestes(k, liste, voir) {
  const avant = connus.get(k.n) && connus.get(k.n).seq === k.e.seq ? connus.get(k.n) : await controle(k),
    faits = [],
    P = [];
  let rate = null;
  for (const [nom, a] of liste)
    try {
      const g = G[nom];
      if (!g) throw Error(`Unknown gesture "${nom}". Known: ${Object.keys(G).join(", ")}`);
      for (const q of g[2]) if (a?.[q] == null) throw Error(`${nom} needs "${q}"`);
      for (const q in a)
        if (!g[1][q] && !["map", "picture", ...Object.keys(DIRE)].includes(q))
          throw Error(`${nom} does not know "${q}". It takes: ${Object.keys(g[1]).join(", ")}`);
      if (nom === "shape_land" && (a.amount == null) === (a.level == null))
        throw Error('shape_land needs either "amount" or "level"');
      const op = net({
          ...(await g[3](k, a)),
          ...(a.title || a.why ? { note: { title: a.title, why: a.why, proposed: a.proposed ?? true } } : {}),
        }),
        r = await api(`/api/carte/${k.n}/op`, { op, by: QUI });
      faits.push(
        `${nom} done, gesture ${r.id}` +
          (r.touches ? `. CAREFUL: it changes ${r.touches}` : "") +
          (r.crossing ? `. ${r.crossing}` : "") +
          (r.water ? `. ${r.water}` : "") +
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
      if (["place_town", "name_landmark"].includes(nom)) k.e = await api(`/api/carte/${k.n}/etat`);
    } catch (e) {
      rate = `${nom} was refused: ${e.message}`;
      break;
    }
  if (!faits.length) throw Error(rate);
  const ap = await controle(k);
  ap.seq = (await api(`/api/carte/${k.n}/etat`)).seq;
  const va = new Set(avant.warnings.map(cle)),
    vb = new Set(ap.warnings.map(cle)),
    neufs = ap.warnings.filter((w) => !va.has(cle(w))),
    regles = avant.warnings.filter((w) => !vb.has(cle(w)));
  const T = [
      ...faits,
      ...(rate ? [rate + " The gestures before it stand; undo takes them back."] : []),
      neufs.length ? "NEW WARNINGS:\n" + neufs.map(dit).join("\n") : "No new warning.",
      ...(regles.length ? ["Solved:\n" + regles.map(dit).join("\n")] : []),
      compte(ap),
    ],
    C = [texte(T.join("\n"))];
  if (voir !== false)
    try {
      C.push(await photo(k, cadre(k, P.length ? P : [[k.e.u[0] / 2, k.e.u[1] / 2]])));
    } catch (e) {
      C.push(texte("The picture could not be drawn: " + e.message));
    }
  return C;
}
const tours = (r) => (r.turns == null ? "closed, no army can go" : `${(+r.turns).toFixed(1)} turns`),
  large = (r) =>
    r.narrowest_hex == null
      ? ""
      : r.narrowest_hex >= 99
        ? ", open country"
        : `, narrowest ${r.narrowest_hex} hexes` + (r.narrowest_hex < 3 ? " (TOO NARROW)" : "");
const OUT = {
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
    "See the map in 3D.",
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
        const p = r.province || (r.void ? "LAND WITHOUT A TOWN" : "NO PROVINCE");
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
                      `  ${r.name}: ${r.hexes} hexes${r.pieces > 1 ? " in " + r.pieces + " pieces" : ""}${r.owner ? ", held by " + r.owner : ""}${r.middle ? ", around " + hexDe(k, ...r.middle).join(", ") : ""}. Next to ${r.neighbours.map(nom).join(", ") || "nobody"}`,
                  )
                  .join("\n"),
            )
            .join("\n"),
        ),
      ];
    },
  ],
  parchment: [
    "The parchment map, with numbered warnings if wanted.",
    { warnings: B("Pin the warnings (default true)") },
    [],
    async (k, a) => [
      await photo(k, {
        parchment: true,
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
            ...r.warnings.map(dit),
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
          `Hex ${r.hex.join(", ")}: height ${r.height}, slope ${r.slope_degrees} degrees, ${CLASSES[r.terrain] || r.terrain}, ground ${r.ground}${r.road ? ", on a road" : ""}\n` +
            (r.objects
              .map(
                (o) =>
                  `${o.id}  ${o.town ? "town " + o.town : o.model.split("/").pop()}  at ${hexDe(k, o.x, o.z).join(", ")}, ${(o.distance / HEX_U).toFixed(1)} hexes away`,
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
    "Models that can be placed, with their size in hexes. With whole_game, also the campaign objects of the game that are not on this map yet, about 2600: ruins, graves, shacks, bones, banners, pieces of towns of every people. place_object brings them to the map by itself.",
    {
      search: S("Part of a name"),
      whole_game: B("Look through the whole game. Without search nor family, lists the families"),
      family: S(
        "With whole_game: Bretonnia, Ruins and graves, Camps and works, Rocks and cliffs, Plants, Wood Elves, Vampires...",
      ),
    },
    [],
    async (k, a) =>
      a.whole_game
        ? duJeu(a)
        : [
            texte(
              k.e.models
                .filter((m) => !m.model.includes(":") && m.model.includes((a.search || "").toLowerCase()))
                .map(
                  (m) =>
                    `${m.model}  (${m.kind === "mont" ? "mountain" : "object"}, ${m.size.map((v) => (v / HEX_U).toFixed(1)).join(" x ")})`,
                )
                .join("\n") || "Nothing under this name.",
            ),
          ],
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
  export_map: [
    "Write the map as files: heights, ground, terrain and roads as pictures, objects as a Terry layer, and the rest in map.json. Nothing goes into the game or its kit.",
    {},
    [],
    async (k) => {
      const r = await api(`/api/carte/${k.n}/exporter`, {});
      return [texte(`${r.folder}\n${r.log}`)];
    },
  ],
  list_maps: [
    "The maps that exist.",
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
  new_map: [
    "Begin a map: bare land, an island, the open sea to raise land from, or the relief of a picture of heights (a GeoTIFF of the real Earth, or a grey tif or png). Its grounds, mountains, trees and houses are those of a map that is already there.",
    {
      name: S("Letters, digits and dashes"),
      width: N("In hexes", 40, 400),
      height: N("In hexes", 40, 400),
      start: { type: "string", enum: ["land", "island", "sea", "heights"], description: "land by default" },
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
      look: S("The map whose grounds and models are used, 'example' by default"),
    },
    ["name", "width", "height"],
    async (k, a) => {
      await api("/api/nouvelle", {
        source: "new",
        name: a.name,
        width: Math.round(a.width),
        height: Math.round(a.height),
        start: a.start || "land",
        look: a.look || "example",
        ...(a.start === "heights" ? { path: a.path, summit: a.summit, sea: a.sea } : {}),
      });
      const n = await carte({ map: a.name });
      return [
        texte(`${a.name} is open: ${n.W} x ${n.H} hexes, empty. It is now the map in use.`),
        await photo(n, { x: n.e.u[0] / 2, z: n.e.u[1] * 0.42, d: n.e.u[1] * 0.8, h: n.e.u[1] * 0.7 }),
      ];
    },
  ],
  open_project: [
    "Open a map made with CAIME (map.hex) or Terry (.terry), as a copy: the project itself is only read, never changed. Without a path, lists the projects found on this computer. With a path and no name, says what the project holds. A project of more than 480 hexes a side needs a frame.",
    {
      path: S("The folder of the project, or its map.hex or .terry file"),
      name: S("Name of the new map: letters, digits and dashes"),
      look: S("The map whose grounds, trees and houses are used, 'example' by default"),
      frame: {
        type: "array",
        items: { type: "integer" },
        minItems: 4,
        maxItems: 4,
        description:
          "Only this part: column and row of the north-west corner, width, height, in hexes. 40 to 480 each way",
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
          path: a.path,
          look: a.look || "example",
          frame: a.frame,
        }),
        n = await carte({ map: a.name });
      return [
        texte(
          [
            `${a.name} is open: ${n.W} x ${n.H} hexes, ${r.towns} towns, ${r.roads} roads, ${r.rivers} rivers, ${r.objects} objects, ${r.trees} trees. It is a copy, and it is now the map in use.`,
            ...r.notes.map((t) => "- " + t),
          ].join("\n"),
        ),
        await photo(n, { x: n.e.u[0] / 2, z: n.e.u[1] * 0.42, d: n.e.u[1] * 0.8, h: n.e.u[1] * 0.7 }),
      ];
    },
  ],
  settle_gesture: [
    "After a new terrain, check lists the gestures that no longer agree with the land. keep: it stays as it is. redo: again at the new height (only for what aims at a level). aside: it leaves the map and waits. back: a gesture set aside returns. Settle only your own gestures, unless the person asked for theirs.",
    { id: S("Name of the gesture, from check"), how: S("What to do", ["keep", "redo", "aside", "back"]) },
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
    },
    ["gestures"],
    (k, a) =>
      gestes(
        k,
        a.gestures.map((g) => [g.tool, g.args]),
        a.picture,
      ),
  ],
};
const MAP = { map: S("Name of the map; by default the last one used") },
  LIT = new Set([
    "map_overview",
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
  ]),
  schema = (p, r) => ({ type: "object", properties: { ...p, ...MAP }, required: r, additionalProperties: false });
const OUTILS = [
  ...Object.entries(OUT).map(([name, [description, p, r]]) => ({
    name,
    description,
    inputSchema: schema(p, r),
    annotations: { readOnlyHint: LIT.has(name), openWorldHint: false },
  })),
  ...Object.entries(G).map(([name, [description, p, r]]) => ({
    name,
    description: description + " Answers with new warnings and a picture.",
    inputSchema: schema({ ...p, ...DIRE, picture: B("Default true") }, r),
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  })),
];
const CONSIGNES = `The Cartographer: a live 3D campaign map for Total War: WARHAMMER III that a person and you shape together. The person may have it open: your gestures appear there at once under a blue seal, and theirs reach you.
How to work: 1) map_overview, then look at the place. 2) Compose with draw_many: relief, water, roads, towns, forests, ground, details. 3) Look at the picture that comes back, from the game camera and from above, and judge it like an artist. 4) Fix every new warning you caused. 5) check, then show compare.
Rules of the map: positions are [column, row] hexes, row 0 is north. A town covers 19 hexes and needs 6 hexes of open approach. A pass needs at least 3 hexes, 5 is comfortable. Ranges follow a crest and never stand alone like cones: join them by passes. Rivers go from mountains to the sea. Forests gather at the foot of mountains, not in scattered dots. Avoid emptiness, not distance.
Everything can be undone; never undo the gestures of the person unless they ask. Do not present an invented place as Warhammer lore.`;
async function duJeu(a) {
  const l = await api("/api/objets"),
    s = (a.search || "").toLowerCase(),
    f = (a.family || "").toLowerCase(),
    n = {};
  if (!s && !f) {
    for (const [, q] of l) n[q] = (n[q] || 0) + 1;
    return [
      texte(
        "Families: " +
          Object.entries(n)
            .map(([q, v]) => `${q} (${v})`)
            .join(", "),
      ),
    ];
  }
  const v = l.filter(([m, q]) => m.includes(s) && q.toLowerCase().includes(f));
  return [
    texte(
      v.length
        ? v
            .slice(0, 150)
            .map((q) => q[0])
            .join("\n") + (v.length > 150 ? `\n... and ${v.length - 150} more: narrow the search` : "")
        : "Nothing under this name.",
    ),
  ];
}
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
      const { picture, map, ...r } = a;
      return { content: await gestes(await carte(a), [[n, r]], picture) };
    }
    const o = OUT[n];
    if (!o) throw Error("Unknown tool: " + n);
    for (const q of o[2]) if (a[q] == null) throw Error(`${n} needs "${q}"`);
    return { content: await o[3](o[4] ? null : await carte(a), a) };
  } catch (e) {
    return { content: [texte(e.message)], isError: true };
  }
}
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
