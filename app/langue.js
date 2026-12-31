// The languages of the window. English is written in the code and is the key; every other language is one file, langues/<code>.json: { "phrases": { "Undo": "Annuler", "Undo: {}": "Annuler : {}" } }
// Nothing else in the tool knows about languages: what is shown is translated as it enters the page, and comes back to English in one click. The commands for the AI stay in English.
// A hole {} takes a number or a name; {1} {2} change their order. What fills a hole is translated too. What the author typed is never touched: data-as-typed on it or above it.
const ATTR = ["title", "aria-label", "placeholder", "alt", "data-label"],
  JAMAIS = "script,style,textarea,svg,[data-as-typed]";
const PHRASE = /[^]+?[.!?]+(?=\s|$)\s*|[^]+$/g,
  avant = new WeakMap(),
  echappe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** dictionary -> translator. Pure: the tests read it without a page */
export function traducteur(phrases, chiffres = null, propre = () => false) {
  const exact = new Map(),
    motifs = [],
    su = new Map(),
    manque = new Set();
  for (let [k, v] of Object.entries(phrases)) {
    if (k.startsWith(", ")) ((k = "{}" + k), (v = "{}" + v));
    if (k.includes("{}"))
      motifs.push({
        re: new RegExp("^" + k.split("{}").map(echappe).join("([\\s\\S]+?)") + "$"),
        v,
        poids: k.replaceAll("{}", "").length,
      });
    else exact.set(k, v);
  }
  for (const [k, v] of [...exact]) {
    const a = k.match(PHRASE),
      b = v.match(PHRASE);
    if (a?.length > 1 && a.length === b?.length)
      a.forEach((q, i) => exact.has(q.trim()) || exact.set(q.trim(), b[i].trim()));
  } // a help of three sentences also gives each of them: the window sometimes adds one
  motifs.sort((a, b) => b.poids - a.poids); // the most precise sentence first
  const met = (v, L) => {
    let i = 0;
    return v.replace(/\{(\d*)\}/g, (_, n) => L[n ? n - 1 : i++] ?? "");
  };
  const nombre = (s) =>
    !chiffres
      ? s
      : /^\u00d7?\d+\.\d+$/.test(s)
        ? s.replace(".", chiffres.decimal)
        : /^\d{1,3}(,\d{3})+$/.test(s)
          ? s.replaceAll(",", chiffres.thousands)
          : /^\d+%$/.test(s)
            ? s.replace("%", chiffres.percent)
            : s;
  const motif = (s, bon) => {
    for (const m of motifs) {
      const r = m.re.exec(s);
      if (r && bon(r.slice(1)))
        return met(
          m.v,
          r.slice(1).map((q) => (propre(q) ? q : tr(q, 1))),
        );
    }
  };
  const un = (s, dedans) => {
    if (exact.has(s)) return exact.get(s);
    if (/^\u00d7?[\d.,]+%?$/.test(s)) return nombre(s);
    const m = motif(s, (L) => !L.some((q) => /[.!?]\s| \u00b7 /.test(q)));
    if (m != null) return m; // a hole never swallows the end of a sentence, as long as there is another way
    const compte = /^(\d[\d,.]*) (.+)$/.exec(s);
    if (compte && exact.has(compte[2])) return nombre(compte[1]) + " " + exact.get(compte[2]); // "8 roads that lead nowhere"
    if (s.includes(" \u00b7 "))
      return s
        .split(" \u00b7 ")
        .map((q) => tr(q))
        .join(" \u00b7 ");
    {
      const d = /^(.+?) to (.+)$/.exec(s);
      if (d && exact.has("to") && propre(d[1]) && propre(d[2])) return `${d[1]} ${exact.get("to")} ${d[2]}`;
    } // from one town to another
    if (s.includes(", ") && !/[.!?](\s|$)/.test(s)) {
      const L = s.split(/(, | and )/),
        sait = (q) =>
          propre(q) ||
          exact.has(q) ||
          (/^\d[\d,]* (.+)$/.test(q) && exact.has(/^\d[\d,]* (.+)$/.exec(q)[1])) ||
          motifs.some((m) => m.poids > 6 && m.re.test(q));
      if (L.every((q, i) => i % 2 || sait(q)))
        return L.map((q, i) =>
          i % 2 ? (q === " and " ? (exact.get("and") ? ` ${exact.get("and")} ` : q) : q) : propre(q) ? q : tr(q, 1),
        ).join("");
    } // "3 objects, a road, 191 trees" : a list of things that are all known
    const p = s.match(PHRASE); // sentences set side by side
    if (p?.length > 1) {
      const t = p.map((q) => tr(q));
      if (t.some((q, i) => q !== p[i])) return t.join("");
    }
    if (/[^.]\.$/.test(s)) {
      const q = s.slice(0, -1),
        t = tr(q, 1);
      if (t !== q) return t + ".";
    } // the same words, closed by a full stop
    const large = motif(s, () => 1);
    if (large != null) return large;
    if (!dedans && /[A-Za-z]{2}/.test(s)) manque.add(s);
    return s;
  };
  const tr = (s, dedans = 0) => {
    const c = s.trim();
    if (!c) return s;
    if (!su.has(c)) {
      if (su.size > 9000) su.clear();
      su.set(c, un(c, dedans));
    }
    const t = su.get(c);
    return t === c ? s : s.replace(c, () => t);
  };
  return { tr, manque };
}

let T = null,
  code = "en",
  guet = null,
  tapes = () => false;
/** which names were typed by the author: inside a sentence they stay as they are, even a town called Forest */
export const tape = (f) => {
  tapes = f;
};
export const langue = () => code,
  LANGUES = { en: "English", fr: "Fran\u00e7ais" },
  manquants = () => [...(T?.manque || [])];
const interdit = (n) => (n.nodeType === 1 ? n : n.parentElement)?.closest(JAMAIS);
function texte(n) {
  const a = avant.get(n);
  if (a && n.data === a.fr) return;
  const en = n.data,
    fr = T.tr(en);
  if (fr !== en) {
    avant.set(n, { en, fr });
    n.data = fr;
  }
}
function attributs(e) {
  const a = avant.get(e) || {};
  let neuf = 0;
  for (const k of ATTR) {
    const en = e.getAttribute(k);
    if (!en || a[k]?.fr === en) continue;
    const fr = T.tr(en);
    if (fr !== en) {
      a[k] = { en, fr };
      neuf = 1;
      e.setAttribute(k, fr);
    }
  }
  if (neuf) avant.set(e, a);
}
function parcourt(r) {
  if (r.nodeType === 3) return interdit(r) ? 0 : texte(r);
  if (r.nodeType !== 1) return;
  if (r.tagName === "TEXTAREA" && !interdit(r.parentElement || r)) return attributs(r);
  /* what is written in it is the author's, its example is ours */ if (interdit(r)) return;
  attributs(r);
  if (r.tagName === "OPTION" && !r.hasAttribute("value")) r.setAttribute("value", r.textContent); // the choice keeps its name in the code
  for (const n of [...r.childNodes]) parcourt(n);
}
function rend(r) {
  const w = document.createTreeWalker(r, 5);
  for (let n = w.currentNode; n; n = w.nextNode()) {
    const a = avant.get(n);
    if (!a) continue;
    if (n.nodeType === 3) {
      if (n.data === a.fr) n.data = a.en;
    } else for (const k of ATTR) if (a[k] && n.getAttribute(k) === a[k].fr) n.setAttribute(k, a[k].en);
    avant.delete(n);
  }
}
let demande = 0;
/** the whole window in one language, at once. Unknown or missing: English. Asked twice in a hurry, the last word wins */
export async function parle(c) {
  const n = ++demande;
  guet?.disconnect();
  guet = null;
  if (T) rend(document.documentElement);
  T = null;
  code = "en";
  if (c !== "en" && LANGUES[c]) {
    const r = await fetch(`langues/${c}.json`).catch(() => null);
    const F = r?.ok ? await r.json().catch(() => null) : null;
    if (n !== demande) return code;
    if (F) {
      T = traducteur(F.phrases, F.numbers, tapes);
      code = c;
    }
  }
  document.documentElement.lang = code;
  if (!T) return code;
  parcourt(document.body);
  if (document.title) document.title = T.tr(document.title);
  guet = new MutationObserver((L) => {
    for (const m of L)
      if (m.type === "childList") m.addedNodes.forEach(parcourt);
      else if (m.type === "characterData") {
        if (!interdit(m.target)) texte(m.target);
      } else if (!interdit(m.target)) attributs(m.target);
  }); // before the picture is drawn: English is never seen in passing
  guet.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTR,
  });
  return code;
}
/** what the code wrote there, whatever is shown: a name of an attribute, or nothing for the text */
export const enAnglais = (e, k) => {
  if (k) return avant.get(e)?.[k]?.en ?? e.getAttribute(k);
  let t = "";
  const w = document.createTreeWalker(e, 4);
  while (w.nextNode()) t += avant.get(w.currentNode)?.en ?? w.currentNode.data;
  return t;
};
/** the first time: the language of Windows. Afterwards: the one that was chosen. A page nobody sees (the pictures for the AI, the tests) speaks English unless it is asked: ?lang=fr */
export const langueVoulue = () => {
  const q = new URLSearchParams(location.search).get("lang");
  if (LANGUES[q]) return q;
  if (/Headless/.test(navigator.userAgent)) return "en";
  try {
    const c = localStorage.getItem("cartographer.language");
    if (LANGUES[c]) return c;
  } catch {}
  return (navigator.language || "en").slice(0, 2) === "fr" ? "fr" : "en";
};
export const choisitLangue = (c) => {
  try {
    localStorage.setItem("cartographer.language", c);
  } catch {}
  return parle(c);
};
