// node tests/premiere-image.test.mjs : the first picture of a view is the same as the next, with the regions coloured or not. It once came out without its sea nor its relief
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { attend, debout, navigateur } from "./navigateur.mjs";
import { balaie } from "../server/fermer.mjs";
const PORT = 4553,
  U = `http://127.0.0.1:${PORT}`,
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-"));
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
async function essai() {
  const [{ Rendu }, { Table, chargeBase }] = await Promise.all([import("/rendu.js"), import("/table.js")]),
    b = await chargeBase("example"),
    cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const R = new Rendu(cv);
  R.charge(b.sc, b);
  const T = new Table("example", b);
  await T.rejoint();
  const c = T.carte,
    cam = { x: c.LX / 2, z: c.LZ / 2, d: 60, h: 70, cap: 0 };
  const somme = (v, o) =>
      R.image(v, cam, 200, 140, { lumiere: "neutral", brume: 0, ...o })
        .getContext("2d")
        .getImageData(0, 0, 200, 140)
        .data.reduce((a, q) => a + q, 0),
    deux = (o) => {
      const v = R.vue(c);
      return [somme(v, o), somme(v, o)];
    };
  c.regions = c.regions.length ? c.regions : [{ id: 1, name: "One", province: "One" }];
  return { plain: deux({}), regions: deux({ regions: 1 }) };
}
try {
  await debout(U);
  N = await navigateur(`${U}/`, 640, 360);
  await N.ev(
    `void (${essai})().then(q => window.OUT = JSON.stringify(q), e => window.OUT = JSON.stringify({ fell: e.stack }))`,
  );
  let o = "";
  for (let i = 0; i < 200 && !o; i++) {
    await attend(200);
    o = await N.ev("window.OUT || ''");
  }
  const q = JSON.parse(o || "{}");
  for (const k of ["plain", "regions"])
    ok(`the first picture is the same as the second, ${k}`, q[k] && q[k][0] === q[k][1], o);
  ok("no error in the page", !N.erreurs.length, N.erreurs.join(" ; "));
} finally {
  await N?.ferme();
  s.kill();
  await attend(300);
  balaie();
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
