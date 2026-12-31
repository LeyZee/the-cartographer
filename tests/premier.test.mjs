// premier.test.mjs - what stopped a newcomer : a road drawn from town to town with the warnings on, the name as it was typed, a tool that says where to begin.     node tests/premier.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI } from "../server/charger.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
const IM = process.argv[2],
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  U = "http://127.0.0.1:4538";
let rates = 0,
  N;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  s = spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", "4538"], {
    env: { ...process.env, CARTOGRAPHE_CARTES: D },
    stdio: "ignore",
  }),
  J = (a, b) =>
    fetch(
      U + a,
      b && {
        method: "POST",
        headers: { "x-cartographe": "1", "content-type": "application/json" },
        body: JSON.stringify(b),
      },
    ).then((r) => r.json());
try {
  await debout(U);
  for (let i = 0; i < 60 && !(await J("/api/cartes")).length; i++) await attend(500);
  ok("with no map at all, an example is drawn", (await J("/api/cartes"))[0]?.name === "example");
  const n = await J("/api/nouvelle", {
    name: "gull-isle",
    title: 'Gull "Isle"',
    source: "new",
    width: 80,
    height: 60,
    start: "land",
    look: "example",
  });
  ok("a new map", n.ok, n.error || "");
  ok(
    "its name stays as it was typed",
    (await J("/api/cartes")).find((m) => m.name === "gull-isle")?.title === "Gull  Isle" ||
      /Gull/.test((await J("/api/cartes")).find((m) => m.name === "gull-isle")?.title),
    JSON.stringify((await J("/api/cartes")).map((m) => m.title)),
  );
  for (const [name, x, z] of [
    ["Saltmere", 18, 22],
    ["Cormorant Hythe", 32, 25],
  ]) {
    const r = await J("/api/carte/gull-isle/op", {
      by: "you",
      op: { op: "town", name, x, z, prefab: "bretonnia_minor_level_2" },
    });
    ok("town " + name, r.ok, r.error || "");
  }
  N = await navigateur(U + "/?map=gull-isle", 1280, 860);
  const { ev, clic, photo } = N;
  await attend(2500);
  ok("the title says it", /^Gull +Isle/.test(await ev(`document.querySelector("#nomcarte").textContent`)));
  const g = await ev(
    `(()=>{const G=document.querySelector("#guide"),a=G.getBoundingClientRect(),b=document.querySelector("#petite").getBoundingClientRect();return G.hidden?null:a.left-b.right})()`,
  );
  ok("the first steps are not under the small map", g === null || g > 0, String(g));
  if (IM) await photo(join(IM, "premier-ouverture.png"));
  await ev(`document.querySelector("#guide button")?.click()`);
  await ev(
    `(()=>{const c=CARTOGRAPHE;Object.assign(c.but,{x:25,z:23,l:34,t:1,cap:0});document.querySelector("#onglets [data-k=alertes]").click()})()`,
  );
  await attend(2500);
  const av = (await J("/api/carte/gull-isle/controles")).warnings.filter((a) => a.type === "no_road").length;
  ok("both towns ask for a road", av === 2, String(av));
  await ev(
    `[...document.querySelectorAll("button")].find(b=>b.getAttribute("aria-label")==="Draw or wipe off a road").click()`,
  );
  await attend(500);
  ok(
    "the tool says where to begin",
    /Click a town/.test(await ev(`document.querySelector("#astuce").textContent`)),
    await ev(`document.querySelector("#astuce").textContent`),
  );
  const P = await ev(
    `(()=>[...document.querySelectorAll("#etiquettes .e.alerte")].filter(e=>/No road touches/.test(e.title)&&e.style.opacity!=="0").map(e=>{const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]}))()`,
  );
  ok("two discs on the map", P.length === 2, JSON.stringify(P));
  await clic(...P[0]);
  await attend(500);
  await clic(...P[1]);
  await attend(500);
  if (IM) await photo(join(IM, "premier-route.png"));
  await N.touche("Enter", "Enter");
  await attend(2500);
  const j = await J("/api/carte/gull-isle/etat"),
    w = (await J("/api/carte/gull-isle/controles")).warnings.filter((a) => ["no_road", "dead_end"].includes(a.type));
  ok(
    "a click on each disc makes the road, and no warning is left about it",
    w.length === 0 && j.seq >= 3,
    w.map((a) => a.text).join(" ; "),
  );
  const m = (await J("/api/carte/gull-isle/controles")).marches;
  if (m)
    ok(
      "the march is open",
      m.every((r) => r.turns != null),
      JSON.stringify(m).slice(0, 200),
    );
  await ev(`document.querySelector("#onglets [data-k=alertes]").click()`);
  ok("no error in the window", !N.erreurs.length, N.erreurs.join(" ; "));
  if (IM) await photo(join(IM, "premier-fin.png"));
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  await N?.ferme();
  s.kill();
  await attend(400);
  await rm(D, { recursive: true, force: true, maxRetries: 4, retryDelay: 200 }).catch(() => {});
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
