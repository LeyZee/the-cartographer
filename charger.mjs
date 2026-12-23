// charger.mjs - reads maps/<name>/base for the server and the tests
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { regionsDe } from "./app/regions.js";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
export const ICI = dirname(fileURLToPath(import.meta.url)),
  PREMIERE = "example"; // the map that opens when nobody names one
/** the folder of the example map, drawn on the first call */
export async function exemple(racine = join(ICI, "maps")) {
  const d = join(racine, "example", "base");
  if (!existsSync(join(d, "scene.json"))) {
    console.log("Drawing the example map, a few seconds...");
    const r = spawnSync(process.execPath, [join(ICI, "exemple.mjs"), d], { stdio: "inherit" });
    if (r.status) throw Error("The example map could not be drawn");
  }
  return d;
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
  return { sc, b: { relief, sols, classes, routes, arbres, ...rg } };
}
