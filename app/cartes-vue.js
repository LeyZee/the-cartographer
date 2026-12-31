// cartes-vue.js - the pages that make a map : New map, and Open a project. The home page and the map share them.
//   X : { boite, ouvre(large, ...nodes), barre(...buttons), va(name), courant: the open map or null, retour(page): where Back leads after a failure }
import { html } from "./elements.js";
import { icone, sceau } from "./icones.js";
import { dessin } from "./play-art.js";
import { attente, parcourir } from "./wait-vue.js";
import { jauge } from "./taille.js";
import { commence, taille } from "./nouvelle-vue.js";
const borne = (v, a, b) => Math.min(b, Math.max(a, v)),
  Nom = (n) => n[0].toUpperCase() + n.slice(1).replaceAll("-", " "),
  parmi = (g, e) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === e));
/** when, in the words of someone who comes back */
export function quand(t, ici = Date.now()) {
  const d = new Date(t),
    h = `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`,
    jour = (q) => {
      const a = new Date(q);
      return Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) / 864e5;
    },
    n = jour(ici) - jour(t);
  return n <= 0
    ? `Today at ${h}`
    : n === 1
      ? `Yesterday at ${h}`
      : n < 14
        ? `${n} days ago`
        : n < 60
          ? `${Math.round(n / 7)} weeks ago`
          : `${Math.round(n / 30.4)} months ago`;
}
export const enId = (s) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40),
  envoie = (a, b) =>
    fetch(a, { method: "POST", headers: { "x-cartographe": "1" }, body: JSON.stringify(b) }).then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      return j;
    });
/** the three kinds of folder that open here, and what one finds in each */
const portes = () =>
  html(
    "ul",
    { class: "sortes" },
    ...[
      ["read", "The Cartographer", "It opens where it is, and goes on.", "Its folder"],
      ["caime", "CAIME", "Its towns, roads and regions, as a copy.", "map.hex"],
      ["terry", "Terry", "Its painted ground and its relief, as a copy.", ".terry"],
    ].map(([d, n, q, f]) =>
      html(
        "li",
        {},
        dessin(d),
        html("b", { "data-as-typed": "" }, n),
        html("span", {}, q),
        html("small", /\./.test(f) ? { "data-as-typed": "" } : {}, f),
      ),
    ),
  );
/** open what was made in CAIME or in Terry, as a copy. First which one, then which part of it */
export async function projet(X) {
  const { ouvre: ouvreBoite, barre } = X,
    L = await fetch("/api/projets")
      .then((r) => r.json())
      .catch(() => []),
    mot = html("p", { class: "mot", "aria-live": "polite" }),
    champ = html("input", {
      type: "text",
      placeholder: "Folder of a map, or a .cartographer, map.hex or .terry file",
      "aria-label": "Folder of the project",
      spellcheck: false,
    }),
    va2 = html(
      "button",
      { class: "fin", onclick: () => voit(champ.value) },
      sceau("valide"),
      html("span", {}, "Read it"),
    );
  let lit = false;
  const voit = async (p) => {
    if (lit || !p.trim()) return;
    lit = true;
    mot.classList.remove("mal");
    mot.textContent = "Reading the project\u2026";
    try {
      if (/\.cartographer"?\s*$/i.test(p)) return X.va((await envoie("/api/adopte", { path: p })).name);
      let r;
      try {
        r = await envoie("/api/projet", { path: p });
      } catch (e) {
        const a = await envoie("/api/adopte", { path: p }).catch(() => null);
        if (a) return X.va(a.name);
        throw e;
      }
      choisitCadre(X, p, r);
    } catch (e) {
      mot.textContent = e.message;
      mot.classList.add("mal");
    } finally {
      lit = false;
    }
  };
  champ.onkeydown = (e) => {
    if (e.key === "Enter") voit(champ.value);
  };
  ouvreBoite(
    false,
    html("h2", {}, "Open a project"),
    portes(),
    ...(L.length
      ? [
          html("h3", {}, "Found on this computer"),
          html(
            "div",
            { class: "liste" },
            ...L.map((q) =>
              html(
                "button",
                { class: "ligne", onclick: () => voit(q.path) },
                html("span", {}, q.name.replaceAll("_", " "), html("small", {}, q.game)),
              ),
            ),
          ),
        ]
      : []),
    html("h3", {}, L.length ? "Elsewhere" : "Where is it?"),
    html("div", { class: "ici" }, champ, parcourir(champ, "The folder of a map or of a project", voit)),
    html("p", { class: "petit" }, "A project of CAIME or Terry is only read, never changed."),
    mot,
    barre(va2),
  );
  if (!L.length) champ.focus();
}
async function choisitCadre(X, chemin, p) {
  const { boite, ouvre: ouvreBoite, barre, va, courant: nom } = X,
    l = await fetch("/api/cartes")
      .then((r) => r.json())
      .catch(() => []),
    looks = looksDe(l),
    [W, H] = p.hexes,
    titre = (p.title || "map").replace(/_map(_\d+)?$/, "").replaceAll("_", " "),
    { w, h, cells } = p.picture,
    E = Math.max(1, Math.min(4, Math.floor(420 / Math.max(w, h))));
  let cadre = p.whole
      ? null
      : [Math.max(0, (W - 240) >> 1) & ~1, Math.max(0, (H - 200) >> 1), Math.min(240, W), Math.min(200, H)],
    look = looks.includes(nom) ? nom : looks[0];
  const cv = html("canvas", {
      width: w * E,
      height: h * E,
      class: "apercu",
      role: "img",
      "aria-label": "The project, seen from above",
    }),
    x = cv.getContext("2d"),
    TEINTES = { m: "#8fb0ac", r: "#5f8f9d", i: "#a08a6c", f: "#8d9a62", t: "#9c4a2c", v: "#8c1c12", p: "#e6d3a3" },
    mot = html("p", { class: "mot", "aria-live": "polite" }),
    champ = html("input", {
      type: "text",
      maxlength: 40,
      value: titre.charAt(0).toUpperCase() + titre.slice(1),
      "aria-label": "Name of the map",
      oninput: () => juge(),
    }),
    va3 = html("button", { class: "fin", onclick: () => ouvre() }, sceau("valide"), html("span", {}, "Open a copy"));
  const dessine = () => {
    if (cells)
      for (let i = 0; i < cells.length; i++) {
        x.fillStyle = TEINTES[cells[i]];
        x.fillRect((i % w) * E, ((i / w) | 0) * E, E, E);
      }
    else {
      x.fillStyle = TEINTES.p;
      x.fillRect(0, 0, cv.width, cv.height);
    }
    if (!cadre) return;
    const [a, b, c, d] = cadre.map((v, i) => v * (i & 1 ? cv.height / H : cv.width / W));
    x.fillStyle = "rgba(43,29,16,.42)";
    for (const q of [
      [0, 0, cv.width, b],
      [0, b + d, cv.width, cv.height],
      [0, b, a, d],
      [a + c, b, cv.width, d],
    ])
      x.fillRect(...q);
    x.strokeStyle = "#8c1c12";
    x.lineWidth = 2;
    x.strokeRect(a, b, c, d);
  };
  const nombre = (i) =>
      html("input", {
        type: "number",
        min: 40,
        max: p.max,
        step: 1,
        value: cadre ? cadre[i] : [0, 0, W, H][i],
        "aria-label": i === 2 ? "Hexes wide" : "Hexes high",
        oninput: (e) => {
          cadre ??= [0, 0, W, H];
          cadre[i] = +e.target.value;
          tient();
          juge();
        },
      }),
    nl = nombre(2),
    nh = nombre(3),
    tient = () => {
      if (!cadre) return;
      cadre[0] = borne(cadre[0], 0, Math.max(0, W - cadre[2])) & ~1;
      cadre[1] = borne(cadre[1], 0, Math.max(0, H - cadre[3])) | 0;
      dessine();
    };
  const place = (e) => {
    if (!(e.buttons & 1)) return;
    const r = cv.getBoundingClientRect();
    cadre ??= [0, 0, Math.min(200, W), Math.min(160, H)];
    nl.value = cadre[2];
    nh.value = cadre[3];
    cadre[0] = Math.round(((e.clientX - r.left) / r.width) * W - cadre[2] / 2);
    cadre[1] = Math.round(((e.clientY - r.top) / r.height) * H - cadre[3] / 2);
    tient();
    juge();
  };
  cv.onpointerdown = (e) => {
    cv.setPointerCapture(e.pointerId);
    place(e);
  };
  cv.onpointermove = place;
  const choix = html(
      "select",
      {
        "aria-label": "Grounds and models",
        onchange: (e) => {
          look = e.target.value;
        },
      },
      ...looks.map((n) => html("option", { value: n, ...(n === look ? { selected: "" } : {}) }, nomLook(n))),
    ),
    tout = p.whole
      ? html(
          "button",
          {
            class: "fin",
            onclick: () => {
              cadre = null;
              nl.value = W;
              nh.value = H;
              dessine();
              juge();
            },
          },
          html("span", {}, "All of it"),
        )
      : null;
  const juge = () => {
    const n = enId(champ.value),
      bon = (v, m) => Number.isInteger(v) && v >= 40 && v <= Math.min(p.max, m),
      m =
        cadre && !(bon(cadre[2], W) && bon(cadre[3], H))
          ? `Between 40 and ${p.max} hexes each way, inside the project.`
          : n && l.some((q) => q.name === n)
            ? "There is already a map with this name."
            : "";
    mot.textContent =
      m ||
      (cadre
        ? `${cadre[2]} \u00d7 ${cadre[3]} hexes out of ${W} \u00d7 ${H}. Click the picture to choose the place.`
        : `All of it, ${W} \u00d7 ${H} hexes. Click the picture to take only a part.`);
    mot.classList.toggle("mal", !!m);
    va3.disabled = !n || !!m;
  };
  const ouvre = async () => {
    if (va3.disabled) return;
    const n = enId(champ.value);
    ouvreBoite(
      false,
      html("h2", {}, champ.value.trim()),
      attente(
        "The project is being copied onto the parchment.",
        (cadre ? cadre[2] * cadre[3] : W * H) > 25e4 ? 90 : 12,
      ),
    );
    boite.oncancel = (e) => e.preventDefault();
    try {
      const r = await envoie("/api/nouvelle", {
        name: n,
        title: champ.value.trim(),
        folder: "auto",
        source: "project",
        path: chemin,
        look,
        frame: cadre,
      });
      ouvreBoite(
        false,
        html("h2", {}, champ.value.trim()),
        html(
          "p",
          {},
          [
            ["towns", "town"],
            ["roads", "road"],
            ["rivers", "river"],
            ["objects", "object"],
            ["trees", "tree"],
          ]
            .map(([k, u]) => `${r[k].toLocaleString("en")} ${r[k] === 1 ? u : k}`)
            .join(", ")
            .replace(/, ([^,]*)$/, " and $1") + ".",
        ),
        ...(r.notes.length
          ? [html("h3", {}, "Good to know"), html("ul", { class: "notes" }, ...r.notes.map((t) => html("li", {}, t)))]
          : []),
        barre(
          html("button", { class: "fin", onclick: () => va(n) }, sceau("valide"), html("span", {}, "Go to the map")),
        ),
      );
    } catch (e) {
      ouvreBoite(
        false,
        html("h2", {}, "The project could not be opened"),
        html("p", { class: "etroit" }, e.message),
        barre(),
      );
    } finally {
      boite.oncancel = null;
    }
  };
  ouvreBoite(
    false,
    html("h2", {}, "Which part of it?"),
    html(
      "p",
      {},
      `${p.hex ? "Its hexes are here" : "No hexes: roads and towns are unknown"}${p.terry ? ", with the ground painted in Terry." : ". No Terry ground: the relief will be a first draft."}`,
    ),
    cv,
    html("div", { class: "mesures" }, nl, "\u00d7", nh, "hexes", ...(tout ? [tout] : [])),
    html("h3", {}, "Name"),
    champ,
    html("h3", {}, "Grounds and models"),
    choix,
    mot,
    barre(va3),
  );
  dessine();
  juge();
}
/** begin a map : its name, how big, what is there at first, and whose grounds and models it uses */
let neuve = { nom: "", depart: "land", bords: "", l: 320, h: 240, look: null, image: "", cime: 6, mer: 0 };
/** where the folder of the map goes : said by the tool, following the name, until the person writes another place */
export function place(titre, change) {
  let main = false,
    tour = 0,
    bon = false;
  const champ = html("input", {
      type: "text",
      spellcheck: false,
      "data-as-typed": "",
      "aria-label": "Folder of the map",
      oninput: () => {
        main = !!champ.value.trim();
        suit();
      },
    }),
    mot = html("small", { class: "mot", "aria-live": "polite" });
  const suit = async () => {
    const n = ++tour,
      r = await fetch(
        "/api/dossier?" +
          (main ? "path=" + encodeURIComponent(champ.value) : "title=" + encodeURIComponent(titre() || "My map")),
      )
        .then((r) => r.json())
        .catch(() => ({
          why: "The Cartographer does not answer. Close this window, then open it again: your map is safe",
        }));
    if (n !== tour) return;
    bon = !r.why;
    if (!main && r.path) champ.value = r.path;
    mot.textContent =
      r.why || r.careful || "One folder holds the map, your files and the mod. Move it or share it whole.";
    mot.classList.toggle("mal", !!r.why);
    change();
  };
  const ailleurs = parcourir(champ, "Where the folder of the map goes", (d) => {
    champ.value = d.replace(/[\\/]$/, "") + "\\" + (titre() || "My map").replace(/[<>:"/\\|?*]/g, " ").trim();
    main = true;
    suit();
  });
  return {
    cadre: html(
      "div",
      { class: "placede" },
      html("h3", {}, "Where it is kept"),
      html("div", { class: "ici" }, champ, ailleurs),
      mot,
    ),
    suit,
    bon: () => bon,
    chemin: () => champ.value.trim(),
  };
}
/** where the grounds and the models of a new map come from : the game itself first, when a whole kingdom is here to lend them */
function looksDe(l) {
  return [
    ...new Set([
      ...(l.some((m) => m.kingdom === true) ? ["game"] : []),
      ...l.filter((m) => m.kingdom !== true).map((m) => m.name),
      "example",
    ]),
  ];
}
function nomLook(n) {
  return n === "game"
    ? "Those of the game"
    : n === "example"
      ? "Drawn by hand, without the game"
      : "Those of " + Nom(n);
}
export async function nouvelle(X) {
  const { boite, ouvre: ouvreBoite, barre, va, courant: nom } = X,
    { maps: l, drawing } = await fetch("/api/cartes?lost")
      .then((r) => r.json())
      .catch(() => ({ maps: [] })),
    looks = drawing && !looksDe(l).length ? ["example"] : looksDe(l);
  neuve.look = looks.includes(neuve.look) ? neuve.look : looks.includes(nom) ? nom : looks[0];
  const id = () => enId(neuve.nom),
    pris = (n) => l.some((m) => m.name === n),
    mot = html("p", { class: "mot", "aria-live": "polite" }),
    champ = html("input", {
      type: "text",
      maxlength: 40,
      value: neuve.nom,
      placeholder: "Name of the map",
      "aria-label": "Name of the map",
      oninput: (e) => {
        neuve.nom = e.target.value;
        vue.suit();
        ou.suit();
        juge();
      },
    });
  const vue = commence(neuve, id, () => {
      vue.suit(true);
      juge();
    }),
    mesure4 = taille(neuve, () => {
      vue.suit();
      juge();
    }),
    ou = place(
      () => neuve.nom.trim(),
      () => juge(),
    );
  const departs = html(
    "div",
    { class: "trois quatre", role: "group", "aria-label": "At first" },
    ...[
      ["land", "ground", "Land", "sea on any side"],
      ["island", "beach", "Island", "a coast all round"],
      ["sea", "sea", "Open sea", "raise the land yourself"],
      ["heights", "raise", "Real relief", "from a height map"],
    ].map(([k, i, n, d]) =>
      html(
        "button",
        {
          class: "carteau",
          "aria-pressed": neuve.depart === k,
          onclick: (e) => {
            neuve.depart = k;
            parmi(departs, e.currentTarget);
            relief_.hidden = k !== "heights";
            vue.suit(true);
            juge();
          },
        },
        icone(i, "vif"),
        html("b", {}, n),
        html("small", {}, d),
      ),
    ),
  );
  const avecDossiers = (i) =>
      html(
        "div",
        { class: "ici" },
        i,
        parcourir(i, "A picture of heights", () => {}, "picture"),
      ),
    chiffre = (k, n, min, max) =>
      html(
        "label",
        { class: "mesures" },
        n,
        html("input", {
          type: "number",
          min,
          max,
          step: 1,
          value: neuve[k],
          "aria-label": n,
          oninput: (e) => {
            neuve[k] = +e.target.value;
            juge();
          },
        }),
      ),
    relief_ = html(
      "div",
      { class: "hauteurs", ...(neuve.depart === "heights" ? {} : { hidden: "" }) },
      avecDossiers(
        html("input", {
          type: "text",
          value: neuve.image,
          placeholder: "Where the picture is: C:\\\\\u2026\\\\heights.tif or .png",
          "aria-label": "Picture of heights",
          oninput: (e) => {
            neuve.image = e.target.value;
            juge();
          },
        }),
      ),
      chiffre("cime", "Highest summit, 1 to 14", 1, 14),
      chiffre("mer", "Under the sea, % of a drawn picture", 0, 90),
    );
  const look = html(
      "select",
      {
        "aria-label": "Grounds and models",
        onchange: (e) => {
          neuve.look = e.target.value;
        },
      },
      ...looks.map((n) => html("option", { value: n, ...(n === neuve.look ? { selected: "" } : {}) }, nomLook(n))),
    ),
    va1 = html("button", { class: "fin m", onclick: () => cree() }, sceau("valide"), html("span", {}, "Begin"));
  const juge = () => {
    const n = id(),
      m =
        n && pris(n)
          ? "There is already a map with this name."
          : neuve.depart === "heights" && !neuve.image.trim()
            ? "Say where the picture of heights is."
            : neuve.depart === "heights" && !(neuve.cime >= 1 && neuve.cime <= 14 && neuve.mer >= 0 && neuve.mer <= 90)
              ? "The summit is 1 to 14 high, the sea 0 to 90 %."
              : "";
    mot.textContent = m || (n ? "" : "Give it a name to begin.");
    mot.classList.toggle("mal", !!m);
    va1.disabled = !n || !!m || !mesure4.bon() || !ou.bon();
    va1.lastChild.textContent = mesure4.bon() && jauge(neuve.l, neuve.h).niveau === 2 ? "Begin all the same" : "Begin";
  };
  const cree = async () => {
    if (va1.disabled) return;
    const n = id();
    ouvreBoite(
      false,
      html("h2", {}, neuve.nom.trim()),
      attente(
        neuve.look === "game"
          ? "The parchment is being stretched. The first time, the grounds, trees and mountains of the game are fetched."
          : "The parchment is being stretched.",
        (neuve.look === "game" ? 24 : 2) + jauge(neuve.l, neuve.h).secondes,
      ),
    );
    boite.oncancel = (e) => e.preventDefault();
    try {
      const r = await fetch("/api/nouvelle", {
        method: "POST",
        headers: { "x-cartographe": "1" },
        body: JSON.stringify({
          name: n,
          title: neuve.nom.trim(),
          folder: ou.chemin(),
          source: "new",
          width: neuve.l,
          height: neuve.h,
          start: neuve.depart,
          ...(neuve.depart === "land" && neuve.bords ? { coast: neuve.bords } : {}),
          look: neuve.look,
          ...(neuve.depart === "heights" ? { path: neuve.image, summit: neuve.cime, sea: neuve.mer } : {}),
        }),
      });
      if (!r.ok) throw Error((await r.json()).error);
      va(n);
    } catch (e) {
      X.retour(() => nouvelle(X));
      ouvreBoite(
        false,
        html("h2", {}, "The map could not be made"),
        html("p", { class: "etroit" }, e.message),
        barre(),
      );
    } finally {
      boite.oncancel = null;
    }
  };
  champ.onkeydown = (e) => {
    if (e.key === "Enter") cree();
  };
  ouvreBoite(
    false,
    html(
      "div",
      { class: "depart0" },
      html(
        "div",
        {},
        html("h2", {}, "New map"),
        champ,
        html("h3", {}, "Size, in hexes"),
        mesure4.champs,
        mesure4.dessous,
        html("h3", {}, "Start from"),
        departs,
        vue.cadre,
        relief_,
        ...(looks.length > 1 ? [html("label", { class: "solsde" }, "Grounds and models", look)] : []),
      ),
      html(
        "div",
        {},
        html("h3", {}, "At the same scale", html("small", {}, "Drag the red corner, or click a map to take its size")),
        mesure4.echelle,
        ou.cadre,
      ),
    ),
    barre(mot, va1),
  );
  boite.classList.add("neuf");
  mesure4.suit();
  vue.suit(true);
  ou.suit();
  champ.focus();
  fetch("/api/silhouette")
    .then((r) => r.json())
    .then((s) => s.bits && mesure4.silhouette({ ...s, bits: [...s.bits].map(Number) }))
    .catch(() => {});
}
