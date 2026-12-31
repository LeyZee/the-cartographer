// creux.test.mjs - a town beside a hollow : the game would stand it at the bottom.     node tests/creux.test.mjs
import { charge } from "../server/charger.mjs";
import { Carte, controles, creux } from "../app/noyau.js";
let rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, d);
};
const { sc, b } = await charge("example"),
  c = new Carte(sc, b),
  dit = () => controles(c).warnings.filter((w) => w.type === "sunk"),
  v = c.villes[0];
ok(
  "a town on its levelled ground is left in peace",
  !dit().length && c.villes.every((q) => creux(c, q.x, q.z).de < 0.35),
  c.villes.map((q) => creux(c, q.x, q.z).de.toFixed(2)).join(" "),
);
c.applique({
  id: "a",
  op: "sculpt",
  mode: "lower",
  radius: 0.9,
  strength: 3,
  points: Array.from({ length: 14 }, () => [v.x + 1.7, v.z]),
});
const w = dit();
ok(
  "a hollow at its side is said, with its depth and its side",
  w.length === 1 && w[0].level === 2 && /to the (north-|south-)?east/.test(w[0].text),
  w[0]?.text,
);
c.annule();
ok("and no more once it is gone", !dit().length);
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
