// node tests/sheets.test.mjs [folder for the pictures, or -] : in every size of window, every control of every tool can be reached by the pointer. On a copy of the example
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
import { balaie } from "../server/fermer.mjs";
const IM = process.argv[2] === "-" ? "" : process.argv[2],
  PORT = 4561,
  U = `http://127.0.0.1:${PORT}`,
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  J = JSON.stringify;
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
  stdio: "ignore",
  env: { ...process.env, CARTOGRAPHE_CARTES: D },
});
let N,
  rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok   " : "FAILED ", n, v ? "" : d);
};
/** the controls of the sheet that no scroll brings under the pointer */
const PERDUS = `(()=>{const S=document.querySelector("#reglages"),o=[];let n=0;
for(const e of S.querySelectorAll("button,input,select,[role=slider]")){const r0=e.getBoundingClientRect();if(!r0.width||!r0.height||getComputedStyle(e).visibility==="hidden"||e.closest("[hidden]")||e.matches(":disabled"))continue;
n++;e.scrollIntoView({block:"nearest",inline:"nearest"});const r=e.getBoundingClientRect(),q=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
if(!q||!(e.contains(q)||q.contains(e)||q.closest("label,.reg,.champ")?.contains(e))||r.bottom>innerHeight+1||r.right>innerWidth+1)o.push((e.getAttribute("aria-label")||e.title||e.textContent||e.tagName).slice(0,40))}
S.scrollTop=0;const b=document.querySelector("#panneau"),page=document.querySelector("#page");return{n,o,clipped:b.scrollHeight>b.clientHeight+1&&b.scrollHeight-b.clientHeight,page:page.offsetParent?Math.round(page.getBoundingClientRect().height):null}})()`;
try {
  await debout(U);
  for (const [w, h] of [
    [1600, 940],
    [1366, 768],
    [1024, 640],
  ]) {
    N = await navigateur(`${U}/?map=example`, w, h);
    const { ev, photo } = N,
      vois = async (n) => {
        await attend(150);
        const r = await ev(PERDUS);
        ok(
          `${w} x ${h}, ${n}: ${r.n} controls in reach`,
          !r.o.length && !r.clipped && (r.page === null || r.page > (h < 761 ? 50 : 120)),
          J(r),
        );
        if (IM) await photo(join(IM, `${w}-${n.replace(/\W+/g, "-")}.png`));
      },
      presse = (q, m) => ev(`[...document.querySelectorAll(${J(q)})].find(b=>b.textContent.trim()===${J(m)})?.click()`);
    await ev(`document.querySelector("#guide button")?.click()`);
    const T = await ev(`document.querySelectorAll("#outils button").length`);
    for (const q of [h, h + 20, h - 20]) {
      await N.dit("Emulation.setDeviceMetricsOverride", { width: w, height: q, deviceScaleFactor: 1, mobile: false });
      await attend(300);
      ok(
        `${w} x ${q}, all ${T} tools in sight`,
        await ev(
          `document.querySelector("#outils").getBoundingClientRect().bottom>=[...document.querySelectorAll("#outils button")].at(-1).getBoundingClientRect().bottom`,
        ),
      );
    }
    await N.dit("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    for (let i = 0; i < T; i++) {
      const n = await ev(
        `(()=>{const b=document.querySelectorAll("#outils button")[${i}];b.click();return document.querySelector("#reglages h2").textContent.trim()})()`,
      );
      await vois(n);
      if (n === "Light") {
        await presse("#reglages .portee button", "Whole map");
        for (const m of ["Lights", "Workshop", "Mix two"]) {
          await presse("#reglages .onglets3 button", m);
          await vois("Light, " + m);
          if (m === "Workshop")
            for (const k of await ev(`[...document.querySelectorAll("#reglages .idees button")].map(b=>b.dataset.i)`)) {
              await ev(`document.querySelector("#reglages .idees [data-i=${k}]").click()`);
              await vois("Workshop, " + k);
            }
        }
        await ev(`document.querySelector("#reglages").scrollTop=1e4`);
        const a = await ev(`document.querySelector("#reglages").scrollTop`);
        await ev(`[...document.querySelectorAll("#reglages .ciels button")].at(-1).click()`);
        await attend(300);
        const b = await ev(`document.querySelector("#reglages").scrollTop`);
        ok(`${w} x ${h}, the sheet stays where it was after a choice`, Math.abs(a - b) < 3, `${a} -> ${b}`);
      }
      if (n === "Claim") {
        await ev(`(()=>{const c=CARTOGRAPHE;c.tient?.(1)})()`);
      }
    }
    ok(`${w} x ${h}, no error in the window`, !N.erreurs.length, J(N.erreurs.slice(0, 3)));
    await N.ferme();
    N = null;
  }
} catch (e) {
  rates++;
  console.log(e);
} finally {
  await N?.ferme();
  s.kill();
  balaie?.();
}
console.log(rates ? rates + " FAILED" : "all good");
process.exitCode = rates ? 1 : 0;
