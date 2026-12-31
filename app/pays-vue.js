// pays-vue.js - the shelf of the lands, laid under the map while the biome brush is in the hand ; and how alive the place under the eye is.
import { APPORTE, BIOMES, GROUPES, vieDe } from "./biomes.js";
import { cachet, garde, html } from "./elements.js";
import { icone } from "./icones.js";
import { SCENES } from "./scenes.js";
const IMAGE = {
    ground: "ground",
    woods: "forest",
    rocks: "rocks",
    life: "place",
    mountains: "montagnes",
    snow: "snowfall",
    climate: "climate",
  },
  POURQUOI = {
    ground: "Its meadows, its sand or its mud, and the rock where the slope is steep. Roads and water stay as they are",
    woods: "Its trees, as thick as in the game, and the grass and bushes of its open ground. Those of before leave",
    rocks: "Its stones, bones and cracks, in heaps and at the foot of the mountains",
    life: "Small places set up with care: farms, camps, shrines, ruins, graves. They keep to flat and open ground",
    mountains: "The mountains already there take the shape of this land. To raise new ones, use Mountains",
    snow: "Snow on the ground, for the cold lands",
    climate: "How towns and armies feel there. A whole region also takes the light of this land",
  };
/** o : { v the values of the tool, prend(k) a land was chosen, refait() draws the panel again, explique } */
export function etalPays(o) {
  let vue = garde("lands-view") || "all";
  if (vue !== "all" && !GROUPES[vue]) vue = "all";
  const boite = html("section", { id: "pays", hidden: true, "aria-label": "Lands to paint" }),
    liste = html("div", { class: "rang16", role: "group" }),
    ongl = html("div", { class: "ongl", role: "group" });
  const cle = (k) => vue === "all" || BIOMES[k].group === vue;
  function dessine() {
    ongl.replaceChildren(
      html("b", {}, "Which land?"),
      ...[["all", "All"], ...Object.entries(GROUPES)].map(([k, n]) =>
        html(
          "button",
          {
            "aria-pressed": vue === k,
            onclick: () => {
              vue = k;
              garde("lands-view", k);
              dessine();
            },
          },
          n,
        ),
      ),
      html("small", {}, "Measured on the game's own map"),
    );
    liste.replaceChildren(
      ...Object.entries(BIOMES)
        .filter(([k]) => cle(k))
        .map(([k, B]) =>
          html(
            "button",
            {
              class: "terre16",
              "data-land": k,
              "aria-pressed": o.v.land === k,
              onclick: () => {
                o.v.land = k;
                marque();
                o.prend(k);
              },
            },
            html("img", { src: `lands/${k}.jpg`, alt: "", draggable: "false" }),
            html("span", {}, B.name),
            cachet(),
          ),
        ),
    );
  }
  const marque = () => {
    for (const e of liste.children) {
      const la = e.dataset.land === o.v.land;
      e.setAttribute("aria-pressed", la);
      if (la)
        liste.scrollLeft +=
          Math.min(0, e.offsetLeft - liste.scrollLeft - 8) +
          Math.max(0, e.offsetLeft + e.offsetWidth + 40 - liste.scrollLeft - liste.clientWidth);
    }
  };
  liste.addEventListener(
    "wheel",
    (e) => {
      if (!e.deltaY || e.shiftKey) return;
      liste.scrollLeft += e.deltaY;
      e.preventDefault();
    },
    { passive: false },
  );
  boite.append(ongl, liste);
  new ResizeObserver(() => {
    if (!boite.hidden) document.body.style.setProperty("--pays", boite.offsetHeight + "px");
  }).observe(boite);
  return {
    boite,
    montre(oui) {
      if (oui === !boite.hidden) return;
      boite.hidden = !oui;
      document.body.classList.toggle("a-pays", oui);
      if (oui) {
        liste.children.length || dessine();
        marque();
      }
    },
    attend(k, oui) {
      liste.querySelector(`[data-land=${k}]`)?.classList.toggle("vient", oui);
    },
  };
}
/** what the land brings : one press takes a part away or gives it back */
export function apports(o) {
  const B = BIOMES[o.v.land],
    G = html(
      "div",
      { class: "apports", role: "group", "aria-label": "What this land brings" },
      Object.entries(APPORTE).map(([k, n]) => {
        const rien = k === "snow" && !B.snow;
        return o.explique(
          html(
            "button",
            {
              class: "t",
              "aria-pressed": !rien && o.v.bring[k] !== false,
              disabled: rien,
              "aria-label": n,
              onclick: (e) => {
                o.v.bring[k] = o.v.bring[k] === false;
                e.currentTarget.setAttribute("aria-pressed", o.v.bring[k]);
              },
            },
            icone(IMAGE[k]),
            html("small", {}, n),
          ),
          { i: IMAGE[k], n, a: rien ? "This land has no snow of its own" : POURQUOI[k], cote: "gauche" },
        );
      }),
    );
  return [html("h3", {}, "What this land brings"), G];
}
/** the gauge : what stands here beside what the game shows in the same land */
export function jaugeDeVie(c, land, x, z) {
  const B = BIOMES[land],
    n = vieDe(c, x, z),
    max = Math.max(B.things * 1.35, 60),
    p = Math.min(1, n / max),
    mot =
      n < B.things * 0.35
        ? "Rather bare"
        : n < B.things * 0.75
          ? "Coming to life"
          : n < B.things * 1.3
            ? "As alive as in the game"
            : "Fuller than in the game";
  return html(
    "div",
    { class: "vie" },
    html("b", {}, "How alive it is here"),
    html("em", {}, mot),
    html(
      "div",
      { class: "barre", style: `--p:${p.toFixed(3)};--jeu:${(B.things / max).toFixed(3)}` },
      html("i"),
      html("u"),
    ),
    html(
      "small",
      {},
      `${n} things for 1,000 hexes in the middle of the view. The mark is ${B.name} in the game: ${B.things}.`,
    ),
  );
}
/** the scenes one can set down, those of one land or all of them, and those composed by hand. o : { v, jeu, prend(k), explique, own : { key: scene }, retire(k), garde(scene) } */
export function choixScene(o) {
  const own = o.own || {},
    toutes = { ...SCENES, ...own };
  let pays = garde("scenes-land") || "";
  if (pays && !BIOMES[pays] && !(pays === "mine" && Object.keys(own).length)) pays = "";
  const G = html("div", { class: "scenes", role: "group" }),
    nom = html("p", { class: "legende" }),
    P = html("p", { class: "partage" });
  const S = html(
    "select",
    {
      "aria-label": "Land",
      onchange: (e) => {
        pays = e.target.value;
        garde("scenes-land", pays);
        emplit();
      },
    },
    html("option", { value: "" }, "Every land"),
    ...(Object.keys(own).length
      ? [html("option", { value: "mine", ...(pays === "mine" ? { selected: "" } : {}) }, "Mine")]
      : []),
    ...Object.entries(BIOMES).map(([k, B]) =>
      html("option", { value: k, ...(k === pays ? { selected: "" } : {}) }, B.name),
    ),
  );
  const lien = (t, f) => html("button", { class: "lien", onclick: f }, t),
    donne = (k) => {
      const a = html("a", {
        href: URL.createObjectURL(
          new Blob([JSON.stringify({ cartographer: "scene", ...own[k] }, null, 1)], { type: "application/json" }),
        ),
        download: k.replace(/^my-/, "") + ".scene.json",
      });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };
  const dis = () => {
    const k = o.v.scene;
    nom.textContent = toutes[k]?.name || "";
    P.replaceChildren(
      ...(own[k] ? [lien("Share it", () => donne(k)), lien("Put it away", () => o.retire(k))] : []),
      lien("Open a scene from a friend", ouvre),
    );
  };
  const ouvre = () => {
    const i = html("input", { type: "file", accept: ".json" });
    i.onchange = async () => {
      const f = i.files[0];
      if (!f) return;
      try {
        if (f.size > 1e5) throw 0;
        const q = JSON.parse(await f.text());
        if (q.cartographer !== "scene") throw 0;
        o.garde(q);
      } catch {
        o.garde(null);
      }
    };
    i.click();
  };
  const emplit = () => {
    const L = Object.entries(toutes)
      .filter(([k, q]) => (pays === "mine" ? own[k] : !pays || q.of?.includes(pays)))
      .sort((a, b) => !!own[b[0]] - !!own[a[0]]);
    G.replaceChildren(
      ...L.map(([k, q]) =>
        o.explique(
          html(
            "button",
            {
              class: "scene1" + (own[k] ? " mienne" : ""),
              "data-k": k,
              "aria-label": q.name,
              "aria-pressed": o.v.scene === k,
              onclick: (e) => {
                o.v.scene = k;
                for (const b of G.children) b.setAttribute("aria-pressed", b === e.currentTarget);
                dis();
                o.prend(k);
              },
            },
            o.jeu
              ? html("img", {
                  src: "/api/objet?m=scene:" + k,
                  alt: "",
                  loading: "lazy",
                  draggable: "false",
                  onerror: (e) => e.target.remove(),
                })
              : null,
            html("small", {}, q.name),
            cachet(),
          ),
          {
            i: "place",
            n: q.name,
            a: (q.of ? q.of.map((l) => BIOMES[l].name).join(", ") + ". " : "Yours. ") + `${q.parts.length} objects`,
            cote: "gauche",
          },
        ),
      ),
    );
    dis();
  };
  emplit();
  return html(
    "div",
    {},
    html("label", { class: "champ" }, html("span", { class: "quoi" }, icone("biome")), S),
    G,
    nom,
    P,
    o.jeu
      ? null
      : html("p", { class: "legende" }, "The pieces come from the game, which was not found on this computer."),
  );
}
