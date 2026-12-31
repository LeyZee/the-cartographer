// campagne-vue.js - the campaign sheet in the window. One follows the player, from the menu to the victory : five moments, each shown as the game will show it, and one writes straight on the picture.
import { LEVELS, LONG, MAXDIT, MAXNOM, PAGE, campagne } from "./campagne.js";
import { html } from "./elements.js";
import { sceau } from "./icones.js";
import { dessin, ecu } from "./play-art.js";
const MOMENTS = {
    menu: ["menu", "In the menu"],
    lord: ["game", "Choosing a lord"],
    tale: ["tale", "While it loads"],
    letter: ["letter", "Turn one"],
    win: ["win", "To win"],
  },
  GESTE = { town: "Found a town", claim: "Choose an owner", army: "Place a lord" };
let moment = "menu",
  qui = null,
  pourTous = true;
/** o : map() the sheet's data, act(op) a gesture, busy() true while one may not draw, flag(town) its flag, image(name) its address, send(blob) a picture kept with the map, shot() the view on screen, go(fix), say, minimap() */
export function campaignSheet(o) {
  let s,
    fond = null,
    cherche = "",
    couleurs = new Map();
  const lis = () => {
    const m = o.map();
    couleurs = new Map(
      m.factions.map((f) => [f.key, f.colour && "#" + f.colour.map((v) => v.toString(16).padStart(2, "0")).join("")]),
    );
    s = campagne(m);
  };
  lis();
  const fait = (op) => {
      try {
        o.act({ op: "campaign", ...op });
        return true;
      } catch (e) {
        o.say(e.message, true);
        return false;
      }
    },
    app = (e, ...f) => (e.replaceChildren(...f.flat().filter(Boolean)), e),
    im = () => (s.picture ? o.image(s.picture) : fond);
  const blason = (l) => {
      const d = l.home && o.flag(l.home);
      return d ? html("img", { src: d, alt: "" }) : ecu(l.key, couleurs.get(l.key));
    },
    nomDe = (l) => l.name || l.faction,
    choisis = () => s.lords.filter((l) => l.can),
    lui = () => choisis().find((l) => l.key === qui) || choisis().find((l) => l.shown) || choisis()[0] || null,
    lien = (t, f) => html("button", { class: "lien", onclick: f }, t);
  // ---- a field written on the picture. val() what it holds, met(v) keeps it ; one that is being written is left alone
  const champs = [],
    place = (e, val, met) => {
      const c = {
        e,
        met: () => {
          const v = e.value.trim();
          if (v !== val()) met(v) || (e.value = val());
          grandit(e);
        },
        maj: (f) => {
          if (f || document.activeElement !== e) {
            e.value = val();
            grandit(e);
          }
        },
      };
      e.onchange = c.met;
      e.addEventListener("input", () => grandit(e));
      e.onkeydown = (q) => {
        q.stopPropagation();
        if (q.key === "Enter" && e.tagName === "INPUT") e.blur();
      };
      champs.push(c);
      return e;
    },
    grandit = (e) => {
      if (e.tagName !== "TEXTAREA" || !e.isConnected) return;
      e.style.height = "0";
      e.style.height = e.scrollHeight + 4 + "px";
    };
  const ligne = (nom, max, ex, val, met, cls = "") =>
      place(
        html("input", { type: "text", class: "surplace " + cls, maxlength: max, placeholder: ex, "aria-label": nom }),
        val,
        met,
      ),
    zone = (nom, max, ex, val, met, cls = "") =>
      place(
        html("textarea", { rows: 2, class: "surplace " + cls, maxlength: max, placeholder: ex, "aria-label": nom }),
        val,
        met,
      ),
    page = (l, q) => fait({ pages: { [l.key]: q } });
  const image = (...f) => {
    const p = html("div", { class: "plein" }),
      j = html("div", { class: "jeu j-" + moment }, p, html("div", { class: "ombre" }), ...f);
    maj.push(() => {
      p.style.backgroundImage = im() ? `url(${im()})` : "";
    });
    return j;
  };
  let maj = [];
  /** the shields of the lords, to go from one to the next. tous : with a first one for everybody */
  const blasons = (tous, va) => {
    const B = html("div", { class: "rangee", role: "radiogroup", "aria-label": "Lords" });
    maj.push(() => {
      const y = B.scrollTop,
        foc = B.contains(document.activeElement) && document.activeElement.dataset.k,
        L = choisis(),
        l = lui(),
        un = (k, img, t, sous, la, f) =>
          html(
            "button",
            { role: "radio", "aria-checked": la, "data-k": k, class: la ? "la" : "", onclick: f },
            img,
            html(
              "span",
              {},
              html("b", { "data-as-typed": k === "*" ? null : "" }, t),
              sous ? html("small", {}, sous) : null,
            ),
          );
      app(
        B,
        tous
          ? un("*", dessin("letter"), "Every lord", "one message for all", pourTous, () => {
              pourTous = true;
              peint();
            })
          : null,
        ...L.map((q) =>
          un(q.key, blason(q), nomDe(q), q.home, q === l && !(tous && pourTous), () => {
            qui = q.key;
            pourTous = false;
            peint();
          }),
        ),
      );
      B.scrollTop = y;
      if (foc) [...B.children].find((e) => e.dataset.k === foc)?.focus({ preventScroll: true });
    });
    return B;
  };
  const personne = () =>
      html(
        "div",
        { class: "personne" },
        html(
          "p",
          {},
          "Nobody is named yet: by itself, the tool gives each town to a faction of its people. Name them yourself to choose who can be played.",
        ),
        html(
          "button",
          { class: "fin", onclick: () => o.go({ tool: "claim" }) },
          sceau("royaume"),
          html("span", {}, "Choose an owner"),
        ),
      ),
    conseil = (...f) => html("p", { class: "conseil" }, ...f);

  // ---- the five moments : what is on the picture, and what stands beside it
  const pose = async (f) => {
    try {
      const q = await f();
      if (q) fait({ picture: await o.send(q) });
    } catch (e) {
      o.say(e.message, true);
    }
  };
  const SCENES = {
    menu() {
      const nom = ligne(
          "Name of the campaign",
          MAXNOM,
          "The Vale of Ash",
          () => s.name,
          (v) => fait({ name: v === s.auto.name ? null : v }),
          "nom",
        ),
        texte = zone(
          "Description",
          MAXDIT,
          "Who fights for this land, and why?",
          () => s.text,
          (v) => fait({ text: v === s.auto.text ? null : v }),
        ),
        lettres = html("small", { class: "lettres" }),
        vignette = html("div", { class: "vignette" }),
        images = html("div", { class: "vues" }),
        compte = () => {
          lettres.textContent = `${texte.value.length} of about ${LONG} letters`;
          lettres.classList.toggle("trop", texte.value.length > LONG);
        };
      texte.addEventListener("input", compte);
      nom.onfocus = () => s.yours.includes("name") || nom.select();
      maj.push(() => {
        vignette.style.backgroundImage = im() ? `url(${im()})` : "";
        compte();
        app(
          images,
          html(
            "button",
            {
              class: s.picture ? "" : "la",
              "aria-pressed": !s.picture,
              onclick: () => s.picture && fait({ picture: null }),
            },
            html("i", { style: fond ? `background-image:url(${fond})` : null }),
            "The parchment map",
          ),
          html("button", { onclick: () => pose(o.shot) }, html("i", {}, sceau("image", "miel")), "The view on screen"),
          html(
            "label",
            { class: s.picture ? "la" : "" },
            html(
              "i",
              { style: s.picture ? `background-image:url(${o.image(s.picture)})` : null },
              s.picture ? null : sceau("image", "bleu"),
            ),
            s.picture ? "Your picture" : "A picture of yours",
            html("input", {
              type: "file",
              accept: "image/png,image/jpeg,image/webp",
              hidden: true,
              onchange: (e) => {
                const f = e.target.files[0];
                if (f) f.size > 1e7 ? o.say("This picture is over 10 MB: take a smaller one", true) : pose(() => f);
              },
            }),
          ),
        );
      });
      return [
        image(
          html(
            "div",
            { class: "rang" },
            html("div", { class: "autre" }, "The Realm of Chaos"),
            html("div", { class: "nous" }, vignette, nom, texte),
            html("div", { class: "autre" }, "Immortal Empires"),
          ),
          html("div", { class: "part" }, "Continue"),
        ),
        [
          conseil("Two sentences do it: who fights for this land, and why. Players decide here whether they try it."),
          lettres,
          retour("name", "Take the name of the map again"),
          retour("text", "Take the first description again"),
          html("h3", {}, "The picture"),
          images,
          html(
            "p",
            { class: "petit" },
            "It is cut to the sizes of the menu. ",
            lien("The minimap has its own page\u2026", () => o.minimap()),
          ),
        ],
      ];
    },
    lord() {
      const l0 = lui();
      if (!l0) return [image(personne()), liste()];
      const l = () => s.lords.find((q) => q.key === l0.key) || l0,
        dur = html("div", { class: "durete", role: "radiogroup", "aria-label": "How hard is it to play them?" }),
        etoile = html(
          "button",
          {
            class: "etoile",
            role: "switch",
            title: "The menu of the game opens on them, with a laurel beside their name. One lord at a time.",
            onclick: () => page(l0, { star: !l().page.star }),
          },
          html("i", { "aria-hidden": "true" }, "\u2605"),
          html("span", {}, "A good first choice"),
        );
      maj.push(() => {
        const p = l().page;
        etoile.setAttribute("aria-checked", String(p.star));
        app(
          dur,
          ...Object.entries(LEVELS).map(([k, t]) =>
            html(
              "button",
              {
                role: "radio",
                "aria-checked": p.level === k,
                class: k + (p.level === k ? " la" : ""),
                onclick: () => page(l0, { level: k === p.auto.level ? null : k }),
              },
              t,
            ),
          ),
        );
      });
      return [
        image(
          html(
            "div",
            { class: "portrait" },
            blason(l0),
            html("b", { "data-as-typed": "" }, nomDe(l0)),
            html(
              "small",
              {},
              [l0.name ? l0.faction : null, l0.home ? "starts at " + l0.home : null].filter(Boolean).join(", "),
            ),
          ),
          html(
            "div",
            { class: "recit" },
            html("div", { class: "rangDur" }, dur, etoile),
            zone(
              "Who are they?",
              PAGE.text,
              "Driven out of the capital, Aubrey has one castle left, and one friend: the winter. Hold the pass until spring, and the valley may follow you.",
              () => l().page.text,
              (v) => page(l0, { text: v === l().page.auto.text ? null : v }),
            ),
          ),
          html("div", { class: "part" }, "Start campaign"),
        ),
        liste(),
      ];
    },
    tale() {
      const l0 = lui();
      if (!l0) return [image(personne()), []];
      const l = () => s.lords.find((q) => q.key === l0.key) || l0;
      return [
        image(
          html(
            "div",
            { class: "livre" },
            html("div", { class: "lettrine" }, blason(l0)),
            html("b", { "data-as-typed": "" }, nomDe(l0)),
            zone(
              "The tale while the game loads",
              PAGE.tale,
              "They say that the first lord of Ashford planted a tree for every knight he lost. The wood now covers three hills, and still he counts\u2026",
              () => l().page.tale,
              (v) => page(l0, { tale: v }),
              "encre",
            ),
          ),
          html("div", { class: "charge" }, html("i")),
        ),
        [
          conseil(
            "Half a minute to dream before the first turn. A legend, a prophecy, a letter found on a battlefield. Leave it empty, and the game tells its own.",
          ),
          html("h3", {}, "Whose tale?"),
          blasons(false),
        ],
      ];
    },
    letter() {
      const l0 = pourTous ? null : lui(),
        l = () => s.lords.find((q) => q.key === l0?.key) || l0,
        val = (k) => (l0 ? l().page[k] : s.hello[k]),
        met = (k) => (v) => (l0 ? page(l0, { [k]: v === s.hello[k] ? null : v }) : fait({ hello: { [k]: v || null } })),
        or = place(
          html("input", {
            type: "number",
            min: 0,
            max: 1000000,
            step: 500,
            class: "surplace",
            placeholder: "as in the game",
            "aria-label": "Gold on turn one",
          }),
          () => (l0 ? String(l().page.gold ?? "") : ""),
          (v) => page(l0, { gold: v === "" ? null : Math.round(+v) }),
        );
      return [
        image(
          l0 ? html("label", { class: "bourse" }, html("i", { "aria-hidden": "true" }), or) : null,
          html(
            "div",
            { class: "lettre" },
            l0 ? html("div", { class: "scelle" }, blason(l0)) : html("div", { class: "scelle" }, sceau("plume")),
            ligne(
              "Title of the first message",
              PAGE.title,
              "The snow is melting",
              () => val("title"),
              met("title"),
              "encre titre",
            ),
            zone(
              "Text of the first message",
              PAGE.hello,
              "The old king is dead, and left no heir. Three houses are arming. Take the nearest town, and look for a friend before you look for a war.",
              () => val("hello"),
              met("hello"),
              "encre",
            ),
            html("div", { class: "compris" }, "To arms!"),
          ),
        ),
        [
          conseil("Say what has just happened, then where to go first. Nobody likes to start lost."),
          html("h3", {}, "Who reads it?"),
          blasons(true),
          l0
            ? html(
                "p",
                { class: "petit", style: "margin-top:10px" },
                "The purse on the left is the gold they start with. More gold makes a gentler start.",
              )
            : null,
        ],
      ];
    },
    win() {
      const n = () => s.victory.regions,
        but = (k, t, d) => {
          const r = html("input", {
              type: "range",
              min: 1,
              "aria-label": `${t}: regions to hold`,
              onkeydown: (e) => e.stopPropagation(),
              oninput: () => dit(+r.value),
              onchange: () => {
                const v = +r.value;
                fait({ [k]: v === s.auto[k] ? null : v }) || vu();
              },
            }),
            points = html("div", { class: "jetons", "aria-hidden": "true" }),
            mot = html("p", {}),
            dit = (v) => {
              app(mot, "Hold ", html("b", {}, String(v)), ` of ${n()} regions`);
              points.hidden = n() > 40;
              if (n() <= 40)
                app(points, ...Array.from({ length: n() }, (_, i) => html("i", { class: i < v ? "la" : "" })));
            },
            vu = () => {
              r.max = n() || 1;
              r.disabled = !n();
              r.value = s.victory[k];
              dit(s.victory[k]);
            };
          maj.push(() => (document.activeElement === r && +r.value === s.victory[k] ? 0 : vu()));
          return html("div", { class: "but" }, dessin("win"), html("h4", {}, t), html("small", {}, d), mot, r, points);
        },
        carte = html("img", { alt: "The map as players will see it", class: "parcheminJ" });
      maj.push(() => {
        carte.hidden = !fond;
        if (fond && carte.src !== fond) carte.src = fond;
      });
      return [
        image(
          carte,
          html(
            "div",
            { class: "buts" },
            but("short", "Short victory", "An evening or two"),
            but("long", "Long victory", "For those who want it all"),
          ),
        ),
        [
          conseil(
            "Two goals: one that most players will reach, and one to be proud of. The game goes on after either.",
          ),
          retour(
            "victory",
            "Take the goals of the map again",
            () => s.yours.some((k) => k === "short" || k === "long"),
            { short: null, long: null },
          ),
        ],
      ];
    },
  };
  const retour = (k, t, quand = () => s.yours.includes(k), op = { [k]: null }) => {
    const b = html("button", { class: "lien retourA", onclick: () => fait(op) }, t);
    maj.push(() => {
      b.hidden = !quand();
    });
    return b;
  };
  /** who can be chosen : one line each, with its switch. Beyond seven, one can look for a name */
  const liste = () => {
    const L = html("div", { class: "seigneurs" }),
      combien = html("small"),
      trouve = html("input", {
        type: "search",
        class: "trouve",
        placeholder: "Find a lord, a faction or a people",
        "aria-label": "Find a lord",
        value: cherche,
        oninput: (e) => {
          cherche = e.target.value.trim().toLowerCase();
          lords();
        },
        onkeydown: (e) => e.stopPropagation(),
      });
    const un = (l) =>
      html(
        "div",
        { class: "lord" + (l.can ? "" : " non") + (l.key === lui()?.key ? " la" : "") },
        html(
          "button",
          {
            disabled: !l.can,
            "data-k": l.key,
            onclick: () => {
              qui = l.key;
              pourTous = false;
              peint();
            },
          },
          blason(l),
          html(
            "span",
            {},
            html("b", { "data-as-typed": "" }, nomDe(l)),
            html(
              "small",
              {},
              [l.name ? l.faction : null, l.home ? "starts at " + l.home : null, l.why || null]
                .filter(Boolean)
                .join(", "),
            ),
          ),
        ),
        l.page.yours.length
          ? html("i", { class: "ecrite", title: "You wrote their page" }, sceau("plume", "miel"))
          : null,
        html("input", {
          type: "checkbox",
          role: "switch",
          "data-k": l.key,
          checked: l.shown,
          disabled: !l.can,
          "aria-label": `${nomDe(l)} can be chosen`,
          onchange: (e) => fait({ lords: { [l.key]: e.target.checked } }) || lords(),
        }),
      );
    const lords = () => {
      const V = s.lords.filter(
          (l) => !cherche || [l.name, l.faction, l.people, l.home].some((t) => t?.toLowerCase().includes(cherche)),
        ),
        P = new Map();
      for (const l of V) (P.get(l.people) || P.set(l.people, []).get(l.people)).push(l);
      trouve.hidden = s.lords.length < 8;
      combien.textContent = s.lords.length ? `${s.lords.filter((l) => l.shown).length} of ${s.lords.length}` : "";
      const y = L.scrollTop,
        f = L.contains(document.activeElement) && document.activeElement;
      app(
        L,
        s.lords.length < 8
          ? V.map(un)
          : [...P].map(([p, l]) => [html("h4", {}, p, html("small", {}, String(l.length))), ...l.map(un)]),
        !V.length && cherche ? html("p", { class: "petit" }, "Nobody by that name.") : null,
      );
      L.scrollTop = y;
      if (f)
        [...L.querySelectorAll(f.tagName)].find((e) => e.dataset.k === f.dataset.k)?.focus({ preventScroll: true });
    };
    maj.push(lords);
    return [
      conseil("Who is this lord, what do they want, and what stands in the way? Two or three sentences are enough."),
      html("h3", {}, "Who can be played", combien),
      trouve,
      L,
    ];
  };

  // ---- the sheet
  const nav = html("div", { class: "moments", role: "tablist" }),
    scene = html("div", { class: "tableau" }),
    cote = html("div", { class: "cote" }),
    avis = html("div", { class: "avis2" }),
    suite = (h) =>
      h.fix &&
      !(h.fix.sheet === "text" || h.fix.sheet === "lords") &&
      (h.fix.tool || h.fix.place || h.fix.region || h.fix.sheet)
        ? lien(
            h.fix.sheet
              ? "Change it"
              : h.fix.region
                ? "Choose an owner"
                : h.fix.place
                  ? "Go there"
                  : GESTE[h.fix.tool] || "Go there",
            () => (h.fix.sheet ? o.minimap() : o.go(h.fix)),
          )
        : h.fix?.sheet
          ? lien("Change it", () => {
              moment = h.fix.sheet === "text" ? "menu" : "lord";
              peint();
            })
          : null;
  const ecrit = {
    menu: () => s.yours.some((k) => ["name", "text", "picture"].includes(k)),
    lord: () =>
      s.lords.some((l) => l.page.yours.some((k) => ["text", "level", "star"].includes(k))) || s.yours.includes("lords"),
    tale: () => s.lords.some((l) => l.page.yours.includes("tale")),
    letter: () =>
      !!(s.hello.title || s.hello.hello) ||
      s.lords.some((l) => l.page.yours.some((k) => ["title", "hello", "gold"].includes(k))),
    win: () => s.yours.some((k) => k === "short" || k === "long"),
  };
  let ouvert = false;
  const autour = () => {
    const foc = nav.contains(document.activeElement);
    app(
      nav,
      ...Object.entries(MOMENTS).map(([k, [d, t]]) =>
        html(
          "button",
          {
            role: "tab",
            "aria-selected": k === moment,
            class: k === moment ? "la" : "",
            onclick: () => {
              moment = k;
              peint();
              nav.querySelector(".la").focus();
            },
          },
          dessin(d),
          html(
            "span",
            {},
            html("b", {}, t),
            html(
              "small",
              {},
              ecrit[k]() ? "written by you" : k === "tale" || k === "letter" ? "the game's own" : "from your map",
            ),
          ),
        ),
      ),
    );
    if (foc) nav.querySelector(".la").focus();
    const S = s.happens.filter((h) => h.level === "stops"),
      K = s.happens.filter((h) => h.level !== "stops"),
      un = (h) => html("li", {}, html("div", {}, html("b", {}, h.what), html("span", {}, h.then)), suite(h));
    app(
      avis,
      S.length
        ? html(
            "ul",
            { class: "stops" },
            ...S.map((h) => {
              const e = un(h);
              e.prepend(sceau("menace", "rouge"));
              return e;
            }),
          )
        : null,
      K.length
        ? html(
            "details",
            {
              open: ouvert,
              ontoggle: (e) => {
                ouvert = e.target.open;
              },
            },
            html(
              "summary",
              {},
              S.length ? "" : html("b", {}, "Ready to be played."),
              ` ${K.length} ${K.length > 1 ? "things" : "thing"} good to know`,
            ),
            html("ul", {}, ...K.map(un)),
          )
        : null,
    );
  };
  function peint() {
    champs.length = 0;
    maj = [];
    const [j, c] = SCENES[moment]();
    app(scene, j);
    app(cote, ...c);
    for (const f of maj) f();
    for (const c of champs) c.maj(true);
    autour();
  }
  /** the map or the sheet has changed, here or by another hand. A field being written is left alone, and the picture is drawn again only when its lord is gone */
  // a click that leaves a field changes the sheet between its press and its release : one waits for the release, or the button would be gone from under the finger
  let appui = false,
    attend = false;
  for (const e of [nav, scene, cote, avis])
    e.addEventListener("pointerdown", () => {
      appui = true;
      addEventListener(
        "pointerup",
        () =>
          setTimeout(() => {
            appui = false;
            if (attend) refais();
          }),
        { once: true },
      );
    });
  const refais = () => {
    if (appui) return void (attend = true);
    attend = false;
    const avant = lui()?.key;
    lis();
    if (lui()?.key !== avant) return peint();
    for (const f of maj) f();
    for (const c of champs) c.maj(false);
    autour();
  };
  const tete = html(
    "div",
    { class: "chef" },
    html("h2", {}, "Campaign"),
    html("p", {}, "Follow the player, from the menu to the victory. Click on a text to write yours."),
  );
  peint();
  requestAnimationFrame(() => champs.forEach((c) => c.maj(false)));
  o.parchment(900).then((q) => {
    fond = q;
    for (const f of maj) f();
  });
  return { corps: [tete, nav, scene, cote, avis], refais, pret: () => s.ready };
}
