// carnet.test.mjs - the free sheets of places : written, kept, undone, read again ; then in the window with a real mouse, on a throwaway example.     node tests/carnet.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { ecrit, propre } from "../app/fiches.js";
import { attend, debout, navigateur } from "./navigateur.mjs";
const IM = process.argv[2],
  ex = await exemple(),
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  U = "http://127.0.0.1:4539";
let rates = 0,
  N;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  dur = (f) => {
    try {
      f();
      return "";
    } catch (e) {
      return e.message;
    }
  };
{
  const { sc, b } = await charge("example"),
    c = new Carte(sc, b),
    n = sc.villes[0].en,
    f = (id, o) => c.applique({ id, by: "you", op: "sheet", name: n, ...o });
  ok("a place has no sheet at first", ecrit(c, n) === null && !Object.keys(c.fiches).length);
  f("a", {
    text: "  A quiet town.  ",
    fields: [
      ["Ruler", "Lady Aude"],
      ["", "nothing"],
      ["Empty", ""],
    ],
  });
  const m = ecrit(c, n.toUpperCase());
  ok(
    "text and lines are kept, the empty ones are not",
    m?.text === "A quiet town." && m.fields.length === 1,
    JSON.stringify(m),
  );
  f("b", { text: "Another" });
  ok("the next sheet takes its place", ecrit(c, n).text === "Another" && !ecrit(c, n).fields);
  c.annule();
  ok("undone, the first is back", ecrit(c, n).text === "A quiet town.");
  c.refait();
  f("d", {});
  ok("an empty sheet goes", ecrit(c, n) === null);
  ok(
    "an unknown place is refused",
    /no town and no landmark/.test(
      dur(() => c.applique({ id: "e", by: "you", op: "sheet", name: "Nowhere at all", text: "x" })),
    ),
  );
  ok("a strange picture name is not kept", propre({ image: "../../secret.png" }) === null);
}
await mkdir(join(D, "example"));
await cp(ex, join(D, "example", "base"), { recursive: true });
const s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", "4539"], {
  env: { ...process.env, CARTOGRAPHE_CARTES: D },
  stdio: "ignore",
});
try {
  await debout(U);
  const P = (b) =>
      fetch(U + "/api/carte/example/picture", { method: "POST", headers: { "x-cartographe": "1" }, body: b }).then(
        async (r) => ({ s: r.status, ...(await r.json()) }),
      ),
    png = await readFile(join(ICI, "app", "logo", "cartographer-128.png")).catch(async () =>
      Buffer.from(
        "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360606060000000050001a5f645400000000049454e44ae426082",
        "hex",
      ),
    ),
    q = await P(png);
  ok("a picture is taken in", /^[a-f0-9]{16}\.png$/.test(q.image || ""), JSON.stringify(q));
  ok("something else is refused", (await P(Buffer.from("<script>"))).s >= 400);
  ok(
    "the picture is served",
    (await fetch(`${U}/cartes/example/images/${q.image}`)).headers.get("content-type") === "image/png",
  );
  const op = (o) =>
    fetch(U + "/api/carte/example/op", {
      method: "POST",
      headers: { "x-cartographe": "1", "content-type": "application/json" },
      body: JSON.stringify({ by: "ai", op: o }),
    }).then((r) => r.json());
  ok(
    "a picture that is not there is refused",
    !!(await op({ op: "sheet", name: "Aubercourt", text: "x", image: "0123456789abcdef.png" })).error,
  );
  const w = await op({
    op: "sheet",
    name: "Hautepierre",
    text: "Written by the AI",
    fields: [["Ruler", "Nobody"]],
    image: q.image,
  });
  ok("the AI writes a sheet", w.ok, w.error || "");
  N = await navigateur(U + "/?map=example");
  const { ev, clic, photo } = N;
  await attend(1500);
  await ev(`document.querySelector("#guide button")?.click()`);
  const ouvre = async (n) => {
    await ev(
      `(()=>{const c=CARTOGRAPHE,v=c.T.carte.villes.find(v=>v.en===${JSON.stringify(n)});Object.assign(c.but,{x:v.x,z:v.z,l:20,t:.9,cap:0})})()`,
    );
    await attend(4500);
    const p = await ev(
      `(()=>{const e=[...document.querySelectorAll("#etiquettes .e")].find(e=>e.textContent.trim()===${JSON.stringify(n)}&&e.offsetWidth);if(!e)return null;const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]})()`,
    );
    await clic(...p);
    for (let i = 0; i < 30 && (await ev(`document.querySelector("#fiche").hidden`)); i++) await attend(100);
    await attend(500);
    return ev(`document.querySelector("#fiche").innerText`);
  };
  let t = await ouvre("Hautepierre");
  ok(
    "a click shows what the AI wrote",
    /Written by the AI/.test(t) &&
      /Nobody/.test(t) &&
      (await ev(`!!document.querySelector("#fiche img.vue")?.naturalWidth`)),
    JSON.stringify(t.slice(0, 160)),
  );
  if (IM) await photo(join(IM, "sheet.png"));
  t = await ouvre("Aubercourt");
  ok(
    "an empty place offers to be written about",
    /Nothing is written/.test(t) && /Write about it/.test(t),
    JSON.stringify(t),
  );
  const bouton = async (z, m) => {
    const p = await ev(
      `(()=>{const b=[...document.querySelectorAll("${z} button")].find(b=>b.innerText.includes("${m}"));b.scrollIntoView({block:"nearest"});const r=b.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]})()`,
    );
    await clic(...p);
    await attend(300);
  };
  await bouton("#fiche", "Write about it");
  await N.dit("Input.insertText", { text: "A market under the oaks." });
  await bouton("#boite", "Add a line");
  await N.dit("Input.insertText", { text: "Population" });
  await ev(`document.querySelector(".champs input:nth-child(2)").focus()`);
  await N.dit("Input.insertText", { text: "900" });
  if (IM) await photo(join(IM, "sheet-edit.png"));
  await bouton("#boite", "Keep this sheet");
  await attend(900);
  const e = (await (await fetch(U + "/api/carte/example/etat")).json()).sheets.find((f) => f.name === "Aubercourt");
  ok(
    "written in the window, kept by the server",
    e?.text === "A market under the oaks." && e.fields?.[0]?.join() === "Population,900",
    JSON.stringify(e),
  );
  ok("no error in the window", !N.erreurs.length, N.erreurs.join(" ; "));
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
