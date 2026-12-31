// cotes.test.mjs - where one lands : the beaches and the cliffs, by hand and by the button, their ground, and what the checks say of them.     node tests/cotes.test.mjs
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { charge, ICI } from "../server/charger.mjs";
import { Carte, controles } from "../app/noyau.js";
import { autour, lieuP } from "../app/regions.js";
import { FALAISE, PLAGE, compteCotes, lesCotes, traitsDeCote } from "../app/cotes.js";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  D = mkdtempSync(join(tmpdir(), "cartographe-cotes-"));
try {
  const r = spawnSync(process.execPath, [join(ICI, "server/nouvelle.mjs"), "isle", "120", "90", "island"], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
    encoding: "utf8",
  });
  if (r.status) throw Error(r.stderr);
  const { sc, b } = await charge("isle", D),
    c = new Carte(sc, b),
    a = c.C.B.a,
    genre = (t) => controles(c).warnings.filter((w) => w.type === t),
    refuse = (op) => {
      try {
        c.applique({ id: "x" + Math.random(), ...op });
        return "";
      } catch (e) {
        return e.message;
      }
    },
    mer = c.lacs.find((l) => l.mer).y,
    etat = () => [c.C.B.a, c.C.H.a, c.C.S.a].map((q) => q.slice()),
    pareil = (p, q) => p.every((l, i) => l.every((v, k) => v === q[i][k]));
  const { L } = lesCotes(c),
    e0 = etat();
  ok(
    "a new isle has a bare coast, said once, with its repair",
    compteCotes(c).nue === L.length && genre("coast_bare").length === 1 && genre("coast_bare")[0].fix.op === "coasts",
    genre("coast_bare")[0]?.text,
  );
  ok(
    "far from the shore the brush says why it did nothing",
    /no coast here/.test(refuse({ op: "coast", mode: "beach", points: [[c.LX / 2, c.LZ / 2]], radius: 2 })),
  );
  c.applique({ id: "t", op: "town", name: "Saltby", x: c.LX / 2, z: c.LZ / 2 });
  const t = performance.now();
  c.applique({ id: "a", op: "coasts", shape: true });
  const ms = performance.now() - t,
    n = compteCotes(c);
  ok("the button leaves nothing bare", !n.nue && n.n === L.length, `${ms.toFixed(0)} ms, ${c.passe.at(-1).dit}`);
  ok("a quarter of beach at most, and some", n.plage > 0 && n.plage <= n.n * 0.25 + 1, `${n.plage} of ${n.n}`);
  {
    const vu = new Set(),
      T = [];
    for (const k of L)
      if (a[k] === PLAGE && !vu.has(k)) {
        const l = [k];
        vu.add(k);
        for (let i = 0; i < l.length; i++)
          for (const j of autour(c, l[i]))
            if (a[j] === PLAGE && !vu.has(j)) {
              vu.add(j);
              l.push(j);
            }
        T.push(l.length);
      }
    ok(
      "a landing is a stretch, never a lone hex",
      T.every((q) => q >= 3),
      T.join(),
    );
  }
  // the ground at half a hex from the water : low on a beach, high on a cliff
  const pied = (m) => {
      const o = [];
      for (const k of L) {
        if (a[k] !== m || autour(c, k).some((j) => a[j] && a[j] !== m)) continue;
        const [x, z] = lieuP(c, k);
        o.push(c.haut(x, z) - mer);
      }
      return o.sort((p, q) => p - q);
    },
    P = pied(PLAGE),
    F = pied(FALAISE),
    med = (l) => l[l.length >> 1];
  ok(
    "a beach is low, a cliff stands above it",
    med(P) < 0.25 && med(F) > 0.5 && P.at(-1) < 0.45,
    `beach ${med(P).toFixed(2)}, cliff ${med(F).toFixed(2)}`,
  );
  ok(
    "the checks are content, and the button brings no warning of its own",
    !["coast_bare", "landing_shut", "landing_gate", "landing_none", "hard_edge"].some((t) => genre(t).length),
  );
  const e1 = etat();
  c.annule();
  c.annule();
  ok("taken back, to the last grain", pareil(etat(), e0));
  c.refait();
  c.refait();
  ok("and done again", pareil(etat(), e1));
  {
    const g = c.passe.at(-1).op;
    c.annule();
    c.applique(structuredClone(g));
    ok("played again from the journal, the same", pareil(etat(), e1));
  }
  // the hand : a beach where there was a cliff, and back
  const k = L.find(
      (k) =>
        a[k] === FALAISE && [k, ...autour(c, k)].every((j) => a[j] !== PLAGE) && c.haut(...lieuP(c, k)) - mer > 0.6,
    ),
    p = lieuP(c, k),
    h0 = c.haut(...p);
  c.applique({ id: "b", op: "coast", mode: "beach", points: [p], radius: 2 });
  ok(
    "the brush opens a beach",
    a[k] === PLAGE && c.haut(...p) < h0 && c.haut(...p) - mer < 0.4,
    `${(h0 - mer).toFixed(2)} then ${(c.haut(...p) - mer).toFixed(2)}`,
  );
  const e2 = etat();
  c.applique({ id: "b2", op: "coast", mode: "beach", points: [p], radius: 2 });
  ok(
    "twice is the same as once",
    etat()[1].every((v, i) => Math.abs(v - e2[1][i]) < 1e-5),
  );
  c.applique({ id: "c", op: "coast", mode: "cliff", points: [p], radius: 2 });
  ok("and closes it", a[k] === FALAISE && c.haut(...p) - mer > 0.4);
  c.applique({ id: "a3", op: "coasts" });
  ok("the button leaves what is decided", a[k] === FALAISE);
  // a town at the shore : its gates, and an isle nobody can leave
  {
    const q = L.find((k) => {
        const [x, z] = lieuP(c, k);
        return (
          c.villes.every((v) => Math.hypot(v.x - x, v.z - z) > 8) &&
          autour(c, k).filter((j) => !L.includes(j) && c.C.T.a).length >= 2
        );
      }),
      [x, z] = lieuP(c, q),
      u = [c.LX / 2 - x, c.LZ / 2 - z],
      d = Math.hypot(...u);
    let pose = 0;
    for (let l = 1.6; l < 2.5 && !pose; l += 0.1)
      try {
        c.applique({ id: "v" + l, op: "town", name: "Shoreham", x: x + (l * u[0]) / d, z: z + (l * u[1]) / d });
        pose = l;
      } catch {}
    ok("a town stands by the shore", pose > 0, pose.toFixed(1) + " from it");
    c.applique({ id: "vb", op: "coast", mode: "beach", points: [[x, z]], radius: 1 });
    ok(
      "a beach at the gates of a town is said",
      genre("landing_gate").some((w) => /Shoreham/.test(w.text)),
      genre("landing_gate")[0]?.text,
    );
  }
  {
    const t = performance.now(),
      T = traitsDeCote(c, c.LX / 2, c.LZ / 2, 60),
      lg = T.reduce((s, q) => s + q.P.length - 1, 0);
    ok(
      "the shore is drawn whole, in few lines",
      lg >= L.length && T.length < lg / 4,
      `${T.length} lines, ${lg} edges, ${(performance.now() - t).toFixed(0)} ms`,
    );
  }
} catch (e) {
  rates++;
  console.log(e);
} finally {
  rmSync(D, { recursive: true, force: true });
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
