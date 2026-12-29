// land-vue.js - the hand that moves a piece of land : draw a line around it, pull it where it should go, turn it by its ring, set it down. Nothing changes on the map before that last press, and one undo takes it all back.
import { dedans, empeche, voyage } from "./land.js";
const net = (v) => Math.round(v * 1000) / 1000,
  LIGNE = [1, 0.8, 0.32, 0.95],
  ROUGE = [0.72, 0.1, 0.06, 0.95],
  PALE = [1, 0.93, 0.74, 0.8];
/** the line of the hand, without the points that say nothing */
export function allege(P, e = 0.12) {
  if (P.length < 4) return P.slice();
  const garde = new Uint8Array(P.length),
    pile = [[0, P.length - 1]];
  garde[0] = garde[P.length - 1] = 1;
  while (pile.length) {
    const [a, b] = pile.pop(),
      [ax, az] = P[a],
      ux = P[b][0] - ax,
      uz = P[b][1] - az,
      l = Math.hypot(ux, uz) || 1e-9;
    let m = e,
      k = -1;
    for (let i = a + 1; i < b; i++) {
      const d =
        l < 0.05 ? Math.hypot(P[i][0] - ax, P[i][1] - az) : Math.abs((P[i][0] - ax) * uz - (P[i][1] - az) * ux) / l;
      if (d > m) {
        m = d;
        k = i;
      }
    }
    if (k > 0) {
      garde[k] = 1;
      pile.push([a, k], [k, b]);
    }
  }
  return P.filter((_, i) => garde[i]);
}
/** H, what the window lends : carte() ; val, the sliders of the tool ; dit(text, wrong) ; relu() draws the sheet again ; pose(op) makes the gesture, true when it was made */
export function terre(H) {
  let L = null, // { P : the outline, dx, dz, trace : it is being drawn }
    main = null,
    mal = null,
    vu = 0,
    pris = null;
  const op = () => ({ op: "land", zone: L.P, dx: net(L.dx), dz: net(L.dz), turn: H.val.turn, fade: net(H.val.fade) }),
    V = () => voyage(H.carte(), op()),
    parti = () => {
      const v = V();
      return !!(v.turn || v.dx || v.dz);
    },
    anneau = (v) => {
      const [x, z] = v.va(...v.milieu),
        r = Math.max(...v.Q.map((p) => Math.hypot(p[0] - x, p[1] - z))) + 1.1;
      return { x, z, r, bx: x + r * Math.sin(v.a), bz: z + r * Math.cos(v.a) };
    },
    juge = () => {
      vu = performance.now();
      mal = parti() ? empeche(H.carte(), op()) : null;
    },
    compte = () => {
      const c = H.carte(),
        d = (x, z) => dedans(L.P, x, z),
        n = (k, un, des) => (k ? [`${k.toLocaleString("en-US")} ${k === 1 ? un : des}`] : []);
      let o = 0;
      for (const i of c.inst.values()) if (!i.fixe && !i.ville && d(i.p[0], i.p[2])) o++;
      return [
        ...n(c.villes.filter((v) => d(v.x, v.z)).length, "town", "towns"),
        ...n(
          c.arb.reduce((s, a) => s + (!a.mort && d(a.x, a.z) ? 1 : 0), 0),
          "tree",
          "trees",
        ),
        ...n(o, "object", "objects"),
        ...n(c.armees.filter((a) => d(a.x, a.z)).length, "army", "armies"),
      ];
    };
  return {
    get pris() {
      return !!L && !L.trace;
    },
    get mal() {
      return mal;
    },
    oublie() {
      L = main = mal = pris = null;
      H.val.turn = 0;
    },
    /** what the hand would take here : "ring", "land", or null for a new line */
    sous(p, l) {
      if (!L || L.trace || !p) return null;
      const v = V(),
        a = anneau(v);
      if (Math.hypot(p[0] - a.bx, p[1] - a.bz) < Math.max(0.7, l * 0.035)) return "ring";
      return dedans(v.Q, ...p) ? "land" : null;
    },
    prend(p, l) {
      const q = this.sous(p, l);
      if (q === "ring") main = { t: "ring" };
      else if (q === "land") main = { t: "land", x: p[0] - L.dx, z: p[1] - L.dz };
      else {
        this.oublie();
        L = { P: [p.map(net)], dx: 0, dz: 0, trace: true };
        main = { t: "line" };
      }
      return main.t;
    },
    suit(p) {
      if (!main || !p) return;
      if (main.t === "line") {
        const d = L.P.at(-1);
        if (Math.hypot(p[0] - d[0], p[1] - d[1]) > 0.35 && L.P.length < 1500) L.P.push(p.map(net));
        return;
      }
      if (main.t === "land") {
        L.dx = p[0] - main.x;
        L.dz = p[1] - main.z;
      } else {
        const a = anneau(V());
        H.val.turn = (((Math.round((Math.atan2(p[0] - a.x, p[1] - a.z) * 180) / Math.PI / 5) * 5) % 360) + 360) % 360;
      }
      if (performance.now() - vu > 70) juge();
    },
    lache(annule) {
      const t = main?.t;
      main = null;
      if (!L) return;
      if (t === "line") {
        const P = allege(L.P),
          c = L.P.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - L.P[i - 1][0], p[1] - L.P[i - 1][1]) : 0), 0);
        if (annule || P.length < 3 || c < 4) {
          this.oublie();
          if (!annule) H.dit("Hold the button and go all the way round the land, then let go", true);
          return;
        }
        L = { P: P.slice(0, 1200), dx: 0, dz: 0 };
        pris = compte();
        H.dit("Now pull the land where it should go. Its ring turns it");
        return;
      }
      juge();
      if (mal) H.dit(mal, true);
    },
    change() {
      if (L && !L.trace) juge();
    },
    fait() {
      if (!L || L.trace) return H.dit("Draw a line around the land first", true);
      if (!parti()) return H.dit("Pull the land where it should go first, or turn it by its ring", true);
      juge();
      if (mal) return H.dit(mal, true);
      if (H.pose(op())) this.oublie();
      H.relu();
    },
    lignes(li, l) {
      if (!L) return;
      const e = Math.max(0.09, l * 0.006),
        boucle = (P) => [...P, P[0]];
      if (L.trace) {
        if (L.P.length > 1)
          li.push({ P: L.P, large: e, c: LIGNE }, { P: [L.P.at(-1), L.P[0]], large: e * 0.7, c: PALE, tirets: 1 });
        return;
      }
      const v = V(),
        a = anneau(v),
        c = mal ? ROUGE : LIGNE,
        va = parti(),
        R = [];
      for (let i = 0; i <= 64; i++)
        R.push([a.x + a.r * Math.sin((i * Math.PI) / 32), a.z + a.r * Math.cos((i * Math.PI) / 32)]);
      if (va)
        li.push(
          { P: boucle(L.P), large: e * 0.8, c: PALE, tirets: 1 },
          { P: [v.milieu, [a.x, a.z]], large: e * 0.7, c: PALE, tirets: 1, marche: 1 },
        );
      li.push(
        { P: boucle(v.Q), large: e * 2.2, c: [0.12, 0.06, 0.02, 0.45] },
        { P: boucle(v.Q), large: e * 1.2, c },
        { P: R, large: e * 0.6, c: PALE },
      );
      const s = Math.max(0.28, l * 0.013);
      for (const [k, q] of [
        [1.35, [0.24, 0.13, 0.06, 1]],
        [1, c],
      ])
        li.push({
          P: [
            [a.bx - s * 0.5 * k, a.bz],
            [a.bx + s * 0.5 * k, a.bz],
          ],
          large: s * 2 * k,
          c: q,
        });
    },
    /** the words of the sheet : what goes with it, and what stands in the way */
    mots() {
      if (!L || L.trace) return { va: false, t: null };
      return {
        va: parti() && !mal,
        t: pris?.length ? "With it go: " + pris.join(" \u00b7 ") : "Bare ground goes with it",
        mal: mal || null,
      };
    },
  };
}
