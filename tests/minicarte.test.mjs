// node tests/minicarte.test.mjs : the minimap, drawn without a window, on a copy of the example
import { cp, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
import { lieuP, regionEn } from "../app/regions.js";
import { jouable } from "../app/jouable.js";
import { confondus, couleursDe, dessine, sansSecret } from "../app/minicarte.js";
import { ecris, taille } from "../server/minicarte.mjs";
const D = await mkdtemp(join(tmpdir(), "cartographe-copie-"));
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok   " : "FAILED ", n, v ? "" : d);
  },
  pareil = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
try {
  await mkdir(join(D, "example"));
  await cp(await exemple(), join(D, "example", "base"), { recursive: true });
  const { sc, b } = await charge("example", D),
    c = new Carte(sc, b);
  if (!c.regions.some((r) => !r.sea)) c.applique({ op: "regions", id: "g1", by: "you" });
  const [w, h] = taille(c, 480),
    nu = dessine(c, w, h),
    T = c.regions.filter((r) => !r.sea && !r.void);
  ok(
    "a sheet as long as the map, in fours",
    w % 4 === 0 && h % 4 === 0 && Math.abs(w / h - c.LX / c.LZ) < 0.02,
    `${w} x ${h}`,
  );
  ok("every point is painted", nu.length === w * h * 4 && nu.every((v, i) => i % 4 < 3 || v === 255));
  ok("the same map gives the same picture", pareil(nu, dessine(c, w, h)));
  const tous = couleursDe(c),
    col = dessine(c, w, h, { couleurs: tous });
  ok("one colour for each region", tous.size === T.length);
  ok("the colours show, the bare sheet has none", !pareil(nu, col));
  // the owners : colour of the faction of the game, by key or by name ; a land nobody holds stays bare
  const [r0, r1] = T;
  c.applique({
    op: "province",
    regions: [r0.id],
    owner: "Reikland",
    faction: "wh_main_emp_empire",
    id: "g2",
    by: "you",
  });
  c.applique({ op: "province", regions: [r1.id], owner: "Ruins", id: "g3", by: "you" });
  const o = couleursDe(c, "owners", [{ key: "wh_main_emp_empire", name: "Reikland", colour: [1, 2, 3] }]);
  ok("the colour of its owner", o.get(r0.id)?.join() === "1,2,3", String(o.get(r0.id)));
  ok("a ruin has none", !o.has(r1.id));
  // the edge : the odd columns of hexes stop half a hex higher, and the border must not draw teeth there. A step of the ground from side to side is a seam, not a hill
  {
    const L = dessine(c, 984, 852, { gras: 2 }),
      noir = (y) => {
        let n = 0;
        for (let x = 0; x < 984; x++) if (L[(y * 984 + x) * 4] < 90) n++;
        return n / 984;
      };
    ok(
      "no teeth along the edge",
      noir(851) < 0.15 && noir(849) < 0.15,
      [noir(851), noir(849)].map((v) => v.toFixed(2)).join(" "),
    );
    const vrai = c.haut.bind(c),
      Z = c.LZ * 0.5,
      rang = (p) => {
        let s = 0;
        const y = h >> 1;
        for (let x = 0; x < w; x++)
          for (const q of [y - 1, y, y + 1]) s += Math.abs(p[(q * w + x) * 4] - nu[(q * w + x) * 4]);
        return s / w / 3;
      };
    c.haut = (x, z) => vrai(x, z) + (z > Z ? 0.5 : 0);
    const q = rang(dessine(c, w, h));
    c.haut = (x, z) => vrai(x, z) + (z > Z && x < c.LX * 0.45 ? 0.5 : 0);
    const colline = rang(dessine(c, w, h)) / 0.45;
    delete c.haut;
    console.log("        seam", q.toFixed(1), "hill", colline.toFixed(1));
    ok("a seam of the ground is not drawn, a hill is", q < colline / 2, q.toFixed(1));
  }
  // two neighbours of one colour are set apart, each in its family
  {
    const F = T.map((r, i) => ({ key: "k" + i, name: "N" + i, colour: [150, 40, 35] })),
      av = structuredClone(c.regions);
    T.forEach((r, i) =>
      c.applique({ op: "province", regions: [r.id], owner: "N" + i, faction: "wh_k" + i, id: "p" + i, by: "you" }),
    );
    F.forEach((f, i) => {
      f.key = "wh_k" + i;
    });
    const q = couleursDe(c, "owners", F);
    ok(
      "neighbours of one colour are told apart",
      !confondus(c, q).length && confondus(c, new Map(T.map((r) => [r.id, [150, 40, 35]]))).length > 0,
      JSON.stringify(confondus(c, q)),
    );
    ok(
      "and all of them stay red",
      [...q.values()].every(([r, g, b]) => r > g + 15 && r > b + 15),
      JSON.stringify([...q.values()]),
    );
    c.regions = av;
  }
  // a secret land : no colour, no border, nothing that tells it from its neighbours
  const avant = dessine(c, w, h, { couleurs: couleursDe(c) });
  c.applique({ op: "province", regions: [r0.id], secret: true, id: "g4", by: "you" });
  const s = c.regions.find((r) => r.id === r0.id);
  ok("the mark is kept with the region", !!s.secret);
  ok("its land is given to its neighbours in the picture", !sansSecret(c).includes(r0.id));
  const cache = dessine(c, w, h, { couleurs: couleursDe(c) });
  ok("the picture changes", !pareil(avant, cache));
  {
    const s = new Map();
    sansSecret(c, s);
    ok("and its ground is the one beside it", s.size > 0 && [...s.values()].every((q) => c.C.P.a[q] !== r0.id));
  }
  ok("the map itself does not", c.C.P.a.includes(r0.id));
  c.applique({ op: "province", regions: [r0.id], rgb: [250, 5, 250], id: "g5", by: "you" });
  ok("even its own colour betrays nothing", pareil(cache, dessine(c, w, h, { couleurs: couleursDe(c) })));
  c.applique({ op: "province", regions: [r0.id], secret: false, id: "g6", by: "you" });
  ok("and it comes back", !c.regions.find((r) => r.id === r0.id).secret);
  const v = c.villes.find((v) => regionEn(c, v.x, v.z));
  ok("a town knows its region", !!v);
  let mer = 0;
  const M = c.regions.find((r) => r.sea);
  if (M) {
    try {
      c.applique({ op: "province", regions: [M.id], secret: true, id: "g7", by: "you" });
    } catch {
      mer = 1;
    }
    ok("a sea cannot be secret", mer);
  }
  // what no army can reach is scenery : a ring of closed ground around a town, then the word of the author
  {
    const c = new Carte(sc, b);
    if (!c.regions.some((r) => !r.sea)) c.applique({ op: "regions", id: "j0", by: "you" });
    const J0 = jouable(c);
    ok("every town of the example can be reached", !J0.cut.length && J0.n.size > 0, J0.cut.map((r) => r.name).join());
    const loin = c.villes
        .map((v) => [
          Math.min(
            ...[...J0.a.keys()]
              .filter((k) => c.C.T.a[0] >= 0 && k % 97 === 0 && !J0.a[k])
              .map((k) => {
                const [x, z] = lieuP(c, k);
                return Math.hypot(x - v.x, z - v.z);
              }),
            1e9,
          ),
          v,
        ])
        .sort((a, q) => q[0] - a[0])[0][1],
      r = regionEn(c, loin.x, loin.z),
      av = J0.n.get(r.id)[0];
    c.clos = new Uint8Array(c.W * c.H);
    for (let k = 0; k < c.clos.length; k++) {
      const [x, z] = lieuP(c, k),
        d = Math.hypot(x - loin.x, z - loin.z) / c.UX;
      if (d > 4 && d < 9) c.clos[k] = 1;
    }
    let J = jouable(c);
    ok(
      "a town shut in leaves its land bare, and is told",
      J.cut.some((q) => q.id === r.id) && J.n.get(r.id)[0] === 0 && av > 0,
      `${r.name} ${J.n.get(r.id)} before ${av}`,
    );
    ok("the others keep their colour", [...J.n].filter(([i, q]) => i !== r.id && q[0] > 0).length >= J.n.size - 2);
    c.applique({ op: "province", regions: [r.id], play: "yes", id: "j1", by: "you" });
    J = jouable(c);
    ok("always coloured when the author says so", !J.cut.length && J.n.get(r.id)[0] === J.n.get(r.id)[1]);
    c.applique({ op: "province", regions: [r.id], play: "no", id: "j2", by: "you" });
    J = jouable(c);
    ok("or never", J.n.get(r.id)[0] === 0 && !J.cut.length);
    c.applique({ op: "province", regions: [r.id], play: "", id: "j3", by: "you" });
    ok("and back to what the land says", !("play" in JSON.parse(JSON.stringify(c.regions.find((q) => q.id === r.id)))));
  }
  // the three files, as the game wants them
  const J = join(D, "game"),
    [W, H] = await ecris(c, join(D, "out"), J, []),
    lu = async (f) => {
      const q = await readFile(f);
      return [q.readUInt32BE(16), q.readUInt32BE(20), q[25], q.subarray(1, 4).toString()];
    },
    g = await lu(join(J, "parchment-zoomed-out.png")),
    p = await lu(join(J, "parchment-minimap.png"));
  ok("the great sheet, a true PNG with its opacity", g.join() === [W, H, 6, "PNG"].join(), g.join());
  ok("the small one is half of it", p[0] === W / 2 && p[1] === H / 2, p.join());
  ok("proportions of the land, to a hundredth", Math.abs(W / H - c.LX / c.LZ) < 0.01);
  ok("and the one of the menu", (await lu(join(D, "out", "minimap.png")))[3] === "PNG");
} catch (e) {
  rates++;
  console.log("FAILED ", e.stack);
} finally {
  await rm(D, { recursive: true, force: true });
}
{
  const { Carte } = await import("../app/noyau.js"),
    { charge, exemple } = await import("../server/charger.mjs"),
    { cp, mkdir, mkdtemp } = await import("node:fs/promises"),
    { tmpdir } = await import("node:os"),
    { join } = await import("node:path"),
    m = await import("../app/minicarte.js"),
    D = await mkdtemp(join(tmpdir(), "cartographe-teintes-"));
  await mkdir(join(D, "example"));
  await cp(await exemple(), join(D, "example", "base"), { recursive: true });
  const { sc, b } = await charge("example", D),
    c = new Carte(sc, b);
  c.applique({ id: "r", op: "regions" });
  const R = c.regions.filter((r) => !r.sea && !r.void)[0];
  c.applique({ id: "o", op: "province", regions: [R.id], owner: "The Blue Host" });
  const q = c.regions.find((r) => r.id === R.id),
    k = m.tenant(q),
    av = m.couleursDe(c, "owners", []).get(R.id);
  c.applique({ id: "t", op: "campaign", art: { colours: { [k]: "#2040D0" } } });
  ok(
    "a colour chosen for a faction is laid as it is",
    m.couleursDe(c, "owners", []).get(R.id).join() === "32,64,208",
    m.couleursDe(c, "owners", []).get(R.id).join(),
  );
  ok("the colours of the provinces do not move", m.couleursDe(c, "provinces", []).get(R.id).join() !== "32,64,208");
  let e = "";
  try {
    c.applique({ id: "u", op: "campaign", art: { colours: { [k]: "blue" } } });
  } catch (x) {
    e = x.message;
  }
  ok("a word is not a colour", /#a03020/.test(e));
  c.applique({ id: "v", op: "campaign", art: { colours: { [k]: null } } });
  ok("and back to its own", !c.campagne.art && m.couleursDe(c, "owners", []).get(R.id).join() === av.join());
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
