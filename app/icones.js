// icones.js - everything drawn in the window. One rule for all of it :
//   ink      one brown outline, 1.8 on a 48 grid, round joins
//   light    from the upper left, always
//   pigments the twelve below, each one a soft gradient, never a flat grey
//   gold     a gilded frame round every miniature ; it lights up under the pointer
//   wax      what gives an order is a seal. Red : a gesture on the map. Honey : the tools of the table. Blue : the AI
//   states   rest ; pointer over it (the picture acts, the gold lights) ; pressed (the wax gives way) ; chosen (a red seal is stamped on it) ; asleep (grey, half faded)
// Parts carry a class (m-...) ; style.css moves them while the button, or its card, is under the pointer.
const E = "#2b190d",
  PIG = {
    ciel: ["#eaf1e6", "#a9c9cf"],
    herbe: ["#a9b85c", "#728a37"],
    herbe2: ["#84994a", "#586d2b"],
    roc: ["#c4ac8b", "#86705a"],
    roc2: ["#83694f", "#57432f"],
    neige: ["#fffdf4", "#e2dcc9"],
    eau: ["#6aa9cb", "#34688f"],
    sable: ["#edd3a0", "#cda468"],
    arbre: ["#789a45", "#3f5c25"],
    arbre2: ["#517144", "#27401f"],
    mur: ["#fbf1d4", "#dcc798"],
    or: ["#ffe08a", "#c98f22"],
    rouge: ["#cf4a35", "#86201a"],
    bleu: ["#5b7ba9", "#2a4062"],
    bois: ["#b98350", "#6d4526"],
    parch: ["#f8ecca", "#e0cb98"],
  },
  P = (k) => `url(#p-${k})`,
  PLAT = Object.fromEntries(Object.entries(PIG).map(([k, v]) => [P(k), v[k === "or" || k === "neige" ? 0 : 1]]));
const O = P("or"),
  R = P("rouge"),
  CIEL = P("ciel"),
  HERBE = P("herbe"),
  HERBE2 = P("herbe2"),
  ROC = P("roc"),
  ROC2 = P("roc2"),
  NEIGE = P("neige"),
  EAU = P("eau"),
  EAU2 = "#e4f1f3",
  SABLE = P("sable"),
  ARBRE = P("arbre"),
  ARBRE2 = P("arbre2"),
  MUR = P("mur"),
  OMBRE = "#cdb88c",
  BLEU = P("bleu"),
  BOIS = P("bois"),
  PARCH = P("parch");
const t = (d, f, x = "") => `<path d="${d}" fill="${f}" ${x}/>`,
  l = (d, w = 1.8, c = E, x = "") => `<path d="${d}" fill="none" stroke="${PLAT[c] || c}" stroke-width="${w}" ${x}/>`,
  g = (c, ...q) => `<g class="${c}">${q.join("")}</g>`,
  SOL = (y = 31, c = HERBE) => t(`M0 ${y}Q12 ${y - 3} 24 ${y}T48 ${y}V48H0z`, c, 'stroke="none"'),
  FOND = (c) => `<path d="M0 0H48V48H0z" fill="${c}" stroke="none"/>`;
const haut = (x, y, h = 13) => t(`M${x} ${y}l7 8h-4v${h - 8}h-6v${8 - h}h-4z`, O),
  bas = (x, y, h = 13) => t(`M${x} ${y}l-7-8h4v${8 - h}h6v${h - 8}h4z`, O);
const pic = (x, y, w, h, c = ROC) =>
  t(`M${x - w} ${y}L${x} ${y - h}L${x + w} ${y}z`, c) +
  t(`M${x} ${y - h}L${x + w} ${y}H${x + w * 0.12}L${x + w * 0.22} ${y - h * 0.45}z`, ROC2, 'stroke="none"') +
  t(
    `M${x - w * 0.34} ${y - h * 0.66}L${x} ${y - h}L${x + w * 0.34} ${y - h * 0.66}L${x + w * 0.12} ${y - h * 0.54}L${x - w * 0.04} ${y - h * 0.7}L${x - w * 0.18} ${y - h * 0.52}z`,
    NEIGE,
  ) +
  l(`M${x - w} ${y}L${x} ${y - h}L${x + w} ${y}`);
const feuillu = (x, y, r) =>
  l(`M${x} ${y}v${-r}`, r * 0.32, "#5b3a1e") +
  t(
    `M${x - r} ${y - r * 1.2}a${r * 0.62} ${r * 0.62} 0 0 1 ${r * 0.42}-${r * 0.9}a${r * 0.72} ${r * 0.72} 0 0 1 ${r * 1.2} 0a${r * 0.62} ${r * 0.62} 0 0 1 ${r * 0.38} ${r * 0.9}a${r * 0.6} ${r * 0.6} 0 0 1-${r * 0.8} ${r * 0.5}a${r * 0.8} ${r * 0.8} 0 0 1-${r * 1.2}-${r * 0.5}z`,
    ARBRE,
  );
const sapin = (x, y, h, c = ARBRE2) =>
  l(`M${x} ${y}v-${h * 0.2}`, h * 0.1, "#5b3a1e") +
  t(
    `M${x} ${y - h}l${h * 0.24} ${h * 0.32}h-${h * 0.1}l${h * 0.2} ${h * 0.26}h-${h * 0.1}l${h * 0.16} ${h * 0.26}h-${h * 0.8}l${h * 0.16}-${h * 0.26}h-${h * 0.1}l${h * 0.2}-${h * 0.26}h-${h * 0.1}z`,
    c,
  );
// ---- the words of the pictures : a parted shield, slender towers under blue slate, a destrier, a chapel, a ship, a flower. No emblem of one people : the tool draws the lands of all of them
const pose = (x, y, k, d) => `<g transform="translate(${x} ${y}) scale(${k})">${d}</g>`;
const fleur = (x, y, r, c = R) =>
  pose(
    x,
    y,
    r / 8,
    [0, 72, 144, 216, 288]
      .map(
        (a) =>
          `<path d="M0 0C-5-3-5-10 0-10S5-3 0 0z" transform="rotate(${a})" fill="${c}" stroke-width="${(12 / r).toFixed(2)}"/>`,
      )
      .join("") + `<circle r="2.800" fill="${c === O ? R : O}" stroke-width="${(9 / r).toFixed(2)}"/>`,
  );
const ecu = (x, y, k = 1) =>
  pose(
    x,
    y,
    k,
    t("M-9-10H9V0C9 6 5 10 0 12-5 10-9 6-9 0z", BLEU) +
      t("M0-10H9V0C9 6 5 10 0 12z", R, 'stroke="none"') +
      l("M-9-10H9V0C9 6 5 10 0 12-5 10-9 6-9 0z") +
      t("M-7.800 3.500L0-5 7.800 3.500 6.200 7 0 .600-6.200 7z", O, 'stroke-width="1.200"'),
  );
const tour = (x, y, w, h) =>
  t(`M${x - w} ${y}V${y - h}H${x + w}V${y}z`, MUR) +
  t(`M${x + w * 0.25} ${y}V${y - h}H${x + w}V${y}z`, OMBRE, 'stroke="none"') +
  l(`M${x - w} ${y}V${y - h}H${x + w}V${y}`) +
  t(`M${x - w - 1.6} ${y - h}L${x} ${y - h - w * 3.1}L${x + w + 1.6} ${y - h}z`, BLEU);
const chateau = (x, y, k = 1) =>
  pose(
    x,
    y,
    k,
    tour(0, -4, 4.6, 17) +
      tour(-11, 0, 3.4, 15) +
      tour(11, 0, 3.4, 11) +
      t("M-8 0V-10h3v2.500h3.300V-10h3.400v2.500H5V-10h3V0z", MUR) +
      t("M-3 0v-3.500a3 3 0 016 0V0z", E) +
      t("M0-35c3-2.500 5 1.500 8.500-.6v5C5.500-28.500 3-31.500 0-29.500z", R, 'stroke-width="1.400"'),
  );
const cheval = (x, y, k = 1) =>
  pose(
    x,
    y,
    k,
    t(
      "M-11 16C-13 5-9-5-1-10L0-16 4-10C9-8 13-2 15 4 14.500 7.500 11 8.500 8.500 6 6 5 4 5.500 3 5.500 3 9 6 12 7 16z",
      NEIGE,
    ) +
      t("M-11 16C-12 9-11 4-9-.5-4 3 0 5 3 5.500 3 9 6 12 7 16z", BLEU) +
      t("M-1-10C-7-9-12-2-12 6L-8 1C-8-2-5-6-1-10z", R) +
      '<circle cx="5.500" cy="-3" r="1.300" fill="' +
      E +
      '" stroke="none"/>' +
      l("M8.500 6L10-1.500 3-7", 1.5, "#a52f24"),
  );
const chapelle = (x, y, k = 1) =>
  pose(
    x,
    y,
    k,
    tour(-8, 0, 3.6, 17) +
      t("M-4.500 0V-11L4-19 12.500-11V0z", MUR) +
      t("M-6-10L4-20.500 14-10 11.500-8 4-15.500-3.500-8z", BLEU) +
      '<circle cx="4" cy="-8.500" r="2.600" fill="' +
      R +
      '"/>' +
      t("M1.500 0v-2.500a2.500 2.500 0 015 0V0z", E),
  );
const nef = (x, y, k = 1) =>
  pose(
    x,
    y,
    k,
    l("M0 5V-15", 2) +
      t("M-8-12C-3-14 3-14 8-12 9-7 9-3 8 1 3-1-3-1-8 1-9-3-9-7-8-12z", BLEU) +
      t("M0-13.500C3-13.500 6-13 8-12 9-7 9-3 8 1 5-.4 3-.6 0-.6z", R, 'stroke="none"') +
      l("M-8-12C-3-14 3-14 8-12 9-7 9-3 8 1 3-1-3-1-8 1-9-3-9-7-8-12z") +
      t("M-12 1C-7 4.500 7 4.500 12 1 11 7 8 10 5 10H-5C-8 10-11 7-12 1z", BOIS),
  );
const drapeau = (x, y, c = R, h = 17) =>
  l(`M${x} ${y}v-${h}`, 2) + g("m-flotte", t(`M${x} ${y - h}c4-3 7 2 12-1v8c-5 3-8-2-12 1z`, c));
const ACIER = "#d5d8d4",
  goutte = (x, y, k = 1) =>
    pose(
      x,
      y,
      k,
      t("M0-13C6-5 9-1 9 4A9 9 0 01-9 4C-9-1-6-5 0-13z", EAU) + l("M-4.500 4a4.500 4.500 0 003.500 4.500", 1.8, EAU2),
    ),
  croix = (x, y, r = 6) =>
    l(`M${x - r} ${y - r}l${2 * r} ${2 * r}M${x + r} ${y - r}l${-2 * r} ${2 * r}`, 7, E) +
    l(`M${x - r} ${y - r}l${2 * r} ${2 * r}M${x + r} ${y - r}l${-2 * r} ${2 * r}`, 4, "#d8462f"),
  fleche = (x, y, h) =>
    l(`M${x} ${y}V${y - h + 6}`, 7.4, E) +
    l(`M${x} ${y}V${y - h + 6}`, 4.2, O) +
    t(`M${x - 7} ${y - h + 8}L${x} ${y - h - 1}l7 9z`, O);
const buste = (x, y, k, c) =>
  pose(x, y, k, t("M-11 12C-11 2-6-1 0-1S11 2 11 12z", c) + `<circle cx="0" cy="-7" r="6.500" fill="#e9c39a"/>`);
const plus = (x, y) =>
    `<circle cx="${x}" cy="${y}" r="7.500" fill="${O}"/>` + l(`M${x - 4} ${y}h8M${x} ${y - 4}v8`, 2.4),
  profil = (d, c = HERBE) => FOND(PARCH) + t(d + "V48H0z", c) + l(d);
const porte = (ouverte) =>
  FOND(ouverte ? CIEL : PARCH) +
  (ouverte
    ? t("M12 44V22a12 12 0 0124 0v22z", "#e8efd9", 'stroke="none"') +
      t("M12 34q12-5 24 0v10H12z", HERBE, 'stroke="none"') +
      t("M22 33h4l7 12H15z", O, 'stroke="none"')
    : t("M12 44V22a12 12 0 0124 0v22z", "#4a2f1d", 'stroke="none"')) +
  g(
    ouverte ? "m-herse-haut" : "m-herse",
    ouverte
      ? l("M13 17h22M17 11v11M24 9v14M31 11v11", 2.4)
      : l("M17 13v31M24 10v34M31 13v31M12 23h24M12 31h24M12 39h24", 2.4, "#c9b48a"),
  ) +
  `<path fill-rule="evenodd" d="M4 46V20a20 18 0 0140 0v26zM12 46h24V22a12 12 0 00-24 0z" fill="${OMBRE}"/>` +
  l("M4 30h8M36 30h8M4 38h8M36 38h8M7 14l6 4M41 14l-6 4", 1.3) +
  ecu(24, 11, 0.72);

const maison = (x, y, k = 1, r = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})">${t("M-8 0V-10H8V0z", MUR) + t("M-10.500-9L0-18 10.500-9z", BLEU) + t("M-2.500 0v-5h5v5z", E)}</g>`;
export const ICONES = {
  lift:
    l("M5 41q19-5 38 0", 3, "#728a37") +
    maison(17, 29, 0.95) +
    l("M17 32.500v5", 2, "#8a6a48", 'stroke-dasharray="1.500 3.500"') +
    haut(36, 8, 25),
  lean: t("M3 42L45 20V44H3z", HERBE) + maison(22, 32.5, 1.05, -27.5),
  pitch: maison(24, 36, 1.15, 24) + l("M9 21A17 17 0 0133 8", 3.2, R) + t("M31 2.500l9 6-9.500 5z", R),
  roll: maison(24, 36, 1.15, -24) + l("M39 21A17 17 0 0015 8", 3.2, R) + t("M17 2.500L8 8.500l9.500 5z", R),
  hung:
    l("M5 42h38", 3, "#728a37") +
    maison(18, 29, 0.95) +
    l("M3 29.500h28", 2.6, R, 'stroke-dasharray="4 3"') +
    l("M32.500 21v-4.500a5 5 0 0110 0V21", 5.6, E) +
    l("M32.500 21v-4.500a5 5 0 0110 0V21", 2.4, ACIER) +
    t("M29.500 20.500h16v13h-16z", O) +
    l("M37.500 25.500v3.500", 2.8),
  standing:
    t("M9 44V28h30v16z", OMBRE) + l("M9 36h30M19 28v8M29 28v8M24 36v8M14 36v8M34 36v8", 1.3) + maison(24, 28, 1),
  grounded: t("M2 34q22-10 44-2v14H2z", HERBE) + maison(24, 32, 1.15),
  vary:
    t("M24 5L41 14V33L24 43 7 33V14z", MUR) +
    t("M24 24L41 14V33L24 43z", OMBRE) +
    l("M7 14l17 10 17-10M24 24v19") +
    [
      [24, 14.5],
      [13, 24],
      [18, 33],
      [30, 32],
      [35, 23.5],
    ]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.400" fill="${R}" stroke="none"/>`)
      .join(""),
  sx: t("M14 14h20v20H14z", MUR) + l("M3 24h8M37 24h8M7 19l-5 5 5 5M41 19l5 5-5 5", 3, R),
  sy: t("M14 14h20v20H14z", MUR) + l("M24 3v8M24 37v8M19 7l5-5 5 5M19 41l5 5 5-5", 3, R),
  sz:
    t("M10 18h18v18H10z", MUR) +
    t("M10 18l9-9h18l-9 9zM28 18l9-9v18l-9 9z", OMBRE) +
    l("M32 40L44 28M44 34v-6h-6", 3, R),
  // ---- tools
  look:
    FOND(CIEL) +
    SOL(30) +
    `<rect class="m-cadre" x="6.500" y="6.500" width="30" height="30" rx="2" fill="none" stroke="#a52f24" stroke-width="2.200" stroke-dasharray="4.500 3.500"/>` +
    chateau(20, 34, 0.68) +
    g("m-pointe", t("M23 19l19 10.500-8 2 4.500 8.500-5 2.500-4.500-8.700-6 5.700z", NEIGE, 'stroke-width="2.200"')),
  bulldoze:
    FOND(CIEL) +
    SOL(42, SABLE) +
    g(
      "m-laboure",
      t("M3 34V11h13l2 12h8v11z", O) +
        t("M6.500 14.500h7l1.300 8.500H6.500z", CIEL, 'stroke-width="1.600"') +
        `<rect x="1.500" y="32.500" width="26" height="12" rx="6" fill="#6b533b"/>` +
        [8, 14.5, 21].map((x) => `<circle cx="${x}" cy="38.500" r="3" fill="${O}" stroke-width="1.300"/>`).join("") +
        l("M25 31h7M25 36h7", 3) +
        t("M35 14C28 24 28 36 33 46h8C35 36 35 25 41 15z", "#7f8a90") +
        l("M34.500 19C30.500 26 30.500 35 34 43", 1.6, "#dfe4e4"),
    ) +
    g("m-eboule", sapin(45, 34, 20) + t("M38 46l2-9 5-4 5 4v9z", ROC) + l("M44 38l-2 6", 1.4)),
  everything:
    FOND(PARCH) +
    sapin(12, 30, 25) +
    pic(33, 28, 12, 21) +
    t("M0 34q12-6 24 0t24 0v14H0z", EAU) +
    chateau(24, 40, 0.55),
  sculpt:
    FOND(CIEL) +
    SOL(42, HERBE2) +
    g("m-monte", t("M-1 46C10 45 9 21 21 21S36 42 49 45V49H-1z", HERBE)) +
    g(
      "m-pointe",
      l("M43 4L27 24", 5.6, E) +
        l("M43 4L27 24", 2.8, "#b98350") +
        l("M38.500 1.500l7 5.500", 4) +
        t("M31 25L23 18.500C17 25 14 31 14.500 36.500 20 36 26 32 31 25z", ACIER) +
        l("M24.500 24.500L18.500 32", 1.4),
    ),
  ridge:
    FOND(CIEL) +
    SOL(39) +
    g("m-monte r2", pic(10, 41, 13, 25)) +
    g("m-monte r3", pic(39, 41, 12, 22)) +
    g("m-monte", pic(25, 43, 16, 37)),
  ramp:
    FOND(CIEL) +
    SOL(42) +
    t("M24 46V20h22v26z", ROC) +
    l("M31 26v7M39 24v9M35 36v8", 1.4) +
    t("M2 46L30 20h9L21 46z", SABLE) +
    chateau(38, 21, 0.5) +
    l("M12 43L31 24", 2.2, R, 'class="m-file" stroke-dasharray="4 3"'),
  land:
    FOND(EAU) +
    l("M4 33c0-8 6-12 11-12s9 5 8 11-6 11-11 11-8-4-8-10z", 1.8, "#fff3d6", 'stroke-dasharray="3.500 3"') +
    l("M18 14c3-6 9-9 15-8M29 2.500l5.500 3.500-4 5", 2.6, R) +
    g(
      "m-flotte",
      t("M22 26c0-9 7-14 13-14s11 6 10 14-7 14-13 14-10-6-10-14z", SABLE) +
        t("M25 26c0-7 5-11 10-11s8 5 7 11-5 11-10 11-7-5-7-11z", HERBE) +
        t("M28 28l4-8 3 5 2-3 4 6z", ROC),
    ),
  pass:
    FOND("#f4dc9a") +
    t("M12 30h24v18H12z", HERBE, 'stroke="none"') +
    t("M22 30h4l8 18H14z", SABLE) +
    l("M24 34v3M24 41v5", 2, "#8b6236") +
    g("m-gauche", t("M0 48V4l7-2 5 9 2 9 6 9-3 8 1 12z", ROC) + l("M7 8l3 12-5 10 6 12", 1.4)) +
    g("m-droite", t("M48 48V2l-8 1-4 9-2 9-6 8 3 8 0 11z", ROC) + l("M41 9l-3 11 5 11-5 12", 1.4)),
  river:
    FOND(CIEL) +
    SOL(18) +
    pic(11, 20, 12, 17) +
    pic(37, 20, 13, 18) +
    g(
      "m-loin",
      t("M22 17C20 23 35 23 32 29S6 35 6 49H33C32 41 45 38 44 29S28 23 27 17z", EAU) +
        l(
          "M27 22c4 3 12 4 10 9M15 42c1-4 6-6 10-7.500M25 46c0-4 4-7 9-9",
          2,
          EAU2,
          'class="m-coule" stroke-dasharray="7 6"',
        ),
    ),
  greatroad:
    FOND(CIEL) +
    SOL(15) +
    chateau(24, 16, 0.42) +
    t("M17 15h14l17 34H0z", SABLE) +
    l("M17 15L0 49M31 15l17 34", 3) +
    g("m-roule", l("M20.500 18L10 49M22.800 18L18 49M25.200 18L30 49M27.500 18L38 49", 2, "#a67c4a")),
  footpath:
    FOND(CIEL) +
    SOL(17) +
    chateau(27, 20, 0.62) +
    g(
      "m-roule",
      ...[
        [17, 44, 1],
        [26, 39, 1],
        [19, 34, 0.82],
        [27, 30, 0.82],
        [23, 25.5, 0.66],
      ].map(([x, y, k]) =>
        pose(
          x,
          y,
          k,
          t("M-2.600 3C-3.600-1-2-5 .4-5S3.400-1 2.400 3z", "#6d4526", 'stroke="none"') +
            `<ellipse cx="0" cy="5" rx="2" ry="1.700" fill="#6d4526" stroke="none"/>`,
        ),
      ),
    ),
  path:
    FOND(CIEL) +
    SOL(17) +
    feuillu(8, 27, 7) +
    feuillu(41, 29, 7) +
    g("m-roule", l("M23 18C18 25 29 29 22 36S10 44 11 49M27 18C24 25 38 30 32 37S26 44 28 49", 3, "#a67c4a")) +
    l("M21 43l2-3M39 42l3-3M4 44l2-2", 1.6, HERBE2),
  smoothroad:
    FOND(HERBE) +
    g("m-efface", l("M3 30L12 13 18 27 27 9 33 23 46 7", 5, "#e9d7ac", 'stroke-dasharray="4 3"')) +
    l("M1 42C18 41 30 34 49 22", 11, E) +
    l("M1 42C18 41 30 34 49 22", 8, "#e3c48a") +
    l("M4 41.500C19 40.500 30 34 47 23.500", 1.8, "#8b6236", 'stroke-dasharray="5 4"'),
  road:
    FOND(CIEL) +
    SOL(17) +
    chateau(17, 18, 0.4) +
    t("M15 18h5l17 30H2z", SABLE) +
    l("M18 20v3M18.500 26v4M19 33v5M19.500 42v6", 2.4, "#8b6236", 'class="m-roule"') +
    g("m-pousse", l("M38 42V20", 3, "#5b3a1e") + t("M27 10h13l6 5.500-6 5.500H27z", BOIS) + l("M31 15.500h8", 1.6)),
  forest:
    FOND(CIEL) +
    SOL(36) +
    g("m-pousse r2", sapin(9, 43, 36)) +
    g("m-pousse r3", sapin(40, 43, 38)) +
    g("m-pousse", feuillu(24, 46, 15.5)),
  rock:
    FOND(CIEL) +
    SOL(38) +
    t("M6 44L11 24 24 12 37 20 43 44z", ROC) +
    t("M24 12L37 20 43 44H28L30 26z", ROC2, 'stroke="none"') +
    l("M11 24l12 5 7-3M23 29l-2 15M6 44L11 24 24 12 37 20 43 44z"),
  etages:
    FOND(CIEL) +
    t("M0 48V40L14 27 25 7 36 23 48 33V48z", ROC) +
    t("M25 7L36 23 48 33V48H30L25 29z", ROC2, 'stroke="none"') +
    t("M0 36C8 27 14 32 20 28s10 4 15 0 9 2 14 3V48H0z", "#a58d62", 'stroke-width="1.200"') +
    t("M0 41C9 33 15 38 23 34s14 4 25 1V48H0z", "#d6b75a", 'stroke-width="1.200"') +
    t("M0 45C10 38 18 43 27 40s13 2 21 0V48H0z", HERBE) +
    l("M0 40L14 27 25 7l11 16 12 10") +
    `<path class="m-eclair" d="M39 2l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="${O}" stroke-width="1.400"/>`,
  tint:
    FOND(HERBE) +
    g(
      "m-peint",
      t("M6 30c0-8 9-14 19-13s18 6 17 14-9 12-19 12S6 38 6 30z", HERBE2, 'stroke-width="1.200"') +
        t("M13 30c0-4 5-7 11-6s11 3 10 7-5 6-11 6-10-3-10-7z", ARBRE2, 'stroke="none" opacity=".7"'),
    ) +
    t("M37 3l5 5-9 9-5-5z", BOIS) +
    t("M26 10l9 9-3 3-9-9z", O) +
    t("M22 14l9 9c-3 5-9 7-15 6 4-4 2-10 6-15z", NEIGE),
  rules:
    FOND(PARCH) +
    t("M12 4l10 6v11l-10 6-10-6V10z", HERBE) +
    t("M34 8l10 6v11l-10 6-10-6V14z", NEIGE) +
    t("M23 23l10 6v11l-10 6-10-6V29z", SABLE) +
    g(
      "m-pousse",
      l("M12 24V10M12 14l-4 3M12 14l4 3M12 19l-4 3M12 19l4 3", 1.8, "#3f5c25") +
        l("M34 13v13M28.500 16l11 7M39.500 16l-11 7", 1.8, "#5b7ba9") +
        `<circle cx="23" cy="34.500" r="4.200" fill="${O}"/>`,
    ),
  marks:
    FOND(HERBE) +
    t("M0 34C12 26 20 30 28 24S42 14 48 12v9C40 24 34 30 27 33S10 38 0 44z", SABLE) +
    g(
      "m-peint",
      t("M8 17c3-6 12-7 16-3s2 10-4 11-14-2-12-8z", "#6d4a2b", 'stroke-width="1.200"') +
        t("M29 38c2-4 9-5 13-2s1 8-4 8-11-2-9-6z", "#6d4a2b", 'stroke-width="1.200"') +
        t(
          "M13 17a1.800 1.400 0 103.600 0 1.800 1.400 0 10-3.600 0zM18 21a1.500 1.200 0 103 0 1.500 1.200 0 10-3 0zM34 40a1.500 1.200 0 103 0 1.500 1.200 0 10-3 0z",
          ROC,
          'stroke-width=".900"',
        ),
    ),
  guard:
    FOND(HERBE2) +
    g(
      "m-pousse",
      t("M24 5l15 5v13c0 10-7 16-15 20C16 39 9 33 9 23V10z", NEIGE) +
        t("M24 5l15 5v13c0 10-7 16-15 20z", OMBRE, 'stroke="none"') +
        l("M24 5l15 5v13c0 10-7 16-15 20C16 39 9 33 9 23V10z") +
        l("M16.500 23l6 6 10-12", 3.2, "#3f5c25"),
    ),
  scene:
    FOND(HERBE) +
    t("M0 34Q12 29 24 33T48 31V48H0z", HERBE2, 'stroke="none"') +
    g("m-tombe", t("M5 31V22l8-7 8 7v9z", MUR) + t("M3 23L13 13l10 10-3 1-7-7-7 7z", R)) +
    t("M27 41V34l6-5 6 5v7z", MUR, 'stroke-width="1.500"') +
    t("M25 35l8-8 8 8-3 .500-5-5-5 5z", BOIS, 'stroke-width="1.500"') +
    l("M5 40h15M8 37v6M13 37v6M18 37v6", 1.7, "#5b3a1e") +
    t("M38 24a6 6 0 01-3-9 7 7 0 0111 0 6 6 0 01-3 9z", ARBRE) +
    l("M40.500 30v-7", 2.2, "#5b3a1e"),
  biome:
    FOND(CIEL) +
    t("M0 48V30L9 13l6 9 5-7 9 16-6 17z", ROC) +
    t("M9 13l6 9-3 3-3-3-4 4z", NEIGE, 'stroke-width="1"') +
    t("M20 15l5 9-4 1-4-4z", NEIGE, 'stroke-width="1"') +
    t("M20 48c4-10 14-15 28-14v14z", "#c06a42") +
    g(
      "m-tombe",
      l("M35 38c1-7 1-11 0-16", 2.8, "#6b4323") +
        t(
          "M35 22c-6-5-10-3-12 1 5-2 8-1 12-1zM35 22c6-5 10-3 12 1-5-2-8-1-12-1zM35 22c-1-6-5-8-9-7 4 1 7 3 9 7zM35 22c1-6 5-8 9-7-4 1-7 3-9 7z",
          ARBRE,
          'stroke-width=".900"',
        ),
    ),
  snowfall:
    FOND(CIEL) +
    pic(16, 40, 17, 30) +
    t("M0 38C9 30 19 34 27 36s14-4 21-2V48H0z", NEIGE) +
    g(
      "m-tombe",
      l("M36 5v14M30 8.500l12 7M42 8.500l-12 7", 2, "#5b7ba9") +
        `<circle cx="27" cy="24" r="1.900" fill="${NEIGE}" stroke-width="1"/><circle cx="41" cy="27" r="1.900" fill="${NEIGE}" stroke-width="1"/><circle cx="8" cy="9" r="1.900" fill="${NEIGE}" stroke-width="1"/>`,
    ),
  melt:
    FOND(CIEL) +
    SOL(34) +
    t("M6 40c4-7 9-6 13-8s9-1 12 2 8 2 11 6-3 5-9 5H14c-6 0-10-1-8-5z", NEIGE) +
    g(
      "m-pousse",
      `<circle cx="24" cy="15" r="7" fill="${O}"/>` +
        l(
          "M24 3v3M24 24v4M12 15h3M33 15h3M15.500 6.500l2 2M32.500 6.500l-2 2M15.500 23.500l2-2M32.500 23.500l-2-2",
          1.8,
        ),
    ),
  losses:
    FOND(PARCH) +
    SOL(39) +
    g(
      "m-pousse",
      t("M24 7c-9 0-14 6-14 13 0 5 2 8 5 10v6h18v-6c3-2 5-5 5-10 0-7-5-13-14-13z", NEIGE) +
        t(
          "M15 21a4 4 0 108 0 4 4 0 10-8 0zM25 21a4 4 0 108 0 4 4 0 10-8 0zM24 26l2 4h-4z",
          "#3b2414",
          'stroke="none"',
        ) +
        l("M20 32v4M24 32v4M28 32v4", 1.5),
    ),
  corruption:
    FOND(ROC2) +
    t("M0 40C10 34 18 41 27 37s13 2 21-1V48H0z", ARBRE2) +
    g(
      "m-pousse",
      l(
        "M24 44C24 34 14 34 13 25S20 14 14 7M24 38c2-7 10-7 11-14s-5-9 0-16M13 25c-5 0-7-3-8-7M35 24c4 1 7-1 8-5",
        3.2,
        "#7b3f86",
      ) +
        `<circle cx="14" cy="7" r="3" fill="#a55bb0"/><circle cx="35" cy="8" r="3" fill="#a55bb0"/><circle cx="5" cy="17" r="2.400" fill="#a55bb0"/><circle cx="43" cy="18" r="2.400" fill="#a55bb0"/>`,
    ),
  battle:
    FOND(CIEL) +
    SOL(36) +
    g(
      "m-pousse",
      l("M9 41L35 9M39 41L13 9", 4.6, E) +
        l("M9 41L35 9M39 41L13 9", 2.4, "#e9e4d4") +
        l("M8 31l9 8M40 31l-9 8", 3.2, "#8b6236") +
        `<circle cx="7.500" cy="42.500" r="2.600" fill="${O}"/><circle cx="40.500" cy="42.500" r="2.600" fill="${O}"/>`,
    ),
  clair:
    FOND(HERBE2) +
    g("m-peint", t("M5 31c0-9 9-15 19-14s19 6 18 15-9 12-19 12S5 40 5 31z", "#d9d391", 'stroke-width="1.200"')) +
    `<circle cx="24" cy="15" r="6" fill="${O}"/>` +
    l("M24 3v3M24 24v3M12 15h3M33 15h3M15.500 6.500l2 2M32.500 6.500l-2 2M15.500 23.500l2-2M32.500 23.500l-2-2", 1.8),
  sombre:
    FOND(HERBE) +
    g("m-peint", t("M5 31c0-9 9-15 19-14s19 6 18 15-9 12-19 12S5 40 5 31z", ARBRE2, 'stroke-width="1.200"')) +
    t("M28 5a10 10 0 102 17A8.500 8.500 0 0128 5z", NEIGE),
  fondu:
    FOND(ROC) +
    t("M0 0H20C15 5 25 9 20 14s6 8 1 13 6 8 0 13 3 5 1 8H0z", HERBE) +
    g(
      "m-peint",
      t(
        "M25 9a3 3 0 106 0 3 3 0 10-6 0zM29 25a2.500 2.500 0 105 0 2.500 2.500 0 10-5 0zM25 40a3 3 0 106 0 3 3 0 10-6 0zM36 15a1.800 1.800 0 103.600 0 1.800 1.800 0 10-3.600 0zM37 35a1.800 1.800 0 103.600 0 1.800 1.800 0 10-3.600 0z",
        HERBE,
        'stroke-width="1.200"',
      ) +
        t(
          "M10 8a2.800 2.800 0 105.600 0 2.800 2.800 0 10-5.600 0zM8 21a2 2 0 104 0 2 2 0 10-4 0zM9 36a3 3 0 106 0 3 3 0 10-6 0z",
          ROC,
          'stroke-width="1.200"',
        ),
    ),
  ground:
    FOND(PARCH) +
    t("M0 28C10 20 18 34 31 26l13 9c-6 10-27 13-44 13z", HERBE) +
    l("M3 45C12 42 24 43 34 41M2 39C10 36 16 38 22 38", 1.6, HERBE2) +
    t("M0 40c8-3 13 2 20 0s9 1 12-1l-2 9H0z", "#a5824f", 'stroke-width="1.200"') +
    fleur(8, 33, 3.6, NEIGE) +
    g(
      "m-peint",
      t("M44 2l3 3-14 17-6-6z", BOIS) +
        t("M27 16l6 6-3 3-6-6z", O) +
        t("M24 19l6 6c0 7-7 8-13 6 4-2 2-8 7-12z", HERBE2),
    ),
  town: FOND(CIEL) + SOL(35) + g("m-tombe", chateau(24, 45, 1.06)),
  place: FOND(CIEL) + SOL(34) + t("M2 44l3-8 6-4 6 3 3 9z", ROC) + g("m-tombe", chapelle(30, 43, 0.98)) + plus(11, 12),
  terrain:
    FOND("#c4402f") +
    t("M24-1h26v50H24z", HERBE, 'stroke="none"') +
    l("M24 0v48", 3) +
    l("M6.500 18l11 12M17.500 18l-11 12", 7.5, E) +
    l("M6.500 18l11 12M17.500 18l-11 12", 4.2, NEIGE) +
    g("m-haut", fleche(36, 40, 31)),
  coast:
    FOND(EAU) +
    t("M0 0H48V20C40 22 34 18 27 24 19 31 9 28 0 36z", "#7da35a") +
    t("M27 24C34 18 40 22 48 20V29C41 31 36 27 30 32 21 40 10 37 0 45V36C9 28 19 31 27 24z", SABLE) +
    g(
      "m-pousse",
      t(
        "M24 3V17M18.500 12.500L24 18.500 29.500 12.500",
        "none",
        'stroke-width="3.600" stroke="' +
          R +
          '" stroke-linecap="round" stroke-linejoin="round" transform="rotate(180 24 11)"',
      ),
    ) +
    l("M30 41q3-2.500 6 0t6 0", 1.8, EAU2),
  harbour:
    FOND(CIEL) +
    t("M0 36q6-4 12 0t12 0 12 0 12 0V48H0z", EAU, 'stroke="none"') +
    g("m-tombe", nef(29, 31, 1.12)) +
    t("M0 30H17V36H14V44H10V36H6V44H2V36H0z", BOIS) +
    maison(7, 30, 0.72) +
    l("M20 42q3-2.500 6 0t6 0 6 0", 1.8, EAU2),
  capital:
    FOND(CIEL) +
    SOL(37) +
    chateau(24, 47, 0.92) +
    g("m-tombe", t("M12 15L10 3l7 5 7-7 7 7 7-5-2 12z", O) + t("M12 15h24v3.500H12z", R)),
  region:
    FOND(PARCH) +
    t("M0 0h22l-4 12-9 5-9 12zM48 20l-12 7-3 11 6 10h9z", HERBE, 'stroke="none"') +
    l("M34 0c-5 9 5 14-2 22S13 34 16 48", 3, EAU) +
    g(
      "m-pousse",
      l("M30 29L43 43", 8.4, E) +
        l("M31 30L43 43", 5, "#b98350") +
        `<circle cx="20" cy="19" r="14.500" fill="${CIEL}" stroke-width="5.600"/><circle cx="20" cy="19" r="14.500" fill="none" stroke="${PLAT[O]}" stroke-width="2.600"/>` +
        t("M7.600 22.500Q20 18 32.400 22.500A13 13 0 017.600 22.500z", HERBE, 'stroke="none"') +
        chateau(20, 29, 0.56),
    ),
  army:
    FOND(CIEL) +
    SOL(36) +
    ["M6 40L40 5", "M42 40L8 5"].map((d) => l(d, 6.2, E) + l(d, 3.2, ACIER)).join("") +
    l("M4.500 32l9 8.500M43.500 32l-9 8.500", 4, "#a8741c") +
    g(
      "m-pousse",
      t("M24 11C20 6 24 1 31 2c5 0 8 3 8 8-4-3-8-3-11 1z", R) +
        t("M13 21C13 12 18 9 24 9s11 3 11 12V34c0 6-6 9-11 9s-11-3-11-9z", ACIER) +
        t("M24 9c6 0 11 3 11 12V34c0 6-6 9-11 9z", "#a9afae", 'stroke="none"') +
        l("M13 21C13 12 18 9 24 9s11 3 11 12V34c0 6-6 9-11 9s-11-3-11-9z") +
        l("M15.500 23h17", 4.2) +
        l("M24 11v31", 2.6, O) +
        l("M19 31v5M29 31v5", 1.7),
    ),
  start: FOND(CIEL) + SOL(32) + chateau(14, 36, 0.62) + drapeau(31, 42, R, 30),
  invasion:
    FOND("#d9b98a") +
    SOL(38, SABLE) +
    g("m-avance", t("M2 21h12v-7l12 11-12 11v-7H2z", R)) +
    drapeau(31, 21, E, 17) +
    t("M28 22h17v3H28zM28 41h17v3H28z", BOIS) +
    t("M30 25h13c0 5-4.500 6-4.500 8s4.500 3 4.500 8H30c0-5 4.500-6 4.500-8S30 30 30 25z", "#e9f1ec") +
    t("M31 40.500c1-3 4-4 5.500-5 1.500 1 4.500 2 5.500 5z", O, 'stroke-width="1"'),
  mesure:
    FOND(PARCH) +
    t("M0 0h14l-4 9-10 4zM48 37l-12 3-3 8h15z", HERBE, 'stroke="none"') +
    l("M7 42C2 33 14 32 12 24S16 11 24 10", 3, R, 'class="m-file" stroke-dasharray="5 4"') +
    `<circle cx="7" cy="42" r="3" fill="${R}"/>` +
    g(
      "m-loin",
      t("M22 17h20v3.500H22zM22 40h20v3.500H22z", BOIS) +
        t("M24 20.500h16c0 6-6 7.500-6 9.750S40 34 40 40H24c0-6 6-7.500 6-9.750S24 26.500 24 20.500z", "#e9f1ec") +
        t("M27 24.500h10c-1 3-5 3.500-5 6-0-2.500-4-3-5-6zM25 40c1-4 5-5 7-6 2 1 6 2 7 6z", O, 'stroke-width="1"'),
    ) +
    drapeau(25, 14, R, 12),
  // ---- views : the same castle, from far to near
  far: FOND(CIEL) + pic(9, 27, 9, 13) + pic(39, 27, 10, 17) + SOL(27) + g("m-loin", chateau(24, 36, 0.42)),
  game: FOND(CIEL) + pic(41, 27, 11, 17) + SOL(29) + g("m-loin", chateau(22, 41, 0.86)),
  near: FOND(CIEL) + SOL(42) + g("m-loin", chateau(24, 52, 1.6)),
  whole:
    FOND("#7b5a38") +
    t("M6 8h36v32H6z", PARCH) +
    g(
      "m-loin",
      t("M11 14c6-3 11 2 17-1s9 1 9 7-4 6-3 11-9 3-14 3-9 0-9-8z", HERBE) +
        l("M16 17c4 6 9 4 11 15", 2, EAU) +
        t("M27 23l3-6 4 6z", ROC),
    ) +
    t("M3 4h42v6H3zM3 38h42v6H3z", BOIS),
  // ---- layers
  noms:
    FOND(CIEL) +
    SOL(38) +
    chateau(24, 46, 0.66) +
    g(
      "m-tombe",
      t("M3 5h42v15H27l-3 5-3-5H3z", NEIGE) +
        `<text x="24" y="17" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="12.500" fill="${E}" stroke="none">Abc</text>`,
    ),
  jeu:
    FOND(HERBE) +
    t("M0 0h27l-9 17 4 13L0 40z", "#c4402f") +
    l("M5 6l9 9M14 6l-9 9M4 23l7 7M11 23l-7 7", 2.4, NEIGE) +
    l("M31 48C28 38 40 34 36 25", 6, O) +
    drapeau(34, 27, BLEU, 19),
  relief:
    FOND(PARCH) +
    g(
      "m-ronds",
      ...[
        ["M2 30C-1 14 9 3 21 7c5 2 6 5 11 4 9-1 15 8 14 18S38 45 25 43 4 42 2 30z", "#d9cf9a"],
        ["M7 29C5 17 12 9 20 12c5 2 6 6 11 5 7-1 11 5 10 12s-7 11-16 9S9 38 7 29z", "#bdb468"],
        ["M12 27c-1-7 3-12 8-10s4 7 3 11-3 7-6 6-4-3-5-7zM28 28c0-4 3-6 6-5s4 4 2 7-4 4-6 3-2-3-2-5z", "#a4834b"],
      ].map((q) => t(q[0], q[1], 'stroke-width="1.700"')),
    ),
  arbres: FOND(CIEL) + SOL(38) + g("m-pousse r2", sapin(34, 44, 37)) + g("m-pousse", feuillu(16, 45, 14)),
  // ---- actions
  annule: g("m-recule", l("M13 17h16a11 11 0 010 22H18", 5) + t("M17 6v22L4 17z", E)),
  refait: g("m-avance", l("M35 17H19a11 11 0 000 22h11", 5) + t("M31 6v22l13-11z", E)),
  compare:
    `<path d="M3 7h21v34H3z" fill="#d9c59a"/><path d="M24 7h21v34H24z" fill="${CIEL}"/>` +
    t("M3 32h21v9H3z", "#b59a66") +
    t("M24 32h21v9H24z", HERBE) +
    pic(35, 36, 9, 21) +
    g(
      "m-glisse",
      l("M24 2v44", 3) + `<circle cx="24" cy="25" r="7" fill="${R}"/>` + l("M22 22l-3 3 3 3M26 22l3 3-3 3", 1.8, NEIGE),
    ),
  image:
    t("M7 3h34v32H7z", O) +
    t("M11 7h26v24H11z", CIEL) +
    t("M11 24h26v7H11z", HERBE, 'stroke="none"') +
    chateau(24, 30, 0.6) +
    g("m-bas", bas(24, 47, 15)),
  rendu:
    l("M12 46l6-14M36 46l-6-14M24 34v12", 3, "#7a4f2c") +
    t("M5 5h38v29H5z", "#b98a3e") +
    t("M9 9h30v21H9z", CIEL) +
    t("M9 24h30v6H9z", HERBE) +
    pic(31, 29, 8, 14) +
    chateau(18, 30, 0.58) +
    `<path class="m-eclair" d="M40 0l1.800 5 5 1.800-5 1.800-1.800 5-1.800-5-5-1.800 5-1.800z" fill="${NEIGE}"/>`,
  plein: g("m-ecarte", l("M5 17V5h12M31 5h12v12M43 31v12H31M17 43H5V31", 4.5)) + t("M15 15h18v18H15z", EAU),
  aide: `<circle cx="24" cy="24" r="20" fill="${BLEU}"/>` + l("M17 19a7 7 0 1111 6c-3 2-4 3-4 6M24 37v.5", 4.5, NEIGE),
  // ---- sheets
  chronique:
    t("M4 9c8-4 15-2 20 2 5-4 12-6 20-2v32c-8-4-15-2-20 2-5-4-12-6-20-2z", NEIGE) +
    l("M24 11v32", 1.6) +
    t("M8 13.500q5-1.500 10 0v11q-5-1.500-10 0z", R, 'stroke-width="1.200"') +
    l("M10.500 22.500L13 15l2.500 7.500M11.500 20h3", 1.5, "#ffe08a") +
    l("M9 31c4-1 7-1 10 1M9 36.500c4-1 7-1 10 1", 1.8, ROC2) +
    g(
      "m-ecrit",
      t("M46 1C34 3 29 14 28 27l3 1C41 24 45 14 46 1z", R) + l("M43 6L28 32", 1.6, NEIGE) + l("M28.500 27L26 35", 2),
    ),
  alertes: g("m-cloche", t("M24 4L46 43H2z", O, 'stroke-width="2.600"') + l("M24 17v13M24 36.500v.5", 5)),
  marches:
    SOL(37) +
    chateau(10, 43, 0.62) +
    chateau(38, 43, 0.62) +
    l("M10 20C15 5 33 5 38 18", 3, R, 'class="m-file" stroke-dasharray="5 4"') +
    t("M33 14l6 7 5-8z", R),
  // ---- what a tool can do
  raise: profil("M0 36C10 36 14 20 24 20s14 16 24 16", HERBE) + g("m-haut", haut(24, 7, 12)),
  lower: profil("M0 24c10 0 12 16 24 16s14-16 24-16", HERBE) + g("m-bas", bas(24, 33, 19)),
  smooth:
    profil("M0 34C12 34 14 22 24 22s14 12 24 12", HERBE) +
    g("m-efface", l("M2 26l7-10 5 8 8-16 6 13 6-9 5 9 7-4", 2, R, 'stroke-dasharray="3 3"')),
  level:
    profil("M0 40l7-3 5-13h24l5 13 7 3", HERBE) +
    g("m-efface", l("M12 23C16 21 18 8 24 8s8 13 12 15", 2, R, 'stroke-dasharray="3 3"')) +
    l("M12 24h24", 3.6, O),
  roughen: FOND(PARCH) + g("m-monte", t("M-2 38l8-9 5 5 7-19 6 13 6-9 6 14 5-7 9 12V50H-2z", ROC)),
  plant: FOND(CIEL) + SOL(36) + g("m-pousse", feuillu(21, 44, 15)) + plus(39, 11),
  change:
    FOND(CIEL) +
    SOL(37) +
    g("m-pousse r2", feuillu(15, 45, 13)) +
    g("m-pousse", sapin(35, 45, 32)) +
    l("M10 11h16M21 6l6 5-6 5", 2.6),
  clear:
    FOND(CIEL) +
    SOL(34) +
    t("M8 43l2-9h15l2 9z", "#b98a5b") +
    `<ellipse cx="17.500" cy="34" rx="7.500" ry="3.200" fill="${SABLE}"/>` +
    g("m-hache", l("M20 29L42 7", 3.4, "#7a4f2c") + t("M31 4c7-3 14 3 13 12-4-2-6-2-9 1l-7-8c3-2 4-3 3-5z", "#cfd2cf")),
  lowland: FOND(CIEL) + SOL(38) + g("m-pousse", feuillu(24, 45, 18)),
  mountain: FOND(CIEL) + SOL(38, ROC) + g("m-pousse r2", sapin(15, 43, 32)) + g("m-pousse", sapin(33, 45, 40)),
  snow:
    FOND("#b9cfd8") +
    SOL(37, NEIGE) +
    g("m-pousse r2", sapin(15, 43, 32, NEIGE)) +
    g("m-pousse", sapin(33, 45, 40, NEIGE)),
  shrubs:
    FOND(CIEL) +
    SOL(30) +
    g("m-pousse", t("M4 40a7 7 0 015-11 8 8 0 0114 0 7 7 0 014 11z", ARBRE)) +
    g("m-pousse r2", t("M24 45a6 6 0 013-9 8 8 0 0114 0 6 6 0 013 9z", ARBRE)),
  block: porte(false),
  open: porte(true),
  auto:
    FOND(HERBE) +
    t("M-1 21L49 7V42L-1 28z", EAU) +
    l("M20 24h7M30 34h8M36 17h8", 2, EAU2) +
    g("m-haut", fleche(10, 40, 33)) +
    croix(36, 25, 5.5),
  yes:
    FOND(HERBE) +
    t("M-1 13h50v20H-1z", EAU) +
    l("M4 19h7M5 28h7M35 19h8M34 28h8", 2, EAU2) +
    g("m-haut", fleche(24, 46, 39)),
  no:
    FOND(HERBE) +
    t("M-1 9h50v19H-1z", EAU) +
    l("M4 15h7M38 22h7M7 23h5M36 13h6", 2, EAU2) +
    g("m-haut", fleche(24, 47, 14)) +
    croix(24, 18.5, 6),
  // ---- dials
  radius:
    `<circle cx="24" cy="24" r="19" fill="#ead7a6" stroke-dasharray="5 4"/>` +
    l("M24 24h17", 3.4, R) +
    `<circle cx="24" cy="24" r="4" fill="${R}"/>`,
  angle: t("M5 40H43L43 14z", HERBE) + l("M5 40H43", 2.4) + l("M5 40L43 14", 2.8, R) + l("M22 40q0-7-4-9", 2.4, R),
  strength: t("M5 41h9V29H5zM19 41h9V19h-9z", O) + t("M33 41h10V6H33z", R),
  height: pic(29, 42, 17, 32) + l("M7 42V10M3 15l4-6 4 6M3 37l4 6 4-6", 3, R),
  width: t("M8 14h32v14H8z", SABLE) + l("M5 38h38M11 33l-6 5 6 5M37 33l6 5-6 5", 3, R),
  depth:
    t("M3 10h7c5 0 5 32 14 32s9-32 14-32h7v36H3z", SABLE) +
    t("M9 14c4 6 5 26 15 26s11-20 15-26z", EAU) +
    l("M24 9v24M18 28l6 7 6-7", 3.2, R),
  rise: t("M3 42L45 14v28z", HERBE) + l("M7 30L33 13M25 11l9 1-3 9", 3, R),
  density: sapin(9, 44, 20) + sapin(24, 44, 34) + sapin(39, 44, 20) + sapin(16, 46, 22) + sapin(32, 46, 22),
  yaw: l("M40 24a16 16 0 11-5-11.500", 4, R) + t("M30 14l13 2-3-13z", R) + t("M18 32V21l6-6 6 6v11z", MUR),
  scale: t("M4 44V30h14v14z", O) + t("M21 44V12h23v32z", MUR) + l("M8 24L21 7M13 6l9 0-1 9", 2.6, R),
  name: t("M46 1C30 4 21 17 18 34l4 1C35 30 44 16 46 1z", BLEU) + l("M41 8L15 43", 2) + l("M4 45h22", 3),
};
Object.assign(ICONES, {
  light:
    FOND(CIEL) +
    g(
      "m-loin",
      l("M24 3v5M9 9l3.500 3.500M39 9l-3.500 3.500M4 23h5M44 23h-5", 3, "#c98f22") +
        `<circle cx="24" cy="22" r="9.500" fill="${O}" stroke="${E}" stroke-width="2"/>`,
    ) +
    SOL(33) +
    t("M0 48V37c10-6 17-5 26 0s15 3 22-1v12z", HERBE2),
  claim:
    FOND(PARCH) +
    t("M0 0H27L22 13 29 24 23 35 27 48H0z", HERBE, 'stroke="none"') +
    t("M29 24L48 19V48H27L23 35z", "#c98f6a", 'stroke="none"') +
    g("m-loin", l("M27 0L22 13 29 24 23 35 27 48M29 24L48 19", 3.2, R, 'stroke-dasharray="6 3.500"')) +
    g("m-pousse", ecu(13, 23, 1.02)),
  regions:
    FOND(PARCH) +
    t("M0 0H27L22 13 29 24 23 35 27 48H0z", HERBE, 'stroke="none"') +
    t("M27 0H48V19L29 24 22 13z", EAU, 'stroke="none"') +
    t("M29 24L48 19V48H27L23 35z", "#c98f6a", 'stroke="none"') +
    l("M27 0L22 13 29 24 23 35 27 48M29 24L48 19", 3.2, R),
  province:
    FOND(PARCH) +
    t("M5 8L17 4l14 6 12-5V38l-12 5-14-6-12 5z", "#d99b6f", 'stroke="none"') +
    t("M5 8L17 4l3 15-6 9-9-2z", HERBE, 'stroke="none"') +
    t("M20 19L17 4l14 6 12-5V22l-13 2z", "#e6c15b", 'stroke="none"') +
    l("M5 26l9 2 6-9 10 5 13-2M17 4l3 15M14 28l3 9", 1.9, R, 'stroke-dasharray="4 3"') +
    l("M5 8L17 4l14 6 12-5V38l-12 5-14-6-12 5z", 3.6) +
    chateau(27, 37, 0.56),
  dress:
    FOND(CIEL) +
    SOL(24) +
    t("M0 30Q24 22 48 28V48H0z", "#e3b64a") +
    l("M2 48L14 28M14 48L21 27M27 48L29 27", 1.8, "#a8761f") +
    g(
      "m-pousse",
      l("M10 47V22", 2.4, "#7a5a1c") +
        t("M10 5q6 6 0 17-6-11 0-17zM5 16q6 3 5 12-7-3-5-12zM15 16q-6 3-5 12 7-3 5-12z", O),
    ) +
    g("m-pousse r2", l("M26 47V27", 2.2, "#4b6a2c") + fleur(26, 19, 8.5, R)) +
    t("M31 48l2-10 6-5 7 3 2 12z", ROC) +
    l("M34 38l6 2 5-3M40 40l-1 8", 1.4),
  fields:
    FOND(CIEL) +
    SOL(16) +
    t("M0 20L48 16V48H0z", "#e3b64a") +
    t("M0 34L22 30 26 48H0z", HERBE2) +
    l("M26 18L30 48M33 18L41 48M40 17L48 40M3 22L18 19M2 28L20 25", 2, "#a8761f") +
    l("M4 38l18-3M5 43l18-3", 2.2, HERBE) +
    g("m-pousse", l("M34 44V30", 2, "#7a5a1c") + t("M34 18q6 6 0 15-6-9 0-15z", O)),
  rocks:
    FOND(CIEL) +
    SOL(33) +
    g(
      "m-tombe",
      t("M14 29L17 15 26 10 34 15 36 30z", ROC) +
        t("M26 10l8 5 2 15H27l1-12z", ROC2, 'stroke="none"') +
        l("M17 15l8 4 9-4M25 19l1 9M14 29L17 15l9-5 8 5 2 15z"),
    ) +
    t("M2 45L4 32l9-5 10 5 2 13z", ROC) +
    l("M4 32l8 3 11-3M12 35v9", 1.6) +
    t("M22 46l3-11 9-5 10 5 2 11z", ROC2) +
    l("M25 35l9 3 10-3M34 38l-1 8", 1.6),
  flowers:
    FOND(CIEL) +
    SOL(36) +
    g(
      "m-pousse",
      l("M24 45V22M12 45V31M37 45V29", 2.2, "#4b6a2c") +
        t("M24 38q-8-1-8-8 7 1 8 8zM24 34q7-1 8-7-7 0-8 7z", ARBRE) +
        fleur(24, 15, 10, R) +
        fleur(11, 28, 6.5, NEIGE) +
        fleur(38, 26, 7, O),
    ),
  water:
    FOND(HERBE) +
    t("M5 27C4 17 14 13 23 15S43 14 44 25 37 41 25 41 6 38 5 27z", SABLE) +
    t("M9 27C9 20 16 18 24 19S40 19 40 26 34 37 25 37 10 35 9 27z", EAU) +
    l("M15 26q3-3 6 0t6 0 6 0M18 32q3-3 6 0t6 0", 2, EAU2, 'class="m-coule" stroke-dasharray="7 6"'),
  lake:
    profil("M0 20H8C12 20 13 38 24 38S36 20 40 20H48", HERBE) +
    t("M10 24C14 30 15 38 24 38S34 30 38 24z", EAU) +
    g("m-descend", bas(24, 20, 14)),
  fill:
    profil("M0 18H7C11 18 12 40 24 40S37 18 41 18H48", HERBE) +
    g("m-monte", t("M10 26C13 34 15 40 24 40S35 34 38 26z", EAU)) +
    t("M24 4c4 6 6 8 6 11a6 6 0 01-12 0c0-3 2-5 6-11z", EAU),
  fall:
    FOND(HERBE) +
    t("M0 0h48v17H0z", HERBE2, 'stroke="none"') +
    t("M4 15l10-2v24L5 39zM44 15l-10-2v24l9 2z", ROC) +
    t("M14 0h20v38H14z", EAU) +
    l("M19 12v22M24 10v26M29 12v22", 2, EAU2, 'class="m-coule" stroke-dasharray="7 5"') +
    t("M6 40c3-6 8-5 10-3 3-5 9-4 11 0 4-4 9-3 11 1 3-1 5 1 5 4-6 6-31 7-37-2z", "#f4f1e6"),
  ford:
    FOND(HERBE) +
    t("M-1 11h50v26H-1z", EAU) +
    l("M3 17h6M39 19h7M4 31h7M37 32h7", 2, EAU2) +
    g(
      "m-tombe",
      ...[
        [24, 42, 7],
        [21, 33.5, 6.5],
        [27, 25.5, 6.2],
        [21, 17.5, 5.8],
        [26, 8.5, 5.4],
      ].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${(r * 0.56).toFixed(1)}" fill="${SABLE}"/>`),
    ),
  dry:
    FOND(SABLE) +
    l("M3 9l9 6-4 9M45 12l-10 3M46 34l-9 3 1 9M3 35l8 3-2 9", 1.7, "#8b6236") +
    goutte(24, 26, 1.35) +
    g("m-efface", l("M9 41L39 8", 7, E) + l("M9 41L39 8", 4, "#d8462f")),
  beach: profil("M0 16C12 17 20 28 48 40", SABLE) + t("M22 27H48V40z", EAU) + l("M26 31q3-3 6 0t6 0 6 0", 1.8, EAU2),
  cliff: profil("M0 12H18L22 40H48", ROC) + t("M20 27H48V40H22z", EAU) + l("M26 32q3-3 6 0t6 0 6 0", 1.8, EAU2),
  marsh:
    FOND(HERBE2) +
    t("M4 34c4-6 12-7 20-6s18 0 20 6-10 9-20 9S1 40 4 34z", EAU) +
    g("m-flotte", l("M14 36V14M20 38V20M31 37V12M37 35V18", 2) + t("M12.500 14h3v8h-3zM29.500 12h3v9h-3z", "#5b3a1e")),
  sea:
    FOND(CIEL) +
    t("M0 26q6-6 12 0t12 0 12 0 12 0V48H0z", EAU) +
    l("M2 35q5-5 10 0t10 0 10 0 10 0", 2, EAU2, 'class="m-coule"') +
    g("m-tombe", nef(24, 25, 0.8)),
  slope:
    profil("M0 40C10 40 12 38 20 30S36 16 48 14", HERBE) +
    g("m-efface", l("M6 38h12V12h26", 2, R, 'stroke-dasharray="3 3"')),
  erode:
    FOND(PARCH) +
    t("M-2 50V30l7-3 3-9 8 2 4-12 7 5 3 9 8 1 4 9 8 3v15z", ROC) +
    g("m-monte", l("M9 34l5 5 1 9M20 16l3 9-3 7 4 6M31 24l-2 8 6 6-1 8M40 34l-2 6", 1.8)),
  edge:
    FOND(PARCH) +
    `<circle cx="24" cy="24" r="20" fill="#728a37" fill-opacity=".22" stroke-width="1.400" stroke-dasharray="2 3.500"/><circle cx="24" cy="24" r="14.500" fill="#728a37" fill-opacity=".4" stroke="none"/><circle cx="24" cy="24" r="9" fill="#5f7d2c" stroke="none"/>`,
  naturel:
    FOND(CIEL) +
    t("M-1 49V41C13 40 18 15 29 15S40 31 49 34V49z", HERBE) +
    g("m-pousse r2", sapin(25, 20, 17) + sapin(35, 25, 18)) +
    g("m-pousse", feuillu(10, 46, 10) + feuillu(29, 46, 9)) +
    t("M37 46a4 4 0 012.500-6.500 4.500 4.500 0 017 0A4 4 0 0149 46z", ARBRE),
  montagnes: FOND(CIEL) + SOL(42) + g("m-monte", pic(24, 46, 20, 38)),
  falaises:
    FOND(CIEL) +
    SOL(40) +
    g("m-monte", t("M-2 50V8l14-3 5 7 3 14 7 5 1 19z", ROC) + l("M12 6l2 16 6 8M4 14l3 14M17 32l3 12", 1.5)),
  route:
    FOND(HERBE) +
    t("M18 0c-8 14 16 20 6 34-3 5-6 9-7 14h15c2-6 8-10 8-20C40 14 26 12 31 0z", SABLE) +
    l("M24 3c-6 14 15 17 6 32-2 4-4 7-5 11", 2, "#8b6236", 'class="m-roule" stroke-dasharray="4 5"'),
  aucun:
    FOND(PARCH) +
    t("M12 9h24v15c0 9-6 13-12 16-6-3-12-7-12-16z", "none", 'stroke-dasharray="3 3.500"') +
    l("M18 17l12 12M30 17L18 29", 2.6, R),
});
/* what a map needs whatever its people */ Object.assign(ICONES, {
  people:
    FOND(PARCH) +
    g("m-pousse r2", buste(12, 30, 0.92, "#6f9150") + buste(36, 30, 0.92, BLEU)) +
    g(
      "m-pousse",
      buste(24, 37, 1.12, R) + t("M17.500 24.500l-1-7 4.500 3 3-5 3 5 4.500-3-1 7z", O, 'stroke-width="1.400"'),
    ),
  climate:
    FOND(CIEL) +
    g(
      "m-loin",
      `<circle cx="15" cy="16" r="7.500" fill="${O}"/>` +
        l("M15 3.500v2M3 16h1.500M6.500 7l1.500 1.500M23.500 7L22 8.500M6.500 25L8 23.500", 2.2, "#c98f22"),
    ) +
    t("M15 34a7 7 0 011-13.800A10 10 0 0134.500 19 7.800 7.800 0 0137 34z", NEIGE) +
    g(
      "m-descend",
      l(
        "M18 39v5M15.800 40.200l4.400 2.600M20.200 40.200l-4.400 2.600M34 39v5M31.800 40.200l4.400 2.600M36.200 40.200l-4.400 2.600",
        1.7,
        "#4d7fa3",
      ) + l("M26 38l-2 7", 2.2, "#34688f"),
    ),
  fort:
    FOND(CIEL) +
    SOL(36) +
    t("M12 44V22h24v22z", MUR) +
    t("M26 22h10v22H26z", OMBRE, 'stroke="none"') +
    t("M9 23v-9h5v4h4.500v-4h5v4H28v-4h5v4h1v-4h5v9z", MUR) +
    l("M12 23v21h24V23") +
    t("M20.500 44v-7a3.500 3.500 0 017 0v7z", E) +
    drapeau(24, 15, R, 13),
});
ICONES.plainroad =
  FOND(CIEL) +
  SOL(16) +
  chateau(24, 17, 0.44) +
  t("M20.500 17h7L36 49H12z", SABLE) +
  l("M24 20v4M24 28v6M24 38v8", 2.4, "#8b6236", 'class="m-roule"');
ICONES.turn = ICONES.yaw;
ICONES.grow = ICONES.scale;
let n = 0;
/** kind : "tuile" (painted panel) or "seul" (free shape) */
export function icone(k, cls = "") {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
    i = "ic" + ++n,
    d = ICONES[k] || ICONES[{ grow: "scale", size: "scale", turn: "yaw", fade: "edge" }[k]] || ICONES.look,
    tuile = d.startsWith('<path d="M0 0H48V48H0z"');
  s.setAttribute("viewBox", "0 0 48 48");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("class", `v ${tuile ? "tuile" : "seul"} ${cls}`);
  s.dataset.icone = k;
  s.innerHTML = `<clipPath id="${i}"><rect width="48" height="48" rx="5"/></clipPath><g ${tuile ? `clip-path="url(#${i})"` : ""} stroke="${E}" stroke-width="1.800" stroke-linejoin="round" stroke-linecap="round">${d}</g>${tuile ? `<g class="bord" fill="none"><rect x="1.900" y="1.900" width="44.200" height="44.200" rx="4" stroke="${E}" stroke-width="3.800"/><rect class="dorure" x="1.900" y="1.900" width="44.200" height="44.200" rx="4" stroke="url(#p-cadre)" stroke-width="2.200"/></g>` : ""}`;
  return s;
}
// ================================================================ the common signs : what every editor has is drawn the way every editor draws it, in one thin line
const TRAITS = {
  bed: "M8 4.500h8v7H8zM12 14.500v3M10.300 16l1.700-1.800 1.700 1.800M3 20.500c3-.200 4-2.500 6-2.500h6c2 0 3 2.300 6 2.500",
  revient:
    "M8.500 9.500C10 7.500 12 6.500 14.300 6.500c3.200 0 5.700 2 7.200 5-1.500 3-4 5-7.200 5-2.300 0-4.300-1-5.800-3M14.300 9.300a2.200 2.200 0 110 4.400 2.200 2.200 0 010-4.400zM6.500 8L2.500 11.500l4 3.500M2.500 11.500h5",
  heart:
    "M12 20C5 15 3.500 11.500 3.500 8.800A4.300 4.300 0 0112 7.300a4.300 4.300 0 018.500 1.500C20.500 11.500 19 15 12 20z",
  clock: "M12 3.500a8.500 8.500 0 110 17 8.500 8.500 0 010-17zM12 7.500V12l3.200 2",
  pin: "M12 21c-4.500-5-6.500-8.300-6.500-11.200a6.500 6.500 0 0113 0C18.500 12.700 16.500 16 12 21zM12 7.500a2.300 2.300 0 110 4.600 2.300 2.300 0 010-4.600z",
  shelf: "M4 4.500h6v6H4zM14 4.500h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  dropper:
    "M13.500 6.500l4 4M15 5l1.300-1.300a2.300 2.300 0 013.300 0l.7.7a2.300 2.300 0 010 3.300L19 9l1 1-2 2-6-6 2-2zM12.500 8L5 15.500 4 20l4.500-1L16 11.500",
  flame:
    "M12 3c.5 3.500 5 5.500 5 10.500a5 5 0 01-10 0c0-2 .9-3.300 2-4.500.2 1.500.8 2.300 1.700 2.700C10.300 8.500 10.500 5.500 12 3z",
  crown: "M4 18.500h16M4.500 15.500L3.500 7l4.700 3.700L12 5l3.800 5.700L20.500 7l-1 8.500z",
  back: "M14.500 6l-6 6 6 6",
  close: "M6.500 6.500l11 11M17.500 6.500l-11 11",
  copy: "M8.500 8.500H20V20H8.500zM15.500 8.500V4H4v11.500h4.500",
  swap: "M4 8.500h14.500M15 5l3.500 3.500L15 12M20 15.500H5.500M9 12l-3.500 3.500L9 19",
  same: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3M12 14.500v2",
  unlock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 016.700-1.400M12 14.500v2",
  group: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M8.500 8.500h7v7h-7z",
  tilt: "M12 3.500a8.500 8.500 0 110 17 8.500 8.500 0 010-17zM3.500 12c2.500 3.500 14.500 3.500 17 0M12 3.500c-3.500 2.500-3.500 14.500 0 17",
  fall: "M12 4v12M7 11.500l5 5 5-5M4.500 20h15",
  more: "M12 5v14M5 12h14",
  annule: "M8 5L4 9l4 4M4.500 9H14a5.500 5.500 0 010 11h-3",
  refait: "M16 5l4 4-4 4M19.500 9H10a5.500 5.500 0 000 11h3",
  calques: "M12 3.500l9 5-9 5-9-5zM3.500 12.500l8.500 4.700 8.500-4.700M3.500 16.500l8.500 4.700 8.500-4.700",
  compare: "M12 3v18M4 6h5v12H4zM15 6h5v12h-5z",
  image: "M4 7.500h3.500L9 5h6l1.500 2.500H20V19H4zM12 9.500a3.500 3.500 0 110 7 3.500 3.500 0 010-7z",
  plein: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  aide: "M12 3a9 9 0 110 18 9 9 0 010-18zM9.500 9.500a2.500 2.500 0 114 2c-1 .8-1.500 1.200-1.500 2.300M12 16.800v.1",
  joue: "M7 4.500l12 7.500-12 7.500z",
  bas: "M7 10l5 5 5-5",
  coche: "M5 12.500l4.500 4.500L19 7.500",
  retour: "M10 5l-6 7 6 7M4.500 12H20",
  ferme: "M6 6l12 12M18 6L6 18",
  retire: "M5 7h14M9.500 7V4.500h5V7M7 7l.8 13h8.400L17 7M10.500 10.500v6M13.500 10.500v6",
  envoie: "M12 16V4M7.500 8.500L12 4l4.500 4.500M5 14v6h14v-6",
  pas: "M5 19c3-1 3-5 6-6s4-4 3-8M17 4l-3 1-2-3",
};
export function trait(k) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("class", "trait24");
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = `<path d="${TRAITS[k]}" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/>`;
  return s;
}
/** a mouse with the part to use lit up */
export function souris(k) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 48 48");
  s.setAttribute("class", "v souris s-" + k);
  s.innerHTML = `<g stroke="${E}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><g class="corps"><path d="M12 21a12 14 0 0124 0v9a12 14 0 01-24 0z" fill="${NEIGE}"/>${k === "gauche" ? t("M12 23v-2A12 14 0 0124 7v16z", R) : k === "droite" ? t("M36 23v-2A12 14 0 0024 7v16z", R) : ""}<path d="M12 23h24M24 7v16" fill="none"/>${`<rect class="molette" x="21.500" y="11" width="5" height="9" rx="2.500" fill="${k === "molette" ? R : OMBRE}"/>`}</g>${k === "gauche" ? l("M7 14l-4 6 4 6M41 14l4 6-4 6", 3, "#a52f24") : k === "droite" ? l("M4 30a21 21 0 0013 15M44 30a21 21 0 01-13 15", 3, "#a52f24") : l("M41 10l3-5 3 5M41 24l3 5 3-5", 3, "#a52f24")}</g>`;
  return s;
}

// ================================================================ wax
const CIRE = {
  rouge: ["#e2604c", "#a02a20", "#661510", "#ffdcb8"],
  bleu: ["#7c9dc9", "#3c5c8d", "#1f3556", "#e4eefb"],
  miel: ["#f3cb74", "#c78e37", "#83541a", "#4a2a0c"],
};
const GLYPHE = {
  savoir: "M24 14.500v1M20.500 21.500H24.500V32M19.500 33h10",
  plume: "M32 13C22 14 17 21 17.500 29.500M32 13C32 22 27 28 17.500 29.500M27 18.500L15 35M15 35l5-1",
  menace: "M15 14l15.500 15.500M33 14L17.500 29.500M27 33l6.500-6.500M21 33l-6.500-6.500M31 31l3 3M17 31l-3 3",
  clef: "M24 12.500a5 5 0 110 10 5 5 0 010-10zM24 22.500V35.500M24 30h5M24 35h6.500",
  royaume:
    "M14 33h20M14 29.500L12.500 19l5.500 4M34 29.500L35.500 19 30 23M14 29.500h20M24 12c3 4 2.500 7.500 1 11h-2c-1.500-3.500-2-7 1-11zM25.500 24c0-4 5-4.500 5-1.500M22.500 24c0-4-5-4.500-5-1.500",
  renvoie: "M14 23v10h20V23M24 28V13M18.500 18.500L24 13l5.500 5.500",
  annule: "M17 20h9a6.500 6.500 0 010 13h-6M22 14.500L16.500 20l5.500 5.500",
  refait: "M31 20h-9a6.500 6.500 0 000 13h6M26 14.500l5.500 5.500-5.500 5.500",
  compare: "M14 16h20v16H14zM24 12.500v23M24.500 31l4-7 2.500 3.500 2-2",
  image: "M14.500 13.500h19v13h-19zM17.500 23.500l4-5.500 3 4 2-2 4 3.500M24 28.500V36M20.500 32.500L24 36l3.500-3.500",
  rendu: "M14.500 14.500h19v13h-19zM17.500 24.500l4-6 3 4 2-2 3.500 4M20 27.500L17 35M28 27.500l3 7.500",
  plein: "M15 20.500V15h5.500M27.500 15H33v5.500M33 27.500V33h-5.500M20.500 33H15v-5.500",
  aide: "M19.500 20a4.700 4.700 0 119 2.200c-1.700 1.900-4.300 2.300-4.300 5.300M24.200 32.500v.2",
  calme: "M17 27c-3-7 3-12 13-13-1 9-5 15-13 13zM15.500 33c2-6 5-10 9-13",
  ferme: "M18 18l12 12M30 18L18 30",
  valide: "M16.500 24.500l5.500 6L32 18",
  retire: "M17 19h14M21 19v-3h6v3M18.500 19l1 14h9l1-14M22.500 23v6M25.500 23v6",
  glisse: "M20.500 18l-5.500 6 5.500 6M27.500 18l5.500 6-5.500 6",
  toi: "M15 33L31 14c2 4 0 9-3 11l-7 3M18 29l6-3",
  ia: "M18 18.500h12c0 6-2.500 8.500-5 9.500v4h3.500v3h-9v-3H23v-4c-2.500-1-5-3.500-5-9.500zM24 15v-3.500M18.500 15l-2-2.500M29.500 15l2-2.500",
  loupe: "M22 14.500a7 7 0 110 14 7 7 0 010-14zM27 26.500L33.500 33",
  carte: "M14.500 17l6-2.500 7 3 6-2.500v16l-6 2.500-7-3-6 2.500zM20.500 14.500v16M27.500 17.500v16",
};
const blob = (n, r = 21, a = 1.7) => {
  const N = 11,
    Q = [...Array(N)].map((_, i) => {
      const h = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453,
        k = r + (h - Math.floor(h) - 0.5) * 2 * a,
        t = (i / N) * 2 * Math.PI;
      return [24 + Math.cos(t) * k, 24 + Math.sin(t) * k];
    });
  return (
    "M" +
    Q.map((p, i) => {
      const a = Q[(i + N - 1) % N],
        b = Q[(i + 1) % N],
        c = Q[(i + 2) % N],
        f = (v) => v.toFixed(1);
      return (
        (i ? "" : p.map(f).join(" ")) +
        "C" +
        [p[0] + (b[0] - a[0]) / 6, p[1] + (b[1] - a[1]) / 6, b[0] - (c[0] - p[0]) / 6, b[1] - (c[1] - p[1]) / 6, ...b]
          .map(f)
          .join(" ")
      );
    }).join("") +
    "z"
  );
};
/** a seal of wax with a figure pressed in it */
export function sceau(k, c = "rouge", cls = "") {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
    w = CIRE[c],
    d = GLYPHE[k] || GLYPHE.valide,
    q = (x, y, col, a = "", e = 2.5) =>
      `<path d="${d}" transform="translate(${x} ${y})" stroke="${col}" stroke-width="${e}" ${a}/>`;
  s.setAttribute("viewBox", "0 0 48 48");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("class", "cire c-" + c + " " + cls);
  s.dataset.icone = k;
  s.innerHTML = `<g class="c-bord"><path d="${blob(k.length + k.charCodeAt(1))}" fill="url(#c-${c})" stroke="${w[2]}" stroke-width="1.300"/><path d="M8 20C10 12 16 7.500 23 7" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/><path d="M40 29c-2 6-7 10-13 11.500" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="2.400" stroke-linecap="round"/></g><g class="c-creux"><circle cx="24" cy="24" r="16" fill="url(#c-${c}-creux)" stroke="url(#c-bord)" stroke-width="1.500"/><g transform="translate(24 24) scale(1.2) translate(-24 -24)"><g class="c-glyphe" fill="none" stroke-linecap="round" stroke-linejoin="round">${q(0.8, 1, w[2], 'stroke-opacity=".85"', 3)}${q(0, 0, w[3], 'class="trait"')}</g></g></g>`;
  return s;
}
/** the pigments, once per page ; every drawing points at them */
export function pigments() {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
    a = (l, k) => l.map((c, i) => `<stop offset="${k ? k[i] : i / (l.length - 1)}" stop-color="${c}"/>`).join("");
  s.setAttribute("width", 0);
  s.setAttribute("height", 0);
  s.style.position = "absolute";
  s.innerHTML =
    "<defs>" +
    Object.entries(PIG)
      .map(([k, v]) => `<linearGradient id="p-${k}" x1="0" y1="0" x2=".55" y2="1">${a(v)}</linearGradient>`)
      .join("") +
    `<linearGradient id="p-cadre" x1="0" y1="0" x2="1" y2="1">${a(["#f3d583", "#b27f25", "#f7e09a", "#9a6a1b", "#e2b954"])}</linearGradient><linearGradient id="c-bord" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#000" stop-opacity=".5"/><stop offset=".55" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity=".5"/></linearGradient>` +
    Object.entries(CIRE)
      .map(
        ([k, w]) =>
          `<radialGradient id="c-${k}" cx=".34" cy=".28" r=".8">${a(w.slice(0, 3), [0, 0.5, 1])}</radialGradient><linearGradient id="c-${k}-creux" x1="0" y1="0" x2="1" y2="1">${a([w[2], w[1], w[1]], [0, 0.45, 1])}</linearGradient>`,
      )
      .join("") +
    "</defs>";
  document.body.prepend(s);
}
/** pointers, drawn like the rest : [picture, hot point] */
const cur = (d, x, y) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 48 48"><g stroke="${E}" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round" fill="none">${d}</g></svg>`)}") ${x} ${y}`;
export const CURSEURS = {
  fleche:
    cur(
      '<path d="M4 3l30 15-12 4 8 14-7 4-8-14-9 8z" fill="#fbf0d2"/><path d="M8 8l4 17" stroke="#c98f22" stroke-width="2.200"/>',
      3,
      2,
    ) + ", default",
  main:
    cur(
      '<path d="M4 3l30 15-12 4 8 14-7 4-8-14-9 8z" fill="#ffd977"/><path d="M8 8l4 17" stroke="#fff7d8" stroke-width="2.200"/>',
      3,
      2,
    ) + ", pointer",
  plume:
    cur(
      '<path d="M46 2C28 4 15 16 11 34l4 3C32 32 45 18 46 2z" fill="#a52f24"/><path d="M41 7L4 45" stroke="#fbf0d2" stroke-width="2.200"/><path d="M12 34L3 46l3-1 10-8"  fill="#2b190d"/>',
      2,
      32,
    ) + ", crosshair",
  pinceau:
    cur(
      '<path d="M42 2l4 4-19 23-7-7z" fill="#8a5a34"/><path d="M20 21l7 7-4 4-8-7z" fill="#e3b341"/><path d="M15 24l9 8c-1 9-11 12-21 13 5-6 4-17 12-21z" fill="#728a37"/>',
      2,
      32,
    ) + ", crosshair",
  tampon:
    cur(
      '<path d="M24 2c6 0 9 4 8 9-1 4-3 6-3 11h-10c0-5-2-7-3-11-1-5 2-9 8-9z" fill="#8a5a34"/><path d="M12 22h24v8H12z" fill="#e3b341"/><path d="M10 30h28l-3 8-11 6-11-6z" fill="#a52f24"/>',
      17,
      31,
    ) + ", crosshair",
};
