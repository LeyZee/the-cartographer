// lumiere-vue.js - the light workshop : pull the sun and the mist on a small landscape, pick a light, pour it over the lands, set it to the last detail, mix two of them.
// Every hand here ends in one gesture "light" of the map : what is moved is seen at once, what is let go is done, and one undo takes it back.
import { html as nu } from "./elements.js";
import { CIELS, FINS, TEMPS, cleCiel, lisCiel, melange, pourEcran, reglages, valeur } from "./ciels.js";
import { vignette } from "./ciels-vue.js";
const html = (t, { html: h, ...a } = {}, ...k) => {
  const e = nu(t, a, ...k);
  if (h) e.innerHTML = h;
  return e;
};
const borne = (v, a, b) => Math.min(b, Math.max(a, v)),
  svg = (d, c = "") =>
    `<svg viewBox="0 0 24 24"${c && ` class="${c}"`} fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  wind: '<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3"/>',
  rain: '<path d="M6 12a4 4 0 1 1 1-8 5 5 0 0 1 9 2 3 3 0 0 1 0 6zM8 15l-1 4M12 15l-1 4M16 15l-1 4"/>',
  snow: '<path d="M12 3v18M4 7l16 10M20 7L4 17"/>',
  dry: '<circle cx="12" cy="9" r="4"/><path d="M3 18q4-4 9 0t9 0"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M5 19l2-2"/>',
  shadows: '<path d="M8 3h6v10H8zM8 13l-5 7h7l4-7"/>',
  sky: '<path d="M6 17a4 4 0 0 1 0-8 6 6 0 0 1 11-1 4.500 4.500 0 0 1 1 9z"/>',
  mist: '<path d="M3 8c3-3 5-3 8 0s5 3 10 0M3 13c3-3 5-3 8 0s5 3 10 0M3 18c3-3 5-3 8 0s5 3 10 0"/>',
  colours:
    '<path d="M12 3a9 9 0 1 0 0 18c2 0 2-1.500 1.500-2.500-.8-1.700.3-3 2-3H18a3 3 0 0 0 3-3c0-5-4-9.500-9-9.500z"/><circle cx="8" cy="9" r="1"/><circle cx="13" cy="7" r="1"/><circle cx="7" cy="14" r="1"/>',
  undo: '<path d="M8 5L4 9l4 4M4 9h9a5 5 0 0 1 0 10H9"/>',
  eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM4 20L20 4"/>',
  die: '<path d="M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10"/>',
  keep: '<path d="M6 3h12v18l-6-5-6 5z"/>',
  share: '<path d="M12 15V3M8 7l4-4 4 4M5 12v8h14v-8"/>',
  open: '<path d="M12 3v12M8 11l4 4 4-4M5 12v8h14v-8"/>',
  map: '<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14"/>',
  bin: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const MOTS = { wind: "Fair wind", rain: "Rain", snow: "Snow", dry: "Dry wind" },
  IDEES = { sun: "Sun", shadows: "Shadows", sky: "Sky", mist: "Mist", colours: "Colours", weather: "Weather" },
  IDI = { weather: "rain" },
  VU = "Not seen in the game yet";
const base = (l) => {
    const { set, ...q } = l;
    return reglages(q);
  },
  touche = (l, k) => (k === "weather" ? !!l.weather : l.set?.[k] != null),
  nomDe = (l) => l.name || CIELS[l.mood].name;
/** a light with one more setting ; null takes the setting back to what it is in this light */
const avec = (l, S) => {
  const { set, ...q } = l,
    n = { ...set };
  for (const k in S)
    if (k === "weather") q.weather = S[k];
    else if (S[k] == null) delete n[k];
    else n[k] = S[k];
  if (S.weather === null) delete q.weather;
  return lisCiel({ ...q, ...(Object.keys(n).length ? { set: n } : {}) });
};
/** another light, drawn within what the game uses */
export const hasard = (l, d = Math.random) => {
  const L = Object.keys(CIELS).filter((m) => m !== l.mood),
    mood = L[Math.min(L.length - 1, (d() * L.length) | 0)],
    q = reglages({ mood }),
    S = {};
  for (const [k, a] of [
    ["strength", 0.5],
    ["haze", 0.6],
    ["inside", 0.4],
    ["vivid", 0.15],
  ])
    S[k] = borne(q[FINS[k].k] * 2 ** ((d() * 2 - 1) * a), FINS[k].min, FINS[k].max);
  return lisCiel({ mood, set: S });
};
/** colours of the palette : across the hue, down the paler ones */
const teinte = (u, v, pale) => {
    const t = [Math.abs(((u * 6) % 6) - 3) - 1, 2 - Math.abs(u * 6 - 2), 2 - Math.abs(u * 6 - 4)].map((x) =>
        borne(x, 0, 1),
      ),
      f = (1 - v) * pale;
    return t.map((q) => 1 - f + q * f);
  },
  ouTeinte = (c, pale) => {
    const [r, g, b] = c,
      a = Math.max(r, g, b, 1e-6),
      z = Math.min(r, g, b),
      q = a - z || 1e-6,
      t = (a === r ? ((g - b) / q + 6) % 6 : a === g ? (b - r) / q + 2 : (r - g) / q + 4) / 6;
    return [t, 1 - (a - z) / a / pale];
  };
const PEINTES = new Map(),
  peinte = (l, w, h) => {
    const c = html("canvas", { width: w, height: h, "aria-hidden": "true" }),
      k = cleCiel(l) + w;
    if (!PEINTES.has(k)) {
      if (PEINTES.size > 400) PEINTES.clear();
      const o = html("canvas", { width: w, height: h }),
        s = reglages(l);
      vignette(o, pourEcran(s), s.temps);
      PEINTES.set(k, o);
    }
    c.getContext("2d").drawImage(PEINTES.get(k), 0, 0);
    return c;
  };

/** H, what the window lends : portee() -> { title, light, given, whole } or null ; montre(light or null) ; pose(light or null) ; dit(text, wrong) ; survol(event) -> region id or 0 ; couvre(ids) -> the regions that a pour over these takes ; anneaux(ids) ; verse(ids, light) ; relu() draws the sheet again */
export function atelier(H) {
  let onglet = "lights",
    idee = "sun",
    duo = null,
    miens = null,
    foyer = null,
    parole = null,
    versement = null;
  const range = async (L) => {
      const r = await fetch("/api/lights", {
          method: "POST",
          headers: { "content-type": "application/json", "x-cartographe": "1" },
          body: JSON.stringify({ lights: L }),
        }),
        q = await r.json();
      if (!r.ok) throw Error(q.error);
      miens = q;
    },
    garde = (L, mot) =>
      range(L)
        .then(() => {
          H.relu();
          H.dit(mot);
        })
        .catch((e) => H.dit(e.message, true));
  const lire = () => {
    if (miens) return;
    miens = [];
    fetch("/api/lights")
      .then((r) => (r.ok ? r.json() : []))
      .then((l) => {
        miens = l;
        if (l.length && onglet !== "workshop") H.relu();
      })
      .catch(() => {});
  };
  /** hold a light and carry it over the map ; without a move it is a click */
  function porte(e, d, l, clic) {
    if (d.button) return;
    let on = false,
      vus = new Set(),
      goutte = null;
    e.setPointerCapture(d.pointerId);
    const fin = (ok) => {
        e.onpointermove = e.onpointerup = e.onpointercancel = null;
        removeEventListener("keydown", echap, true);
        goutte?.remove();
        versement = null;
        H.anneaux(null);
        if (!on) return ok && clic();
        if (ok && vus.size) H.verse([...vus], l);
      },
      echap = (k) => {
        if (k.key === "Escape") {
          k.stopPropagation();
          k.preventDefault();
          fin(false);
        }
      };
    addEventListener("keydown", echap, true);
    versement = fin;
    e.onpointermove = (m) => {
      if (!on && Math.hypot(m.clientX - d.clientX, m.clientY - d.clientY) < 6) return;
      if (!on) {
        on = true;
        goutte = html("div", { class: "goutte" }, peinte(l, 188, 116));
        document.body.append(goutte);
        H.montre(null);
      }
      goutte.style.left = m.clientX + "px";
      goutte.style.top = m.clientY + "px";
      const r = H.survol(m);
      if (r && !vus.has(r)) {
        for (const q of H.couvre([r])) vus.add(q);
        H.anneaux([...vus]);
        H.dit(
          `${nomDe(l)}: ${vus.size} land${vus.size > 1 ? "s" : ""}. Let go to light ${vus.size > 1 ? "them" : "it"}, Esc to give up`,
          false,
          6000,
        );
      }
    };
    e.onpointerup = () => fin(true);
    e.onpointercancel = () => fin(false);
  }
  const outil = (i, n, f, t) =>
    html("button", { class: "outil", title: t, onclick: f, html: svg(IC[i]) + `<span>${n}</span>` });
  const partage = (l) => {
    const n = nomDe(l),
      a = html("a", {
        href: URL.createObjectURL(
          new Blob([JSON.stringify({ cartographer: "light", ...l, name: n }, null, 1)], { type: "application/json" }),
        ),
        download:
          n
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") + ".light.json",
      });
    if (a.download === ".light.json") a.download = "my.light.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    H.dit("One small file with this light in it, in your downloads. Send it to another author");
  };
  const ouvre = () => {
    const i = html("input", { type: "file", accept: ".json" });
    i.onchange = async () => {
      try {
        const f = i.files[0];
        if (!f) return;
        if (f.size > 20000) throw 0;
        const { cartographer, ...l } = JSON.parse(await f.text());
        if (cartographer !== "light") throw 0;
        const q = lisCiel(l);
        q.name ||= f.name.replace(/(\.light)?\.json$/, "").slice(0, 40);
        await garde([...miens, q], "Kept with your lights");
      } catch (e) {
        H.dit(
          e?.message ? "This light cannot be read: " + e.message : "This file is not a light of The Cartographer",
          true,
        );
      }
    };
    i.click();
  };

  return {
    get verse() {
      return !!versement;
    },
    porte,
    panneau() {
      lire();
      const P = H.portee();
      if (!P) return [];
      const L0 = P.light,
        F = html("div", { class: "lum" });
      let l = L0,
        maj = [],
        leve = null;
      const T = html("canvas", { width: 580, height: 352, "aria-hidden": "true" });
      const mots = () => {
          const s = Object.keys(FINS)
            .filter((k) => touche(l, k))
            .map((k) => FINS[k].n.toLowerCase());
          if (l.weather) s.push("weather");
          return (
            nomDe(l) + (s.length ? ", changed: " + (s.length > 3 ? s.length + " settings" : s.join(" \u00b7 ")) : "")
          );
        },
        parle = (t) => {
          M.textContent = t || mots();
        },
        M = html("p", { class: "dit", "aria-live": "polite" });
      /** a light under the hand : seen everywhere, not done yet */
      const vois = (q) => {
          l = q;
          peint();
          H.montre(q);
          parle();
        },
        pose = (q, k) => {
          foyer = k || null;
          if (cleCiel(q) === cleCiel(L0) && (q?.name || "") === (L0.name || "") && P.given) {
            H.montre(null);
            l = L0;
            peint();
            return parle();
          }
          H.pose(q);
        };
      let prevu = 0;
      const peint = () => {
        if (!prevu)
          prevu = requestAnimationFrame(() => {
            prevu = 0;
            dessine();
          });
      };
      const dessine = () => {
        const s = reglages(l),
          b = base(l),
          w = borne((1 - s.soleil[2] / Math.max(0.01, s.soleil[0]) / (b.soleil[2] / b.soleil[0])) * 3, -1, 1),
          m = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)),
          c = w < 0 ? m([246, 214, 119], [205, 226, 246], -w) : m([246, 214, 119], [240, 142, 60], w),
          y = 74 - borne(Math.log2(s.brume / b.brume), -1.2, 1.2) * 11;
        vignette(T, pourEcran(s), s.temps);
        S.firstElementChild.style.transform = `scale(${borne(1 + Math.log2(s.force / b.force) * 0.5, 0.6, 1.5)})`;
        S.querySelector("g").setAttribute("fill", `rgb(${c})`);
        B.style.top = y + "%";
        plus.style.top = y - 15 + "%";
        moins.style.top = y + 15 + "%";
        W.innerHTML = svg(IC[s.temps]) + `<span>${MOTS[s.temps]}</span>`;
        for (const f of maj) f(s);
      };
      // ---- hands on the picture
      const sens = (c, t, x, y) => html("span", { class: "sens " + c, style: `left:${x}%;top:${y}%` }, t),
        plus = sens("b", "thicker", 50, 59),
        moins = sens("b", "thinner", 50, 89);
      const S = html("button", {
          class: "prise soleil",
          "data-k": "sun",
          "aria-label":
            "Sun, its strength and its warmth. The hour does not change. Arrow keys: up stronger, down weaker, right warmer, left colder",
          html: '<svg viewBox="0 0 44 44" aria-hidden="true"><g stroke="#6d4a16" stroke-width="1.4"><path d="M22 1l3 8h-6zM22 43l3-8h-6zM1 22l8-3v6zM43 22l-8-3v6zM7 7l8 4-4 4zM37 7l-4 8-4-4zM7 37l4-8 4 4zM37 37l-8-4 4-4z"/><circle cx="22" cy="22" r="10.5"/></g></svg>',
        }),
        B = html("button", {
          class: "prise brume",
          "data-k": "mist",
          "aria-label": "Mist. Arrow keys: up thicker, down thinner",
          html: '<svg viewBox="0 0 38 16" fill="none" stroke="#342114" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 5c4-4 7-4 11 0s7 4 11 0 7-4 11 0M6 12c3-3 6-3 9 0s6 3 9 0 5-3 8 0"/></svg>',
        });
      const W = html("button", {
          class: "temps",
          title: "Click for another weather",
          onclick: () => {
            const O = Object.keys(TEMPS),
              s = reglages(l).temps;
            pose(avec(l, { weather: O[(O.indexOf(s) + 1) % 4] }));
          },
        }),
        tableau = html(
          "div",
          { class: "tableau" },
          T,
          S,
          B,
          W,
          sens("s", "stronger", 26, 7),
          sens("s", "weaker", 26, 49),
          sens("s", "colder", 9, 27),
          sens("s", "warmer", 44, 27),
          plus,
          moins,
        );
      const soleil = (o, x, y) => {
          const s = reglages(o),
            t = borne(x / 80, -1, 1) * 0.16,
            c = [s.soleil[0] * (1 + t), s.soleil[1], s.soleil[2] * (1 - t * 1.6)].map((v) => borne(v, 0, 1));
          return avec(o, { strength: borne(s.force * 2 ** (y / 70), 15e3, 12e4), colour: c });
        },
        brume = (o, x, y) => {
          const s = reglages(o);
          return avec(o, { haze: borne(s.brume * 2 ** (y / 25), 0.4, 4), clear: borne(s.net - y * 0.7, 10, 80) });
        };
      const prend = (e, cls, dire, f) => {
        const on = () => {
            tableau.classList.add(cls);
            parle(dire);
          },
          off = () => {
            if (!e.onpointermove) {
              tableau.classList.remove(cls);
              parle();
            }
          };
        e.onpointerenter = e.onfocus = on;
        e.onpointerleave = off;
        e.onblur = () => {
          off();
          if (leve) {
            leve = null;
            pose(l, null);
          }
        };
        e.onpointerdown = (d) => {
          if (d.button) return;
          const o = l;
          let bouge = false;
          e.setPointerCapture(d.pointerId);
          e.onpointermove = (m) => {
            const x = m.clientX - d.clientX,
              y = d.clientY - m.clientY;
            if (!bouge && Math.hypot(x, y) < 3) return;
            bouge = true;
            vois(f(o, x, y));
          };
          e.onpointerup = () => {
            e.onpointermove = e.onpointerup = e.onpointercancel = null;
            if (bouge) pose(l, e.dataset.k);
          };
          e.onpointercancel = () => {
            e.onpointermove = e.onpointerup = e.onpointercancel = null;
            vois(o);
            H.montre(null);
          };
        };
        e.onkeydown = (k) => {
          const d = { ArrowUp: [0, 7], ArrowDown: [0, -7], ArrowRight: [8, 0], ArrowLeft: [-8, 0] }[k.key];
          if (!d) return;
          k.preventDefault();
          k.stopPropagation();
          leve = k.key;
          vois(f(l, ...d));
        };
        e.onkeyup = (k) => {
          if (leve === k.key) {
            leve = null;
            pose(l, e.dataset.k);
          }
        };
      };
      prend(
        S,
        "main-s",
        "Pull the sun: up for a stronger one, right for a warmer one. The hour stays the same",
        soleil,
      );
      prend(B, "main-b", "Pull the mist up or down", brume);

      /** a slider : the golden mark is the usual value of the game */
      const glisse = (cle, nom, { pos, mot, usuel, vers }) => {
        const p = html("i", { class: "p" }),
          b = html("b"),
          s = html(
            "div",
            {
              class: "glisse",
              tabindex: 0,
              role: "slider",
              "data-k": cle,
              "aria-label": nom,
              "aria-valuemin": 0,
              "aria-valuemax": 100,
            },
            html("i"),
            p,
            usuel != null
              ? html("i", { class: "h", style: `left:${usuel * 100}%`, title: "The usual value in the game" })
              : "",
            b,
          ),
          ou = (m) => {
            const r = s.getBoundingClientRect(),
              q = borne((m.clientX - r.left) / r.width, 0, 1);
            return usuel != null && Math.abs(q - usuel) < 0.018 ? usuel : q;
          };
        s.onpointerdown = (d) => {
          if (d.button) return;
          s.setPointerCapture(d.pointerId);
          const o = l;
          vois(vers(ou(d)));
          s.onpointermove = (m) => vois(vers(ou(m)));
          s.onpointerup = () => {
            s.onpointermove = s.onpointerup = s.onpointercancel = null;
            pose(l, cle);
          };
          s.onpointercancel = () => {
            s.onpointermove = s.onpointerup = s.onpointercancel = null;
            vois(o);
            H.montre(null);
          };
        };
        s.onkeydown = (k) => {
          const x = { ArrowRight: 0.02, ArrowUp: 0.02, ArrowLeft: -0.02, ArrowDown: -0.02 }[k.key];
          if (!x) return;
          k.preventDefault();
          k.stopPropagation();
          leve = k.key;
          vois(vers(borne(pos(reglages(l)) + x, 0, 1)));
        };
        s.onkeyup = (k) => {
          if (leve === k.key) {
            leve = null;
            pose(l, cle);
          }
        };
        s.onblur = () => {
          if (leve) {
            leve = null;
            pose(l, null);
          }
        };
        maj.push((q) => {
          const v = borne(pos(q), 0, 1);
          p.style.width = b.style.left = v * 100 + "%";
          s.setAttribute("aria-valuenow", Math.round(v * 100));
          s.setAttribute("aria-valuetext", mot(q));
        });
        return s;
      };
      const champ = (k) => {
        const d = k === "weather" ? { n: "What falls or blows", k: "temps", mots: 1 } : FINS[k],
          e = html("div", { class: "reg" }),
          o = html("output"),
          nom = html("span", { class: "n" }, d.n);
        if (!d.seen)
          nom.append(html("span", { class: "neuf", title: VU, role: "img", "aria-label": VU, html: svg(IC.eye) }));
        e.append(
          nom,
          o,
          html("button", {
            class: "r",
            title: "As it was in this light",
            "aria-label": `${d.n}: as it was in this light`,
            onclick: () => pose(avec(l, { [k]: null })),
            html: svg(IC.undo),
          }),
        );
        maj.push(() => e.classList.toggle("touche", touche(l, k)));
        if (d.min != null) {
          const pos = (v) => (d.log ? Math.log(v / d.min) / Math.log(d.max / d.min) : (v - d.min) / (d.max - d.min)),
            val = (p) => (d.log ? d.min * (d.max / d.min) ** p : d.min + p * (d.max - d.min));
          e.append(
            glisse(k, d.n, {
              pos: (s) => pos(s[d.k]),
              mot: (s) => d.f(s[d.k]),
              usuel: pos(d.usual),
              vers: (p) => avec(l, { [k]: borne(val(p), d.min, d.max) }),
            }),
          );
          maj.push((s) => {
            o.value = d.f(s[d.k]);
          });
        } else if (d.rgb) {
          const w = 140,
            h = 31,
            c = html("canvas", { width: w, height: h, "aria-hidden": "true" }),
            x = c.getContext("2d"),
            I = x.createImageData(w, h),
            b = html("b"),
            R = html(
              "div",
              {
                class: "palette",
                tabindex: 0,
                role: "slider",
                "data-k": k,
                "aria-label": d.n,
                title: "Across: the colour. Down: paler",
              },
              c,
              b,
            );
          for (let j = 0; j < h; j++)
            for (let i = 0; i < w; i++)
              I.data.set([...teinte(i / w, j / h, d.pale).map((q) => q * 255), 255], (j * w + i) * 4);
          x.putImageData(I, 0, 0);
          let lieu = null;
          const fort = (q) => Math.max(...reglages(q)[d.k]),
            va = (q, u, v) => {
              lieu = [u, v];
              vois(avec(q, { [k]: teinte(borne(u, 0, 0.999), v, d.pale).map((z) => borne(z * fort(q), 0, 1)) }));
            };
          R.onpointerdown = (m) => {
            if (m.button) return;
            R.setPointerCapture(m.pointerId);
            const q = l,
              f = (m) => {
                const r = R.getBoundingClientRect();
                va(q, borne((m.clientX - r.left) / r.width, 0, 0.999), borne((m.clientY - r.top) / r.height, 0, 1));
              };
            f(m);
            R.onpointermove = f;
            R.onpointerup = () => {
              R.onpointermove = R.onpointerup = R.onpointercancel = null;
              pose(l, k);
            };
            R.onpointercancel = () => {
              R.onpointermove = R.onpointerup = R.onpointercancel = null;
              vois(q);
              H.montre(null);
            };
          };
          R.onkeydown = (m) => {
            const a = { ArrowRight: [0.02, 0], ArrowLeft: [-0.02, 0], ArrowDown: [0, 0.06], ArrowUp: [0, -0.06] }[
              m.key
            ];
            if (!a) return;
            m.preventDefault();
            m.stopPropagation();
            leve = m.key;
            const [u, v] = lieu || ouTeinte(reglages(l)[d.k], d.pale);
            va(l, (u + a[0] + 1) % 1, borne(v + a[1], 0, 0.97));
          };
          R.onkeyup = (m) => {
            if (leve === m.key) {
              leve = null;
              pose(l, k);
            }
          };
          R.onblur = () => {
            if (leve) {
              leve = null;
              pose(l, null);
            }
          };
          e.append(R);
          maj.push((s) => {
            const v = s[d.k],
              [u, y] = lieu || ouTeinte(v, d.pale),
              a = Math.max(...v, 1e-6);
            b.style.left = borne(u, 0.02, 0.98) * 100 + "%";
            b.style.top = borne(y, 0.1, 0.9) * 100 + "%";
            const c = v.map((z) => Math.round((z / a) * 255));
            b.style.background = `rgb(${c})`;
            R.setAttribute("aria-valuetext", c.join(" "));
            R.setAttribute("aria-valuenow", Math.round(u * 100));
          });
        } else {
          const G = html("div", { class: "choix" + (d.mots ? " mots" : ""), role: "group", "aria-label": d.n }),
            Q = d.mots
              ? Object.keys(TEMPS).map((t) => [t, MOTS[t]])
              : Object.entries(d.among).map(([n, v]) => [n, v[0]]);
          for (const [v, n] of Q) {
            const t = html("button", { "data-k": k + ":" + v, onclick: () => pose(avec(l, { [k]: v }), k + ":" + v) });
            if (d.mots) t.innerHTML = svg(IC[v]) + `<span>${n}</span>`;
            else t.append(peinte(avec(L0, { [k]: v }), 96, 52), html("span", {}, n));
            maj.push((s) => t.setAttribute("aria-pressed", String((d.mots ? s.temps : valeur(s, k)) === v)));
            G.append(t);
          }
          e.append(G);
        }
        return e;
      };
      // ---- the three sheets
      const tuile = (q, n, m, on, plus) => {
          const t = html(
            "button",
            {
              title: m,
              "data-m": q.mood,
              "aria-pressed": String(on),
              onpointerdown(d) {
                porte(this, d, q, () => pose(q));
              },
              onkeydown: (k) => {
                if (k.key === "Enter" || k.key === " ") {
                  k.preventDefault();
                  pose(q);
                }
              },
              onpointerenter: () => {
                if (!versement) H.montre(q);
              },
              onpointerleave: () => {
                if (!versement) H.montre(null);
              },
            },
            peinte(q, 212, 124),
            html("span", {}, n),
          );
          return plus ? html("div", { class: "mien" }, t, plus) : t;
        },
        Miens = (f) => (miens || []).map((q, i) => f(q, i)),
        C = html("div", { class: "corps" });
      if (onglet === "lights") {
        C.append(
          html(
            "div",
            { class: "rang" },
            outil(
              "die",
              "Surprise me",
              () => pose(hasard(l)),
              "Another light, drawn at random within what the game uses",
            ),
            outil(
              "keep",
              "Keep it",
              () => {
                const n = miens.length + 1;
                garde(
                  [
                    ...miens,
                    { ...lisCiel(l), name: l.name && !miens.some((q) => q.name === l.name) ? l.name : "My light " + n },
                  ],
                  "Kept, on every map you open",
                );
              },
              "Keep this light with yours: it is there on every map",
            ),
          ),
        );
        C.append(html("h3", {}, "My lights"));
        if (miens?.length)
          C.append(
            html(
              "div",
              { class: "ciels" },
              ...Miens((q, i) =>
                tuile(
                  q,
                  q.name,
                  "Click to use it, or drag it onto the map",
                  cleCiel(q) === cleCiel(L0) && P.given,
                  html("button", {
                    class: "oter",
                    title: "Take it away from your lights",
                    "aria-label": `${q.name}: take it away from your lights`,
                    onclick: () =>
                      garde(
                        miens.filter((_, j) => j !== i),
                        `${q.name} is no longer kept`,
                      ),
                    html: svg(IC.bin),
                  }),
                ),
              ),
            ),
            html(
              "label",
              { class: "nom1" },
              html("span", {}, "Its name"),
              html("input", {
                type: "text",
                maxlength: 40,
                value: miens.at(-1).name,
                "aria-label": "Name of the last light you kept",
                onchange: (e) => {
                  const n = e.target.value.trim();
                  if (n) garde([...miens.slice(0, -1), { ...miens.at(-1), name: n }], "Named " + n);
                },
              }),
            ),
          );
        C.append(
          html(
            "div",
            { class: "rang" },
            outil("share", "Share", () => partage(l), "One small file with this light in it"),
            outil("open", "Open a light", ouvre, "A light that another author sent you"),
          ),
        );
        const simple = !l.set && !l.name && P.given;
        C.append(
          html("h3", {}, "Pick a light, or drag it onto the map"),
          html(
            "div",
            { class: "ciels" },
            ...Object.entries(CIELS).map(([m, q]) => tuile({ mood: m }, q.name, q.words, simple && l.mood === m)),
            html(
              "button",
              {
                class: "carte",
                title: P.whole ? "the light this map had at first" : "the light of the whole map",
                "aria-pressed": String(!P.given),
                onclick: () => H.pose(null),
              },
              html("i", { html: svg(IC.map) }),
              html("span", {}, P.whole ? "As before" : "As the map"),
            ),
          ),
        );
      }
      if (onglet === "workshop") {
        const N = Object.keys(FINS).filter((k) => FINS[k].idea === idee),
          D = idee === "weather" ? ["weather", ...N] : N;
        C.append(
          html(
            "div",
            { class: "idees", role: "group", "aria-label": "What to set" },
            ...Object.entries(IDEES).map(([k, n]) => {
              const t = html("button", {
                "data-i": k,
                "aria-pressed": String(k === idee),
                onclick: () => {
                  idee = k;
                  H.relu();
                },
                html: svg(IC[IDI[k] || k]) + `<span>${n}</span>`,
              });
              maj.push(() =>
                t.classList.toggle(
                  "touche",
                  Object.keys(FINS).some((q) => FINS[q].idea === k && touche(l, q)) ||
                    (k === "weather" && touche(l, "weather")),
                ),
              );
              return t;
            }),
          ),
          ...D.map(champ),
        );
        if (idee === "sun")
          C.append(
            html(
              "p",
              { class: "note" },
              "The sun stands at one place for the whole map, so that no shadow jumps at a border.",
            ),
          );
        C.append(
          html(
            "p",
            { class: "note" },
            html("i", { class: "or" }),
            html(
              "span",
              {},
              "The usual value in the game. The ends of each slider are the smallest and the greatest it uses.",
            ),
          ),
        );
        if (D.some((k) => k === "weather" || !FINS[k].seen))
          C.append(
            html(
              "p",
              { class: "note" },
              html("i", { class: "neuf", html: svg(IC.eye) }),
              html(
                "span",
                {},
                VU + ": this setting is written in the game's own file, its effect is still to be looked at.",
              ),
            ),
          );
      }
      if (onglet === "mix") {
        const D = (duo ||= { a: L0, b: { mood: L0.mood === "evening" ? "silver" : "evening" }, t: 0, choix: "b" }),
          X = html("div", { class: "duo" }),
          deux = () =>
            X.replaceChildren(
              ...["a", "b"].map((k) =>
                html(
                  "button",
                  {
                    "aria-pressed": String(D.choix === k),
                    title: "Then pick a light below",
                    onclick: () => {
                      D.choix = k;
                      deux();
                    },
                  },
                  peinte(D[k], 260, 150),
                  html("span", {}, nomDe(D[k])),
                ),
              ),
            ),
          va = (t) => {
            D.t = t;
            const q = melange(D.a, D.b, t);
            return q;
          };
        deux();
        maj.push(() => {
          const t = D.t;
          if (l !== L0)
            M.textContent = `${Math.round(100 - t * 100)}% ${nomDe(D.a)}, ${Math.round(t * 100)}% ${nomDe(D.b)}`;
        });
        C.append(
          X,
          glisse("mix", "From one light to the other", {
            pos: () => D.t,
            mot: () => Math.round(D.t * 100) + "%",
            vers: va,
          }),
          html(
            "p",
            { class: "note" },
            "Between the two, every setting goes part of the way. The filter, the sky and the weather change over in the middle.",
          ),
          html("h3", {}, "Mix with"),
          html(
            "div",
            { class: "ciels" },
            ...[...Miens((q) => [q, q.name]), ...Object.entries(CIELS).map(([m, q]) => [{ mood: m }, q.name])].map(
              ([q, n]) =>
                html(
                  "button",
                  {
                    "data-m": q.mood,
                    onclick: () => {
                      D[D.choix] = q;
                      if (D.t) pose(va(D.t));
                      else deux();
                    },
                  },
                  peinte(q, 212, 124),
                  html("span", {}, n),
                ),
            ),
          ),
        );
      }
      F.append(
        tableau,
        M,
        html(
          "div",
          { class: "onglets3", role: "group", "aria-label": "How to work" },
          ...[
            ["lights", "Lights"],
            ["workshop", "Workshop"],
            ["mix", "Mix two"],
          ].map(([k, n]) =>
            html(
              "button",
              {
                "data-o": k,
                "aria-pressed": String(k === onglet),
                onclick: () => {
                  onglet = k;
                  duo = null;
                  H.relu();
                },
              },
              n,
            ),
          ),
        ),
        C,
      );
      dessine();
      parle();
      if (foyer) {
        const k = foyer;
        foyer = null;
        queueMicrotask(() => F.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true }));
      }
      return [F];
    },
    oublie() {
      duo = null;
    },
  };
}
