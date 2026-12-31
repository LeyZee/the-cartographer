// tools-vue.js - where the game, its kit and the three free tools are on this computer, and the way to show another folder. For whoever installed them elsewhere, or moves them one day.
import { html } from "./elements.js";
import { sceau } from "./icones.js";
const QUOI = {
  game: ["The folder that holds Warhammer3.exe"],
  kit: [],
  caime: ["The folder that holds CAIME.exe"],
  atlas: ["The folder that holds AtlasWH3.Cli.exe"],
  rpfm: ["The folder that holds rpfm_server.exe"],
  blender: ["The folder that holds blender.exe"],
};
/** L : the tools of /api/carte/<map>/play. fait(q) sends { tool } or { browse } and gives the answer, or throws what is wrong, in words. X : { ouvre, barre } */
export function feuilleOutils(X, L, fait, ouvert = null) {
  const page = html("div", { class: "outils1" }),
    peint = () =>
      page.replaceChildren(
        html("h2", {}, "Tools and folders"),
        html(
          "p",
          { class: "calme" },
          "The Cartographer finds these by itself. You keep one somewhere else, or you moved it? Show its folder.",
        ),
        html("ul", {}, ...L.map(ligne)),
      );
  const ligne = (q) => {
    const [ex] = QUOI[q.key] || [],
      mot = html("p", { class: "mal", "aria-live": "polite" }),
      champ = html("input", {
        type: "text",
        spellcheck: "false",
        value: q.by === "hand" ? q.path || "" : "",
        placeholder: ex || "",
        "aria-label": ex || "",
        onkeydown: (e) => {
          e.stopPropagation();
          if (e.key === "Enter") {
            e.preventDefault();
            prend(champ.value);
          }
        },
      });
    const envoie = async (path) => {
        mot.textContent = "";
        page.classList.add("occupe");
        try {
          const r = await fait({ tool: { key: q.key, path } });
          L = r.tools;
          ouvert = null;
          peint();
        } catch (e) {
          mot.textContent = e.message;
        }
        page.classList.remove("occupe");
      },
      prend = (v) => (v.trim() ? envoie(v) : champ.focus()),
      parcourt = async () => {
        mot.textContent = "";
        try {
          const { path } = await fait({ browse: q.key });
          if (path) {
            champ.value = path;
            await envoie(path);
          }
        } catch (e) {
          mot.textContent = e.message;
          champ.focus();
        }
      };
    return html(
      "li",
      { "data-tool": q.key },
      sceau(...(q.path ? ["valide", "bleu"] : ["savoir", "miel"])),
      html(
        "div",
        {},
        html("b", {}, q.name, q.version ? html("small", { "data-as-typed": "" }, " " + q.version) : null),
        html(
          "small",
          { class: "ou", ...(q.path ? { "data-as-typed": "" } : {}) },
          q.path ||
            (["atlas", "rpfm"].includes(q.key)
              ? "Not here yet. We fetch it for you when you get ready to play."
              : q.key === "blender"
                ? "Not needed: only the fine render uses it."
                : "Not found yet."),
        ),
      ),
      ex && ouvert !== q.key
        ? html(
            "button",
            {
              class: "fin",
              "aria-label": `${q.path ? "Change" : "Show its folder"}: ${q.name}`,
              onclick: () => {
                ouvert = q.key;
                peint();
                page.querySelector(`[data-tool=${q.key}] input`)?.focus();
              },
            },
            html("span", {}, q.path ? "Change" : "Show its folder"),
          )
        : null,
      ouvert === q.key
        ? html(
            "div",
            { class: "ici" },
            champ,
            html("button", { class: "fin", onclick: parcourt }, html("span", {}, "Browse\u2026")),
            html("button", { class: "fin", onclick: () => prend(champ.value) }, html("span", {}, "Use this folder")),
            q.by === "hand"
              ? html("button", { class: "lien", onclick: () => envoie("") }, "Let the tool search")
              : null,
            mot,
          )
        : null,
    );
  };
  peint();
  X.ouvre(false, page, X.barre());
}
