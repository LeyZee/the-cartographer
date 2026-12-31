// names.js - a name for a town or a host when nobody gives one. Invented, so that a first map never stops at an empty field ; the author changes it when he likes.
const DE = [
  [
    /bretonnia|brt/,
    "Valmore Clairbois Roquefer Hautecombe Belmarais Fontclair Vieuxpont Rocherousse Champfleur Noirval Grandpré Sauvemont Pierrelune Boisdoré Malebrande Longuerive",
  ],
  [
    /empire|emp/,
    "Grauburg Holzheim Falkenau Eisenbruck Schwarzfurt Rabenfels Altwald Steindorf Wolfsgrund Hohenlinden Nebelheim Kaltenbach Silberau Dornfeld Krahenstein Goldingen",
  ],
  [
    /^/,
    "Greymoor Hollowmere Stonewick Ravenholt Thornbury Highcairn Windhollow Ironbridge Duskwater Foxglen Marrowgate Coldhaven Elderfen Crowsfoot Goldmead Saltmarsh Redfern Oakenshaw Brightwell Wolfden Ashbarrow Mistfall Emberford Longstrand",
  ],
].map(([r, t]) => [r, t.split(" ")]);
const RANGS = "First Second Third Fourth Fifth Sixth Seventh Eighth Ninth Tenth".split(" ");
/** c : the map ; kind : town or army ; model : what the town looks like, which tells its people */
export function freeName(c, kind = "town", model = "") {
  const pris = new Set(
      [...c.villes, ...(c.armees || [])]
        .flatMap((v) => [v.nom, v.en])
        .filter(Boolean)
        .map((n) => n.toLowerCase()),
    ),
    libre = (n) => !pris.has(n.toLowerCase());
  const L = kind === "army" ? RANGS.map((n) => n + " Host") : DE.find(([r]) => r.test(String(model || "bretonnia")))[1];
  for (const n of L) if (libre(n)) return n;
  for (let i = L.length + 1; ; i++)
    if (libre(`${kind === "army" ? "Host" : "Town"} ${i}`)) return `${kind === "army" ? "Host" : "Town"} ${i}`;
}
