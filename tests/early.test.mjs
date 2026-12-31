// node tests/early.test.mjs : a map with a long journal is read by the window and the server at the same time. Both must end on the very same land, whatever the file says
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
import { balaie } from "../server/fermer.mjs";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, v ? "" : d);
  },
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = 4565,
  U = `http://127.0.0.1:${PORT}`,
  F = join(D, "example", "journal.json");
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
const part = async () => {
    const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
      stdio: ["ignore", "ignore", "inherit"],
      env: { ...process.env, CARTOGRAPHE_CARTES: D },
    });
    await debout(U);
    return s;
  },
  tas = `(()=>{const c=CARTOGRAPHE.T.carte;let h=7;for(const k of "HSTR")for(const v of new Uint8Array(c.C[k].a.buffer))h=Math.imul(h^v,16777619)>>>0;return JSON.stringify([h,c.inst.size,c.arb.filter(a=>!a.mort).length,c.passe.map(r=>r.op.id).join(),c.regions.length])})()`,
  op = (o) =>
    fetch(`${U}/api/carte/example/op`, {
      method: "POST",
      headers: { "x-cartographe": "1" },
      body: JSON.stringify({ op: o, by: "you" }),
    }).then((r) => r.json());
let s = await part(),
  N;
const voir = async () => {
  N = await navigateur(U + "/?map=example", 1200, 800);
  const r = await N.ev(tas),
    e = N.erreurs.join(" | ");
  await N.ferme();
  return [r, e];
};
try {
  for (const o of [
    {
      op: "sculpt",
      mode: "raise",
      radius: 6,
      strength: 0.4,
      points: [
        [40, 30],
        [46, 32],
      ],
    },
    {
      op: "ridge",
      points: [
        [12, 14],
        [24, 18],
        [34, 14],
      ],
      width: 5,
      height: 4,
    },
    {
      op: "forest",
      mode: "plant",
      radius: 6,
      points: [
        [50, 20],
        [56, 24],
      ],
    },
    { op: "regions", all: true },
    { op: "biome", land: "bretonnia", whole: true, radius: 6, exact: true, points: [[40, 30]] },
    { op: "town", name: "Early", prefab: "", x: 30, z: 40 },
  ])
    await op(o);
  const chaud = await voir();
  ok("six gestures or so are there", JSON.parse(chaud[0])[3].split(",").length > 3, chaud[0]);
  s.kill();
  await attend(700);
  s = await part();
  const froid = await voir();
  ok(
    "opened cold, the window ends on the same land",
    froid[0] === chaud[0],
    froid[0].slice(0, 120) + " / " + chaud[0].slice(0, 120),
  );
  ok("and says nothing", !froid[1], froid[1]);
  s.kill();
  await attend(700);
  const J = JSON.parse(await readFile(F, "utf8"));
  await writeFile(
    F,
    JSON.stringify({
      ...J,
      ops: [
        ...J.ops.slice(0, 2),
        { op: "biome", id: "faux", land: "atlantis", radius: 3, points: [[9, 9]] },
        ...J.ops.slice(2),
      ],
    }),
  );
  s = await part();
  const mal = await voir();
  ok("a gesture that no longer fits is left out, and the rest is the same", mal[0] === chaud[0], mal[0].slice(0, 200));
  ok("without an error in the window", !mal[1], mal[1]);
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await N?.ferme().catch(() => {});
  s.kill();
  await attend(300);
  await balaie(D);
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
