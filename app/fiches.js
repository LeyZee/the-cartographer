// fiches.js - the sheet of a place : what the author of the map wants to say of a town or a landmark. Free text, a picture, and fields of their own choosing. Empty by default, for any world.
export const MAXTEXTE = 4000,
  MAXCHAMPS = 12;
/** sheets are kept by the name of the place, whatever its capitals and accents */
export const clef = (n) =>
  String(n || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
export const nomme = (c, n) => {
  const k = clef(n),
    v = c.villes.find((v) => clef(v.en || v.nom) === k || clef(v.nom) === k),
    l = !v && c.lieux.find((l) => clef(l.nom) === k);
  return v ? v.en || v.nom : l ? l.nom : null;
};
export const fichier = (s) => typeof s === "string" && /^[a-f0-9]{16}\.(png|jpg|webp)$/.test(s);
/** what is written, tidied : null when nothing is left, and the sheet goes */
export function propre(o) {
  const t = (s, m) => (typeof s === "string" ? s.replace(/\r/g, "").trim().slice(0, m) : ""),
    text = t(o.text, MAXTEXTE),
    fields = (Array.isArray(o.fields) ? o.fields : [])
      .filter(Array.isArray)
      .map(([a, b]) => [t(a, 40).replace(/\n/g, " "), t(b, 300)])
      .filter(([a, b]) => a && b)
      .slice(0, MAXCHAMPS),
    image = fichier(o.image) ? o.image : "";
  return text || fields.length || image
    ? { ...(text ? { text } : {}), ...(fields.length ? { fields } : {}), ...(image ? { image } : {}) }
    : null;
}
export const ecrit = (c, n) => c.fiches?.[clef(n)] || null;
/** the gesture : one sheet takes the place of the one before */
export function pose(c, op) {
  const n = nomme(c, op.name);
  if (!n) throw Error(`There is no town and no landmark called "${op.name || ""}" on this map`);
  const f = propre(op),
    t = { ...c.fiches };
  if (f) t[clef(n)] = { name: n, ...f };
  else if (t[clef(n)]) delete t[clef(n)];
  else throw Error("There is nothing to write on this sheet");
  c.fiches = t;
  c.sale.noms = true;
}
