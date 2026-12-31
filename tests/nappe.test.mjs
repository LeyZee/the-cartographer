// nappe.test.mjs - the sheet of water : it covers the low ground beside a sea or a lake, stops where the ground rises, and costs little.     node tests/nappe.test.mjs
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { charge, ICI } from "../server/charger.mjs";
import { Carte, RIVAGE, bandes, nappe } from "../app/noyau.js";
import { PLAGE, plageDuQuai } from "../app/cotes.js";
import { autour } from "../app/regions.js";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  D = mkdtempSync(join(tmpdir(), "cartographe-nappe-"));
try {
  const r = spawnSync(process.execPath, [join(ICI, "server/nouvelle.mjs"), "isle", "120", "90", "island"], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
    encoding: "utf8",
  });
  if (r.status) throw Error(r.stderr);
  const { sc, b } = await charge("isle", D),
    c = new Carte(sc, b);
  c.applique({ id: "a", op: "coasts", shape: true, landing: true });
  const l = c.lacs.find((l) => l.mer),
    T = c.C.T,
    kx = c.LX / T.w,
    kz = c.LZ / T.h,
    haut = (k) => c.haut(((k % T.w) + 0.5) * kx, c.LZ - (((k / T.w) | 0) + 0.5) * kz),
    cases = (L) => {
      const s = new Set();
      for (const [j, a, z] of L) for (let x = a; x <= z; x++) s.add(j * T.w + x);
      return s;
    };
  const t0 = performance.now(),
    L = nappe(c, l),
    ms = performance.now() - t0,
    N = cases(L),
    S = cases(bandes(c, l)),
    plus = [...N].filter((k) => !S.has(k));
  ok(
    "it holds the whole sea, and more",
    [...S].every((k) => N.has(k)) && plus.length > 100,
    `${S.size} cells, ${plus.length} more, ${ms.toFixed(0)} ms`,
  );
  ok(
    "only where the ground is lower than the water",
    plus.every((k) => haut(k) < l.y + 0.01),
  );
  // along the beaches nothing low is left dry beside the water, short of the reach
  let sec = 0;
  for (const k of plus)
    for (const j of [k - 1, k + 1, k - T.w, k + T.w])
      if (!N.has(j) && haut(j) < l.y - 0.01 && T.a[j] !== c.cl.riviere) sec++;
  ok("no low ground is left dry beside it", sec < plus.length * 0.02, `${sec} cells`);
  ok(
    "each row is whole",
    L.every(([j, a, z]) => a <= z && a >= 0 && z < T.w && j >= 0 && j < T.h),
  );
  // the quay of a harbour opens on a beach, as every one of the game does
  let q = null;
  for (const [x, z] of [
    [0.3, 0.5],
    [0.7, 0.5],
    [0.5, 0.3],
    [0.5, 0.7],
    [0.2, 0.5],
    [0.8, 0.5],
  ]) {
    try {
      c.applique({
        id: "h" + x + z,
        op: "town",
        name: "Haven",
        x: x * c.LX,
        z: z * c.LZ,
        harbour: true,
        landing: true,
      });
      q = c.villes.find((v) => v.nom === "Haven");
      break;
    } catch {}
  }
  ok("a harbour stands by the sea", !!q);
  if (q) {
    const P = plageDuQuai(c, q),
      a = c.C.B.a,
      s = new Set([P[0]]);
    for (const k of s) for (const j of autour(c, k)) if (a[j] === PLAGE) s.add(j);
    ok(
      "its beach has six hexes at least, all marked",
      s.size >= 6 && P.every((k) => a[k] === PLAGE),
      `${s.size} hexes`,
    );
    c.applique({ id: "z", op: "coasts", shape: true, landing: true });
    ok(
      "deciding the coasts again keeps it",
      P.every((k) => c.C.B.a[k] === PLAGE),
    );
  }
  ok("the reach is short", RIVAGE <= 10);
} catch (e) {
  rates++;
  console.log(e);
} finally {
  rmSync(D, { recursive: true, force: true });
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
