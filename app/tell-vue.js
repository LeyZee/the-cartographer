// tell-vue.js - how to tell us that something is wrong, or missing. What helps us is written already ; the person reads it, adds a sentence, and sends it. Nothing leaves by itself.
import { html } from "./elements.js";
const ICI = "https://github.com/LeyZee/the-cartographer/issues";
/** X : { ouvre, barre }. o : { map, errors, report } */
export async function feuilleDire(X, o = {}) {
  const v = await fetch("/api/version")
      .then((r) => r.json())
      .catch(() => ({})),
    agent = navigator.userAgent.match(/(Edg|Firefox|Chrome)\/[\d]+/)?.[0].replace("Edg", "Edge") || "another browser",
    texte = () =>
      [
        champ.value.trim() || "What happened: ",
        "",
        `The Cartographer ${v.version || "?"}${v.posed ? "" : ", from its source"}. ${agent}, window ${innerWidth} x ${innerHeight}.`,
        ...(v.trouble ? [`Last trouble: ${v.trouble}`] : []),
        ...(o.map ? [`Map: ${o.map}.`] : []),
        ...(o.errors?.length ? ["In the window: " + o.errors.join(" | ")] : []),
      ].join("\n");
  const champ = html("textarea", {
      rows: 4,
      placeholder: "What did you do, and what happened? One sentence is enough. An idea is welcome too.",
      "aria-label": "What happened",
      oninput: () => {
        suite.textContent = texte().split("\n").slice(2).join("\n");
        lien.href = ou();
      },
      onkeydown: (e) => e.stopPropagation(),
    }),
    suite = html("pre", { class: "joint", "data-as-typed": "" }),
    ou = () =>
      ICI +
      "/new?" +
      new URLSearchParams({ title: (champ.value.trim().split(/[.\n]/)[0] || "").slice(0, 80), body: texte() }),
    lien = html(
      "a",
      { class: "fin", href: ou(), target: "_blank", rel: "noreferrer" },
      html("span", {}, "Write it on GitHub"),
    );
  const copie = html(
    "button",
    {
      class: "fin",
      onclick: async () => {
        try {
          await navigator.clipboard.writeText(texte());
          copie.firstChild.textContent = "Copied";
        } catch {
          suite.focus();
        }
        setTimeout(() => {
          copie.firstChild.textContent = "Copy it";
        }, 2500);
      },
    },
    html("span", {}, "Copy it"),
  );
  suite.textContent = texte().split("\n").slice(2).join("\n");
  X.ouvre(
    false,
    html(
      "div",
      { class: "dire1" },
      html("h2", {}, "Something is wrong? Tell us"),
      html("p", {}, "Every word helps: this tool grows from what you tell us."),
      champ,
      html("h3", {}, "What we add, so that we can find it"),
      suite,
      html(
        "p",
        { class: "petit" },
        "GitHub asks for a free account. Without one, copy it and send it where you talk with us. The trip to the game has a report of its own: Play my map, then Read the report.",
      ),
    ),
    X.barre(copie, lien),
  );
  champ.focus();
}
