// pertes.test.mjs - nothing may be lost : server killed outright, two hands and the AI at once, broken journal, nonsense gestures. No browser.     node tests/pertes.test.mjs
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { Table, poste } from "../app/table.js";
const D = await mkdtemp(join(tmpdir(), "cartographe-pertes-")),
  PORT = 4561,
  U = `http://127.0.0.1:${PORT}`,
  attend = (ms) => new Promise((r) => setTimeout(r, ms)),
  J = join(D, "example", "journal.json");
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
let rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, d);
};
// what a window has and Node has not
const vrai = fetch;
globalThis.fetch = (u, o) => vrai(u.startsWith("/") ? U + u : u, o);
const boite = new Map();
globalThis.localStorage = new Proxy(
  { getItem: (k) => boite.get(k) ?? null, setItem: (k, v) => boite.set(k, v), removeItem: (k) => boite.delete(k) },
  {
    ownKeys: () => [...boite.keys()],
    getOwnPropertyDescriptor: (_, k) =>
      boite.has(k) ? { value: boite.get(k), enumerable: true, configurable: true } : undefined,
  },
);
globalThis.EventSource = class extends EventTarget {
  constructor(u) {
    super();
    this.vit = true;
    this.va(u);
  }
  async va(u) {
    while (this.vit) {
      try {
        const r = await fetch(u);
        let s = "";
        for await (const m of r.body) {
          s += Buffer.from(m).toString();
          let i;
          while ((i = s.indexOf("\n\n")) >= 0) {
            const l = s.slice(0, i);
            s = s.slice(i + 2);
            if (l.startsWith("data: ") && this.vit) {
              const e = new Event("message");
              e.data = l.slice(6);
              this.onmessage?.(e);
              this.dispatchEvent(e);
            }
          }
        }
      } catch {}
      this.vit && this.onerror?.();
      await attend(250);
    }
  }
  close() {
    this.vit = false;
  }
};
let S;
const demarre = async () => {
    S = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
      env: { ...process.env, CARTOGRAPHE_CARTES: D },
      stdio: ["ignore", "ignore", "inherit"],
    });
    for (let i = 0; i < 60; i++) {
      try {
        await fetch("/api/ping");
        return;
      } catch {
        await attend(100);
      }
    }
  },
  tue = () =>
    new Promise((r) => {
      if (S.exitCode != null || S.signalCode) return r();
      S.once("exit", r);
      S.kill("SIGKILL");
    });
const { sc, b } = await charge("example"),
  empreinte = (c) => {
    const h = createHash("md5");
    for (const k in c.C) h.update(new Uint8Array(c.C[k].a.buffer));
    h.update(
      JSON.stringify([
        [...c.inst.values()].sort((a, b) => (a.id < b.id ? -1 : 1)),
        c.arb.filter((a) => !a.mort),
        c.villes,
        c.lieux,
        c.eau,
        c.chemins,
      ]),
    );
    return h.digest("hex");
  };
const journal = async () => (await (await fetch("/api/carte/example/journal")).json()).ops,
  main = async () => {
    const o = { t: null, recharges: 0 };
    const ouvre = async () => {
      o.t?.flux.close();
      const t = new Table("example", { sc, ...b });
      t.quand = {
        change() {},
        image() {},
        etat() {},
        ecrit() {},
        erreur(m) {
          o.dit = m;
        },
        reload() {
          if (o.t !== t) return;
          o.recharges++;
          o.t = null;
          t.flux.close();
          o.pret = ouvre();
        },
      };
      await t.rejoint();
      o.t = t;
      t.vide();
    };
    await ouvre();
    return o;
  },
  calme = async (...m) => {
    for (let i = 0; i < 100; i++) {
      await attend(80);
      if (m.every((q) => q.t && !q.t.attente.length && !q.t.sorties.length)) break;
    }
    await attend(250);
  };
const g = (i, x, z) =>
    [
      { op: "shape", points: [[x, z]], radius: 4, amount: 1 + (i % 3) },
      { op: "forest", mode: "plant", species: "lowland", points: [[x, z]], radius: 2, density: 1 },
      {
        op: "sculpt",
        mode: "smooth",
        points: [
          [x, z],
          [x + 1, z],
        ],
        radius: 3,
        strength: 0.2,
      },
      {
        op: "place",
        model: "rigidmodels/campaign/generic_props/mountains/empire/empire_mountain_05.wsmodel",
        x,
        z,
        scale: 0.5,
      },
      {
        op: "road",
        points: [
          [x, z],
          [x + 5, z + 4],
        ],
        width: 0.6,
      },
    ][i % 5],
  ia = (op) => poste("example", "op", { op, by: "AI" });
try {
  await demarre();
  let A = await main(),
    B = await main();
  for (let i = 0; i < 15; i++) {
    A.t.fait(g(i, 40 + i, 40));
    B.t.fait(g(i + 2, 42 + i, 42));
    if (i % 3 === 0) ia(g(i + 1, 41 + i, 41));
    await attend((i % 4) * 9);
  }
  await calme(A, B);
  let l = await journal();
  ok("two hands and the AI at once: all gestures kept", l.length === 35, l.length);
  const seul = () => {
      const c = new Carte(sc, b);
      return journal().then((l) => {
        for (const o of l) c.applique(o);
        return empreinte(c);
      });
    },
    pareil = async (n) => {
      const r = await seul(),
        a = empreinte(A.t.carte),
        z = empreinte(B.t.carte);
      ok(n + ": every copy is the same", r === a && r === z, `${A.recharges} ${B.recharges} reloads`);
    };
  await pareil("two hands and the AI");
  // each takes back their own
  await ia({ op: "landmark", name: "By the AI", x: 50, z: 50 });
  await calme(A, B);
  const mien = l.findLast((o) => o.by === "you").id;
  await A.t.annule();
  await calme(A, B);
  l = await journal();
  ok("Ctrl+Z takes back mine, the AI's stays", !l.some((o) => o.id === mien) && l.at(-1).name === "By the AI");
  await pareil("taking back from the middle");
  await A.t.refait();
  await calme(A, B);
  l = await journal();
  ok("redo brings it back", l.at(-1).id === mien);
  await pareil("redo");
  const prem = l[3].id;
  await B.t.enleve(prem);
  await A.t.annule(2);
  await A.t.refait(3);
  await calme(A, B);
  await pareil("take back one, undo two, redo three");
  // killed outright, right after the answer
  await ia({ op: "landmark", name: "Just before the crash", x: 60, z: 60 });
  await tue();
  const f = JSON.parse(await readFile(J, "utf8")).ops;
  ok("killed right after the answer: it is on the disk", f.at(-1).name === "Just before the crash");
  for (let i = 0; i < 3; i++) A.t.fait({ op: "landmark", name: "While away " + i, x: 30 + i, z: 30 });
  await attend(300);
  ok("what is drawn meanwhile is kept on this computer", JSON.parse(boite.get(A.t.cle)).length === 3);
  await demarre();
  await calme(A, B);
  await attend(800);
  await A.pret;
  await B.pret;
  await calme(A, B);
  l = await journal();
  ok(
    "and reaches the map when the server is back",
    l.filter((o) => o.name?.startsWith("While away")).length === 3 && !boite.has("cartographer-pending-example"),
    l.length,
  );
  await pareil("after the crash");
  // an undo is as solid as a gesture : on the disk when it is answered, and never played twice when it is sent again after a cut
  await ia({ op: "landmark", name: "To take back", x: 61, z: 60 });
  await calme(A, B);
  const plein = (await journal()).length,
    defait = () => poste("example", "annuler", { n: 1, force: true, rid: "cut-1" });
  await defait();
  await tue();
  const reste = JSON.parse(await readFile(J, "utf8")).ops;
  ok(
    "killed right after an undo: the undo is on the disk",
    reste.length === plein - 1 && reste.at(-1).name !== "To take back",
    reste.length,
  );
  await demarre();
  await attend(800);
  await A.pret;
  await B.pret;
  await calme(A, B);
  await defait();
  await calme(A, B);
  l = await journal();
  ok("the same undo sent again is not played twice", l.length === plein - 1, l.length);
  await pareil("an undo cut in the middle");
  // refused gestures
  const avant = l.length,
    mauvais = [
      null,
      3,
      {},
      { op: "constructor" },
      { op: "__proto__" },
      { op: "shape", radius: 3, amount: 1 },
      { op: "ridge", height: 4, width: 6, points: "abcd" },
      { op: "ridge", height: 4, width: 6, points: [null, null] },
      {
        op: "ridge",
        height: 1e9,
        width: 6,
        points: [
          [1, 1],
          [9, 9],
        ],
      },
      { op: "forest", mode: "plant", species: "palm", radius: 2, points: [[9, 9]] },
      { op: "sculpt", mode: "explode", radius: 2, points: [[9, 9]] },
      { op: "place", model: "nothing", x: 5, z: 5 },
      { op: "place", model: Object.keys(sc.modeles)[0], x: 5, z: 5, scale: "big" },
      { op: "town", name: "  ", x: 30, z: 30 },
      { op: "town", name: "Montfort", x: 30, z: 30 },
      { op: "town", name: "Wet", x: sc.eau[0].x[40], z: sc.eau[0].z[40] },
      { op: "remove", ids: "all" },
      { op: "move", target: "nobody", x: 3, z: 3 },
    ];
  let mal = [];
  for (const o of mauvais) {
    const r = await fetch("/api/carte/example/op", {
      method: "POST",
      headers: { "x-cartographe": "1" },
      body: JSON.stringify({ op: o, by: "AI" }),
    });
    if (r.status !== 400) mal.push([r.status, JSON.stringify(o).slice(0, 80), (await r.json()).error]);
  }
  ok("nonsense is refused, politely", !mal.length, JSON.stringify(mal));
  l = await journal();
  ok("and leaves no trace", l.length === avant);
  const rv = sc.villes.find((v) => !v.unique);
  await A.t.annule();
  await calme(A, B);
  const redo = A.t.redo;
  try {
    A.t.fait({
      op: "river",
      width: 1,
      points: [
        [rv.x - 5, rv.z],
        [rv.x + 5, rv.z],
      ],
    });
  } catch (e) {
    A.dit = e.message;
  }
  await calme(A, B);
  ok(
    "a river through a town is refused, and redo still works",
    /would run through/.test(A.dit) && redo > 0 && (await A.t.refait()).redone.length === 1,
    A.dit,
  );
  await calme(A, B);
  await pareil("after refusals");
  // broken journal
  await tue();
  const entier = JSON.parse(await readFile(J, "utf8")).ops.length;
  await demarre();
  await journal();
  await tue();
  await writeFile(J, '{"ops":[{"op":"sha');
  await demarre();
  l = await journal();
  ok("a broken journal is replaced by its copy", l.length === entier, l.length);
  // a mountain taken away opens its ground
  const c = new Carte(sc, b),
    m = [...c.inst.values()];
  let place = null;
  for (let x = 15; x < c.LX - 15 && !place; x += 2)
    for (let z = 15; z < c.LZ - 15; z += 2)
      if (
        ["plaine", "prairie"].includes(c.classe(x, z)) &&
        !m.some((i) => i.s === "mont" && Math.hypot(i.p[0] - x, i.p[2] - z) < 9) &&
        Math.abs(c.haut(x + 2, z) - c.haut(x - 2, z)) < 0.4
      ) {
        place = [x, z];
        break;
      }
  const [x, z] = place;
  c.applique({
    id: "m",
    op: "place",
    model: "rigidmodels/campaign/generic_props/mountains/empire/empire_mountain_05.wsmodel",
    x,
    z,
    scale: 0.6,
  });
  const ferme = c.classe(x, z),
    id = c.passe.at(-1).i.keys().next().value;
  c.applique({ id: "m2", op: "move", target: id, x: x + 6, z });
  ok(
    "a moved mountain closes and opens the ground with it",
    ferme === "infranchissable" && c.classe(x, z) === "collines" && c.classe(x + 6, z) === "infranchissable",
    `${ferme} ${c.classe(x, z)} ${c.classe(x + 6, z)}`,
  );
  {
    // the server says no to a stroke while the next one is under the pen
    const op = A.t.neuf({ op: "sculpt", mode: "raise", radius: 3, strength: 0.2, edge: 0.5, points: [] });
    A.dit = null;
    A.t.fait({ op: "sheet", name: "Aubercourt", image: "0123456789abcdef.png" });
    A.t.prend();
    A.t.carte.ouvre(op);
    op.points.push([60, 60]);
    A.t.carte.trait(op, 60, 60);
    await attend(500);
    ok("the stroke in hand is left alone", A.t.carte.rec?.op.id === op.id && !A.dit, A.dit);
    op.points.push([61, 60]);
    A.t.carte.trait(op, 61, 60);
    A.t.scelle(op);
    A.t.rend();
    await calme(A, B);
    ok(
      "the refusal comes after it, and the stroke is whole",
      /picture/.test(A.dit) && (await journal()).some((o) => o.id === op.id && o.points.length === 2),
      A.dit,
    );
    await pareil("refused under the pen");
  }
  {
    // two windows on one map, the server away : each keeps its own, the next window takes up both
    const l0 = (await journal()).length;
    await tue();
    await attend(300);
    A.t.fait(g(0, 30, 30));
    B.t.fait(g(0, 34, 30));
    const n = () => [...boite.keys()].filter((k) => k.startsWith("cartographer-pending-")).length;
    ok("two windows keep two lists", n() === 2, n());
    A.t.flux.close();
    A.t.vide = async () => {};
    const v = [...boite];
    await demarre();
    const C = await main();
    await calme(B, C);
    await attend(1500);
    const l = await journal();
    ok(
      "the next window takes up both, once each",
      l.length === l0 + 2 && new Set(l.map((o) => o.id)).size === l.length,
      `${l.length - l0} more`,
    );
    const c = new Carte(sc, b);
    for (const o of l) c.applique(o);
    ok("and every copy is the same", empreinte(c) === empreinte(B.t.carte) && empreinte(c) === empreinte(C.t.carte));
    ok("nothing is left behind", !n(), n());
    C.t.flux.close();
  }
  {
    // the journal is broken and only looked at : the next opening still finds the map
    const l0 = await journal();
    await tue();
    await writeFile(J + ".bak", JSON.stringify({ ops: l0 }));
    await writeFile(J, "{ broken");
    await demarre();
    const j = await (await fetch("/api/carte/example/journal")).json();
    ok("a broken journal is said", /could not be read/.test(j.notice || ""), j.notice);
    await tue();
    await demarre();
    ok("opened twice without a gesture, nothing is gone", (await journal()).length === l0.length, l0.length);
    await tue();
    await writeFile(J, "{ broken");
    await writeFile(J + ".bak", "{ broken too");
    await demarre();
    const v = await (await fetch("/api/carte/example/journal")).json();
    ok(
      "both broken: the map still opens, and says it",
      v.ops?.length === 0 && /only the land/.test(v.notice || ""),
      v.error || v.notice,
    );
  }
} catch (e) {
  rates++;
  console.log(e);
} finally {
  await tue().catch(() => {});
  await rm(D, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  console.log(rates ? rates + " FAILED" : "all good");
  process.exit(rates ? 1 : 0);
}
