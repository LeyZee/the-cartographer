// petite.js - draws the small parchment in a worker, so that the hand never waits for it. What it needs of the map comes in each message.
import { Carte } from "./noyau.js";
import { peintCarte } from "./parchemin.js";
let fixe = null;
if (typeof WorkerGlobalScope !== "undefined")
  onmessage = ({ data: d }) => {
    if (d.sc) {
      fixe = d.sc;
      return;
    }
    const c = Object.create(Carte.prototype),
      n = d.arb.length / 3,
      cv = new OffscreenCanvas(d.w, d.h);
    Object.assign(c, {
      sc: fixe,
      LX: fixe.u[0],
      LZ: fixe.u[1],
      cl: fixe.classes,
      C: d.C,
      essences: d.essences,
      inst: new Map(d.monts.map((i) => [i.id, i])),
      villes: d.villes,
      lieux: d.lieux,
      armees: d.armees,
      eau: d.eau,
      arb: Array.from({ length: n }, (_, i) => ({
        x: d.arb[3 * i],
        z: d.arb[3 * i + 1],
        e: d.arb[3 * i + 2],
        mort: 0,
      })),
    });
    peintCarte(cv, c, d.o);
    const im = cv.transferToImageBitmap();
    postMessage({ n: d.n, im, C: d.C }, [im, ...Object.values(d.C).map((q) => q.a.buffer)]);
  };
let reserve = null;
/** the worker has painted : its buffers serve again for the next picture */
export const rends = (C) => {
  reserve = C;
};
/** the message that carries a map to the worker, with the buffers it gives away. A large map weighs 200 MB : it is copied a few milliseconds at a time. null when `perime` says the picture is no longer wanted */
export async function colis(c, w, h, n, o, perime = () => false) {
  const C = {},
    vieux = reserve || {};
  reserve = null;
  let t = performance.now();
  const souffle = async () => {
      if (performance.now() - t < 6) return true;
      await new Promise((r) => setTimeout(r));
      t = performance.now();
      return !perime();
    },
    laisse = () => {
      reserve = { ...vieux, ...C };
      return null;
    };
  for (const k of ["H", "T", "R"]) {
    const { a, w: l, h: m } = c.C[k],
      b =
        vieux[k]?.a.length === a.length && vieux[k].a.constructor === a.constructor
          ? vieux[k].a
          : new a.constructor(a.length);
    C[k] = { a: b, w: l, h: m };
    for (let i = 0; i < a.length; i += 1 << 19) {
      b.set(a.subarray(i, i + (1 << 19)), i);
      if (!(await souffle())) return laisse();
    }
  }
  const v = c.arb.filter((a) => !a.mort),
    arb = new Float32Array(v.length * 3);
  for (let i = 0; i < v.length; i++) {
    const a = v[i];
    arb[3 * i] = a.x;
    arb[3 * i + 1] = a.z;
    arb[3 * i + 2] = a.e;
    if (!(i & 16383) && !(await souffle())) return laisse();
  }
  return [
    {
      n,
      w,
      h,
      o,
      C,
      arb,
      essences: c.essences,
      monts: [...c.inst.values()].filter((i) => i.s === "mont").map(({ id, m, M, p, s }) => ({ id, m, M, p, s })),
      villes: c.villes,
      lieux: c.lieux,
      armees: c.armees,
      eau: c.eau,
    },
    [C.H.a.buffer, C.T.a.buffer, C.R.a.buffer, arb.buffer],
  ];
}
