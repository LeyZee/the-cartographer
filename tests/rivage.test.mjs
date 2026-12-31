// rivage.test.mjs - the line of the shore : soft, close to what was painted, and the same marks on a gesture whoever makes it.     node tests/rivage.test.mjs
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { charge, ICI } from "../server/charger.mjs";
import { Carte, marqueNeuve } from "../app/noyau.js";
import { traitDoux } from "../app/cotes.js";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  D = mkdtempSync(join(tmpdir(), "cartographe-rivage-"));
/** how far the line where the ground meets the water strays from its own softened course : the area between the two, per unit of its length. Towns and roads are left out */
function marches(c, y) {
  const n = 12,
    W = Math.floor(c.LX * n),
    H = Math.floor(c.LZ * n),
    e = new Float32Array(W * H),
    r = 3;
  for (let b = 0; b < H; b++)
    for (let a = 0; a < W; a++) e[b * W + a] = c.haut((a + 0.5) / n, (b + 0.5) / n) > y ? 1 : 0;
  const flou = (s, pas, saut, N, M) => {
    const o = new Float32Array(s.length);
    for (let j = 0; j < M; j++)
      for (let i = 0; i < N; i++) {
        let t = 0;
        for (let q = -r; q <= r; q++) t += s[j * saut + Math.min(N - 1, Math.max(0, i + q)) * pas];
        o[j * saut + i * pas] = t / (2 * r + 1);
      }
    return o;
  };
  let f = e;
  for (let q = 0; q < 2; q++) f = flou(flou(f, 1, W, W, H), W, 1, H, W);
  let A = 0,
    L = 0;
  for (let b = 8; b < H - 8; b++)
    for (let a = 8; a < W - 8; a++) {
      const k = b * W + a,
        x = (a + 0.5) / n,
        z = (b + 0.5) / n,
        diff = f[k] > 0.5 !== e[k] > 0.5,
        bord = f[k] > 0.5 !== f[k + 1] > 0.5 || f[k] > 0.5 !== f[k + W] > 0.5;
      if ((!diff && !bord) || c.val("R", x, z) || c.villes.some((v) => Math.hypot(v.x - x, v.z - z) < 4)) continue;
      if (diff) A++;
      if (bord) L++;
    }
  return { t: A / L / n, L: L / n };
}
try {
  // a slanted shore of painted cells : a pure staircase
  const w = 60,
    h = 50,
    mer = (a, b) => (a < 0 || b < 0 ? true : a + 0.37 * b < 30),
    d = traitDoux(w, h, mer);
  let pire = 0;
  const nx = 1 / Math.hypot(1, 0.37),
    ny = 0.37 * nx;
  for (let b = 8; b < 42; b += 0.25) {
    const x = 30.685 - 0.37 * b;
    for (const e of [-3, -1, 0, 1, 3]) pire = Math.max(pire, Math.abs(d(x + e * nx, b + e * ny) - e));
  }
  ok("a slanted staircase becomes a straight line", pire < 0.3, pire.toFixed(2) + " cell at most");
  ok("the sea is on one side, the land on the other", d(5, 25) < 0 && d(50, 25) > 0);
  const r = spawnSync(process.execPath, [join(ICI, "server/nouvelle.mjs"), "isle", "120", "90", "island"], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
    encoding: "utf8",
  });
  if (r.status) throw Error(r.stderr);
  const fait = async (soft) => {
    const { sc, b } = await charge("isle", D),
      c = new Carte(sc, b);
    const t0 = performance.now();
    c.applique({ id: "a", op: "coasts", shape: true, landing: true, ...(soft ? { soft: true } : {}) });
    return { c, ms: performance.now() - t0 };
  };
  const A = await fait(false),
    B = await fait(true),
    y = B.c.lacs.find((l) => l.mer).y,
    a = marches(A.c, y),
    b = marches(B.c, y);
  ok(
    "the shore of a new island has lost its steps",
    b.t < a.t * 0.6,
    `${a.t.toFixed(4)} before, ${b.t.toFixed(4)} units now, over ${b.L.toFixed(0)}`,
  );
  ok("and costs little more", B.ms < A.ms * 2.5 + 200, `${A.ms.toFixed(0)} ms then, ${B.ms.toFixed(0)} ms now`);
  {
    const c = B.c,
      T = c.C.T,
      kx = c.LX / T.w,
      kz = c.LZ / T.h,
      haut = (k) => c.haut(((k % T.w) + 0.5) * kx, c.LZ - (((k / T.w) | 0) + 0.5) * kz);
    let n = 0,
      sec = 0,
      m = 0;
    for (let k = 0; k < T.a.length; k++)
      if (T.a[k] === c.cl.mer) {
        n++;
        if (haut(k) > y) sec++;
      }
    for (let q = 0; q < T.w * T.h; q++) if (T.a[q] !== c.cl.mer && haut(q) < y - 0.02) m++;
    ok("the sea that was painted stays under water", sec < n * 0.002, `${sec} dry cells of ${n}`);
    console.log("       land under the level of the water", m, "cells, a beach goes on under it");
  }
  // the brush passes twice at the same place : the second time, nothing moves
  {
    const c = B.c,
      k = c.C.B.a.findIndex((v) => v === 2),
      T = [((k % c.W) + 0.5) * c.UX, c.LZ - (((k / c.W) | 0) + 0.5) * c.UZ],
      passe = (id) => {
        c.applique({ id, op: "coast", mode: "cliff", soft: true, radius: 3, points: [T] });
        return c.C.H.a.slice();
      },
      h0 = c.C.H.a.slice(),
      h1 = passe("b"),
      h2 = passe("c");
    let q = 0,
      q0 = 0;
    for (let k = 0; k < h1.length; k++) {
      q = Math.max(q, Math.abs(h1[k] - h2[k]));
      q0 = Math.max(q0, Math.abs(h1[k] - h0[k]));
    }
    console.log("       the first pass moved the ground by", q0.toFixed(3));
    ok("laid twice, it is the same", q < 0.02, q.toFixed(3) + " at most");
  }
  // the marks : the same for the hand in the window and for a helper
  const c = B.c,
    m = (o, ...v) => v.every((k) => marqueNeuve(c, o)[k] === true);
  ok(
    "a new gesture takes its marks, whoever makes it",
    m({ op: "dress", mode: "fields" }, "rows", "calm") &&
      m({ op: "coasts" }, "landing", "soft") &&
      m({ op: "coast" }, "soft") &&
      m({ op: "bend" }, "spring", "calm") &&
      m({ op: "town", harbour: true }, "landing", "soft") &&
      !marqueNeuve(c, { op: "town" }).landing &&
      !marqueNeuve(c, { op: "forest" }).calm,
  );
} catch (e) {
  rates++;
  console.log(e);
} finally {
  rmSync(D, { recursive: true, force: true });
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
