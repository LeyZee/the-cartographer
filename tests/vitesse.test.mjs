// vitesse.test.mjs - how fast the window answers : travelling, painting, and what follows a stroke. Works on a throwaway copy of each map.
// node tests/vitesse.test.mjs [map ...] [--json file]      Frame times include the graphics card (the last pixel is read back).
import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { balaie } from "../server/fermer.mjs";
import { attend, navigateur } from "./navigateur.mjs";
const A = process.argv.slice(2),
  j = A.indexOf("--json"),
  sortie = j >= 0 ? A.splice(j, 2)[1] : null,
  cartes = A.length ? A : ["example"],
  OU = process.env.CARTOGRAPHE_CARTES || join(ICI, "maps"),
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = 4536;
let rates = 0;
const bilan = {};
const BUT = { travel: 16.7, paint: 33, release: 50, block: 50 }; // ms : 60 frames a second, and a brush that answers under 50 ms with the wait for the screen
for (const n of cartes) {
  await mkdir(join(D, n));
  await cp(n === "example" ? await exemple() : join(OU, n, "base"), join(D, n, "base"), { recursive: true });
  if (existsSync(join(OU, n, "source"))) await cp(join(OU, n, "source"), join(D, n, "source"), { recursive: true });
}
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
  env: { ...process.env, CARTOGRAPHE_CARTES: D },
  stdio: "inherit",
});
const memoire = (serveur, profil) => {
  try {
    const l = JSON.parse(
        execFileSync(
          "powershell",
          [
            "-NoProfile",
            "-Command",
            "Get-CimInstance Win32_Process -Filter \"Name='msedge.exe' or Name='chrome.exe' or ProcessId=" +
              serveur +
              '" | Select-Object ProcessId,CommandLine,WorkingSetSize | ConvertTo-Json -Compress',
          ],
          { encoding: "utf8", maxBuffer: 1 << 26 },
        ),
      ),
      m = (f) => Math.round(l.filter(f).reduce((a, p) => a + p.WorkingSetSize, 0) / 1048576);
    return `server ${m((p) => p.ProcessId === serveur)} MB, window ${m((p) => p.CommandLine?.includes(profil))} MB`;
  } catch {
    return "not measured";
  }
};
const PAGE = `
const C = CARTOGRAPHE, gl = C.R.gl, px = new Uint8Array(4), toile = document.querySelector("#toile"), attend = m => new Promise(r => setTimeout(r, m));
const stat = l => { l = [...l].sort((a, b) => a - b); return { median: +l[l.length >> 1].toFixed(1), p95: +l[Math.min(l.length - 1, l.length * .95 | 0)].toFixed(1), worst: +l.at(-1).toFixed(1) } };
const trame = () => { C.trame(performance.now()); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) };
const bouge = (x, y) => toile.dispatchEvent(new PointerEvent("pointermove", { clientX: x, clientY: y, bubbles: true }));
const temps = f => { const t = performance.now(); f(); return performance.now() - t };
globalThis.B = { stat, trame, bouge, temps, attend };`;
try {
  await attend(900);
  for (const n of cartes) {
    const t0 = performance.now(),
      N = await navigateur(`http://127.0.0.1:${PORT}/?map=${n}`);
    try {
      const { ev, dit } = N,
        b = (bilan[n] = { open: Math.round(performance.now() - t0) }),
        souris = (type, x, y) =>
          dit("Input.dispatchMouseEvent", {
            type,
            x,
            y,
            button: "left",
            buttons: type === "mouseReleased" ? 0 : 1,
            clickCount: 1,
          });
      await ev(PAGE);
      await attend(2500);
      b.card = await ev("CARTOGRAPHE.R.carte");
      b.size = await ev("document.querySelector('#toile').width+'x'+document.querySelector('#toile').height");
      const [cx, cz, L] = await ev("(()=>{const K=CARTOGRAPHE.T.carte;return [K.LX/2,K.LZ/2,K.LX]})()");
      // travelling, from close to the whole map
      for (const [vue, l, t] of [
        ["near", 24, 0.6],
        ["middle", 60, 0.85],
        ["far", L * 0.75, 1.1],
      ]) {
        await ev(`Object.assign(CARTOGRAPHE.but,{x:${cx},z:${cz},l:${l},t:${t},cap:0})`);
        await attend(900);
        b["travel " + vue] = await ev(
          `(()=>{const l=[];for(let i=0;i<90;i++){CARTOGRAPHE.but.x=${cx}+${l * 0.3}*Math.sin(i/14);CARTOGRAPHE.but.cap=i;l.push(B.temps(B.trame))}return B.stat(l.slice(5))})()`,
        );
        b["screen " + vue] = await ev(
          `await new Promise(r=>{const l=[];let p=0,i=0;const f=t=>{if(p)l.push(t-p);p=t;CARTOGRAPHE.but.x=${cx}+${l * 0.3}*Math.sin(i/14);CARTOGRAPHE.but.cap=i;i++<100?requestAnimationFrame(f):r({fps:Math.round(1000*l.length/l.reduce((a,b)=>a+b)),...B.stat(l)})};requestAnimationFrame(f)})`,
        );
      }
      await ev(
        `Object.assign(CARTOGRAPHE.but,{x:${cx},z:${cz},l:${(await ev("!!CARTOGRAPHE.T.carte.sc.royaume")) ? 160 : 42},t:.85,cap:0})`,
      );
      await attend(900);
      // painting : the press is a real one, then 80 moves of the pointer, each followed by its picture
      for (const [nom, outil, v] of [
        ["raise", "sculpt", { mode: "raise", radius: 6 }],
        ["smooth", "sculpt", { mode: "smooth", radius: 6 }],
        ["trees", "forest", { mode: "plant", radius: 4 }],
        ["ground", "ground", { radius: 4 }],
        ["tint", "tint", { mode: "land", radius: 8 }],
        ["bulldozer", "bulldoze", { radius: 5 }],
      ]) {
        await ev(
          `(()=>{const o=CARTOGRAPHE.OUTILS.find(o=>o.id==="${outil}");Object.assign(CARTOGRAPHE.val["${outil}"],${JSON.stringify(v)});CARTOGRAPHE.choisitOutil(o)})()`,
        );
        await attend(400);
        await souris("mouseMoved", 700, 500);
        await souris("mousePressed", 700, 500);
        await attend(60);
        b[nom] = await ev(
          `(()=>{const l=[];for(let i=0;i<80;i++)l.push(B.temps(()=>{B.bouge(700+i*4,500+60*Math.sin(i/9));B.trame()}));return B.stat(l)})()`,
        );
        await ev(
          `(globalThis.LT=[],globalThis.PO?.disconnect(),globalThis.PO=new PerformanceObserver(l=>{for(const e of l.getEntries())LT.push(e.duration)}),PO.observe({entryTypes:["longtask"]}),0)`,
        );
        await ev(
          `(()=>{const c=document.querySelector("#toile");globalThis.REL=0;c.addEventListener("pointerup",()=>{globalThis.REL=performance.now()},{capture:true,once:true});addEventListener("pointerup",()=>{globalThis.REL=performance.now()-REL},{once:true})})()`,
        );
        const pts = await ev(`CARTOGRAPHE.T.carte.rec?.op.points.length || 0`);
        if (pts < 10) {
          rates++;
          console.log("FAILED the brush did not follow the hand:", nom, pts, "points");
        }
        await souris("mouseReleased", 1016, 500);
        await attend(3200);
        b[nom + " release"] = +(await ev("REL")).toFixed(1);
        b[nom + " longest block after"] = await ev("Math.round(Math.max(0,...LT))");
      }
      b.undo = await ev(
        "await new Promise(async r=>{const c=CARTOGRAPHE.T.carte,n=c.passe.length,t=performance.now();CARTOGRAPHE.T.annule();while(c.passe.length===n&&performance.now()-t<20000)await new Promise(q=>setTimeout(q,5));B.trame();r(Math.round(performance.now()-t))})",
      );
      await attend(1500);
      b.save = await ev(
        "await new Promise(async r=>{const t=performance.now();CARTOGRAPHE.T.fait({op:'sculpt',mode:'raise',radius:2,points:[[" +
          (cx + 3) +
          "," +
          cz +
          "]]});while(CARTOGRAPHE.T.attente.length&&performance.now()-t<20000)await new Promise(q=>setTimeout(q,5));r(Math.round(performance.now()-t))})",
      );
      b.memory = await memoire(s.pid, N.profil);
      console.log(`\n${n}, ${b.size}, ${b.card}`);
      for (const [k, v] of Object.entries(b))
        if (!["card", "size"].includes(k))
          console.log(
            "  ",
            k.padEnd(28),
            typeof v === "object"
              ? (v.fps ? `${v.fps} frames a second, ` : "") + `median ${v.median} ms, 95% ${v.p95}, worst ${v.worst}`
              : k === "memory"
                ? v
                : v + " ms",
          );
      const juge = (k, v, m) => {
        if (v > m) {
          rates++;
          console.log("SLOW  ", k, v, "ms, wanted under", m);
        }
      };
      for (const [k, v] of Object.entries(b))
        if (k.startsWith("travel")) juge(k, v.p95, BUT.travel);
        else if (["raise", "smooth", "trees", "ground", "tint", "bulldozer"].includes(k)) juge(k, v.p95, BUT.paint);
        else if (k.endsWith("release")) juge(k, v, BUT.release);
        else if (k.endsWith("after")) juge(k, v, BUT.block);
      if (N.erreurs.length) {
        rates++;
        console.log(N.erreurs);
      }
    } finally {
      await N.ferme();
    }
  }
  if (sortie) await writeFile(sortie, JSON.stringify(bilan, null, 1));
} finally {
  s.kill();
  await attend(300);
  balaie();
  await rm(D, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? `\n${rates} too slow` : "\nall fast");
process.exitCode = rates ? 1 : 0;
