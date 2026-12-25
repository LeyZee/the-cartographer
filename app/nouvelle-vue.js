// nouvelle-vue.js - the page of a new map : its size, typed or drawn beside the maps everybody knows, what that size means, and the land as it will begin.
import { html } from "./elements.js";
import { sceau } from "./icones.js";
import { COTE, HAUT, MINI, REFUS, faits, jauge } from "./taille.js";
import { UX, UZ, coteDe, terreDe } from "./depart.js";
/** read in the files of the game and of the mods, 24.12.2026. The silhouette of the first of the game comes from the reader's own game : none is given with the tool */
export const CONNUES = [
  ["The Old World, a mod", 2048, 1774],
  ["Immortal Empires", 1440, 970],
  ["The Realm of Chaos", 1108, 722],
  ["Season of Revelation", 400, 440],
];
const N = (n) => n.toLocaleString("en-US");
/** v : { l, h }, changed in place. change() after every change. The boxes, the reason or the warning, and the picture where the corner is dragged */
export function taille(v, change) {
  const nb = (k) =>
      html("input", {
        type: "number",
        min: MINI,
        max: k === "l" ? COTE : HAUT,
        step: k === "l" ? 2 : 1,
        value: v[k],
        "aria-label": k === "l" ? "Hexes wide" : "Hexes high",
        oninput: (e) => {
          v[k] = +e.target.value;
          suit();
        },
        onfocus: (e) => e.target.select(),
      }),
    nl = nb("l"),
    nh = nb("h"),
    dessous = html("div", { class: "dessous", "aria-live": "polite" });
  const prend = (l, h) => {
      v.l = l;
      v.h = h;
      nl.value = l;
      nh.value = h;
      suit();
    },
    boite = (w, h) => `width:${(100 * w) / COTE}%;height:${(100 * h) / HAUT}%`;
  const coin = html("i", {
      role: "slider",
      tabindex: "0",
      "aria-label": "The size of the map",
      "aria-valuemin": MINI,
      "aria-valuemax": COTE,
    }),
    vous = html("div", { class: "vous" }, coin),
    terre = html("canvas", { class: "terre", style: boite(1440, 970), "aria-hidden": "true" });
  const fond = html(
      "div",
      {},
      terre,
      html("div", { class: "borne" }),
      html("small", { class: "plafond" }, `The largest the game's formats hold: ${N(COTE)} \u00d7 ${N(HAUT)}`),
      ...CONNUES.map(([n, w, h]) =>
        html(
          "button",
          {
            class: "connue" + (w < 600 ? " petite" : ""),
            style: boite(w, h),
            "aria-label": `Take the size of ${n}`,
            onclick: () => bouge || prend(w, h),
          },
          html("span", {}, n, html("small", {}, `${N(w)} \u00d7 ${N(h)}`)),
        ),
      ),
      vous,
    ),
    echelle = html("div", { class: "echelle" }, fond);
  let bouge = false;
  const borne = (x, m) => Math.max(MINI, Math.min(m, x)),
    tire = (e) => {
      const r = fond.getBoundingClientRect();
      prend(
        borne(2 * Math.round((((e.clientX - r.left) / r.width) * COTE) / 2), COTE),
        borne(Math.round(((r.bottom - e.clientY) / r.height) * HAUT), HAUT),
      );
    };
  coin.onpointerdown = (e) => {
    e.preventDefault();
    coin.focus();
    coin.setPointerCapture(e.pointerId);
    bouge = true;
  };
  coin.onpointermove = (e) => bouge && tire(e);
  coin.onpointerup = coin.onpointercancel = () => {
    setTimeout(() => {
      bouge = false;
    });
  };
  coin.onkeydown = (e) => {
    const p = e.shiftKey ? 100 : 10,
      d = { ArrowRight: [p, 0], ArrowLeft: [-p, 0], ArrowUp: [0, p], ArrowDown: [0, -p] }[e.key];
    if (d) {
      e.preventDefault();
      e.stopPropagation();
      prend(borne((v.l || MINI) + d[0], COTE), borne((v.h || MINI) + d[1], HAUT));
    }
  };
  const suit = () => {
    const non = REFUS(v.l, v.h);
    nl.classList.toggle("mal", non?.k === "l");
    nh.classList.toggle("mal", non?.k === "h");
    vous.style.cssText = boite(Math.max(0, Math.min(v.l || 0, COTE)), Math.max(0, Math.min(v.h || 0, HAUT)));
    coin.setAttribute("aria-valuenow", v.l || 0);
    coin.setAttribute("aria-valuetext", `${v.l} \u00d7 ${v.h}`);
    const J = non ? null : jauge(v.l, v.h),
      dit = (s, c, ...f) => html("div", { class: "avis" }, sceau(s, c), html("p", {}, ...f));
    dessous.replaceChildren(
      ...(non
        ? [
            dit(
              "menace",
              "rouge",
              html("b", {}, non.dit),
              " ",
              non.pourquoi || "",
              non.prends
                ? html(
                    "button",
                    {
                      class: "fin m",
                      onclick: () => {
                        prend(non.k === "l" ? non.prends : v.l, non.k === "h" ? non.prends : v.h);
                        (non.k === "l" ? nl : nh).focus();
                      },
                    },
                    html("span", {}, non.mot),
                  )
                : null,
            ),
          ]
        : [
            ...(J.niveau ? [dit("savoir", "miel", html("b", {}, J.dit))] : []),
            html(
              "dl",
              { class: "faits" },
              ...faits(v.l, v.h).flatMap(([a, b]) => [html("dt", {}, a), html("dd", {}, b)]),
            ),
          ]),
    );
    change();
  };
  /** the lands of Immortal Empires, once this computer's game has shown them. s : { w, h, bits } one byte a point, 1 is land, row 0 is the north */
  const silhouette = (s) => {
    terre.width = s.w;
    terre.height = s.h;
    const x = terre.getContext("2d"),
      im = x.createImageData(s.w, s.h);
    s.bits.forEach((q, i) => {
      if (q) im.data.set([106, 80, 55, 255], i * 4);
    });
    x.putImageData(im, 0, 0);
  };
  return {
    champs: html("div", { class: "mesures" }, nl, html("small", {}, "wide"), "\u00d7", nh, html("small", {}, "high")),
    dessous,
    echelle,
    suit,
    silhouette,
    bon: () => !REFUS(v.l, v.h),
  };
}
/** the land as it will begin, by the calculation that builds it. bords() changes the sides where the sea lies */
export function commence(v, nom, change) {
  const cv = html("canvas", { "aria-hidden": "true" }),
    mot = html("p", { class: "legende" }),
    COTES = [
      ["n", "north"],
      ["w", "west"],
      ["e", "east"],
      ["s", "south"],
    ],
    bords = COTES.map(([k, n]) =>
      html(
        "button",
        {
          class: k,
          "aria-pressed": v.bords.includes(k),
          "aria-label": "Sea to the " + n,
          title: "Sea to the " + n,
          onclick: (e) => {
            v.bords = [..."nesw"].filter((q) => (q === k ? !v.bords.includes(k) : v.bords.includes(q))).join("");
            e.currentTarget.setAttribute("aria-pressed", v.bords.includes(k));
            change();
          },
        },
        html("span", {}, n[0].toUpperCase()),
      ),
    );
  const cadre = html("div", { class: "commence" }, html("div", { class: "carton" }, cv, ...bords), mot);
  let quand = 0;
  const peint = () => {
    const W = v.l,
      H = v.h,
      LX = W * UX,
      LZ = H * UZ,
      k = Math.min(300 / LX, 150 / LZ),
      w = Math.max(24, Math.round(LX * k)),
      h = Math.max(24, Math.round(LZ * k)),
      t = (W * H < 1.5e5 ? coteDe : terreDe)(nom() || "new", W, H, v.depart, v.depart === "land" ? v.bords : ""),
      x = cv.getContext("2d"),
      d = 2; // on a very large map a hex is smaller than a dot of this picture : what the sea takes from it cannot be seen
    cv.width = w * d;
    cv.height = h * d;
    cv.style.cssText = `width:${w}px;height:${h}px`;
    const im = x.createImageData(w * d, h * d),
      pas = LX / (w * d);
    for (let j = 0; j < h * d; j++)
      for (let i = 0; i < w * d; i++) {
        const q = t(((i + 0.5) / (w * d)) * LX, LZ - ((j + 0.5) / (h * d)) * LZ),
          g = (((i * 7 + j * 13) % 11) - 5) * 0.5,
          c =
            Math.abs(q) < pas
              ? [92, 70, 48]
              : q > 0
                ? q < 2.5
                  ? [222, 205, 152]
                  : [184, 184, 118]
                : q > -2.5
                  ? [146, 178, 180]
                  : [120, 157, 166];
        im.data.set([c[0] + g, c[1] + g, c[2] + g, 255], (j * w * d + i) * 4);
      }
    x.putImageData(im, 0, 0);
    mot.textContent =
      v.depart === "sea"
        ? "Open water. Raise the land where you want it."
        : v.depart === "island"
          ? "This is its coast. Another name gives another coast."
          : v.bords
            ? "This is its coast. Another name gives another coast."
            : "Land to every edge. Press a side to put the sea there.";
  };
  /** later : while a name is typed or a corner dragged, only the last one is painted */
  return {
    cadre,
    suit: (vite = false) => {
      cadre.hidden = v.depart === "heights" || !!REFUS(v.l, v.h);
      for (const b of bords) b.hidden = v.depart !== "land";
      clearTimeout(quand);
      if (!cadre.hidden) quand = setTimeout(peint, vite ? 0 : 120);
    },
  };
}
