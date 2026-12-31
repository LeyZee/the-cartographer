// armees.test.mjs - where the lords start : the verdicts, the banner in the hand, the History, the journal.   node tests/armees.test.mjs [folder for the pictures] [map]
import { spawn } from "node:child_process";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, charge, exemple } from "../server/charger.mjs";
import { Carte, controles, depart, veille } from "../app/noyau.js";
import { attend, navigateur } from "./navigateur.mjs";
await exemple();
const IM = process.argv[2],
  M = process.argv[3] || "example",
  D = await mkdtemp(join(tmpdir(), "cartographe-armees-")),
  PORT = 4537,
  U = `http://127.0.0.1:${PORT}`;
await cp(join(ICI, "maps", M, "base"), join(D, M, "base"), { recursive: true });
let s,
  N,
  rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  lit = async (a) => (await fetch(`${U}/api/carte/${M}/${a}`)).json(),
  poste = (a, b) =>
    fetch(`${U}/api/carte/${M}/${a}`, {
      method: "POST",
      headers: { "x-cartographe": "1" },
      body: JSON.stringify(b),
    }).then((r) => r.json()),
  fait = (op) => poste("op", { by: "you", op });
const ouvre = async () => {
  s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
    stdio: ["ignore", "ignore", "inherit"],
  });
  for (let i = 0; i < 60; i++) {
    await attend(150);
    try {
      await fetch(U + "/api/ping");
      return;
    } catch {}
  }
};
try {
  const { sc, b } = await charge(M),
    c = new Carte(sc, b),
    mont = [...c.inst.values()].find(
      (i) => i.s === "mont" && !i.fixe && i.p[0] > 8 && i.p[0] < c.LX - 8 && i.p[2] > 8 && i.p[2] < c.LZ - 8,
    ),
    v = c.villes[0],
    n0 = c.armees.length;
  let bon = null;
  for (let x = 4; x < c.LX - 4 && !bon; x += 0.7)
    for (let z = 4; z < c.LZ - 4 && !bon; z += 0.7)
      if (
        Math.hypot(x - v.x, z - v.z) < 7 &&
        !c.armees.some((a) => Math.hypot(a.x - x, a.z - z) < 4) &&
        !depart(c, x, z).length
      )
        bon = [x, z];
  ok("there is good ground by the first town", !!bon, bon && c.hex(...bon).join(","));
  const w = depart(c, mont.p[0], mont.p[2]);
  ok("under a mountain is refused", w[0]?.level === 3, w.map((f) => f.why).join(" | "));
  ok("the edge of the map is refused", depart(c, 0.3, 20)[0]?.level === 3);
  ok(
    "inside the walls is told",
    depart(c, v.x, v.z).some((f) => /walls/.test(f.why)),
  );
  c.applique({ id: "a1", op: "army", name: "Test Knight", x: bon[0], z: bon[1] });
  ok("no warning on good ground", controles(c).armies.at(-1).level < 2, controles(c).armies.at(-1).why.join(" | "));
  c.applique({ id: "a2", op: "army", name: "Second Knight", x: bon[0] + 0.5, z: bon[1] });
  ok(
    "two on the same ground",
    controles(c).warnings.some((q) => q.type === "army" && /same ground/.test(q.text)),
  );
  c.annule();
  c.applique({
    id: "a3",
    op: "sculpt",
    mode: "raise",
    radius: 3,
    strength: 2,
    points: [
      [bon[0] + 1.6, bon[1]],
      [bon[0] + 1.6, bon[1]],
      [bon[0] + 1.6, bon[1]],
    ],
  });
  ok(
    "the brush says it spoils a start",
    /Test Knight would start/.test(veille(c, bon[0] + 1.6, bon[1], 3) || ""),
    veille(c, bon[0] + 1.6, bon[1], 3),
  );
  c.annule();
  c.annule();
  ok("undone", c.armees.length === n0);

  await ouvre();
  const r = await fait({ op: "army", name: "Test Knight", faction: "Test", x: bon[0], z: bon[1] });
  ok("placed through the server", !r.error, r.error || "");
  ok("not twice", !!(await fait({ op: "army", name: "test knight", x: bon[0], z: bon[1] })).error);
  ok("a wrong kind is refused", !!(await fait({ op: "army", name: "X", kind: "odd", x: 9, z: 9 })).error);
  ok("an unknown one cannot move", !!(await fait({ op: "army", target: "nobody", x: 9, z: 9 })).error);
  N = await navigateur(U + "/?map=" + M, 1600, 1000);
  await N.ev(`(document.querySelector("#guide").hidden=true,CARTOGRAPHE.va?.(${bon[0]},${bon[1]}),0)`);
  await attend(2500);
  const id = (await lit("etat")).armies.at(-1).id,
    lieu = () =>
      N.ev(
        `(()=>{const e=[...document.querySelectorAll(".e.armee")].find(e=>e.textContent.startsWith("Test Knight"));if(!e)return null;const r=e.querySelector("svg").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height*.6,e.dataset.v,e.querySelector("small").textContent]})()`,
      );
  let p = await lieu();
  ok("its banner is on the map", !!p, JSON.stringify(p));
  IM && (await N.photo(join(IM, "a1.png")));
  await N.clic(p[0], p[1]);
  await attend(400);
  ok(
    "a click tells its ground",
    /Test Knight/.test(await N.ev(`document.querySelector("#reglages").textContent`)),
    await N.ev(`document.querySelector("#reglages").textContent`),
  );
  IM && (await N.photo(join(IM, "a2.png")));
  // carried onto the rock, held there, let go
  const m = await N.ev(`CARTOGRAPHE.ecran?.(${mont.p[0]},${mont.p[2]})`),
    but = m && m[0] > 300 && m[0] < 1300 && m[1] > 120 && m[1] < 860 ? m : [p[0] + 140, p[1] - 60];
  await N.dit("Input.dispatchMouseEvent", { type: "mouseMoved", x: p[0], y: p[1], button: "none" });
  await N.dit("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: p[0],
    y: p[1],
    button: "left",
    buttons: 1,
    clickCount: 1,
  });
  const T = [];
  for (let i = 1; i <= 24; i++) {
    await N.dit("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: p[0] + ((but[0] - p[0]) * i) / 24,
      y: p[1] + ((but[1] - p[1]) * i) / 24,
      button: "left",
      buttons: 1,
    });
    await attend(25);
    T.push((await lieu())?.[3]);
  }
  const q = await lieu();
  ok("the verdict follows the hand", T.some(Boolean), q?.slice(2).join(" : "));
  IM && (await N.photo(join(IM, "a3.png")));
  await N.dit("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: but[0],
    y: but[1],
    button: "left",
    clickCount: 1,
  });
  await attend(700);
  const a = (await lit("etat")).armies.find((a) => a.id === id);
  ok(
    "it stays where it was let go",
    Math.hypot(a.x - bon[0], a.z - bon[1]) > 0.5,
    `${bon.map((v) => v.toFixed(1))} then ${a.x}, ${a.z}`,
  );
  ok("one gesture for one move", (await lit("journal")).ops.length === 2);
  await N.touche("z", "KeyZ", 2);
  let a2;
  for (let i = 0; i < 60; i++) {
    await attend(100);
    a2 = (await lit("etat")).armies.find((a) => a.id === id);
    if (Math.abs(a2.x - bon[0]) < 0.01) break;
  }
  ok("Ctrl+Z puts it back", Math.abs(a2.x - bon[0]) < 0.01);
  await N.touche("y", "KeyY");
  await attend(300);
  ok("Y hides the banners", !(await lieu()));
  await N.touche("y", "KeyY");
  await attend(300);
  p = await lieu();
  ok("Y shows them", !!p);
  await N.clic(p[0], p[1]);
  await attend(200);
  await N.touche("Delete", "Delete");
  {
    let la = true;
    for (let i = 0; i < 60 && la; i++) {
      await attend(100);
      la = (await lit("etat")).armies.some((a) => a.id === id);
    }
    ok("Del takes it away", !la);
  }
  await N.touche("z", "KeyZ", 2);
  await attend(400);
  await N.touche("b", "KeyB");
  await attend(300);
  IM && (await N.photo(join(IM, "a4.png")));
  ok(
    "B takes the tool",
    /army/i.test(await N.ev(`document.querySelector("#reglages").textContent`)),
    await N.ev(`document.querySelector("#reglages").textContent`),
  );
  ok("no error in the window", !N.erreurs.length, N.erreurs.join(" | "));
  const mot = (l) => l.ops.map((o) => o.op + (o.target || o.id)).join(" "),
    av = mot(await lit("journal")),
    attendFile = async () => {
      for (let i = 0; i < 100 && (await N.ev("CARTOGRAPHE.T.sorties.length")); i++) await attend(100);
    },
    disque = async () => mot(JSON.parse(await readFile(join(D, M, "journal.json"), "utf8")));
  await attendFile();
  const dAv = await disque();
  s.kill();
  await attend(500);
  const dAp = await disque();
  await ouvre();
  const e2 = await lit("etat"),
    ap = mot(await lit("journal"));
  ok(
    "it is there after a restart",
    e2.armies.some((a) => a.nom === "Test Knight"),
    av === ap ? "" : `| before the stop: ${av} | on the disk then: ${dAv} | after the stop: ${dAp} | reopened: ${ap}`,
  );
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await N?.ferme();
  s?.kill();
  await attend(400);
  await rm(D, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? rates + " failed" : "all good");
process.exit(rates ? 1 : 0);
