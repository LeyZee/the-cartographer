// zones.mjs - reads the protected ground of a map : maps\<name>\protected.json, written by whoever makes the map, {"zones": [{"hex": [column, row from the north], "kind": "gate", "name": "..."}]}.
// Kinds : see GENRES in app\zones.js. "keep" is ground nobody may change, "care" only warns.
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { GENRES } from "../app/zones.js";
const lus = new Map();
/** read again only when the file has changed ; null when there is none */
async function lit(f) {
  let m;
  try {
    m = (await stat(f)).mtimeMs;
  } catch {
    return null;
  }
  const v = lus.get(f);
  if (v?.m === m) return v.j;
  try {
    const j = JSON.parse(await readFile(f, "utf8"));
    lus.set(f, { m, j });
    return j;
  } catch (e) {
    console.error("Protected ground not read:", f, e.message);
    return v?.j || null;
  }
}
const net = (l, W, H) =>
  (Array.isArray(l) ? l : [])
    .filter(
      (z) =>
        Array.isArray(z?.hex) &&
        z.hex.every(Number.isInteger) &&
        z.hex[0] >= 0 &&
        z.hex[1] >= 0 &&
        z.hex[0] < W &&
        z.hex[1] < H &&
        Object.hasOwn(GENRES, z.kind),
    )
    .map((z) => ({
      hex: z.hex,
      kind: z.kind,
      name: String(z.name || "")
        .split(/ \(|,/)[0]
        .slice(0, 60),
    }));
export async function zones(sc, dossier) {
  const [W, H] = sc.hex,
    L = net((await lit(join(dossier, "protected.json")))?.zones, W, H);
  return L;
}
