// campagne-vue.js - the campaign sheet in the window : on the left what the author may change, on the right what a player will see, and what will happen in the game.
import { enAnglais } from "./langue.js";
import { LONG, MAXDIT, MAXNOM, campagne } from "./campagne.js";
import { html } from "./elements.js";
import { sceau } from "./icones.js";
const NIVEAU = { stops: ["menace", "rouge", "Stops the campaign"], know: ["savoir", "miel", "Good to know"] },
  GESTE = { town: "Found a town", claim: "Choose an owner", army: "Place a lord" };
let onglet = "list";
/** o : map() the sheet's data, act(op) a gesture, busy() true while one may not draw, flag(town) its flag, image(name) its address, send(blob) a picture kept with the map, shot() the view on screen, go(fix), test (or null), say, draw : the map as it stands */
export function campaignSheet(o) {
  let s = campagne(o.map()),
    fond = null,
    cherche = "";
  const fait = (op) => {
      try {
        o.act({ op: "campaign", ...op });
        return true;
      } catch (e) {
        o.say(e.message, true);
        return false;
      }
    },
    app = (e, ...f) => (e.replaceChildren(...f.flat().filter(Boolean)), e);
  // ---- what the author changes
  const nom = html("input", { type: "text", maxlength: MAXNOM, "aria-label": "Name of the campaign" }),
    texte = html("textarea", { rows: 3, maxlength: MAXDIT, "aria-label": "Description" }),
    lettres = html("small"),
    seigneurs = html("div", { class: "seigneurs" }),
    combien = html("small"),
    buts = html("div", { class: "buts" }),
    images = html("div", { class: "vues" });
  const vif = () => {
    lettres.textContent = `${texte.value.length} of about ${LONG} letters`;
    lettres.classList.toggle("trop", texte.value.length > LONG);
    const t = droite.querySelector(".nous b"),
      p = droite.querySelector(".nous p");
    if (t) t.textContent = nom.value || s.auto.name;
    if (p) p.textContent = texte.value || s.auto.text;
  };
  const ecrit = (e, k) => {
    e.oninput = vif;
    e.onchange = () => {
      const v = e.value.trim();
      if (v !== s[k]) fait({ [k]: v === s.auto[k] ? null : v }) || refais(true);
    };
    e.onkeydown = (q) => {
      q.stopPropagation();
      if (q.key === "Enter" && k === "name") e.blur();
    };
  };
  ecrit(nom, "name");
  nom.onfocus = () => s.yours.includes("name") || nom.select();
  ecrit(texte, "text");
  const retour = (k) =>
    s.yours.includes(k)
      ? html(
          "button",
          { class: "lien", onclick: () => fait(k === "victory" ? { short: null, long: null } : { [k]: null }) },
          "Follow the map again",
        )
      : null;
  const ligne = (l) => {
    const d = l.home && o.flag(l.home),
      qui = l.name || l.faction;
    return html(
      "label",
      { class: "lord" + (l.can ? "" : " non") },
      d ? html("img", { src: d, alt: "" }) : sceau("royaume", l.can ? "bleu" : "miel"),
      html(
        "div",
        {},
        html("b", { "data-as-typed": "" }, qui),
        html(
          "small",
          {},
          [l.name ? l.faction : null, l.home ? "starts at " + l.home : null, l.why || null].filter(Boolean).join(", "),
        ),
      ),
      html("input", {
        type: "checkbox",
        role: "switch",
        checked: l.shown,
        disabled: !l.can,
        "aria-label": `${qui} can be chosen`,
        onchange: (e) => fait({ lords: { [l.key]: e.target.checked } }) || refais(true),
      }),
    );
  };
  const trouve = html("input", {
    type: "search",
    class: "trouve",
    placeholder: "Find a lord, a faction or a people",
    "aria-label": "Find a lord",
    oninput: (e) => {
      cherche = e.target.value.trim().toLowerCase();
      lords();
    },
    onkeydown: (e) => e.stopPropagation(),
  });
  const lords = () => {
    const L = s.lords.filter(
        (l) => !cherche || [l.name, l.faction, l.people, l.home].some((t) => t?.toLowerCase().includes(cherche)),
      ),
      peuples = new Map();
    for (const l of L) (peuples.get(l.people) || peuples.set(l.people, []).get(l.people)).push(l);
    trouve.hidden = s.lords.length < 8;
    combien.textContent = s.lords.length
      ? `${s.lords.filter((l) => l.shown).length} of ${s.lords.length}, from the first turn`
      : "";
    const y = seigneurs.scrollTop;
    app(
      seigneurs,
      L.length
        ? s.lords.length < 8
          ? L.map(ligne)
          : [...peuples].map(([p, l]) => [html("h4", {}, p, html("small", {}, String(l.length))), ...l.map(ligne)])
        : html(
            "p",
            { class: "legende" },
            cherche ? "Nobody by that name." : "Nobody holds a town yet. Share the land, then say who holds what.",
          ),
    );
    seigneurs.scrollTop = y;
  };
  const but = (k, t) =>
    html(
      "label",
      { class: "but" },
      html("b", {}, t),
      html(
        "span",
        {},
        "Hold ",
        html("input", {
          type: "number",
          min: 1,
          max: s.victory.regions || 1,
          value: s.victory[k],
          disabled: !s.victory.regions,
          "aria-label": `${t}: regions to hold`,
          onkeydown: (e) => e.stopPropagation(),
          onchange: (e) => {
            const v = Math.round(+e.target.value);
            if (!(v >= 1 && v <= s.victory.regions)) {
              o.say(`Between 1 and ${s.victory.regions} regions`, true);
              return refais(true);
            }
            fait({ [k]: v === s.auto[k] ? null : v }) || refais(true);
          },
        }),
        ` of ${s.victory.regions} regions`,
      ),
    );
  const pose = async (f) => {
    try {
      const q = await f();
      if (q) fait({ picture: await o.send(q) });
    } catch (e) {
      o.say(e.message, true);
    }
  };
  const vues = () =>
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
        s.picture ? "Your picture, change it" : "A picture of yours",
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
  // ---- what a player sees
  const droite = html("div", { class: "droite" }),
    im = () => (s.picture ? o.image(s.picture) : fond),
    peint = (e) => (im() && (e.style.backgroundImage = `url(${im()})`), e),
    VUES = { list: "Campaign list", lord: "Choice of lord", map: "Map" };
  const menu = () => {
    const J = html("div", { class: "jeu " + onglet }),
      L = s.lords.filter((l) => l.shown);
    if (onglet === "list")
      J.append(
        peint(html("div", { class: "plein" })),
        html("div", { class: "ombre" }),
        html(
          "div",
          { class: "rang" },
          html("div", { class: "autre" }, "Other campaigns"),
          html(
            "div",
            { class: "nous" },
            peint(html("div")),
            html("b", { "data-as-typed": "" }, s.name),
            html("p", { "data-as-typed": "" }, s.text),
          ),
          html("div", { class: "autre" }, "Other campaigns"),
        ),
        html("div", { class: "part" }, "Continue"),
      );
    else if (onglet === "lord")
      J.append(
        peint(html("div", { class: "plein" })),
        html("div", { class: "ombre voilee" }),
        html(
          "div",
          { class: "lesquels" },
          ...(L.length
            ? L.slice(0, 12).map((l) => {
                const d = l.home && o.flag(l.home);
                return html(
                  "div",
                  {},
                  d ? html("img", { src: d, alt: "" }) : sceau("royaume", "bleu"),
                  html("b", {}, l.name || l.faction),
                  html("small", {}, l.name ? l.faction : "The game's own lord"),
                );
              })
            : [html("p", {}, "Nobody can be chosen yet.")]),
        ),
        L.length > 12 ? html("p", { class: "reste" }, `and ${L.length - 12} more`) : "",
        html("div", { class: "part" }, "Start campaign"),
      );
    else
      J.append(
        html("div", { class: "carte" }, fond ? html("img", { src: fond, alt: "The map as players will see it" }) : ""),
      );
    return J;
  };
  const suite = (h) =>
    h.fix && (h.fix.tool || h.fix.place || h.fix.region || h.fix.sheet)
      ? html(
          "button",
          {
            class: "lien",
            onclick: () =>
              h.fix.sheet === "art"
                ? o.minimap()
                : h.fix.sheet
                  ? (h.fix.sheet === "text" ? texte : seigneurs.querySelector("input:not(:disabled)"))?.focus()
                  : o.go(h.fix),
          },
          h.fix.sheet
            ? "Change it"
            : h.fix.region
              ? "Choose an owner"
              : h.fix.place
                ? "Go there"
                : GESTE[h.fix.tool] || "Go there",
        )
      : null;
  const montre = () =>
    app(
      droite,
      html(
        "div",
        { class: "onglet", role: "tablist" },
        ...Object.entries(VUES).map(([k, t]) =>
          html(
            "button",
            {
              role: "tab",
              "aria-selected": onglet === k,
              class: onglet === k ? "la" : "",
              onclick: () => {
                onglet = k;
                montre();
                droite.querySelector(".la").focus();
              },
            },
            t,
          ),
        ),
        html("em", {}, "A sketch of the game's menu"),
      ),
      menu(),
      html("h3", {}, "What will happen in the game"),
      html(
        "div",
        { class: "suites" },
        ...s.happens.map((h) => {
          const [i, c, dit] = NIVEAU[h.level];
          return html(
            "div",
            { class: "effet " + h.level },
            sceau(i, c),
            html("div", {}, html("em", {}, dit), html("b", {}, h.what), html("span", {}, h.then)),
            suite(h),
          );
        }),
      ),
    );
  const invite = html(
      "p",
      { class: "invite" },
      "This is the name of the map. Give the campaign one that players will remember.",
    ),
    tetes = { name: html("i"), text: html("i"), victory: html("i") };
  /** the map or the sheet has changed, here or by another hand. A field being written is left alone */
  const refais = (force) => {
    s = campagne(o.map());
    for (const [e, k] of [
      [nom, "name"],
      [texte, "text"],
    ])
      if (force || document.activeElement !== e) e.value = s[k];
    if (force || !buts.contains(document.activeElement))
      app(buts, but("short", "Short victory"), but("long", "Long victory"));
    app(tetes.name, retour("name"));
    invite.hidden = s.yours.includes("name");
    app(tetes.text, retour("text"));
    app(
      tetes.victory,
      s.yours.some((k) => k === "short" || k === "long") ? (s.yours.push("victory"), retour("victory")) : null,
    );
    const la = document.activeElement && enAnglais(document.activeElement, "aria-label"),
      dedans = seigneurs.contains(document.activeElement);
    lords();
    if (dedans && la) [...seigneurs.querySelectorAll("input")].find((e) => enAnglais(e, "aria-label") === la)?.focus();
    vues();
    const y = droite.querySelector(".suites")?.scrollTop || 0;
    montre();
    droite.querySelector(".suites").scrollTop = y;
    vif();
  };
  const bloc = (t, petit, ...f) =>
      html("div", { class: "bloc" }, html("h3", {}, t, html("span", {}, ...petit.filter(Boolean))), ...f),
    tete = html(
      "div",
      { class: "chef" },
      html("h2", {}, "Campaign"),
      html("p", {}, "What players read and choose before the first turn. Filled from your map: change what you like."),
    );
  const gauche = html(
    "div",
    { class: "gauche" },
    bloc("Name", [tetes.name], nom, invite),
    bloc("Description", [tetes.text, lettres], texte),
    bloc("Playable lords", [combien], trouve, seigneurs),
    bloc("Victory", [tetes.victory, html("small", {}, "the game goes on after either")], buts),
    bloc(
      "Picture",
      [
        html("button", { class: "lien", onclick: () => o.minimap() }, "Minimap\u2026"),
        html("small", {}, "cut to the sizes of the menu"),
      ],
      images,
    ),
  );
  refais(true);
  o.parchment(900).then((q) => {
    fond = q;
    vues();
    montre();
    vif();
  });
  return { corps: [tete, gauche, droite], refais, pret: () => s.ready };
}
