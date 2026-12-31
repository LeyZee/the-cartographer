// reparer.test.mjs - "Fix all" : one press mends a whole pile of warnings, in one gesture, and one Ctrl+Z takes it back.     node tests/reparer.test.mjs [picture before] [picture after]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
const D = await mkdtemp(join(tmpdir(), "cartographe-reparer-")),
  PORT = 4554,
  U = `http://127.0.0.1:${PORT}`;
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
let N,
  rates = 0;
const ok = (t, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", t, d);
  },
  s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
    stdio: "inherit",
  });
try {
  await debout(U);
  const lit = async (a) => (await fetch(`${U}/api/carte/example/${a}`)).json(),
    durs = async () => (await lit("controles")).warnings.filter((w) => w.type === "hard_edge").length,
    d0 = await durs();
  // rock laid straight on the meadow, with no soft edge, wherever it makes one more hard border
  for (let z = 12, n = 0; z < 70 && n < 4; z += 7)
    for (let x = 12; x < 80 && n < 4; x += 7) {
      const r = await fetch(`${U}/api/carte/example/op`, {
        method: "POST",
        headers: { "x-cartographe": "1" },
        body: JSON.stringify({
          by: "AI",
          op: {
            op: "ground",
            mode: "paint",
            texture: "scree_mountain",
            strength: 1,
            edge: 0,
            exact: true,
            radius: 2.4,
            points: [
              [x, z],
              [x + 1, z],
            ],
          },
        }),
      }).then((r) => r.json());
      if (!r.ok) continue;
      if ((await durs()) > d0 + n) n++;
      else
        await fetch(`${U}/api/carte/example/annuler`, {
          method: "POST",
          headers: { "x-cartographe": "1" },
          body: '{"by":"AI"}',
        });
    }
  const avant = await durs();
  ok("hard borders to mend", avant > 1, avant);
  N = await navigateur(U + "/?map=example", 1920, 1080);
  const { ev, clic, touche, photo } = N;
  await attend(1500);
  await ev(
    `(()=>{const g=document.querySelector("#guide");if(g)g.hidden=true;document.querySelector("#onglets [data-k=alertes]").click()})()`,
  );
  for (let i = 0; i < 20; i++) {
    await attend(300);
    if (await ev(`!document.querySelector("#page").getAnimations().length&&!!document.querySelector(".tout button")`))
      break;
  }
  const B = `[...document.querySelectorAll(".tout button")].find(b=>/^Fix all/.test(b.innerText))`,
    r = await ev(
      `(()=>{const b=${B};if(!b)return null;b.scrollIntoView({block:"nearest"});const r=b.getBoundingClientRect(),c=getComputedStyle(b),f=[...document.querySelectorAll(".choix button")].find(b=>b.innerText==="Fix it"),g=f&&getComputedStyle(f);return{x:r.left+r.width/2,y:r.top+r.height/2,t:b.innerText,h:r.height,bord:c.borderTopWidth,meme:!g||g.borderTopWidth===c.borderTopWidth&&g.backgroundColor===c.backgroundColor&&g.fontSize===c.fontSize}})()`,
    );
  ok("the button is there and says how many", r && r.t === `Fix all ${avant}`, JSON.stringify(r));
  ok("it looks like a button", r && parseFloat(r.bord) > 0 && r.h >= 22 && r.meme);
  const PH = process.argv[2] && process.argv[2] !== "-" ? process.argv[2] : null;
  if (PH) await photo(PH + "/repair-1.png");
  const passe = () => ev(`CARTOGRAPHE.T.carte.passe.length`),
    p = await passe();
  await clic(r.x, r.y);
  for (let i = 0; i < 60 && ((await passe()) === p || (await ev(`CARTOGRAPHE.T.attente.length`))); i++)
    await attend(150);
  await attend(900);
  ok("one gesture for the whole pile", (await passe()) === p + 1, `${p} then ${await passe()}`);
  const apres = await durs();
  ok("the borders are mended", apres <= d0, `${avant} then ${apres}`);
  if (PH) await photo(PH + "/repair-2.png");
  await touche("z", "KeyZ", 2);
  for (let i = 0; i < 40 && (await passe()) !== p; i++) await attend(150);
  await attend(700);
  ok("one Ctrl+Z takes it all back", (await durs()) === avant, await durs());
  ok("no error in the window", !N.erreurs.length, N.erreurs.join("\n").slice(0, 300));
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await N?.ferme();
  s.kill();
  await attend(500);
  await rm(D, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? rates + " failed" : "all good");
process.exit(rates ? 1 : 0);
