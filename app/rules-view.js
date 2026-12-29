// rules-view.js - the sheet of the tool Land rules : what is painted (climate, losses, corruption, battlefields), its values with their colours, and the map each town is besieged on
import { html } from "./elements.js";
import { COUCHES, FIELDS, SIEGES, compte, couleurDe, siegeDe } from "./rules.js";
export const WHAT = {
  climate: [
    "Climate",
    "What the land is taken for: its seasons, the look of its hexes, what a march costs. By itself, a hex takes the climate of its region.",
    "climate",
  ],
  losses: ["Losses", "Where an army that camps loses men, turn after turn. By itself, no land costs any.", "losses"],
  corruption: [
    "Corruption",
    "Where a corrupted land shows it first: around the towns and along the roads. Green never shows any.",
    "corruption",
  ],
  battles: [
    "Battlefields",
    "Which maps of the game a battle is fought on. By itself, a hex follows its climate, its woods and its rock.",
    "battle",
  ],
};
export const BRUSH = {
  spread: "Corruption shows here first",
  guard: "Corruption never shows here",
  clear: "As the land says",
};
const rgb = (q) => `rgb(${q.join()})`;
/** v : the state of the hand { what, pick : {climate, losses, battles} } ; o : { c, refait, fait, vole } */
export function sheet(v, o) {
  const c = o.c,
    F = [html("p", { class: "legende" }, WHAT[v.what][1])],
    L = COUCHES[v.what].L;
  if (L) {
    const n = compte(c, v.what),
      tot = c.W * c.H,
      part = (k) => {
        const q = ((n.get(k) || 0) / tot) * 100;
        return q ? (q < 1 ? "under 1%" : Math.round(q) + "%") : "";
      },
      choisit = (k) => {
        v.pick[v.what] = k;
        o.refait();
      };
    const puce = (k, nom, coul, plus) =>
      html(
        "button",
        { class: "puce", "aria-pressed": String(v.pick[v.what] === k), onclick: () => choisit(k) },
        html("i", { style: coul ? `background:${coul}` : "", class: coul ? null : "nu" }),
        html("span", {}, nom),
        html("small", {}, plus || ""),
      );
    const K = Object.keys(L),
      la = K.filter((k) => n.get(k) || k === v.pick[v.what]),
      autres = K.filter((k) => !la.includes(k)),
      une = (k) => puce(k, L[k].name, rgb(couleurDe(v.what, k)), part(k));
    F.push(
      html(
        "div",
        { class: "puces", role: "group", "aria-label": WHAT[v.what][0] },
        puce("", v.what === "losses" ? "None" : "As the land says", null),
        ...(K.length > 14 ? la : K).map(une),
      ),
    );
    if (K.length > 14)
      F.push(
        html(
          "details",
          {
            class: "reste",
            ...(v.tout ? { open: "" } : {}),
            ontoggle: (e) => {
              v.tout = e.target.open;
            },
          },
          html("summary", {}, "All the battlefields of the game"),
          html("div", { class: "puces" }, ...autres.map(une)),
        ),
      );
  }
  if (v.what === "battles" && c.villes.length)
    F.push(
      html("h3", {}, "When a town is besieged"),
      html(
        "div",
        { class: "sieges" },
        ...[...c.villes]
          .sort((a, b) => a.en.localeCompare(b.en))
          .map((t) =>
            html(
              "label",
              { class: "champ" },
              html(
                "span",
                {
                  class: "nom",
                  "data-as-typed": "",
                  onclick: (e) => {
                    e.preventDefault();
                    o.vole(t);
                  },
                },
                t.en,
              ),
              html(
                "select",
                {
                  "aria-label": `${t.en}: the map of its siege`,
                  onchange: (e) => o.fait({ op: "siege", town: t.nom, map: e.target.value }),
                },
                html("option", { value: "" }, "As its people: " + SIEGES[siegeDe(c, { ...t, siege: null })].name),
                ...Object.entries(SIEGES).map(([k, q]) =>
                  html("option", { value: k, ...(t.siege === k ? { selected: "" } : {}) }, q.name),
                ),
              ),
            ),
          ),
      ),
    );
  F.push(
    html("p", { class: "legende" }, "Painted by hand: strong colours. What the land says by itself: pale ones."),
    ...(v.what === "battles" ? [html("p", { class: "legende" }, "Not seen in the game yet.")] : []),
  );
  return F;
}
/** in a few words, what is under the hand */
export const dessous = (c, what, k, f) => {
  const L = COUCHES[what].L;
  if (!L) return "";
  const v = f[k];
  return v ? (what === "battles" ? FIELDS : L)[Object.keys(L)[v - 1]].name : "";
};
