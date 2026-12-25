// poignees.js - the handles round what is selected : a ring turns it, an arrow lifts it, a knob makes it larger, two more rings tip it over. Drawn over the map, so that they keep one size and one look whatever the light.
import { dressee, tenueDe } from "./noyau.js";
const NS = "http://www.w3.org/2000/svg",
  el = (n, a = {}) => {
    const e = document.createElementNS(NS, n);
    for (const k in a) e.setAttribute(k, a[k]);
    return e;
  },
  N = 64,
  borne = (v, a, b) => Math.max(a, Math.min(b, v)),
  net = (v) => +v.toFixed(3);
/** o : { hote the element over the map, R, vue() , cam(), carte(), explique, vif(op) shown at once, fin(annule) sealed or dropped, calme(v) while the hand holds one } */
export function poignees(o) {
  const s = el("svg", { id: "poignees", "aria-hidden": "true" }),
    chip = document.createElement("div");
  chip.id = "chiffre";
  o.hote.append(s, chip);
  const g = {},
    groupe = (k, ...e) => {
      const q = el("g", { class: "poi " + k });
      q.append(...e);
      s.append(q);
      return q;
    };
  const file = el("path", { class: "fil" }),
    pied = el("ellipse", { class: "pied", rx: 5, ry: 3 });
  s.append(file, pied);
  const anneau = (k) => {
    const a = el("path", { class: "ombre" }),
      b = el("path", { class: "trace" }),
      c = el("path", { class: "prise" });
    g[k] = { e: groupe(k + " anneau", a, b, c), P: [a, b, c] };
  };
  anneau("yaw");
  anneau("pitch");
  anneau("roll");
  {
    const a = el("path", { class: "ombre" }),
      b = el("path", { class: "trace" }),
      t = el("path", { class: "tete", d: "M0-15L9 1H-9z" }),
      c = el("circle", { class: "prise", r: 17 });
    g.lift = { e: groupe("lift", a, b, t, c), a, b, t, c };
  }
  {
    const t = el("path", { class: "tete", d: "M-7-7H7V7H-7z" }),
      c = el("circle", { class: "prise", r: 16 });
    g.size = { e: groupe("size", t, c), t, c };
  }
  const DIT = {
    yaw: ["Turn it", "Pull the ring round. Shift goes by 15 degrees."],
    pitch: ["Tip it forward or back", "Pull the ring round. Shift goes by 15 degrees."],
    roll: ["Tip it to one side", "Pull the ring round. Shift goes by 15 degrees."],
    lift: ["Raise or sink it", "Pull up and it flies, push down and it sinks into the ground."],
    size: ["Larger or smaller", "Pull away from the middle, or towards it."],
  };
  let L = [],
    bascule = false,
    main = null,
    au = null;
  const px = (x, y, z) => {
    const q = o.R.projette(o.vue().cam, x, y, z);
    return q && [q[0] * s.clientWidth, q[1] * s.clientHeight];
  };
  /** the middle of a piece, and its reach when it is held by one end, as walls often are : round the point it hangs from, the ring would run across its body and a hand that pulls the wall would turn it */
  const milieu = (c, i) => {
    const m = c.sc.modeles[i.m];
    if (i.s === "mont" || i.ville || !m?.lo) return [i.p[0], i.p[2]];
    const u = (m.lo[0] + m.hi[0]) / 2,
      w = (m.lo[2] + m.hi[2]) / 2,
      a = (m.hi[0] - m.lo[0]) / 2,
      b = (m.hi[2] - m.lo[2]) / 2;
    if (Math.hypot(u, w) < 0.15 * Math.hypot(a, b)) return [i.p[0], i.p[2]];
    const M = c.mDe(i);
    return [
      i.p[0] + u * M[0] + w * M[6],
      i.p[2] + u * M[2] + w * M[8],
      Math.hypot(a * Math.hypot(M[0], M[2]), b * Math.hypot(M[6], M[8])),
    ];
  };
  /** where they stand now : the middle, the reach, and the three rings as pairs of directions */
  function pose() {
    const c = o.carte(),
      I = L.map((id) => c.inst.get(id)).filter(Boolean);
    if (!I.length) return null;
    const n = I.length,
      C = I.map((i) => milieu(c, i)),
      x = C.reduce((a, q) => a + q[0], 0) / n,
      z = C.reduce((a, q) => a + q[1], 0) / n,
      y = I.reduce((a, i) => a + c.yDe(i), 0) / n,
      t = n === 1 ? tenueDe(c, I[0]) : { rot: [0, main?.tour || 0, 0], size: [1, 1, 1], lift: 0 },
      large = Math.max(
        ...I.map((i, k) => Math.hypot(C[k][0] - x, C[k][1] - z) + (C[k][2] ?? (i.s === "mont" ? 0.6 : 1) * c.rayon(i))),
      ),
      haut = Math.max(
        ...I.map(
          (i) => c.yDe(i) + (i.s === "mont" ? c.haut(i.p[0], i.p[2]) * 0 : 0) + Math.max(0.1, c.hauteurObjet(i)),
        ),
      ),
      l = o.cam().l;
    const Y = dressee([0, t.rot[1], 0], [1, 1, 1]),
      P = dressee([t.rot[0], t.rot[1], 0], [1, 1, 1]);
    return {
      x,
      y,
      z,
      t,
      n,
      i: I[0],
      sol: n === 1 ? c.haut(I[0].p[0], I[0].p[2]) : c.haut(x, z),
      r: borne(large * 1.12, l * 0.035, l * 0.3),
      haut: Math.min(haut, y + l * 0.22),
      l,
      axes: {
        yaw: [
          [1, 0, 0],
          [0, 0, -1],
        ],
        pitch: [
          [0, 1, 0],
          [Y[6], Y[7], Y[8]],
        ],
        roll: [
          [P[0], P[1], P[2]],
          [P[3], P[4], P[5]],
        ],
      },
    };
  }
  /** the piece as it stands on the screen, as the outline of its box, and what lies inside it : the far side of a ring passes behind, is not drawn there and does not take the hand, which wants the piece itself */
  const corps = (q) => {
    const c = o.carte(),
      m = c.sc.modeles[q.i.m];
    if (q.n !== 1 || q.i.s === "mont" || !m?.lo) return null;
    const M = c.mDe(q.i),
      y = c.yDe(q.i),
      S = [];
    for (const u of [m.lo[0], m.hi[0]])
      for (const v of [Math.max(0, m.lo[1]), m.hi[1]])
        for (const w of [m.lo[2], m.hi[2]]) {
          const p = px(
            q.i.p[0] + u * M[0] + v * M[3] + w * M[6],
            y + u * M[1] + v * M[4] + w * M[7],
            q.i.p[2] + u * M[2] + v * M[5] + w * M[8],
          );
          if (!p) return null;
          S.push(p);
        }
    S.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const tour = (L) => {
        const h = [];
        for (const p of L) {
          while (
            h.length > 1 &&
            (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0
          )
            h.pop();
          h.push(p);
        }
        h.pop();
        return h;
      },
      H = [...tour(S), ...tour([...S].reverse())],
      m0 = px(q.x, q.y, q.z);
    if (!m0 || H.length < 3) return null;
    return (p) =>
      p[1] < m0[1] &&
      H.every((a, i) => {
        const b = H[(i + 1) % H.length];
        return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0;
      });
  };
  const point = (q, k, a, f = 1) => {
    const [u, v] = q.axes[k],
      C = Math.cos(a) * q.r * f,
      S = Math.sin(a) * q.r * f,
      m = k === "yaw" ? 0 : (q.haut - q.y) * 0.4;
    return px(q.x + u[0] * C + v[0] * S, q.y + m + u[1] * C + v[1] * S, q.z + u[2] * C + v[2] * S);
  };
  function suis() {
    const q = L.length ? pose() : null;
    s.classList.toggle("on", !!q && !main?.cache);
    if (!q) return;
    au = q;
    const f = o.fige?.(q) || {},
      montre = (k, v) => g[k].e.classList.toggle("on", !!v);
    for (const k of ["yaw", "pitch", "roll"]) {
      const on = k === "yaw" ? true : bascule && q.n === 1 && !f.droit;
      montre(k, on);
      if (!on) continue;
      const e = k === "yaw" ? 1 : k === "pitch" ? 0.92 : 0.84,
        dans = k === "yaw" && main?.k !== "yaw" ? corps(q) : null;
      let d = "",
        leve = true;
      for (let i = 0; i <= N; i++) {
        const p = point(q, k, (i / N) * 2 * Math.PI, e);
        if (!p) {
          d = "";
          break;
        }
        if (dans?.(p)) {
          leve = true;
          continue;
        }
        d += (leve ? "M" : "L") + p[0].toFixed(1) + " " + p[1].toFixed(1);
        leve = false;
      }
      g[k].P.forEach((e) => e.setAttribute("d", d));
    }
    const h0 = px(q.x, q.haut, q.z),
      h1 = px(q.x, q.haut + q.l * 0.075, q.z),
      h = h0 && h1 && !f.pose;
    montre("lift", h);
    if (h) {
      const dx = h1[0] - h0[0],
        dy = h1[1] - h0[1],
        n = Math.hypot(dx, dy),
        k = n < 34 ? 34 / Math.max(n, 1) : 1,
        u = n < 1 ? [h0[0], h0[1] - 34] : [h0[0] + dx * k, h0[1] + dy * k],
        d = `M${h0[0].toFixed(1)} ${h0[1].toFixed(1)}L${u[0].toFixed(1)} ${u[1].toFixed(1)}`;
      g.lift.a.setAttribute("d", d);
      g.lift.b.setAttribute("d", d);
      for (const e of [g.lift.t, g.lift.c])
        e.setAttribute("transform", `translate(${u[0].toFixed(1)} ${u[1].toFixed(1)})`);
    }
    const a = ((o.cam().cap - 38) * Math.PI) / 180,
      b = point(q, "yaw", -a, 1.32);
    montre("size", b);
    if (b)
      for (const e of [g.size.t, g.size.c])
        e.setAttribute(
          "transform",
          `translate(${b[0].toFixed(1)} ${b[1].toFixed(1)})` + (e === g.size.t ? " rotate(45)" : ""),
        );
    const e0 = px(q.x, q.sol, q.z),
      e1 = px(q.x, q.y, q.z),
      vole = q.i.s !== "mont" && Math.abs(q.y - q.sol) > 0.08 && e0 && e1;
    file.classList.toggle("on", !!vole);
    pied.classList.toggle("on", !!vole);
    if (vole) {
      file.setAttribute("d", `M${e0[0].toFixed(1)} ${e0[1].toFixed(1)}L${e1[0].toFixed(1)} ${e1[1].toFixed(1)}`);
      pied.setAttribute("cx", e0[0].toFixed(1));
      pied.setAttribute("cy", e0[1].toFixed(1));
    }
  }
  const nomme = (t, e) => {
    const r = o.hote.getBoundingClientRect();
    chip.textContent = t;
    chip.style.transform = `translate(${(e.clientX - r.left + 18).toFixed(0)}px,${(e.clientY - r.top - 34).toFixed(0)}px)`;
    chip.classList.add("on");
  };
  function saisit(k, e) {
    if (e.button || main || !au) return;
    e.preventDefault();
    e.stopPropagation();
    if (!o.prend()) return;
    const q = au,
      c = o.carte(),
      r = s.getBoundingClientRect(),
      m = [e.clientX - r.left, e.clientY - r.top],
      C = px(q.x, q.y, q.z) || m,
      cible = e.currentTarget;
    cible.setPointerCapture(e.pointerId);
    g[k].e.classList.add("tenue");
    s.classList.add("pris");
    main = { k, m, q, t0: structuredClone(q.t), d: 0, tour: 0, a: 0, op: null };
    if (k in q.axes) {
      let dm = 1e9;
      for (let i = 0; i < N; i++) {
        const p = point(q, k, (i / N) * 2 * Math.PI, k === "yaw" ? 1 : 0.9),
          d = p ? Math.hypot(p[0] - m[0], p[1] - m[1]) : 1e9;
        if (d < dm) {
          dm = d;
          main.a = (i / N) * 2 * Math.PI;
        }
      }
    }
    const d0 = Math.max(12, Math.hypot(m[0] - C[0], m[1] - C[1]));
    const base = q.n === 1 ? { op: "move", target: L[0] } : { op: "move", targets: [...L] };
    cible.onpointermove = (e) => {
      const M = [e.clientX - r.left, e.clientY - r.top],
        dx = M[0] - main.m[0],
        dy = M[1] - main.m[1];
      let op = null;
      if (k in q.axes) {
        const e0 = 0.04,
          a = point(q, k, main.a - e0),
          b = point(q, k, main.a + e0);
        if (!a || !b) return;
        const tx = (b[0] - a[0]) / (2 * e0),
          ty = (b[1] - a[1]) / (2 * e0),
          n = Math.max(tx * tx + ty * ty, 900),
          da = borne((dx * tx + dy * ty) / n, -0.5, 0.5);
        main.a += da;
        main.d += (da * 180) / Math.PI;
        const j = { pitch: 0, yaw: 1, roll: 2 }[k],
          pas = e.shiftKey ? 15 : 1;
        let v;
        if (q.n === 1) {
          v = Math.round((main.t0.rot[j] + main.d) / pas) * pas;
          v = ((((v + 180) % 360) + 360) % 360) - 180;
          const rot = [...main.t0.rot];
          rot[j] = v;
          op = { ...base, rot };
        } else {
          v = Math.round(main.d / pas) * pas;
          main.tour = v;
          op = { ...base, turn: v };
        }
        nomme(`${Math.round(v)}\u00b0`, e);
      } else if (k === "lift") {
        const a = px(q.x, q.y, q.z),
          b = px(q.x, q.y + 1, q.z);
        if (!a || !b) return;
        const vx = b[0] - a[0],
          vy = b[1] - a[1],
          n = Math.max(vx * vx + vy * vy, 60);
        main.d += (dx * vx + dy * vy) / n;
        let v = main.d;
        if (q.n === 1) {
          v = main.t0.lift + main.d;
          if (main.t0.hold !== "fixed" && Math.abs(v) < q.l * 0.004) v = 0;
          v = net(e.shiftKey ? Math.round(v * 2) / 2 : v);
          op = { ...base, lift: v };
        } else {
          v = net(v);
          op = { ...base, raise: v };
        }
        nomme(
          q.n === 1 && main.t0.hold !== "fixed" && !v
            ? "on the ground"
            : `${v > 0 && main.t0.hold !== "fixed" ? "+" : ""}${v.toFixed(2)}`,
          e,
        );
      } else {
        const f = borne(Math.hypot(M[0] - C[0], M[1] - C[1]) / d0, 0.05, 20);
        if (q.n === 1) {
          const m0 = Math.max(...main.t0.size),
            v = e.shiftKey ? Math.max(0.1, Math.round(m0 * f * 10) / 10) / m0 : f,
            size = main.t0.size.map((w) => net(borne(w * v, 0.02, 40)));
          op = { ...base, size };
          nomme(`${Math.round(Math.max(...size) * 100)} %`, e);
        } else {
          op = { ...base, grow: net(f) };
          nomme(`\u00d7 ${f.toFixed(2)}`, e);
        }
      }
      main.m = M;
      main.op = op;
      if (op) o.vif(op);
    };
    const fin = (annule) => {
      cible.onpointermove = cible.onpointerup = cible.onlostpointercapture = null;
      g[k].e.classList.remove("tenue");
      s.classList.remove("pris");
      chip.classList.remove("on");
      const m = main;
      main = null;
      lacher = null;
      o.fin(annule || !m.op);
    };
    cible.onpointerup = () => fin(false);
    cible.onlostpointercapture = () => fin(true);
    lacher = () => fin(true);
  }
  let lacher = null;
  for (const k in g) {
    const p = g[k].e.querySelector(".prise");
    p.addEventListener("pointerdown", (e) => saisit(k, e));
    o.explique(p, { n: DIT[k][0], a: DIT[k][1] });
  }
  return {
    montre(l) {
      L = l;
      suis();
    },
    suis,
    bascule(v) {
      if (v !== undefined) bascule = v;
      return bascule;
    },
    tenu: () => !!main,
    lache: () => lacher?.(),
  };
}
