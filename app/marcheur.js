// marcheur.js - the marches are timed here, off the window : a brush never waits for a march. {m0} the land before, {m} the land now, {pairs}, {P} a road not built yet ; answers {n, rows}
import { ecarts, temps } from "./marches.js";
import { habille } from "./noyau.js";
let m0 = null,
  su = new Map();
onmessage = ({ data: d }) => {
  if (d.m0) {
    m0 = habille(d.m0);
    su = new Map();
  }
  if (!d.pairs) return;
  const cle = ([a, b]) => a.en + "|" + b.en,
    neufs = d.pairs.filter((p) => !su.has(cle(p)));
  if (neufs.length) temps(null, neufs, null, m0).forEach((v, i) => su.set(cle(neufs[i]), v));
  const apres = temps(
    null,
    d.pairs,
    d.P,
    d.P ? { ...m0, cout: m0.cout.slice(), gue: m0.gue.slice() } : d.m ? habille(d.m) : m0,
  );
  postMessage({
    n: d.n,
    rows: ecarts(
      d.pairs,
      d.pairs.map((p) => su.get(cle(p))),
      apres,
    )
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
      .slice(0, 4),
  });
};
