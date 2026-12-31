// node tests/jumeaux.test.mjs : linked copies. What one becomes, the others become ; a whole copy goes alone ; one undo takes it all back.
import { charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { copies, lienDe } from "../app/jumeaux.js";
await exemple();
const { sc, b } = await charge("example"),
  c = new Carte(sc, b),
  D = "rigidmodels/campaign/settlements/bretonnia/",
  X = ".rigid_model_v2",
  FERME = D + "brt_farm_wheat" + X,
  M1 = D + "brt_house_1" + X,
  M2 = D + "brt_house_2" + X,
  M3 = D + "brt_house_3" + X;
let rate = 0,
  n = 0;
const ok = (q, m, d = "") => {
    console.log(q ? "  ok  " : "FAILED", m, q ? "" : JSON.stringify(d));
    if (!q) rate++;
  },
  fait = (op) => {
    c.applique({ id: "o" + ++n, by: "you", ...op });
    return c.passe.at(-1);
  },
  dernier = () => [...c.inst.values()].at(-1),
  refuse = (op, re, m) => {
    const h = emp(),
      p = c.passe.length;
    try {
      fait(op);
      ok(false, m, "accepted");
    } catch (e) {
      ok(re.test(e.message) && emp() === h && c.passe.length === p, m, e.message);
    }
  };
const emp = () =>
  JSON.stringify(
    [...c.inst.values()]
      .filter((i) => i.t || !i.fixe)
      .sort((a, b) => (a.id < b.id ? -1 : 1))
      .map((i) => [i.id, i.m, i.p, i.M, i.t]),
  );
/** each copy seen from its own first part, worked out here without the module : distance and bearing of every other part, size, height above the ground, model */
const vues = (set) =>
  [...copies(c, set).values()].map((M) => {
    const P = [...M].sort((a, b) => (a[0] < b[0] ? -1 : 1)),
      i0 = P[0][1],
      k = i0.t.size[0],
      y0 = i0.t.rot[1];
    return P.map(([p, i]) => {
      const dx = i.p[0] - i0.p[0],
        dz = i.p[2] - i0.p[2],
        l = Math.hypot(dx, dz) / k,
        a = l < 0.01 ? 0 : (Math.atan2(dx, dz) * 180) / Math.PI - y0,
        ang = (v) => Math.cos((v * Math.PI) / 180).toFixed(1) + Math.sin((v * Math.PI) / 180).toFixed(1);
      return [
        p,
        i.m.slice(-24),
        l.toFixed(1),
        l < 0.3 ? "" : ang(a).replaceAll("-0.0", "0.0"),
        ang(i.t.rot[1] - y0).replaceAll("-0.0", "0.0"),
        (i.t.size[0] / k).toFixed(2),
        i.t.hold,
        !!i.t.fire,
      ].join(" ");
    }).join(" | ");
  });
const pareils = (set, m) => {
    const V = vues(set);
    ok(new Set(V).size === 1, m, V);
  },
  au = (i, x, z) => {
    const y = c.yDe(i);
    return Math.abs(y - i.t.lift - c.haut(i.p[0], i.p[2])) < 0.01;
  };

// a farm of three pieces, on open ground
const cx = c.LX * 0.5,
  cz = c.LZ * 0.5,
  pose = (m, dx, dz, yaw) => {
    fait({ op: "place", model: m, x: cx + dx, z: cz + dz, hold: "ground", rot: [0, yaw, 0] });
    return dernier().id;
  };
const f = pose(FERME, 0, 0, 0),
  h1 = pose(M1, 1.2, 0.3, 40),
  h2 = pose(M2, -0.8, 1, 90),
  seul = pose(M3, 5, 5, 0);
refuse({ op: "link", targets: [f] }, /Take two objects/, "one object alone is not a set");
refuse({ op: "link", targets: [f, [...c.inst.values()].find((i) => i.ville).id] }, /town/, "a town is not linked");
fait({ op: "link", targets: [f, h1, h2] });
const set = c.inst.get(f).t.set;
ok(lienDe(c, c.inst.get(h1))?.copies === 1 && lienDe(c, c.inst.get(h1)).parts === 3, "three pieces, one copy");
refuse({ op: "link", targets: [f, h1] }, /already/, "linked twice is refused");
fait({ op: "copy", ids: [f, h1, h2], dx: 8, dz: 2 });
fait({ op: "stamp", like: f, x: cx - 9, z: cz - 6, turn: 70 });
fait({ op: "stamp", like: f, x: cx + 6, z: cz - 9, turn: 200, size: 1.5 });
ok(lienDe(c, c.inst.get(f)).copies === 4, "a copy and two stamps : four copies");
pareils(set, "all four are the same set, moved, turned and grown");
ok(
  [...copies(c, set).values()].every((M) => [...M.values()].every((i) => au(i))),
  "each piece stands on its own ground",
);

// one part changes : the others follow, and one undo takes it all back
const suite = (op, m, re = /3 linked copies followed/) => {
  const h = emp(),
    r = fait(op);
  ok(re.test((r.suivi || []).join(". ")), m + " : said", r.suivi);
  pareils(set, m);
  const ap = emp();
  c.annule();
  ok(emp() === h, m + " : undone to the bit");
  c.refait();
  ok(emp() === ap, m + " : redone to the bit");
};
suite({ op: "move", target: h1, x: cx + 1.8, z: cz - 0.7 }, "a house moved");
suite({ op: "move", target: h1, rot: [0, 125, 0] }, "a house turned");
suite({ op: "move", target: h2, size: [1.4, 1.4, 1.4] }, "a house grown");
suite({ op: "move", target: h2, lift: 0.4 }, "a house raised");
suite({ op: "swap", ids: [h2], model: M3 }, "a house replaced");
ok(
  [...copies(c, set).values()].every((M) => [...M.values()].filter((i) => i.m === M3).length === 1),
  "each copy has its new house",
);
suite({ op: "move", targets: [h1, h2], dx: 0.5, dz: 0.2, turn: 30 }, "two pieces moved together");
// a piece joins, a piece goes
fait({ op: "move", target: seul, x: cx - 1.5, z: cz - 1 });
suite({ op: "link", targets: [f, seul] }, "a piece joins");
ok(
  [...copies(c, set).values()].every((M) => M.size === 4),
  "four pieces everywhere",
);
suite({ op: "move", target: seul, hold: "on", on: f, lift: 0.5 }, "a piece set on another one");
{
  const B = [...copies(c, set).values()][2],
    p = c.inst.get(seul).t.part,
    q = B.get(p);
  ok(q.t.hold === "on" && B.get(c.inst.get(f).t.part).id === q.t.on, "it stands on the one of its own copy");
}
suite({ op: "remove", ids: [h2] }, "a piece taken away");
ok(
  [...copies(c, set).values()].every((M) => M.size === 3),
  "three pieces everywhere",
);
// changed from another copy than the first, which is turned and larger
{
  const M = [...copies(c, set).values()][3],
    i = [...M.values()].find((i) => i.m === M1);
  suite(
    { op: "move", target: i.id, x: i.p[0] + 0.9, z: i.p[2] - 0.6, rot: [0, 10, 0] },
    "changed from a turned and larger copy",
  );
}

// a whole copy goes alone
{
  const M = [...copies(c, set).values()][1],
    ids = [...M.values()].map((i) => i.id),
    autres = () =>
      JSON.stringify(
        [...c.inst.values()].filter((i) => i.t?.set === set && !ids.includes(i.id)).map((i) => [i.p, i.t]),
      ),
    h = autres();
  const r = fait({ op: "move", targets: ids, dx: 1.5, dz: 3, turn: 45, grow: 0.8, raise: 0.2 });
  ok(autres() === h && !r.suivi, "a whole copy moved, turned, shrunk and raised : the others stay", r.suivi);
  pareils(set, "and it is still the same set");
}
suite(
  { op: "move", target: h1, x: c.inst.get(h1).p[0] - 0.4, z: c.inst.get(h1).p[2] + 0.5 },
  "it still follows afterwards",
);
// a locked copy stays, a brush lets go, a town of its own
{
  const M = [...copies(c, set).values()][1],
    ids = [...M.values()].map((i) => i.id);
  fait({ op: "move", targets: ids, lock: true });
  const h = JSON.stringify(ids.map((i) => c.inst.get(i))),
    r = fait({ op: "move", target: h1, rot: [0, 200, 0] });
  ok(
    JSON.stringify(ids.map((i) => c.inst.get(i))) === h &&
      /2 linked copies followed.*1 locked copy stayed/.test(r.suivi?.join(". ")),
    "a locked copy stays, and it is said",
    r.suivi,
  );
  fait({ op: "move", targets: ids, lock: false });
}
{
  const G = [...copies(c, set)][2],
    i = [...G[1].values()].find((i) => i.m === M1),
    k = copies(c, set).size,
    r = fait({ op: "remove", points: [[i.p[0], i.p[2]]], radius: 0.1 });
  ok(
    copies(c, set).size === k - 1 &&
      [...copies(c, set).values()].every((M) => M.size === 3) &&
      /on its own now/.test(r.suivi?.join()),
    "a brush that takes a piece lets that copy go, the others keep theirs",
    r.suivi,
  );
  c.annule();
  ok(copies(c, set).size === k, "undone, it belongs again");
}
{
  const M = [...copies(c, set).values()][1],
    ids = [...M.values()].map((i) => i.id),
    k = copies(c, set).size;
  fait({ op: "link", targets: [ids[0]], off: true });
  ok(
    copies(c, set).size === k - 1 && ids.every((i) => !c.inst.get(i).t.set && c.inst.get(i).t.group),
    "let go : on its own, still one group",
  );
  const h = JSON.stringify(ids.map((i) => c.inst.get(i)));
  fait({ op: "move", target: h1, lift: 0.1 });
  ok(JSON.stringify(ids.map((i) => c.inst.get(i))) === h, "it follows no more");
}
{
  const k = copies(c, set).size,
    ids = [...copies(c, set).values()][1];
  const r = fait({ op: "remove", ids: [...ids.values()].map((i) => i.id) });
  ok(copies(c, set).size === k - 1 && !r.suivi, "a whole copy removed : the others stay");
}
fait({ op: "copy", ids: [h1], dx: 2, dz: 0 });
ok(!dernier().t.set, "a copy of one piece is a plain object");
fait({ op: "stamp", like: f, x: c.LX - 2.2, z: cz, turn: 0 });
{
  const i = c.inst.get(h1),
    r = fait({ op: "move", target: h1, x: i.p[0] + 5, z: i.p[2] });
  ok(
    /by the edge of the map could not follow/.test(r.suivi?.join()),
    "a copy by the edge says it could not follow",
    r.suivi,
  );
  c.annule();
}
refuse({ op: "stamp", like: f, x: 0.1, z: 0.1 }, /fall off/, "no copy over the edge");
refuse({ op: "stamp", like: "none", x: 5, z: 5 }, /no linked copy/, "no copy of nothing");
{
  c.futur = [];
  const h = emp();
  while (c.passe.length) c.annule();
  while (c.futur.length) c.refait();
  ok(emp() === h, "everything undone and redone : the same map");
  const P = c.passe.map((r) => structuredClone(r.op)),
    c2 = new Carte(sc, b);
  for (const o of P) c2.applique(o);
  ok(
    JSON.stringify(
      [...c2.inst.values()]
        .filter((i) => i.t)
        .map((i) => [i.id, i.p, i.t])
        .sort(),
    ) ===
      JSON.stringify(
        [...c.inst.values()]
          .filter((i) => i.t)
          .map((i) => [i.id, i.p, i.t])
          .sort(),
      ),
    "played again from the file : the same map",
  );
}
{
  const g = [...copies(c, set).values()][0];
  const t = performance.now();
  for (let k = 0; k < 300; k++) {
    try {
      fait({
        op: "stamp",
        like: f,
        x: 4 + (((k * 37) % 97) / 97) * (c.LX - 8),
        z: 4 + (((k * 53) % 89) / 89) * (c.LZ - 8),
        turn: k * 17,
      });
    } catch {}
  }
  const t1 = performance.now(),
    k = copies(c, set).size;
  fait({ op: "move", target: h1, rot: [0, 33, 0] });
  const d = performance.now() - t1;
  ok(k > 250 && d < 60, `${k} copies follow in ${d.toFixed(0)} ms`);
  ok(new Set(vues(set)).size <= 2, "all of them but the one by the edge", vues(set).slice(0, 4));
}
console.log(rate ? rate + " FAILED" : "all good");
process.exit(rate ? 1 : 0);
