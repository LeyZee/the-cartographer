// nouvelle.test.mjs - an empty map begun from the window, then drawn on.     node tests/nouvelle.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple, charge } from "../server/charger.mjs";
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
    ["too small", { width: 20, height: 100 }, /at least 40/i],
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
  ok("no name, no map", !(await bouton("Begin")));
  {
    const met = (n, v) =>
        ev(
          `(()=>{const i=document.querySelector('#boite input[aria-label="${n}"]');i.value=${v};i.dispatchEvent(new Event("input"))})()`,
        ),
      lit = () =>
        ev(
          `[...document.querySelectorAll('#boite .mesures>input[type=number]')].slice(0,2).map(i=>+i.value).join("x")`,
        ),
      sous = () => ev(`document.querySelector("#boite .dessous").innerText`),
      nomme = (v) =>
        ev(
          `(()=>{const i=document.querySelector("#boite input[type=text]");i.value=${JSON.stringify(v)};i.dispatchEvent(new Event("input"))})()`,
        );
    await nomme("A Trial");
    await attend(400);
    await P("taille-1");
    ok("a small map says three plain things", (await ev(`document.querySelectorAll("#boite .faits dt").length`)) === 3);
    await bouton("Immortal Empires");
    await attend(300);
    ok("a click on a map takes its size", (await lit()) === "1440x970", await lit());
    await P("taille-2");
    await met("Hexes wide", 2600);
    await attend(200);
    const s1 = await sous();
    ok(
      "too wide : the reason, and no way to begin",
      /2,048 is the widest/.test(s1) &&
        /16,384/.test(s1) &&
        (await ev(
          `[...document.querySelectorAll("#boite .barre button")].find(b=>/Begin/.test(b.innerText)).disabled`,
        )),
      s1,
    );
    await P("taille-3");
    await bouton("Use the maximum");
    await attend(200);
    ok("one press takes the maximum", (await lit()) === "2048x970", await lit());
    await met("Hexes wide", 1601);
    await bouton("Use 1,600");
    ok("an odd width too", (await lit()) === "1600x970", await lit());
    const r = await ev(
      `(()=>{const a=document.querySelector("#boite .vous i").getBoundingClientRect(),b=document.querySelector("#boite .echelle").getBoundingClientRect();return [a.x+a.width/2,a.y+a.height/2,b.x+8,b.bottom-8,(b.width-16)/2048]})()`,
    );
    await glisse([
      [r[0], r[1]],
      [r[2] + 600 * r[4], r[3] - 500 * r[4]],
      [r[2] + 500 * r[4], r[3] - 400 * r[4]],
    ]);
    await attend(300);
    const [gl, gh] = (await lit()).split("x").map(Number);
    ok(
      "the red corner is dragged to a size",
      Math.abs(gl - 500) < 14 && Math.abs(gh - 400) < 14 && !(gl % 2),
      gl + " x " + gh,
    );
    await P("taille-4");
    ok("a drag that ends on a map does not take its size", gl !== 400 && gl !== 1108);
    await glisse([
      [r[2] + gl * r[4], r[3] - gh * r[4]],
      [r[2] + 2600 * r[4], r[3] - 2600 * r[4]],
    ]);
    await attend(200);
    ok("it cannot be dragged past the largest", (await lit()) === "2048x2047", await lit());
    const s2 = await sous();
    ok(
      "beyond every known map, a warning that does not forbid",
      /known to run/.test(s2) &&
        (await ev(
          `(()=>{const b=[...document.querySelectorAll("#boite .barre button")].find(b=>/Begin all the same/.test(b.innerText));return !!b&&!b.disabled})()`,
        )),
    );
    await P("taille-5");
    await met("Hexes wide", 100);
    await met("Hexes high", 75);
    await bouton("Island");
    await attend(300);
    ok(
      "the coast is shown before the map exists",
      await ev(
        `(()=>{const c=document.querySelector("#boite .commence canvas"),d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let m=0,n=0;for(let i=0;i<d.length;i+=16){n++;if(d[i+2]>d[i]+15)m++}window.__mer=m/n;return m/n>.25&&m/n<.85})()`,
      ),
      "sea " + (await ev("window.__mer.toFixed(2)")),
    );
  }
  await ev(
    `(()=>{const i=document.querySelector("#boite input[type=text]");i.value="Isle of Tests";i.dispatchEvent(new Event("input"))})()`,
  );
  await bouton("Island");
  await attend(300);
  await P("neuve-1");
  ok("it begins", await bouton("Begin"));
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
  {
    const { coteDe } = await import("../app/depart.js"),
      c = await charge("isle-of-tests", D),
      m = new Carte(c.sc, c.b),
      t = coteDe("isle-of-tests", 100, 75, "island"),
      T = m.C.T;
    let bon = 0,
      n = 0;
    for (let j = 0; j < T.h; j += 3)
      for (let i = 0; i < T.w; i += 3) {
        n++;
        bon += t(((i + 0.5) / T.w) * m.LX, m.LZ - ((j + 0.5) / T.h) * m.LZ) < 0 === (T.a[j * T.w + i] === m.cl.mer);
      }
    ok("the map has the very coast that was shown", bon === n, bon + " of " + n);
  }
  ok("a third to four fifths of it is sea", part > 0.33 && part < 0.8, (100 * part).toFixed(0) + " %");
  {
    // the ground is in patches, never in squares : where two neighbours differ, the change must not fall on a grid
    await poste("/api/nouvelle", { source: "new", name: "meadow", width: 100, height: 75, start: "land" });
    const g = await charge("meadow", D),
      m = new Carte(g.sc, g.b),
      S = m.C.S,
      pire = [8, 16, 32].map((p) => {
        const n = new Float64Array(p);
        for (let j = 0; j < S.h; j += 3)
          for (let i = 1; i < S.w; i++) if (S.a[j * S.w + i] !== S.a[j * S.w + i - 1]) n[i % p]++;
        return (Math.max(...n) * p) / n.reduce((q, r) => q + r, 1);
      }),
      sortes = new Set(S.a).size;
    ok(
      "a new meadow has patches and no squares",
      sortes > 3 && Math.max(...pire) < 1.5,
      sortes + " grounds, " + pire.map((v) => v.toFixed(2)).join(" "),
    );
  }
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
  {
    const q = await poste("/api/nouvelle", {
      source: "new",
      name: "shore",
      width: 100,
      height: 75,
      start: "land",
      coast: "sw",
    });
    ok("a land with the sea on two sides", q.ok, q.error || q.log);
    const g = await charge("shore", D),
      m = new Carte(g.sc, g.b),
      eau = (x, z) =>
        m.C.T.a[m.C.T.w * Math.floor((1 - z) * m.C.T.h * 0.9999) + Math.floor(x * m.C.T.w * 0.9999)] === m.cl.mer,
      part = (l) => l.filter(Boolean).length / l.length,
      S = Array.from({ length: 41 }, (_, i) => i / 40),
      o = part(S.map((z) => eau(0.01, z))),
      s = part(S.map((x) => eau(x, 0.01))),
      n = part(S.map((x) => eau(0.35 + 0.65 * x, 0.99))),
      e = part(S.map((z) => eau(0.99, 0.35 + 0.65 * z)));
    ok(
      "they are the two that were asked",
      o > 0.95 && s > 0.95 && !n && !e,
      [o, s, n, e].map((v) => v.toFixed(2)).join(" "),
    );
    const f = await poste("/api/nouvelle", { source: "new", name: "bad", width: 60, height: 60, coast: "up" });
    ok("another word is refused", /on which sides/.test(f.error || ""), f.error);
  }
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
