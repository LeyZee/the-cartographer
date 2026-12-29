// play-art.js - the drawings of "Play my map" and of the campaign sheet : the stops of the road, what goes in the bag, the shields of the lords. Same ink, same light and same pigments as icones.js.
const E = "#2b190d",
  p = (k) => `url(#p-${k})`,
  f = (d, c, x = "") => `<path d="${d}" fill="${c}" ${x}/>`,
  l = (d, w = 1.8, c = E, x = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${x}/>`,
  NS = "http://www.w3.org/2000/svg",
  rond = (x, y, r, c, q = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${q}/>`;
const svg = (boite, cls, dedans) => {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", boite);
    s.setAttribute("class", cls);
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = dedans;
    return s;
  },
  hexa = (x, y, r, c) =>
    f(
      `M${x} ${y - r}l${(r * 0.87).toFixed(1)} ${r / 2}v${r}l-${(r * 0.87).toFixed(1)} ${r / 2}l-${(r * 0.87).toFixed(1)}-${r / 2}v-${r}z`,
      c,
    );
/** a part that moves when one points at the drawing (see "the drawings of play-art" in style.css) */
const g = (k, d) => `<g class="d-${k}">${d}</g>`;
const PEINT = {
  // ---- the six stops of the road
  read:
    f("M9 11c0-3 5-3 5 0v24c0 4-5 4-5 0z", p("sable")) +
    f("M12 9h23v27H12z", p("parch")) +
    f("M33 11c0-3 5-3 5 0v24c0 4-5 4-5 0z", p("sable")) +
    l("M16 28l5-7 4 4 3-5 3 4", 1.6, "#7d5a34") +
    l("M16 14.500h9M16 17.500h6", 1.4, "#9a7a50") +
    g(
      "cherche",
      l("M34.500 35.500l6.500 6.500", 5) +
        l("M34.500 35.500l6.500 6.500", 2.4, "#b98350") +
        rond(30, 30, 7.5, "#d5e7e6", 'fill-opacity=".82"') +
        l("M26 28.500a4.500 4.500 0 013.500-3", 1.6, "#fff"),
    ),
  hexes:
    hexa(15, 16, 8, p("herbe")) +
    hexa(29.5, 16, 8, p("herbe")) +
    hexa(22.2, 28.5, 8, p("sable")) +
    hexa(36.7, 28.5, 8, p("roc")) +
    hexa(29.5, 41, 5.5, p("herbe2")) +
    l("M13 18c3 7 9 4 10 11", 2.2, "#8e2820", 'stroke-dasharray="1 4"') +
    l("M29.500 21V9", 2) +
    g("flotte", f("M29.500 8l9 3.200-9 3.600z", p("rouge"))),
  land:
    f("M3 38L17 13l8 13 5-8 15 20z", p("roc")) +
    f("M17 13l8 13-3 12H18z", p("roc2"), 'stroke="none"') +
    f("M17 13l-5 9 3-1 2 3 2-3 3 1z", p("neige")) +
    l("M3 38L17 13l8 13 5-8 15 20") +
    f("M2 38q11-5 22-1t22 0v6H2z", p("herbe")) +
    l("M22 43c1-4 9-3 8-6", 2.4, "#cda468") +
    l("M38 39v-4M10 39v-3", 2, "#5b3a1e") +
    g("penche", rond(38, 32, 4.5, p("arbre")) + rond(10, 33.5, 3.8, p("arbre2"))),
  pack:
    f("M7 21h34v19H7z", p("bois")) +
    g("couvercle", f("M7 21c0-9 5-12 10-12h14c5 0 10 3 10 12z", p("bois"))) +
    l("M7 21h34") +
    f("M12 9.700h4V40h-4zM32 9.700h4V40h-4z", p("or"), 'stroke-width="1.300"') +
    f("M20 18h8v8.500l-4 2.500-4-2.500z", p("or")) +
    rond(24, 22, 1.4, E) +
    l("M24 22v3", 1.4),
  start:
    f("M4 33l20-8 20 8-20 9z", p("bois")) +
    f("M4 33l20 9 20-9v3l-20 9-20-9z", "#5b3a1e") +
    l("M14 29l20 9M34 29l-20 9", 1, "#e9cf9a") +
    g(
      "saute",
      f("M17.500 34c0-5 4-5 4-11h5c0 6 4 6 4 11 0 2.500-13 2.500-13 0z", p("rouge")) +
        rond(24, 16, 6, p("rouge")) +
        l("M19 23h10", 2.6) +
        l("M21 14a4 4 0 012.500-2", 1.5, "#f3b6a4"),
    ),
  open:
    `<g stroke="none">${rond(24, 24, 17, p("or"), 'opacity=".55"')}</g>` +
    f("M8 41V18l3-2v-4h4v4h4v-4h3v-2h4v2h3v4h4v-4h4v4l3 2v23z", p("mur")) +
    f("M16 41V28a8 8 0 0116 0v13z", "#ffe9a8") +
    f("M16 41V28a8 8 0 013-6v19zM32 41V28a8 8 0 00-3-6v19z", p("bois")) +
    l("M24 24v17", 1, "#fff8dc") +
    l("M10 22h3M35 22h3M10 27h3M35 27h3", 1.3, "#bda476") +
    l("M24 10V4", 1.6) +
    g("flotte", f("M24 3.500l7 2.300-7 2.700z", p("rouge"))),
  // ---- what goes in the bag
  game:
    g(
      "gauche",
      l("M10 9l25 25", 5) +
        l("M10 9l25 25", 2.6, "#e9eef0") +
        l("M30 38l9-9", 4.6) +
        l("M30 38l9-9", 2.2, "#d9a53a") +
        l("M36 35l5 5", 5) +
        l("M36 35l5 5", 2.4, "#8e2820"),
    ) +
    g(
      "droite",
      l("M38 9L13 34", 5) +
        l("M38 9L13 34", 2.6, "#e9eef0") +
        l("M18 38l-9-9", 4.6) +
        l("M18 38l-9-9", 2.2, "#d9a53a") +
        l("M12 35l-5 5", 5) +
        l("M12 35l-5 5", 2.4, "#8e2820"),
    ),
  kit:
    f("M16 16c0-7 16-7 16 0v3h-4v-2c0-2-8-2-8 0v2h-4z", p("bois")) +
    f("M6 19h36v20H6z", p("rouge")) +
    g("leve", f("M6 19h36v7H6z", p("bois"))) +
    f("M20 23h8v7h-8z", p("or")) +
    l("M10 34h6M32 34h6", 1.6, "#5e1610"),
  caime:
    rond(24, 24, 17.5, p("or")) +
    rond(24, 24, 13.5, p("parch")) +
    l("M24 12v3M24 33v3M12 24h3M33 24h3", 1.6, "#7d5a34") +
    g(
      "aiguille",
      f("M30 15.500L26.500 26.500 21.500 21.500z", p("rouge")) +
        f("M18 32.500L21.500 21.500 26.500 26.500z", p("neige")) +
        rond(24, 24, 1.8, E),
    ),
  helpers:
    f("M23 21h18v18H23z", p("bois")) +
    l("M23 27h18M23 33h18M29 21v18M35 21v18", 1.2, "#5b3a1e") +
    f("M23 21h18v18H23z", "none") +
    g(
      "tape",
      f("M7 10h17v9H7z", p("roc")) + f("M13.500 19h4v21h-4z", p("bois")) + l("M9.500 12.500h9", 1.5, "#efe0c4"),
    ),
  friend:
    f("M6 14h36v23H6z", p("parch")) +
    g("bat", l("M6 14l18 14 18-14") + l("M6 37l13-13M42 37L29 24", 1.4, "#9a7a50") + rond(24, 28, 5, p("rouge"))),
  workshop:
    f("M9 17h30v24H9z", p("parch")) +
    g(
      "penche",
      f(
        "M6 17l4-9h28l4 9c0 6-7 6-7.200 0-.200 6-7.200 6-7.200 0 0 6-7.200 6-7.200 0-.200 6-7.200 6-7.200 0-.200 6-7.200 6-7.200 0z",
        p("rouge"),
      ) +
        f(
          "M13 17l2-9h5l-.500 9c0 5-6.500 5-6.500 0zM27.600 17L27.800 8h5l1.600 9c0 5-6.800 5-6.800 0z",
          p("neige"),
          'stroke-width="1.200"',
        ),
    ) +
    f("M20 28h8v13h-8z", p("bois")),
  // ---- the other pages : a new map, a folder to open, the time that runs, the three kinds of project, the keys
  neuve:
    f("M8 8h25l6 6v27H8z", p("parch")) +
    f("M33 8v6h6z", p("sable")) +
    l("M13 33c5-8 8 2 13-6", 1.8, "#8e2820", 'stroke-dasharray="1 4"') +
    g(
      "ecrit",
      f("M43 6c-11 1-17 9-18 19l3 1c9-3 15-10 15-20z", p("neige")) +
        l("M39 11L24 30", 1.4, "#7d5a34") +
        l("M25.500 27.500L22 33", 2.4),
    ),
  ouvre:
    f("M5 12h14l4 5h20v23H5z", p("bois")) +
    g("monte", f("M11 13h26v20H11z", p("parch")) + l("M15 26l5-6 4 3 4-6 5 6", 1.5, "#7d5a34")) +
    f("M3 22h42l-4 18H7z", p("sable")),
  sablier:
    f("M12 5h24v5H12zM12 38h24v5H12z", p("bois")) +
    f("M15 10h18c0 8-6 10-6 14s6 6 6 14H15c0-8 6-10 6-14s-6-6-6-14z", "#dfeaea", 'fill-opacity=".85"') +
    f("M18 13h12c-1 5-5 6-6 9-1-3-5-4-6-9z", p("or"), 'stroke-width="1"') +
    f("M17 38c0-5 4-7 7-8 3 1 7 3 7 8z", p("or"), 'stroke-width="1"') +
    g("coule", l("M24 22v8", 1.6, "#c9942c", 'stroke-dasharray="2 2"')),
  terry:
    f("M4 40L16 20l8 10 5-7 15 17z", p("herbe")) +
    f("M16 20l5 6-4 3-4-4z", p("neige")) +
    g(
      "peint",
      f("M27 26l12-19c2-3 7 0 5 3L31 28z", p("bois")) + f("M27 25l5 3c0 6-6 8-11 7 3-3 2-7 6-10z", p("rouge")),
    ),
  touche:
    f("M7 13c0-4 2-6 6-6h22c4 0 6 2 6 6v20c0 5-2 8-6 8H13c-4 0-6-3-6-8z", p("sable")) +
    g(
      "enfonce",
      f("M11 11c0-2 1-3 3-3h20c2 0 3 1 3 3v17c0 2-1 3-3 3H14c-2 0-3-1-3-3z", p("parch")) +
        l("M18 25l6-13 6 13M20.500 20.500h7", 2.6, "#7a1c14"),
    ),
  oeil:
    f("M4 24c6-10 13-14 20-14s14 4 20 14c-6 10-13 14-20 14S10 34 4 24z", p("neige")) +
    g(
      "regarde",
      rond(24, 24, 9, p("eau")) + rond(24, 24, 4, E, 'stroke="none"') + rond(27, 21, 1.8, "#fff", 'stroke="none"'),
    ),
  // ---- the moments of the campaign sheet
  menu:
    f("M7 9h34v31H7z", p("bois")) +
    f("M11 13h26v7H11z", p("sable")) +
    f("M11 23h26v7H11z", p("rouge")) +
    f("M11 33h26v4H11z", p("sable")) +
    l("M15 26.500h12", 1.6, "#ffe7b0"),
  tale:
    f("M24 14c-5-4-11-4-18-3v25c7-1 13-1 18 3 5-4 11-4 18-3V11c-7-1-13-1-18 3z", p("parch")) +
    l("M24 14v25") +
    l(
      "M10 17c4-.500 7 0 10 1.500M10 22c4-.500 7 0 10 1.500M10 27c4-.500 7 0 10 1.500M38 17c-4-.500-7 0-10 1.500M38 22c-4-.500-7 0-10 1.500",
      1.4,
      "#9a7a50",
    ),
  letter:
    f("M9 7h26v31H9z", p("parch")) +
    l("M14 14h16M14 19h16M14 24h11", 1.5, "#9a7a50") +
    g(
      "bat",
      f("M27 33l-2 11 5-3 5 3-2-11z", p("rouge")) +
        rond(30, 32, 7, p("rouge")) +
        l("M27 32l2.500 2.500 4-5", 1.8, "#ffe2cf"),
    ),
  win:
    g(
      "saute",
      f("M14 9h20c0 12-3 19-10 20C17 28 14 21 14 9z", p("or")) +
        l("M14 13c-7-1-8 9 2.500 10M34 13c7-1 8 9-2.500 10", 2.6) +
        f("M21.500 29h5v6h-5z", p("or")),
    ) +
    f("M15 35h18v6H15z", p("bois")) +
    l("M19 13c0 5 1 8 3 10", 1.6, "#fff3c4"),
};
/** one drawing. round : in a gilded ring, for the stops of the road */
export const dessin = (k, cls = "") =>
  svg(
    "0 0 48 48",
    "dessin " + cls,
    `<g stroke="${E}" stroke-width="1.800" stroke-linejoin="round" stroke-linecap="round">${PEINT[k]}</g>`,
  );
export const DESSINS = Object.keys(PEINT);

// ---- the shields
const clair = (c, k) =>
    "#" +
    [1, 3, 5]
      .map((i) =>
        Math.round(
          Math.max(0, Math.min(255, parseInt(c.slice(i, i + 2), 16) * (1 - Math.abs(k)) + (k > 0 ? 255 * k : 0))),
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join(""),
  somme = (s) => {
    let a = 7;
    for (const c of String(s)) a = Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0;
    a = Math.imul(a ^ (a >>> 15), 2246822519) >>> 0;
    return (a ^ (a >>> 13)) >>> 0;
  },
  TEINTES = ["#a8322a", "#34507c", "#4c6b35", "#8a5a9a", "#c08a2b", "#2f6f72", "#7a4a2c", "#5a5f6e"];
const PARTIS = [
    (c) => f("M24 2h20v44H24z", c),
    (c) => f("M2 2h42v18H2z", c),
    (c) => f("M2 34L24 16l22 18v9L24 26 2 43z", c),
    (c) => f("M24 2h20v20H24zM2 22h22v24H2z", c),
    (c) => f("M2 2h9L46 37v9z", c) + f("M2 2v9l35 35h9z", "none"),
    (c) => f("M18 2h12v44H18z", c),
    (c) => f("M2 16h44v13H2z", c),
  ],
  TOUR = "M4 4h40v18c0 12-9 19-20 23C13 41 4 34 4 22z";
let n = 0;
/** the shield of a faction whose flag we do not have : its own colour, and one of seven plain partings, always the same for the same faction. No emblem of the game */
export function ecu(key, colour) {
  const s = somme(key),
    c = /^#[0-9a-f]{6}$/i.test(colour || "") ? colour : TEINTES[s % TEINTES.length],
    i = "ecu" + ++n,
    second = s & 8 ? "#f1e2bd" : clair(c, 0.34);
  return svg(
    "0 0 48 48",
    "ecu",
    `<clipPath id="${i}"><path d="${TOUR}"/></clipPath><path d="${TOUR}" fill="${c}"/><g clip-path="url(#${i})">${PARTIS[(s >>> 4) % PARTIS.length](second)}<path d="M4 4h12L8 40H0z" fill="#fff" opacity=".17"/><path d="M34 0h14v48H20z" fill="#000" opacity=".13"/></g><path d="${TOUR}" fill="none" stroke="${E}" stroke-width="4.600" stroke-linejoin="round"/><path d="${TOUR}" fill="none" stroke="url(#p-cadre)" stroke-width="2.200" stroke-linejoin="round"/>`,
  );
}

// ---- the road : six stops at equal steps, up and down in turn, so that one step is one sixth of the ink
export const HALTES = [0, 1, 2, 3, 4, 5].map((i) => [8.33 + i * 16.67, i % 2 ? 48 : 66]);
const TRACE = HALTES.map(([x, y], i) => {
  x *= 10;
  y *= 2;
  if (!i) return `M${x} ${y}`;
  const [a, b] = HALTES[i - 1];
  return `C${a * 10 + 83} ${b * 2} ${x - 83} ${y} ${x} ${y}`;
}).join("");
/** where : how far one is, from 0 to 5 */
export const route = (ou) =>
  svg(
    "0 0 1000 200",
    "laroute",
    `<path d="${TRACE}" fill="none" stroke="#120b06" stroke-opacity=".55" stroke-width="11" stroke-linecap="round"/><path d="${TRACE}" fill="none" stroke="#f3e2b8" stroke-opacity=".8" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 10"/><path class="fait" d="${TRACE}" pathLength="5" fill="none" stroke="#e8b84a" stroke-width="5" stroke-linecap="round" stroke-dasharray="${ou} 9"/>`,
  );
/** the one who walks : a rider's banner */
export const banniere = () =>
  svg(
    "0 0 48 64",
    "marcheur",
    `<ellipse cx="14" cy="60" rx="9" ry="3" fill="#000" opacity=".4"/><g stroke="${E}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M14 60V5" stroke-width="5"/><path d="M14 60V5" stroke="#d9b87a" stroke-width="2"/><g class="toile"><path d="M15 8c9-4 15 4 29 0l-6 10 6 10c-14 4-20-4-29 0z" fill="${p("rouge")}"/><path d="M24 12v11M19 17h11" stroke="#ffe08a" stroke-width="2.600"/></g><circle cx="14" cy="5" r="3" fill="${p("or")}"/></g>`,
  );
