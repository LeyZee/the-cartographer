// node tests/retouches.test.mjs : the pictures an author brings for the game, without a window, through the server like an AI would, on a copy of the example
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { ICI, charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { dessine } from "../app/minicarte.js";
import { ecris, png, taille } from "../server/minicarte.mjs";
import { calque, change, lisPng, mets, pose } from "../server/retouches.mjs";
import { debout } from "./navigateur.mjs";
const D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = 4546,
  U = `http://127.0.0.1:${PORT}`;
let rates = 0,
  s = null;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok   " : "FAILED ", n, v ? "" : d);
  },
  loin = (a, b) => {
    let m = 0;
    for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
    return m;
  };
const dit = async (r, b) => {
    const q = await fetch(
      `${U}/api/carte/example/${r}`,
      b === undefined
        ? {}
        : {
            method: "POST",
            headers: { "x-cartographe": "1", "content-type": "application/json" },
            body: JSON.stringify(b),
          },
    );
    return q.json();
  },
  op = (o) => dit("op", { op: o, by: "AI" });
try {
  // reading a PNG
  const w = 37,
    h = 23,
    a = Uint8Array.from({ length: w * h * 4 }, (_, i) => (i * 7919) % 251);
  ok("what is written is read again", loin(lisPng(png(a, w, h)).a, a) === 0);
  for (const [n, b] of [
    ["a JPEG", Buffer.from("ffd8ffe000104a46494600010100000100010000ffdb004300080606070605080707070909080a0c", "hex")],
    ["a cut file", png(a, w, h).subarray(0, 60)],
    ["nothing", Buffer.alloc(0)],
  ]) {
    let e = "";
    try {
      lisPng(b);
    } catch (x) {
      e = x.message;
    }
    ok(`${n} is refused in words`, /PNG/.test(e), e);
  }
  {
    const u = { w, h, a: new Uint8Array(w * h * 4).fill(200) },
      p = mets(u, 11, 50);
    ok(
      "another size keeps the colour",
      p.w === 11 && p.h === 50 && loin(p.a, new Uint8Array(p.a.length).fill(200)) <= 1,
    );
  }
  {
    const A = a.map((v, i) => (i % 4 === 3 ? 255 : v)),
      B = A.map((v, i) => (i % 4 === 3 ? 255 : (v * 3 + i) % 256)),
      q = pose({ w, h, a: A }, calque({ w, h, a: A }, { w, h, a: B }));
    ok("a layer laid back gives the picture again", loin(q.a, B) <= 2, String(loin(q.a, B)));
    const C = A.slice();
    C.fill(0, 400, 402);
    ok("only what changed is kept", change({ w, h, a: A }, { w, h, a: C }).part < 0.005);
  }
  // the drawing takes it
  await mkdir(join(D, "example"));
  await cp(await exemple(), join(D, "example", "base"), { recursive: true });
  const { sc, b } = await charge("example", D),
    c = new Carte(sc, b);
  if (!c.regions.some((r) => !r.sea)) c.applique({ op: "regions", id: "g1", by: "you" });
  const [L, H] = taille(c, 480),
    nu = dessine(c, L, H);
  ok(
    "the strengths change the drawing, 1 does not",
    loin(nu, dessine(c, L, H, { forces: { woods: 1, mountains: 1, borders: 1 } })) === 0 &&
      loin(nu, dessine(c, L, H, { forces: { borders: 0 } })) > 20 &&
      loin(nu, dessine(c, L, H, { forces: { woods: 0 } })) > 5,
  );
  const tache = new Uint8Array(L * H * 4);
  for (let y = 10; y < 30; y++) for (let x = 40; x < 80; x++) tache.set([10, 200, 30, 255], (y * L + x) * 4);
  const avec = dessine(c, L, H, { dessus: { w: L, h: H, a: tache } }),
    en = (im, x, y) => [...im.subarray((y * L + x) * 4, (y * L + x) * 4 + 3)];
  ok(
    "a stroke lies over it, and nowhere else",
    en(avec, 60, 20).join() === "10,200,30" && en(avec, 120, 60).join() === en(nu, 120, 60).join(),
  );
  {
    const m = [0, c.LZ / 2, c.LX, c.LZ],
      q = dessine(c, L, H / 2, { cadre: m, dessus: { w: L, h: H, a: tache } });
    ok(
      "in the right place when only a part is drawn",
      [...q.subarray((20 * L + 60) * 4, (20 * L + 60) * 4 + 3)].join() === "10,200,30",
    );
  }
  // the whole road, through the server
  s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], {
    stdio: "ignore",
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
  });
  await debout(U);
  await op({ op: "regions" });
  const art = (use, how, path) => dit("art", { use, how, path }),
    F = join(D, "mine.png");
  await writeFile(F, png(new Uint8Array(60 * 60 * 4).fill(255), 60, 60));
  let r = await art("minimap", "whole", F);
  ok(
    "a picture of another shape is refused with the right size",
    /shape/.test(r.error || "") && /\d+ x \d+/.test(r.error),
    JSON.stringify(r),
  );
  r = await art("minimap", "whole", join(D, "nowhere.png"));
  ok("a missing one too", /not found/.test(r.error || ""));
  r = await art("menu", "whole", F);
  ok("and an unknown use", !!r.error);
  const l = await dit("layers", { use: "minimap" });
  ok(
    "the layers are saved with the map",
    l.files?.length === 5 && l.files.every((f) => existsSync(join(l.folder, f))),
    JSON.stringify(l),
  );
  const lu = async (n) => lisPng(await readFile(join(l.folder, n + ".png"))),
    P = await lu("1-paper-coasts-relief");
  let q = P;
  for (const n of ["2-woods", "3-mountains", "4-borders"]) q = pose(q, await lu(n));
  const plat = await lu("all-in-one");
  ok("one over the other, they give the drawing again", loin(q.a, plat.a) <= 3, String(loin(q.a, plat.a)));
  r = await art("minimap", "over", join(l.folder, "all-in-one.png"));
  ok("an untouched picture is told", /Nothing changed/.test(r.error || ""), JSON.stringify(r));
  const peint = (im, x0, y0, C) => {
      const a = Uint8Array.from(im.a);
      for (let y = y0; y < y0 + 60; y++) for (let x = x0; x < x0 + 90; x++) a.set([...C, 255], (y * im.w + x) * 4);
      return { ...im, a };
    },
    ecritPng = (im) => writeFile(F, png(im.a, im.w, im.h));
  await ecritPng(peint(plat, 200, 150, [20, 40, 220]));
  r = await art("minimap", "over", F);
  ok("painted flat, only the strokes are kept", r.ok && r.how === "over" && r.changed < 2, JSON.stringify(r));
  await op({ op: "campaign", art: { minimap: { image: r.image, how: r.how }, borders: 0.5 } });
  let e = await dit("etat");
  ok(
    "kept with the map",
    e.campaign.art?.minimap?.image === r.image && e.campaign.art.borders === 0.5 && !Object.keys(e.stale).length,
    JSON.stringify(e.campaign),
  );
  await dit("layers", { use: "minimap" });
  await ecritPng(peint(await lu("all-in-one"), 600, 400, [220, 40, 20]));
  const r2 = await art("minimap", "over", F),
    I = lisPng(await readFile(join(D, "example", "images", r2.image))),
    al = (x, y) => I.a[(y * I.w + x) * 4 + 3];
  ok(
    "a second time, the first strokes are not lost",
    al(240, 180) === 255 && al(640, 430) === 255 && al(400, 300) === 0,
    [al(240, 180), al(640, 430), al(400, 300)].join(),
  );
  // a whole picture grows old
  const g = await art("zoomed", "whole", join(l.folder, "all-in-one.png"));
  ok("a smaller picture is taken, and it is said", g.ok && /soft/.test(g.notes.join()), JSON.stringify(g));
  await op({ op: "campaign", art: { zoomed: { image: g.image, how: "whole" } } });
  e = await dit("etat");
  ok("it is up to date at first", !e.stale.zoomed && !!e.campaign.art.zoomed.seal);
  const S = await op({ op: "sculpt", mode: "raise", points: [[60, 40]], radius: 5, amount: 2 });
  e = await dit("etat");
  ok("a small hill does not count", !S.error && !e.stale.zoomed, S.error);
  const T_ = (await dit("etat")).towns[0],
    Z = await op({ op: "town", name: "Newborn", x: T_.x + 14, z: T_.z + 3 }),
    Q = await op({ op: "regions", all: true });
  e = await dit("etat");
  ok(
    "and told when the borders have changed",
    e.stale.zoomed?.includes("borders"),
    JSON.stringify([e.stale, Z.error, Q.error]),
  );
  ok("strokes never grow old", !e.stale.minimap);
  // what leaves for the game
  {
    const j = JSON.parse(await readFile(join(D, "example", "journal.json"), "utf8")),
      { sc, b } = await charge("example", D),
      c = new Carte(sc, b);
    for (const o of j.ops) c.applique(o);
    await ecris(c, join(D, "out"), join(D, "game"), [], join(D, "example", "images"));
    const m = lisPng(await readFile(join(D, "game", "parchment-minimap.png"))),
      k = (180 * m.w + 240) * 4;
    ok(
      "the game receives the strokes",
      Math.abs(m.a[k + 2] - 220) < 4 && m.a[k] < 30,
      [...m.a.subarray(k, k + 3)].join(),
    );
    let x = "";
    await ecris(c, join(D, "out"), null, [], join(D, "empty")).catch((q) => (x = q.message));
    ok("a lost picture is told by its name", /minimap|zoomed/.test(x), x);
  }
  await op({ op: "campaign", art: { minimap: null, zoomed: null, borders: null } });
  ok("back to the map", !(await dit("etat")).campaign.art);
  for (const [n, art] of [
    ["a strength out of bounds", { woods: 9 }],
    ["a picture that is not there", { minimap: { image: "0123456789abcdef.png", how: "over" } }],
    ["an odd word", { colour: 1 }],
  ])
    ok(`${n} is refused`, !!(await op({ op: "campaign", art })).error);
} catch (e) {
  rates++;
  console.log("FAILED ", e.stack);
} finally {
  s?.kill();
  await new Promise((r) => setTimeout(r, 400));
  await rm(D, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
