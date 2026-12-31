// home.js - the first page : the map you were on, the others, and whether this computer has what a map needs to reach the game.
import { html } from "./elements.js";
import { icone, pigments, sceau } from "./icones.js";
import { ornements } from "./parchemin.js";
import { nouvelle, projet, quand } from "./cartes-vue.js";
import { drapeau } from "./drapeaux.js";
import { dessin } from "./play-art.js";
import { feuilleCarte, points3 } from "./maps-vue.js";
import { parcourir } from "./wait-vue.js";
import { feuilleVersion, pastilleVersion } from "./version-vue.js";
import { choisitLangue, langue, langueVoulue, LANGUES, parle } from "./langue.js";
const $ = (s) => document.querySelector(s),
  boite = $("#boite"),
  lit = (a) => fetch(a).then((r) => r.json());
pigments();
ornements();
const Nom = (m) => m.title || m.name[0].toUpperCase() + m.name.slice(1).replaceAll("-", " "),
  va = (n) => {
    document.body.classList.add("part");
    location.href = "/?map=" + encodeURIComponent(n);
  };
let venuDe = null;
const rentre = () => {
  const f = venuDe;
  venuDe = null;
  f?.();
};
const X = {
  boite,
  ouvre: (large, ...f) => {
    boite.className = large ? "large" : "";
    boite.replaceChildren(...f);
    if (!boite.open) boite.showModal();
  },
  barre: (...x) =>
    html(
      "div",
      { class: "barre" },
      ...x,
      venuDe
        ? html("button", { class: "fin", onclick: rentre }, sceau("annule", "miel"), html("span", {}, "Back"))
        : null,
      html("button", { class: "fin", onclick: () => boite.close() }, sceau("ferme", "miel"), html("span", {}, "Close")),
    ),
  va,
  courant: null,
  retour: (f) => {
    venuDe = f;
  },
};
boite.addEventListener("close", () => {
  venuDe = null;
});
boite.addEventListener("cancel", (e) => {
  if (venuDe && !boite.oncancel) {
    e.preventDefault();
    rentre();
  }
});
boite.onclick = (e) => {
  if (e.target === boite && !boite.oncancel) boite.close();
};
const compte = (n, un, l) => `${n.toLocaleString("en-US")} ${n === 1 ? un : l}`,
  contenu = (m) => `${compte(m.towns.length, "town", "towns")}, ${compte(m.gestures, "gesture", "gestures")}`,
  nomme = (m) => html("b", {}, html("bdi", m.sample ? {} : { "data-as-typed": "" }, Nom(m)));
/** the very first start : the example takes a few seconds, and the page says so instead of staying empty */
const attends = () => {
  $("#derniere").replaceChildren(
    html(
      "p",
      { class: "mot", role: "status" },
      "The example map is being drawn: a few seconds, this once. You can begin your own map now.",
    ),
  );
  setTimeout(liste, 1200);
};
/** maps whose files are spoiled : named, the others stay in reach */
const abimees = (l) => {
  if (l.length)
    $("#recentes").append(
      html(
        "div",
        { class: "perdues" },
        ...l.map((n) =>
          html(
            "p",
            {},
            html("b", { "data-as-typed": "" }, Nom({ name: n })),
            html("small", {}, "This map cannot be read. Its files are still there, and nothing was changed."),
          ),
        ),
      ),
    );
};
const liste = () =>
  lit("/api/cartes?lost")
    .then((r) => {
      cartes(r.maps);
      perdues(r.lost);
      abimees(r.broken || []);
      if (r.drawing && !r.maps.length) attends();
      else if (r.failed && !r.maps.length)
        $("#derniere").replaceChildren(
          html("p", { class: "mot mal" }, "The example map could not be drawn. You can still begin a map of your own."),
        );
    })
    .catch(() => {
      $("#derniere").replaceChildren(
        html("p", { class: "mot mal" }, "The Cartographer's server is closed. Open The Cartographer again."),
      );
    });
const plus3 = (m) => {
  venuDe = null;
  feuilleCarte(X, m, (garde) => {
    if (!garde) boite.close();
    liste();
  });
};
const image = (m) =>
  m.picture
    ? html("img", { alt: "", src: `/cartes/${encodeURIComponent(m.name)}/images/card.jpg?${m.picture}` })
    : m.sample
      ? html("img", { alt: "", src: "example-card.jpg" })
      : html("div", { class: "sansimage" }, dessin("neuve"));
function cartes(l) {
  const vraies = l.filter((m) => !m.sample).sort((a, b) => b.changed - a.changed),
    ex = l.find((m) => m.sample);
  let der = null;
  try {
    der = localStorage.getItem("cartographer-last");
  } catch {}
  const un = vraies.find((m) => m.name === der) || vraies[0] || ex,
    reste = [...vraies, ex].filter((m) => m && m !== un);
  $("#derniere").replaceChildren(
    ...(un
      ? [
          html("a", { class: "grande", href: "/?map=" + encodeURIComponent(un.name) }, image(un)),
          html(
            "div",
            { class: "pied" },
            html(
              "div",
              {},
              nomme(un),
              html(
                "small",
                {},
                un.sample && !un.gestures
                  ? "Look around, try every tool on it"
                  : `${quand(un.changed)}. ${contenu(un)}`,
              ),
            ),
            points3(un, plus3),
            html(
              "button",
              { class: "gros", onclick: () => va(un.name) },
              sceau("valide", "rouge"),
              html("span", {}, un.sample && !un.gestures ? "Look around" : "Continue"),
            ),
          ),
        ]
      : []),
  );
  $("#recentes").replaceChildren(
    ...(reste.length
      ? [
          html("h2", {}, "Recent"),
          html(
            "div",
            { class: "rangees" },
            ...reste.map((m) =>
              html(
                "div",
                { class: "avec3" },
                html(
                  "a",
                  { class: "recente", href: "/?map=" + encodeURIComponent(m.name) },
                  image(m),
                  html(
                    "span",
                    {},
                    nomme(m),
                    html(
                      "small",
                      {},
                      m.sample && !m.gestures
                        ? "Look around, try every tool on it"
                        : `${quand(m.changed)}. ${m.hexes[0].toLocaleString("en-US")} \u00d7 ${m.hexes[1].toLocaleString("en-US")} hexes`,
                    ),
                  ),
                ),
                points3(m, plus3),
              ),
            ),
          ),
        ]
      : []),
    ...(vraies.every((m) => !m.towns.length)
      ? [
          html("h2", { class: "suite" }, "Your first map"),
          html(
            "ol",
            { class: "premiers" },
            ...[
              ["sculpt", "Shape the land", "Mountains, rivers, coasts and woods, with brushes"],
              ["town", "Found its towns", "Then its roads, its regions and who holds them"],
              ["army", "Play it", "The red button takes the map to the game"],
            ].map(([i, n, d]) => html("li", {}, icone(i), html("span", {}, html("b", {}, n), html("small", {}, d)))),
          ),
        ]
      : []),
  );
}
/** a map whose folder was moved, or whose disk is away : said, with the one thing to do */
const perdues = (l) => {
  if (l.length)
    $("#recentes").append(
      html(
        "div",
        { class: "perdues" },
        ...l.map((n) =>
          html(
            "p",
            {},
            html("b", { "data-as-typed": "" }, Nom({ name: n })),
            html("small", {}, "Its folder is no longer where it was. Plug its disk in, or show the new place."),
            html("button", { class: "fin", onclick: () => projet(X) }, html("span", {}, "Show its folder\u2026")),
          ),
        ),
      ),
    );
};
$("#faire").append(
  ...[
    ["neuve", "New map", "A name, a size, and you draw", () => nouvelle(X)],
    ["ouvre", "Open a map", "Its folder, or a CAIME or Terry project", () => projet(X)],
  ].map(([c, n, d, f]) =>
    html("button", { class: "fin", onclick: f }, dessin(c), html("span", {}, n, html("small", {}, d))),
  ),
);
// ---- this computer
const MAGASIN = "https://store.steampowered.com/app/1142710/",
  POSE = "steam://install/1880380";
let etat = null,
  montre = false;
const dit = {
  game: {
    update: "Steam has an update waiting for the game",
    coming: "Steam is installing the game",
    away: "The game is on a disk that is not plugged in",
    missing: "The game was not found",
  },
  kit: {
    update: "Steam has an update waiting for the Assembly Kit",
    coming: "The Assembly Kit is on its way",
    away: "The Assembly Kit is on a disk that is not plugged in",
    missing: "The Assembly Kit is not installed",
  },
};
const lien = (t, h) =>
  html(
    "a",
    { class: "fin", href: h, ...(h.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {}) },
    html("span", {}, t),
  );
function ordi() {
  if (!etat) return;
  const { game: g, kit: k } = etat,
    bon = (e) => e.state === "ready" || e.state === "update",
    tout = bon(g) && bon(k),
    ligne = (e, n, quoi) => {
      const c = bon(e) ? ["valide", "bleu"] : e.state === "coming" ? ["savoir", "miel"] : ["menace", "rouge"];
      return html(
        "div",
        { class: "etat" },
        sceau(...c),
        html(
          "div",
          {},
          html("b", {}, e.state === "ready" ? n : dit[quoi][e.state] + (e.percent != null ? `: ${e.percent}%` : "")),
          ...(e.path ? [html("small", { "data-as-typed": "" }, e.path)] : []),
        ),
      );
    };
  $("#ordi").replaceChildren(
    html(
      "button",
      {
        class: "pastille",
        "aria-expanded": montre,
        "aria-controls": "machine",
        onclick: () => {
          montre = !montre;
          ordi();
        },
      },
      sceau(...(tout ? ["valide", "bleu"] : ["savoir", "miel"])),
      html("span", {}, tout ? "The game and its kit are ready" : !bon(g) ? dit.game[g.state] : dit.kit[k.state]),
    ),
  );
  $("#machine")?.remove();
  if (!montre) return;
  const champ = html("input", {
      type: "text",
      spellcheck: false,
      value: etat.by === "hand" ? g.path || "" : "",
      placeholder: "The folder that holds Warhammer3.exe",
      "aria-label": "Folder of the game",
    }),
    mot = html("p", { class: "mot", "aria-live": "polite" });
  const prend = async (v) => {
    const r = await fetch("/api/machine", {
      method: "POST",
      headers: { "x-cartographe": "1" },
      body: JSON.stringify({ game: v }),
    }).then((r) => r.json());
    if (r.error) {
      mot.textContent = r.error;
      mot.classList.add("mal");
    } else {
      etat = r;
      ordi();
    }
  };
  champ.onkeydown = (e) => {
    if (e.key === "Enter") prend(champ.value);
  };
  $("header").after(
    html(
      "section",
      { id: "machine", "aria-label": "Your computer" },
      html("div", { class: "etats" }, ligne(g, "Total War: WARHAMMER III", "game"), ligne(k, "Assembly Kit", "kit")),
      ...(g.state === "missing"
        ? [
            html("p", {}, "You can draw without the game. It is needed to use its models, and to play your map."),
            html("div", { class: "actions" }, lien("See it on Steam", MAGASIN)),
          ]
        : bon(g) && k.state === "missing"
          ? [
              html(
                "p",
                {},
                "The kit is free, and turns a map into a mod. You can draw while Steam fetches it: this line changes by itself.",
              ),
              html("div", { class: "actions" }, lien("Install it with Steam", POSE)),
            ]
          : k.state === "coming"
            ? [html("p", {}, "You can draw in the meantime: this line changes by itself.")]
            : g.state === "away" || k.state === "away"
              ? [html("p", {}, "Plug the disk in: this line changes by itself.")]
              : []),
      ...(etat.wrong
        ? [
            html(
              "p",
              { class: "mot mal" },
              "The folder you had chosen is no longer the game: Steam's answer is used instead.",
            ),
          ]
        : []),
      html(
        "details",
        { ...(g.state === "missing" || etat.wrong ? { open: "" } : {}) },
        html("summary", {}, "Choose the folder by hand"),
        html(
          "div",
          { class: "ici" },
          champ,
          parcourir(champ, "Total War: WARHAMMER III", prend),
          html("button", { class: "fin", onclick: () => prend(champ.value) }, html("span", {}, "Use this folder")),
          ...(g.by === "hand"
            ? [html("button", { class: "fin", onclick: () => prend("") }, html("span", {}, "Let the tool search"))]
            : []),
        ),
        mot,
        html(
          "p",
          { class: "note" },
          "From the Microsoft Store or Epic? Show the folder: only Steam tells where its games are.",
        ),
      ),
    ),
  );
}
const regarde = async () => {
  const n = await lit("/api/machine").catch(() => null);
  if (n && JSON.stringify(n) !== JSON.stringify(etat)) {
    const neuf = !etat;
    etat = n;
    if (neuf)
      montre =
        !!n.wrong ||
        n.game.state === "away" ||
        (["ready", "update"].includes(n.game.state) && !["ready", "update"].includes(n.kit.state));
    /* without the game, drawing comes first : the seal above says it, and opens the rest */ if (
      !$("#machine input:focus")
    )
      ordi();
  }
};
setInterval(() => {
  if (!document.hidden && !["ready"].includes(etat?.kit.state)) regarde();
}, 6000);
addEventListener("focus", regarde);
// ---- the language, in sight
const langues = () =>
  $("#parler").replaceChildren(
    ...Object.entries(LANGUES).map(([c, n]) =>
      html(
        "button",
        {
          "data-as-typed": "",
          lang: c,
          "aria-pressed": langue() === c,
          onclick: async () => {
            await choisitLangue(c);
            langues();
          },
        },
        drapeau(c),
        html("span", {}, n),
      ),
    ),
  );
await parle(langueVoulue());
langues();
{
  let deja = null;
  try {
    deja = localStorage.getItem("cartographer-last");
  } catch {}
  $("#ordi").before(pastilleVersion(X, !!deja));
  lit("/api/version")
    .then((v) => {
      if (v.version)
        $("#version").replaceChildren(
          html("button", { class: "lien", onclick: () => feuilleVersion(X) }, `Version ${v.version}`),
        );
    })
    .catch(() => {});
}
await Promise.all([liste(), regarde()]);
document.documentElement.dataset.pret = "1";
$("#derniere .gros")?.focus({ preventScroll: true });
addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
