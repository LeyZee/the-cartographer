// charger.mjs - reads maps/<name>/base for the server and the tests
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { regionsDe } from "../app/regions.js";
import { dessus } from "../app/detours.js";
import { lisPeinture } from "../app/painted.js";
import { inflateSync } from "node:zlib";
import { mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
export const ICI = dirname(dirname(fileURLToPath(import.meta.url))),
  PREMIERE = "example"; // the map that opens when nobody names one
/** the folder of the example map, drawn on the first call */
export async function exemple(racine = join(ICI, "maps")) {
  const d = join(racine, "example", "base");
  if (!existsSync(join(d, "scene.json"))) {
    console.log("Drawing the example map, a few seconds...");
    const r = spawnSync(process.execPath, [join(ICI, "server/exemple.mjs"), d], { stdio: "inherit" });
    if (r.status) throw Error("The example map could not be drawn");
  }
  return d;
}
/** the same, without holding anybody : the server answers while the example is being drawn */
export async function dessine(racine) {
  const d = join(racine, "example", "base");
  if (existsSync(join(d, "scene.json"))) return d;
  console.log("Drawing the example map, a few seconds...");
  await mkdir(d, { recursive: true });
  const c = await new Promise((bon, non) =>
    spawn(process.execPath, [join(ICI, "server/exemple.mjs"), d], { stdio: "inherit", windowsHide: true })
      .on("exit", bon)
      .on("error", non),
  );
  if (c) throw Error("The example map could not be drawn");
  return d;
}
/** the upper side of every mountain model of a map : the shapes are read, measured and let go */
export async function dessusMonts(sc, d, deja = new Map()) {
  const L = Object.entries(sc.modeles).filter(([n, m]) => m.sorte === "mont" && !deja.has(n));
  if (!L.length || !existsSync(join(d, "sommets.bin"))) return deja;
  const lit = async (f) => {
      const q = await readFile(join(d, f));
      return q.buffer.slice(q.byteOffset, q.byteOffset + q.byteLength);
    },
    F = new Uint8Array(await lit("sommets.bin")),
    I = new Uint32Array(await lit("indices.bin"));
  for (const [n, m] of L) deja.set(n, dessus(m, F, I));
  return deja;
}
export async function charge(nom, racine = join(ICI, "maps")) {
  const d = join(racine, nom, "base"),
    lit = async (f, T) => {
      const q = await readFile(join(d, f));
      return new T(q.buffer.slice(q.byteOffset, q.byteOffset + q.byteLength));
    };
  const [sc, relief, sols, classes, routes, arbres] = await Promise.all([
    readFile(join(d, "scene.json"), "utf8").then(JSON.parse),
    lit("relief.bin", Float32Array),
    lit("sols.bin", Uint8Array),
    lit("classes.bin", Uint8Array),
    lit("routes.bin", Uint8Array),
    lit("arbres.bin", Float32Array),
  ]);
  const rg = existsSync(join(d, "regions.json"))
    ? regionsDe(JSON.parse(await readFile(join(d, "regions.json"), "utf8")), sc.hex)
    : {};
  const f = join(d, "painted.json"),
    peint =
      sc.painted && existsSync(f)
        ? await lisPeinture(
            JSON.parse(await readFile(f, "utf8")),
            sc.hex,
            (t) => new Uint8Array(inflateSync(Buffer.from(t, "base64"))),
          )
        : null;
  return { sc, b: { relief, sols, classes, routes, arbres, peint, dessus: await dessusMonts(sc, d), ...rg } };
}
