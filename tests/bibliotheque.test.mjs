// bibliotheque.test.mjs - an object of the game that is not on the map yet : seen, brought, placed, by the window and by the AI. Needs the game.     node tests/bibliotheque.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../charger.mjs";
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
  ok("the library of the game", l.length > 2000, l.length + " objects");
  ok("nothing that moves, no decal", !l.some(([m]) => /_anim\b|\/decals\//.test(m)));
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
  (await bouton("Place an object")) || (await bouton("Objects"));
  ok(
    "the tool offers more",
    await voit(`[...document.querySelectorAll("button")].some(b=>b.innerText.includes("More from the game"))`, 50),
  );
  await bouton("More from the game");
  ok("the shelf opens", await voit(`document.querySelectorAll("#boite .biblio.grande img").length>10`));
  await voit(
    `[...document.querySelectorAll("#boite .biblio.grande img")].slice(0,12).every(i=>i.complete&&i.naturalWidth)`,
    600,
  );
  if (IM) await photo(join(IM, "library-1.png"));
  await ev(
    `(()=>{const i=document.querySelector("#boite .rayon input");i.value="ruined shack";i.dispatchEvent(new Event("input"))})()`,
  );
  ok(
    "a search looks everywhere",
    await voit(`(()=>{const n=document.querySelectorAll("#boite .biblio.grande img").length;return n>2&&n<30})()`, 40),
  );
  await voit(`[...document.querySelectorAll("#boite .biblio.grande img")].every(i=>i.complete&&i.naturalWidth)`, 300);
  if (IM) await photo(join(IM, "library-2.png"));
  await ev(`globalThis.ancienne=1`);
  ok("one is chosen", await bouton("Ruined shack 5"));
  ok(
    "the map opens again with it",
    await voit(
      `!globalThis.ancienne&&document.documentElement.dataset.pret==="1"&&!!${C}.T.carte.sc.modeles[${JSON.stringify(RUINE)}]`,
    ),
  );
  await attend(800);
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
  ok("no error in the page", !N.erreurs.length, N.erreurs.join(" / "));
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
  ok("the AI sees the families", /Bretonnia \(\d+\)/.test(tx(r)), tx(r).slice(0, 90));
  r = await outil("list_library", { whole_game: true, search: "tower", family: "Bretonnia" });
  ok("and searches them", tx(r).includes(TOUR));
  r = await outil("see_objects", { models: [TOUR] });
  ok(
    "and looks at one",
    r.content.some((c) => c.type === "image"),
  );
  r = await outil("place_object", { model: TOUR, at: [60, 50], picture: false });
  ok("and places it, brought by itself", !r.isError && /done/.test(tx(r)), tx(r).slice(0, 140));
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
    "all three are in the files of the map",
    Object.values((await scene()).modeles).filter((q) => q.plus).length === 3,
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
