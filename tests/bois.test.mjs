// bois.test.mjs - the woods of the other lands join a map, are planted, undone and handed over.     node tests/bois.test.mjs
import { spawn } from "node:child_process";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI } from "../server/charger.mjs";
import { BOIS } from "../app/bois.js";
import { jeuDuKit } from "../server/reglages.mjs";
import { debout } from "./navigateur.mjs";
if (!jeuDuKit()) {
  console.log("skipped: the game is not on this computer");
  console.log("all good");
  process.exit(0);
}
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  U = "http://127.0.0.1:4534";
await cp(join(ICI, "maps", "example", "base"), join(D, "example", "base"), { recursive: true });
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", "4534"], {
    stdio: ["ignore", "ignore", "inherit"],
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
  }),
  poste = async (a, b) => {
    const r = await fetch(`${U}/api/carte/example/${a}`, {
      method: "POST",
      headers: { "x-cartographe": "1" },
      body: JSON.stringify(b || {}),
    });
    return [r.status, await r.json()];
  },
  arbres = async () => (await (await fetch(`${U}/api/carte/example/etat`)).json()).trees,
  scene = async () => JSON.parse(await readFile(join(D, "example", "base", "scene.json"), "utf8"));
try {
  await debout(U);
  const avant = JSON.stringify(await arbres()),
    n = [];
  let i = 0;
  for (const k of Object.keys(BOIS)) {
    const [c, r] = await poste("op", {
      by: "AI",
      op: {
        op: "forest",
        mode: "plant",
        species: k,
        density: 1,
        radius: 3,
        points: [[12 + 7 * (i % 3), 14 + 6 * ((i / 3) | 0)]],
      },
    });
    i++;
    n.push(k);
    ok(`${BOIS[k].name} can be planted`, c === 200, r.error || "");
  }
  const sc = await scene();
  ok(
    "every one of them is written with the map",
    n.every((k) => sc.bois?.includes(k)),
    (sc.bois || []).join(", "),
  );
  ok(
    "a name of no land is refused",
    (
      await poste("op", {
        by: "AI",
        op: { op: "forest", mode: "plant", species: "moonwood", density: 1, radius: 3, points: [[20, 20]] },
      })
    )[0] >= 400,
  );
  const [c, x] = await poste("exporter");
  ok(
    "the map is exported with them",
    c === 200 && !/unknown trees/.test(x.log || ""),
    (x.log || x.error || "").slice(-200),
  );
  for (const _ of n) await poste("annuler", { by: "AI" });
  ok("undone, the woods are as before", JSON.stringify(await arbres()) === avant);
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  s.kill();
  await new Promise((r) => setTimeout(r, 400));
  await rm(D, { recursive: true, force: true });
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
