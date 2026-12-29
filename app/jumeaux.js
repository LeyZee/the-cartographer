// jumeaux.js - linked copies : several copies of one set of objects (a farm, a camp, a graveyard). Change a part of one and the same part of all the others follows ; move, turn or resize a whole copy and only that one goes.
// Everything is written on the objects themselves, so one undo takes it all back : t.set the set, t.group the copy, t.part which part of it, t.of where the copy stands [x, z, turn, size, raised].
const net = (v) => +(+v).toFixed(4),
  rond = (a) => (((a % 360) + 540) % 360) - 180,
  LIENS = ["set", "part", "of"],
  MAX = 6000;
/** a point of the set, in its own axes, laid on the map by the copy standing at F, and back */
const pose = (F, x, z) => {
  const a = (F[2] * Math.PI) / 180,
    C = Math.cos(a),
    S = Math.sin(a);
  return [F[0] + F[3] * (x * C + z * S), F[1] + F[3] * (z * C - x * S)];
};
const local = (F, X, Z) => {
  const a = (F[2] * Math.PI) / 180,
    C = Math.cos(a),
    S = Math.sin(a),
    x = (X - F[0]) / F[3],
    z = (Z - F[1]) / F[3];
  return [x * C - z * S, x * S + z * C];
};
const delie = (t) => {
  const o = { ...t };
  for (const k of LIENS) delete o[k];
  return o;
};
const bouts = (n) => (n === 1 ? "copy" : "copies");
/** every copy of a set : Map(group -> Map(part -> object)) */
export function copies(c, set) {
  const o = new Map();
  for (const i of c.inst.values())
    if (i.t?.set === set) {
      o.has(i.t.group) || o.set(i.t.group, new Map());
      o.get(i.t.group).set(i.t.part, i);
    }
  return o;
}
/** what the window says of an object that belongs to one : { set, copies, parts, group }, or null */
export function lienDe(c, i) {
  if (!i?.t?.set) return null;
  const C = copies(c, i.t.set);
  return { set: i.t.set, copies: C.size, parts: C.get(i.t.group)?.size || 0, group: i.t.group };
}

/** a part as its set sees it, wherever the copy stands. carrier : id -> part of the same copy, or null */
function vu(c, i, F, partDe) {
  const t = i.t,
    [x, z] = local(F, i.p[0], i.p[2]),
    sur = t.hold === "on" ? partDe(t.on) : null;
  return {
    m: i.m,
    x,
    z,
    rot: [t.rot[0], rond(t.rot[1] - F[2]), t.rot[2]],
    size: t.size.map((v) => v / F[3]),
    hold: t.hold === "on" && !sur ? "ground" : t.hold,
    on: sur,
    lift:
      t.hold === "on"
        ? sur
          ? t.lift / F[3]
          : 0
        : t.lift - (F[4] || 0) - (t.hold === "fixed" ? c.haut(F[0], F[1]) : 0),
    lean: t.lean || 0,
    fire: !!t.fire,
  };
}
const loin = (a, b, e) => Math.abs(a - b) > e;
/** what changed between two views of a part, or null */
function ecart(a, b) {
  const d = {};
  if (a.m !== b.m) d.m = b.m;
  if (loin(a.x, b.x, 0.004) || loin(a.z, b.z, 0.004)) {
    d.x = b.x;
    d.z = b.z;
  }
  if (b.rot.some((v, k) => Math.abs(rond(v - a.rot[k])) > 0.02)) d.rot = b.rot;
  if (b.size.some((v, k) => loin(v, a.size[k], 0.001))) d.size = b.size;
  if (a.hold !== b.hold || a.on !== b.on || loin(a.lift, b.lift, 0.001)) {
    d.hold = b.hold;
    d.on = b.on;
    d.lift = b.lift;
  }
  if (loin(a.lean, b.lean, 0.001)) d.lean = b.lean;
  if (a.fire !== b.fire) d.fire = b.fire;
  return Object.keys(d).length ? d : null;
}
/** the same change, on the part of another copy */
function porte(c, t0, F, d, idDe) {
  const t = { ...t0 };
  if (d.rot) t.rot = [net(d.rot[0]), net((((d.rot[1] + F[2]) % 360) + 360) % 360), net(d.rot[2])];
  if (d.size) t.size = d.size.map((v) => net(Math.min(40, Math.max(0.01, v * F[3]))));
  if (d.lean !== undefined) {
    if (d.lean) t.lean = d.lean;
    else delete t.lean;
  }
  if (d.fire !== undefined) {
    if (d.fire) t.fire = true;
    else delete t.fire;
  }
  if (d.hold) {
    const sur = d.hold === "on" ? idDe(d.on) : null;
    t.hold = d.hold === "on" && !sur ? "ground" : d.hold;
    if (sur) t.on = sur;
    else delete t.on;
    t.lift = net(
      d.hold === "on"
        ? sur
          ? d.lift * F[3]
          : 0
        : d.lift + (F[4] || 0) + (d.hold === "fixed" ? c.haut(F[0], F[1]) : 0),
    );
  }
  return t;
}
const tombe = (c, x, z) => !(x >= 0 && z >= 0 && x <= c.LX && z <= c.LZ);
const cadreDe = (M) => {
  for (const i of M.values()) return i.t.of;
};
const partsDe = (M) => {
  const o = new Map([...M].map(([p, i]) => [i.id, p]));
  return (id) => o.get(id) || null;
};

/** a new part, from how the set sees it */
function nee(c, v, F, t1, idDe, assied) {
  const [x, z] = pose(F, v.x, v.z),
    n = c.pose(v.m, x, z, 0, 1, "objet", { t: { rot: [0, 0, 0], size: [1, 1, 1], lift: 0, hold: "ground", ...t1 } });
  if (!n) return null;
  n.t = porte(c, n.t, F, v, idDe);
  return assied(c, n);
}

/** { targets, off } : these objects become the first copy of a set, or join the copy that is among them ; off lets their copies go on their own */
export function lie(c, op, { tenueDe }) {
  const L = [...new Set(op.targets || [])].map((id) => c.inst.get(id)).filter(Boolean);
  if (!L.length) throw Error("Nothing to link under these names");
  const met = (i, t) => {
    c.garde(i.id);
    c.inst.set(i.id, { ...i, t });
  };
  if (op.off) {
    const G = new Set(L.filter((i) => i.t?.set).map((i) => i.t.group));
    if (!G.size) throw Error("These are not linked to anything");
    for (const i of [...c.inst.values()]) if (i.t?.set && G.has(i.t.group)) met(i, delie(i.t));
    return;
  }
  if (L.some((i) => i.ville || i.fixe)) throw Error("A town is founded on its own: only objects can be linked");
  if (L.some((i) => i.s === "mont")) throw Error("A mountain shapes the ground around it: only objects can be linked");
  if (L.some((i) => i.t?.lock)) throw Error("One of them is locked: unlock it first");
  const G = new Set(L.filter((i) => i.t?.set).map((i) => i.t.set + " " + i.t.group));
  if (G.size > 1) throw Error("These belong to two linked copies already: let one go on its own first");
  const neufs = L.filter((i) => !i.t?.set),
    chef = L.find((i) => i.t?.set);
  if (chef && !neufs.length) throw Error("They are linked already");
  if (!chef && L.length < 2) throw Error("Take two objects or more: one alone is changed everywhere with Replace");
  if (L.length > 400) throw Error("Link 400 objects at most in one set");
  const F = chef
      ? chef.t.of
      : [net(L.reduce((s, i) => s + i.p[0], 0) / L.length), net(L.reduce((s, i) => s + i.p[2], 0) / L.length), 0, 1, 0],
    set = chef ? chef.t.set : op.id + "s",
    group = chef ? chef.t.group : op.id + "g";
  neufs.forEach((i, k) => met(i, { ...tenueDe(c, i), set, group, part: `${op.id}p${k}`, of: F }));
}
/** { like : an object of a copy, x, z, turn, size } : another copy, there */
export function tampon(c, op, { assied }) {
  const q = c.inst.get(op.like);
  if (!q?.t?.set) throw Error("This object belongs to no linked copy: link a few objects first");
  const M = copies(c, q.t.set).get(q.t.group),
    F0 = q.t.of,
    F = [net(op.x), net(op.z), net(op.turn ?? F0[2]), net(op.size || F0[3]), 0],
    de = partsDe(M),
    V = [...M].map(([p, i]) => [p, vu(c, i, F0, de)]).sort((a, b) => (a[1].hold === "on") - (b[1].hold === "on")),
    group = op.id + "g",
    faits = new Map();
  if (F[3] < 0.05 || F[3] > 20) throw Error("A copy is between 5 % and 20 times the size of the first");
  if (V.some(([, v]) => tombe(c, ...pose(F, v.x, v.z)))) throw Error("The copy would fall off the map");
  for (let t = 0; t < 20 && V.length; t++)
    for (const e of [...V]) {
      const [p, v] = e;
      if (v.hold === "on" && !faits.has(v.on)) continue;
      const n = nee(c, v, F, { set: q.t.set, group, part: p, of: F }, (k) => faits.get(k), assied);
      if (n) faits.set(p, n.id);
      V.splice(V.indexOf(e), 1);
    }
}

/** after a gesture : what it did to one copy is done to the others. Only gestures aimed at the objects themselves are followed ; a brush that takes a piece of a copy away lets that copy go on its own */
export function suivent(c, op, { assied }) {
  const avant = c.rec.i,
    S = new Set();
  for (const [id, a] of avant) {
    const b = c.inst.get(id);
    if (a?.t?.set) S.add(a.t.set);
    if (b?.t?.set) S.add(b.t.set);
  }
  if (!S.size) return;
  const met = (i, t, plus) => {
      c.garde(i.id);
      const n = { ...i, p: [...i.p], ...plus, t };
      c.inst.set(i.id, n);
      return n;
    },
    dits = [],
    vise = ["move", "swap", "link"].includes(op.op) || (op.op === "remove" && op.ids);
  for (const set of S) {
    let C = copies(c, set);
    const delies = (g) => {
      for (const i of C.get(g)?.values() || []) met(i, delie(i.t));
      C.delete(g);
    };
    if (op.op === "stamp") continue;
    if (op.op === "copy") {
      // a whole copy again is one more of the set ; a piece of one is a plain group
      const n = Math.max(...[...C.values()].map((M) => M.size));
      for (const [g, M] of [...C])
        if ([...M.values()].every((i) => avant.has(i.id) && !avant.get(i.id))) {
          if (M.size < n) delies(g);
          else
            for (const i of M.values()) {
              const F = i.t.of;
              i.t.of = [net(F[0] + (op.dx || 0)), net(F[1] + (op.dz || 0)), ...F.slice(2)];
            }
        }
      continue;
    }
    if (op.op === "link" && op.off) continue;
    if (op.op === "land") {
      // a copy taken whole goes with the land, its frame too ; one that was cut, or partly covered, goes on its own
      for (const [g, M] of [...C]) {
        const L = [...M.values()],
          b = L.filter((i) => avant.has(i.id));
        if (!b.length) continue;
        const e = b.find((i) => i.t.hold !== "on") || b[0],
          a = avant.get(e.id);
        if (
          b.length < L.length ||
          !a ||
          [...avant].some(([id, q]) => q?.t?.set === set && q.t.group === g && !c.inst.get(id))
        ) {
          delies(g);
          continue;
        }
        const F = a.t.of,
          u = ((op.turn || 0) * Math.PI) / 180,
          x = F[0] - a.p[0],
          z = F[1] - a.p[2],
          N = [
            net(e.p[0] + x * Math.cos(u) + z * Math.sin(u)),
            net(e.p[2] - x * Math.sin(u) + z * Math.cos(u)),
            net(rond(F[2] + (op.turn || 0))),
            ...F.slice(3),
          ];
        for (const i of L) met(i, { ...i.t, of: N });
      }
      continue;
    }
    // a group made or broken by hand takes the copy out of the set
    if (op.group !== undefined) {
      for (const i of [...c.inst.values()])
        if (i.t?.set === set && avant.has(i.id)) {
          const g = avant.get(i.id)?.t?.group;
          met(i, delie(i.t));
          if (C.has(g))
            for (const q of [...c.inst.values()]) if (q.t?.set === set && q.t.group === g) met(q, delie(q.t));
        }
      continue;
    }
    // the copies this gesture touched, with what was there before
    const T = new Map();
    for (const [id, a] of avant) {
      const b = c.inst.get(id),
        g = (b?.t?.set === set ? b : a?.t?.set === set ? a : null)?.t.group;
      if (g === undefined) continue;
      T.has(g) || T.set(g, []);
      T.get(g).push([id, a, b]);
    }
    if (!vise) {
      let n = 0;
      for (const [g, L] of T)
        if (C.has(g) && L.some(([, a, b]) => a && !b)) {
          delies(g);
          n++;
        }
      if (n)
        dits.push(
          n > 1
            ? `${n} linked copies lost a piece: they are on their own now`
            : "A linked copy lost a piece: it is on its own now",
        );
      continue;
    }
    // two pieces under one name : a row made of several objects took the place of one
    for (const [g, L] of T) {
      const pris = new Set();
      let n = 0;
      for (const [id, a] of L) {
        if (a) pris.add(a.t?.part);
      }
      for (const e of L)
        if (!e[1] && e[2] && pris.has(e[2].t.part)) {
          e[2].t = { ...e[2].t, part: `${op.id}r${n++}` };
        }
    }
    C = copies(c, set);
    // a whole copy moved, turned or grown : its frame goes with it, and the others stay
    if (op.op === "move")
      for (const [g, L] of T) {
        const M = C.get(g);
        if (
          !M ||
          !(op.dx || op.dz || op.turn || op.grow || op.raise) ||
          !op.targets ||
          L.length < M.size ||
          ![...M.values()].every((i) => op.targets.includes(i.id))
        )
          continue;
        const e = L.find(([, a, b]) => a && b && a.t.hold !== "on") || L[0],
          F = e[1].t.of,
          k = op.grow || 1,
          a = ((op.turn || 0) * Math.PI) / 180,
          x = (F[0] - e[1].p[0]) * k,
          z = (F[1] - e[1].p[2]) * k,
          N = [
            net(e[2].p[0] + x * Math.cos(a) + z * Math.sin(a)),
            net(e[2].p[2] - x * Math.sin(a) + z * Math.cos(a)),
            net(rond(F[2] + (op.turn || 0))),
            net(F[3] * k),
            net((F[4] || 0) + (op.raise || 0)),
          ];
        for (const i of [...M.values()]) M.set(i.t.part, met(i, { ...i.t, of: N }));
      }
    const touches = new Map([...T].map(([g, L]) => [g, new Set(L.map(([, a, b]) => (b?.t?.set ? b : a).t.part))])),
      suivis = new Set(),
      fermes = new Set(),
      dehors = new Set();
    let total = 0;
    for (const [g, L] of T) {
      const M = C.get(g);
      if (!M) continue;
      const F = cadreDe(M),
        F0 = L.find((e) => e[1]?.t?.set)?.[1].t.of || F,
        de = partsDe(M),
        avantDe = new Map(L.filter((e) => e[1]?.t?.set).map((e) => [e[0], e[1].t.part])),
        de0 = (id) => avantDe.get(id) || de(id),
        chg = [];
      for (const [id, a, b] of L) {
        const i = b && c.inst.get(id),
          p = (b?.t?.set ? b : a).t.part;
        if (!i) chg.push([p, null]);
        else if (!a?.t?.set) chg.push([p, vu(c, i, F, de), true]);
        else {
          const d = ecart(vu(c, a, F0, de0), vu(c, i, F, de));
          if (d) chg.push([p, d]);
        }
      }
      if (!chg.length) continue;
      if ((total += chg.length * C.size) > MAX)
        throw Error(`This would change more than ${MAX} objects at once: let some copies go on their own first`);
      chg.sort((p, q) => (p[1]?.hold === "on") - (q[1]?.hold === "on"));
      for (const [h, B] of C) {
        if (h === g) continue;
        if ([...B.values()].some((i) => i.t.lock)) {
          fermes.add(h);
          continue;
        }
        const G = cadreDe(B),
          idDe = (p) => B.get(p)?.id;
        if (chg.some(([p, d]) => d && d.x !== undefined && tombe(c, ...pose(G, d.x, d.z)))) {
          dehors.add(h);
          continue;
        }
        for (const [p, d, neuf] of chg) {
          if (touches.get(h)?.has(p)) continue;
          const i = B.get(p);
          if (!d) {
            if (i) {
              c.ote(i.id);
              B.delete(p);
            }
          } else if (neuf) {
            if (!i) {
              const n = nee(c, d, G, { set, group: h, part: p, of: G }, idDe, assied);
              if (n) B.set(p, n);
            }
          } else if (i) {
            const [x, z] = d.x === undefined ? [i.p[0], i.p[2]] : pose(G, d.x, d.z);
            B.set(
              p,
              assied(c, met(i, porte(c, i.t, G, d, idDe), { p: [net(x), i.p[1], net(z)], ...(d.m ? { m: d.m } : {}) })),
            );
          }
          suivis.add(h);
        }
      }
    }
    // what stands on a part that moved goes up or down with it
    if (suivis.size)
      for (let t = 0; t < 3; t++)
        for (const i of [...c.inst.values()])
          if (i.t?.hold === "on") {
            const q = c.inst.get(i.t.on);
            if (!q) assied(c, met(i, { ...i.t, hold: "ground", on: undefined, lift: 0 }));
            else if (avant.has(q.id)) assied(c, met(i, { ...i.t }));
          }
    if (suivis.size) dits.push(`${suivis.size} linked ${bouts(suivis.size)} followed`);
    if (fermes.size)
      dits.push(`${fermes.size} locked ${bouts(fermes.size)} stayed as ${fermes.size > 1 ? "they were" : "it was"}`);
    if (dehors.size) dits.push(`${dehors.size} ${bouts(dehors.size)} by the edge of the map could not follow`);
  }
  if (dits.length) c.rec.suivi = dits;
}
