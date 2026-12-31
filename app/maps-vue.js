// maps-vue.js - what one may do with a map from outside it : see its folder, rename it, copy it, take it off the list. Nothing here ever erases a map.
import { html } from "./elements.js";
import { sceau } from "./icones.js";
import { attente } from "./wait-vue.js";
const Nom = (m) => m.title || m.name[0].toUpperCase() + m.name.slice(1).replaceAll("-", " "),
  envoie = (b) =>
    fetch("/api/map", { method: "POST", headers: { "x-cartographe": "1" }, body: JSON.stringify(b) }).then(
      async (r) => {
        const j = await r.json();
        if (!r.ok) throw Error(j.error);
        return j;
      },
    );
/** the button with three dots, on the card of a map */
export const points3 = (m, f) =>
  html(
    "button",
    {
      class: "points3",
      "aria-label": `More about ${Nom(m)}`,
      title: "Rename, copy, show its folder\u2026",
      onclick: (e) => {
        e.preventDefault();
        e.stopPropagation();
        f(m);
      },
    },
    "\u22ef",
  );
/** X : { ouvre, barre, va, courant }. apres() draws the list again */
export function feuilleCarte(X, m, apres) {
  const mot = html("p", { class: "mot", "aria-live": "polite" }),
    rate = (e) => {
      mot.textContent = e.message;
      mot.classList.add("mal");
    },
    ici = X.courant === m.name,
    va = async (b, f) => {
      mot.classList.remove("mal");
      mot.textContent = "";
      try {
        f(await envoie({ name: m.name, ...b }));
      } catch (e) {
        rate(e);
      }
    };
  const champ = html("input", {
      type: "text",
      maxlength: 60,
      value: Nom(m),
      "aria-label": "Name of the map",
      onkeydown: (e) => {
        e.stopPropagation();
        if (e.key === "Enter") renomme();
      },
    }),
    renomme = () => {
      const t = champ.value.trim();
      if (!t) return champ.focus();
      va({ do: "rename", title: t }, () => {
        ici ? location.reload() : apres();
      });
    };
  const ligne = (t, d, b, f, off) =>
    html(
      "li",
      {},
      html("div", {}, html("b", {}, t), html("small", {}, d)),
      html("button", { class: "fin", disabled: !!off, onclick: f }, html("span", {}, b)),
    );
  let sur = false;
  const retire = (e) => {
    if (!sur) {
      sur = true;
      e.currentTarget.firstChild.textContent = "Yes, take it off";
      return;
    }
    va({ do: "off" }, (r) => {
      X.ouvre(
        false,
        html("h2", {}, Nom(m)),
        html(
          "p",
          {},
          "It is off the list. Nothing was erased: to have it back, press Open a map and show this folder.",
        ),
        html("p", { class: "ou1", "data-as-typed": "" }, r.folder),
        X.barre(),
      );
      apres(true);
    });
  };
  X.ouvre(
    false,
    html(
      "div",
      { class: "carte1" },
      html("h2", {}, Nom(m)),
      m.sample
        ? null
        : html(
            "div",
            { class: "ici" },
            champ,
            html("button", { class: "fin", onclick: renomme }, html("span", {}, "Rename")),
          ),
      html(
        "ul",
        {},
        ligne("Its folder", m.folder || "Your maps, your files and the mod are inside.", "Show it", () =>
          va({ do: "show" }, () => {
            mot.textContent = "Windows shows it, perhaps behind this window.";
          }),
        ),
        ligne("A copy", "To try something without touching this one.", "Make a copy", () => {
          X.ouvre(false, html("h2", {}, Nom(m)), attente("The map is being copied.", 12));
          va({ do: "copy" }, (r) => X.va(r.name)).then(() => {
            if (mot.textContent) {
              feuilleCarte(X, m, apres);
              X.ouvre(false, html("h2", {}, Nom(m)), html("p", {}, mot.textContent), X.barre());
            }
          });
        }),
        m.sample
          ? null
          : ligne(
              "The list",
              ici
                ? "You are on this map. Go to another one first."
                : "It leaves this list. Its folder stays where it is, with everything inside.",
              "Take it off",
              retire,
              ici,
            ),
      ),
      mot,
    ),
    X.barre(),
  );
}
