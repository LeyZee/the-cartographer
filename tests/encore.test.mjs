// encore.test.mjs - a model of the game that arrives after the hand has drawn : the window plays its gesture again, and ends up like the server.     node tests/encore.test.mjs
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { charge, ICI } from "../server/charger.mjs";
import { CROQUIS, Carte } from "../app/noyau.js";
import { Table } from "../app/table.js";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  D = mkdtempSync(join(tmpdir(), "cartographe-encore-")),
  objets = (c) =>
    [...c.inst.values()]
      .map((i) => i.m + "@" + i.p.map((v) => v.toFixed(3)))
      .sort()
      .join("\n");
globalThis.localStorage ??= {
  setItem() {},
  removeItem() {},
  getItem() {
    return null;
  },
};
try {
  const r = spawnSync(process.execPath, [join(ICI, "server/nouvelle.mjs"), "isle", "60", "50", "land"], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
    encoding: "utf8",
  });
  if (r.status) throw Error(r.stderr);
  const neuve = async () => {
      const { sc, b } = await charge("isle", D);
      return { ...b, sc };
    },
    venus = (sc) => {
      for (const [d, [m]] of Object.entries(CROQUIS))
        if (/farm_/.test(m) && sc.modeles[d]) sc.modeles[m] = { ...sc.modeles[d] };
    };
  // the hand draws while the crops of the game are not there yet, then goes on with something else
  const main = async () => {
    const T = new Table("isle", await neuve());
    T.vide = () => {};
    const op = T.fait({ op: "dress", mode: "fields", radius: 5, points: [[20, 19]] }),
      suite = T.fait({ op: "shape", amount: 0.5, radius: 3, points: [[10, 10]] });
    return { T, op, suite, avant: objets(T.carte) };
  };
  {
    const { T, op, avant } = await main();
    T.recoit({ type: "op", seq: 1, op: structuredClone(op), client: T.id });
    ok("an ordinary echo changes nothing", objets(T.carte) === avant && T.attente.length === 1);
  }
  {
    const { T, op, suite, avant } = await main();
    venus(T.carte.sc);
    T.recoit({ type: "op", seq: 1, op: structuredClone(op), client: T.id, again: true });
    const s = await neuve();
    venus(s.sc);
    const V = new Carte(s.sc, s);
    V.applique(structuredClone(op));
    V.applique(structuredClone(suite));
    ok(
      "the crops of the game take the place of the drawn ones",
      objets(T.carte) !== avant && Object.values(CROQUIS).some(([m]) => /farm_/.test(m) && objets(T.carte).includes(m)),
    );
    ok("the window ends up like the server", objets(T.carte) === objets(V), `${objets(V).split("\n").length} objects`);
    ok(
      "what was drawn since is still there",
      T.attente.length === 1 && T.attente[0].id === suite.id && T.carte.passe.at(-1).op.id === suite.id,
    );
  }
} catch (e) {
  rates++;
  console.log(e);
} finally {
  rmSync(D, { recursive: true, force: true });
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
