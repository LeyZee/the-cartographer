// minicarte-vue.js - the pictures the game shows of the whole map, and what their author does with them : follow the map, touch it up, bring another one.
import { html } from "./elements.js";
import { sceau } from "./icones.js";
const USES = {
    minimap: ["Minimap", "In the corner of the screen, small"],
    zoomed: ["Zoomed-out map", "When the camera is pulled right back, and in the menu"],
  },
  FORCE = { woods: "Woods", mountains: "Mountains and hills", borders: "Borders" };
let use = "minimap",
  nue = false;
/** o : art() what the author changed, stale() what is out of date, act(op), paint(use, bare, width) an address of picture, bring(blob, use, how), holders() [{ key, name, colour, chosen, regions }], layers(use), say(text, bad), size(use) in pixels */
export function atelierMinimap(o) {
  const cadre = html("div", { class: "planche" }),
    droite = html("div", { class: "gauche" }),
    bascule = html("div", { class: "onglet", role: "tablist" }),
    app = (e, ...f) => (e.replaceChildren(...f.flat().filter(Boolean)), e);
  let n = 0,
    travail = false,
    calques = null;
  const fait = (art) => {
    try {
      o.act({ op: "campaign", art });
      return true;
    } catch (e) {
      o.say(e.message, true);
      return false;
    }
  };
  const image = html("img", { alt: "The picture as the game will show it" }),
    attente = html("p", { class: "invite" }, "Drawing…");
  cadre.append(image, attente);
  const peint = async () => {
    const m = ++n;
    attente.hidden = false;
    try {
      const u = await o.paint(use, nue, 1100);
      if (m === n) {
        image.src = u;
        attente.hidden = true;
      }
    } catch (e) {
      if (m === n) attente.textContent = e.message;
    }
  };
  const occupe = async (f) => {
    if (travail) return;
    travail = true;
    montre();
    try {
      await f();
    } catch (e) {
      o.say(e.message, true);
    }
    travail = false;
    montre();
  };
  /** any picture the browser can read becomes a plain PNG : nobody should have to know about formats */
  const enPng = async (f) => {
    const b = await createImageBitmap(f).catch(() => {
      throw Error("This file is not a picture");
    });
    if (b.width > 8192 || b.height > 8192) throw Error("A picture is 8192 pixels wide and high at most");
    const c = document.createElement("canvas");
    c.width = b.width;
    c.height = b.height;
    c.getContext("2d").drawImage(b, 0, 0);
    return new Promise((r) => c.toBlob(r, "image/png"));
  };
  const apporte = (how) => {
    const e = html("input", {
      type: "file",
      accept: "image/png,image/jpeg,image/webp",
      hidden: true,
      onchange: () => {
        const f = e.files[0];
        e.remove();
        if (f)
          occupe(async () => {
            const r = await o.bring(await enPng(f), use, how);
            if (fait({ [use]: { image: r.image, how: r.how } }))
              o.say(
                [
                  r.how === "whole"
                    ? "Your picture takes the place of ours"
                    : "Your strokes lie over the drawing, and stay when the map changes",
                  ...r.notes,
                ].join(". "),
                false,
              );
          });
      },
    });
    document.body.append(e);
    e.click();
  };
  const carte = (la, i, titre, dit, f) =>
    html(
      "button",
      { class: "maniere" + (la ? " la" : ""), "aria-pressed": la, disabled: travail, onclick: f },
      sceau(i, la ? "bleu" : "miel"),
      html("span", {}, html("b", {}, titre), html("small", {}, dit)),
    );
  /** one line for each holder of land : its colour, and the way back to the one of the game */
  const couleurs = () => {
    const L = o.holders();
    if (!L.length) return null;
    return html(
      "div",
      { class: "bloc" },
      html("h3", {}, "Colours of the factions"),
      html(
        "p",
        { class: "invite" },
        "For the drawing and the pictures saved here. In the game, a faction keeps its own colour.",
      ),
      html(
        "div",
        { class: "teintes" },
        L.map((f) =>
          html(
            "label",
            { class: "teinte" },
            html("input", {
              type: "color",
              value: f.colour,
              "aria-label": f.name,
              onkeydown: (e) => e.stopPropagation(),
              onchange: (e) => fait({ colours: { [f.key]: e.target.value } }),
            }),
            html("span", { "data-as-typed": "" }, f.name),
            f.chosen
              ? html(
                  "button",
                  {
                    class: "lien",
                    type: "button",
                    onclick: (e) => {
                      e.preventDefault();
                      fait({ colours: { [f.key]: null } });
                    },
                  },
                  "Its own",
                )
              : null,
          ),
        ),
      ),
    );
  };
  const montre = () => {
    const A = o.art(),
      a = A[use],
      vieux = o.stale()[use],
      [l, h] = o.size(use);
    app(
      bascule,
      Object.entries(USES).map(([k, [t]]) =>
        html(
          "button",
          {
            role: "tab",
            "aria-selected": use === k,
            class: use === k ? "la" : "",
            onclick: () => {
              use = k;
              calques = null;
              montre();
              peint();
              bascule.querySelector(".la").focus();
            },
          },
          t,
        ),
      ),
      html(
        "label",
        { class: "nue" },
        html("input", {
          type: "checkbox",
          role: "switch",
          checked: !nue,
          onchange: (e) => {
            nue = !e.target.checked;
            peint();
          },
        }),
        "With the colours of the game",
      ),
    );
    app(
      droite,
      html("p", { class: "legende" }, USES[use][1] + "."),
      html(
        "div",
        { class: "bloc" },
        html("h3", {}, "Where the picture comes from"),
        carte(
          !a,
          "carte",
          "Drawn from the map",
          "It follows every change by itself.",
          () => a && fait({ [use]: null }) && o.say("The picture follows the map again. Ctrl+Z brings yours back"),
        ),
        carte(
          a?.how === "over",
          "plume",
          "My touches over the drawing",
          "The drawing goes on following the map, your strokes stay on top.",
          () => apporte("over"),
        ),
        carte(
          a?.how === "whole",
          "image",
          "A picture of my own",
          `${l} × ${h}, or any size in the same proportions.`,
          () => apporte("whole"),
        ),
        vieux
          ? html(
              "p",
              { class: "vieux" },
              "The map changed since you brought this picture: " +
                vieux.map((k) => (k === "ground" ? "coasts and woods" : k)).join(", ") +
                ".",
            )
          : null,
      ),
      html(
        "div",
        { class: "bloc" },
        html("h3", {}, "To touch it up"),
        html(
          "p",
          { class: "invite" },
          "Save the layers, draw over them in any painting program, then bring your picture back. Only what you changed is kept.",
        ),
        html(
          "button",
          {
            class: "fin",
            disabled: travail,
            onclick: () =>
              occupe(async () => {
                calques = await o.layers(use);
              }),
          },
          sceau("image"),
          html("span", {}, travail ? "Working…" : "Save the layers"),
        ),
        calques
          ? html(
              "p",
              { class: "chemin" },
              html("span", { "data-as-typed": "" }, calques.folder),
              html(
                "button",
                {
                  class: "lien",
                  onclick: () => navigator.clipboard.writeText(calques.folder).then(() => o.say("Copied")),
                },
                "Copy the path",
              ),
            )
          : null,
      ),
      couleurs(),
      a?.how === "whole"
        ? null
        : html(
            "div",
            { class: "bloc" },
            html("h3", {}, "How strongly it is drawn"),
            ...Object.entries(FORCE).map(([k, t]) => {
              const v = A[k] ?? 1,
                dit = html("small", {}, Math.round(v * 100) + " %");
              return html(
                "label",
                { class: "force", style: `--p:${v / 2}` },
                html("span", {}, t, dit),
                html("input", {
                  type: "range",
                  min: 0,
                  max: 2,
                  step: 0.05,
                  value: v,
                  "aria-label": t,
                  onkeydown: (e) => e.stopPropagation(),
                  oninput: (e) => {
                    dit.textContent = Math.round(e.target.value * 100) + " %";
                    e.target.parentNode.style.setProperty("--p", e.target.value / 2);
                  },
                  onchange: (e) => fait({ [k]: +e.target.value }),
                }),
              );
            }),
            Object.keys(FORCE).some((k) => k in A)
              ? html(
                  "button",
                  { class: "lien", onclick: () => fait({ woods: null, mountains: null, borders: null }) },
                  "As drawn at first",
                )
              : null,
          ),
    );
  };
  montre();
  peint();
  return {
    corps: [
      html(
        "div",
        { class: "chef" },
        html("h2", {}, "Minimap"),
        html("p", {}, "The two pictures the game shows of your whole map. Leave them to the map, or make them yours."),
      ),
      droite,
      html("div", { class: "droite" }, bascule, cadre),
    ],
    refais: () => {
      if (!droite.contains(document.activeElement) || !["range", "color"].includes(document.activeElement.type))
        montre();
      peint();
    },
  };
}
