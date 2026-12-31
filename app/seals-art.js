// seals-art.js - the drawings of the seals : a small land that is only a sketch at first, and takes its colours goal by goal ; and one medal for each goal, that shows what one gets. Same ink and same pigments as icones.js.
const NS = "http://www.w3.org/2000/svg",
  E = "#2b190d",
  p = (k) => `url(#p-${k})`,
  f = (d, c, x = "") => `<path d="${d}" fill="${c}" ${x}/>`,
  l = (d, w = 1.6, c = E, x = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${x}/>`,
  rond = (x, y, r, c, x_ = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${x_}/>`;
const svg = (boite, cls, dedans) => {
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", boite);
  s.setAttribute("class", cls);
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = dedans;
  return s;
};
const arbre = (x, y, r = 5, c = "arbre") => l(`M${x} ${y}v${r * 0.9}`, 1.8, "#5b3a1e") + rond(x, y - r * 0.5, r, p(c)),
  sapin = (x, y, h = 13) =>
    l(`M${x} ${y}v3`, 1.8, "#5b3a1e") + f(`M${x} ${y - h}l${h * 0.42} ${h}h-${h * 0.84}z`, p("arbre2"));
const mont = (x, y, w, h, neige = 1) =>
  f(
    `M${x - w} ${y}L${x - w * 0.18} ${y - h}l${w * 0.22} ${h * 0.1} ${w * 0.2} ${h * 0.22} ${w * 0.76} ${h * 0.68}z`,
    p("roc"),
  ) +
  f(
    `M${x - w * 0.18} ${y - h}l${w * 0.22} ${h * 0.1} ${w * 0.2} ${h * 0.22} ${w * 0.76} ${h * 0.68}H${x + w * 0.1}l-${w * 0.16}-${h * 0.5}z`,
    p("roc2"),
    'stroke="none"',
  ) +
  (neige
    ? f(
        `M${x - w * 0.18} ${y - h}l-${w * 0.2} ${h * 0.26} ${w * 0.12}-${h * 0.04} ${w * 0.1} ${h * 0.1} ${w * 0.12}-${h * 0.1} ${w * 0.14} ${h * 0.08} ${w * 0.14}-${h * 0.02}-${w * 0.2}-${h * 0.2}z`,
        p("neige"),
        'stroke-width="1"',
      )
    : "");
/** a castle, its foot at x, y. t : its size ; c : the colour of its flag and roofs */
const ville = (x, y, t = 1, c = "rouge") => {
  const q = (a, b) => `${(x + a * t).toFixed(1)} ${(y + b * t).toFixed(1)}`;
  return (
    f(`M${q(-11, 0)}L${q(-11, -9)}L${q(11, -9)}L${q(11, 0)}z`, p("mur")) +
    f(
      `M${q(-13, 0)}L${q(-13, -13)}L${q(-7, -13)}L${q(-7, 0)}zM${q(7, 0)}L${q(7, -13)}L${q(13, -13)}L${q(13, 0)}z`,
      p("mur"),
    ) +
    f(`M${q(-14.5, -13)}L${q(-10, -20)}L${q(-5.5, -13)}zM${q(5.5, -13)}L${q(10, -20)}L${q(14.5, -13)}z`, p(c)) +
    f(`M${q(-4.5, -9)}L${q(-4.5, -18)}L${q(4.5, -18)}L${q(4.5, -9)}z`, p("mur")) +
    f(`M${q(-6, -18)}L${q(0, -27)}L${q(6, -18)}z`, p(c)) +
    f(`M${q(-2.5, 0)}L${q(-2.5, -4)}Q${q(0, -7.5)} ${q(2.5, -4)}L${q(2.5, 0)}z`, "#4a2e1a", 'stroke-width="1"')
  );
};
const FOND = `<g stroke="none">${f("M0 0h300v170H0z", "#cfe0e4")}${f("M0 0h300v170H0z", "#efe0ba", 'opacity=".55"')}</g>`,
  SOL = "M0 74q40-9 86-5t90-3 124 5v99H0z";
/** each goal, painted on the land. They lie from the farthest to the nearest */
const TERRE = {
  mountain:
    mont(30, 78, 34, 46) + mont(84, 76, 27, 36) + mont(178, 76, 30, 40) + mont(222, 78, 34, 50) + mont(268, 78, 30, 34),
  verrou: mont(131, 77, 26, 27, 0),
  pass:
    `<g stroke="none">${rond(131, 66, 13, "#ffe08a", 'opacity=".9"')}</g>` +
    l("M131 72c-8 8 10 12 0 21s-12 14-15 26", 5.4, E) +
    l("M131 72c-8 8 10 12 0 21s-12 14-15 26", 3.2, "#f0d9a0"),
  land:
    arbre(16, 101, 6) +
    arbre(27, 104, 5, "arbre2") +
    arbre(8, 109, 5, "arbre2") +
    arbre(137, 146, 6) +
    arbre(148, 150, 5, "arbre2") +
    arbre(127, 151, 5) +
    sapin(276, 112) +
    sapin(287, 117, 15) +
    sapin(266, 118, 12) +
    arbre(178, 152, 5.5) +
    arbre(188, 155, 4.5, "arbre2") +
    sapin(186, 99, 11) +
    sapin(177, 97, 9),
  water:
    f("M212 76c2 9-14 14-6 26s16 12 11 26-9 22-4 40h23c-5-18 3-26 7-39s-8-20-14-28-14-14-17-25z", p("eau")) +
    l("M212 98c4 4 9 7 12 12M223 128c-3 8-5 14-4 22", 1.4, "#d9eef0"),
  regions:
    l("M128 80c2 12-20 16-26 30s10 32-8 58", 2.8, "#a02a20", 'stroke-dasharray="1.500 6"') +
    l("M205 80c-10 8-12 16-6 24s16 14 11 26-8 22-4 38", 2.8, "#a02a20", 'stroke-dasharray="1.500 6"'),
  roads:
    l("M52 124c18 10 30-8 48-6s26 8 50 0 40-8 58-8 34-2 46-8", 6, E) +
    l("M52 124c18 10 30-8 48-6s26 8 50 0 40-8 58-8 34-2 46-8", 3.6, "#dcb878") +
    f("M203 104l22-1 1 7-22 1.500z", p("bois"), 'stroke-width="1.300"') +
    l("M208 104v6.500M214 103.700v6.500M220 103.400v6.500", 1.1),
  towns: ville(48, 122, 0.98, "rouge") + ville(148, 115, 1.1, "eau") + ville(256, 101, 0.9, "or"),
  life:
    f("M52 146l26-5 7 12-28 6z", p("or"), 'stroke-width="1.300"') +
    l("M58 146.500l5 10.500M65 145l5 10.500M72 143.500l5 11", 1, "#8a5f1c") +
    f("M34 148h12v9H34z", p("parch")) +
    f("M32 148l8-7 8 7z", p("rouge")) +
    f("M241 146l3-15h8l3 15z", p("parch")) +
    f("M242 131l6-6 6 6z", p("bois")) +
    l("M248 131l-10-8M248 131l8-10M248 131l10 8M248 131l-8 10", 2.4, "#7d5a34") +
    l("M43 141c-1-4 4-4 2-8", 1.4, "#9a8f80") +
    f("M262 144l18-3 5 9-19 4z", p("herbe2"), 'stroke-width="1.200"'),
  play:
    l("M148 88V62", 2) +
    f("M149 62c10-4 14 4 27 0l-5 7 5 7c-13 4-17-4-27 0z", p("rouge")) +
    f("M157 65.500v7.500l7-3.700z", "#fff3d6", 'stroke-width=".800"'),
};
const ORDRE = ["mountain", "verrou", "pass", "land", "water", "regions", "roads", "towns", "life", "play"];
/** the small land. etat(k) : "done", "now" or "later" */
export function paysage(etat) {
  const e = (k) =>
      k === "verrou"
        ? etat("mountain") === "done" && etat("pass") !== "done"
          ? "done"
          : "none"
        : k === "pass" && etat("mountain") !== "done" && etat("pass") === "later"
          ? "none"
          : etat(k),
    sol = etat("land") === "done";
  return svg(
    "0 0 300 170",
    "paysage",
    `${FOND}<g stroke="${E}" stroke-width="1.500" stroke-linejoin="round" stroke-linecap="round">${ORDRE.slice(0, 2)
      .map((k) => (e(k) === "none" ? "" : `<g class="${e(k)}" data-k="${k}">${TERRE[k]}</g>`))
      .join(
        "",
      )}<path class="sol" d="${SOL}" fill="${sol ? p("herbe") : "#e6d3a3"}"/>${etat("regions") === "done" ? `<g stroke="none" opacity=".2">${f("M0 74q40-9 86-5l42 2c2 21-20 25-26 39s10 32-8 58H0z", "#c8402e")}${f("M128 71l78-3c-8 20-13 28-7 36s16 14 11 26-8 22-4 38H94c18-26 2-44 8-58s28-18 26-39z", "#2f6da8")}${f("M206 68l94 5v95h-94c-4-16-1-26 4-38s-5-18-11-26-1-16 7-36z", "#e0a020")}</g>` : ""}${ORDRE.slice(
      2,
    )
      .map((k) => (e(k) === "none" ? "" : `<g class="${e(k)}" data-k="${k}">${TERRE[k]}</g>`))
      .join("")}</g>`,
  );
}
/** the medals. Each shows the land once the goal is reached, never a tool */
const MEDAILLE = {
  land:
    f("M4 31q12-7 21-3v15H4z", "#e6d3a3") +
    f("M23 29q10-6 21 2v12H23z", p("herbe")) +
    arbre(35, 26, 7) +
    arbre(28.5, 31, 4.5, "arbre2") +
    arbre(41.5, 31.5, 4, "arbre2") +
    f("M22 28L9 8c-2-3-7-1-5 3l13 20z", p("bois")) +
    f("M17 31l5.500-3.500c4 3 5 8 3 13-4 0-8-4-8.500-9.500z", p("herbe2")),
  mountain: mont(14, 40, 13, 22) + mont(36, 40, 12, 19) + mont(24, 41, 17, 35) + f("M3 40q21-5 42 0v4H3z", p("herbe")),
  water:
    f("M3 14q20-8 42 0v29H3z", p("herbe")) +
    mont(13, 17, 9, 12) +
    f("M17 16c9 3 12 5 4 10s-10 7-1 17h22c-8-8-16-9-9-15s6-10-10-13z", p("eau")) +
    l("M23 22c2 1 1 3-2 5M24 34c2 3 4 5 7 7", 1.6, "#e6f4f5"),
  towns: ville(24, 25, 0.72, "eau") + ville(12.5, 43, 0.72, "rouge") + ville(35.5, 43, 0.72, "or"),
  roads:
    f("M3 20q21-9 42 0v23H3z", p("herbe")) +
    l("M36 21c2 9-20 6-20 13s8 5 6 10", 7, E) +
    l("M36 21c2 9-20 6-20 13s8 5 6 10", 4.2, "#e6c384") +
    ville(36, 21, 0.72, "eau") +
    ville(11, 41, 0.72, "rouge"),
  regions:
    f("M4 9l17-3 4 15L7 27z", "#d4604c") +
    f("M21 6l23 5-3 18-16-8z", "#5b8fc0") +
    f("M7 27l18-6 16 8-7 14-24-2z", "#e4b04a") +
    l("M4 9l17-3 23 5-3 18-7 14-24-2z", 1.8) +
    l("M21 6l4 15M7 27l18-6 16 8", 2.4, "#8e1f18", 'stroke-dasharray="3.500 2.500"') +
    [
      [12.5, 21],
      [32, 20.5],
      [23, 38],
    ]
      .map(
        ([x, y]) => l(`M${x} ${y}v-9`, 1.8) + f(`M${x} ${y - 9}l8 2.600-8 2.800z`, "#fff3d6", 'stroke-width="1.200"'),
      )
      .join(""),
  pass:
    `<g stroke="none">${rond(24, 17, 9, "#ffe6a0")}</g>` +
    mont(11, 38, 12, 27) +
    mont(38, 38, 12, 29) +
    f("M3 38q21-4 42 0v6H3z", p("herbe")) +
    l("M24.500 21c-4 5 4 6 1 11s-6 6-5 12", 7, E) +
    l("M24.500 21c-4 5 4 6 1 11s-6 6-5 12", 4.2, "#f0d9a0"),
  life:
    f("M3 34q21-6 42 0v9H3z", p("herbe")) +
    f("M8 27h14v11H8z", p("parch")) +
    f("M5.500 27L15 17.500 24.500 27z", p("rouge")) +
    f("M13 31h4v7h-4z", p("bois")) +
    l("M19 19c-2-5 4-5 2-11", 1.8, "#8d8275") +
    f("M24 37l14-3 6 7-16 3z", p("or")) +
    l("M29 36l4 7M34 35l5 6.500", 1.1, "#8a5f1c") +
    arbre(33, 25, 6) +
    arbre(40, 28, 4.5, "arbre2"),
  play:
    l("M12 45V5", 2.8) +
    f("M13 6c12-5 17 5 31 0l-6 9.500 6 9.500c-14 5-19-5-31 0z", p("rouge")) +
    f("M22.500 10v11.500l10-5.700z", "#fff3d6", 'stroke-width="1.200"') +
    rond(12, 4.5, 2.4, p("or")) +
    f("M4 45q8-4 16 0z", p("herbe")),
};
export const medaille = (k) =>
  svg(
    "0 0 48 48",
    "medaille",
    `<g stroke="${E}" stroke-width="1.500" stroke-linejoin="round" stroke-linecap="round">${MEDAILLE[k]}</g>`,
  );
