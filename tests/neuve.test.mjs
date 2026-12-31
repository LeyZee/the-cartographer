// neuve.test.mjs - a new map begins clean : no point of land too thin, whatever its name, its size and its coasts.     node tests/neuve.test.mjs
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { charge, ICI } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { pointes } from "../app/cotes.js";
import { sansPointes, terreDe } from "../app/depart.js";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  D = mkdtempSync(join(tmpdir(), "cartographe-neuve-"));
try {
  for (const [nom, w, h, depart] of [
    ["alba", 120, 90, "land-w"],
    ["my-map", 120, 90, "land-w"],
    ["corrin", 90, 80, "island"],
    ["veld", 160, 60, "land-nesw"],
    ["nine", 60, 120, "land-se"],
    ["orr", 200, 160, "island"],
  ]) {
    const r = spawnSync(process.execPath, [join(ICI, "server/nouvelle.mjs"), nom, String(w), String(h), depart], {
      env: { ...process.env, CARTOGRAPHE_CARTES: D },
      encoding: "utf8",
    });
    if (r.status) {
      ok(nom, false, r.stdout + r.stderr);
      continue;
    }
    const { sc, b } = await charge(nom, D),
      c = new Carte(sc, b),
      P = pointes(c);
    ok(`${nom}, ${depart}`, P.length === 0, P.length + " thin points");
  }
  const t0 = performance.now();
  sansPointes(terreDe("great", 1600, 2040, "land-nesw".slice(0, 4), "nesw"), 1600, 2040);
  const s = (performance.now() - t0) / 1000;
  ok("a map as large as the great Bretonnia is mended in a few seconds", s < 12, s.toFixed(1) + " s");
} catch (e) {
  rates++;
  console.log(e);
} finally {
  rmSync(D, { recursive: true, force: true });
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
