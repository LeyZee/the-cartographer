// drapeaux.js - the flag of each language, as a small painted banner : colours a little worn, a gold thread, a soft fold. Drawn here because Windows shows no flag in its letters.
//   One more language : its file in langues/, its line in LANGUES (langue.js), its flag here. Without a flag its name stands alone.
const ENCRE = "#342114",
  OR = "#c99a3f",
  ROUGE = "#a8322a",
  BLEU = "#2f4673",
  LIN = "#f6ecd2";
/** each is painted on 60 by 40 */
const PEINTS = {
  en: `<path fill="${BLEU}" d="M0 0h60v40H0z"/><path stroke="${LIN}" stroke-width="8" d="M0 0l60 40M60 0L0 40"/><path fill="${ROUGE}" d="M0 0l30 20h-4.500L0 3zM60 0L30 20v-3L55.500 0zM60 40L30 20h4.500L60 37zM0 40l30-20v3L4.500 40z"/><path stroke="${LIN}" stroke-width="13.300" d="M30 0v40M0 20h60"/><path stroke="${ROUGE}" stroke-width="8" d="M30 0v40M0 20h60"/>`,
  fr: `<path fill="${BLEU}" d="M0 0h20v40H0z"/><path fill="${LIN}" d="M20 0h20v40H20z"/><path fill="${ROUGE}" d="M40 0h20v40H40z"/>`,
};
let n = 0;
/** the banner of a language, or null when it has none. Only a picture : the name of the language is always written beside it */
export function drapeau(c) {
  if (!PEINTS[c]) return null;
  const i = "drap" + n++,
    t = document.createElement("template");
  t.innerHTML = `<svg class="drapeau" viewBox="-3 -3 66 46" aria-hidden="true"><defs><clipPath id="${i}"><path d="M0 0h60v40H0z"/></clipPath><linearGradient id="${i}p"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".3" stop-color="#2b1a0c" stop-opacity=".15"/><stop offset=".52" stop-color="#fff" stop-opacity=".2"/><stop offset=".8" stop-color="#2b1a0c" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity=".05"/></linearGradient></defs><g clip-path="url(#${i})" fill="none">${PEINTS[c]}<path fill="url(#${i}p)" d="M0 0h60v40H0z"/></g><path fill="none" stroke="${ENCRE}" stroke-width="5" d="M0 0h60v40H0z"/><path fill="none" stroke="${OR}" stroke-width="2.400" d="M0 0h60v40H0z"/></svg>`;
  return t.content.firstChild;
}
