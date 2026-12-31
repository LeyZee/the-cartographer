// ouvrir.test.mjs - a project of CAIME and Terry, made here from nothing, opened as a copy.     node tests/ouvrir.test.mjs [folder for the pictures]
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { litHex, litTif, pose } from "../server/projet.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
const IM = process.argv[2],
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  P = await mkdtemp(join(tmpdir(), "cartographe-projet-")),
  PORT = 4538,
  U = `http://127.0.0.1:${PORT}`,
  W = 80,
  H = 60;
let N,
  rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, d);
};
// ---- the project : a coast in the west, mountains in the north-east, a river, a road between two towns
const VOIS = [
    [
      [0, 1],
      [1, 0],
      [1, -1],
      [0, -1],
      [-1, -1],
      [-1, 0],
    ],
    [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
      [-1, 1],
    ],
  ],
  K = (c, r) => r * W + c,
  i32 = (v) => {
    const b = Buffer.alloc(4);
    b.writeInt32LE(v);
    return b;
  },
  mot = (s) => Buffer.concat([i32(s.length), Buffer.from(s)]),
  mots = (l) => Buffer.concat([i32(l.length), ...l.map(mot)]);
const fil = (a, b) => {
    const l = [a];
    let [c, r] = a;
    while (c !== b[0] || r !== b[1]) {
      const d = ([x, y]) => Math.hypot((x - b[0]) * 0.866, y + (x & 1) / 2 - b[1] - (b[0] & 1) / 2);
      [c, r] = VOIS[c & 1].map(([p, q]) => [c + p, r + q]).sort((p, q) => d(p) - d(q))[0];
      l.push([c, r]);
    }
    return l;
  },
  masque = (l) => {
    const m = new Uint8Array(W * H);
    for (let i = 0; i + 1 < l.length; i++) {
      const [c, r] = l[i],
        [e, f] = l[i + 1],
        d = VOIS[c & 1].findIndex(([p, q]) => c + p === e && r + q === f);
      m[K(c, r)] |= 1 << d;
      m[K(e, f)] |= 1 << ((d + 3) % 6);
    }
    return m;
  };
const ROUTE = masque(fil([20, 20], [55, 20])),
  RIV = masque(fil([40, 50], [12, 34])),
  TERRES = ["my_land_oakford", "my_land_stonebridge"],
  SOLS = ["grassland", "light_forest", "mountain"],
  sol = (c, r) => (c < 10 ? 3 : c > 55 && r > 35 ? 2 : r < 12 ? 1 : 0),
  cases = Buffer.alloc(W * H * 16);
for (let r = 0; r < H; r++)
  for (let c = 0; c < W; c++) {
    const i = K(c, r),
      o = i * 16,
      s = sol(c, r) + 1,
      reg = (c < 10 ? 2 : c < 40 ? 0 : 1) + 1,
      ville = [
        [20, 20],
        [55, 20],
      ].some(([x, y]) => x === c && y === r);
    cases[o] = (c < 10 ? 1 : 0) | ((reg & 31) << 3);
    cases[o + 1] = reg >> 5;
    cases[o + 2] = (sol(c, r) === 2 ? 8 : 0) | ((ville ? 1 : 0) << 4);
    cases[o + 3] = ROUTE[i] << 1;
    cases[o + 4] = RIV[i];
    cases[o + 5] = (s & 15) << 4;
    cases[o + 6] = s >> 4;
  }
const hex = (v) =>
  Buffer.concat([
    i32(0),
    i32(v),
    Buffer.alloc(8),
    mot("a_game"),
    mot("my_test_map_1"),
    mots(TERRES),
    mots(["my_sea"]),
    mots(SOLS),
    mots(["sea_ocean"]),
    mots(["temperate"]),
    mots([]),
    ...(v >= 0x13 ? [mots(["place"])] : []),
    ...(v !== 0x13 ? [i32(1), mot("extra"), i32(9)] : []),
    i32(2),
    i32(1),
    i32(2),
    i32(1),
    i32(3),
    i32(W),
    i32(H),
    cases,
    i32(0),
  ]);
/** packs a band as Terry does */
const lzw = (s) => {
  const o = [];
  let tas = 0,
    nb = 0,
    bits = 9,
    T,
    n;
  const dit = (c) => {
      tas = (tas << bits) | c;
      nb += bits;
      while (nb >= 8) {
        o.push((tas >> (nb - 8)) & 255);
        nb -= 8;
      }
      tas &= (1 << nb) - 1;
    },
    neuf = () => {
      dit(256);
      T = new Map();
      n = 258;
      bits = 9;
    };
  neuf();
  let p = String.fromCharCode(s[0]),
    c = s[0];
  for (let i = 1; i < s.length; i++) {
    const q = p + String.fromCharCode(s[i]);
    if (T.has(q)) {
      p = q;
      c = T.get(q);
      continue;
    }
    dit(c);
    T.set(q, n++);
    if (n === 4095) {
      neuf();
    } else if (n >= 512 && n + 0 === 1 << bits) bits++;
    p = String.fromCharCode(s[i]);
    c = s[i];
  }
  dit(c);
  n++;
  if (n === 1 << bits && bits < 12) bits++;
  dit(257);
  if (nb) o.push((tas << (8 - nb)) & 255);
  return Buffer.from(o);
};
const tif = (w, h, a, serre) => {
  const o = a.BYTES_PER_ELEMENT,
    brut = Buffer.from(a.buffer, a.byteOffset, a.byteLength),
    L = 8,
    bandes = [];
  for (let y = 0; y < h; y += L) {
    const q = brut.subarray(y * w * o, Math.min(h, y + L) * w * o);
    bandes.push(serre ? lzw(q) : q);
  }
  let p = 8;
  const dec = bandes.map((b) => {
      const d = p;
      p += b.length;
      return d;
    }),
    l1 = p,
    l2 = p + 4 * bandes.length;
  p = l2 + 4 * bandes.length;
  const E = [
      [256, 4, 1, w],
      [257, 4, 1, h],
      [258, 3, 1, o * 8],
      [259, 3, 1, serre ? 5 : 1],
      [262, 3, 1, 1],
      [273, 4, bandes.length, l1],
      [277, 3, 1, 1],
      [278, 4, 1, L],
      [279, 4, bandes.length, l2],
      [339, 3, 1, o === 4 ? 3 : 1],
    ],
    d = Buffer.alloc(2 + 12 * E.length + 4);
  d.writeUInt16LE(E.length);
  E.forEach(([t, k, n, v], i) => {
    d.writeUInt16LE(t, 2 + 12 * i);
    d.writeUInt16LE(k, 4 + 12 * i);
    d.writeUInt32LE(n, 6 + 12 * i);
    d.writeUInt32LE(v, 10 + 12 * i);
  });
  const e = Buffer.alloc(8);
  e.write("II");
  e.writeUInt16LE(42, 2);
  e.writeUInt32LE(p, 4);
  return Buffer.concat([e, ...bandes, ...dec.map(i32), ...bandes.map((b) => i32(b.length)), d]);
};
const TW = W * 8,
  TH = H * 8 + 4,
  haut = Float32Array.from({ length: TW * TH }, (_, i) => 1 + (i % TW) / TW + 0.5 * ((TH - ((i / TW) | 0)) / TH)),
  fond = new Float32Array(TW * TH).fill(-1.5),
  melange = Uint8Array.from({ length: TW * TH }, (_, i) => (i % TW < TW / 2 ? 54 : 110)),
  KH = join(P, "raw_data/EmpireDesignData/campaign_maps/my_test_map_1"),
  KT = join(P, "raw_data/terrain/campaigns/my_test_map_1"),
  MONT = "rigidmodels/campaign/generic_props/mountains/empire/empire_mountain_01.wsmodel";
for (const d of [KH, KT]) await mkdir(d, { recursive: true });
await writeFile(join(KH, "map.hex"), hex(0x14));
await writeFile(
  join(KT, "my_test_map_1.terry"),
  `<project version="27"><data id="aa" name="base"/><data id="bb" name="base"/><data id="cc" name="base"/></project>`,
);
await writeFile(join(KT, "my_test_map_1.height.aa.tif"), tif(TW, TH, haut, true));
await writeFile(join(KT, "my_test_map_1.sea_height.bb.tif"), tif(TW, TH, fond, true));
await writeFile(join(KT, "my_test_map_1.blend.cc.tif"), tif(TW, TH, melange, false));
const ent = (m, p, r, d) =>
  `<entity id="1"><ECMesh model_path="${m}" opacity="1"/><ECPropHeightPatch apply_height_patch="${d}"/><ECTransform position="${p}" rotation="${r}" scale="1 1 1" pivot="0 0 0"/></entity>`;
await writeFile(
  join(KT, "my_test_map_1.dd.layer"),
  `<layer><entities>${ent(MONT, "44 0 35", "0 90 0", "True")}${ent("rigidmodels/unknown/thing.wsmodel", "30 1 20", "0 0 0", "False")}${ent("models/river_12.wsmodel", "30 1 20", "0 0 0", "False")}</entities></layer>`,
);
const empreinte = async () => {
    const h = createHash("sha1");
    for (const d of [KH, KT]) for (const f of (await readdir(d)).sort()) h.update(f).update(await readFile(join(d, f)));
    return h.digest("hex");
  },
  avant = await empreinte();
// ---- the readers
for (const v of [0x12, 0x13, 0x14]) {
  const h = litHex(hex(v));
  ok(
    "hexes, version 0x" + v.toString(16),
    h.W === W &&
      h.H === H &&
      h.route.every((m, i) => m === ROUTE[i]) &&
      h.riviere.every((m, i) => m === RIV[i]) &&
      h.genre[K(3, 9)] === 1 &&
      h.place[K(20, 20)] === 0 &&
      h.sol[K(60, 40)] === 2 &&
      h.region[K(60, 40)] === 1,
  );
}
{
  const h = litTif(tif(TW, TH, haut, true));
  ok("a packed tif comes out whole", h.w === TW && h.a.every((v, i) => v === haut[i]));
  const r = Uint8Array.from({ length: 6e4 }, (_, i) => (i * 7919) % 251),
    s = litTif(tif(300, 200, r, true));
  ok(
    "so does a restless one",
    s.a.every((v, i) => v === r[i]),
  );
}
for (const [n, b] of [
  ["another file", Buffer.from("hello, this is no map at all, but it is long enough to be looked at twice over")],
  ["a cut file", hex(0x14).subarray(0, 9000)],
  ["an unknown version", Buffer.concat([i32(0), i32(99), Buffer.alloc(99)])],
]) {
  let e = "";
  try {
    litHex(b);
  } catch (x) {
    e = x.message;
  }
  ok("refused: " + n, /hexes/.test(e) && !/offset|undefined/.test(e), e);
}
{
  const g = hex(0x14),
    dw = 1440,
    dh = 970,
    tete = g.length - 4 - W * H * 16,
    big = Buffer.concat([
      g.subarray(0, tete - 8),
      i32(dw),
      i32(dh),
      Buffer.alloc(dw * dh * 16, cases.subarray(0, 16)),
      i32(0),
    ]),
    Q = await mkdtemp(join(tmpdir(), "cartographe-projet-"));
  await writeFile(join(Q, "map.hex"), big);
  const o = spawnSync(process.execPath, [join(ICI, "server/ouvrir.mjs"), "--see", Q], { encoding: "utf8" });
  let v = {};
  try {
    v = JSON.parse(o.stdout);
  } catch {}
  ok(
    "a project as large as Immortal Empires is offered whole",
    v.whole && v.hexes?.join() === "1440,970",
    (o.stderr || o.stdout).slice(0, 200),
  );
  await rm(Q, { recursive: true, force: true });
}
{
  const M = pose([0, 90, 0], [1, 2, 1]);
  ok(
    "a quarter turn",
    [0, 0, -1, 0, 2, 0, 1, 0, 0].every((v, i) => Math.abs(M[i] - v) < 1e-9),
  );
}
// ---- opened, from the command line, the window and the server
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
const env = { ...process.env, CARTOGRAPHE_CARTES: D },
  s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], { env, stdio: "inherit" }),
  poste = (a, b) =>
    fetch(U + a, { method: "POST", headers: { "x-cartographe": "1" }, body: JSON.stringify(b) }).then((r) => r.json());
try {
  await debout(U);
  let r = await poste("/api/projet", { path: KH });
  ok(
    "it says what the project holds, and finds the ground of Terry by itself",
    r.hexes?.join() === "80,60" && r.towns === 2 && r.hex && r.terry && r.whole,
    JSON.stringify({ ...r, picture: 0 }),
  );
  ok(
    "nothing there, said clearly",
    /nothing at/i.test((await poste("/api/projet", { path: join(P, "nowhere") })).error),
  );
  ok("a folder without a project", /No map\.hex/.test((await poste("/api/projet", { path: P })).error));
  r = await poste("/api/nouvelle", { source: "project", name: "opened", path: KT, look: "example" });
  ok("opened whole", r.ok && r.towns === 2 && r.roads === 1 && r.rivers === 1, JSON.stringify(r));
  const { sc, b } = await charge("opened", D),
    c = new Carte(sc, b);
  ok("size", c.W === W && c.H === H);
  ok(
    "towns bear their names",
    sc.villes
      .map((v) => v.nom)
      .sort()
      .join() === "Oakford,Stonebridge",
  );
  const v = sc.villes.find((v) => v.nom === "Oakford");
  ok("at their hex", Math.abs(v.x - 20.5 * sc.UX) < 0.01 && Math.abs(v.z - 20.5 * sc.UZ) < 0.01);
  ok(
    "the painted ground, to a hundredth",
    [
      [20, 10],
      [30, 30],
      [45, 40],
    ].every(([x, z]) => Math.abs(c.haut(x, z) - (1 + x / (W * sc.UX) + (0.5 * z) / ((H + 0.5) * sc.UZ))) < 0.01),
  );
  ok(
    "the sea lies in the west, below its level",
    c.val("T", 3, 20) === c.cl.mer && c.haut(3, 20) < 0 && c.lacs.length === 1,
  );
  ok("mountains are closed", c.val("T", 45, 40) === c.cl.infranchissable);
  ok(
    "the road runs from one to the other",
    [18, 25, 32].every((x) => [-6, -4, -2, 0, 2, 4, 6].some((d) => c.val("R", x, 20.75 * sc.UZ + d / 10))),
  );
  ok(
    "the river runs down",
    sc.eau[0].y.every((y, i, a) => !i || y <= a[i - 1]),
  );
  const m = sc.instances.find((i) => i.m === MONT);
  ok(
    "the mountain of Terry stands in its place, turned",
    m && m.p[0] === 44 && m.p[2] === 35 && Math.abs(m.M[2] + 1) < 1e-4 && m.s === "mont",
  );
  ok(
    "what is missing is told",
    r.notes.some((n) => /^1 object has no model.*thing/.test(n)) && r.notes.some((n) => /water painted/.test(n)),
  );
  c.applique({ op: "sculpt", id: "t", mode: "raise", radius: 3, strength: 1, points: [[30, 20]] });
  ok("it can be worked on", c.passe.length === 1);
  r = await poste("/api/nouvelle", {
    source: "project",
    name: "part",
    path: join(KH, "map.hex"),
    look: "example",
    frame: [11, 5, 60, 45],
  });
  {
    const q = await charge("part", D),
      k = new Carte(q.sc, q.b),
      a = q.sc.villes.find((v) => v.nom === "Oakford");
    ok(
      "a part of it, on an even column",
      r.ok && q.sc.projet.cadre.join() === "10,5,60,45" && k.W === 60,
      r.error || "",
    );
    ok(
      "the same place, seen from the frame",
      Math.abs(a.x - 10.5 * sc.UX) < 0.01 && Math.abs(a.z - 10.5 * sc.UZ) < 0.01,
    );
    ok("the same height there", Math.abs(k.haut(a.x, a.z) - c.haut(v.x, v.z)) < 0.02);
  }
  await mkdir(join(P, "alone"));
  await cp(join(KH, "map.hex"), join(P, "alone", "map.hex"));
  r = await poste("/api/nouvelle", { source: "project", name: "bare", path: join(P, "alone"), look: "example" });
  {
    const q = await charge("bare", D),
      k = new Carte(q.sc, q.b);
    ok(
      "hexes alone give a first draft",
      r.ok &&
        r.notes.some((n) => /first draft/.test(n)) &&
        k.haut(47, 38) > k.haut(25, 25) + 0.5 &&
        k.haut(3, 20) < q.sc.large.y,
      r.error || "",
    );
  }
  for (const [n, o, w] of [
    ["a frame outside", { frame: [60, 0, 60, 45] }, /beyond the project/],
    ["a frame too small", { frame: [0, 0, 10, 10] }, /40 to/],
    ["an unknown look", { look: "nowhere" }, /no map called/],
    ["a name taken", { name: "opened" }, /already/],
  ]) {
    const q = await poste("/api/nouvelle", { source: "project", name: "bad", path: KH, look: "example", ...o });
    ok("refused: " + n, w.test(q.error || ""), q.error);
  }
  ok("a refusal leaves no map behind", !(await readdir(D)).includes("bad"));
  N = await navigateur(U + "/?map=example");
  const { ev, touche, photo } = N,
    vu = async (q) => {
      for (let i = 0; i < 150; i++) {
        if (await ev(q).catch(() => 0)) return true;
        await attend(100);
      }
      return false;
    },
    bouton = (t) =>
      ev(
        `(()=>{const b=[...document.querySelectorAll("#boite button")].find(b=>b.innerText.includes(${JSON.stringify(t)}));b?.click();return !!b&&!b.disabled})()`,
      ),
    I = (n) => IM && photo(join(IM, n + ".png")),
    ecrit = (t) =>
      ev(
        `(()=>{const i=document.querySelector("#boite input[type=text]");i.value=${JSON.stringify(t)};i.dispatchEvent(new Event("input"))})()`,
      );
  await touche("o", "KeyO", 2);
  await vu(`!!document.querySelector("#boite .barre")`);
  ok("Your maps opens a project", await bouton("Open a project"));
  await vu(`!!document.querySelector("#boite input[type=text]")`);
  await attend(500);
  await I("projet-1");
  await ecrit(join(P, "nowhere"));
  await bouton("Read it");
  ok(
    "a wrong folder is said in the window",
    await vu(`/nothing at/i.test(document.querySelector("#boite .mot.mal")?.innerText)`),
  );
  await ecrit(KH);
  await bouton("Read it");
  ok("the project is shown", await vu(`!!document.querySelector("#boite canvas.apercu")`));
  await attend(400);
  await I("projet-2");
  await ecrit("From the window");
  ok("a copy is made", await bouton("Open a copy"));
  ok("then it tells what to know", await vu(`!!document.querySelector("#boite .notes li")`));
  await I("projet-3");
  await bouton("Go to the map");
  ok(
    "the map opens",
    await vu(`location.search.includes("from-the-window")&&document.documentElement.dataset.pret==="1"`),
  );
  await attend(1500);
  await I("projet-4");
  ok("no error in the page", !N.erreurs.length, N.erreurs.join("\n"));
  ok("the project has not changed by one byte", (await empreinte()) === avant);
  const h = spawnSync(process.execPath, [join(ICI, "server/ouvrir.mjs"), "--see", KT], { env, encoding: "utf8" });
  ok("from the command line too", h.status === 0 && JSON.parse(h.stdout).towns === 2);
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await N?.ferme();
  s.kill();
  await attend(300);
  for (const d of [D, P]) await rm(d, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
