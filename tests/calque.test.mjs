// calque.test.mjs - the hand's layer over a new terrain : quiet when nothing moved, orange, red, found again, set aside, put back.   node tests/calque.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { cp, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { balaie } from "../server/fermer.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
await exemple();
const IM = process.argv[2],
  D = await mkdtemp(join(tmpdir(), "cartographe-calque-")),
  PORT = 4536,
  U = `http://127.0.0.1:${PORT}`,
  B = join(D, "example", "base");
await cp(join(ICI, "maps", "example", "base"), B, { recursive: true });
let s,
  N,
  rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  lit = async (a) => (await fetch(`${U}/api/carte/example/${a}`)).json(),
  poste = (a, b) =>
    fetch(`${U}/api/carte/example/${a}`, {
      method: "POST",
      headers: { "x-cartographe": "1" },
      body: JSON.stringify(b),
    }).then((r) => r.json()),
  fait = async (op) => (await poste("op", { by: "you", op })).id;
const ouvre = async () => {
    s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
      env: { ...process.env, CARTOGRAPHE_CARTES: D },
      stdio: ["ignore", "pipe", "inherit"],
    });
    for (let i = 0; i < 60; i++) {
      await attend(150);
      try {
        await fetch(U + "/api/ping");
        return;
      } catch {}
    }
  },
  clos = async () => {
    s.kill();
    await attend(500);
  };
/** another pass of the terrain scripts : f changes the base, the date changes, the one before stays beside until the new one has opened */
const passe = async (f, casse) => {
    await cp(B, join(D, "example", "base-avant"), { recursive: true });
    await cp(join(D, "example", "journal.json"), join(D, "example", "journal-avant.json"));
    const sc = JSON.parse(await readFile(join(B, "scene.json"), "utf8")),
      F = async (n, T) => {
        const q = await readFile(join(B, n));
        return new T(q.buffer.slice(q.byteOffset, q.byteOffset + q.byteLength));
      },
      H = await F("relief.bin", Float32Array),
      T = await F("classes.bin", Uint8Array);
    f(
      sc,
      (x, z, r, d) => {
        const [w, h] = sc.relief;
        for (let j = 0; j < h; j++)
          for (let i = 0; i < w; i++)
            if (Math.hypot(((i + 0.5) / w) * sc.u[0] - x, sc.u[1] * (1 - (j + 0.5) / h) - z) < r) H[j * w + i] += d;
      },
      (x, z, r, v) => {
        const w = sc.hex[0] * 4,
          h = sc.hex[1] * 4;
        for (let j = 0; j < h; j++)
          for (let i = 0; i < w; i++)
            if (Math.hypot(((i + 0.5) / w) * sc.u[0] - x, sc.u[1] * (1 - (j + 0.5) / h) - z) < r)
              T[j * w + i] = sc.classes[v];
      },
    );
    sc.cree = "pass " + Math.random();
    await writeFile(join(B, "relief.bin"), casse ? "nothing" : Buffer.from(H.buffer));
    await writeFile(join(B, "classes.bin"), Buffer.from(T.buffer));
    await writeFile(join(B, "scene.json"), casse ? "{" : JSON.stringify(sc));
  },
  parId = async () => Object.fromEntries((await lit("journal")).ops.map((o) => [o.id, o]));
try {
  await ouvre();
  const e = await lit("etat"),
    monts = JSON.parse(await readFile(join(B, "scene.json"), "utf8")).instances.filter(
      (i) => i.s === "mont" && !i.fixe && i.p[0] > 6 && i.p[0] < 72 && i.p[2] > 6 && i.p[2] < 62,
    ),
    M1 = monts[0],
    M2 = monts.at(-1);
  const calme = await fait({
      op: "sculpt",
      mode: "raise",
      radius: 2,
      strength: 0.3,
      points: [
        [20, 20],
        [21, 20],
      ],
    }),
    monte = await fait({
      op: "sculpt",
      mode: "raise",
      radius: 2,
      strength: 0.3,
      points: [
        [30, 20],
        [31, 20],
      ],
    }),
    plat = await fait({
      op: "sculpt",
      mode: "level",
      level: 1,
      radius: 2,
      strength: 0.4,
      points: [
        [40, 20],
        [41, 20],
      ],
    });
  const bois = await fait({ op: "forest", mode: "plant", natural: true, radius: 2, points: [[20, 60]] }),
    eau = await fait({
      op: "ground",
      texture: "snow",
      radius: 2.5,
      points: [
        [30, 60],
        [32, 60],
      ],
    }),
    bouge = await fait({ op: "move", target: M1.id, x: M1.p[0] + 0.5, z: M1.p[2] }),
    parti = await fait({ op: "move", target: M2.id, x: M2.p[0] + 2, z: M2.p[2] }),
    pris = await fait({ op: "landmark", name: "Old Oak", x: 45, z: 45 });
  let J = await parId();
  ok(
    "every gesture has its witness",
    [calme, monte, plat, bois, eau, bouge, parti, pris].every((i) => J[i]?.was),
    Object.keys(J).length + " gestures",
  );
  ok("nothing to settle on the same terrain", !Object.values(J).some((o) => o.alert));
  await clos();
  await ouvre();
  J = await parId();
  ok("opened again, still nothing", Object.keys(J).length === 8 && !Object.values(J).some((o) => o.alert));
  await clos();
  await passe((sc, H, T) => {
    H(30.5, 20, 6, 1.4);
    H(40.5, 20, 6, 0.9);
    T(20, 60, 3, "marais");
    T(31, 60, 0.16, "riviere");
    sc.instances = sc.instances.filter((i) => i.id !== M2.id);
    sc.instances.forEach((i, n) => {
      i.id = "b" + (n + 5000);
      if (i.p[0] === M1.p[0] && i.p[2] === M1.p[2]) i.p[0] += 0.2;
    });
    sc.adopte = [pris];
  });
  await ouvre();
  const j = await lit("journal");
  J = Object.fromEntries(j.ops.map((o) => [o.id, o]));
  ok("quiet where the land is the same", J[calme] && !J[calme].alert);
  ok("orange : a hill on higher ground", J[monte]?.alert?.level === 1, J[monte]?.alert?.why);
  ok("red : a level on higher ground", J[plat]?.alert?.level === 2, J[plat]?.alert?.why);
  ok("red : another kind of land", J[bois]?.alert?.level === 2, J[bois]?.alert?.why);
  ok("red : one cell of water", J[eau]?.alert?.level === 2 && /water/.test(J[eau].alert.why), J[eau]?.alert?.why);
  ok(
    "the moved rock is found under its new number",
    J[bouge]?.target.startsWith("b5"),
    `${M1.id} is now ${J[bouge]?.target}`,
  );
  const A = Object.fromEntries(j.aside.map((q) => [q.op.id, q]));
  ok("what is gone waits aside", !J[parti] && !!A[parti], A[parti]?.why);
  ok("what the scripts took over is not played twice", !J[pris] && !!A[pris]?.taken, A[pris]?.why);
  ok("the terrain before is let go", !existsSync(join(D, "example", "base-avant")));
  N = await navigateur(U + "/?map=example", 1600, 1000);
  await N.ev(`(document.querySelector("#guide").hidden=true,0)`);
  await attend(2500);
  const litiges = () => N.ev(`document.querySelectorAll(".litige").length`),
    clic = (t) =>
      N.ev(
        `(()=>{const b=[...document.querySelectorAll(".choix button")].find(b=>b.textContent===${JSON.stringify(t)});b?.click();return !!b})()`,
      );
  ok("the window lists them", (await litiges()) === 6, (await litiges()) + " lines");
  if (IM) await N.photo(join(IM, "calque.png"));
  const y0 = (await lit("point?x=40.5&z=20")).height;
  ok("redo is offered", await clic("Redo"));
  await attend(2500);
  await debout(U);
  J = await parId();
  const y1 = (await lit("point?x=40.5&z=20")).height;
  ok(
    "made again at the new height",
    !J[plat].alert && J[plat].level > 1.5 && y1 > y0 + 0.4,
    `level ${J[plat].level}, ground ${y0} then ${y1}`,
  );
  ok("the window follows", Math.abs((await N.ev(`CARTOGRAPHE.T.carte.haut(40.5,20)`)) - y1) < 0.02);
  await poste("regler", { id: monte, how: "keep" });
  await poste("regler", { id: bois, how: "aside" });
  await attend(500);
  J = await parId();
  ok("kept", J[monte] && !J[monte].alert);
  ok("set aside", !J[bois] && (await lit("journal")).aside.some((q) => q.op.id === bois));
  await poste("regler", { id: bois, how: "back" });
  J = await parId();
  ok("put back", !!J[bois] && !J[bois].alert && !(await lit("journal")).aside.some((q) => q.op.id === bois));
  await poste("regler", { id: eau, how: "keep" });
  await attend(700);
  ok("only what waits aside is left in the window", (await litiges()) === 2, (await litiges()) + " lines");
  ok("no error in the window", !N.erreurs.length, N.erreurs.join(" | "));
  await N.ferme();
  N = null;
  await clos();
  await ouvre();
  J = await parId();
  ok("settled for good", !Object.values(J).some((o) => o.alert));
  await clos();
  await passe((sc, H) => {
    for (const o of Object.values(J)) if (o.points) H(...o.points[0], 6, 1.7);
  });
  await ouvre();
  J = await parId();
  const la = Object.values(J).filter((o) => o.alert).length,
    no = await poste("regler", { id: "all", how: "aside" }),
    tt = await poste("regler", { id: "all", how: "keep" });
  J = await parId();
  ok(
    "all kept at once",
    la > 0 && /only be kept/.test(no.error) && tt.kept === la && !Object.values(J).some((o) => o.alert),
    la,
  );
  const n = Object.keys(J).length;
  await clos();
  await passe(() => {}, true);
  await ouvre();
  J = await parId();
  ok(
    "a broken terrain is refused, the one before comes back",
    Object.keys(J).length === n && !Object.values(J).some((o) => o.alert),
    n + " gestures",
  );
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await N?.ferme();
  s?.kill();
  await attend(400);
  await rm(D, { recursive: true, force: true }).catch(() => {});
  balaie?.();
}
console.log(rates ? rates + " failed" : "all good");
process.exit(rates ? 1 : 0);
