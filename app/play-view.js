// play-view.js - "Play my map" : the land in a picture, who you play, and one red button that is always the next thing to do. Behind two tabs, the mod to keep or to give, and what an experienced modder wants to hold.
// It only draws : the state comes from the server, the gestures go back to it.
import { html } from "./elements.js";
import { sceau } from "./icones.js";
import { checkName, slug } from "./pack.js";
import { HALTES, banniere, dessin, ecu, route } from "./play-art.js";
const temps = (s) => (s < 60 ? `${Math.max(1, Math.round(s))} s` : `${Math.round(s / 60)} min`),
  giga = (b) =>
    b < 2 ** 30 ? `${Math.round(b / 2 ** 20)} MB` : `${(b / 2 ** 30).toFixed(b < 10 * 2 ** 30 ? 1 : 0)} GB`;

/** the stops of the road, in the words of someone who never made a mod : the name, then what happens there */
export const STEPS = {
  read: ["Read", "We read your map over", "We look for what would stop an army, like a town with no way in."],
  hexes: ["Paths", "Armies learn the way", "Which ground is open, which is rock, where the roads lead."],
  land: ["Land", "Your land takes shape", "Your hills, woods and waters become files that the game can draw."],
  pack: ["Chest", "Everything goes into one file", "Names, lords, lights and land. Modders call this file a pack."],
  start: [
    "Pieces",
    "The game sets the pieces",
    "It opens by itself, puts every town and army in place for turn one, and closes by itself.",
  ],
  open: ["Go!", "The game opens on your map", "Have fun! Come back here when you want to change something."],
};

/** what this computer needs : one card each, with the one thing to do about it. n : what the server found */
export function needs(n) {
  const L = [],
    ok = (k, t, d) => L.push({ k, t, d, etat: "fini" }),
    non = (k, t, d, faire, mot, etat = "attend", plus = {}) => L.push({ k, t, d, faire, mot, etat, ...plus });
  const steam = (k, t, e, quoi) =>
    e.state === "ready"
      ? ok(k, t, "Found")
      : e.state === "coming"
        ? non(k, t, "Steam is installing it.", null, null, "court", { percent: e.percent })
        : e.state === "update"
          ? non(k, t, "Steam has an update for it. Let it finish first.", "steam:" + k, "Open Steam")
          : non(k, t, quoi, "steam:" + k, "Get it on Steam");
  steam("game", "The game", n.game, "Total War: WARHAMMER III. You need it to walk on your map.");
  steam(
    "kit",
    "The Assembly Kit",
    n.kit,
    "The toolbox of the game's makers, free on Steam. It knows every faction and lord.",
  );
  n.caime.state === "ready"
    ? ok("caime", "CAIME", `Version ${n.caime.version}`)
    : n.caime.state === "old"
      ? non(
          "caime",
          "CAIME",
          `You have version ${n.caime.version}, and we need 1.3 or later.`,
          "caime",
          "Get the new one",
        )
      : non(
          "caime",
          "CAIME",
          "It teaches armies where they can walk. Free. Take the file that ends in Setup.exe, and run it.",
          "caime",
          "Open its page",
        );
  const deux = n.helpers.lacks?.length === 1 ? n.helpers.lacks[0] : null;
  n.helpers.state === "ready"
    ? ok("helpers", "Two helpers", "AtlasWH3 and RPFM")
    : n.helpers.error
      ? non("helpers", "Two helpers", n.helpers.error, "helpers", "Try again")
      : n.helpers.state === "coming"
        ? non("helpers", "Two helpers", "They are on their way.", null, null, "court", { percent: n.helpers.percent })
        : non(
            "helpers",
            "Two helpers",
            deux
              ? `One is here. ${deux} is still missing. Free, and you never open it.`
              : "AtlasWH3 builds the land, RPFM packs the files. Free, and you never open them.",
            "helpers",
            `${deux ? "Fetch it" : "Fetch them"} (${giga(n.helpers.size)})`,
          );
  const m = n.memory;
  m.free >= m.wanted
    ? ok("memory", "Memory", `${giga(m.free)} free`)
    : non(
        "memory",
        "A little short of memory",
        `${giga(m.free)} free, and the game likes ${giga(m.wanted)}. ${m.top?.length ? `Close what you can: ${m.top.map((q) => `${q.name} (${giga(q.size)})`).join(", ")}.` : "Close what you can."} You can also play as it is: it may be slow.`,
        "look",
        "Look again",
        "tip",
        { part: m.free / m.wanted },
      );
  return L;
}

/** how full the ring of a stop is, from the time it took so far and the time it took before. It never closes by itself : only the end of the work does that */
export const part = (p, k) => {
  const t = p ? (p.spent[k] || 0) / (p.expect[k] || 1) : 0;
  return +(t < 0.85 ? t : 0.85 + 0.13 * (1 - Math.exp(-(t - 0.85) * 1.6))).toFixed(3);
};
/** the time that is left, in words */
export function left(p, k) {
  if (!p) return "";
  const i = p.stops.indexOf(k),
    ici = p.expect[k] - (p.spent[k] || 0),
    s = Math.max(ici, 3) + p.stops.slice(i + 1).reduce((s, q) => s + p.expect[q], 0);
  return ici < -4 * p.expect[k] - 240
    ? "Far longer than usual. Press Stop, then try again: nothing is lost."
    : ici < -0.6 * p.expect[k] - 15
      ? "A little longer than usual. It is still working."
      : s < 10
        ? "A few seconds left."
        : s < 55
          ? `About ${Math.ceil(s / 10) * 10} s left.`
          : `About ${temps(s)} left.`;
}

let ici = "play",
  pasDe = 0;
/** o : { card, needs, run, played, mod, expert } ; go(what, value) : every gesture of the page. It draws itself again when one changes tab, and keeps the tab from one drawing to the next */
export function playPage(o, go) {
  const photo = () => {
      if (!c.picture) return null;
      let n = 0;
      const i = html("img", {
        src: c.picture,
        alt: "",
        onerror: () => {
          i.style.visibility = "hidden";
          if (n++ < 6)
            setTimeout(() => {
              i.src = c.picture + (c.picture.includes("?") ? "&" : "?") + "again=" + n;
            }, 1200);
        },
        onload: () => {
          i.style.visibility = "";
        },
      });
      return i;
    },
    c = o.card,
    feuille = html("div", { class: "playpage" }),
    ONG = { play: ["Play", PLAY], mod: ["Make a mod", MOD], expert: ["For modders", SAVANT] },
    va = (k, foyer) => {
      ici = k;
      peint(true);
      foyer && feuille.querySelector(".onglets .la")?.focus();
    };
  if (o.tab) ici = o.tab;
  const N = needs(o.needs),
    manque = N.filter((q) => q.etat !== "fini"),
    dur = manque.filter((q) => q.k !== "memory"),
    R = o.run,
    court = R && !R.stopped && !R.done,
    lien = (t, q, v) =>
      html("button", { class: "lien", onclick: () => (q.startsWith("tab:") ? va(q.slice(4), true) : go(q, v)) }, t);
  const bouton = (cls, s, cire, t, q, a = {}) =>
      html(
        "button",
        { class: cls, onclick: () => (q.startsWith("tab:") ? va(q.slice(4), true) : go(q)), ...a },
        sceau(s, cire),
        html("span", {}, t),
      ),
    blason = (l, cls = "") => (l.flag ? html("img", { src: l.flag, alt: "", class: cls }) : ecu(l.key, l.colour));
  const plaque = html(
    "div",
    { class: "plaque" },
    html("b", { "data-as-typed": "" }, c.title),
    html("span", {}, c.facts),
  );

  /** the time that is left, told again each second while the page is there, and the ring that fills round the stop in hand */
  const reste = () => {
    const dit = html("span", { class: "reste" }),
      t0 = Date.now(),
      va = () => {
        const p = R.pace;
        if (!p) return;
        const q = { ...p, spent: { ...p.spent, [R.now]: (p.spent[R.now] || 0) + (Date.now() - t0) / 1000 } };
        dit.textContent = left(q, R.now);
        feuille.querySelector(".haltes .court")?.style.setProperty("--part", part(q, R.now));
      };
    va();
    const t = setInterval(() => (dit.isConnected ? va() : Date.now() - t0 > 3000 && clearInterval(t)), 1000);
    return dit;
  };
  // ---- the road, drawn over the land : six stops, and a banner that walks from one to the next
  const chemin = () => {
    const K = Object.keys(STEPS),
      arret = R.stopped
        ? Math.max(
            0,
            K.findIndex((k) => R.steps?.[k]?.ok === false),
          )
        : -1,
      la = R.stopped ? arret : Math.max(0, K.indexOf(R.now)),
      [t, d] = STEPS[K[la]].slice(1),
      marche = html(
        "div",
        { class: "marche", style: `left:${HALTES[pasDe][0]}%;top:${HALTES[pasDe][1]}%` },
        banniere(),
      ),
      trait = route(pasDe);
    if (la !== pasDe) {
      pasDe = la;
      setTimeout(() => {
        marche.style.left = HALTES[la][0] + "%";
        marche.style.top = HALTES[la][1] + "%";
        trait.querySelector(".fait").setAttribute("stroke-dasharray", la + " 9");
      }, 60);
    }
    return [
      html(
        "ol",
        { class: "haltes" },
        ...K.map((k, i) => {
          const s = R.steps?.[k] || {},
            e = i === arret ? "mal" : s.ok ? "fini" : i === la ? "court" : "";
          return html(
            "li",
            {
              class: e,
              "data-step": k,
              style: `left:${HALTES[i][0]}%;top:${HALTES[i][1]}%;--part:${e === "fini" ? 1 : e === "court" ? part(R.pace, k) : 0}`,
              ...(i === la ? { "aria-current": "step" } : {}),
            },
            html(
              "i",
              {},
              dessin(k),
              e === "fini" ? sceau("valide", "bleu") : e === "mal" ? sceau("menace", "rouge") : null,
            ),
            html("span", {}, STEPS[k][0]),
          );
        }),
      ),
      marche,
      [t, d],
      trait,
    ];
  };

  // ---- to play
  function PLAY() {
    if (R && !R.done) {
      const [h, m, [t, d], trait] = chemin(),
        s = R.stopped;
      return [
        html("div", { class: "pays enroute" }, photo(), plaque, trait, h, m),
        s
          ? html(
              "div",
              { class: "halte mal" },
              html(
                "div",
                {},
                html("h3", {}, s.what),
                html("p", {}, s.then),
                html("p", { class: "calme" }, "Nothing is broken, and nothing was changed in your game."),
              ),
              html(
                "div",
                { class: "actes" },
                s.show
                  ? bouton("gros", "loupe", "rouge", s.show, "show")
                  : bouton("gros", "valide", "rouge", "Try again", R.goal || "play"),
                s.show ? lien("Try again", R.goal || "play") : null,
                lien("Read the report", "report"),
              ),
            )
          : html(
              "div",
              { class: "halte" },
              html(
                "div",
                { "aria-live": "polite" },
                html("h3", {}, t),
                html("p", {}, d),
                html(
                  "p",
                  { class: "calme" },
                  reste(),
                  " ",
                  R.now === "start"
                    ? "Its window comes in front of this one: leave it alone. Stop closes it."
                    : R.now === "open"
                      ? null
                      : "You can go on drawing meanwhile.",
                ),
              ),
              html(
                "div",
                { class: "actes" },
                R.stopping
                  ? bouton("fin", "annule", "miel", "Stopping\u2026", "stop", { disabled: true })
                  : bouton("fin", "annule", "miel", "Stop", "stop"),
              ),
            ),
      ];
    }
    pasDe = 0;
    const L = c.lords || [],
      choisi = L.find((l) => l.on) || L[0],
      p = o.played,
      besoin = (q) =>
        html(
          "li",
          { class: "besoin " + q.etat, "data-need": q.k },
          dessin(q.k),
          html("b", {}, q.t),
          html("p", {}, q.d),
          q.percent != null ? html("progress", { max: 100, value: q.percent }) : null,
          q.etat === "fini"
            ? sceau("valide", "bleu", "fait")
            : q.faire
              ? html("button", { class: "fin", onclick: () => go(q.faire) }, html("span", {}, q.mot))
              : null,
          ["caime", "helpers"].includes(q.k) && q.etat === "attend" ? lien("I have it already", "tools") : null,
        ),
      m = manque.find((q) => q.k === "memory");
    const phrase = o.playing
      ? "You are playing it. Close the game when you like: your list of mods comes back by itself."
      : o.busy && !dur.length
        ? `Not now: ${o.busy[0].toLowerCase() + o.busy.slice(1)}.`
        : dur.length
          ? "Free tools, and only once. We fetch what we can, and show you the way for the rest."
          : p?.stale
            ? "You changed the map since then, so we build it again first. A few minutes."
            : p
              ? "Nothing changed since last time: it opens straight away."
              : "The first time takes a few minutes. The game opens once by itself and closes: that is normal. The second time, it is for you.";
    return [
      html(
        "div",
        { class: "pays" },
        photo(),
        plaque,
        p
          ? html(
              "div",
              { class: "souvenir" },
              sceau("valide", "bleu"),
              html("span", {}, "Last played", html("b", {}, p.when)),
            )
          : null,
      ),
      html(
        "div",
        { class: "depart1" },
        html(
          "div",
          { class: "champion" },
          html("h3", {}, "Who do you play?"),
          L.length
            ? html(
                "div",
                { class: "blasons", role: "radiogroup", "aria-label": "Who do you play?" },
                ...L.slice(0, 6).map((l) =>
                  html(
                    "button",
                    {
                      role: "radio",
                      "aria-checked": l === choisi,
                      class: l === choisi ? "la" : "",
                      onclick: () => go("lord", l.key),
                    },
                    blason(l),
                    html(
                      "span",
                      {},
                      html("b", { "data-as-typed": "" }, l.name || l.faction),
                      html("small", {}, l.home),
                    ),
                  ),
                ),
              )
            : html(
                "p",
                {},
                c.asleep
                  ? "The lords of the game wake up once its Assembly Kit is here."
                  : "Nobody is named: a faction of its people will hold each town. You choose yours in the menu of the game.",
              ),
          lien(
            L.length > 6
              ? `See all ${L.length}, and write their story`
              : L.length
                ? "Write their story"
                : c.asleep
                  ? "Look at the campaign"
                  : "Say who holds what",
            "sheet",
          ),
        ),
        html(
          "div",
          { class: "actes" },
          dur.length
            ? bouton("gros", "clef", "rouge", "Get ready to play", "prepare")
            : bouton("gros", "valide", "rouge", p ? "Play again" : "Play my map", "play", {
                disabled: !!o.busy || !!o.playing,
              }),
          p?.stale ? lien(`Play the one of ${p.when} instead`, "again") : null,
          html("p", {}, phrase),
        ),
      ),
      dur.length
        ? html(
            "section",
            { class: "sac" },
            html("h3", {}, "Before the first trip", html("small", {}, `${4 - dur.length} of 4 are here`)),
            html("ul", { class: "besoins" }, ...N.filter((q) => q.k !== "memory").map(besoin)),
          )
        : null,
      m && !o.playing
        ? html(
            "div",
            { class: "memoire", "data-need": "memory" },
            html("i", { style: `--part:${Math.round(100 * Math.min(1, m.part))}%` }),
            html("p", {}, html("b", {}, m.t), " ", m.d),
            lien("Look again", "look"),
          )
        : null,
      !dur.length
        ? html(
            "p",
            { class: "calme bas" },
            p && !o.mod.made
              ? ["Happy with it? ", lien("Make it a mod", "tab:mod"), ": your friends can play it too. "]
              : null,
            "Your saved games, your settings and your other mods are not touched. ",
            lien("Tools and folders", "tools"),
          )
        : null,
    ];
  }

  // ---- the mod : on the left what one writes, on the right what the others will see
  function MOD() {
    if (court || (R?.stopped && R.goal === "mod")) return PLAY(); // the same road, whatever waits at its end
    const m = o.mod,
      fait = m.made && !m.stale,
      titre = html("b", { "data-as-typed": "" }, m.name || c.title),
      qui = html("small", { "data-as-typed": "" }, m.author || "your name"),
      nomF = html("code", { "data-as-typed": "" }),
      etiquette = html(
        "div",
        { class: "etiquette" },
        photo(),
        html("div", {}, titre, m.author || !fait ? html("span", {}, "by ", qui) : null, nomF),
      ),
      vu = html(
        "figure",
        { class: "vitrine" },
        etiquette,
        html("figcaption", {}, "What players see in their list of mods"),
      );
    // the file : its name comes from the title, and whoever wants another one gets a word about it at each letter
    const fichier = html("div", { class: "fichier" }),
      lu = () => (o.mod.file || slug(m.name || c.title) + ".pack").replace(/\.pack$/i, ""),
      nomme = (open) => {
        const f = lu();
        nomF.textContent = f + ".pack";
        if (!open) {
          const w = checkName(f, m.taken);
          return fichier.replaceChildren(
            html(
              "p",
              {},
              "Its file is called ",
              html("b", { "data-as-typed": "" }, f + ".pack"),
              ". ",
              html(
                "button",
                {
                  class: "lien",
                  onclick: () => {
                    nomme(true);
                    fichier.querySelector("input").select();
                  },
                },
                "Change it",
              ),
            ),
            ...(w ? [html("p", { class: w.stop ? "non" : "mot" }, w.say)] : []),
          );
        }
        const mot = html("p", { "aria-live": "polite" }),
          e = html("input", {
            type: "text",
            value: f,
            "aria-label": "Name of the file",
            maxlength: 60,
            oninput: () => juge(),
            onkeydown: (q) => {
              q.stopPropagation();
              if (q.key === "Enter") garde.onclick();
              if (q.key === "Escape") {
                q.preventDefault();
                nomme(false);
              }
            },
          }),
          mieux = html("button", {
            class: "lien",
            onclick: () => {
              e.value = checkName(e.value, m.taken)?.better || e.value;
              juge();
              e.focus();
            },
          }),
          garde = html(
            "button",
            {
              class: "fin",
              onclick: () => {
                if (checkName(e.value, m.taken)?.stop) return;
                o.mod.file = e.value.replace(/\.pack$/i, "") + ".pack";
                go("mod-file", o.mod.file);
                nomme(false);
              },
            },
            html("span", {}, "Keep this name"),
          );
        const juge = () => {
          const w = checkName(e.value, m.taken);
          mot.className = w ? (w.stop ? "non" : "mot") : "oui";
          mot.replaceChildren(w ? w.say : "A good name.", ...(w?.stop && w.better !== e.value ? [" ", mieux] : []));
          mieux.textContent = w ? `Use ${w.better}` : "";
          garde.disabled = !!w?.stop;
        };
        fichier.replaceChildren(html("div", { class: "rang" }, e, html("span", {}, ".pack"), garde), mot);
        juge();
      };
    nomme(false);
    const champ = (t, k, v, ex, max, cible) =>
      html(
        "label",
        {},
        t,
        html("input", {
          type: "text",
          value: v,
          placeholder: ex,
          maxlength: max,
          onkeydown: (e) => e.stopPropagation(),
          oninput: (e) => {
            cible.textContent = e.target.value || (k === "mod-name" ? ex : "your name");
            if (k === "mod-name") {
              m.name = e.target.value;
              if (!o.mod.file) nomme(false);
            } else m.author = e.target.value;
          },
          onchange: (e) => go(k, e.target.value.trim()),
        }),
      );
    const pas = (n, t, d, ...f) =>
        html("li", {}, html("i", {}, n), html("div", {}, html("b", {}, t), html("p", {}, d)), ...f),
      porte = (k, t, d, b, q) =>
        html(
          "li",
          {},
          dessin(k),
          html("b", {}, t),
          html("p", {}, d),
          html("button", { class: "fin", onclick: () => go(q) }, html("span", {}, b)),
        );
    if (fait)
      return [
        html(
          "div",
          { class: "faire" },
          html(
            "div",
            {},
            html("h3", {}, "It is a mod now!"),
            html(
              "ol",
              { class: "alors" },
              pas("1", "Open the game's launcher", "Then press Mod Manager."),
              pas("2", "Switch your map on", "Its name and its picture are in the list."),
              pas("3", "Press Play", "It waits among the campaigns."),
            ),
            html("div", { class: "actes" }, bouton("gros", "valide", "rouge", "Open the launcher", "launcher")),
          ),
          vu,
        ),
        html("h3", {}, "Give it to others"),
        html(
          "ul",
          { class: "portes" },
          porte(
            "friend",
            "To a friend",
            "One file to send. They put it in the data folder of their game.",
            "Show me the file",
            "folder",
          ),
          porte(
            "workshop",
            "To everyone",
            "On the Steam Workshop, from the launcher. We show you how, and nothing goes out without you.",
            "Show me how",
            "share",
          ),
        ),
        dedans(m),
        html(
          "p",
          { class: "calme bas" },
          "Changed your mind? ",
          lien("Take it out of the game", "remove"),
          ". Your map stays here.",
        ),
      ];
    return [
      html(
        "div",
        { class: "faire" },
        html(
          "div",
          {},
          html("h3", {}, m.made ? "Make it again" : "One file, and anybody can play your map"),
          html(
            "p",
            {},
            m.made
              ? "You changed the map since you made this mod. Make it again, and it takes everything along."
              : "You find it in the game's launcher, or you give it to a friend. They will not need The Cartographer.",
          ),
          html(
            "div",
            { class: "champs" },
            champ("Title", "mod-name", m.name, "The Vale of Ash", 60, titre),
            champ("Your name, or the one you go by", "mod-author", m.author, "LadyOfTheLake", 40, qui),
          ),
          fichier,
          html(
            "div",
            { class: "actes" },
            dur.length && !m.soon
              ? bouton("gros", "clef", "rouge", "Get ready first", "tab:play")
              : bouton("gros", "plume", "rouge", m.made ? "Make my mod again" : "Make my mod", "mod", {
                  disabled: court || !!m.soon,
                }),
            html(
              "p",
              {},
              m.soon
                ? "Not ready yet: this button comes with the next version. What you write here is kept."
                : dur.length
                  ? "It takes the same tools as to play."
                  : court
                    ? "It wakes up when the trip is over."
                    : o.played && !o.played.stale
                      ? "You played it as it is now, so this takes a moment."
                      : "A few minutes. Play it once first: it is the best check.",
            ),
          ),
        ),
        vu,
      ),
    ];
  }
  /** each shelf of the pack, as wide as it weighs */
  const dedans = (m) => {
    const i = m.inside;
    if (!i) return null;
    const T = i.shelves.reduce((s, q) => s + q.size, 0) || 1;
    return html(
      "details",
      { class: "dedans" },
      html("summary", {}, `Look inside: ${i.files} files on ${i.shelves.length} shelves, ${giga(i.size ?? T)}`),
      html(
        "div",
        { class: "etageres", "aria-hidden": "true" },
        ...i.shelves.map((q, k) => html("i", { style: `flex:${Math.max(0.012, q.size / T)};--n:${k}` })),
      ),
      html(
        "ul",
        {},
        ...i.shelves.map((q, k) =>
          html(
            "li",
            {},
            html("i", { style: `--n:${k}` }),
            html("div", {}, html("b", {}, q.shelf), html("small", {}, q.about)),
            html("em", {}, q.size < 2 ** 20 ? "less than 1 MB" : giga(q.size)),
          ),
        ),
      ),
      html(
        "p",
        { class: "calme" },
        i.problems.length
          ? `${i.problems.length} things were left out, because the game does not read them.`
          : "Nothing of the game is replaced, and nothing useless is inside.",
      ),
    );
  };

  // ---- the reins, for who wants them
  function SAVANT() {
    const x = o.expert,
      ligne = (t, d, ...f) =>
        html("div", { class: "reglage" }, html("div", {}, html("b", {}, t), html("p", {}, d)), html("div", {}, ...f)),
      choix = (k, t, v, ...L) =>
        html(
          "select",
          { "aria-label": t, onchange: (e) => go(k, e.target.value) },
          ...L.map(([a, t]) => html("option", { value: a, selected: a === v }, t)),
        );
    return [
      html(
        "p",
        { class: "calme" },
        "Packs and tables are home to you? Take the reins here. Nothing on this page is needed to play.",
        o.mod.soon ? html("b", {}, " These choices are kept, and followed from the next version on.") : null,
      ),
      ligne(
        "Your own files",
        "What you put in this folder goes into the pack last, over ours, and we never touch it. For example a script in script/campaign/mod, or a table in db.",
        html(
          "button",
          { class: "fin", onclick: () => go("extras") },
          html("span", {}, x.extras ? `Open it (${x.extras} files)` : "Open the folder"),
        ),
      ),
      ligne(
        "How far to go",
        "Stop on the way, and finish the work with your own tools: RPFM, CAIME, Terry.",
        choix(
          "until",
          "How far to go",
          x.until,
          ["game", "All the way to the game"],
          ["pack", "To the pack, without its first turn: the game cannot start it yet"],
          ["files", "To the files: hexes, Terry project, tables"],
        ),
      ),
      ligne(
        "Your changes in CAIME or Terry",
        "You corrected a hex or a rock over there? Choose who wins the next time we build.",
        choix(
          "keep",
          "Your changes in CAIME or Terry",
          x.keep,
          ["", "Always from the drawing"],
          ["hexes", "Keep my hexes (CAIME)"],
          ["land", "Keep my land (Terry)"],
          ["both", "Keep both"],
        ),
      ),
      ligne(
        "Names of the keys",
        `Every key of your mod begins with it, as in ${x.prefix}_ashford. Choose it before you share: changing it later breaks saved games.`,
        html("input", {
          type: "text",
          value: x.prefix,
          "aria-label": "First word of the keys",
          onkeydown: (e) => e.stopPropagation(),
          onchange: (e) => go("prefix", e.target.value),
        }),
      ),
      x.mods &&
        ligne(
          "Other mods beside it",
          x.mods.length
            ? "They are loaded with your map when you press Play."
            : "None now: your map is played alone, which is best to find where a problem comes from.",
          html(
            "button",
            { class: "fin", onclick: () => go("mods") },
            html("span", {}, x.mods.length ? `${x.mods.length} chosen` : "Choose\u2026"),
          ),
        ),
      ligne(
        "From an AI",
        "The same trip, asked for in a conversation. It must ask you first.",
        html("code", {}, "play_map"),
      ),
      html("p", { class: "calme bas" }, lien("Read the report of the last time", "report")),
    ];
  }

  function peint(neuve) {
    feuille.replaceChildren(
      html(
        "div",
        { class: "onglets", role: "tablist" },
        ...Object.entries(ONG).map(([k, [t]]) =>
          html(
            "button",
            { role: "tab", "aria-selected": k === ici, class: k === ici ? "la" : "", onclick: () => va(k, true) },
            t,
            k === "play" && court && ici !== "play" ? html("em", {}, "on its way") : null,
          ),
        ),
      ),
      html(
        "div",
        { class: "page p-" + ici + (neuve ? " neuve" : ""), role: "tabpanel" },
        ...ONG[ici][1]().filter(Boolean),
      ),
    );
  }
  peint();
  return [feuille];
}
