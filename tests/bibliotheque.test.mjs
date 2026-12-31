// bibliotheque.test.mjs - an object of the game that is not on the map yet : seen, brought, placed, by the window and by the AI. Needs the game.     node tests/bibliotheque.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
const IM = process.argv[2],
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  B = join(D, "example", "base"),
  PORT = 4547,
  U = `http://127.0.0.1:${PORT}`;
await mkdir(join(D, "example"));
await cp(await exemple(), B, { recursive: true });
let N,
  rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, d);
};
const env = { ...process.env, CARTOGRAPHE_CARTES: D, CARTOGRAPHE_PORT: String(PORT) },
  s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(PORT)], { env, stdio: "inherit" }),
  poste = (a, b) =>
    fetch(U + a, { method: "POST", headers: { "x-cartographe": "1" }, body: JSON.stringify(b) }).then((r) => r.json()),
  scene = async () => JSON.parse(await readFile(join(B, "scene.json"), "utf8")),
  debut = async (f, n) =>
    createHash("sha1")
      .update((await readFile(join(B, f))).subarray(0, n))
      .digest("hex");
try {
  await debout(U);
  const l = await (await fetch(U + "/api/objets")).json();
  if (!Array.isArray(l)) {
    console.log("  --    the library comes from the game, which is not on this computer: not tried");
    s.kill();
    process.exit(0);
  }
  ok("the library of the game", l.length > 2000, l.length + " objects");
  ok(
    "the marks on the ground are there",
    l.filter(([m]) => /\/decals\//.test(m)).length > 100,
    l.filter(([m]) => /\/decals\//.test(m)).length,
  );
  {
    const P = new Set(l.map(([m]) => m.replace(/\.(wsmodel|rigid_model_v2)$/, "")));
    ok(
      "what moves is there only when it has no still twin",
      ![...P].some((m) => /_anim(_|$)/.test(m) && P.has(m.replace(/_anim(?=_|$)/, ""))),
    );
    for (const q of [
      "gen_windmill",
      "bad_moon",
      "ogr_firemouth",
      "campaign_lava_pool_large",
      "gen_crack_01",
      "tze_impossible_fortress",
    ])
      ok(
        "it has " + q,
        [...P].some((m) => m.includes(q)),
      );
  }
  const TOUR = l.find(([m]) => /bretonnia_tower_wall/.test(m))[0],
    RUINE = l.find(([m]) => /gen_ruined_shack_05/.test(m))[0],
    MONT = l.find(([m]) => /norsca_mountain_09/.test(m))[0];
  const im = await fetch(U + "/api/objet?m=" + encodeURIComponent(TOUR));
  ok(
    "its picture",
    im.ok && im.headers.get("content-type") === "image/jpeg" && +im.headers.get("content-length") > 1500,
  );
  ok(
    "no picture of a file that is not in it",
    (await fetch(U + "/api/objet?m=" + encodeURIComponent("../../secret"))).status === 404,
  );
  ok(
    "nor can it be brought",
    /no such object/.test((await poste("/api/carte/example/objets", { model: "text/db/units.loc" })).error || ""),
  );
  const s0 = await scene(),
    t0 = {},
    F = ["sommets.bin", "indices.bin", "textures.bin", "relief.bin", "sols.bin"];
  for (const f of F) {
    const n = (await stat(join(B, f))).size;
    t0[f] = [n, await debut(f, n)];
  }
  N = await navigateur(U + "/?map=example");
  const { ev, touche, photo, clic } = N,
    C = "CARTOGRAPHE",
    voit = async (q, n = 300) => {
      for (let i = 0; i < n; i++) {
        if (await ev(q).catch(() => 0)) return 1;
        await attend(100);
      }
      return 0;
    },
    bouton = (t) =>
      ev(
        `(()=>{const b=[...document.querySelectorAll("button")].find(b=>b.innerText.includes(${JSON.stringify(t)})||b.getAttribute("aria-label")===${JSON.stringify(t)});if(!b)return 0;b.click();return 1})()`,
      );
  const cherche = async (t) => {
      await ev(
        `(()=>{const i=document.querySelector(".etagere .cherche");i.value=${JSON.stringify(t)};i.dispatchEvent(new Event("input"))})()`,
      );
      await attend(150);
      return JSON.parse(
        await ev(
          `JSON.stringify([...document.querySelectorAll(".etal .objet")].map(e=>[e.dataset.m,e.querySelector(".prise").getAttribute("aria-label")]))`,
        ),
      );
    },
    prend = (m) =>
      ev(
        `(()=>{const e=[...document.querySelectorAll(".etal .objet")].find(e=>e.dataset.m===${JSON.stringify(m)});if(!e)return 0;e.querySelector(".prise").click();return 1})()`,
      ),
    dernier = () => ev(`JSON.stringify([...${C}.T.carte.inst.values()].at(-1))`).then(JSON.parse),
    images = () =>
      voit(`[...document.querySelectorAll(".etal img")].slice(0,12).every(i=>i.complete&&i.naturalWidth)`, 600);
  (await bouton("Place an object")) || (await bouton("Objects"));
  ok("the shelf opens on its kinds", await voit(`document.querySelectorAll(".etal .porte").length>=12`, 100));
  await images();
  if (IM) await photo(join(IM, "library-1.png"));
  {
    const t = await ev(
      `[...document.querySelectorAll(".porte")].filter(e=>e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1).map(e=>e.innerText.replace("\\n"," ")+" "+[e.scrollWidth,e.clientWidth,e.scrollHeight,e.clientHeight]).join(" | ")`,
    );
    ok("nothing overflows its door", !t, t);
  }
  {
    const a = await cherche("wheet feild");
    ok(
      "a misspelt search finds",
      a.some((q) => /Wheat field/.test(q[1])),
      a
        .slice(0, 3)
        .map((q) => q[1])
        .join(", "),
    );
    ok(
      "a French one too",
      (await cherche("cimeti\u00e8re")).some((q) => /grave|cairn|crypt/.test(q[0])),
    );
    ok(
      "nothing is said plainly",
      (await cherche("zzzzqq")).length === 0 && (await ev(`!!document.querySelector(".etal .vide")`)),
    );
  }
  const l1 = await cherche("ruined cottage 5");
  ok(
    "a search looks everywhere",
    l1.some((q) => q[0] === RUINE),
    l1.length,
  );
  await images();
  if (IM) await photo(join(IM, "library-2.png"));
  await ev(`globalThis.ancienne=1;${C}.but.l`);
  ok("one is chosen", await prend(RUINE));
  ok(
    "it comes into the hand",
    await voit(`${C}.val.place.model===${JSON.stringify(RUINE)}&&!!${C}.T.carte.sc.modeles[${JSON.stringify(RUINE)}]`),
  );
  ok("without opening the map again", await ev("globalThis.ancienne===1"));
  await attend(300);
  ok(
    "a heart keeps it",
    await ev(
      `(()=>{const e=[...document.querySelectorAll(".etal .objet")].find(e=>e.dataset.m===${JSON.stringify(RUINE)});e.querySelector(".aime").click();return JSON.parse(localStorage.getItem("cartographer-favourites"))[0]===${JSON.stringify(RUINE)}})()`,
    ),
  );
  const s1 = await scene();
  ok(
    "the map holds it",
    s1.modeles[RUINE]?.n > 100 && Object.keys(s1.modeles).length === Object.keys(s0.modeles).length + 1,
  );
  let pur = true;
  for (const f of F) pur &&= (await debut(f, t0[f][0])) === t0[f][1];
  ok("what was there has not moved by a byte", pur);
  {
    const g = await readFile(join(B, "indices.bin")),
      n = (await stat(join(B, "sommets.bin"))).size / 20,
      q = s1.modeles[RUINE];
    let bon = true;
    for (let i = q.d; i < q.d + q.n; i++)
      bon &&= g.readUInt32LE(i * 4) < n && g.readUInt32LE(i * 4) >= t0["sommets.bin"][0] / 20;
    ok("its triangles are its own", bon && (await stat(join(B, "textures.bin"))).size === s1.couches * 1048576);
  }
  const n0 = await ev(`${C}.T.carte.inst.size`),
    v = await ev(
      `(()=>{const r=document.querySelector("canvas").getBoundingClientRect();return [r.left+r.width*.45,r.top+r.height*.6]})()`,
    );
  await clic(...v);
  ok(
    "a click places it",
    await voit(
      `${C}.T.carte.inst.size===${n0}+1&&[...${C}.T.carte.inst.values()].at(-1).m===${JSON.stringify(RUINE)}`,
      40,
    ),
  );
  await attend(700);
  if (IM) await photo(join(IM, "library-3.png"));
  ok(
    "it is among the recent ones",
    await ev(`JSON.parse(localStorage.getItem("cartographer-recent"))[0]===${JSON.stringify(RUINE)}`),
  );
  // selected, then held by its handles : each pull is one gesture, and one step back
  await touche("Escape");
  await ev(`${C}.choisitOutil(${C}.OUTILS.find(o=>o.id==="look"));1`);
  {
    const i = await dernier();
    await ev(`Object.assign(${C}.but,{x:${i.p[0]},z:${i.p[2]},l:12});1`);
    await attend(1500);
    const p = await ev(
      `(()=>{const C=${C},i=[...C.T.carte.inst.values()].at(-1),r=document.querySelector("#toile").getBoundingClientRect(),p=C.R.projette(C.V.cam,i.p[0],C.T.carte.yDe(i)+C.T.carte.hauteurObjet(i)*.4,i.p[2]);return [r.left+p[0]*r.width,r.top+p[1]*r.height]})()`,
    );
    await clic(...p);
    ok("a click selects it, its handles come", await voit(`!!document.querySelector("#poignees.on .lift.on")`, 30));
  }
  const tire = async (sel, dx, dy) => {
    const n = await ev(`${C}.T.carte.passe.length`),
      p = await ev(
        `(()=>{const e=document.querySelector("#poignees ${sel} .prise"),r=e.getBoundingClientRect();if(e.tagName==="path"){const q=e.getPointAtLength(e.getTotalLength()*.75),s=document.querySelector("#poignees").getBoundingClientRect();return [s.left+q.x,s.top+q.y]}return [r.left+r.width/2,r.top+r.height/2]})()`,
      );
    await N.glisse([p, [p[0] + dx, p[1] + dy]]);
    await attend(400);
    return [(await dernier()).t, (await ev(`${C}.T.carte.passe.length`)) - n];
  };
  {
    let [t, n] = await tire(".lift", 0, -60);
    ok("the arrow raises it, in one gesture", t.lift > 0.3 && n === 1, t.lift);
    [t, n] = await tire(".yaw", 40, 0);
    ok("the ring turns it", Math.abs(t.rot[1]) > 5 && n === 1 && t.lift > 0.3, t.rot.join(" "));
    [t, n] = await tire(".size", 25, 12);
    ok("the knob makes it larger", t.size[0] > 1.1 && n === 1, t.size[0]);
    if (IM) await photo(join(IM, "library-4.png"));
    await bouton("Every angle, every side");
    await attend(300);
    [t, n] = await tire(".roll", 30, 0);
    ok("a ring tips it to one side", Math.abs(t.rot[2]) > 5 && t.rot[0] === 0 && n === 1, t.rot.join(" "));
    [t, n] = await tire(".pitch", 0, 30);
    ok("another tips it over", Math.abs(t.rot[0]) > 5 && n === 1, t.rot.join(" "));
    await ev(`${C}.T.annule?.();1`);
  }
  {
    await bouton("Put it down");
    await attend(300);
    const t = (await dernier()).t;
    ok("put down: on the ground, straight", t.lift === 0 && t.rot[0] === 0 && t.rot[2] === 0);
    await bouton("Lock");
    await attend(200);
    ok("locked, the handles leave", !(await ev(`!!document.querySelector("#poignees.on")`)));
    await touche("Delete");
    await attend(200);
    ok("and it is not removed", (await dernier()).t?.lock === true);
    await bouton("Unlock");
    await attend(200);
    await bouton("Copy");
    await attend(300);
    ok("copied", await ev(`${C}.T.carte.inst.size===${n0}+2`));
  }
  ok("no error in the page", !N.erreurs.length, N.erreurs.join(" / "));
  // all of a kind, then another in their place
  {
    const de = (m) => ev(`[...${C}.T.carte.inst.values()].filter(i=>i.m===${JSON.stringify(m)}).length`),
      n0 = await de(RUINE);
    await bouton("Select all like it");
    await attend(300);
    ok("all of a kind are selected", n0 > 1 && (await ev(`${C}.R.choisi.size`)) === n0, n0);
    if (IM) await photo(join(IM, "library-5.png"));
    await bouton("Replace them all");
    await attend(400);
    ok(
      "the shelf says what it waits for",
      /takes the place of these \d+ objects/.test(await ev(`document.querySelector("#reglages").innerText`)),
    );
    if (IM) {
      await images();
      await photo(join(IM, "library-6.png"));
    }
    const l = await cherche("stone house 3"),
      P = l[0][0];
    await prend(P);
    ok(
      "the other stands in their place",
      (await voit(`[...${C}.T.carte.inst.values()].filter(i=>i.m===${JSON.stringify(P)}).length>=${n0}`, 200)) &&
        (await de(RUINE)) === 0,
    );
    await attend(500);
    ok(
      "still in the hand of the Select tool",
      (await ev(`document.querySelector(".o[aria-pressed=true]").getAttribute("aria-label")`).then((t) =>
        /select/i.test(t),
      )) && (await ev(`${C}.R.choisi.size`)) === n0,
    );
    if (IM) await photo(join(IM, "library-7.png"));
    ok(
      "told in words",
      await ev(`document.querySelector("#dit").textContent`).then((t) => /objects are now: Stone house 3/.test(t)),
      await ev(`document.querySelector("#dit").textContent`),
    );
    await ev(`${C}.T.annule()`);
    await attend(300);
    ok("one step back", (await de(RUINE)) === n0 && (await de(P)) === 0);
    await bouton("Replace them all");
    await touche("Escape");
    await attend(200);
    ok(
      "Escape keeps the old",
      (await de(RUINE)) === n0 && !/takes the place of/.test(await ev(`document.querySelector("#reglages").innerText`)),
    );
  }

  // the AI, in one go
  const m = spawn(process.execPath, [join(ICI, "mcp.mjs")], { env, stdio: ["pipe", "pipe", "inherit"] }),
    att = new Map();
  let reste = "",
    id = 0;
  m.stdout.on("data", (d) => {
    reste += d;
    const q = reste.split("\n");
    reste = q.pop();
    for (const x of q)
      if (x.trim()) {
        const r = JSON.parse(x);
        att.get(r.id)?.(r);
      }
  });
  const rpc = (method, params) =>
      new Promise((b) => {
        att.set(++id, b);
        m.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
      }),
    outil = async (n, a) => (await rpc("tools/call", { name: n, arguments: { map: "example", ...a } })).result,
    tx = (r) => r.content.map((c) => c.text || "").join("\n");
  await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });
  let r = await outil("list_library", { whole_game: true });
  ok("the AI sees the kinds", /wall \(Towers and walls, \d+\)/.test(tx(r)), tx(r).slice(0, 90));
  r = await outil("list_library", { whole_game: true, search: "tower wall", people: "Bretonnia", limit: 200 });
  ok("and searches them", tx(r).includes(TOUR));
  r = await outil("see_objects", { models: [TOUR] });
  ok(
    "and looks at one",
    r.content.some((c) => c.type === "image"),
  );
  {
    const q = await outil("replace_objects", {
      like: RUINE,
      model: "rigidmodels/campaign/generic_props/shacks/gen_shack_wood_02.rigid_model_v2",
      picture: false,
    });
    ok("and replaces all of a kind", !q.isError, tx(q));
  }
  r = await outil("place_object", { model: TOUR, at: [60, 50], picture: false });
  ok("and places it, brought by itself", !r.isError && /done/.test(tx(r)), tx(r).slice(0, 140));
  {
    r = await outil("place_object", {
      model: TOUR,
      at: [64, 50],
      facing: 40,
      pitch: 10,
      stretch: [1, 2, 1],
      height: 1.5,
      picture: false,
    });
    const v = await outil("inspect", { at: [64, 50], radius: 3 }),
      id = tx(v).match(/^(\S+)  .*raised 1\.5/m)?.[1];
    ok("the AI raises and stretches", !!id, tx(v).split("\n").slice(1, 4).join(" / "));
    r = await outil("move_object", { id, facing: 90, raise: 0.5, picture: false });
    const o = await (await fetch(U + "/api/carte/example/objet?id=" + id)).json();
    ok(
      "and turns without losing the rest",
      o.rot?.join() === "10,90,0" && o.lift === 2 && o.size[1] === 2,
      JSON.stringify(o),
    );
    r = await outil("copy_objects", { ids: [id], by: [4, 2], picture: false });
    ok("and copies", !r.isError, tx(r).slice(0, 100));
    r = await outil("move_object", { ids: [id, id], pitch: 4, picture: false });
    ok("and is told what several cannot do", r.isError);
  }
  r = await outil("place_object", { model: MONT, at: [30, 20], picture: false });
  ok("a mountain is a mountain", !r.isError && (await scene()).modeles[MONT]?.sorte === "mont", tx(r).slice(0, 140));
  r = await outil("place_object", {
    model: "rigidmodels/campaign/nothing.rigid_model_v2",
    at: [30, 20],
    picture: false,
  });
  ok("nothing else gets in", /no such object/.test(tx(r)), tx(r).slice(0, 80));
  m.stdin.end();
  ok(
    "all of them are in the files of the map",
    Object.values((await scene()).modeles).filter((q) => q.plus).length === 5,
  );
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await N?.ferme();
  s.kill();
  await attend(400);
  await rm(D, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
