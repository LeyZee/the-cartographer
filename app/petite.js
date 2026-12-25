// petite.js - draws the small parchment in a worker, so that the hand never waits for it. What it needs of the map comes in each message.
import { Carte } from "./noyau.js";
import { dessine } from "./minicarte.js";
import { routesHex } from "./jouable.js";
let fixe = null;
const vues = new Map();
/** the picture of the author, read once */
const lue = (u) => {
  if (!vues.has(u)) {
    if (vues.size > 3) vues.clear();
    vues.set(
      u,
      (async () => {
        const r = await fetch(u);
        if (!r.ok) throw Error("The picture you brought is no longer there");
        const b = await createImageBitmap(await r.blob()),
          cv = new OffscreenCanvas(b.width, b.height),
          x = cv.getContext("2d");
        x.drawImage(b, 0, 0);
        return { w: b.width, h: b.height, a: x.getImageData(0, 0, b.width, b.height).data };
      })().catch((e) => {
        vues.delete(u);
        console.error(e);
        return null;
      }),
    );
  }
  return vues.get(u);
};
if (typeof WorkerGlobalScope !== "undefined")
  onmessage = async ({ data: d }) => {
    try {
      await peins(d);
    } catch (e) {
      console.error(e);
      postMessage({ n: d.n, C: d.C, faute: e.message }, d.C ? Object.values(d.C).map((q) => q.a.buffer) : []);
    }
  };
async function peins(d) {
  if (d.sc) {
    fixe = d.sc;
    return;
  }
  const dessus = d.o.dessus ? await lue(d.o.dessus) : null;
  const c = Object.create(Carte.prototype),
    n = d.arb.length / 3,
    cv = new OffscreenCanvas(d.w, d.h);
  Object.assign(c, {
    sc: fixe,
    W: fixe.hex[0],
    H: fixe.hex[1],
    UX: fixe.UX,
    UZ: fixe.UZ,
    regions: d.regions,
    routeHex: d.route,
    clos: d.clos,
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
    arb: Array.from({ length: n }, (_, i) => ({ x: d.arb[3 * i], z: d.arb[3 * i + 1], e: d.arb[3 * i + 2], mort: 0 })),
  });
  const x = cv.getContext("2d"),
    e = d.w / c.LX;
  x.putImageData(
    new ImageData(
      dessine(c, d.w, d.h, {
        couleurs: d.o.couleurs,
        cadre: d.o.cadre,
        leger: d.o.leger,
        gras: d.o.gras,
        forces: d.o.forces,
        dessus,
      }),
      d.w,
      d.h,
    ),
    0,
    0,
  );
  x.setLineDash([6, 4]);
  x.lineWidth = 1.6;
  x.strokeStyle = "#761e16";
  for (const r of d.o.cadres || []) x.strokeRect(r.x0 * e, d.h - r.z1 * e, (r.x1 - r.x0) * e, (r.z1 - r.z0) * e);
  const im = cv.transferToImageBitmap();
  postMessage({ n: d.n, im, C: d.C }, [im, ...Object.values(d.C).map((q) => q.a.buffer)]);
}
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
  for (const k of ["H", "T", "P"]) {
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
  const route = new Uint8Array(c.W * c.H),
    hR = c.C.R.h;
  for (let j = 0; j < hR; j += 200) {
    routesHex(c, route, j, Math.min(hR, j + 200));
    if (!(await souffle())) return laisse();
  } // 60 ms in one go on a great map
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
      regions: c.regions,
      route,
      clos: c.clos,
    },
    [route.buffer, C.H.a.buffer, C.T.a.buffer, C.P.a.buffer, arb.buffer],
  ];
}
