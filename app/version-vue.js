// version-vue.js - which version one has, in sight, and a word when a newer one is there. The window and the first page show the same sheet.
import { html } from "./elements.js";
import { sceau } from "./icones.js";
import { langue } from "./langue.js";
const appelle = (q) =>
  fetch("/api/version", q ? { method: "POST", headers: { "x-cartographe": "1" }, body: JSON.stringify(q) } : {}).then(
    async (r) => {
      const j = await r.json();
      if (!r.ok) throw Error(j.error || "No answer");
      return j;
    },
  );
const CLE = "cartographer-version",
  garde = (k, v) => {
    try {
      if (v === undefined) return localStorage.getItem(k);
      localStorage.setItem(k, v);
    } catch {
      return null;
    }
  },
  mots = (N) => N?.[langue() === "fr" ? "fr" : "en"] || [],
  liste = (L) =>
    L.length
      ? html(
          "ul",
          { class: "neufs" },
          ...L.map((t) => html("li", { "data-as-typed": "" }, sceau("valide", "bleu"), html("span", {}, t))),
        )
      : null;
const dehors = (t, u) => html("a", { class: "fin", href: u, target: "_blank", rel: "noreferrer" }, html("span", {}, t));
/** v : /api/version. The one thing to say, the words under it, and the one thing to do */
export function said(v) {
  const n = v.newer;
  return v.state === "waits"
    ? [`Version ${n} is ready`, "It takes about ten seconds. Your maps and your settings stay as they are.", "restart"]
    : v.state === "comes"
      ? [
          `Version ${n || ""} is on its way`.replace("  ", " "),
          "Go on drawing: we tell you here when it is ready.",
          null,
        ]
      : v.state === "out"
        ? [
            `Version ${n} is out`,
            "It could not come by itself. Take the setup, and run it: your maps and your settings stay as they are.",
            "page",
          ]
        : v.state === "out-source"
          ? [`Version ${n} is out`, "You run The Cartographer from its source: take the new one the same way.", "page"]
          : v.state === "last"
            ? ["You have the last version", null, "look"]
            : v.state === "silent"
              ? ["GitHub does not answer", "Look at your connection, then try again.", "look"]
              : ["Is there a newer one?", null, "look"];
}
/** X : { ouvre(large, ...), barre(...), boite } */
export async function feuilleVersion(X) {
  let v = await appelle().catch(() => null),
    court = false;
  const feuille = html("div", { class: "version" });
  if (!v) return;
  const peint = () => {
      const [t, d, quoi] = said(v),
        neuves = v.state === "waits" ? mots(v.news) : [],
        nous = mots(v.ours),
        bouton =
          quoi === "restart"
            ? html(
                "button",
                { class: "gros", onclick: repart },
                sceau("valide", "rouge"),
                html("span", {}, "Restart now"),
              )
            : quoi === "page"
              ? dehors("Get it", v.page)
              : quoi === "look"
                ? html(
                    "button",
                    { class: "fin", disabled: court, onclick: regarde },
                    html("span", {}, court ? "Looking\u2026" : v.state === "unknown" ? "Look now" : "Look again"),
                  )
                : null;
      feuille.replaceChildren(
        ...[
          html("h2", {}, "The Cartographer ", html("b", { class: "numero", "data-as-typed": "" }, v.version)),
          html(
            "section",
            { class: "annonce1 " + v.state },
            html("div", { "aria-live": "polite" }, html("h3", {}, t), d ? html("p", {}, d) : null),
            bouton,
          ),
          ...(neuves.length ? [liste(neuves)] : []),
          ...(v.state === "waits"
            ? [html("p", { class: "calme" }, "Or later: it goes in place the next time you open The Cartographer.")]
            : []),
          ...(nous.length && v.state !== "waits" ? [html("h3", {}, "New in this version"), liste(nous)] : []),
          v.posed
            ? html(
                "label",
                { class: "coche1" },
                html("input", {
                  type: "checkbox",
                  ...(v.automatic ? { checked: "" } : {}),
                  onchange: async (e) => {
                    v = await appelle({ automatic: e.target.checked }).catch(() => v);
                    peint();
                  },
                }),
                html(
                  "span",
                  {},
                  "Bring new versions by themselves",
                  html(
                    "small",
                    {},
                    "Every few hours it asks github.com for the last number. It sends nothing about you.",
                  ),
                ),
              )
            : null,
          html(
            "p",
            { class: "calme" },
            html(
              "a",
              { class: "lien", href: v.changes, target: "_blank", rel: "noreferrer" },
              "Everything that changed",
            ),
          ),
        ].filter(Boolean),
      );
    },
    regarde = async () => {
      court = true;
      peint();
      v = await appelle({ look: true }).catch(() => ({ ...v, state: "silent" }));
      court = false;
      peint();
      pastilles.forEach((f) => f(v));
    };
  const repart = async () => {
    try {
      await appelle({ restart: true });
    } catch (e) {
      feuille.querySelector(".annonce1 p")?.replaceChildren(e.message);
      return;
    }
    document.body.replaceChildren(
      html(
        "main",
        { class: "adieu" },
        html("h1", {}, `Version ${v.newer} takes its place`),
        html("p", {}, "The Cartographer opens again by itself in a few seconds. You can close this window."),
      ),
    );
    setTimeout(() => close(), 1500);
  };
  peint();
  X.ouvre(false, feuille, X.barre());
  garde(CLE, v.version);
  pastilles.forEach((f) => f(v));
  const t = setInterval(async () => {
    if (!feuille.isConnected || !X.boite.open) return clearInterval(t);
    if (court || v.state !== "comes") return;
    v = await appelle().catch(() => v);
    peint();
    pastilles.forEach((f) => f(v));
  }, 3000);
}
const pastilles = [];
/** the word in the top bar : nothing most of the time, then "0.5.1 is ready", or once after a change, "New: 0.5.0" */
export function pastilleVersion(X, dejaVenu = false) {
  const el = html(
      "button",
      { class: "neuve-version", hidden: true, "aria-label": "Version", onclick: () => feuilleVersion(X) },
      sceau("valide", "miel"),
    ),
    avant = garde(CLE),
    dis = (v) => {
      const pret = ["waits", "out", "out-source"].includes(v.state),
        change = !pret && v.version && (avant ? avant !== v.version : dejaVenu) && garde(CLE) !== v.version;
      if (!avant && !dejaVenu) garde(CLE, v.version);
      el.hidden = !pret && !change;
      el.classList.toggle("pret", pret);
      const mot = pret
        ? v.state === "waits"
          ? `Version ${v.newer} is ready`
          : `Version ${v.newer} is out`
        : `You now have version ${v.version}`;
      el.setAttribute("aria-label", mot);
      el.replaceChildren(sceau("valide", pret ? "miel" : "bleu"), html("span", {}, mot));
    };
  const voit = () =>
    document.hidden ||
    appelle()
      .then((v) => v.version && dis(v))
      .catch(() => {});
  pastilles.push(dis);
  voit();
  setTimeout(voit, 45000);
  setInterval(voit, 3e5);
  addEventListener("focus", voit);
  return el;
}
