// seals-vue.js : the sheet of the seals. What is done carries its wax, the next goal waits in the light, and each region says how alive it is.
import { html } from "./elements.js";
import { sceau } from "./icones.js";
import { medaille, paysage } from "./seals-art.js";
import { SEALS } from "./seals.js";
let vise =
  null; /** the goal somebody clicked, to read it again or to begin elsewhere. The next one comes back as soon as something is won */
let gagnesAvant = -1;
/** o : { f, won, lands, montre(seal), aide(tool, land), va(land), cache(), explique } */
export function pageDesSceaux(o) {
  const n = SEALS.length,
    fait = (s) => o.won.has(s.k),
    combien = SEALS.filter(fait).length,
    suivant = SEALS.find((s) => !fait(s)),
    L = [];
  if (combien !== gagnesAvant) {
    gagnesAvant = combien;
    vise = null;
  }
  const boite = html("section", { class: "chemin1" }),
    peint = () => {
      const ici = SEALS.find((s) => s.k === vise) || suivant,
        rang = ici ? SEALS.indexOf(ici) + 1 : n,
        etat = (k) => (o.won.has(k) ? "done" : ici?.k === k ? "now" : "later"),
        p = ici && !fait(ici) && ici.part?.(o.f),
        va = () => o.montre(ici);
      const terre = html(
          "div",
          { class: "terre1", ...(ici && !fait(ici) ? { onclick: va, "aria-label": "Show me the next step" } : {}) },
          paysage(etat),
        ),
        rangee = html(
          "ol",
          { class: "medailles", "aria-label": `${combien} of ${n} seals` },
          ...SEALS.map((s, i) =>
            html(
              "li",
              {},
              o.explique(
                html(
                  "button",
                  {
                    class: (fait(s) ? "done" : "later") + (s === ici ? " la" : "") + (s === suivant ? " suivant" : ""),
                    "data-s": s.k,
                    "aria-label": `${i + 1}. ${s.n}`,
                    ...(s === ici ? { "aria-current": "step" } : {}),
                    onclick: () => {
                      vise = s.k;
                      peint();
                      boite.querySelector(".la")?.focus({ preventScroll: true });
                    },
                  },
                  medaille(s.k),
                  fait(s) ? sceau("valide", "rouge", "ok1") : null,
                ),
                { n: `${i + 1}. ${s.n}`, a: fait(s) ? s.said : s.a, cote: "gauche" },
              ),
            ),
          ),
        );
      const carte = ici
        ? html(
            "div",
            { class: "etape" + (fait(ici) ? " faite" : ""), "data-s": ici.k },
            html("div", { class: "sceau1" }, medaille(ici.k), fait(ici) ? sceau("valide", "rouge", "ok1") : null),
            html(
              "div",
              { class: "dire" },
              html("small", { class: "pas" }, `Step ${rang} of ${n}`),
              html("b", {}, ici.n),
              html("small", {}, fait(ici) ? ici.said : ici.a),
              p
                ? html(
                    "div",
                    { class: "part", role: "img", "aria-label": `${p[0]} of ${p[1]} so far` },
                    ...(p[1] <= 12
                      ? Array.from({ length: p[1] }, (_, i) => html("i", { class: i < p[0] ? "o" : "" }))
                      : []),
                    html("small", {}, `${p[0]} of ${p[1]} so far`),
                  )
                : null,
            ),
            fait(ici)
              ? suivant
                ? html(
                    "button",
                    {
                      class: "montre calme1",
                      onclick: () => {
                        vise = null;
                        peint();
                      },
                    },
                    "Back to the next step",
                  )
                : null
              : html("button", { class: "montre", onclick: va }, "Show me"),
          )
        : html(
            "div",
            { class: "etape faite" },
            html("div", { class: "sceau1" }, medaille("play"), sceau("valide", "rouge", "ok1")),
            html(
              "div",
              { class: "dire" },
              html("b", {}, "Every seal is yours"),
              html("small", {}, "This land is ready for others to play."),
            ),
          );
      boite.replaceChildren(
        html("h4", {}, "Your first map", html("small", {}, combien === n ? "All done" : `${combien} of ${n} done`)),
        terre,
        rangee,
        carte,
      );
    };
  peint();
  L.push(boite);
  if (o.lands.length)
    L.push(
      html(
        "h4",
        {},
        "How alive your lands are",
        html("small", {}, o.lands.length > 1 ? `${o.lands.length} regions` : "1 region"),
      ),
      ...o.lands.slice(0, 40).map((r) => {
        const max = Math.max(1.35, Math.min(2, r.share)),
          c = (q) => Math.min(1, q / max).toFixed(3);
        return html(
          "div",
          {
            class: "vie",
            role: "button",
            tabindex: 0,
            "data-r": r.id,
            onclick: (e) => {
              if (!e.target.closest("button")) o.va(r);
            },
            onkeydown: (e) => {
              if (e.key === "Enter" && e.target === e.currentTarget) o.va(r);
            },
          },
          html("b", {}, r.name),
          html("em", {}, r.word),
          html("div", { class: "barre", style: `--p:${c(r.share)};--jeu:${c(1)}` }, html("i"), html("u")),
          html(
            "small",
            {},
            `${r.things} things for 1,000 hexes. ${r.there ? `${r.there} in the game` : "The game, on average"}: ${r.game}.`,
          ),
          r.missing.length
            ? html(
                "small",
                {},
                "Still missing: ",
                ...r.missing.flatMap(([t, q], i) => [
                  i ? ", " : "",
                  html("button", { class: "lien", onclick: () => o.aide(q, r) }, t),
                ]),
                ".",
              )
            : null,
        );
      }),
    );
  L.push(
    html(
      "p",
      { class: "cacher" },
      html("button", { class: "lien", onclick: o.cache }, "I know my way: put the seals away"),
    ),
  );
  return L;
}
let part = null; /** a seal just won : the wax falls, says what it means, and leaves by itself */
export function tombe(s, suite) {
  document.querySelector("#gagne")?.remove();
  clearTimeout(part);
  const G = html(
    "div",
    { id: "gagne", role: "status" },
    html("i", { class: "sceau1" }, medaille(s.k), sceau("valide", "rouge", "ok1")),
    html(
      "span",
      {},
      html("b", {}, s.n),
      html(
        "small",
        {},
        s.said + (suite ? ` Next: ${suite.n[0].toLowerCase() + suite.n.slice(1)}.` : " It was the last one."),
      ),
    ),
  );
  document.querySelector("#vue").append(G);
  part = setTimeout(() => {
    G.classList.add("part");
    part = setTimeout(() => G.remove(), 400);
  }, 5200);
}
