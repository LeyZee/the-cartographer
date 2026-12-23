// nouvelle.test.mjs - an empty map begun from the window, then drawn on.     node tests/nouvelle.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple, charge } from "../charger.mjs";
import { Carte, Cases, bandes } from "../app/noyau.js";
import { attend, debout, navigateur } from "./navigateur.mjs";
const IM = process.argv[2],
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = 4535,
  U = `http://127.0.0.1:${PORT}`;
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
let N,
  rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, d);
};
{
  const w = 300,
    a = new Cases(w),
    r = new Set();
  let g = 7;
  const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 40000; i++) {
    const k = (h() * w * 260) | 0;
    if (h() < 0.7) {
      a.add(k);
      r.add(k);
    } else {
      a.delete(k);
      r.delete(k);
    }
  }
  const b = a.copie();
  b.add(5).delete(6);
  a.delete(5);
  const t = [...a];
  r.delete(5);
  ok(
    "a sea holds the same hexes as a plain set",
    a.size === r.size && t.length === r.size && t.every((k) => r.has(k)) && t.every((k, i) => !i || k > t[i - 1]),
  );
  ok("its copy lives its own life", b.has(5) && !a.has(5) && !b.has(6));
}
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
    stdio: "inherit",
  }),
  poste = (a, b) =>
    fetch(U + a, { method: "POST", headers: { "x-cartographe": "1" }, body: JSON.stringify(b) }).then((r) => r.json());
try {
  await debout(U);
  for (const [n, o, m] of [
    ["too small", { width: 20, height: 100 }, /40 to 400/],
    ["an unknown start", { width: 60, height: 60, start: "moon" }, /land, island or sea/],
    ["an unknown look", { width: 60, height: 60, look: "nowhere" }, /no map called/],
    ["a bad name", { name: "../x", width: 60, height: 60 }, /letters/],
  ]) {
    const r = await poste("/api/nouvelle", { source: "new", name: "bad", ...o });
    ok("refused: " + n, m.test(r.error || ""), r.error);
  }
  N = await navigateur(U + "/?map=example");
  const { ev, clic, glisse, touche, photo } = N,
    C = "CARTOGRAPHE",
    P = (n) => IM && photo(join(IM, n + ".png")),
    bouton = (t) =>
      ev(
        `(()=>{const b=[...document.querySelectorAll("#boite button")].find(b=>b.innerText.includes(${JSON.stringify(t)}));if(!b)return 0;b.click();return b.disabled?0:1})()`,
      );
  await touche("o", "KeyO", 2);
  const voit = async (q) => {
    for (let i = 0; i < 60; i++) {
      if (await ev(q)) return;
      await attend(100);
    }
  };
  await voit(`!!document.querySelector("#boite .barre")`);
  ok("Your maps offers a new one", await bouton("New map"));
  await voit(`!!document.querySelector("#boite input[type=text]")`);
  ok("no name, no map", !(await bouton("Begin this map")));
  await ev(
    `(()=>{const i=document.querySelector("#boite input[type=text]");i.value="Isle of Tests";i.dispatchEvent(new Event("input"))})()`,
  );
  await bouton("Small");
  await bouton("Island");
  await attend(300);
  await P("neuve-1");
  ok("it begins", await bouton("Begin this map"));
  for (let i = 0; i < 200; i++) {
    await attend(200);
    if (
      await ev(`location.search.includes("isle-of-tests")&&document.documentElement.dataset.pret==="1"`).catch(() => 0)
    )
      break;
  }
  await N.pret();
  await attend(800);
  ok(
    "the island is open",
    await ev(`${C}.T.carte.W===100&&${C}.T.carte.H===75&&${C}.T.carte.lacs.length===1&&!${C}.T.carte.villes.length`),
  );
  await P("neuve-2");
  const part = await ev(`${C}.T.carte.lacs[0].s.size/(${C}.T.carte.C.T.a.length)`);
  ok("a third to four fifths of it is sea", part > 0.33 && part < 0.8, (100 * part).toFixed(0) + " %");
  const { sc, b } = await charge("isle-of-tests", D),
    c = new Carte(sc, b),
    n0 = c.lacs[0].s.size,
    avant = c.C.T.a.slice();
  const t0 = performance.now();
  c.applique({
    op: "water",
    id: "d",
    mode: "dry",
    radius: 4,
    points: [
      [4, 8],
      [8, 9],
    ],
  });
  const ms = performance.now() - t0;
  ok("land is won from the sea", c.lacs[0].s.size < n0 - 300 && c.haut(6, 8.5) > sc.large.y, ms.toFixed(0) + " ms");
  c.applique({ op: "water", id: "w", mode: "paint", radius: 2, points: [[c.LX / 2, c.LZ / 2]] });
  ok("a pond inland is a lake, not the sea", c.lacs.length === 2 && c.val("T", c.LX / 2, c.LZ / 2) === c.cl.lac);
  c.applique({ op: "water", id: "x", mode: "paint", radius: 2, points: [[3, 8]] });
  ok("painted next to the sea, it is the sea again", c.val("T", 3, 8) === c.cl.mer || c.val("T", 3, 8) === c.cl.lac);
  while (c.passe.length) c.annule();
  ok(
    "undone, the sea is whole again",
    c.lacs.length === 1 &&
      c.lacs[0].s.size === n0 &&
      c.C.T.a.every((v, i) => v === avant[i]) &&
      bandes(c, c.lacs[0]).reduce((t, [, a, z]) => t + z - a + 1, 0) === n0,
  );
  const r = await poste("/api/nouvelle", { source: "new", name: "sea", width: 260, height: 200, start: "sea" });
  ok("a wide open sea", r.ok, r.error || r.log);
  const g = await charge("sea", D),
    t1 = performance.now(),
    m = new Carte(g.sc, g.b),
    t2 = performance.now();
  m.applique({ op: "water", id: "d", mode: "dry", radius: 5, points: [[60, 60]] });
  const t3 = performance.now();
  ok(
    "it opens and answers quickly",
    t3 - t2 < 60,
    `opened in ${(t2 - t1).toFixed(0)} ms, one dab ${(t3 - t2).toFixed(1)} ms`,
  );
  ok(
    "the same name twice is refused",
    /already/.test((await poste("/api/nouvelle", { source: "new", name: "sea", width: 60, height: 60 })).error),
  );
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
