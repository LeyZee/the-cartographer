// pages-vue.js - three pages of the window : the maps as pictures, the map as it was on a line of time, and the keys, which light up when one presses them. They only draw ; the gestures are given.
import { points3 } from "./maps-vue.js";
import { html } from "./elements.js";
import { sceau, souris } from "./icones.js";
import { dessin } from "./play-art.js";
import { quand } from "./cartes-vue.js";
const Nom = (m) => m.title || m.name[0].toUpperCase() + m.name.slice(1).replaceAll("-", " "),
  compte = (n, un, l) => `${n.toLocaleString("en-US")} ${n === 1 ? un : l}`,
  nu = () => html("div", { class: "sansimage" }, dessin("neuve"));
/** a picture that may not be there yet : its place is held by a drawing */
const vue = (src) => {
  if (!src) return nu();
  const i = html("img", { src, alt: "", onerror: () => i.replaceWith(nu()) });
  return i;
};
export const imageDe = (m) =>
  m.picture
    ? `/cartes/${encodeURIComponent(m.name)}/images/card.jpg?${m.picture}`
    : m.sample
      ? "example-card.jpg"
      : null;

/** the maps, one picture each. go : { va(name), nouvelle, projet } */
export function galerie(L, nom, go) {
  const carte = (m, i) =>
    html(
      "div",
      { class: "avec3" },
      html(
        "button",
        {
          class: "carton" + (m.name === nom ? " la" : ""),
          style: `--i:${Math.min(i, 12)}`,
          onclick: () => go.va(m.name),
          "aria-current": m.name === nom ? "true" : null,
        },
        html("i", {}, vue(imageDe(m))),
        html(
          "span",
          {},
          html("bdi", m.sample ? {} : { "data-as-typed": "" }, Nom(m)),
          html(
            "small",
            {},
            m.sample && !m.gestures
              ? "Look around, try every tool on it"
              : `${m.hexes.join(" \u00d7 ")} hexes, ${compte(m.towns.length, "town", "towns")}`,
          ),
          html("small", { class: "tard" }, m.changed ? quand(m.changed) : compte(m.gestures, "gesture", "gestures")),
        ),
        m.name === nom ? html("em", {}, "You are here") : null,
      ),
      go.plus ? points3(m, go.plus) : null,
    );
  const porte = (d, t, q, f, i) =>
    html(
      "button",
      { class: "carton neuf", style: `--i:${Math.min(i, 12)}`, onclick: f },
      html("i", {}, dessin(d)),
      html("span", {}, t, html("small", {}, q)),
    );
  return html(
    "div",
    { class: "galerie" },
    porte("neuve", "New map\u2026", "A name, a size, and you draw", go.nouvelle, 0),
    ...L.map((m, i) => carte(m, i + 1)),
    porte("ouvre", "Open a project\u2026", "From another folder, from CAIME or from Terry", go.projet, L.length + 1),
  );
}

/** the map as it was : the last first, each point with its picture when there is one. e : { points, gestures }, now : the picture of the map as it is */
export function frise(e, now, revient) {
  if (!e.points.length)
    return html(
      "div",
      { class: "attente0" },
      dessin("sablier"),
      html(
        "div",
        {},
        html("b", {}, "None yet"),
        html(
          "p",
          {},
          "One is kept by itself every ten minutes while you draw. Draw without fear: there will always be a way back.",
        ),
      ),
    );
  const point = (p, i) => {
    const d = e.gestures - p.gestures;
    return html(
      "li",
      { style: `--i:${Math.min(i + 1, 12)}` },
      html(
        "button",
        { onclick: () => revient(p) },
        html("i", {}, p.picture ? vue(p.picture) : dessin("sablier")),
        html(
          "span",
          {},
          html("b", {}, quand(p.at)),
          html("small", {}, compte(p.gestures, "gesture", "gestures")),
          p.kept
            ? html("small", {}, "Kept before going back")
            : d > 0
              ? html("small", {}, d === 1 ? "1 gesture before now" : `${d.toLocaleString("en-US")} gestures before now`)
              : null,
        ),
        html("em", {}, sceau("annule", "rouge"), html("span", {}, "Go back here")),
      ),
    );
  };
  return html(
    "ol",
    { class: "frise" },
    html(
      "li",
      { class: "now", style: "--i:0" },
      html(
        "div",
        {},
        html("i", {}, vue(now)),
        html("span", {}, html("b", {}, "Now"), html("small", {}, compte(e.gestures, "gesture", "gestures"))),
      ),
    ),
    ...e.points.map(point),
  );
}

/** the keys, by what one wants to do. K : [[title, [[what it does, [caps], [codes]]]]] ; a cap that begins with ~ is a gesture of the mouse, not a key. The page listens : a key that is pressed lights its line */
export function touches(K) {
  const L = [],
    cap = (c) =>
      c[0] === "~"
        ? html("span", { class: "geste" }, c.slice(1))
        : html("kbd", /^(Ctrl|[^a-z]{1,4})$/.test(c) ? { "data-as-typed": "" } : {}, c),
    page = html(
      "div",
      { class: "touches", tabindex: -1 },
      ...K.map(([t, d, l]) =>
        html(
          "section",
          {},
          html("h3", {}, d === "mouse" ? souris("gauche") : dessin(d), t),
          ...l.map(([q, c, codes = []]) => {
            const e = html("p", {}, html("span", {}, q), html("span", { class: "caps" }, ...c.map(cap)));
            L.push([codes, e]);
            return e;
          }),
        ),
      ),
    );
  const ecoute = (v) => (e) => {
      if (!page.isConnected) {
        removeEventListener("keydown", bas, true);
        removeEventListener("keyup", haut, true);
        return;
      }
      let vu = false;
      for (const [c, q] of L)
        if (c.includes(e.code)) {
          q.classList.toggle("vive", v);
          if (v && !vu) {
            q.scrollIntoView({ block: "nearest" });
            vu = true;
          }
        }
      if (v && vu && !["Escape", "Tab", "Enter", "Space"].includes(e.code)) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    bas = ecoute(true),
    haut = ecoute(false);
  addEventListener("keydown", bas, true);
  addEventListener("keyup", haut, true);
  return page;
}
