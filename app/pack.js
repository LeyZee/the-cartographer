// pack.js - the pack of a map : its name, the place of each thing in it, and the look over it before anybody plays it. The same rules for every map, so that a pack made here reads like a well kept shelf.
/** "The Vale of Ash" -> "vale_of_ash" : small letters, no accent, no space. The first article goes, as in a library */
const LETTRES = {
  "\u0142": "l",
  "\u00f8": "o",
  "\u00e6": "ae",
  "\u0153": "oe",
  "\u00df": "ss",
  "\u0111": "d",
  "\u00f0": "d",
  "\u00fe": "th",
  "\u0131": "i",
}; // the letters that carry no accent to take off
const brut = (t) =>
  String(t || "")
    .toLowerCase()
    .replace(/[\u0142\u00f8\u00e6\u0153\u00df\u0111\u00f0\u00fe\u0131]/g, (q) => LETTRES[q])
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/(^|[^a-z])(l|d|j|m|n|s|t|c|qu)['\u2019](?=[a-z])/g, "$1$2_")
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/^(the|a|an|la|le|les|l)_(?=.)/, "")
    .slice(0, 32)
    .replace(/_+$/, "") || "my_map";
/** the name of a map, as its pack and its keys bear it. A name that Windows keeps for itself, or that begins like those of the game, takes a word in front */
export const slug = (t) => {
  const n = brut(t);
  return JEU.test(n) || /^(con|prn|aux|nul|com\d|lpt\d)$/.test(n) ? "my_" + n : n;
};
const TRAVAIL = /(^|_)(test|tmp|temp|old|new|final|copy|backup|wip|draft|v\d+)(_|$)/,
  JEU = /^(wh\d?_|data|boot|audio|local_|movies|models|terrain|variants|warmachines|shaders|campaign_)/;
/** the same name without its working words : vale_of_ash_final -> vale_of_ash */
const sans = (n) =>
  n
    .split("_")
    .filter((q) => !TRAVAIL.test(q))
    .join("_") || n;
/** what is wrong with this file name, in one sentence that says what to do ; null when it is good. taken : the packs that are there already */
export function checkName(name, taken = []) {
  const n = String(name || "").replace(/\.pack$/i, "");
  if (!n) return { stop: true, say: "Give your file a name, such as vale_of_ash.", better: "my_map" };
  const mieux = sans(slug(n)),
    dit = (say, stop = true) => ({ stop, say, better: mieux });
  if (/[^a-z0-9_]/.test(n))
    return dit(
      /^(!|zz)/i.test(n)
        ? "No need for a ! or zz: your map does not have to come before the others."
        : "Small letters, numbers and _ only: a space or an accent breaks the file for some players.",
    );
  if (n.length < 3) return dit("Three letters at least, so that people can find it.");
  if (n.length > 40) return dit("Forty letters at most: the launcher cuts the rest.");
  if (JEU.test(n))
    return dit("The game has files that begin like this. Take another word, or it may load yours in their place.");
  if (taken.some((t) => t.toLowerCase().replace(/\.pack$/, "") === n))
    return dit("Another mod already has this name in your game. Yours needs its own.");
  if (TRAVAIL.test(n))
    return dit("Words like test, final or v2 grow old fast. The same file will carry all your versions.", false);
  return null;
}
/** the shelves of the pack, in the order one reads them. c : campaign, m : map, p : first word of the keys */
export const SHELVES = [
  ["campaigns/{c}/", "The first day", "Where every town, lord and army stands on turn one."],
  ["campaign_maps/{m}/", "The map the game thinks with", "Hexes, regions, ways, and the minimap."],
  ["terrain/campaigns/{m}/", "The land you see", "Hills, grounds, woods, waters, lights."],
  ["terrain/battles/{m}/", "The ground of the battles", "Which battlefield goes with which land."],
  ["db/", "The tables", "One subject, one file, with the same name in every table."],
  ["text/db/", "The words", "Names, descriptions, messages."],
  ["script/campaign/{c}/", "The scripts", "Victories, and what happens turn after turn."],
  ["script/frontend/mod/", "The place in the menu", "Slides the campaigns of the menu, so that yours is seen whole."],
  ["ui/frontend ui/campaign_images/", "The pictures of the menu", "What players see before they choose your map."],
  ["rigidmodels/campaign/", "Models of your own", "Only when your map has some."],
  ["sea/", "The sea and the rivers", "Where water shines, and which way it flows."],
  ["materials/environment/campaign_sea/", "The look of the water", "Its colour and its waves."],
];
const mets = (t, k) => t.replace("{c}", k.campaign).replace("{m}", k.map),
  poubelle = /\.(bmp|tif|tiff|psd|blend\d?|py|pyc|bak|zip|7z|rar|csv|tsv|xlsx|md|log|orig|hex|terry|layer|tmp)$/i;
/** looks over the files of a pack before it is closed. files : [{ path, size, sum }] ; k : { campaign, map, prefix, game(path) says whether the game has this file, extras : the paths the author added by hand } */
export function inspect(files, k) {
  const vus = new Map(),
    S = new Map(),
    P = [],
    N = [],
    total = files.reduce((s, f) => s + f.size, 0),
    sien = new Set((k.extras || []).map((f) => f.toLowerCase()));
  for (const f of files) {
    const q = f.path.replaceAll("\\", "/").toLowerCase(),
      a = sien.has(q),
      dire = (t, d) => (a ? N : P).push({ path: f.path, what: t, then: d });
    const r = SHELVES.find(([d]) => q.startsWith(mets(d, k).toLowerCase()));
    const nom = r ? r[1] : "Your own files",
      s =
        S.get(nom) ||
        S.set(nom, {
          shelf: nom,
          about: r?.[2] || "What you put in the folder of your own files.",
          files: 0,
          size: 0,
        }).get(nom);
    s.files++;
    s.size += f.size;
    if (k.game?.(q))
      dire(
        "It takes the place of a file of the game",
        a
          ? "You chose it. Other mods that touch it will not get along with yours."
          : "We never do that: it would break other mods. Tell us, it is our mistake.",
      );
    if (!r && !a) dire("It stands on no shelf", "Left out of the pack. Tell us, it is our mistake.");
    if (poubelle.test(q)) dire("A working file, which the game does not read", "Left out of the pack.");
    if (r && !a && k.prefix && !r[0].includes("{") && !q.split("/").pop().startsWith(k.prefix.toLowerCase()))
      dire(
        "Its name does not say whose it is",
        "On the shelves that every mod shares, each file of ours begins with the name of the map. Tell us, it is our mistake.",
      );
    if (!f.size) dire("It is empty", "Left out of the pack.");
    if (/[^a-z0-9_./ -]/.test(q))
      dire("Its name has a letter that some computers cannot read", "Small letters, numbers and _ only.");
    if (f.sum && f.size > 65536) {
      const j = vus.get(f.sum);
      if (j) N.push({ path: f.path, what: `The same as ${j}`, then: "It weighs twice. Harmless, but one could do." });
      else vus.set(f.sum, f.path);
    }
  }
  const ordre = [...SHELVES.map((q) => q[1]), "Your own files"];
  return {
    ok: !P.length,
    files: files.length,
    size: total,
    shelves: [...S.values()].sort((a, b) => ordre.indexOf(a.shelf) - ordre.indexOf(b.shelf)),
    problems: P,
    notes: N,
    out: files.filter((f) => P.some((p) => p.path === f.path && /^Left out/.test(p.then))).map((f) => f.path),
  };
}
