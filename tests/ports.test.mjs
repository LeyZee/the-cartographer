// ports.test.mjs - a harbour : its quay, its ground, its moves, and what the checks say of it.     node tests/ports.test.mjs
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { charge, ICI } from "../server/charger.mjs";
import { Carte, controles } from "../app/noyau.js";
import { autour, caseP, classeP, lieuP } from "../app/regions.js";
import { COMBLE, DEVANT, disque19, estPort, malPose, modeleDePort, quaiProche } from "../app/ports.js";
import { VILLES_DU_JEU } from "../app/peuples.js";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  D = mkdtempSync(join(tmpdir(), "cartographe-ports-"));
try {
  const r = spawnSync(process.execPath, [join(ICI, "server/nouvelle.mjs"), "isle", "120", "90", "island"], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
    encoding: "utf8",
  });
  if (r.status) throw Error(r.stderr);
  const { sc, b } = await charge("isle", D),
    c = new Carte(sc, b),
    refuse = (op) => {
      try {
        c.applique({ id: "x" + Math.random(), ...op });
        return "";
      } catch (e) {
        return e.message;
      }
    },
    mer = (j) => classeP(c, j) === c.cl.mer,
    bon = (n) => {
      const v = c.villes.find((v) => v.nom === n),
        k = caseP(c, v.x, v.z),
        T = disque19(c, k),
        H = v.port.hex.map(([q, l]) => l * c.W + q),
        s = new Set(H.slice(0, 2));
      return {
        v,
        k,
        H,
        ring: H.every((j) => T.anneau.includes(j)),
        eau: H.slice(0, 2).every(mer),
        cote: autour(c, H[1]).includes(H[2]) || autour(c, H[0]).includes(H[2]),
        sec: [k, ...T.un, ...T.anneau].every((j) => s.has(j) || classeP(c, j) === c.cl.plaine),
        mal: malPose(c, v),
      };
    },
    tout = (B) => B.ring && B.eau && B.cote && B.sec && !B.mal,
    genre = (t) => controles(c).warnings.filter((w) => w.type === t);
  // the shores of the isle, from its middle to the sea : eight places to ask for
  const M = [c.LX / 2, c.LZ / 2],
    rives = [0, 45, 90, 135, 180, 225, 270, 315]
      .map((a) => {
        const s = Math.sin((a * Math.PI) / 180),
          z = Math.cos((a * Math.PI) / 180);
        for (let d = 3; d < 60; d += 0.3) {
          const x = M[0] + d * s,
            y = M[1] + d * z;
          if (x < 2 || y < 2 || x > c.LX - 2 || y > c.LZ - 2) return null;
          if (mer(caseP(c, x, y))) return [x - 1.2 * s, y - 1.2 * z, a];
        }
      })
      .filter(Boolean),
    Q = rives.map(([x, z]) => quaiProche(c, x, z));
  ok(
    "every shore of the isle has its quay",
    rives.length > 5 && Q.every(Boolean),
    Q.map((q) => (q ? q.loin : "none")).join(),
  );
  ok(
    "never two hexes dug, few filled, room in front",
    Q.every((q) => q.eau.every(mer) && q.comble.length <= COMBLE && q.libre >= DEVANT),
  );
  ok(
    "a quay looks out to sea",
    Q.every((q) => mer(caseP(c, q.x + 2.6 * Math.sin(q.cap), q.z + 2.6 * Math.cos(q.cap)))),
  );
  ok(
    "inland there is none",
    !quaiProche(c, ...M) &&
      /No quay fits/.test(refuse({ op: "town", name: "Dryford", ...{ x: M[0], z: M[1] }, harbour: true })),
  );
  const e0 = JSON.stringify(c.villes),
    h0 = c.C.H.a.slice(),
    t0 = c.C.T.a.slice();
  const t = performance.now();
  c.applique({ id: "p", op: "town", name: "Saltby", x: rives[0][0], z: rives[0][1], harbour: true });
  const ms = performance.now() - t,
    B = bon("Saltby");
  ok("a town founded with its harbour", tout(B), `${ms.toFixed(0)} ms ${JSON.stringify({ ...B, v: 0, H: 0 })}`);
  const i = [...c.inst.values()].find((i) => i.ville === "Saltby"),
    eauM = B.H.slice(0, 2)
      .map((j) => lieuP(c, j))
      .reduce((p, q) => [p[0] + q[0] / 2, p[1] + q[1] / 2], [0, 0]),
    f = [i.M[6], i.M[8]],
    n = Math.hypot(...f),
    w = [eauM[0] - i.p[0], eauM[1] - i.p[2]];
  ok("it looks at its water", (f[0] * w[0] + f[1] * w[1]) / n / Math.hypot(...w) > 0.99);
  const lac = c.lacs.find((l) => l.mer);
  ok(
    "its houses stand low, and dry",
    c.haut(i.p[0], i.p[2]) > lac.y + 0.05 && c.haut(i.p[0], i.p[2]) < lac.y + 0.6,
    `${c.haut(i.p[0], i.p[2]).toFixed(2)} over ${lac.y}`,
  );
  ok("the checks are content with it", !genre("port_bad").length && !genre("uneven").length);
  c.annule();
  ok(
    "taken back, all of it",
    JSON.stringify(c.villes) === e0 && c.C.H.a.every((v, k) => v === h0[k]) && c.C.T.a.every((v, k) => v === t0[k]),
  );
  c.refait();
  ok("and done again", tout(bon("Saltby")));
  // a town of the land that takes a quay, moves along the shore, then goes back from it
  const [x, z, a] = rives[3],
    s = Math.sin((a * Math.PI) / 180),
    y = Math.cos((a * Math.PI) / 180);
  c.applique({ id: "t", op: "town", name: "Wick", x: x - 3 * s, z: z - 3 * y });
  c.applique({ id: "h", op: "harbour", town: "Wick" });
  ok("a town takes its quay", tout(bon("Wick")));
  const o = [...c.inst.values()].find((i) => i.ville === "Wick");
  c.applique({ id: "m", op: "move", target: o.id, x: rives[5][0], z: rives[5][1] });
  ok(
    "moved, it finds another quay",
    tout(bon("Wick")) && Math.hypot(bon("Wick").v.x - rives[5][0], bon("Wick").v.z - rives[5][1]) < 7,
  );
  ok("two harbours do not share a place", !controles(c).warnings.some((w) => w.type === "overlap"));
  c.applique({ id: "o", op: "harbour", town: "Wick", on: false });
  const v = c.villes.find((v) => v.nom === "Wick"),
    T = disque19(c, caseP(c, v.x, v.z));
  ok("back to the land, dry all round", !v.port && [T.k, ...T.un, ...T.anneau].every((j) => !mer(j)));
  ok("and it says so when asked twice", /is no harbour/.test(refuse({ op: "harbour", town: "Wick", on: false })));
  // the sea taken away from a quay
  const S = bon("Saltby"),
    [ex, ez] = lieuP(c, S.H[0]);
  c.applique({ id: "d", op: "water", mode: "dry", x: ex, z: ez, points: [[ex, ez]], radius: 2 });
  const A = genre("port_bad");
  ok("a quay without water is said, with its repair", A.length === 1 && A[0].fix?.op === "harbour", A[0]?.text);
  c.applique({ id: "f", ...structuredClone(A[0].fix) });
  ok("the repair sets it right", !genre("port_bad").length && tout(bon("Saltby")));
  const N = VILLES_DU_JEU.map((v) => [v, modeleDePort(v)]);
  ok(
    "most peoples have their harbour",
    N.filter(([, p]) => p).length >= 40 && N.every(([, p]) => !p || estPort(p)),
    `${N.filter(([, p]) => p).length} of ${N.length}`,
  );
  ok(
    "a harbour stays a harbour",
    modeleDePort("hef_port_minor_02") === "hef_port_minor_02" &&
      modeleDePort("bretonnia_major_level_3") === "bretonnia_port_major_level_3" &&
      modeleDePort("skv_hellpit_03") === null,
  );
} catch (e) {
  rates++;
  console.log(e);
} finally {
  rmSync(D, { recursive: true, force: true });
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
