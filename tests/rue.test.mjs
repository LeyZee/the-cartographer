// rue.test.mjs - roads under the hand, with a real mouse, on a throwaway copy of a map.     node tests/rue.test.mjs [folder for the pictures] [map] [x] [z]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
const IM = process.argv[2],
  M = process.argv[3] || "example",
  X = +(process.argv[4] || 40.95),
  Z = +(process.argv[5] || 38.6),
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = 4534,
  U = `http://127.0.0.1:${PORT}`;
const ex = await exemple();
await mkdir(join(D, M));
await cp(M === "example" ? ex : join(ICI, "maps", M, "base"), join(D, M, "base"), { recursive: true });
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
  env: { ...process.env, CARTOGRAPHE_CARTES: D },
  stdio: "inherit",
});
let N,
  rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  der = async (f) => {
    for (let i = 0; i < 40; i++) {
      const o = (await (await fetch(`${U}/api/carte/${M}/journal`)).json()).ops.at(-1);
      if (o?.op === f) return o;
      await attend(120);
    }
    return {};
  };
try {
  await debout(U);
  N = await navigateur(U + "/?map=" + M);
  const { ev, clic, glisse, touche, photo, dit } = N,
    C = "CARTOGRAPHE",
    P = (n) => IM && photo(join(IM, n + ".png")),
    ici = async (x, z) =>
      ev(
        `(()=>{const c=${C},p=c.R.projette(c.V.cam,${x},c.T.carte.haut(${x},${z}),${z}),r=document.querySelector("#toile").getBoundingClientRect();return [r.left+p[0]*r.width,r.top+p[1]*r.height]})()`,
      ),
    fiche = () => ev(`document.querySelector("#reglages").innerText.replace(/\\n+/g," | ")`);
  await ev(`Object.assign(${C}.but,{x:${X},z:${Z},cap:0,l:16,t:.85})`);
  await attend(900);
  const p = await ici(X, Z);
  await clic(...p);
  await attend(250);
  const f = await fiche();
  ok("a click picks the road", /Wipe off this stretch/.test(f), f);
  await P("rue-1");
  const m = (type, x, y, b = 1) =>
    dit("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: b, clickCount: 1 });
  await m("mousePressed", ...p);
  for (let i = 1; i <= 14; i++) {
    await m("mouseMoved", p[0] + i * 13, p[1] - i * 2);
    await attend(16);
  }
  const ms = await ev(
    `(()=>{const t=performance.now();for(let i=0;i<5;i++)document.querySelector("#toile").dispatchEvent(new PointerEvent("pointermove",{clientX:${p[0] + 182},clientY:${p[1] - 28},pointerId:1}));return (performance.now()-t)/5})()`,
  );
  await attend(150);
  await P("rue-2");
  await m("mouseReleased", p[0] + 182, p[1] - 28, 0);
  const r = await der("reroute");
  ok("pulled, it goes another way", r.op === "reroute", `${r.points?.length} places, ${ms.toFixed(1)} ms a move`);
  await attend(500);
  ok(
    "it says how",
    /now goes this way/.test(await ev(`document.querySelector("#dit").textContent`)),
    await ev(`document.querySelector("#dit").textContent`),
  );
  await P("rue-3");
  ok("it stays picked", /Wipe off this stretch/.test(await fiche()));
  await touche("Delete", "Delete");
  ok("Del wipes the stretch off", (await der("unroad")).stretch === true);
  await attend(300);
  await P("rue-4");
  await touche("z", "KeyZ", 2);
  await attend(300);
  await touche("z", "KeyZ", 2);
  await attend(300);
  await touche("Escape", "Escape");
  await ev(`[...document.querySelectorAll(".o")].find(b=>/road/i.test(b.getAttribute("aria-label"))).click()`);
  await attend(150);
  await ev(`document.querySelector('#reglages [aria-label="Wipe off"]').click()`);
  await attend(200);
  ok(
    "the eraser has its size",
    await ev(
      `!!document.querySelector("#reglages [data-k=radius]") && !document.querySelector("#reglages [data-k=width]")`,
    ),
  );
  const q = await ici(X, Z);
  await glisse([
    [q[0] - 60, q[1]],
    [q[0] + 60, q[1]],
  ]);
  const o = await der("unroad");
  ok("the brush wipes a road off", o.op === "unroad" && !o.stretch);
  for (let i = 0; i < 40; i++) {
    await attend(200);
    if (await ev(`/stops here/.test(document.querySelector("#dit").textContent)`)) break;
  }
  ok(
    "it warns of a road that stops",
    /stops here/.test(await ev(`document.querySelector("#dit").textContent`)),
    await ev(`document.querySelector("#dit").textContent`),
  );
  await P("rue-5");
  const n = o.id;
  await glisse([
    [q[0] + 200, q[1] - 200],
    [q[0] + 240, q[1] - 200],
  ]);
  await attend(300);
  ok("nothing to wipe, no gesture", (await der("unroad")).id === n);
  ok("no error in the page", !N.erreurs.length, N.erreurs.join("\n"));
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await N?.ferme();
  s.kill();
  await attend(300);
  await rm(D, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
