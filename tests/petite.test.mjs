// petite.test.mjs - the small parchment as its worker draws it, on a map with regions. Without a browser, so that it runs at every change.     node tests/petite.test.mjs
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { charge, ICI } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { RECETTE } from "../server/guide.mjs";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  D = mkdtempSync(join(tmpdir(), "cartographe-petite-"));
// what a worker finds around it
let recu = null;
globalThis.onmessage = null;
globalThis.WorkerGlobalScope = class {};
globalThis.postMessage = (d) => {
  recu = d;
};
globalThis.ImageData = class {
  constructor(a, w, h) {
    Object.assign(this, { data: a, width: w, height: h });
  }
};
globalThis.OffscreenCanvas = class {
  constructor(w, h) {
    this.width = w;
    this.height = h;
  }
  getContext() {
    const s = this;
    return new Proxy(
      {},
      {
        get: (t, k) =>
          k === "putImageData"
            ? (im) => {
                s.im = im;
              }
            : (t[k] ?? (() => ({ width: 9 }))),
        set: (t, k, v) => ((t[k] = v), true),
      },
    );
  }
  transferToImageBitmap() {
    return this.im;
  }
};
const { colis } = await import("../app/petite.js"),
  err = console.error;
try {
  const r = spawnSync(process.execPath, [join(ICI, "server/nouvelle.mjs"), "small", "60", "50"], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
    encoding: "utf8",
  });
  if (r.status) throw Error(r.stderr);
  const { sc, b } = await charge("small", D),
    c = new Carte(sc, b);
  const envoie = (d) => globalThis.onmessage({ data: structuredClone(d) }),
    { modeles, neige, royaume, classes, u, hex, UX, UZ } = sc;
  await envoie({
    sc: {
      modeles: Object.fromEntries(Object.entries(modeles).map(([m, q]) => [m, { lo: q.lo, hi: q.hi }])),
      neige,
      royaume,
      classes,
      u,
      hex,
      UX,
      UZ,
    },
  });
  const w = 540,
    h = Math.round((w * c.LZ) / c.LX),
    peint = async () => {
      recu = null;
      const m = await colis(c, w, h, 7, { cadres: [], leger: true, couleurs: null, dessus: null });
      await envoie(m[0]);
      return recu;
    },
    tons = (im) => {
      const s = new Set();
      for (let i = 0; i < im.data.length; i += 40) s.add((im.data[i] << 16) | (im.data[i + 1] << 8) | im.data[i + 2]);
      return s.size;
    };
  let p = await peint();
  ok("bare land is drawn", p?.im && tons(p.im) > 50, p?.faute);
  c.applique({ id: "a", op: "town", name: "Oakford", x: c.LX * 0.3, z: c.LZ * 0.5 });
  c.applique({ id: "b", op: "town", name: "Millbridge", x: c.LX * 0.7, z: c.LZ * 0.5 });
  c.applique({ id: "c", op: "regions" });
  ok("the map has its regions", c.regions.length >= 2, c.regions.length);
  p = await peint();
  ok("and is drawn with them", p?.im && tons(p.im) > 50, p?.faute);
  console.error = () => {};
  recu = null;
  const m = await colis(c, w, h, 8, { cadres: [], leger: true, couleurs: null, dessus: null });
  delete m[0].C.P;
  await envoie(m[0]);
  console.error = err;
  ok("a worker that fails says so", recu?.n === 8 && !!recu.faute, recu?.faute);
} catch (e) {
  rates++;
  console.log(e);
} finally {
  console.error = err;
  rmSync(D, { recursive: true, force: true });
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
