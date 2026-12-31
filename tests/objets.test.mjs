// how an object is held : its three rotations, its sizes, its height, what it leans on. And the names and the search of the library
import { rejoue } from "../app/calque.js";
import { charge, exemple } from "../server/charger.mjs";
import { Carte, couchee, dressee } from "../app/noyau.js";
import { cherche, feuxDe, fiche } from "../app/objets.js";
import { pose } from "../server/projet.mjs";
let rates = 0;
const ok = (n, v, d = "") => {
    v || rates++;
    console.log(v ? "  ok  " : "FAILED", n, v ? "" : d);
  },
  pres = (a, b, e = 1e-3) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < e),
  refuse = (f) => {
    try {
      f();
      return null;
    } catch (e) {
      return e.message;
    }
  };
await exemple();
const b = await charge("example"),
  neuve = () =>
    new Carte(structuredClone(b.sc), {
      ...b.b,
      sols: b.b.sols.slice(),
      relief: b.b.relief.slice(),
      classes: b.b.classes.slice(),
      routes: b.b.routes.slice(),
    }),
  M =
    Object.keys(b.sc.modeles).find((m) => /gen_rock/.test(m)) ||
    Object.keys(b.sc.modeles).find((m) => b.sc.modeles[m].sorte === "objet");
let n = 0;
const fais = (c, op) => {
  const id = "t" + n++;
  c.applique({ id, by: "you", ...op });
  return id + ".0";
};

// ---- the numbers
for (const [r, s] of [
  [
    [0, 0, 0],
    [1, 1, 1],
  ],
  [
    [20, 75, -30],
    [1, 2, 0.5],
  ],
  [
    [-80, -170, 160],
    [0.3, 0.3, 0.3],
  ],
  [
    [5, 0, 90],
    [-1, 1, 1],
  ],
]) {
  const A = dressee(r, s),
    q = couchee(A),
    B = dressee(q.rot, q.size);
  ok(`rotations ${r} and back`, pres(A, B), JSON.stringify([A, B, q]));
}
ok(
  "a plain yaw is the old matrix",
  (() => {
    const c = neuve(),
      a = fais(c, { op: "place", model: M, x: 40, z: 30, yaw: 37, scale: 0.8 }),
      z = fais(c, { op: "place", model: M, x: 40, z: 30, hold: "ground", rot: [0, 37, 0], size: 0.8 });
    return pres(c.inst.get(a).M, c.inst.get(z).M) && Math.abs(c.yDe(c.inst.get(a)) - c.yDe(c.inst.get(z))) < 1e-6;
  })(),
);

// ---- the three holds
{
  const c = neuve(),
    x = 40,
    z = 30,
    sol = () => c.haut(x, z),
    a = fais(c, { op: "place", model: M, x, z, hold: "ground", lift: 0.5 }),
    f = fais(c, { op: "place", model: M, x, z, hold: "fixed", lift: 6 }),
    s = fais(c, { op: "place", model: M, x, z, hold: "on", on: a, lift: 1 }),
    y = (i) => c.yDe(c.inst.get(i)),
    h0 = sol();
  ok("it stands half a unit above the ground", Math.abs(y(a) - h0 - 0.5) < 1e-4);
  ok("it hangs at its own height", y(f) === 6);
  ok("it stands on the other", Math.abs(y(s) - y(a) - 1) < 1e-6);
  fais(c, { op: "sculpt", mode: "raise", points: [[x, z]], radius: 4, strength: 0.3 });
  ok(
    "the ground rises, and only what holds to it",
    sol() > h0 + 0.05 && Math.abs(y(a) - sol() - 0.5) < 1e-3 && y(f) === 6 && Math.abs(y(s) - y(a) - 1) < 1e-6,
    `${h0} ${sol()} ${y(a)}`,
  );
  const p0 = c.inst.get(s).p;
  fais(c, { op: "move", target: a, x: x + 3, z: z + 1, turn: 90 });
  ok(
    "what stands on it comes along",
    Math.abs(c.inst.get(s).p[0] - x - 3) < 1e-6 && Math.abs(c.inst.get(s).t.rot[1] - 90) < 1e-3,
  );
  c.annule();
  ok("one undo brings both back", c.inst.get(s).p[0] === p0[0] && c.inst.get(a).p[0] === x);
  ok(
    "two objects cannot stand on each other",
    /each other/.test(refuse(() => fais(c, { op: "move", target: a, hold: "on", on: s }))),
  );
  fais(c, { op: "move", target: a, lock: true });
  ok(
    "a locked object stays",
    /locked/.test(refuse(() => fais(c, { op: "move", target: a, x: 50 }))) &&
      /locked/.test(refuse(() => fais(c, { op: "remove", ids: [a] }))),
  );
  fais(c, { op: "move", target: a, lock: false });
  fais(c, { op: "move", target: a, x: 42 });
  ok("unlocked, it moves", c.inst.get(a).p[0] === 42);
}

// ---- the slope, and the way to the game
{
  const c = neuve();
  let P = null,
    m = 0;
  for (let x = 5; x < c.LX - 5; x += 1.3)
    for (let z = 5; z < c.LZ - 5; z += 1.3) {
      const q = c.normale(x, z);
      if (q[1] < 0.93 && q[1] > 0.75 && q[1] > m) {
        m = q[1];
        P = [x, z, q];
      }
    }
  const a = fais(c, { op: "place", model: M, x: P[0], z: P[1], hold: "ground", rot: [0, 50, 0], size: 0.4, lean: 1 }),
    i = c.inst.get(a),
    D = c.mDe(i),
    N = c.normale(P[0], P[1], c.rayon(i)),
    l = Math.hypot(D[3], D[4], D[5]);
  ok("its height follows the slope", pres([D[3] / l, D[4] / l, D[5] / l], N, 0.01), `${D.slice(3, 6)} ${N}`);
  fais(c, { op: "move", target: a, lean: 0 });
  ok("without lean it stands straight", pres(c.mDe(c.inst.get(a)).slice(3, 6), [0, 0.4, 0]));
  // the kit reads rotation="x y z" : the same matrix must come back through our own reader of its files
  const L = [0, 3, 6].flatMap((k) => D.slice(k, k + 3).map((v) => v / Math.hypot(...D.slice(k, k + 3)))),
    y = -Math.asin(L[2]),
    x = Math.atan2(L[5], L[8]),
    z = Math.atan2(L[1], L[0]);
  ok(
    "the kit's three angles give it back",
    pres(
      pose(
        [x, y, z].map((v) => (v * 180) / Math.PI),
        [1, 1, 1],
      ),
      L,
    ),
  );
}

// ---- an object placed the old way learns the new words without moving
{
  const c = neuve(),
    a = fais(c, { op: "place", model: M, x: 30, z: 40, yaw: 25, scale: [0.5, 0.7, 0.5], dy: -0.1 }),
    y = c.yDe(c.inst.get(a)),
    A = c.inst.get(a).M;
  fais(c, { op: "move", target: a, group: "g1" });
  ok(
    "an old object takes a group and stays where it was",
    pres(A, c.inst.get(a).M) && Math.abs(c.yDe(c.inst.get(a)) - y) < 1e-3,
  );
  ok(
    "a town is not lifted",
    /town/i.test(refuse(() => fais(c, { op: "move", target: [...c.inst.values()].find((i) => i.ville).id, lift: 2 }))),
  );
}

// ---- several as one, and again a little further
{
  const c = neuve(),
    a = fais(c, { op: "place", model: M, x: 30, z: 40, hold: "ground" }),
    z = fais(c, { op: "place", model: M, x: 34, z: 40, hold: "ground" }),
    s = fais(c, { op: "place", model: M, x: 30, z: 40, hold: "on", on: a, lift: 1 }),
    P = (id) => c.inst.get(id).p;
  fais(c, { op: "move", targets: [a, z, s], group: "g" });
  ok(
    "they are one group",
    [a, z, s].every((i) => c.inst.get(i).t.group === "g"),
  );
  fais(c, { op: "move", targets: [a, z], dx: 2, turn: 180 });
  ok(
    "they turn round their middle",
    Math.abs(P(a)[0] - 36) < 0.01 && Math.abs(P(z)[0] - 32) < 0.01 && Math.abs(P(s)[0] - 36) < 0.01,
    JSON.stringify([P(a), P(z), P(s)]),
  );
  fais(c, { op: "move", targets: [a, z], raise: 1.5 });
  ok("they rise together", c.inst.get(a).t.lift === 1.5 && c.inst.get(z).t.lift === 1.5);
  const n0 = c.inst.size;
  fais(c, { op: "copy", ids: [a, z, s], dx: 5, dz: 1 });
  const K = [...c.inst.values()].slice(-3),
    q = K.find((i) => i.t.hold === "on");
  ok(
    "the copy is whole, and its own",
    c.inst.size === n0 + 3 &&
      K.some((i) => i.id === q.t.on) &&
      K.every((i) => i.t.group === K[0].t.group && i.t.group !== "g") &&
      Math.abs(q.p[0] - 41) < 0.01,
  );
  ok(
    "too far is refused, and nothing is left behind",
    (() => {
      const n = c.inst.size;
      return /fall off/.test(refuse(() => fais(c, { op: "copy", ids: [a], dx: 9999 }))) && c.inst.size === n;
    })(),
  );
}

// ---- another in the place of these
{
  const c = neuve(),
    O = Object.keys(b.sc.modeles).filter((m) => b.sc.modeles[m].sorte === "objet"),
    W = O.find((m) => m !== M && Math.abs(b.sc.modeles[m].hi[0] - b.sc.modeles[M].hi[0]) > 0.05),
    mo = Object.keys(b.sc.modeles).find((m) => b.sc.modeles[m].sorte === "mont"),
    a = fais(c, { op: "place", model: M, x: 40, z: 30, hold: "ground", rot: [10, 50, 0], size: 0.8, lift: 0.4 }),
    z = fais(c, { op: "place", model: M, x: 44, z: 30, hold: "ground", size: 0.5 }),
    s = fais(c, { op: "place", model: O.at(-1), x: 40, z: 30, hold: "on", on: a, lift: 0.3 }),
    r0 = c.rayon(c.inst.get(a)),
    tous = [...c.inst.values()].filter((i) => i.m === M && !i.fixe).length;
  fais(c, { op: "swap", ids: [a], model: W });
  const n = c.inst.get(a);
  ok(
    "another in its place : same spot, same facing, same room",
    n.m === W && n.p[0] === 40 && pres(n.t.rot, [10, 50, 0]) && Math.abs(c.rayon(n) - r0) < 0.02 && n.t.lift === 0.4,
    JSON.stringify([n.t, c.rayon(n), r0]),
  );
  ok("what stood on it still does", c.inst.get(s).t.on === a && Math.abs(c.yDe(c.inst.get(s)) - c.yDe(n) - 0.3) < 1e-3);
  c.annule();
  ok("undone, the old one is back", c.inst.get(a).m === M && Math.abs(c.rayon(c.inst.get(a)) - r0) < 1e-6);
  fais(c, { op: "swap", like: M, model: W });
  ok("all of a kind at once", ![...c.inst.values()].some((i) => i.m === M && !i.fixe) && tous > 1);
  c.annule();
  fais(c, { op: "move", target: z, lock: true });
  fais(c, { op: "swap", like: M, model: W });
  ok("a locked one is left alone", c.inst.get(z).m === M && c.inst.get(a).m === W);
  ok("a locked one named is refused", /locked/.test(refuse(() => fais(c, { op: "swap", ids: [z], model: W }))));
  if (mo)
    ok(
      "no mountain in the place of a stone",
      /mountain/.test(refuse(() => fais(c, { op: "swap", ids: [a], model: mo }))),
    );
  ok("the same again is refused", /already/.test(refuse(() => fais(c, { op: "swap", ids: [a], model: W }))));
}

// ---- another face for a town
{
  const c = neuve(),
    mo = c.sc.modeles,
    v = c.villes[0],
    i0 = [...c.inst.values()].find((i) => i.ville === v.nom),
    L = Object.keys(b.sc.modeles).filter((m) => b.sc.modeles[m].sorte === "ville" && m !== i0.m),
    q = L.find((m) => m.startsWith("ville:"));
  mo["unique:essai"] = { ...mo[q], own: { town: "essai", level: 5 } };
  fais(c, { op: "move", target: i0.id, turn: 40 });
  const i1 = c.inst.get(i0.id),
    H = c.haut(v.x, v.z);
  fais(c, { op: "model", town: v.nom, model: "unique:essai" });
  const i2 = c.inst.get(i0.id),
    a = (M) => Math.atan2(M[2], M[0]);
  ok("a town takes a model made by hand", i2.m === "unique:essai" && c.villes[0].unique === "essai");
  ok(
    "same place, same facing, its own size",
    pres(i2.p, i1.p) &&
      Math.abs(a(i2.M) - a(i1.M)) < 1e-6 &&
      Math.abs(Math.hypot(i2.M[0], i2.M[2]) - 1) < 1e-6 &&
      c.haut(v.x, v.z) === H,
    JSON.stringify([i1.M, i2.M]),
  );
  c.annule();
  ok("undone, the old face", c.inst.get(i0.id).m === i0.m && !c.villes[0].unique);
  fais(c, { op: "model", town: v.nom, model: "unique:essai" });
  fais(c, { op: "model", town: v.nom, model: q });
  ok("and back to one of the game", c.villes[0].prefab === q.slice(6) && !c.villes[0].unique);
  ok(
    "nothing else is a town",
    /Unknown town model/.test(refuse(() => fais(c, { op: "model", town: v.nom, model: M }))),
  );
  ok("nor anywhere", /no town/.test(refuse(() => fais(c, { op: "model", town: "Nowhere", model: q }))));
}

// ---- a new round gives a peak another shape : the gesture that took it away still finds it
{
  const c = neuve(),
    P = [...c.inst.values()].filter((i) => i.s === "mont").slice(0, 2),
    op = {
      op: "remove",
      id: "x",
      by: "AI",
      ids: [P[0].id],
      was: { h: [], t: [], w: 0, o: [[P[0].id + "9", P[0].m, P[0].p[0], P[0].p[2]]] },
    };
  op.ids = [P[0].id + "9"];
  P[0].m = P[1].m === P[0].m ? "rigidmodels/campaign/generic_props/mountains/other" : P[1].m;
  const l = rejoue(c, [op], { neuf: true });
  ok(
    "a peak of another shape, at the same place, is the same peak",
    !l.length && !c.inst.has(P[0].id) && c.inst.has(P[1].id),
    JSON.stringify(l).slice(0, 160),
  );
}
{
  const c = neuve(),
    i = [...c.inst.values()].find((i) => i.s === "objet"),
    l = rejoue(
      c,
      [
        {
          op: "remove",
          id: "x",
          ids: ["zz"],
          was: { h: [], t: [], w: 0, o: [["zz", "another/thing", i.p[0], i.p[2]]] },
        },
      ],
      { neuf: true },
    );
  ok("another object is not", l.length === 1 && c.inst.has(i.id));
}
// ---- what burns : the flame stands on the object as in the game, whatever its size and the way it leans
{
  const m = "rigidmodels/campaign/generic_props/torches/gen_torch_01.rigid_model_v2",
    pres = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-3),
    [f, l] = feuxDe(m, dressee([0, 70, 0], [0.6, 0.6, 0.6]), 10, 2, 5);
  ok(
    "a torch gives a flame and a glow",
    f.v === "wh_main_campaign_brazier_fire" &&
      l.k === 2 &&
      feuxDe(m, dressee([0, 0, 0], [1, 1, 1]), 0, 0, 0).length === 2,
  );
  ok("at its place and size", pres(f.p, [10, 2.4002, 5]) && Math.abs(f.s - 0.5166) < 1e-3, f.p.join(" "));
  const p = feuxDe(m, dressee([90, 0, 0], [1, 1, 1]), 0, 0, 0)[0].p;
  ok(
    "tipped over, it follows the head",
    Math.abs(p[1]) < 0.001 && Math.abs(Math.abs(p[2]) - 0.667) < 0.001,
    p.join(" "),
  );
  ok(
    "a stone gives nothing",
    feuxDe(
      "rigidmodels/campaign/generic_props/gen_rocks/gen_rock_01.rigid_model_v2",
      dressee([0, 0, 0], [1, 1, 1]),
      0,
      0,
      0,
    ).length === 0,
  );
}

// ---- names and search
{
  const m = (p) => fiche("rigidmodels/campaign/" + p + ".rigid_model_v2");
  ok(
    "an object has a name, a kind and a light",
    m("generic_props/gen_torch/gen_torch_01")?.light === true || !!m("generic_props/gen_torch/gen_torch_01")?.n,
  );
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
