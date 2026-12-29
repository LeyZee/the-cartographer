// etagere.js - the shelf : every object of the game at once, by kind, by people, by a word half remembered ; the favourites, the last ones used, those already on this map. Choosing one never closes the map.
import { GENRES, cherche, feux, fiche, nu } from "./objets.js";
import { COMPTES, vie } from "./vie.js";
import { POSES } from "./marques.js";
import { cachet, garde, html } from "./elements.js";
import { icone, trait } from "./icones.js";
const PEUPLE = [
  "Bretonnia",
  "Empire",
  "Dwarfs",
  "Wood Elves",
  "High Elves",
  "Dark Elves",
  "Vampires",
  "Undead",
  "Tomb Kings",
  "Greenskins",
  "Skaven",
  "Norsca",
  "Beastmen",
  "Chaos",
  "Chaos Dwarfs",
  "Kislev",
  "Cathay",
  "Lizardmen",
  "Ogres",
];
// the picture on the door of each kind : the first one the library holds
const PORTES = {
  farm: /farm_wheat/,
  house: /bretonnia.*house_(large|tall)|bretonnia_house/,
  wall: /bretonnia_tower_large|bretonnia_tower_wall/,
  light: /gen_torch/,
  fx: /fire_small/,
  lamp: /light_warm/,
  sound: /sound_waterfall$/,
  mark: /cobbles_decal_04/,
  rock: /generic_props.*gen_rock_0?[1-9]/,
  mount: /empire\/.*mountain/,
  plant: /reeds|shrub/,
  ruin: /gen_ruined_shack_05/,
  camp: /brt_tent|tent_0?1/,
  goods: /treasure_pile|gen_barrel|crate/,
  water: /shipwreck|jetty/,
  sign: /bretonnia_flag|bret.*statue/,
  strange: /crystal/,
  town: /forge|mortuary/,
};
const lis = (k) => {
  try {
    const l = JSON.parse(garde(k) || "[]");
    return Array.isArray(l) ? l.filter((m) => typeof m === "string") : [];
  } catch {
    return [];
  }
};
/** how much of the slope an object takes when nobody says : a field lies on the hill, a rock sits half in it, a house stands straight */
export const pente = (m) => {
  const f = fiche(m);
  return /fence|rail(_|\d|$)/.test(m) || (f.k === "farm" && !/cart/.test(m))
    ? 1
    : f.k === "rock"
      ? 0.6
      : f.k === "plant" || (f.k === "ruin" && /bone|skull|rib|grave|rubble/.test(m))
        ? 0.5
        : 0;
};
/** o : { sc, inst() the objects of the map, vignette(m) a picture drawn here, image, dit, kingdom, nom, explique, prend(m) puts it in the hand, courant() the one in the hand, pipette(), pipetteOn() } */
export function etagere(o) {
  let L = null,
    U = {},
    jeu = false,
    charge = null,
    erreur = "";
  const cours = new Set(),
    etat = { vue: garde("shelf-view") || "kinds", kind: null, texte: "", people: "", light: false, used: false };
  let F = lis("favourites"),
    H = lis("recent");
  const locaux = () =>
      Object.entries(o.sc.modeles)
        .filter(([, q]) => q.sorte === "mont" || q.sorte === "objet")
        .map(([m]) => m),
    surCarte = () => {
      const n = new Map();
      for (const i of o.inst()) if (!i.fixe && i.s !== "ville") n.set(i.m, (n.get(i.m) || 0) + 1);
      return n;
    };
  const ouvre = () =>
    (charge ||= Promise.all([
      o.kingdom
        ? null
        : fetch("/api/objets")
            .then(async (r) => {
              const l = await r.json();
              if (!r.ok) throw Error(l.error);
              return l.map((q) => q[0]);
            })
            .catch((e) => {
              erreur = e.message;
              return null;
            }),
      {},
    ]).then(([l, u]) => {
      U = { ...u, ...COMPTES, ...POSES };
      jeu = !!l;
      const ici = locaux();
      L = l ? [...new Set([...l, ...ici])] : ici;
    }));
  const usage = (m) => U[nu(m)] || 0,
    source = (m) => (jeu && !o.kingdom && !vie(m) ? "/api/objet?m=" + encodeURIComponent(m) : null),
    dit = (m) => {
      const f = fiche(m),
        u = usage(m),
        n = surCarte().get(m);
      return (
        [
          u
            ? `The game's own map holds ${u.toLocaleString("en")}`
            : Object.keys(U).length
              ? "The game's own map never uses it"
              : "",
          n ? `${n} on this one` : "",
          feux(m) ? "comes lit" : f.light ? "glows at night" : "",
          f.moves ? "moves" : "",
          f.still ? "made to move in the game, stands still here" : "",
        ]
          .filter(Boolean)
          .join(", ") +
        ". " +
        (vie(m)
          ? {
              v: "The game plays the real one; this is a likeness.",
              l: "The game casts the real light; this is a likeness.",
              s: "Heard in the game only: the window shows where it stands.",
            }[vie(m).t]
          : m.split("/").pop())
      );
    };
  // a picture may take a second to be made the first time, and a browser holds six calls at once : three at most here, and only for what is in sight, so that saving a gesture never waits behind them
  let enVol = 0;
  const file = [],
    pompe = () => {
      while (enVol < 3 && file.length) {
        const q = file.shift();
        if (!q.im.isConnected) {
          oeil.observe(q.im);
          continue;
        }
        enVol++;
        const fin = () => {
          enVol--;
          pompe();
        };
        q.im.onload = () => {
          q.im.onload = q.im.onerror = null;
          fin();
        };
        q.im.onerror = () => {
          q.im.onload = q.im.onerror = null;
          if (o.sc.modeles[q.m]) q.im.src = o.vignette(q.m);
          else q.im.classList.add("sans");
          fin();
        };
        q.im.src = q.s;
      }
    },
    attendus = new WeakMap(),
    oeil = new IntersectionObserver(
      (l) => {
        for (const e of l)
          if (e.isIntersecting) {
            oeil.unobserve(e.target);
            file.push(attendus.get(e.target));
          }
        pompe();
      },
      { rootMargin: "120px" },
    );
  const image = (m) => {
    const s = source(m),
      im = html("img", { alt: "", draggable: "false" });
    if (s) {
      attendus.set(im, { im, m, s });
      oeil.observe(im);
    } else o.dessine(m, im);
    return im;
  };
  let racine = null,
    grille = null,
    fil = null,
    suite = [],
    vus = 0,
    vigie = null;
  function boutonObjet(m) {
    const f = fiche(m),
      b = html(
        "button",
        { class: "prise", "aria-label": f.n, "aria-pressed": o.courant() === m, onclick: () => choisis(m) },
        image(m),
        cachet(),
      ),
      a = html(
        "button",
        {
          class: "aime",
          "aria-label": (F.includes(m) ? "Take off the favourites: " : "Keep as a favourite: ") + f.n,
          "aria-pressed": F.includes(m),
          onclick: () => aime(m),
        },
        trait("heart"),
      );
    o.explique(b, {
      get img() {
        return source(m) || o.vignetteDe(m);
      },
      n: f.n,
      get a() {
        return dit(m);
      },
      cote: "gauche",
    });
    return html("div", { class: "objet" + (cours.has(m) ? " vient" : ""), "data-m": m }, b, a);
  }
  function aime(m) {
    F = F.includes(m) ? F.filter((q) => q !== m) : [m, ...F];
    garde("favourites", JSON.stringify(F.slice(0, 400)));
    racine?.querySelectorAll(".objet").forEach((e) => {
      if (e.dataset.m === m) {
        const a = e.querySelector(".aime"),
          oui = F.includes(m);
        a.setAttribute("aria-pressed", oui);
        a.setAttribute("aria-label", (oui ? "Take off the favourites: " : "Keep as a favourite: ") + fiche(m).n);
      }
    });
    onglets();
    if (etat.vue === "loved" && !etat.texte) remplis();
  }
  function marque() {
    racine?.querySelectorAll(".objet").forEach((e) => {
      e.classList.toggle("vient", cours.has(e.dataset.m));
      e.querySelector(".prise").setAttribute("aria-pressed", e.dataset.m === o.courant());
    });
  }
  async function choisis(m) {
    if (o.sc.modeles[m]) {
      attendu = null;
      o.prend(m);
      return marque();
    }
    if (cours.has(m)) return void (attendu = m);
    attendu = m;
    cours.add(m);
    marque();
    try {
      const r = await fetch(`/api/carte/${o.nom}/objets`, {
        method: "POST",
        headers: { "x-cartographe": "1" },
        body: JSON.stringify({ model: m }),
      });
      if (!r.ok) throw Error((await r.json()).error);
    } catch (e) {
      cours.delete(m);
      if (attendu === m) attendu = null;
      marque();
      o.dit(e.message, true);
    }
  }
  let attendu = null;
  /** the map just received these models : the one that was asked for comes into the hand */
  function arrive(l) {
    for (const m of l) cours.delete(m);
    if (attendu && o.sc.modeles[attendu]) {
      const m = attendu;
      attendu = null;
      o.prend(m);
    }
    marque();
  }
  function pose(m) {
    if (H[0] === m) return;
    H = [m, ...H.filter((q) => q !== m)].slice(0, 40);
    garde("recent", JSON.stringify(H));
    onglets();
    if (etat.vue === "recent" && !etat.texte) remplis();
  }
  const porte = (k) => {
      const l = L.filter((m) => fiche(m).k === k && filtre(m)),
        P = l.filter((m) => PORTES[k]?.test(m)),
        c = (P.length ? P : l).sort((a, b) => usage(b) - usage(a))[0];
      return [l.length, c];
    },
    filtre = (m) => {
      const f = fiche(m);
      return (!etat.people || f.p === etat.people) && (!etat.light || f.light) && (!etat.used || usage(m) > 0);
    };
  function montre(n) {
    for (const m of suite.slice(vus, vus + n)) grille.append(boutonObjet(m));
    vus = Math.min(suite.length, vus + n);
  }
  function remplis() {
    if (!grille || !L) return;
    grille.scrollTop = 0;
    vus = 0;
    suite = [];
    const t = etat.texte.trim(),
      titre = GENRES.find((q) => q[0] === etat.kind)?.[1];
    fil.replaceChildren();
    grille.className = "etal";
    if (!t && etat.vue === "kinds" && !etat.kind) {
      grille.className = "etal portes";
      const l = GENRES.map(([k, n]) => [k, n, ...porte(k)]).filter((q) => q[2]);
      fil.append(html("span", {}, l.length ? "What do you want to place?" : "Nothing fits these filters."));
      return grille.replaceChildren(
        ...l.map(([k, n, q, m]) =>
          html(
            "button",
            {
              class: "porte",
              onclick: () => {
                etat.kind = k;
                remplis();
              },
            },
            image(m),
            html("b", {}, n),
            html("small", {}, q.toLocaleString("en")),
          ),
        ),
      );
    }
    const C = surCarte(),
      base =
        t || etat.vue === "kinds"
          ? L
          : etat.vue === "loved"
            ? F.filter((m) => L.includes(m))
            : etat.vue === "recent"
              ? H.filter((m) => L.includes(m))
              : [...C.keys()].sort((a, b) => C.get(b) - C.get(a)),
      garde2 = !t && etat.vue !== "kinds";
    suite = garde2
      ? base.filter(filtre)
      : cherche(base.filter(filtre), { text: t, kind: t ? null : etat.kind }, U).map((f) => f.m);
    const retour =
        t || (etat.kind && etat.vue === "kinds")
          ? html(
              "button",
              {
                class: "arriere",
                "aria-label": t ? "Clear the search" : "Back to every kind",
                onclick: () => {
                  if (t) {
                    etat.texte = "";
                    racine.querySelector(".cherche").value = "";
                  } else etat.kind = null;
                  remplis();
                },
              },
              trait(t ? "close" : "back"),
            )
          : null,
      nb = suite.length.toLocaleString("en");
    fil.append(
      ...[
        retour,
        html(
          "span",
          {},
          t
            ? suite.length
              ? `${nb} for "${t}"`
              : `Nothing for "${t}"`
            : etat.vue === "kinds"
              ? titre
              : { loved: "Your favourites", recent: "Placed lately", here: "Already on this map" }[etat.vue],
        ),
        t ? null : html("small", {}, suite.length ? nb : ""),
      ].filter(Boolean),
    );
    if (!suite.length)
      return grille.replaceChildren(
        html(
          "p",
          { class: "vide" },
          t || etat.people || etat.light || etat.used
            ? "Try another word, or take off a filter: tower, field, torch, grave, cliff."
            : etat.vue === "loved"
              ? "Point at an object and press its heart: it waits for you here, on every map."
              : etat.vue === "recent"
                ? "What you place comes here, the last one first."
                : "No object on this map yet.",
        ),
      );
    grille.replaceChildren();
    montre(48);
  }
  let G = null;
  const onglets = () => {
    if (!G) return;
    const n = {
      loved: F.length,
      here: new Set([...o.inst()].filter((i) => !i.fixe && i.s !== "ville").map((i) => i.m)).size,
    };
    G.replaceChildren(
      ...[
        ["kinds", "All", "shelf"],
        ["loved", "Favourites", "heart"],
        ["recent", "Recent", "clock"],
        ["here", "On this map", "pin"],
      ].map(([k, t, i]) =>
        o.explique(
          html(
            "button",
            {
              "aria-pressed": etat.vue === k && !etat.texte,
              "aria-label": t,
              onclick: () => {
                etat.vue = k;
                etat.kind = null;
                etat.texte = "";
                racine.querySelector(".cherche").value = "";
                garde("shelf-view", k);
                onglets();
                remplis();
              },
            },
            trait(i),
            n[k] ? html("em", {}, n[k]) : null,
          ),
          {
            n: t,
            cote: "bas",
            a: {
              kinds: "Every object, kind by kind.",
              loved: "The ones you gave a heart.",
              recent: "What you placed lately.",
              here: "What this map already uses: nothing new to load.",
            }[k],
          },
        ),
      ),
    );
  };
  /** one shelf for the whole visit : it comes back as it was left, on the same page, at the same place */
  let haut = 0;
  const remet = () => {
    if (grille) grille.scrollTop = haut;
    onglets();
    marque();
  };
  function contenu() {
    if (racine) return racine;
    const s = html("input", {
        class: "cherche",
        type: "text",
        placeholder: L ? `Search ${L.length.toLocaleString("en")} objects` : "Opening the library\u2026",
        "aria-label": "Search the objects",
        value: etat.texte,
        spellcheck: "false",
        oninput: (e) => {
          etat.texte = e.target.value;
          onglets();
          remplis();
        },
      }),
      pip = o.explique(
        html(
          "button",
          {
            class: "u",
            "aria-label": "Take one from the map",
            "aria-pressed": o.pipetteOn(),
            onclick: () => o.pipette(),
          },
          trait("dropper"),
        ),
        {
          n: "Take one from the map",
          t: "O",
          a: "Point at an object that stands already: it comes into your hand, turned and sized the same.",
          cote: "bas",
        },
      );
    G = html("div", { class: "vues", role: "group", "aria-label": "Shelves" });
    fil = html("div", { class: "fil", "aria-live": "polite" });
    grille = html("div", {
      class: "etal",
      onscroll: () => {
        if (grille.isConnected) haut = grille.scrollTop;
        if (vus < suite.length && grille.scrollTop + grille.clientHeight > grille.scrollHeight - 260) montre(48);
      },
    });
    const bascule = (k, i, n, a) =>
        o.explique(
          html(
            "button",
            {
              class: "u",
              "aria-label": n,
              "aria-pressed": etat[k],
              onclick: (e) => {
                etat[k] = !etat[k];
                e.currentTarget.setAttribute("aria-pressed", etat[k]);
                remplis();
              },
            },
            trait(i),
          ),
          { n, a, cote: "bas" },
        ),
      P = html(
        "select",
        {
          "aria-label": "People",
          onchange: (e) => {
            etat.people = e.target.value;
            remplis();
          },
        },
        html("option", { value: "" }, "Any people"),
        ...PEUPLE.map((p) => html("option", { value: p, selected: p === etat.people }, p)),
      );
    const couronne = bascule("used", "crown", "Used by the game", "Only what the game places on its own campaign map.");
    couronne.hidden = true;
    racine = html(
      "div",
      { class: "etagere" },
      html("div", { class: "tete" }, s, pip),
      html("div", { class: "tamis" }, G),
      html(
        "div",
        { class: "tamis" },
        html(
          "span",
          { class: "tamis2" },
          P,
          bascule("light", "flame", "Gives light", "Torches, braziers, lanterns, lava: only what glows."),
          couronne,
        ),
      ),
      fil,
      grille,
    );
    {
      fil.append(html("span", {}, "Opening the library\u2026"));
      ouvre().then(() => {
        s.placeholder = `Search ${L.length.toLocaleString("en")} objects`;
        couronne.hidden = !Object.keys(U).length;
        onglets();
        remplis();
        if (erreur && !o.kingdom)
          fil.after(
            html("p", { class: "manque" }, "Here are the objects of this map: all of them can be placed. " + erreur),
          );
      });
    }
    return racine;
  }
  return {
    contenu,
    remet,
    arrive,
    pose,
    marque,
    choisis,
    etat,
    get liste() {
      return L;
    },
  };
}
