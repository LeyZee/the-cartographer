// interface.js - the window : camera, hand tools, sheets, parchment. Everything it does to the map goes through table.js.
import { freeName } from "./names.js";
import { feuilleVersion, pastilleVersion } from "./version-vue.js";
import { feuilleOutils } from "./tools-vue.js";
import { feuilleCarte } from "./maps-vue.js";
import { feuilleDire } from "./tell-vue.js";
import { Rendu } from "./rendu.js";
import { Table, chargeBase, poste } from "./table.js";
import { presage, raconteEau } from "./adapte.js";
import { copies, lienDe } from "./jumeaux.js";
import { ouverture } from "./ouverture.js";
import { campaignSheet as feuilleDeCampagne } from "./campagne-vue.js";
import { campagne, paysage } from "./campagne.js";
import { needs, playPage } from "./play-view.js";
import { frise, galerie, touches as clavierVu } from "./pages-vue.js";
import { accroches, raccorde } from "./attaches.js";
import { faitMur, rempart, tourDe } from "./rempart.js";
import { accroche } from "./accroche.js";
import { clef as clefFiche, ecrit as fichePropre, MAXCHAMPS } from "./fiches.js";
import { colis, rends } from "./petite.js";
import { RANGS_ROUTE, redresse, tronconEn } from "./voies.js";
import { carre } from "./ponts.js";
import { ecarts, entre, temps } from "./marches.js";
import { CLIMATS, climatsPeints } from "./climats.js";
import { caseP, capitaleDe, placesDe, regionDe, regionEn, teintes } from "./regions.js";
import { mesureMers, placesMers } from "./mers.js";
import { compteCotes, traitsDeCote } from "./cotes.js";
import { LOIN as LOIN_QUAI, modeleDePort, quaiProche } from "./ports.js";
import {
  Carte,
  RASE,
  bilanRase,
  routeDessinee,
  devantLame,
  sousRase,
  HEX_U,
  borne,
  lisse,
  courbe,
  trajet,
  liens,
  depart,
  atteint,
  terrainDeMarche,
  separees,
  traversee,
  matrice,
  place,
  veille,
  coursDe,
  bassin,
  routeEn,
  chemin,
  devient,
  sansBut,
  hexDe,
  centreDe,
  degres,
  dressee,
  tenueDe,
} from "./noyau.js";
import { EMERGENT } from "./noyau.js";
import { cachet, garde, html } from "./elements.js";
import { SEALS, faits as faitsDesSceaux, vieDesRegions } from "./seals.js";
import { pageDesSceaux, tombe } from "./seals-vue.js";
import { etagere, pente } from "./etagere.js";
import { feux, fiche as ficheObjet } from "./objets.js";
import { poignees } from "./poignees.js";
import { vie } from "./vie.js";
import { BOIS } from "./bois.js";
import { APPORTE, BIOMES, boisDuBiome, modelesDuBiome, paysEn } from "./biomes.js";
import { apports, choixScene, etalPays, jaugeDeVie } from "./pays-vue.js";
import { SCENES, ombreDe, piecesDe, sceneDe } from "./scenes.js";
import { CIELS, communDe, pourEcran, reglages as reglagesCiel } from "./ciels.js";
import { atelier as atelierLumiere } from "./lumiere-vue.js";
import { terre as mainDeTerre } from "./land-vue.js";
import { voyage } from "./land.js";
import { PEUPLES, VILLES_DU_JEU, nomDuModele, peupleDeCle, peupleDuModele, rangDuModele, villesDe } from "./peuples.js";
import { peintCarte, ornements } from "./parchemin.js";
import {
  cadreDe as cadreOuvert,
  choisies,
  couleursDe,
  dessine as minimap,
  forcesDe,
  perimes,
  tenant,
} from "./minicarte.js";
import { atelierMinimap } from "./minicarte-vue.js";
import { CONNU, CONSEIL, COTE, jauge } from "./taille.js";
import { enId, nouvelle as pageNouvelle, projet as pageProjet, quand } from "./cartes-vue.js";
import { drapeau as banniere } from "./drapeaux.js";
import { choisitLangue, enAnglais, langue, langueVoulue, LANGUES, parle, tape } from "./langue.js";
import { repond, vueDemandee } from "./images.js";
import { achemine, sansFin } from "./detours.js";
import { contours, enMots, index, zonesEn } from "./zones.js";
import { COUCHES, SIEGES, couleurDe, finale } from "./rules.js";
import { BRUSH, WHAT, dessous, sheet as reglesVue } from "./rules-view.js";
import { SEMES, estMarque, taille as tailleMarque } from "./marques.js";
import { icone, sceau, trait, souris as dessinSouris, pigments, CURSEURS } from "./icones.js";

const $ = (s) => document.querySelector(s);
const hexs = (u) => (u / HEX_U).toFixed(1),
  DUCHES = [
    "Couronne",
    "L'Anguille",
    "Lyonesse",
    "Artois",
    "Gisoreux",
    "Bordeleaux",
    "Bastonne",
    "Montfort",
    "Parravon",
    "Quenelles",
    "Aquitaine",
    "Brionne",
    "Carcassonne",
    "Mousillon",
  ],
  ecu = (p) => {
    const q = DUCHES.find((d) => d.toLowerCase() === (p || "").toLowerCase());
    return q ? `shields/${q === "L'Anguille" ? "languille" : q.toLowerCase()}.svg` : null;
  };
ornements();
pigments();
for (const k in CURSEURS) document.documentElement.style.setProperty("--c-" + k, CURSEURS[k]);
const calmer = (v) => {
  document.documentElement.classList.toggle("calme", v);
  garde("calm", v ? 1 : 0);
};
calmer(garde("calm") === "1");

// ================================================================ the tools
const R_ = (k, n, min, max, val, f, pas) => ({
    k,
    n,
    min,
    max,
    val,
    f: f || ((v) => (+v).toFixed(1)),
    pas: pas || (max - min) / 100,
  }),
  C_ = (k, l, val) => ({ k, choix: l, val: val ?? l[0][0] }),
  larg = (v) => hexs(v) + " hex",
  pct = (v) => Math.round(v * 100) + "%";
const FAMILLES_RASE = ["objects", "trees", "mountains", "roads", "water", "towns", "armies"];
const OUTILS = [
  // f : the family, one after the other in the margin
  {
    id: "look",
    f: "eye",
    n: "Look and select",
    t: "Select",
    a: "Drag to travel. Click a mountain, a town, a river or a road to select it, then drag it.",
    type: "main",
  },
  {
    id: "bulldoze",
    f: "eye",
    n: "Bulldozer: take away everything under the brush",
    t: "Bulldozer",
    a: "What is red goes when you press. One undo brings the whole pass back. A town is asked about before it goes.",
    type: "trait",
    c: [
      R_("radius", "Size", 0.5, 16, 2.4, larg),
      {
        k: "all",
        coche: "Everything",
        dit: "All the families below, or none",
        i: "everything",
        val: true,
        suite: (v) => {
          for (const k of FAMILLES_RASE) v[k] = v.all;
        },
      },
      ...[
        ["objects", "Objects", "Houses, fields, rocks, torches: everything set down on the land", "place"],
        ["trees", "Trees", "Trees, bushes and the ground of the woods", "forest"],
        ["mountains", "Mountains", "The mountains set down on the land. The relief is left to Sculpt", "montagnes"],
        ["roads", "Roads", "Roads and their bridges", "road"],
        ["water", "Water", "Rivers, lakes and seas: the ground closes where they were", "water"],
        ["towns", "Towns", "It asks before a town goes", "town"],
        ["armies", "Armies", "It asks before an army or a lord goes", "army"],
      ].map(([k, coche, dit, i]) => ({
        k,
        coche,
        dit,
        i,
        val: true,
        suite: (v) => {
          v.all = FAMILLES_RASE.every((k) => v[k]);
        },
      })),
    ],
  },
  {
    id: "sculpt",
    f: "land",
    n: "Sculpt the land",
    t: "Sculpt",
    a: "Hold and move. Shift does the opposite.",
    type: "trait",
    c: [
      C_("mode", [
        ["raise", "Raise"],
        ["lower", "Lower"],
        ["level", "Flatten to the height of your first click"],
        ["smooth", "Smooth"],
        ["slope", "Flatten to an angle at most"],
        ["erode", "Break into rock"],
      ]),
      R_("radius", "Size", 0.6, 20, 4, larg),
      {
        ...R_("angle", "Steepest slope left", 5, 45, 17, (v) => Math.round(v) + "\u00b0", 1),
        si: (v) => v.mode === "slope",
      },
      R_("strength", "Strength", 0.02, 0.3, 0.1, (v) => Math.round((v / 0.3) * 100) + "%"),
      R_("edge", "Edge", 0, 1, 0.15, (v) => (v < 0.06 ? "soft" : v > 0.94 ? "sharp" : Math.round(v * 100) + "%")),
    ],
  },
  {
    id: "ridge",
    f: "land",
    n: "Raise a mountain range",
    t: "Mountains",
    a: "Draw the crest line. Foothills, rock and the game's own peaks follow.",
    type: "ligne",
    b: "Raise the range",
    c: [
      R_("height", "Height", 1, 9, 4.2),
      R_("width", "Width", 2, 18, 8, larg),
      { k: "mountains", coche: "Peaks", dit: "Stand the game's own mountains on the range", i: "montagnes", val: true },
    ],
  },
  {
    id: "pass",
    f: "land",
    n: "Carve a pass",
    t: "Pass",
    a: "Draw it from one valley to the other. An army needs at least 3 hexes.",
    type: "ligne",
    b: "Carve the pass",
    c: [
      R_("width", "Width", 1.4, 8, 3.2, larg),
      R_("rise", "Climb", 0, 3, 0.6),
      { k: "cliffs", coche: "Cliffs", dit: "Cliffs on both sides of the pass", i: "falaises", val: true },
      { k: "road", coche: "Road", dit: "A road along the floor of the pass", i: "route", val: false },
    ],
  },
  {
    id: "ramp",
    f: "land",
    n: "Build a ramp",
    t: "Ramp",
    a: "Click the foot, then the top. The climb is even from one to the other.",
    type: "ligne",
    b: "Build the ramp",
    c: [
      R_("width", "Width", 1.4, 8, 2.4, larg),
      { k: "open", coche: "Open", dit: "Armies can march up it, even through closed rock", i: "open", val: true },
    ],
  },
  {
    id: "land",
    f: "land",
    n: "Move a piece of land",
    t: "Move land",
    a: "Draw a line around the land. Then pull it where it should go, and turn it by its ring. Its towns, woods, roads and rivers go with it.",
    type: "land",
    c: [
      R_("turn", "Turn", 0, 355, 0, (v) => Math.round(v) + "\u00b0", 5),
      R_("fade", "Its edge melts over", 0.5, 8, 2.5, (v) => (+v).toFixed(1) + " hex", 0.5),
    ],
  },
  {
    id: "river",
    f: "ways",
    n: "Draw a river",
    t: "River",
    a: "It runs from its higher end to its lower one, digs its bed and never climbs.",
    type: "ligne",
    b: "Let it flow",
    c: [
      { k: "name", texte: "Name", val: "" },
      R_("width", "Width", 0.3, 4, 1, larg),
      C_("crossable", [
        ["", "Its width decides", "auto"],
        ["yes", "Armies wade it", "yes"],
        ["no", "It stops armies: only its bridges let them through", "no"],
      ]),
    ],
  },
  {
    id: "water",
    f: "ways",
    n: "Lakes and seas",
    t: "Water",
    a: "Paint the water: it digs its bed and its banks. Shift dries it up.",
    type: "trait",
    c: [
      C_("mode", [
        ["paint", "Dig and fill as you paint", "lake"],
        ["fill", "Fill the hollow you click", "fill"],
        ["ford", "A ford on a closed river: armies wade it there", "ford"],
        ["fall", "A waterfall: click a river where it goes downhill", "fall"],
        ["dry", "Dry up", "dry"],
      ]),
      C_("shore", [
        ["beach", "Beach", "beach"],
        ["cliff", "Cliffs", "cliff"],
        ["marsh", "Marsh: shallow and muddy", "marsh"],
      ]),
      R_("radius", "Size", 0.8, 20, 3.2, larg),
      R_("depth", "Depth", 0.1, 3, 0.8),
      { k: "sea", coche: "Sea", dit: "Sea instead of a lake", i: "sea", val: false },
    ],
  },
  {
    id: "coast",
    f: "ways",
    n: "Coasts: where a fleet can land",
    t: "Coast",
    a: "Brush along the shore. A fleet lands on a beach or in a harbour, and nowhere else. Shift does the opposite.",
    type: "trait",
    c: [
      C_("mode", [
        ["beach", "Beach: armies land here", "beach"],
        ["cliff", "Cliff: nobody lands here", "cliff"],
      ]),
      R_("radius", "Size", 0.6, 8, 1.8, larg),
    ],
  },
  {
    id: "road",
    f: "ways",
    n: "Draw or wipe off a road",
    t: "Road",
    get a() {
      return val.road?.mode === "erase"
        ? "Brush over a road: its drawing, its passage and its bridges go together. To wipe off a whole stretch, pick it with Select."
        : "It evens the ground, clears the trees and builds its own bridges. Over a river ships sail, lead it from bank to bank: the bridge takes 6 water hexes or more by itself, as on the game's own map (not yet tried in game).";
    },
    get type() {
      return val.road?.mode === "erase" ? "trait" : "ligne";
    },
    b: "Build the road",
    c: [
      C_("mode", [
        ["build", "Build", "road"],
        ["erase", "Wipe off", "clear"],
      ]),
      { k: "name", texte: "Name", val: "", si: (v) => v.mode !== "erase" },
      {
        ...C_(
          "kind",
          [
            ["great", "Great road, wide and beaten", "greatroad"],
            ["road", "Road", "plainroad"],
            ["path", "Path, a trace in the grass", "path"],
            [
              "foot",
              "Footpath, only drawn: armies do not follow it. Lead it to a gate, a farm, a chapel or a quay",
              "footpath",
            ],
          ],
          "road",
        ),
        si: (v) => v.mode !== "erase",
      },
      { ...R_("radius", "Size", 0.4, 6, 1.2, larg), si: (v) => v.mode === "erase" },
      {
        k: "guide",
        coche: "Find the way",
        dit: "Between two clicks, go round lakes, cliffs and steep ground",
        i: "mesure",
        val: true,
        si: (v) => v.mode !== "erase",
      },
      {
        k: "tidy",
        coche: "Smooth",
        dit: "Keep it in the line of the game's own roads: no small zigzag, no sharp bend from hex to hex",
        i: "smoothroad",
        val: true,
        si: (v) => v.mode !== "erase",
      },
    ],
  },
  {
    id: "biome",
    f: "wilds",
    n: "Paint a whole land: ground, woods, rocks, mountains and snow together",
    t: "Biome",
    get a() {
      return val.biome?.mode === "clear"
        ? "Brush the land: it goes back to a bare meadow. Towns, roads, water and mountains stay."
        : val.biome?.mode === "region"
          ? "One click dresses the region under the hand, up to its border. Shift clears it."
          : "Choose a land below the map and paint. Everything it is made of comes with the brush. Shift clears it.";
    },
    type: "trait",
    c: [
      C_("mode", [
        ["paint", "Paint by hand", "ground"],
        ["region", "A whole region in one click", "regions"],
        ["clear", "Clear: back to a bare meadow", "clear"],
      ]),
      { ...R_("radius", "Size", 1.5, 24, 6, larg), si: (v) => v.mode !== "region" },
      { ...R_("density", "How full", 0.3, 2, 1, (v) => "\u00d7" + (+v).toFixed(1)), si: (v) => v.mode !== "clear" },
      { ...R_("edge", "Soft edge", 0.1, 1, 0.6, pct), si: (v) => v.mode !== "region" },
    ],
  },
  {
    id: "forest",
    f: "wilds",
    n: "Plant, change or clear a forest",
    t: "Forest",
    get a() {
      return val.forest?.mode === "change"
        ? "Brush over a wood: its trees keep their place and change their kind. Shift clears them."
        : "Paint the trees. Shift clears them.";
    },
    type: "trait",
    c: [
      C_("mode", [
        ["plant", "Plant"],
        ["change", "Change: the trees keep their place"],
        ["clear", "Clear"],
      ]),
      C_("species", [
        ["auto", "Natural: the right trees for each height", "naturel"],
        ["lowland", "Lowland"],
        ["mountain", "Mountain"],
        ["snow", "Snow"],
        ["shrubs", "Shrubs"],
      ]),
      { k: "species", bois: 1, val: "auto", si: (v) => v.mode !== "clear" },
      R_("radius", "Size", 0.6, 14, 3.2, larg),
      { ...R_("density", "Density", 0.3, 2, 1, pct), si: (v) => v.mode === "plant" },
    ],
  },
  {
    id: "ground",
    f: "wilds",
    n: "Paint the ground",
    t: "Ground",
    a: "The game's own grounds, from the meadow to the rock.",
    type: "trait",
    c: [
      C_(
        "mode",
        [
          [
            "natural",
            "Natural ground: meadow, dry grass, earth, stones and rock, by the slope and the cliffs",
            "etages",
          ],
          ["paint", "One ground, of your choice", "ground"],
          ["blend", "Soften the border between two grounds", "fondu"],
        ],
        "natural",
      ),
      { k: "texture", textures: 1, val: "grass_wet", si: (v) => v.mode === "paint" },
      R_("radius", "Size", 0.4, 20, 3, larg),
      { ...R_("strength", "Strength", 0.1, 1, 1, pct), si: (v) => v.mode === "paint" },
      { ...R_("edge", "Soft edge", 0, 1, 0.4, pct), si: (v) => v.mode === "paint" },
      {
        ...R_("width", "Band of stones under the cliffs", 0.4, 2.5, 1, (v) => "\u00d7" + (+v).toFixed(1)),
        si: (v) => v.mode !== "paint",
      },
      {
        ...R_("rock", "More rock", -1, 1, 0, (v) => (v > 0 ? "+" : "") + Math.round(v * 100) + "%"),
        si: (v) => v.mode === "natural",
      },
    ],
  },
  {
    id: "tint",
    f: "wilds",
    n: "Tint the ground",
    t: "Tint",
    a: "Wide soft patches, lighter or darker, over any ground: they break its repetition. Shift does the opposite.",
    type: "trait",
    c: [
      C_(
        "mode",
        [
          ["land", "As the land asks: damp ground darker, backs of hills lighter, roadsides worn", "naturel"],
          ["light", "Lighter", "clair"],
          ["dark", "Darker", "sombre"],
          ["colour", "A colour of your choice", "tint"],
          ["clear", "Take the tint away", "clear"],
        ],
        "land",
      ),
      { k: "colour", teinte: "Colour of the tint", val: "#8a6a3c", si: (v) => v.mode === "colour" },
      R_("radius", "Size", 0.6, 24, 5, larg),
      R_("strength", "Strength", 0.05, 1, 0.5, pct),
      R_("edge", "Soft edge", 0.35, 1, 0.8, pct),
    ],
  },
  {
    id: "snowfall",
    f: "wilds",
    n: "Snow on the ground",
    t: "Snow",
    a: "Paint the snow. It stays thin on the roads and around the towns, as in the game. Shift melts it.",
    type: "trait",
    c: [
      C_("mode", [
        ["lay", "Lay snow", "snowfall"],
        ["melt", "Melt it", "melt"],
        ["clear", "As the height says: above the snow line of the map", "naturel"],
      ]),
      R_("radius", "Size", 0.6, 24, 5, larg),
      R_("strength", "Strength", 0.05, 1, 0.8, pct),
      R_("edge", "Soft edge", 0.1, 1, 0.5, pct),
    ],
  },
  {
    id: "dress",
    f: "wilds",
    n: "Fields, rocks and flowers",
    t: "Fields",
    a: "Paint them on the land. They keep off the roads and the water. Shift clears them.",
    type: "trait",
    c: [
      C_("mode", [
        ["fields", "Fields: wheat, crops and vines along the nearest road"],
        ["rocks", "Rocks: boulders in heaps"],
        ["marks", "Marks on the ground: mud by the roads, stones on the slopes, roots in the woods"],
        ["flowers", "Flowers and bushes"],
        ["clear", "Clear them, trees stay"],
      ]),
      R_("radius", "Size", 0.6, 12, 3, larg),
      R_("density", "Density", 0.3, 2, 1, pct),
    ],
  },
  {
    id: "light",
    f: "wilds",
    n: "Light and weather of each land",
    t: "Light",
    a: "Click a land to see its light. Drag from it to pour that light over its neighbours.",
    type: "terre",
  },
  {
    id: "town",
    f: "realm",
    n: "Found a town",
    t: "Town",
    a: "The ground is levelled and cleared around it. The ring shows its 19 hexes.",
    type: "point",
    c: [
      { k: "name", texte: "Name", val: "" },
      { k: "people", peuple: 1, val: "" },
      { k: "prefab", modeles: 1, val: "" },
      { k: "dukedom", tient: 1, val: "" },
      { ...R_("yaw", "Facing", 0, 345, 0, (v) => Math.round(v) + "\u00b0", 15), si: (v) => !v.harbour },
      {
        k: "vassal",
        coche: "Castle",
        dit: "A vassal's castle or a fort: it stands on the land of a town and holds no region",
        i: "fort",
        val: false,
      },
      {
        k: "harbour",
        coche: "Harbour",
        dit: "It goes to the nearest shore where its quay fits, and looks out to the water: the open sea, or a river ships sail",
        i: "harbour",
        val: false,
        suite: (v) => portLa(v.prefab),
      },
    ],
  },
  {
    id: "claim",
    f: "realm",
    n: "Regions and their borders",
    t: "Borders",
    a: "Press inside a region, or a sea, and push: it grows over its neighbour. Shift gives the ground to the one chosen here, wherever you paint.",
    type: "trait",
    c: [R_("radius", "Size", 0.5, 14, 2.4, larg)],
  },
  {
    id: "rules",
    f: "realm",
    n: "Climate, losses, corruption and battlefields",
    t: "Land rules",
    a: "Choose what to paint, then its value, and brush the land. Shift gives it back to what the land says.",
    type: "trait",
    c: [
      C_(
        "what",
        Object.entries(WHAT).map(([k, q]) => [k, q[0], q[2]]),
      ),
      {
        ...C_("mode", [
          ["spread", BRUSH.spread, "corruption"],
          ["guard", BRUSH.guard, "guard"],
          ["clear", BRUSH.clear, "naturel"],
        ]),
        si: (v) => v.what === "corruption",
      },
      { k: "whole", coche: "Whole region", dit: "One click fills the region under the hand", i: "regions", val: false },
      { ...R_("radius", "Size", 0.5, 24, 4, larg), si: (v) => !v.whole },
    ],
  },
  {
    id: "place",
    f: "realm",
    n: "Place an object",
    t: "Objects",
    a: "Take one, then click on the ground. Click again for another.",
    type: "point",
    c: [
      { k: "model", biblio: 1, val: null },
      { ...R_("yaw", "Facing", 0, 355, 0, (v) => Math.round(v) + "\u00b0", 5), si: (v) => !vie(v.model) },
      { ...R_("scale", "Size", 0.1, 3, 1, pct), si: (v) => vie(v.model)?.t !== "s" },
      R_(
        "lift",
        "Height above the ground",
        -2,
        8,
        0,
        (v) => (Math.abs(v) < 0.03 ? "ground" : (v > 0 ? "+" : "") + (+v).toFixed(1)),
        0.05,
      ),
      {
        k: "towers",
        coche: "Towers",
        dit: "Press and pull to draw the wall in one stroke: a tower stands at each corner and at both ends",
        val: true,
        si: (v) => enMur(v.model) && tourMur(v.model),
      },
      {
        ...R_("lean", "Follows the slope", 0, 1, 0, (v) => (v < 0.03 ? "upright" : pct(v)), 0.05),
        si: (v) => !vie(v.model) && (!v.model || b.sc.modeles[v.model]?.sorte !== "mont"),
      },
    ],
  },
  {
    id: "scene",
    f: "realm",
    n: "Set down a scene: a farm, a camp, a shrine, all at once",
    t: "Scenes",
    a: "Choose one, then click on flat ground. The trees make room for it, and it moves as one afterwards.",
    type: "point",
    c: [
      { k: "scene", scenes: 1, val: "farm" },
      R_("yaw", "Facing", 0, 345, 0, (v) => Math.round(v) + "\u00b0", 15),
      R_("size", "Size", 0.5, 2, 1, pct),
    ],
  },
  {
    id: "terrain",
    f: "march",
    n: "Close or open the way",
    t: "Passage",
    a: "Red is closed to armies, gold is a road, blue is deep water.",
    type: "trait",
    c: [
      C_("mode", [
        ["block", "Close"],
        ["open", "Open"],
      ]),
      R_("radius", "Size", 0.4, 8, 1.4, larg),
    ],
  },
  {
    id: "mesure",
    f: "march",
    n: "Measure a march",
    t: "Measure",
    a: "Click where the army starts, then where it goes.",
    type: "mesure",
  },
  {
    id: "army",
    f: "march",
    n: "Place a lord or an army",
    t: "Armies",
    a: "Click where the army stands. Drag any banner to move it: it says at once what is wrong with the ground.",
    type: "point",
    c: [
      { k: "name", texte: "Name", val: "" },
      C_("kind", [
        ["start", "It is there on the first turn"],
        ["invasion", "It comes in later: an invasion"],
      ]),
    ],
  },
];
const TOUCHES0 = [
    "Digit1",
    "KeyG",
    "Digit2",
    "Digit3",
    "Digit4",
    "KeyU",
    "Quote",
    "Digit5",
    "KeyV",
    "Comma",
    "Digit6",
    "Semicolon",
    "Digit7",
    "Digit8",
    "Period",
    "KeyZ",
    "KeyT",
    "Slash",
    "Digit9",
    "KeyX",
    "Backslash",
    "Digit0",
    "Backquote",
    "Minus",
    "Equal",
    "KeyB",
  ],
  NOMT0 = [
    "1",
    "G",
    "2",
    "3",
    "4",
    "U",
    "'",
    "5",
    "V",
    ",",
    "6",
    ";",
    "7",
    "8",
    ".",
    "Z",
    "T",
    "/",
    "9",
    "X",
    "\\",
    "0",
    "`",
    "-",
    "=",
    "B",
  ];
let TOUCHES = TOUCHES0,
  NOMT = NOMT0;
const val = {};
for (const o of OUTILS) {
  val[o.id] = {};
  for (const c of o.c || []) val[o.id][c.k] = c.val;
}
val.rules.pick = { climate: "snow", losses: "swamp", battles: "mountain_pass" };
val.biome.land = Object.hasOwn(BIOMES, garde("land") || "") ? garde("land") : "bretonnia";
val.biome.bring = {};
let outil = OUTILS[0];

// ================================================================ the map
/** what went wrong in the window, for whoever wants to tell us */ const PANNES = [];
for (const q of ["error", "unhandledrejection"])
  addEventListener(q, (e) => {
    const m = e.reason?.stack || e.error?.stack || e.message;
    if (m && PANNES.length < 5)
      PANNES.push(
        String(m)
          .split("\n")
          .slice(0, 3)
          .join(" ")
          .replace(/https?:\/\/[^/]+\//g, "")
          .slice(0, 300),
      );
  });
const nom =
    new URLSearchParams(location.search).get("map") ||
    (await fetch("/api/cartes")
      .then((r) => r.json())
      .then(
        (l) =>
          (l.find((m) => m.name === localStorage.getItem("cartographer-last")) || l.find((m) => !m.sample) || l[0])
            ?.name,
      )
      .catch(() => null)),
  toile = $("#toile");
const arrete = (m) => {
  $("#accueil").classList.add("mal");
  $("#accueil p").textContent = m;
  throw Error(m);
};
if (!nom) arrete("There is no map yet. Close The Cartographer and open it again: it draws an example to begin with.");
let b, R, T, V;
try {
  const early = fetch(`/api/carte/${nom}/early`)
    .then((r) => r.json())
    .catch(() => null);
  b = await chargeBase(nom, (v) => $("#accueil i").style.setProperty("--v", v * 0.9));
  R = new Rendu(toile);
  R.charge(b.sc, b);
  T = new Table(nom, b);
  await T.rejoint(early);
  V = R.vue(T.carte);
} catch (e) {
  console.error(e);
  arrete("The map could not be opened: " + e.message);
}
localStorage.setItem("cartographer-last", nom);
/** the flag of whoever holds a place : its own when it has one, else the one of the owner of its region */
const drapeauDe = (r) => ecu(r?.owner),
  drapeau = (v) => drapeauDe(K().regions.find((r) => r.town === v.nom || r.town === v.en)) || ecu(v.pays);
const K = () => T.carte,
  chef = b.sc.villes.find((v) => v.unique) ||
    (b.sc.morceau_de
      ? [...b.sc.villes].sort((p, q) => {
          const d = (v) => Math.hypot(v.x - b.sc.u[0] / 2, v.z - b.sc.u[1] / 2) * (v.rang === "majeure" ? 0.6 : 1);
          return d(p) - d(q);
        })
      : b.sc.villes.filter((v) => v.rang === "majeure"))[0] ||
    b.sc.villes[0] || { x: b.sc.u[0] / 2, z: b.sc.u[1] / 2 };
$("#nomcarte").replaceChildren(
  ``,
  html("bdi", { "data-as-typed": "" }, b.sc.titre || nom[0].toUpperCase() + nom.slice(1).replaceAll("-", " ")),
  `, ${b.sc.hex.join(" \u00d7 ")} hexes`,
);
document.title = nom[0].toUpperCase() + nom.slice(1).replaceAll("-", " ") + " \u2013 The Cartographer";

// ---- camera : what is shown glides towards what is asked
const LOIN = 260,
  VUES = [
    ["Far", 40, 40],
    ["Game", 23.64, 17.88],
    ["Near", 9, 6.5],
  ],
  pose = (d, h) => ({ l: Math.hypot(d, h), t: Math.atan2(h, d) }),
  but = { x: chef.x, z: chef.z, ...pose(23.64, 17.88), cap: 0 },
  cam = { ...but, l: but.l * 1.9 };
let sol = K().haut(cam.x, cam.z),
  besoin = true,
  bouge = 0;
const camera = () => ({
  x: cam.x,
  z: cam.z,
  d: cam.l * Math.cos(cam.t),
  h: cam.l * Math.sin(cam.t),
  cap: cam.cap,
  y: sol,
});
/** where the eye was before it was sent elsewhere : one step back, as many times as wanted. A drag on the small map is one journey */
const vues = [];
let sautT = 0;
const quitte = (loin) => {
    const t = performance.now(),
      n = t - sautT > 900;
    sautT = t;
    if (n && loin) {
      vues.push({ ...but });
      if (vues.length > 30) vues.shift();
      montreRetour();
    }
  },
  montreRetour = () => {
    const b = $("#revient");
    if (b) b.hidden = !vues.length;
  },
  reviens = () => {
    const v = vues.pop();
    if (!v) return;
    Object.assign(but, v);
    montreRetour();
    change();
  };
const vole = (x, z, l) => {
    quitte(Math.hypot(x - but.x, z - but.z) > but.l * 0.25 || (l && Math.abs(Math.log(l / but.l)) > 0.3));
    but.x = x;
    but.z = z;
    if (l) but.l = l;
    else but.l = Math.min(but.l, 34);
    besoin = true;
  },
  serre = () => {
    but.x = borne(but.x, 0, K().LX);
    but.z = borne(but.z, 0, K().LZ);
    but.l = borne(but.l, 3, LOIN);
    but.t = borne(but.t, 0.16, 1.5);
  };

// ================================================================ state of the hand
const Z = T.zones,
  Zi = index(Z),
  Zc = contours(K(), Z);
const calque = {
    gardes: true,
    lumiere:
      (localStorage.getItem("cartographer-light") || (b.sc.royaume || b.sc.morceau_de ? "game" : "neutral")) === "game",
    noms: true,
    armees: true,
    jeu: false,
    relief: false,
    arbres: true,
  },
  touches = new Set();
let souris = null,
  sol0 = null,
  geste = null,
  pts = [],
  choisi = null,
  cours = null,
  compare = null,
  avantV = null,
  avantN = 0,
  part = 0.5,
  onglet = garde("seals") === "away" ? "alertes" : "sceaux",
  alertes = null,
  mesure = null,
  trace = null,
  espace = false,
  dernierClic = 0;
const change = () => {
  besoin = true;
};
let dt_ = null;
const dit = (m, mal, ms) => {
  const d = $("#dit");
  d.textContent = m;
  d.classList.toggle("mal", !!mal);
  d.classList.add("on");
  clearTimeout(dt_);
  dt_ = setTimeout(() => d.classList.remove("on"), ms || (mal ? 5200 : 2600));
};
/** a river just drawn, bent or closed : who crosses it now, and which town it cuts off */
const coule = (op) => {
  if (!["river", "bend", "current"].includes(op.op)) return T.fait(op);
  const av = liens(K()),
    r = T.fait(op),
    c = K(),
    e = c.eau.find((q) => q.id === (op.op === "river" ? r.id : op.target)),
    mal = separees(c, av, liens(c));
  if (mal) dit(mal + ". Ctrl+Z takes it back, a road over the water opens the way again.", true);
  else if (e) dit(traversee(c, e).text + ".", null, 5200);
  if (e) setTimeout(() => perdue(e.id, K().passe.at(-1)?.op.id));
  return r;
};
const essaie = (f) => {
  const n = K().passe.at(-1);
  try {
    const v = f(),
      r = K().passe.at(-1);
    if (r !== n && r?.suivi) dit(r.suivi.join(". "), null, 4200);
    return v;
  } catch (e) {
    dit(e.message, true);
  }
};

const carte = html("div", { id: "bulle", "aria-hidden": "true" });
document.body.append(carte);
let carteT = null,
  carteN = 0;
/** whatever is under the pointer answers : its picture acts, and a card says its name, its key and what it does */
function explique(el, d) {
  // d : { i picture | c [seal, wax] | img, n name, t key, a sentence, cote }
  const montre = () => {
      if (!el.isConnected) return;
      const im = d.img
          ? html("img", { src: d.img, alt: "" })
          : d.c
            ? sceau(...d.c, "vif")
            : d.i
              ? icone(d.i, "vif")
              : null,
        t = d.a && (typeof d.a === "function" ? d.a() : d.a);
      carte.replaceChildren(
        ...[
          im && html("span", { class: "scene" }, im),
          html(
            "span",
            { class: "dit" },
            html("b", {}, d.n, d.t ? html("kbd", {}, d.t) : null),
            t ? html("small", {}, t) : null,
          ),
        ].filter(Boolean),
      );
      carte.className = d.cote || "droite";
      const r = el.getBoundingClientRect(),
        L = carte.offsetWidth,
        H = carte.offsetHeight,
        p =
          d.cote === "bas"
            ? [r.left + r.width / 2 - L / 2, r.bottom + 9]
            : d.cote === "gauche"
              ? [r.left - L - 11, r.top + r.height / 2 - H / 2]
              : [r.right + 11, r.top + r.height / 2 - H / 2];
      carte.style.left = borne(p[0], 6, innerWidth - L - 6) + "px";
      carte.style.top = borne(p[1], 6, innerHeight - H - 6) + "px";
      carte.offsetWidth;
      carte.classList.add("on");
    },
    cache = () => {
      clearTimeout(carteT);
      if (carte.classList.contains("on")) carteN = performance.now();
      carte.classList.remove("on");
    };
  el.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "touch") return;
    clearTimeout(carteT);
    carteT = setTimeout(montre, performance.now() - carteN < 500 ? 40 : 260);
  });
  el.addEventListener("pointerleave", cache);
  el.addEventListener("pointerdown", cache);
  el.addEventListener("focus", () => el.matches(":focus-visible") && montre());
  el.addEventListener("blur", cache);
  return el;
}
/** pictures the server has to make first : two at a time, so that a gesture never waits behind them */
let peints = 0;
const aPeindre = [],
  peins = () => {
    while (peints < 2 && aPeindre.length) {
      const [im, s] = aPeindre.shift();
      if (!im.isConnected) continue;
      peints++;
      let t = 0;
      const fin = () => {
        if (t++) return;
        peints--;
        im.classList.remove("attend");
        peins();
      };
      im.addEventListener("load", fin);
      im.addEventListener("error", fin);
      im.src = s;
    }
  },
  peinture = (d) => {
    const im = html("img", { alt: "", onerror: (e) => e.target.replaceWith(icone(d.i || "town")) });
    if (!d.img.startsWith("/api/objet")) im.src = d.img;
    else {
      im.classList.add("attend");
      aPeindre.push([im, d.img]);
      setTimeout(peins);
    }
    return im;
  };
const tuile = (d, a = {}) =>
  explique(
    html(
      "button",
      { ...a, class: "t " + (a.class || ""), "aria-label": d.n },
      d.img ? peinture(d) : icone(d.i),
      "aria-pressed" in a ? cachet() : null,
    ),
    d,
  );
const parmi = (g, e) => g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === e));

let echange = null; // the objects that wait for another in their place
/** true while the next click takes an object of the map in hand. Another tool lets it go : left on, every click would go on looking for an object */
let pipette = false,
  tamponne = null;
function choisitOutil(o) {
  if (geste) return;
  echange = null;
  tamponne = null;
  if (pipette && o.id !== "place") pipe(false);
  if (o !== outil) {
    if (o.id !== "look") tait();
    if (compare && !["look", "mesure", "light"].includes(o.id)) comparer(false);
    $("#dit").classList.remove("on");
    if (o.id !== "look") $("#fiche .clos")?.click();
  }
  outil = o;
  pts = [];
  {
    const q = $("#guide [data-k=gauche] small");
    if (q) q.textContent = o.type === "main" ? "drag" : "Space + drag";
  }
  mesure = null;
  trace = null;
  TERRE.oublie();
  if (o.id !== "look") choisit(null);
  if (o.id === "terrain") bascule("jeu", true);
  if (K().regions.length) etiq(true);
  document.querySelectorAll(".o").forEach((e, i) => e.setAttribute("aria-pressed", OUTILS[i] === o));
  pointeur();
  reglages();
  change();
}
function pointeur() {
  toile.style.cursor =
    (geste &&
      (["pan", "tourne", "deplace", "cours", "rue"].includes(geste.t) ||
        (geste.t === "land" && geste.on !== "line"))) ||
    espace
      ? geste
        ? "grabbing"
        : "grab"
      : {
          ligne: "var(--c-plume)",
          trait: "var(--c-pinceau)",
          cadre: "var(--c-plume)",
          point: "var(--c-tampon)",
          mesure: "var(--c-plume)",
          land: "var(--c-plume)",
        }[outil.type] || "var(--c-fleche)";
}
function choisit(i, eau = null) {
  armee = null;
  rue = null;
  cours = eau;
  choisi = i ? i.id : null;
  R.choisi.clear();
  if (choisi) {
    R.choisi.add(choisi);
    const g = i.t?.group;
    if (g) for (const q of K().inst.values()) if (q.t?.group === g) R.choisi.add(q.id);
  }
  POI?.montre(tenables());
  V.sale.inst = true;
  if (outil.id === "look") reglages();
  change();
}
/** a banner held in the hand : it follows the ground, and tells what an army would find there */
let armee = null,
  tenue = null;
const larmee = () => armee && K().armees.find((a) => a.id === armee),
  jugeA = (a) => (tenue?.id === a.id ? tenue : alertes?.armies?.find((q) => q.id === a.id)),
  NIV = ["ok", "note", "warn", "bad"];
function prendArmee(e, id, el) {
  if (e.button || geste || espace) return;
  e.preventDefault();
  e.stopPropagation();
  if (outil.id !== "look" && outil.id !== "army") choisitOutil(OUTILS[0]);
  choisit(null);
  armee = id;
  reglages();
  etiq(true);
  el = etiqs.find((q) => q.arm?.id === id)?.el || el;
  el.setPointerCapture(e.pointerId);
  const c = K(),
    a0 = c.armees.find((a) => a.id === id),
    m = terrainDeMarche(c),
    A = atteint(c, m);
  geste = { t: "armee" };
  let on = false;
  const x0 = e.clientX,
    y0 = e.clientY;
  const fin = (garde) => {
    el.onpointermove = el.onpointerup = el.onlostpointercapture = null;
    geste = null;
    const p = tenue;
    tenue = null;
    if (garde && on && p) essaie(() => T.fait({ op: "army", target: id, x: r3(p.x), z: r3(p.z) }));
    else if (!on) {
      const j = jugeA(a0);
      dit(
        `${a0.nom}${a0.faction ? ", " + a0.faction : ""}. ${j?.why.length ? "Starts " + j.why.join(", ") : "Good ground: open, flat and in sight"}`,
      );
    }
    etiq(true);
    reglages();
    change();
  };
  el.onpointermove = (q) => {
    if (!on && Math.hypot(q.clientX - x0, q.clientY - y0) < 5) return;
    if (!on) $("#dit").classList.remove("on");
    on = true;
    souris = ou(q);
    vise();
    if (!sol0) return;
    const x = borne(sol0[0], 0.1, c.LX - 0.1),
      z = borne(sol0[1], 0.1, c.LZ - 0.1),
      F = depart(c, x, z, { m, A, invasion: a0.kind === "invasion" });
    tenue = { id, x, z, level: F[0]?.level || 0, why: F.map((f) => f.why) };
    el.dataset.v = NIV[tenue.level];
    el.querySelector("small").textContent = F[0]
      ? F.slice(0, 2)
          .map((f) => f.why)
          .join(", ")
      : "good ground";
    change();
  };
  el.onpointerup = () => fin(true);
  el.onlostpointercapture = () => fin(false);
  lacheA = () => fin(false);
}
let lacheA = null;
const etendard = (k) => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 48 60");
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = `<ellipse class="socle" cx="24" cy="54" rx="15" ry="5"/><path d="M24 54V5" stroke="#2b190d" stroke-width="3.400" stroke-linecap="round"/><path d="M24 53V6" stroke="#c98f22" stroke-width="1.300"/><g class="m-flotte"><path d="${k === "invasion" ? "M25 7h20l-7 8 7 9H25z" : "M25 6c6-3 12 3 20 0v18c-8 3-14-3-20 0z"}" fill="${k === "invasion" ? "#3a2a22" : "url(#p-rouge)"}" stroke="#2b190d" stroke-width="1.800" stroke-linejoin="round"/>${k === "invasion" ? '<path d="M30 11l7 8M37 11l-7 8" stroke="#ecdcb6" stroke-width="2"/>' : '<path d="M35 9.500c1.800 2.200 1.700 4.200.7 6.200.9-2 3.200-2.900 4.100-1.500.7 1.200-.4 2.400-1.700 2.100v2h-6.200v-2c-1.300.3-2.400-.9-1.700-2.100.9-1.400 3.200-.5 4.100 1.500-1-2-1.100-4 .7-6.200z" fill="#f3d583"/>'}</g><circle cx="24" cy="4.500" r="2.600" fill="#e3b341" stroke="#2b190d" stroke-width="1.200"/>`;
  return s;
};
/** the river picked with the hand, and the pull that bends it : held near an end, the end follows ; elsewhere the course bows between two places that stay */
const riviere = () => cours && K().eau.find((r) => r.id === cours),
  surEau = (p) => {
    let m = null,
      md = cam.l * 0.012;
    for (const r of K().eau)
      for (let i = 0; i < r.x.length; i++) {
        const d = Math.hypot(r.x[i] - p[0], r.z[i] - p[1]) - r.demi[i];
        if (d < md) {
          md = d;
          m = { id: r.id, i };
        }
      }
    return m;
  };
function coude(r, i, p) {
  const n = r.x.length,
    s = [0];
  for (let k = 1; k < n; k++) s.push(s[k - 1] + Math.hypot(r.x[k] - r.x[k - 1], r.z[k] - r.z[k - 1]));
  const dx = p[0] - r.x[i],
    dz = p[1] - r.z[i],
    l = Math.max(4, 1.7 * Math.hypot(dx, dz), 5 * r.demi[i]),
    bout = Math.max(1.5, 2 * r.demi[i]),
    monte = r.y[n - 1] > r.y[0] + 0.01;
  // the whole stretch follows the hand, less and less with the distance : its meanders stay
  const d = s[i] < bout,
    f = s[n - 1] - s[i] < bout,
    c = d ? 0 : f ? n - 1 : i,
    a = Math.max(0, d ? 0 : s[c] - l),
    z = Math.min(s[n - 1], f ? 1e9 : s[c] + l),
    P = [],
    pas = Math.max(0.9, (z - a) / 60);
  let v = -1e9;
  for (let k = 0; k < n; k++) {
    if (s[k] < a || s[k] > z) continue;
    const der = k === n - 1 || s[k + 1] > z;
    if (s[k] - v < pas && !der && k !== c) continue;
    if ((der || k === c) && s[k] - v < pas * 0.5 && P.length > 1) P.pop();
    v = s[k];
    const u = s[k] <= s[c] ? (d ? 0 : (s[c] - s[k]) / (s[c] - a || 1)) : f ? 0 : (s[k] - s[c]) / (z - s[c] || 1),
      w = 1 - lisse(u);
    P.push([r3(r.x[k] + dx * w), r3(r.z[k] + dz * w)]);
  }
  return { points: P, ...(d ? { end: monte ? "mouth" : "source" } : f ? { end: monte ? "source" : "mouth" } : {}) };
}
/** the road picked with the hand : from one crossroads to the next. It is found again on the ground after every gesture */
let rue = null,
  rueK = "";
const larue = () => {
    if (!rue) return null;
    const k = K().passe.length + (K().passe.at(-1)?.op.id || "");
    if (k !== rueK) {
      rueK = k;
      const r = routeEn(K(), ...rue.p, 1.2, 90);
      if (r) rue.r = r;
      else {
        rue = null;
        if (outil.id === "look") setTimeout(reglages);
      }
    }
    return rue?.r;
  },
  surRue = (r, p) => {
    const [d, i] = K().pres(r.P, ...p);
    return d < Math.max(r.demi * 1.4, cam.l * 0.014) ? i : -1;
  };
/** pulled by one of its places : the road bows between two places that stay, and finds its way round the water. Alt : it follows the hand to the letter */
function detour(r, i, p, libre) {
  const P = r.P,
    n = P.length,
    s = [0];
  for (let k = 1; k < n; k++) s.push(s[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
  const L = s[n - 1],
    dx = p[0] - P[i][0],
    dz = p[1] - P[i][1],
    l = Math.max(3.5, 1.8 * Math.hypot(dx, dz)),
    debut = r.bouts[0] === "end" && s[i] < 1.5,
    fin = r.bouts[1] === "end" && L - s[i] < 1.5,
    c = debut ? 0 : fin ? n - 1 : i,
    rang = (v) => {
      let k = 0;
      while (k < n - 1 && s[k] < v) k++;
      return k;
    },
    a = debut ? 0 : rang(Math.max(0, s[c] - l)),
    z = fin ? n - 1 : rang(Math.min(L, s[c] + l)),
    e = K().cl,
    sec = (q) => ![e.lac, e.mer].includes(K().val("T", ...q));
  const mi = (k0, k1, u) => {
      const k = rang(s[k0] + (s[k1] - s[k0]) * u),
        w = lisse(k1 > k0 ? u : 0),
        v = k0 === c ? 1 - w : w;
      return [P[k][0] + dx * v, P[k][1] + dz * v];
    },
    U = [];
  if (!debut) {
    U.push(P[a]);
    if (s[c] - s[a] > 1.5) U.push(...[0.15, 0.5].map((u) => mi(a, c, u)).filter(sec));
  }
  U.push(p);
  if (!fin) {
    if (s[z] - s[c] > 1.5) U.push(...[0.5, 0.85].map((u) => mi(c, z, u)).filter(sec));
    U.push(P[z]);
  }
  const op = {
      op: "reroute",
      old: P.slice(a, z + 1).map((q) => q.map(r3)),
      points: U.map((q) => q.map(r3)),
      width: r3(r.demi * 2),
      square: 3,
      ...(libre ? { free: true } : {}),
    },
    C = courbe(libre ? U : chemin(K(), U));
  return { op, C, D: devient(K(), C) };
}
const VERS = {
    road: [1, 0.8, 0.3],
    town: [1, 0.93, 0.74],
    bridge: [0.3, 0.66, 1],
    opens: [1, 0.55, 0.16],
    steep: [0.96, 0.42, 0.3],
    blocked: [0.86, 0.1, 0.06],
  },
  conte = (D) => {
    const n = (k) => new Set(D.filter((h) => !k || h.kind === k).map((h) => h.hex.join())).size,
      ponts = D.filter((h, i) => h.kind === "bridge" && D[i - 1]?.kind !== "bridge").length;
    return n("blocked")
      ? "It would run into the water"
      : [
          `${n()} hexes`,
          ponts && `${ponts} bridge${ponts > 1 ? "s" : ""}`,
          n("opens") && `${n("opens")} through closed rock`,
          n("steep") && `${n("steep")} steep`,
        ]
          .filter(Boolean)
          .join(", ");
  };
/** every hex of the line in the colour of what it becomes */
const allume = (li, D, w) => {
  for (const h of D) {
    const P =
      h.P.length > 1
        ? h.P
        : [
            [h.P[0][0] - 0.05, h.P[0][1]],
            [h.P[0][0] + 0.05, h.P[0][1]],
          ];
    li.push({ P, large: w, c: [...VERS[h.kind], 0.95] });
  }
};
const coule1 = (L) => {
  try {
    return raccorde(K(), L, val.river.width / 2).P;
  } catch {
    return L;
  }
}; // the confluence is seen before it is dug
const tracee = (L) => {
  let P = courbe(L, 0.3);
  if (outil.id !== "road" || P.length < 2) return P;
  if (val.road.tidy) P = courbe(redresse(K(), P, { force: 1 })?.P || P, 0.3);
  return carre(K(), P).P;
};
const lisseRue = () => {
  const r = larue();
  if (!r) return;
  const t = tronconEn(K(), ...rue.p),
    V = t && t.P.length * 0.77 > r.long * 0.75 ? t.P : r.P;
  let q = null;
  for (const force of [2, 5, 12]) {
    q = redresse(K(), V, { force, S: t?.S }) || q;
    if (q && ((q.apres.wander < 1.6 && q.apres.steps < q.avant.steps) || q.apres.wander < q.avant.wander - 0.1)) break;
  }
  if (!q) return dit("Nothing better fits here: this road is too short, or closed in by rock and water.");
  const f = (L) => L.map((p) => p.map(r3)),
    av = q.avant,
    ap = q.apres,
    p = q.P[q.P.length >> 1];
  essaie(() => {
    T.fait({
      op: "reroute",
      old: f(V === t?.P ? t.sol : V),
      points: f(q.P),
      width: r3(r.demi * 2),
      free: true,
      clean: true,
      square: 3,
      note: { title: "Smoothed a road" },
    });
    rue = { p };
    rueK = "";
    dit(
      `The road is smoother: ${ap.steps} hexes instead of ${av.steps}${av.sharp ? `, ${av.sharp - ap.sharp} sharp ${av.sharp - ap.sharp > 1 ? "bends" : "bend"} gone` : ""}. Again if you want it straighter.`,
    );
  });
  reglages();
};
/** a road leaves a crossroads : its last steps are wiped off, its end is free to be pulled elsewhere */
const detache = (i) => {
  const r = larue();
  if (!r) return;
  const P = i ? [...r.P].reverse() : r.P;
  let l = 0,
    k = 0;
  while (k < P.length - 2 && l < 2.2) {
    l += Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]);
    k++;
  }
  essaie(() => {
    T.fait({
      op: "unroad",
      stretch: true,
      points: P.slice(0, k + 1).map((q) => q.map(r3)),
      ends: [0, 1],
      road: routeDessinee(K(), ...P[Math.min(k, P.length - 1) >> 1]) || "",
    });
    rue = { p: P[Math.min(P.length - 1, k + ((P.length - k) >> 1))].map(r3), r };
    rueK = "";
    dit("Untied. Pull its end to a town or to another road.");
  });
  reglages();
};
const effaceRue = () => {
  const r = larue();
  if (!r) return;
  const B = [r.P[0], r.P.at(-1)],
    elle = routeDessinee(K(), ...rue.p) || "";
  rue = null;
  essaie(() => {
    T.fait({
      op: "unroad",
      stretch: true,
      points: r.P.map((q) => q.map(r3)),
      ends: r.bouts.map((b) => (b === "cross" ? 0 : 1)),
      road: elle,
    });
    dit(
      sansBut(K(), B).length
        ? "The road is gone. Another one now stops here, far from any town."
        : "The road is gone. Ctrl+Z brings it back.",
    );
  });
  reglages();
};
const objet = () => choisi && K().inst.get(choisi),
  nomObjet = (i) => (i.ville ? K().villes.find((v) => v.nom === i.ville)?.en || i.ville : ficheObjet(i.m).n);

const Nom = (n) => n[0].toUpperCase() + n.slice(1).replaceAll("-", " "),
  va = (n) => {
    T.note();
    location.search = "?map=" + n;
  };

// ---- building a gesture out of the sheet
const r3 = (v) => +v.toFixed(3),
  VIF = new Set(["raise", "lower"]); // these two are laid in twice as many dabs, half as strong : the ground rises without steps
function gesteDe(o, plus = {}) {
  const v = val[o.id],
    op = { op: o.id, ...plus };
  for (const c of o.c || []) {
    const q = v[c.k];
    if (q === "" || q == null) continue;
    op[c.k] = typeof q === "number" ? r3(q) : q;
  }
  if (o.id === "river") {
    if (v.crossable) op.crossable = v.crossable === "yes";
    else delete op.crossable;
  }
  if (o.id === "river") op.natural = op.bridges = op.join = true;
  if (o.id === "water") {
    if (plus.inverse) op.mode = "dry";
    if (!op.sea) delete op.sea;
  }
  if (o.id === "town") op.rank = rangDuModele(v.prefab);
  if (o.id === "sculpt" && plus.inverse)
    op.mode = { raise: "lower", lower: "raise", smooth: "erode" }[op.mode] || "smooth";
  if (o.id === "sculpt" && op.mode !== "slope") delete op.angle;
  if (o.id === "tint") {
    if (plus.inverse) op.mode = { light: "dark", dark: "light" }[op.mode] || "clear";
    if (op.mode !== "colour") delete op.colour;
  }
  if (o.id === "sculpt" && VIF.has(op.mode)) op.strength = r3(op.strength / 2);
  if (o.type === "trait") op.exact = true;
  if (o.id === "sculpt") op.adapt = 2;
  if (EMERGENT.has(o.id)) op.emerge = true;
  if (o.id === "ridge") {
    op.alone = true;
    const q = plus.points?.length && paysEn(K(), ...plus.points[plus.points.length >> 1]);
    if (q) op.land = q;
  }
  if (o.id === "snowfall") {
    op.op = "mark";
    op.what = "snow";
    if (plus.inverse) op.mode = op.mode === "melt" ? "lay" : "melt";
  }
  if (o.id === "rules") {
    const L = COUCHES[v.what].L;
    op.op = "mark";
    if (L) {
      op.value = plus.inverse ? "" : v.pick[v.what];
      delete op.mode;
    } else if (plus.inverse) op.mode = "clear";
    if (!v.whole) delete op.whole;
  }
  if (o.id === "claim") op.region = paysC;
  if (o.id === "coast") {
    if (plus.inverse) op.mode = op.mode === "cliff" ? "beach" : "cliff";
  }
  if (o.id === "forest") {
    op.snow = "seen";
    op.sown = true;
  }
  if (o.id === "forest" && plus.inverse) op.mode = op.mode === "clear" ? "plant" : "clear";
  if (o.id === "dress" && plus.inverse) op.mode = "clear";
  if (o.id === "terrain" && plus.inverse) op.mode = op.mode === "open" ? "block" : "open";
  if (op.op === "forest" && op.mode === "plant") op.natural = true;
  delete op.inverse;
  if (o.id === "bulldoze")
    return {
      op: "bulldoze",
      radius: r3(v.radius),
      kinds: RASE.filter((k) => v[k] && FAMILLES_RASE.includes(k)),
      exact: true,
    };
  if (o.id === "biome") {
    const net = (v.mode === "clear") !== !!plus.inverse,
      w = v.mode === "region";
    return {
      op: "biome",
      ...(net ? { mode: "clear" } : { land: v.land }),
      ...(w ? { whole: true } : {}),
      radius: r3(v.radius),
      edge: r3(v.edge),
      density: r3(v.density),
      bring: Object.keys(APPORTE).filter((k) => v.bring[k] !== false),
      exact: true,
    };
  }
  if (o.id === "road") {
    if (v.mode === "erase") return { op: "unroad", radius: r3(v.radius), exact: true };
    delete op.mode;
    delete op.radius;
    if (!op.guide) delete op.guide;
    op.square = 3;
  }
  if (o.id === "place")
    return {
      op: "place",
      ...plus,
      model: v.model,
      hold: "ground",
      rot: [...(v.rot || [0, 0, 0])].map((q, i) => (i === 1 ? r3(v.yaw) : q)),
      size: v.size ? v.size.map((q) => r3((q * v.scale) / Math.max(...v.size))) : r3(v.scale),
      lift: r3(v.lift),
      ...(v.lean > 0.02 && b.sc.modeles[v.model]?.sorte !== "mont" ? { lean: r3(v.lean) } : {}),
      ...(feux(v.model) ? { fire: true } : {}),
    };
  return op;
}
function acheve() {
  if (outil.type !== "ligne" || pts.length < 2) return;
  const P = pts;
  if (essaie(() => coule(gesteDe(outil, { points: P })))) pts = [];
  reglages();
  change();
} // a refused line stays, to be corrected

// ================================================================ pointer
let paysC = 0;
const NR = (r) => r.name || "Region " + r.id; // the region in hand
let altT = false;
const ou = (e) => {
    const r = toile.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  },
  vise = () => souris && (sol0 = R.touche(V, ...souris));
toile.addEventListener("contextmenu", (e) => e.preventDefault());
toile.addEventListener("pointerdown", (e) => {
  if ((e.pointerType === "touch" && !e.isPrimary) || geste) return;
  toile.focus({ preventScroll: true });
  toile.setPointerCapture(e.pointerId);
  souris = ou(e);
  vise();
  const p = sol0;
  if (e.button === 2) {
    geste = { t: "tourne", x: e.clientX, y: e.clientY, net: true };
    pointeur();
    return;
  }
  if (e.button === 1 || espace) {
    e.preventDefault();
    geste = { t: "pan", x: e.clientX, y: e.clientY };
    pointeur();
    return;
  }
  if (e.button) return;
  if (pipette) {
    const o = R.objet(V, ...souris);
    return o && !o.ville
      ? prendObjet(o)
      : dit(o ? "A town is founded with its own tool" : "Point at an object that stands on the map", true);
  }
  if (compare && !["look", "mesure", "light"].includes(outil.id)) {
    comparer(false);
    dit("The comparison is closed: you are drawing on the map of now");
  } // half of the window would hide what is drawn
  if (outil.type === "main") {
    const o = R.objet(V, ...souris);
    if (e.shiftKey && o && !o.ville) return ajoute(o);
    if (o && R.choisi.has(o.id)) {
      if (o.t?.lock) return dit("It is locked. Open the lock in its sheet to move it", true);
      geste = {
        t: "deplace",
        id: o.id,
        p0: [o.p[0], o.p[2]],
        x: e.clientX,
        y: e.clientY,
        dx: o.p[0] - (p?.[0] ?? o.p[0]),
        dz: o.p[2] - (p?.[1] ?? o.p[2]),
      };
      return;
    }
    if (!o && p && cours) {
      const q = surEau(p);
      if (q?.id === cours) {
        geste = { t: "cours", r: structuredClone(riviere()), i: q.i, x: e.clientX, y: e.clientY };
        return;
      }
    }
    if (!o && p && larue()) {
      const i = surRue(larue(), p);
      if (i >= 0) {
        geste = { t: "rue", r: larue(), i, x: e.clientX, y: e.clientY };
        return;
      }
    }
    geste = {
      t: "pan",
      x: e.clientX,
      y: e.clientY,
      clic: o || null,
      eau: !o && p ? surEau(p)?.id : null,
      sol: !o && p,
      x0: e.clientX,
      y0: e.clientY,
      net: true,
    };
    return;
  }
  if (!p) return;
  if (outil.id === "rules" && val.rules.whole && !K().regions.length)
    return dit("This map has no region yet: choose Borders, then Share the land", true);
  if (outil.id === "water" && !e.shiftKey && ["fill", "ford", "fall"].includes(val.water.mode)) {
    const v = val.water;
    return void essaie(() =>
      T.fait({
        ...gesteDe(outil),
        points: [p.map(r3)],
        ...(v.mode === "fall" ? { depth: undefined } : {}),
        ...(v.mode === "fill" ? { level: r3(K().haut(...p) + v.depth) } : {}),
      }),
    );
  }
  if (outil.type === "land") {
    geste = { t: "land", on: TERRE.prend(p, cam.l), x: e.clientX, y: e.clientY };
    pointeur();
    return change();
  }
  if (outil.id === "claim") {
    if (!K().regions.length)
      return dit("Share the land among the towns first: the button is in the sheet of the tool", true);
    const r = regionEn(K(), ...p);
    if (r && !e.shiftKey) paysC = r.id;
    if (!regionDe(K(), paysC))
      return dit("Nobody holds this land. Press inside a region, or choose one and hold Shift", true);
    geste = { t: "pays", x: e.clientX, y: e.clientY };
    reglages();
    return change();
  }
  if (outil.type === "trait") {
    const op = T.neuf({ ...gesteDe(outil, { inverse: e.shiftKey }), points: [] });
    T.prend();
    suivi = MARCHE.has(op.op)
      ? (() => {
          const m0 = pays0();
          confie({ m0 }, m0);
          return { vu: performance.now(), paires: [] };
        })()
      : null;
    geste = { t: "trait", op, der: 0, p: null, av: op.op === "terrain" || op.op === "water" ? liens(K()) : null };
    try {
      K().ouvre(op);
      touche1();
    } catch (x) {
      lache(true);
      dit(x.message, true);
    }
    return;
  }
  if (outil.type === "ligne") {
    const tenu = cherche(p, e.altKey);
    if (tenu) {
      p[0] = tenu.x;
      p[1] = tenu.z;
    }
    const n = performance.now(),
      d = pts.at(-1);
    if (n - dernierClic < 320 && d && Math.hypot(d[0] - p[0], d[1] - p[1]) < cam.l * 0.03) {
      dernierClic = 0;
      return acheve();
    }
    dernierClic = n;
    pts.push(p.map(r3));
    if (pts.length > 1 && finit(tenu)) return void acheve();
    geste = { t: "ligne", n: pts.length };
    if (pts.length < 3) reglages();
    change();
    return;
  }
  if (outil.id === "place" && enMur(val.place.model)) {
    geste = { t: "mur", P: [p.slice()], x: e.clientX, y: e.clientY, alt: e.altKey, maj: e.shiftKey };
    change();
    return;
  }
  if (outil.type === "point") return pointe(p, e.altKey, e.shiftKey);
  if (outil.type === "terre") {
    const r = K().regions.length && regionEn(K(), ...p);
    if (r && !r.sea && !r.void) {
      const l = r.light || communDe(K());
      return LUM.porte(toile, e, l, () => {
        if (paysC === r.id && cielOu !== "all") return;
        paysC = r.id;
        if (cielOu === "all") cielOu = "region";
        LUM.oublie();
        reglages();
        change();
      });
    }
    geste = { t: "pan", x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, net: true, terre: p };
    return;
  }
  if (outil.type === "mesure") {
    if (!mesure || mesure.b) mesure = { a: p };
    else {
      mesure.b = p;
      essaie(() => {
        mesure.r = trajet(K(), { x: mesure.a[0], z: mesure.a[1] }, { x: p[0], z: p[1] });
        trace = mesure.r.path || null;
      });
    }
    reglages();
    change();
  }
});
toile.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch" && !e.isPrimary) return;
  souris = ou(e);
  altT = e.altKey;
  besoin = true;
  if (!geste || LUM.verse) return;
  if (e.button === 2 && e.buttons & 2 && !["pan", "tourne"].includes(geste.t)) return lache(true); // the right button, pressed in the middle of a stroke, takes it back
  const dx = e.clientX - geste.x,
    dy = e.clientY - geste.y;
  if (geste.t === "pan") {
    if (geste.net && Math.hypot(e.clientX - geste.x0, e.clientY - geste.y0) < 5) return;
    if (geste.net) {
      geste.net = false;
      pointeur();
    }
    appris("gauche");
    geste.x = e.clientX;
    geste.y = e.clientY;
    const k = (2 * cam.l * Math.tan(0.6)) / toile.clientHeight,
      a = (cam.cap * Math.PI) / 180,
      u = -dx * k,
      w = (dy * k) / Math.max(Math.sin(cam.t), 0.3);
    but.x += u * Math.cos(a) + w * Math.sin(a);
    but.z += -u * Math.sin(a) + w * Math.cos(a);
    serre();
  } else if (geste.t === "mur") {
    if (!geste.on && Math.hypot(dx, dy) < 9) return;
    vise();
    if (!sol0) return;
    geste.on = true;
    const d = geste.P.at(-1),
      p = [borne(sol0[0], 0.3, K().LX - 0.3), borne(sol0[1], 0.3, K().LZ - 0.3)];
    if (Math.hypot(p[0] - d[0], p[1] - d[1]) > cam.l * 0.004) {
      geste.P.push(p.map(r3));
      geste.neuf = true;
    }
  } else if (geste.t === "pays") {
    if (Math.hypot(dx, dy) < 5) return;
    const op = T.neuf({ ...gesteDe(outil), points: [] });
    T.prend();
    geste = { t: "trait", op, der: 0, p: null, av: null };
    K().ouvre(op);
    touche1();
  } else if (geste.t === "tourne") {
    if (geste.net && Math.hypot(dx, dy) < 5) return;
    geste.net = false;
    geste.x = e.clientX;
    geste.y = e.clientY;
    but.cap += dx * 0.28;
    but.t += dy * 0.005;
    serre();
    appris("droite");
  } else if (geste.t === "deplace") {
    if (!geste.on && Math.hypot(dx, dy) < 5) return;
    vise();
    if (!sol0) return;
    if (!geste.on) {
      T.prend();
      geste.on = true;
    } else if (geste.op) K().annule();
    const X = r3(borne(sol0[0] + geste.dx, 0.5, K().LX - 0.5)),
      Z = r3(borne(sol0[1] + geste.dz, 0.5, K().LZ - 0.5)),
      op = {
        op: "move",
        ...(R.choisi.size > 1
          ? { targets: [...R.choisi], dx: r3(X - geste.p0[0]), dz: r3(Z - geste.p0[1]) }
          : { target: geste.id, x: X, z: Z }),
        id: "tirage",
        by: "you",
      };
    collee = null;
    if (R.choisi.size < 2 && !altT) {
      const i = K().inst.get(geste.id),
        t = i && !i.ville && i.s !== "mont" && tenueDe(K(), i);
      if (t && t.hold === "ground" && !t.rot[0] && !t.rot[2] && !t.lean) {
        const k = colle(i.m, X, Z, t.rot[1], t.size, new Set([i.id]));
        if (k) Object.assign(op, { x: k.x, z: k.z, rot: [0, k.yaw, 0], lift: k.lift });
        else if (geste.colle) op.lift = 0;
        if (k) geste.colle = true;
      }
    }
    try {
      K().applique({ ...op });
      geste.op = op;
    } catch (e) {
      dit(e.message, true);
      geste.op && K().applique({ ...geste.op });
    }
  } else if (geste.t === "cours") {
    if (!geste.on && Math.hypot(dx, dy) < 5) return;
    vise();
    if (!sol0) return;
    if (!geste.on) {
      T.prend();
      geste.on = true;
    } else if (geste.op) K().annule();
    const p = [borne(sol0[0], 0.5, K().LX - 0.5), borne(sol0[1], 0.5, K().LZ - 0.5)],
      op = {
        op: "bend",
        target: geste.r.id,
        name: geste.r.nom,
        ...coude(geste.r, geste.i, p),
        calm: true,
        follow: true,
        spring: true,
        id: "tirage",
        by: "you",
      };
    if (op.end) {
      appel = e.altKey ? null : accroches(K(), "river", p, portee(), geste.r.id);
      const b = appel?.best;
      if (b && (op.end === "mouth" || ["lake", "edge"].includes(b.kind))) {
        Object.assign(op, coude(geste.r, geste.i, [b.x, b.z]));
        op.join = true;
      } else appel = null;
    } else appel = null;
    try {
      K().applique(structuredClone(op));
      geste.op = op;
      geste.mal = null;
    } catch (e) {
      geste.mal = e.message;
      geste.op && K().applique(structuredClone(geste.op));
    }
  } else if (geste.t === "rue") {
    if (!geste.on && Math.hypot(dx, dy) < 5) return;
    vise();
    if (!sol0) return;
    geste.on = true;
    {
      const r = geste.r,
        i = geste.i,
        l = (a, b) => {
          let s = 0;
          for (let k = a; k < b; k++) s += Math.hypot(r.P[k + 1][0] - r.P[k][0], r.P[k + 1][1] - r.P[k][1]);
          return s;
        },
        bout = (r.bouts[0] === "end" && l(0, i) < 1.5) || (r.bouts[1] === "end" && l(i, r.P.length - 1) < 1.5);
      let p = [borne(sol0[0], 0.5, K().LX - 0.5), borne(sol0[1], 0.5, K().LZ - 0.5)];
      appel = bout && !e.altKey ? accroches(K(), "road", p, portee(), r.P) : null;
      const b = appel?.best;
      if (b) p = [b.x, b.z];
      geste.vu = detour(r, i, p, e.altKey);
    }
  } else if (geste.t === "land") {
    vise();
    TERRE.suit(sol0);
    relisTerre();
  } else if (geste.t === "ligne") {
    vise();
    const d = pts.at(-1);
    if (sol0 && d && Math.hypot(sol0[0] - d[0], sol0[1] - d[1]) > Math.max(1.2, cam.l * 0.05)) {
      pts.push(sol0.map(r3));
      if (pts.length < 3) reglages();
    }
  }
});
/** what the water did when the ground moved, and the other answers it could give : one click plays the same stroke again */
const suiteE = html("div", { id: "suite", role: "status", "aria-live": "polite" });
$("#vue").append(suiteE);
let suiteT = 0;
const tait = () => {
  clearTimeout(suiteT);
  suiteE.classList.remove("on");
};
function suites() {
  tait();
  const r = K().passe.at(-1),
    D = r?.dit || [];
  if (!D.length) return;
  const op = r.op,
    autre = (i, n, plus) =>
      html(
        "button",
        {
          onclick: async () => {
            tait();
            if (K().passe.at(-1)?.op.id !== op.id) return dit("Something was done since: take it back first", true);
            const { id, by, at, was, touches, ...o } = structuredClone(op);
            try {
              await T.annule();
              essaie(() => {
                T.fait({ ...o, ...plus });
                suites();
              });
            } catch (e) {
              dit(e.message, true);
            }
          },
        },
        icone(i),
        html("span", {}, n),
      ),
    a = (k) => D.find((q) => q.kind === k),
    B = [];
  if (a("around") || a("cut")) B.push(autre("pass", "Carve a gorge", { water: "gorge" }));
  if (a("around")) B.push(autre("dry", "Stop it here", { water: "cut" }));
  if (a("gorge"))
    B.push(autre("river", "Lead it round", { water: "around" }), autre("dry", "Stop it here", { water: "cut" }));
  if (a("fall")) B.push(autre("clear", "No waterfall", { falls: false }));
  const h = a("hollow");
  if (h)
    B.push(
      html(
        "button",
        {
          onclick: () => {
            tait();
            essaie(() =>
              T.fait({
                op: "water",
                mode: "fill",
                radius: 1,
                points: [[r3(h.x), r3(h.z)]],
                level: r3(h.level),
                shore: "beach",
              }),
            );
          },
        },
        icone("fill"),
        html("span", {}, "Fill it as a lake"),
      ),
    );
  const L = [...new Set(D.map(raconteEau))].slice(0, 2);
  suiteE.replaceChildren(html("p", {}, L.join(". ") + "."), html("div", {}, ...B));
  suiteE.classList.add("on");
  suiteT = setTimeout(tait, 14000);
}
/** a river that stops in the middle of a field, said while the hand is still on it, with the way out when there is one */
function perdue(id, apres) {
  const q = sansFin(K()).find((q) => q.r.id === id);
  if (!q || K().passe.at(-1)?.op.id !== apres) return;
  const op = achemine(K(), q.r, q.x, q.z);
  clearTimeout(suiteT);
  suiteE.replaceChildren(
    html("p", {}, "This river stops on dry land."),
    html(
      "div",
      {},
      op &&
        html(
          "button",
          {
            onclick: () => {
              tait();
              if (K().passe.at(-1)?.op.id !== apres) return dit("Something was done since: take it back first", true);
              essaie(() => {
                T.fait(op);
                vole(...op.points.at(-1), 26);
                dit(REPARE.river_end[1] + ". Ctrl+Z takes it back");
              });
            },
          },
          icone("river"),
          html("span", {}, "Lead it to the nearest water or edge"),
        ),
      html("button", { onclick: tait }, icone("pen"), html("span", {}, "I will go on with it")),
    ),
  );
  suiteE.classList.add("on");
  suiteT = setTimeout(tait, 14000);
}
/** after a pass of the bulldozer : what went. A town or an army under it stays until somebody says so ; the pass is then played again with it, and one undo still brings all of it back */
let partiRase = "";
function demolit(op, B, vide) {
  partiRase = B?.gone.length ? "Gone: " + B.gone.join(", ") : "";
  const v = val.bulldoze,
    V = v.towns ? B?.towns || [] : [],
    A = v.armies ? B?.armies || [] : [],
    noms = [
      ...V.map((n) => K().villes.find((q) => q.nom === n)?.en || n),
      ...A.map((id) => K().armees.find((a) => a.id === id)?.nom || "an army"),
    ],
    suite =
      noms.length > 3
        ? noms.slice(0, 3).join(", ") + ` and ${noms.length - 3} more`
        : noms.length > 1
          ? noms.slice(0, -1).join(", ") + " and " + noms.at(-1)
          : noms[0];
  if (!noms.length) return vide ? dit("Nothing under the brush to take away") : B.gone.length && dit(partiRase);
  const { id, by, at, m, g, ...o } = op;
  clearTimeout(suiteT);
  suiteE.replaceChildren(
    html(
      "p",
      {},
      `${suite} still stand${noms.length > 1 ? "" : "s"} under the brush.${B.gone.length && !vide ? " The rest is gone." : ""}`,
    ),
    html(
      "div",
      {},
      html(
        "button",
        {
          onclick: async () => {
            tait();
            try {
              if (!vide) {
                if (K().passe.at(-1)?.op.id !== id) return dit("Something was done since: take it back first", true);
                await T.annule();
              }
              essaie(() => {
                T.fait({ ...o, ...(V.length ? { towns: V } : {}), ...(A.length ? { armies: A } : {}) });
                dit("Gone: " + suite + ". Undo brings it all back.");
              });
            } catch (e) {
              dit(e.message, true);
            }
          },
        },
        icone("bulldoze"),
        html("span", {}, "Remove " + (noms.length > 2 ? "them all" : suite)),
      ),
      html("button", { onclick: tait }, icone("town"), html("span", {}, noms.length > 1 ? "Keep them" : "Keep it")),
    ),
  );
  suiteE.classList.add("on");
  suiteT = setTimeout(tait, 30000);
}
/** the models the bulldozer would take, seen in red before it does */
let clefRase = "";
function designe() {
  const on = outil.id === "bulldoze" && sol0 && !espace && !["pan", "tourne"].includes(geste?.t),
    v = val.bulldoze,
    L = on
      ? sousRase(
          K(),
          ...sol0,
          v.radius,
          FAMILLES_RASE.filter((k) => v[k]),
        ).map((i) => i.id)
      : [],
    k = L.join();
  if (k !== clefRase) {
    clefRase = k;
    R.condamnes = new Set(L);
    V.sale.inst = true;
  }
  return on ? [sol0[0], sol0[1], v.radius, (v.trees ? 1 : 0) + (v.roads ? 2 : 0) + (v.water ? 4 : 0)] : null;
}
/** a click on a town, a ruin or a landmark opens its card ; a click elsewhere closes it */
function surLieu(g) {
  const t = performance.now(),
    p = g.sol;
  const r = toile.getBoundingClientRect(),
    x = g.x0 - r.left,
    y = g.y0 - r.top,
    e = surNom(x, y),
    v = !e && g.clic?.ville && K().villes.find((v) => v.nom === g.clic.ville),
    n = e ? e.n : v ? v.en || v.nom : souslaMain(x, y)?.n;
  n ? ouvreF(n, x, y) : cacheF();
}
/** what already lies there calls the end of a line : a river, a road, a town, the shore. Alt keeps the hand free */
let appel = null;
const portee = () => borne(cam.l * 0.03, 0.7, 2.4),
  aimant = () => outil.type === "ligne" && ["road", "river"].includes(outil.id),
  cherche = (p, libre) => {
    appel = null;
    if (!p || libre || !aimant()) return null;
    appel = accroches(K(), outil.id === "road" && val.road.kind === "foot" ? "foot" : outil.id, p, portee());
    return appel.best;
  },
  main0 = () => (appel?.best && aimant() ? [appel.best.x, appel.best.z] : sol0);
/** a line that reaches one of these is finished ; a town or a landmark on the way is not its end */
const finit = (b) =>
  (b && !["town", "place", "source"].includes(b.kind)) || (b?.kind === "source" && outil.id === "river");
/** the places that call, and round the nearest one a ring */
const appels = (li) => {
  if (!appel) return;
  const f = Math.max(0.05, cam.l * 0.0045),
    pose = (q, s, c) =>
      li.push({
        P: [
          [q.x - s, q.z],
          [q.x + s, q.z],
        ],
        large: s * 2,
        c,
      });
  for (const q of appel.points) {
    pose(q, q.kind === "dot" ? f * 0.95 : f * 1.6, [0.1, 0.05, 0.02, q.kind === "dot" ? 0.6 : 0.85]);
    pose(q, q.kind === "dot" ? f * 0.6 : f * 1.1, q.kind === "dot" ? [1, 0.93, 0.74, 0.75] : [1, 0.8, 0.32, 1]);
  }
  const b = appel.best;
  if (!b) return;
  const r = Math.max(0.38, cam.l * 0.017),
    P = Array.from({ length: 33 }, (_, i) => [
      b.x + r * Math.cos((i * Math.PI) / 16),
      b.z + r * Math.sin((i * Math.PI) / 16),
    ]);
  li.push({ P, large: f * 1.7, c: [0.1, 0.05, 0.02, 0.75] }, { P, large: f * 0.9, c: [1, 0.82, 0.32, 1] });
  pose(b, f * 1.7, [0.1, 0.05, 0.02, 0.85]);
  pose(b, f * 1.1, [1, 0.95, 0.8, 1]);
};
/** where the piece in hand joins : a ring of gold at the joint */
const montreJoint = (li) => {
  if (!collee || !(fant?.k || geste?.t === "deplace")) return;
  const [x, z] = collee.joint,
    r = Math.max(0.16, cam.l * 0.012),
    f = Math.max(0.04, cam.l * 0.004),
    P = Array.from({ length: 33 }, (_, i) => [
      x + r * Math.cos((i * Math.PI) / 16),
      z + r * Math.sin((i * Math.PI) / 16),
    ]);
  li.push({ P, large: f * 1.7, c: [0.1, 0.05, 0.02, 0.75] }, { P, large: f * 0.9, c: [1, 0.82, 0.32, 1] });
};
/** one thing set down where the hand points : a town, an army, an object */
function pointe(p, alt, force) {
  const v = val[outil.id];
  if (outil.id === "place" && !v.model) return dit("Pick an object first", true);
  if (outil.id === "scene") {
    if (jeuLa && !estLa("scene:" + v.scene)) return void amene(v.scene, "scene:");
    const f = fantome(),
      k = v.scene;
    if (f && !f.ok && !force) return dit(f.why + ". Shift + click places it anyway.", true);
    essaie(() => {
      T.fait({
        op: "scene",
        ...(MIENNES[k] ? { title: MIENNES[k].name, parts: MIENNES[k].parts } : { scene: k }),
        x: r3(p[0]),
        z: r3(p[1]),
        yaw: r3(v.yaw),
        size: r3(v.size),
      });
      v.yaw = Math.round(Math.random() * 23) * 15;
      reglages(true);
    });
    return;
  }
  if (outil.id === "town" && !b.sc.modeles["ville:" + v.prefab]) return void amene(v.prefab);
  if (outil.id === "town" && v.harbour) {
    const p = modeleDePort(v.prefab);
    if (p && !estLa("ville:" + p) && !portsPerdus.has(p)) return void portLa(v.prefab);
  }
  fondee = null;
  const f = fantome(alt),
    q = f ? [f.p[0], f.p[2]] : p;
  if (f && !f.ok && !force) return dit(f.why + ". Shift + click places it anyway.", true);
  if (["town", "army"].includes(outil.id) && !v.name.trim()) v.name = freeName(K(), outil.id, v.prefab);
  essaie(() => {
    T.fait({
      ...gesteDe(outil, { x: r3(q[0]), z: r3(q[1]) }),
      ...(f?.k ? { x: f.k.x, z: f.k.z, rot: [0, f.k.yaw, 0], lift: f.k.lift } : {}),
    });
    if (outil.id === "place") {
      ETAL.pose(v.model);
      if (v.vary) {
        v.yaw = Math.round(Math.random() * 71) * 5;
        const e = (v.base ||= v.scale);
        v.scale = r3(borne(e * (0.82 + 0.36 * Math.random()), 0.1, 3));
        reglages(true);
      }
    }
    if (outil.id !== "place") {
      v.name = "";
      reglages();
    }
    if (outil.id === "town") {
      fondee = p;
      hud.mal = null;
      const w = K().villes.at(-1);
      if (w?.port) dit(`${w.en || w.nom} has its quay on the ${w.port.fleuve ? "river" : "sea"}. Ctrl+Z takes it back`);
    }
  });
}
const lache = (annule) => {
  if (geste?.t === "mur") {
    const g = geste;
    geste = null;
    pointeur();
    change();
    if (annule) return;
    if (!g.on) {
      sol0 = g.P[0];
      return pointe(g.P[0], g.alt, g.maj);
    }
    const r = g.vu || traceMur(g);
    if (r.why) return dit(r.why, true);
    return void essaie(() => {
      T.fait({
        op: "rampart",
        pieces: r.pieces,
        note: { title: r.closed ? "Closed a yard with walls" : "Drew a wall" },
      });
      ETAL.pose(val.place.model);
      dit(`${r.pieces.length} pieces, each one can still be moved. Ctrl+Z takes the whole wall back`);
    });
  }
  collee = null;
  if (geste?.t === "ligne" && !annule && pts.length > geste.n) {
    const b = appel?.best;
    if (b) pts[pts.length - 1] = [r3(b.x), r3(b.z)];
    if (finit(b)) {
      geste = null;
      pointeur();
      return acheve();
    }
  }
  if (geste?.t === "armee") return lacheA?.();
  if (geste?.t === "poignee") return POI.lache();
  const g = geste;
  geste = null;
  pointeur();
  if (!g || g.t === "pays") return;
  if (g.t === "tourne") return void (g.net && !annule && recule(true));
  if (g.t === "land") {
    TERRE.lache(annule);
    reglages();
    return change();
  }
  if (g.terre) {
    if (!g.net || annule) return;
    if (!K().regions.length)
      return dit("Share the land among the towns first, with Borders. Or light the whole map", true);
    const r = regionEn(K(), ...g.terre);
    if (r && !r.sea) {
      paysC = r.id;
      if (cielOu === "all") cielOu = "region";
      reglages();
      change();
    }
    return;
  }
  if (g.t === "pan" && g.net && !annule && tamponne) {
    if (g.sol) pose1(g.sol);
  } else if (g.t === "deplace" && !g.on && !annule && deuxFois(g.id)) piece(K().inst.get(g.id));
  else if (g.t === "pan" && g.net && !annule) {
    const r = toile.getBoundingClientRect(),
      e = surNom(g.x0 - r.left, g.y0 - r.top),
      v = e && K().villes.find((v) => (v.en || v.nom) === e.n),
      o = e ? (v && [...K().inst.values()].find((i) => i.ville === v.nom)) || null : g.clic;
    choisit(o, o || e ? null : g.eau);
    if (!o && !e && !g.eau && g.sol) {
      const q = routeEn(K(), ...g.sol, Math.max(0.35, cam.l * 0.012), 90);
      if (q) {
        rue = { p: g.sol.map(r3), r: q };
        rueK = "";
        reglages();
      }
    }
    surLieu(g);
  } else if (g.t === "rue") {
    const v = g.vu;
    if (v && !annule) {
      if (v.D.some((h) => h.kind === "blocked")) dit("The road would run into the water. Pull it to dry land.", true);
      else
        essaie(() => {
          const m = v.op.points[v.op.points.length >> 1];
          T.fait(v.op);
          rue = { p: v.C[v.C.length >> 1].map(r3), r: g.r };
          rueK = "";
          dit(`The road now goes this way: ${conte(v.D)}.`, null, 4200);
          setTimeout(reglages);
        });
    }
  } else if (g.t === "deplace" && !g.on && !annule) surLieu({ clic: K().inst.get(g.id), x0: g.x, y0: g.y });
  else if ((g.t === "deplace" || g.t === "cours") && g.on) {
    if (g.mal && !annule) dit(g.mal, true);
    if (g.op) K().annule();
    K().futur = T.futur || [];
    if (!annule && g.op) {
      const { id, by, ...op } = g.op;
      if (op.op === "move" && K().inst.get(op.target)?.ville && !altT) op.follow = true;
      essaie(() => coule(op));
    }
    T.rend();
  } else if (g.t === "trait") {
    const vide = ["unroad", "bulldoze"].includes(g.op.op) && !g.op.m,
      rase = g.op.op === "bulldoze" &&
        !annule && { op: structuredClone({ ...g.op, m: null, g: null }), B: bilanRase(K(), K().rec) };
    if (annule || vide) g.op.points = [];
    const B =
      g.op.op === "unroad"
        ? g.op.points.filter((_, i, l) => i % Math.max(2, l.length >> 4) === 0 || i === l.length - 1)
        : [];
    essaie(() => T.scelle(g.op));
    T.rend();
    if (!annule && !vide) suites();
    if (rase) return (demolit(rase.op, rase.B, vide), change());
    if (vide && !annule) dit("No road under the brush");
    else if (B.length)
      setTimeout(
        () =>
          sansBut(K(), B, g.op.radius).length &&
          dit("A road now stops here, far from any town: wipe off the rest of it, or lead it on."),
        30,
      );
  }
  change();
};
toile.addEventListener("pointerup", (e) => {
  if (e.pointerType !== "touch" || e.isPrimary) lache(false);
});
toile.addEventListener("pointercancel", (e) => {
  if (e.pointerType !== "touch" || e.isPrimary) lache(true);
});
toile.addEventListener("pointerleave", () => {
  if (!geste) {
    souris = sol0 = null;
    change();
  }
});
function touche1() {
  const g = geste,
    n = performance.now();
  if (!g || g.t !== "trait") return;
  vise();
  if (!sol0 || g.op.points.length > 5000) return;
  const p = sol0.map(r3),
    l = g.p && Math.hypot(p[0] - g.p[0], p[1] - g.p[1]),
    sc = g.op.op === "sculpt",
    vif = VIF.has(g.op.mode),
    pas = g.op.radius * (vif ? 0.09 : sc ? 0.22 : 0.4),
    dt = vif ? 22 : 45,
    arr = g.p && l < pas;
  if (arr && !(sc && n - g.der > dt)) return;
  const m = !g.p
    ? 1
    : arr
      ? Math.min(3, Math.floor((n - g.der) / dt))
      : Math.min(vif ? 24 : 8, Math.max(1, Math.floor(l / pas)));
  for (let i = 1; i <= m; i++) {
    const q = g.p ? [r3(g.p[0] + ((p[0] - g.p[0]) * i) / m), r3(g.p[1] + ((p[1] - g.p[1]) * i) / m)] : p;
    g.op.points.push(q);
    K().trait(g.op, q[0], q[1]);
  }
  g.p = p;
  g.der = n;
  besoin = true;
}
toile.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    const s = Math.sign(e.deltaY || e.deltaX);
    if (e.ctrlKey) {
      regle1(FORCE, -s);
      return;
    }
    if (e.shiftKey) {
      if (geste) return;
      const c = (outil.c || []).find((q) => ["radius", "width"].includes(q.k)),
        i = objet();
      if (i && outil.id === "look") {
        tourneBientot(s * 5);
      } else if (c) {
        regle1(["radius", "width"], -s);
      } else if (val[outil.id]?.yaw != null) {
        val[outil.id].yaw = (val[outil.id].yaw + s * 15 + 360) % 360;
        reglages(true);
      }
      change();
      return;
    }
    const f = Math.exp(borne(e.deltaY, -240, 240) * 0.0011),
      l = borne(but.l * f, 3, LOIN),
      p = R.touche(V, ...ou(e));
    if (p && f < 1) {
      const k = 1 - l / but.l;
      but.x += (p[0] - but.x) * k;
      but.z += (p[1] - but.z) * k;
    }
    but.l = l;
    serre();
    besoin = true;
    appris("molette");
  },
  { passive: false },
);
// ---- the brush under the hand : its size and strength change without leaving the map, and it says at once what goes wrong
const FORCE = ["strength", "density", "depth", "height"];
const reglable = (ks) =>
  (outil.c || []).find((q) => ks.includes(q.k) && q.max != null && (!q.si || q.si(val[outil.id])));
function regle1(ks, s) {
  if (geste) return;
  const c = reglable(ks);
  if (!c) return;
  const v = val[outil.id];
  v[c.k] = borne(v[c.k] * (s > 0 ? 1.12 : 0.89), c.min, c.max);
  reglages(true);
  hud.t = performance.now() + 1200;
  change();
}
const hud = {
  e: html("div", { id: "hud" }, html("b", {}), html("i", {}, html("s", {})), html("span", {})),
  t: 0,
  mal: null,
  vu: 0,
};
$("#vue").append(hud.e);
/** the words beside the bulldozer, read again when the hand or the brush has moved */
let quoiL = "",
  quoiK = "",
  quoiT = 0;
function quoiRase(n) {
  const v = val.bulldoze,
    k = [
      sol0[0].toFixed(2),
      sol0[1].toFixed(2),
      v.radius,
      K().passe.length,
      ...FAMILLES_RASE.map((q) => +!!v[q]),
    ].join();
  if (k !== quoiK) {
    if (n - quoiT < 90) {
      besoin = true;
      return quoiL;
    }
    quoiK = k;
    quoiT = n;
    const l = devantLame(
        K(),
        ...sol0,
        v.radius,
        FAMILLES_RASE.filter((q) => v[q]),
      ),
      t = l.join(", ");
    quoiL = t && t[0].toUpperCase() + t.slice(1);
  }
  return quoiL;
}
function suitHud(n) {
  const v = val[outil.id],
    tr = outil.type === "trait" && sol0 && !espace;
  if (tr && geste?.t === "trait" && n - hud.vu > 130) {
    hud.vu = n;
    const o = geste.op;
    if (o.op === "sculpt")
      hud.mal =
        o.mode === "lower" && K().haut(...sol0) < 0.02
          ? "This is the bottom: the game has nothing lower"
          : ((hud.bon = presage(K())), veille(K(), ...sol0, o.radius, o.adapt));
    else if ((o.op === "terrain" && o.mode === "block") || (o.op === "water" && o.mode === "paint")) {
      const a = geste.av,
        b = liens(K()),
        V = K().villes;
      hud.mal = null;
      for (let i = 0; i < V.length && !hud.mal; i++)
        for (let j = i + 1; j < V.length; j++)
          if (a[i] === a[j] && b[i] !== b[j]) {
            hud.mal = `This closes the way between ${V[i].en} and ${V[j].en}`;
            break;
          }
    }
  }
  if (!geste || geste.t === "ligne") {
    if (n - hud.vu > 130) {
      hud.vu = n;
      hud.mal = !sol0
        ? null
        : outil.id === "army"
          ? ((f) => (f && f.level > 1 ? `An army would start ${f.why}` : null))(
              depart(K(), ...sol0, { invasion: v.kind === "invasion" })[0],
            )
          : outil.id === "ramp" && pts.length
            ? ((P) => {
                const L = P.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - P[i][0], p[1] - P[i][1]), 0),
                  d = Math.round(
                    Math.atan(Math.abs(K().haut(...P.at(-1)) - K().haut(...P[0])) / Math.max(L, 0.1)) * 57.3,
                  );
                return L > 1 && d > 30 ? `Steep as a cliff, ${d} degrees: start further away` : null;
              })(geste ? pts : [...pts, main0()])
            : outil.id === "road" && pts.length && trajetR?.some((h) => h.kind === "blocked")
              ? conte(trajetR)
              : outil.id === "river" && pts.length
                ? coursDe(K(), geste ? pts : [...pts, main0()], v.width)
                : outil.id === "water" &&
                    v.mode === "fill" &&
                    !maj &&
                    !bassin(K(), ...sol0, K().haut(...sol0) + v.depth)
                  ? "The water would run out of here"
                  : null;
    } else if (!["ramp", "river", "water", "army"].includes(outil.id)) hud.mal = null;
    else besoin = true;
  }
  const f = outil.type === "point" && sol0 && !geste ? fant : null,
    mal = f
      ? f.ok < 1
        ? f.why
        : null
      : hud.mal ||
        (geste?.t === "trait"
          ? geste.op.op === "sculpt"
            ? hud.bon
            : null
          : (hud.bon = appel?.best && (aimant() || ["cours", "rue"].includes(geste?.t)) ? appel.best.dit : null)),
    rase = outil.id === "bulldoze" && sol0 && !espace && !geste,
    on =
      (rase && quoiRase(n)) ||
      (tr && (n < hud.t || mal)) ||
      ((f || ((outil.type === "ligne" || outil.id === "army") && sol0)) && mal);
  hud.e.classList.toggle("on", !!on);
  if (on !== hud.on && n < hud.t) besoin = true;
  hud.on = on;
  if (!on) return;
  if (n < hud.t) besoin = true;
  const r = v.radius || 1.79,
    c = V.cam,
    a = (but.cap * Math.PI) / 180,
    q = R.projette(c, sol0[0] + r * Math.cos(a), K().haut(sol0[0], sol0[1]), sol0[1] - r * Math.sin(a));
  if (!q) return;
  hud.e.style.transform = `translate(${Math.min(q[0] * toile.clientWidth + 14, toile.clientWidth - 250).toFixed(0)}px,${(q[1] * toile.clientHeight - 18).toFixed(0)}px)`;
  const [t, w, z] = hud.e.children,
    g = (outil.c || []).find((q) => FORCE.includes(q.k)),
    montre = n < hud.t;
  t.textContent = montre && v.radius ? hexs(v.radius) + " hex" : "";
  w.style.display = montre && g ? "" : "none";
  if (g) w.firstChild.style.width = ((v[g.k] - g.min) / (g.max - g.min)) * 100 + "%";
  z.textContent = mal || (rase ? quoiRase(n) : "");
  z.classList.toggle("quoi", !!rase && !mal);
  z.classList.toggle("bon", !!mal && !hud.mal && mal === hud.bon);
}
// ---- the marches the hand is changing : the turns between the towns around, before and now, while a road is led or a brush goes
const MARCHE = new Set(["bulldoze", "terrain", "water", "forest", "unroad"]),
  panneau = html("div", { id: "trajets", "aria-live": "polite" });
$("#vue").append(panneau);
let suivi = null;
let marcheur = null,
  enMarche = 0,
  nMarche = 0;
try {
  marcheur = new Worker("marcheur.js", { type: "module" });
  marcheur.onerror = () => {
    marcheur = null;
  };
  marcheur.onmessage = ({ data: d }) => {
    enMarche = 0;
    besoin = true;
    if (d.n === nMarche && suivi) montreM(d.rows);
  };
} catch {}
/** the land as the marches see it, given away to the worker */
const pays0 = () => {
    const { w, h, kx, kz, LZ, cout, gue } = terrainDeMarche(K());
    return { w, h, kx, kz, LZ, cout, gue };
  },
  confie = (d, ...m) =>
    marcheur?.postMessage(
      d,
      m.flatMap((q) => [q.cout.buffer, q.gue.buffer]),
    ),
  plat = (l) => l.map((p) => p.map(({ x, z, en }) => ({ x, z, en }))),
  cesse = () => {
    suivi = null;
    nMarche++;
    panneau.classList.remove("on");
  };
/** the towns around the hand now : how long their marches took before the stroke is asked of the land kept from then */
function relance(n) {
  const o = geste?.op.points.at(-1) || suivi.o;
  suivi.o = o;
  suivi.vu = n;
  if (o)
    for (const q of entre(K(), ...o))
      if (suivi.paires.length < 6 && !suivi.paires.some((p) => p.includes(q[0]) && p.includes(q[1])))
        suivi.paires.push(q);
  if (!suivi.paires.length) return;
  const m = pays0();
  enMarche = n;
  confie({ n: ++nMarche, m, pairs: plat(suivi.paires) }, m);
}
function suitMarches(n) {
  if (!marcheur) return;
  const libre = !enMarche || n - enMarche > 8000,
    route = outil.id === "road" && outil.type === "ligne" && pts.length && sol0;
  if (route) {
    const brut = geste ? pts : [...pts, main0()],
      fin = brut.at(-1),
      qui = (p) => K().villes.find((v) => Math.hypot(v.x - p[0], v.z - p[1]) < 2.2),
      A = qui(brut[0]),
      B = qui(fin),
      cle = `${T.seq}|${brut.length}|${fin.map((v) => v.toFixed(1))}`;
    if (suivi?.cle !== cle) {
      if (!libre || n - (suivi?.vu || 0) < 160) {
        besoin = true;
        return;
      }
      const P = val.road.guide ? chemin(K(), brut) : tracee(brut),
        m = brut.length > 1 ? P[P.length >> 1] : fin,
        pr = entre(K(), ...m, 3).filter((q) => !(q.includes(A) && q.includes(B)));
      if (A && B && A !== B) pr.unshift([A, B]);
      const seq = T.seq,
        neuf = !suivi?.route || suivi.seq !== seq;
      suivi = { route: 1, cle, seq, vu: n };
      if (neuf) {
        const m0 = pays0();
        confie({ m0 }, m0);
      }
      if (!pr.length || P.length < 2 || trajetR?.some((h) => h.kind === "blocked")) {
        nMarche++;
        montreM([]);
      } else {
        enMarche = n;
        confie({ n: ++nMarche, pairs: plat(pr.slice(0, 3)), P });
      }
    }
  } else if (suivi?.route) cesse();
  else if (suivi && geste?.t === "trait") {
    if (libre && n - suivi.vu > 220) relance(n);
  } else if (suivi && !geste) {
    if (!suivi.fini) {
      if (libre) {
        relance(n);
        suivi.fini = n;
      }
      besoin = true;
    } else if (n - suivi.fini > 4200) cesse();
    else besoin = true;
  }
}
function montreM(l) {
  panneau.classList.toggle("on", !!l.length);
  if (l.length)
    panneau.replaceChildren(
      html("b", {}, "Marches"),
      ...l.map((q) =>
        html(
          "div",
          { class: q.change > 0 ? "long" : "court" },
          html("span", {}, `${q.from} to ${q.to}`),
          html("em", {}, q.text),
        ),
      ),
    );
}
// ---- the ghost : what is about to be placed, where it would stand. Green, it can ; amber, look again ; red, it cannot
let fondee = null; // where a town was just founded : its own ring says nothing until the hand goes elsewhere
/** the quay a town would take if it were founded here : asked again only when the hand changes hex, or the map changes */
let quaiM = null;
const quaiVu = (c, x, z) => {
  const k = [Math.floor(x / c.UX), Math.floor(z / c.UZ), c.passe.length, c.passe.at(-1)?.op.id].join();
  if (quaiM?.k !== k) quaiM = { k, q: quaiProche(c, x, z) };
  return quaiM.q;
};
/** the harbour of a people, fetched in the game before it is needed ; without the game the town keeps its own face */
const portsPerdus = new Set();
const portLa = async (v) => {
  const p = modeleDePort(v);
  if (!p || estLa("ville:" + p) || portsPerdus.has(p)) return;
  if (await amene(p)) dit("Its harbour is ready: choose a shore");
  else portsPerdus.add(p);
  change();
};
/** the piece in hand against the walls already there : where it would join. Alt keeps the hand free */
/** can the piece in hand be drawn as a wall, and the tower that goes with it : asked once for each model */
const murs = new Map(),
  duMur = (m) => {
    if (!m || !b.sommets?.length || !b.sc.modeles[m]?.n) return null;
    const k = m + Object.keys(b.sc.modeles).length;
    if (!murs.has(k)) murs.set(k, faitMur(K(), b, m) ? { tour: tourDe(K(), b, m) } : null);
    return murs.get(k);
  },
  enMur = (m) => !!duMur(m),
  tourMur = (m) => duMur(m)?.tour || null;
/** the wall that is being drawn : its line, a ring for each tower, and how many pieces it takes */
const montreMur = (li) => {
  if (geste?.t !== "mur" || !geste.on) return;
  if (geste.neuf || !geste.vu) {
    geste.vu = traceMur(geste);
    geste.neuf = false;
    hud.mal = geste.vu.why || null;
  }
  const r = geste.vu,
    l = Math.max(0.07, cam.l * 0.0045);
  if (r.why) {
    li.push({ P: geste.P, large: l, c: [1, 0.3, 0.15, 0.9] });
    return;
  }
  for (const q of r.pieces) {
    const m = K().sc.modeles[q.model],
      a = (q.yaw * Math.PI) / 180,
      C = Math.cos(a),
      S = Math.sin(a),
      p = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0],
      ].map(([u, v]) => {
        const x = (u ? m.hi[0] : m.lo[0]) * q.size[0],
          z = (v ? m.hi[2] : m.lo[2]) * q.size[2];
        return [q.x + x * C + z * S, q.z - x * S + z * C];
      });
    li.push({ P: p, large: l * 0.7, c: /tower/.test(q.model) ? [1, 0.62, 0.12, 0.95] : [1, 0.86, 0.45, 0.95] });
  }
};
const traceMur = (g) => {
  const v = val.place,
    k = v.scale || 1;
  return rempart(K(), b, { wall: v.model, tower: v.towers ? tourMur(v.model) : null, size: k, points: g.P });
};
let collee = null;
const colle = (m, x, z, yaw, size, sauf) =>
  (collee = b.sommets?.length
    ? accroche(K(), b, { m, x, z, yaw, size }, { portee: borne(cam.l * 0.02, 0.15, 0.8), sauf, vise: !sauf })
    : null);
/** a scene under the hand : all its pieces, green when the place suits it */
const ombreScene = () => {
  const v = val.scene,
    q = sceneQ(v.scene);
  if (!sol0 || !q) return null;
  const c = K(),
    [x, z] = sol0,
    r = q.room * v.size,
    P = ombreDe(q, x, z, v.yaw, v.size).filter((i) => b.sc.modeles[i.m]);
  if (!P.length) return null;
  let bas = 1e9,
    haut = -1e9;
  for (let a = 0; a < 8; a++) {
    const h = c.haut(x + r * 0.8 * Math.cos(a * 0.785), z + r * 0.8 * Math.sin(a * 0.785));
    bas = Math.min(bas, h);
    haut = Math.max(haut, h);
  }
  const mal = P.filter((i) => c.val("R", i.x, i.z) || EAUX_S.some((k) => c.cl[k] === c.val("T", i.x, i.z))).length,
    why =
      mal > P.length * 0.3
        ? "Much of it would stand on a road or in the water"
        : haut - bas > r * 0.7
          ? "The ground is steep here"
          : null;
  return {
    L: P.map((i) => ({ m: i.m, M: matrice(i.cap, i.e, i.e, i.e), p: [i.x, c.haut(i.x, i.z) + i.dy, i.z], f: 3 })),
    p: [x, c.haut(x, z), z],
    r,
    f: 3,
    ok: why ? 0.5 : 1,
    why,
    c: why ? [1, 0.62, 0.12] : [0.25, 0.85, 0.3],
  };
};
const EAUX_S = ["riviere", "riviere_infranchissable", "fleuve_navigable", "lac", "mer"];
let trajetR = null;
let fant = null;
function fantome(libre) {
  if (outil.id === "scene") return (fant = ombreScene());
  collee = null;
  const v = val[outil.id],
    ville = outil.id === "town",
    m = ville ? "ville:" + v.prefab : v.model,
    q = b.sc.modeles[m];
  if (outil.type !== "point" || !sol0 || !q) return (fant = null);
  if (fondee && ville && Math.hypot(sol0[0] - fondee[0], sol0[1] - fondee[1]) < 2.4) return (fant = null);
  fondee = null;
  let [x, z] = sol0,
    pris = false;
  const c = K(),
    quai = ville && v.harbour ? quaiVu(c, x, z) : undefined;
  if (quai) {
    x = quai.x;
    z = quai.z;
  }
  if (ville && !libre && quai === undefined) {
    let d0 = 1.5;
    for (let j = -6; j <= 6; j++)
      for (let i = -6; i <= 6; i++) {
        const X = sol0[0] + i * 0.25,
          Z = sol0[1] + j * 0.25,
          d = Math.hypot(X - sol0[0], Z - sol0[1]);
        if (d < d0 && c.val("R", X, Z)) {
          d0 = d;
          x = X;
          z = Z;
          pris = true;
        }
      }
  } // a town is drawn to the road ; Alt lets it go
  const e = ville ? b.sc.echelle || 1 : v.scale || 1,
    mont = q.sorte === "mont",
    r = ville ? 1.79 : Math.max(0.2, ((q.hi[0] - q.lo[0]) / 2) * e),
    p =
      quai === undefined
        ? estMarque(m) && c.val("R", x, z)
          ? { ok: 1 }
          : place(c, x, z, ville, r)
        : quai
          ? { ok: 1 }
          : { ok: 0, why: `No quay fits within ${LOIN_QUAI} hexes of here` },
    pm = quai && "ville:" + modeleDePort(v.prefab),
    [cR, cV, cB] = p.ok === 1 ? [0.25, 0.85, 0.3] : p.ok ? [1, 0.62, 0.12] : [0.95, 0.13, 0.08];
  const o = ville ? null : gesteDe(outil),
    s = o && (Array.isArray(o.size) ? o.size : [o.size, o.size, o.size]),
    k = o && !libre && !mont && !o.rot[0] && !o.rot[2] && !o.lean ? colle(m, x, z, o.rot[1], s) : null;
  if (k) {
    x = k.x;
    z = k.z;
    o.rot = [0, k.yaw, 0];
    o.lift = k.lift;
  }
  return (fant = {
    m: pm && b.sc.modeles[pm] ? pm : m,
    M: o
      ? dressee(o.rot, s, o.lean ? c.normale(x, z, r) : null, o.lean || 0)
      : matrice(quai ? (quai.cap * 180) / Math.PI : v.yaw || 0, e, e, e),
    p: [x, (mont ? 0 : c.haut(x, z)) + (o?.lift || 0), z],
    f: mont ? 1 : 3,
    c: [cR, cV, cB],
    ok: p.ok,
    why: p.why,
    r,
    pris,
    k,
  });
}
const teinte = () => {
  const v = val[outil.id],
    inv = geste?.t === "trait" ? false : maj,
    m =
      geste?.t === "trait"
        ? geste.op.mode
        : inv && outil.id === "dress"
          ? "clear"
          : inv
            ? {
                plant: "clear",
                change: "clear",
                clear: "plant",
                block: "open",
                open: "block",
                raise: "lower",
                lower: "raise",
                beach: "cliff",
                cliff: "beach",
              }[v.mode] || v.mode
            : v.mode;
  return hud.mal || outil.id === "bulldoze"
    ? [1, 0.2, 0.08]
    : outil.id === "snowfall"
      ? (geste?.t === "trait" ? geste.op.mode : maj && v.mode !== "melt" ? "melt" : v.mode) === "lay"
        ? [0.92, 0.97, 1]
        : [1, 0.62, 0.25]
      : outil.id === "rules"
        ? !COUCHES[v.what].L
          ? { spread: [0.75, 0.35, 0.85], guard: [0.45, 0.95, 0.6] }[m] || [1, 0.8, 0.35]
          : v.pick[v.what] && !maj
            ? couleurDe(v.what, v.pick[v.what]).map((q) => Math.min(1, 0.25 + q / 300))
            : [1, 0.8, 0.35]
        : outil.id === "claim"
          ? teintes(K()).get(paysC) || [1, 0.8, 0.35]
          : outil.id === "road"
            ? [1, 0.42, 0.16]
            : outil.id === "water"
              ? (geste?.op?.mode || (maj ? "dry" : v.mode)) === "dry"
                ? [1, 0.62, 0.25]
                : [0.35, 0.72, 1]
              : {
                  clear: [1, 0.42, 0.16],
                  plant: [0.62, 0.95, 0.3],
                  change: [0.4, 0.85, 0.7],
                  fields: [1, 0.84, 0.3],
                  rocks: [0.86, 0.84, 0.8],
                  flowers: [1, 0.62, 0.78],
                  block: [0.95, 0.2, 0.1],
                  open: [0.35, 0.85, 0.95],
                  lower: [0.45, 0.72, 1],
                  level: [1, 0.97, 0.86],
                  smooth: [0.95, 0.85, 1],
                  slope: [0.8, 0.95, 0.7],
                  beach: [1, 0.86, 0.42],
                  cliff: [0.62, 0.6, 0.72],
                  erode: [0.93, 0.72, 0.5],
                }[m] || [1, 0.8, 0.35];
};
let tour = 0,
  tourT = null;
const tourneBientot = (a) => {
  tour += a;
  clearTimeout(tourT);
  tourT = setTimeout(() => {
    if (geste) return tourneBientot(0);
    const a = tour;
    tour = 0;
    choisi && a && essaie(() => T.fait({ op: "move", ...cible(), turn: a }));
  }, 160);
};

// ================================================================ keyboard
// the keys that travel go by their place : they are named as they are printed on this very keyboard (ZQSD in France)
let clefs = null;
navigator.keyboard
  ?.getLayoutMap?.()
  .then((m) => {
    clefs = m;
  })
  .catch(() => {});
const lettre = (k) => (clefs?.get("Key" + k) || k).toUpperCase(),
  clef = (c, k) => clefs?.get(c) || k;
const sauve = () => dit(T.attente.length ? "Saving\u2026" : "Already saved: every gesture is written as you make it"),
  actions = {
    annule: () =>
      T.annule()
        .then(
          (r) =>
            r.undone.length ||
            dit(
              K().passe.length
                ? "None of these gestures is yours. The History takes back any of them."
                : "Nothing left to undo",
            ),
        )
        .catch((e) => dit(e.message, true)),
    refait: () =>
      T.refait()
        .then((r) => r.redone.length || dit("Nothing to redo"))
        .catch((e) => dit(e.message, true)),
  };
/** one step back : Escape, or a simple press of the right button (main), as in the game. The hand takes back one point of a line at a time, then puts the tool down ; it never leaves the full view nor the comparison */
function recule(main = false) {
  if (tamponne) {
    tamponne = null;
    reglages();
    return;
  }
  if (POI.tenu()) return POI.lache();
  if (pipette) return pipe(false);
  if (!$("#parchemin").hidden) return parchemin(false);
  if (geste) return lache(true);
  if (outil.type === "land" && TERRE.pris) {
    TERRE.oublie();
    reglages();
    return change();
  }
  if (main && pts.length) {
    pts.pop();
    reglages();
  } else if (pts.length) {
    pts = [];
    reglages();
  } else if (compare && !main) comparer(false);
  else if (mesure || trace) {
    mesure = trace = null;
    reglages();
  } else if (document.body.classList.contains("plein") && !main) plein();
  else if (outil.id !== "look") choisitOutil(OUTILS[0]);
  else choisit(null);
  return change();
}
const VOYAGE = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "KeyQ",
  "KeyE",
  "PageUp",
  "PageDown",
]);
addEventListener("keydown", (e) => {
  if (menuDe) {
    if (e.key === "Escape") {
      e.preventDefault();
      return ferme(true);
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      return menu.querySelector("button:not(:disabled)")?.focus();
    }
    if (!["Enter", " ", "Tab", "Shift", "Control", "Alt"].includes(e.key)) ferme();
  }
  if (e.key === "Escape" && fixe && !$("#boite").open) {
    e.preventDefault();
    return cacheF();
  }
  const saisie = e.target.matches?.("input[type=text],select,textarea"),
    regle = e.target.matches?.("input[type=range]");
  if (regle && /^(Arrow|Page|Home|End)/.test(e.key)) return;
  if (saisie || $("#boite").open) {
    if (e.key === "Escape") e.target.blur();
    return;
  }
  const k = e.key.toLowerCase();
  if (geste && !["pan", "tourne"].includes(geste.t)) {
    if (k === "escape" || (k === "z" && (e.ctrlKey || e.metaKey))) {
      e.preventDefault();
      return lache(true);
    }
    if (e.key !== "Shift" && !VOYAGE.has(e.code)) return e.preventDefault();
  }
  if (e.ctrlKey || e.metaKey) {
    if (k === "z") {
      e.preventDefault();
      e.shiftKey ? actions.refait() : actions.annule();
    } else if (k === "y") {
      e.preventDefault();
      actions.refait();
    } else if (k === "o") {
      e.preventDefault();
      cartes();
    } else if (k === "d" && objet()) {
      e.preventDefault();
      double();
    } else if (k === "g" && objet()) {
      e.preventDefault();
      lie();
    } else if (k === "s") {
      e.preventDefault();
      sauve();
    }
    return;
  }
  if (e.code === "BracketLeft" || e.code === "BracketRight") {
    e.preventDefault();
    return regle1(e.shiftKey ? FORCE : ["radius", "width"], e.code === "BracketRight" ? 1 : -1);
  }
  if (e.key === "Shift" && !maj) {
    maj = true;
    change();
  }
  if (e.altKey) {
    if (e.code === "ArrowLeft") {
      e.preventDefault();
      reviens();
    }
    return;
  }
  if (k === "r" && val[outil.id]?.yaw != null) {
    val[outil.id].yaw = (val[outil.id].yaw + (e.shiftKey ? 345 : 15)) % 360;
    reglages(true);
    return change();
  }
  if (VOYAGE.has(e.code)) {
    if (!e.target.closest?.("nav,aside") || !e.code.startsWith("Arrow")) {
      touches.add(e.code);
      besoin = true;
      if (e.code.startsWith("Arrow") || e.code.startsWith("Page")) e.preventDefault();
    }
    return;
  }
  const t = TOUCHES.indexOf(e.code);
  if (t >= 0) return choisitOutil(OUTILS[t]);
  if (e.code === "Space" && !e.target.closest?.("button")) {
    espace = true;
    pointeur();
    e.preventDefault();
    return;
  }
  if (k === "escape") return recule();
  if (e.repeat) return;
  if (k === "o") {
    const o = souris && R.objet(V, ...souris);
    o && !o.ville && !o.fixe ? prendObjet(o) : pipe(!pipette);
  } else if (k === "enter" && !e.target.closest?.("button")) outil.type === "land" ? TERRE.fait() : acheve();
  else if (k === "backspace" && pts.length) {
    pts.pop();
    reglages();
    change();
  } else if ((k === "delete" || k === "backspace") && (choisi || armee || larue())) supprime();
  else if (k === "backspace") reviens();
  else if (k === "m") parchemin($("#parchemin").hidden);
  else if (k === "c") comparer(!compare);
  else if (k === "n") bascule("noms");
  else if (k === "y") bascule("armees");
  else if (k === "j") bascule("jeu");
  else if (k === "k") bascule("relief");
  else if (k === "l") bascule("arbres");
  else if (k === "i") bascule("lumiere");
  else if (k === "p") photo();
  else if (k === "f") plein();
  else if (k === "h" || k === "?") aide();
});
let maj = false;
addEventListener("keyup", (e) => {
  touches.delete(e.code);
  if (e.key === "Shift") {
    maj = false;
    change();
  }
  if (e.code === "Space") {
    espace = false;
    pointeur();
  }
});
addEventListener("blur", () => {
  touches.clear();
  espace = maj = false;
});
/** the mouse pushed against an edge travels, as in the game : in full view only, where nothing else stands on the sides */
let bords = garde("edges") !== "0",
  bordX = 0,
  bordY = 0;
addEventListener(
  "pointermove",
  (e) => {
    const m = 3,
      on = e.pointerType === "mouse" && document.body.classList.contains("plein");
    bordX = on ? (e.clientX >= innerWidth - 1 - m) - (e.clientX <= m) : 0;
    bordY = on ? (e.clientY <= m) - (e.clientY >= innerHeight - 1 - m) : 0;
  },
  true,
);
const loin = () => {
  bordX = bordY = 0;
};
document.documentElement.addEventListener("pointerleave", loin);
addEventListener("blur", loin);
addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && document.body.classList.contains("plein")) plein(false);
});
function clavier(dt) {
  const bx = bords && !geste && !$("#boite").open ? bordX : 0,
    by = bords && !geste && !$("#boite").open ? bordY : 0;
  if (!touches.size && !bx && !by) return;
  const h = (c) => touches.has(c),
    v = cam.l * dt * 0.95,
    a = (but.cap * Math.PI) / 180,
    u = (h("KeyD") || h("ArrowRight")) - (h("KeyA") || h("ArrowLeft")) || bx,
    w = (h("KeyW") || h("ArrowUp")) - (h("KeyS") || h("ArrowDown")) || by;
  but.x += v * (u * Math.cos(a) + w * Math.sin(a));
  but.z += v * (-u * Math.sin(a) + w * Math.cos(a));
  but.cap += 75 * dt * (h("KeyE") - h("KeyQ"));
  but.l *= 1 + dt * 1.3 * (h("PageDown") - h("PageUp"));
  serre();
}
const supprime = () => {
  const a = larmee(),
    i = objet();
  if (!a && !i && larue()) return effaceRue();
  if (a) {
    armee = null;
    return essaie(() => {
      T.fait({ op: "remove", ids: [a.id] });
      reglages();
      dit(`${a.nom} removed. Ctrl+Z brings it back.`);
    });
  }
  if (!i) return;
  const L = [...R.choisi],
    n = L.length > 1 ? L.length + " objects" : nomObjet(i);
  if (L.some((q) => K().inst.get(q)?.t?.lock)) return dit("It is locked. Open the lock in its sheet first", true);
  choisit(null);
  essaie(() => {
    T.fait({ op: "remove", ids: L });
    dit(`${n} removed. Ctrl+Z brings ${L.length > 1 ? "them" : "it"} back.`);
  });
};
// ---- one object or several, held by the handles or by their sheet
const tenables = () =>
    outil.id === "look"
      ? [...R.choisi].filter((id) => {
          const i = K().inst.get(id);
          return i && !i.ville && !i.fixe && !i.t?.lock;
        })
      : [],
  cible = () => (R.choisi.size > 1 ? { targets: [...R.choisi] } : { target: choisi });
/** a gesture seen while the hand still moves ; it is written once, when the hand lets go */
let essaiV = null;
const vif = (op) => {
    if (!essaiV) {
      T.prend();
      essaiV = { op: null };
    }
    if (essaiV.op) K().annule();
    try {
      K().applique({ ...structuredClone(op), id: "tirage", by: "you" });
      essaiV.op = op;
    } catch (e) {
      dit(e.message, true);
      if (essaiV.op)
        try {
          K().applique({ ...structuredClone(essaiV.op), id: "tirage", by: "you" });
        } catch {
          essaiV.op = null;
        }
    }
    change();
  },
  finVif = (annule) => {
    const e = essaiV;
    essaiV = null;
    if (!e) return;
    if (e.op) K().annule();
    K().futur = T.futur || [];
    if (!annule && e.op) essaie(() => T.fait(e.op));
    T.rend();
    if (outil.id === "look") reglages();
    change();
  };
const POI = poignees({
  hote: $("#vue"),
  R,
  vue: () => V,
  cam: () => cam,
  carte: K,
  explique,
  fige: (q) => ({ droit: q.i.s === "mont" }),
  prend: () => !geste && !essaiV && ((geste = { t: "poignee" }), true),
  vif,
  fin: (a) => {
    geste = null;
    finVif(a);
  },
});
POI.bascule(garde("tilt") === "1");
const ajoute = (i) => {
  if (!choisi || K().inst.get(choisi)?.ville) return choisit(i);
  if (R.choisi.has(i.id) && R.choisi.size > 1) {
    R.choisi.delete(i.id);
    if (choisi === i.id) choisi = [...R.choisi][0];
  } else {
    R.choisi.add(i.id);
    if (i.t?.group) for (const q of K().inst.values()) if (q.t?.group === i.t.group) R.choisi.add(q.id);
  }
  V.sale.inst = true;
  POI.montre(tenables());
  reglages();
  change();
};
const double = () => {
  const L = [...R.choisi].filter((id) => !K().inst.get(id)?.ville),
    n0 = new Set(K().inst.keys());
  if (!L.length) return dit("A town is founded, not copied", true);
  const r = Math.max(0.6, ...L.map((id) => K().rayon(K().inst.get(id)))) * 1.2,
    a = (but.cap * Math.PI) / 180;
  essaie(() => {
    T.fait({ op: "copy", ids: L, dx: r3(r * Math.cos(a)), dz: r3(-r * Math.sin(a)) });
    const N = [...K().inst.values()].filter((i) => !n0.has(i.id));
    choisit(N[0]);
    for (const i of N) R.choisi.add(i.id);
    POI.montre(tenables());
    reglages();
    dit(N.length > 1 ? N.length + " copies: drag them where they go" : "A copy: drag it where it goes");
  });
};
/** every object of the same kind as this one, on the whole map */
const semblables = (i) => {
  const L = [...K().inst.values()].filter((q) => q.m === i.m && !q.fixe && !q.ville);
  for (const q of L) R.choisi.add(q.id);
  V.sale.inst = true;
  POI.montre(tenables());
  reglages();
  change();
  dit(L.length > 1 ? `All ${L.length} on this map are selected` : "It is the only one on this map");
};
const remplace = () => {
  const L = [...R.choisi].filter((id) => {
    const i = K().inst.get(id);
    return i && !i.ville && !i.fixe;
  });
  if (!L.length) return;
  choisitOutil(OUTILS.find((o) => o.id === "place"));
  echange = L;
  reglages();
  dit("Choose what takes their place");
};
const echangeAvec = (m) => {
  const L = echange,
    n = L.length;
  choisitOutil(OUTILS[0]);
  const a = K().inst.get(L[0]);
  if (!a) return dit("They are no longer on the map", true);
  essaie(() => {
    T.fait({ op: "swap", ids: L, model: m, ...(feux(m) ? { fire: true } : {}) });
    dit(`${n > 1 ? n + " objects are" : "It is"} now: ${ficheObjet(m).n}. Ctrl+Z brings the old back.`);
  });
  choisit(K().inst.get(L[0]));
  for (const id of L) R.choisi.add(id);
  V.sale.inst = true;
  POI.montre(tenables());
  reglages();
  change();
};
let nosVilles = null; // the towns made by hand : asked once, when the first town is selected
/** which model a town wears : those of the game, and those made by hand */
const allureVille = (i) => {
  const M = K().sc.modeles,
    s = html("select", { "aria-label": "Model of the town" }),
    o = (k, n) => html("option", { value: k, ...(k === i.m ? { selected: "" } : {}) }, n),
    g = (n, l) => (l.length ? [html("optgroup", { label: n }, ...l)] : []);
  const pose = () => {
    const P = Object.entries(K().sc.prefabs || {}).filter(([k]) => M["ville:" + k]),
      U = nosVilles?.length
        ? nosVilles
        : Object.keys(M)
            .filter((k) => k.startsWith("unique:"))
            .map((k) => ({ key: k.slice(7), ...M[k].own })),
      su =
        (FACTIONS?.length
          ? peuplesIci().some((q) => modelesDe(q).some((k) => "ville:" + k === i.m))
          : P.some(([k]) => "ville:" + k === i.m)) || U.some((q) => "unique:" + q.key === i.m);
    s.replaceChildren(
      ...(su ? [] : [o(i.m, Nom(NOMV(i.m.split(":")[1])))]),
      ...g(
        "Made by hand",
        U.map((q) => o("unique:" + q.key, Nom(q.town || q.key) + (q.level != null ? ", level " + q.level : ""))),
      ),
      ...(FACTIONS?.length
        ? peuplesIci().flatMap((q) =>
            g(
              PEUPLES[q].people,
              modelesDe(q)
                .filter((k) => peupleDuModele(k) === q)
                .map((k) => o("ville:" + k, NOMV(k))),
            ),
          )
        : g(
            "Of the game",
            P.map(([k, n]) => o("ville:" + k, n)),
          )),
    );
  };
  s.onchange = async () => {
    let m = s.value;
    const v = i.ville;
    s.disabled = true;
    try {
      if (m.startsWith("unique:") && nosVilles?.length) {
        if (!M[m]) dit("Bringing this town here. The first time takes a little while", false, 30000);
        const r = await fetch(`/api/carte/${nom}/towns`, {
            method: "POST",
            headers: { "x-cartographe": "1" },
            body: JSON.stringify({ key: m.slice(7) }),
          }),
          j = await r.json();
        if (!r.ok) throw Error(j.error);
        for (let n = 0; n < 200 && !K().sc.modeles[m]; n++) await new Promise((q) => setTimeout(q, 50));
      } else if (m.startsWith("ville:") && !(await amene(m.slice(6)))) return void reglages();
      essaie(() => {
        T.fait({ op: "model", town: v, model: m });
        dit("The town has its new face. Ctrl+Z brings the old one back");
      });
    } catch (e) {
      dit(e.message, true);
    }
    reglages();
  };
  chargeFactions();
  pose();
  if (!nosVilles)
    fetch("/api/towns")
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => [])
      .then((l) => {
        nosVilles = l;
        if (s.isConnected) pose();
      });
  return html("label", { class: "champ" }, html("span", { class: "quoi" }, icone("town")), s);
};
/** a town takes a quay on the nearest shore, or leaves it */
const quaiVille = (i) => {
  const v = K().villes.find((v) => v.nom === i.ville),
    n = v.en || v.nom,
    va = async (on) => {
      if (on && v.prefab && !v.unique) await portLa(v.prefab);
      essaie(() => {
        T.fait({ op: "harbour", town: v.nom, ...(on ? {} : { on: false }) });
        reglages();
        const w = K().villes.find((q) => q.nom === v.nom);
        w && vole(w.x, w.z);
        dit(
          on
            ? `${n} has its quay on the ${w.port.fleuve ? "river" : "sea"}. Ctrl+Z takes it back`
            : `${n} stands on dry land again`,
        );
      });
    };
  return explique(
    html(
      "button",
      { class: "fin", "aria-pressed": !!v.port, onclick: () => va(!v.port) },
      icone("harbour"),
      html("span", {}, v.port ? "Take it back from the shore" : "Make it a harbour"),
    ),
    {
      n: v.port ? "A harbour" : "Make it a harbour",
      a: "16 hexes of dry land and 3 of quay: two in the water, one on the beach. The town goes to the nearest shore where they fit.",
      cote: "gauche",
    },
  );
};
/** the coasts as they stand, counted once for each state of the map */
let coteM = null;
const coteC = () => {
  const c = K(),
    k = c.passe.length + ":" + c.passe.at(-1)?.op.id;
  if (coteM?.k !== k) coteM = { k, n: compteCotes(c) };
  return coteM.n;
};
/** the light of a land : the workshop (lumiere-vue.js). What is under the hand shows on the whole window before it is done */
let cielOu = "region",
  cielVu = null,
  coules = null;
const lumPortee = () => {
  const c = K(),
    rs = regionDe(c, paysC),
    r = rs && !rs.sea && !rs.void ? rs : null,
    ou = c.regions.length ? cielOu : "all",
    tout = ou === "all";
  return {
    c,
    r,
    ou,
    tout,
    terres:
      tout || !r
        ? []
        : ou === "province" && r.province
          ? c.regions.filter((q) => q.province === r.province && !q.sea && !q.void)
          : [r],
  };
};
/** the hand that moves a piece of land : its sheet says at once what goes, and what stands in the way */
const TERRE = mainDeTerre({
  carte: () => K(),
  val: val.land,
  dit: (m, mal) => dit(m, mal),
  relu: () => reglages(),
  pose: (op) =>
    essaie(() => {
      T.fait(op);
      const r = K().passe.at(-1);
      dit(
        [
          op.turn ? "The land is moved and turned" : "The land is moved",
          ...(r?.dit || []).filter((q) => typeof q === "string"),
        ].join(". ") + ". Ctrl+Z brings it back",
        null,
        6000,
      );
      change();
      return true;
    }),
});
function relisTerre() {
  if (outil.type !== "land") return;
  const m = TERRE.mots(),
    b = $("#pose-terre"),
    i = $("#reglages input[data-k=turn]");
  if (!b) return;
  b.disabled = !m.va;
  $("#mots-terre").textContent = m.t || "";
  $("#mal-terre").textContent = m.mal || "";
  if (i && +i.value !== val.land.turn && document.activeElement !== i) {
    i.value = val.land.turn;
    const c = i.closest(".champ");
    c.style.setProperty("--p", val.land.turn / 355);
    c.querySelector("output").textContent = Math.round(val.land.turn) + "\u00b0";
  }
}
const LUM = atelierLumiere({
  relu: () => {
    if (outil.id === "light") reglages();
  },
  dit: (m, mal, ms) => dit(m, mal, ms),
  montre: (q) => {
    cielVu = q ? pourEcran(reglagesCiel(q)) : null;
    change();
  },
  anneaux: (L) => {
    coules = L;
    change();
  },
  portee: () => {
    const { c, r, tout } = lumPortee();
    if (!tout && !r) return null;
    const l = tout ? c.campagne?.light : r.light;
    return { light: l || communDe(c), given: !!l, whole: tout };
  },
  pose: (q) => {
    const { tout, terres } = lumPortee();
    cielVu = null;
    essaie(() => T.fait({ op: "light", ...(tout ? { all: true } : { regions: terres.map((q) => q.id) }), light: q }));
    reglages();
    change();
  },
  survol: (e) => {
    const r = toile.getBoundingClientRect();
    if (
      document.elementFromPoint(e.clientX, e.clientY)?.closest("#panneau,aside,header,nav,dialog") ||
      e.clientX < r.left ||
      e.clientY < r.top ||
      e.clientX > r.right ||
      e.clientY > r.bottom
    )
      return 0;
    const p = R.touche(V, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height),
      q = p && regionEn(K(), ...p);
    return q && !q.sea && !q.void ? q.id : 0;
  },
  couvre: (L) => {
    const c = K();
    return cielOu !== "province"
      ? L
      : [
          ...new Set(
            L.flatMap((i) => {
              const r = regionDe(c, i);
              return r?.province
                ? c.regions.filter((q) => q.province === r.province && !q.sea && !q.void).map((q) => q.id)
                : [i];
            }),
          ),
        ];
  },
  verse: (L, q) => {
    cielVu = null;
    essaie(() => {
      T.fait({ op: "light", regions: L, light: q });
      paysC = L.at(-1);
      if (cielOu === "all") cielOu = "region";
      dit(L.length > 1 ? `${L.length} lands lit. Ctrl+Z takes it back` : "This land is lit. Ctrl+Z takes it back");
    });
    reglages();
    change();
  },
});
const feuilleL = () => {
  const c = K(),
    { r, ou, tout } = lumPortee(),
    F = [
      html(
        "div",
        { class: "portee" },
        [
          ["region", "This region"],
          ["province", "Its province"],
          ["all", "Whole map"],
        ].map(([k, n]) =>
          html(
            "button",
            {
              "aria-pressed": String(ou === k),
              disabled: k !== "all" && !c.regions.length,
              onclick: () => {
                cielOu = k;
                LUM.oublie();
                reglages();
                change();
              },
            },
            n,
          ),
        ),
      ),
    ];
  if (!tout && !r) {
    F.push(html("p", { class: "legende" }, "Click a land on the map to hold it."));
    return F;
  }
  F.push(
    html("h3", {}, tout ? "The whole map" : ou === "province" ? r.province || "No province" : NR(r)),
    ...LUM.panneau(),
  );
  return F;
};
/** the lands a light is being poured over : a ring of gold on each */
const versees = (li) => {
  if (!coules) return;
  const c = K(),
    L = centresR(c);
  for (const i of coules) {
    const q = L.get(i);
    if (!q) continue;
    const r = Math.max(1.6, cam.l * 0.03),
      P = Array.from({ length: 41 }, (_, k) => [
        q[0] + r * Math.cos((k * Math.PI) / 20),
        q[1] + r * Math.sin((k * Math.PI) / 20),
      ]);
    li.push(
      { P, large: Math.max(0.16, cam.l * 0.009), c: [0.12, 0.06, 0.02, 0.6] },
      { P, large: Math.max(0.09, cam.l * 0.005), c: [1, 0.84, 0.4, 1] },
    );
  }
};
let centresM = null;
const centresR = (c) => {
  if (centresM?.a !== c.regions) {
    const S = new Map();
    const a = c.C.P.a;
    for (let k = 0; k < a.length; k += 3) {
      if (!a[k]) continue;
      const q = S.get(a[k]) || [0, 0, 0],
        [x, z] = c.centre(k % c.W, (k / c.W) | 0);
      q[0] += x;
      q[1] += z;
      q[2]++;
      S.set(a[k], q);
    }
    const m = new Map();
    for (const [i, [x, z, n]] of S) {
      const r = regionDe(c, i),
        v = r && villeR(r);
      m.set(i, v ? [v.x, v.z] : [x / n, z / n]);
    }
    centresM = { a: c.regions, m };
  }
  return centresM.m;
};
const feuilleC = () => {
  const n = coteC();
  if (!n.n) return [html("p", { class: "legende" }, "No coast yet: paint a sea first, with Lakes and seas.")];
  const pc = (v) => Math.round((100 * v) / n.n) + "%",
    choisit = (all) => {
      dit("The shore is being read...");
      setTimeout(
        () =>
          essaie(() => {
            T.fait({ op: "coasts", ...(all ? { all: true } : {}), shape: true });
            reglages();
            dit((K().passe.at(-1)?.dit?.[0] || "The coasts are decided") + ". Ctrl+Z takes it back");
          }),
        60,
      );
    },
    d = n.nue < n.n;
  return [
    html(
      "div",
      {
        class: "rivage",
        role: "img",
        "aria-label": `${pc(n.plage)} beach, ${pc(n.falaise)} cliff, ${pc(n.nue)} undecided`,
      },
      ...[
        ["plage", n.plage],
        ["falaise", n.falaise],
        ["nue", n.nue],
      ]
        .filter((q) => q[1])
        .map(([c, v]) => html("i", { class: c, style: `flex-grow:${v}` })),
    ),
    html(
      "p",
      { class: "legende" },
      d
        ? `${pc(n.plage)} beach, ${pc(n.falaise)} cliff${n.nue ? `, ${pc(n.nue)} undecided` : ""}. The game's own great map has 25% of beach.`
        : "Nobody has decided this coast yet: no fleet can land on it.",
    ),
    ...(n.nue
      ? [
          explique(
            html(
              "button",
              { class: "fin", onclick: () => choisit(false) },
              icone("coast"),
              html("span", {}, d ? "Decide what is left" : "Decide it from the shore"),
            ),
            {
              n: "Decide it from the shore",
              a: "Low open ground becomes a beach, here and there, never at the gates of a town. The rest becomes a cliff. What you painted stays.",
              cote: "gauche",
            },
          ),
        ]
      : []),
    ...(d
      ? [
          explique(
            html(
              "button",
              { class: "fin", onclick: () => choisit(true) },
              icone("coast"),
              html("span", {}, "Decide it all anew"),
            ),
            {
              n: "Decide it all anew",
              a: "Forgets every beach and cliff, yours too, and reads the shore again.",
              cote: "gauche",
            },
          ),
        ]
      : []),
  ];
};
/** the shore under the tool : sand, rock, or a broken red line where nobody has decided */
let traitsC = null;
const rivages = (li) => {
  if (!geste && coteM && coteM.k !== K().passe.length + ":" + K().passe.at(-1)?.op.id) {
    coteC();
    reglages();
  }
  const r = Math.min(cam.l * 1.1, 60),
    pas = r * 0.2,
    k = [
      Math.round(cam.x / pas),
      Math.round(cam.z / pas),
      r.toFixed(0),
      K().passe.length,
      K().passe.at(-1)?.op.id,
      geste?.op?.points?.length,
    ].join();
  if (traitsC?.k !== k) traitsC = { k, L: traitsDeCote(K(), cam.x, cam.z, r) };
  const g = Math.max(0.09, cam.l * 0.006);
  for (const { P, m } of traitsC.L) {
    li.push(
      { P, large: g * 1.9, c: [0.1, 0.06, 0.03, 0.5] },
      {
        P,
        large: g,
        c: m === 1 ? [1, 0.84, 0.4, 1] : m === 2 ? [0.6, 0.58, 0.7, 1] : [0.86, 0.2, 0.12, 0.95],
        tirets: m ? 0 : 1,
      },
    );
  }
};
/** linked copies (jumeaux.js) : one piece alone after a double click, one more copy at each click, the next copy of the set */
let clicT = 0,
  clicId = null;
const deuxFois = (id) => {
  const n = performance.now(),
    o = clicId === id && n - clicT < 400 && R.choisi.size > 1 && !!K().inst.get(id)?.t?.group;
  clicT = n;
  clicId = id;
  return o;
};
const piece = (i) => {
    choisi = i.id;
    R.choisi.clear();
    R.choisi.add(i.id);
    V.sale.inst = true;
    POI.montre(tenables());
    reglages();
    change();
  },
  lienIci = () => {
    const L = [...R.choisi].map((id) => K().inst.get(id)),
      i = L.find((q) => q?.t?.set),
      d = lienDe(K(), i);
    return (
      d && {
        ...d,
        i,
        neufs: L.filter((q) => q && !q.t?.set),
        whole: L.length >= d.parts,
        autres: L.some((q) => q?.t?.set && q.t.group !== d.group),
      }
    );
  };
const relie = (plus) =>
  essaie(() => {
    T.fait({ op: "link", targets: [...R.choisi], ...plus });
    const i = K().inst.get(choisi);
    if (i) choisit(i);
    if (!plus && lienIci()?.copies === 1)
      dit("Linked. Copy it, or place another: what you change in one, the others follow", null, 5200);
  });
const pose1 = (sol) =>
  essaie(() => {
    const l = lienIci();
    if (!l) return void (tamponne = null);
    T.fait({ op: "stamp", like: l.i.id, x: r3(sol[0]), z: r3(sol[1]) });
    choisit([...K().inst.values()].at(-1));
  });
const suivante = () => {
  const l = lienIci();
  if (!l) return;
  const G = [...copies(K(), l.set)],
    n = G[(G.findIndex(([g]) => g === l.group) + 1) % G.length][1],
    i = [...n.values()][0];
  choisit(i);
  vole(i.p[0], i.p[2], but.l);
};
/** the scenes composed by hand : they live beside the maps, and each gesture that places one carries it whole */
const MIENNES = {},
  sceneQ = (k) => MIENNES[k] || SCENES[k],
  scenesMoi = (q) =>
    fetch("/api/scenes", { method: "POST", headers: { "x-cartographe": "1" }, body: JSON.stringify(q) }).then(
      async (r) => {
        const j = await r.json();
        if (!r.ok) throw Error(j.error);
        return j;
      },
    );
fetch("/api/scenes")
  .then((r) => (r.ok ? r.json() : {}))
  .then((L) => {
    Object.assign(MIENNES, L);
    if (outil.id === "scene") reglages();
  })
  .catch(() => {});
const gardeScene = (q) =>
    scenesMoi(q)
      .then(({ key, ...s }) => {
        MIENNES[key] = s;
        return key;
      })
      .catch((e) => {
        dit(e.message, true);
        return null;
      }),
  prendScene = (k) => {
    val.scene.scene = k;
    garde("scenes-land", "mine");
    choisitOutil(OUTILS.find((o) => o.id === "scene"));
    reglages();
    if (jeuLa) amene(k, "scene:");
    dit(`${MIENNES[k].name} is with your scenes. Click where the next one stands`, false, 6000);
  };
function nommeScene() {
  let q;
  try {
    q = sceneDe(K(), R.choisi, "My scene");
  } catch (e) {
    return dit(e.message, true);
  }
  const I = html("input", {
      type: "text",
      maxlength: 40,
      value: "",
      placeholder: "Old mill, border post\u2026",
      "aria-label": "Name of the scene",
    }),
    fait = () =>
      gardeScene({ ...q, name: I.value || "My scene" }).then((k) => {
        if (k) {
          boite.close();
          prendScene(k);
        }
      });
  I.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === "Enter") fait();
  };
  ouvreBoite(
    false,
    html("h2", {}, "Make a scene of it"),
    html(
      "p",
      {},
      `${q.parts.length} objects, as they stand now. You will find it in Scenes, on every map, and you can give it to a friend as one small file.`,
    ),
    html("label", { class: "champ" }, I),
    html(
      "div",
      { class: "rang" },
      html("button", { class: "fin", onclick: () => boite.close() }, html("span", {}, "Not now")),
      html("button", { class: "fin", onclick: fait }, html("span", {}, "Keep it")),
    ),
  );
  I.focus();
}
/** what the sheet of a selection says of it : nothing for one plain object, one button for several, the whole story for a linked copy */
function feuilleLien(ferme) {
  const l = lienIci(),
    n = R.choisi.size,
    L = [...R.choisi].map((id) => K().inst.get(id)),
    b = (t, f, x = {}) => html("button", { class: "fin", onclick: f, ...x }, html("span", {}, t));
  if (l?.autres) return [];
  if (!l)
    return n < 2 || L.some((i) => !i || i.ville || i.s === "mont")
      ? []
      : [
          html(
            "section",
            { class: "jumeaux" },
            html("p", {}, "Need the same farm in many places? Link it: change one copy later, and all of them follow."),
            b("Make it a linked set", () => relie(), { disabled: ferme }),
            html("p", {}, "Or keep it with your scenes: place it on any map, and share it."),
            b("Make a scene of it", nommeScene),
          ),
        ];
  const k = l.copies - 1;
  return [
    html(
      "section",
      { class: "jumeaux" },
      html("h3", {}, "Linked set"),
      html(
        "p",
        {},
        l.neufs.length
          ? "Some of these are not in the set yet."
          : k
            ? l.whole
              ? "Moved whole, this copy goes alone. Double-click a piece to change it in every copy."
              : "What you do to this piece is done in every copy."
            : "This is the only copy for now.",
      ),
      html(
        "p",
        { class: "legende" },
        `${l.parts} pieces`,
        " \u00b7 ",
        l.copies > 1 ? `${l.copies} copies on this map` : "one copy on this map",
      ),
      html(
        "div",
        { class: "rang" },
        ...(l.neufs.length
          ? [b("Add them to the set", () => relie(), { disabled: ferme })]
          : [
              b(
                "Place another",
                () => {
                  tamponne = tamponne ? null : l.i.id;
                  reglages();
                  if (tamponne) dit("Click where it goes. Escape when you are done", null, 5200);
                },
                { "aria-pressed": !!tamponne },
              ),
              ...(k ? [b("See the next one", suivante)] : []),
            ]),
        b("Let this one go", () => relie({ off: true }), {
          title: "It becomes an ordinary group: the other copies no longer change it",
        }),
      ),
    ),
  ];
}
const lie = () => {
  const L = [...R.choisi];
  if (L.length < 2) return dit("Hold Shift and click other objects first");
  const seul = K().inst.get(choisi)?.t?.group,
    un = seul && L.every((id) => K().inst.get(id)?.t?.group === seul);
  essaie(() => T.fait({ op: "move", targets: L, group: un ? null : "g" + Math.random().toString(36).slice(2, 8) }));
  dit(un ? "Each one on its own again" : L.length + " objects now move as one");
  reglages();
};
/** the sheet of what is selected : the same things the handles do, in figures */
function feuilleObjet(i) {
  const c = K(),
    L = [...R.choisi].filter((id) => c.inst.has(id)),
    n = L.length,
    t = tenueDe(c, i),
    mont = i.s === "mont",
    F = [],
    ferme = !!t.lock || L.some((id) => c.inst.get(id).t?.lock),
    o = { id: "sel" },
    v = (val.sel =
      n > 1
        ? { yaw: 0, scale: 1, lift: 0 }
        : {
            yaw: ((t.rot[1] % 360) + 360) % 360,
            scale: Math.max(...t.size),
            lift: t.lift,
            pitch: t.rot[0],
            roll: t.rot[2],
            lean: t.lean || 0,
            sx: t.size[0],
            sy: t.size[1],
            sz: t.size[2],
          }),
    m0 = Math.max(...t.size),
    deg = (q) => +(+q).toFixed(1) + "\u00b0";
  const regle = (k, nm, a, z, f, pas, op) => {
    const e = curseur(
        R_(k, nm, Math.min(a, v[k]), Math.max(z, v[k]), v[k], f, pas),
        o,
        () => vif({ op: "move", ...cible(), ...op(v[k]) }),
        () => finVif(false),
      ),
      x = e.querySelector("input");
    x.disabled = ferme;
    x.onchange = () => finVif(false);
    return e;
  };
  if (n === 1 && !mont)
    F.push(
      ...rangee(
        { hold: t.hold },
        "hold",
        [
          { v: "ground", n: "Held by the ground: it rises and sinks with it", i: "grounded" },
          { v: "fixed", n: "Hung at its own height: the ground moves under it", i: "hung" },
          { v: "on", n: "Standing on another object: it goes where that one goes", i: "standing" },
        ],
        "tenue",
        () => {},
      ),
    );
  F.push(
    regle(
      "lift",
      t.hold === "fixed"
        ? "Height"
        : t.hold === "on"
          ? "Height above what it stands on"
          : n > 1
            ? "Raise or sink them"
            : "Height above the ground",
      -2,
      8,
      (q) =>
        Math.abs(q) < 0.03 && t.hold !== "fixed" && n === 1
          ? t.hold === "on"
            ? "foot"
            : "ground"
          : (q > 0 && t.hold !== "fixed" ? "+" : "") + (+q).toFixed(2),
      0.02,
      (q) => (n > 1 ? { raise: r3(q) } : { lift: r3(q) }),
    ),
    regle("yaw", n > 1 ? "Turn them" : "Facing", n > 1 ? -180 : 0, n > 1 ? 180 : 359, deg, 1, (q) =>
      n > 1 ? { turn: r3(q) } : { rot: [t.rot[0], r3(q), t.rot[2]] },
    ),
    regle("scale", "Size", 0.1, 3, pct, 0.01, (q) =>
      n > 1 ? { grow: r3(q) } : { size: t.size.map((w) => r3((w * q) / m0)) },
    ),
  );
  if (n === 1) {
    const champ = (j, nm) => {
      const x = html("input", { type: "number", step: 0.01, value: r3(i.p[j]), disabled: ferme, "aria-label": nm }),
        pose = () => {
          const q = +x.value;
          if (x.value === "" || !Number.isFinite(q) || Math.abs(q - i.p[j]) < 5e-4) return;
          vif({ op: "move", ...cible(), x: j ? i.p[0] : q, z: j ? q : i.p[2] });
        };
      x.oninput = pose;
      x.onchange = () => finVif(false);
      x.onkeydown = (e) => {
        e.stopPropagation();
        if (e.key === "Enter") x.blur();
        if (e.key === "Escape") {
          finVif(true);
          reglages();
        }
      };
      return html("label", {}, html("span", {}, nm), x);
    };
    F.push(html("div", { class: "position" }, champ(0, "East"), champ(2, "North")));
  }
  if (n === 1 && !mont)
    F.push(
      regle(
        "lean",
        "Follows the slope",
        0,
        1,
        (q) => (q < 0.03 ? "upright" : pct(q)),
        0.05,
        (q) => ({ lean: r3(q) }),
      ),
    );
  if (n === 1 && POI.bascule())
    F.push(
      ...(mont
        ? []
        : [
            regle("pitch", "Tip forward or back", -180, 180, deg, 1, (q) => ({ rot: [r3(q), t.rot[1], t.rot[2]] })),
            regle("roll", "Tip to one side", -180, 180, deg, 1, (q) => ({ rot: [t.rot[0], t.rot[1], r3(q)] })),
          ]),
      ...["sx", "sy", "sz"].map((k, j) =>
        regle(k, ["Width", "Tallness", "Depth"][j], 0.05, 3, pct, 0.01, (q) => ({
          size: t.size.map((w, u) => (u === j ? r3(q) : w)),
        })),
      ),
    );
  const a = (i, nm, d, f, x = {}) =>
    explique(html("button", { class: "u", "aria-label": nm, onclick: f, ...x }, trait(i)), {
      n: nm,
      cote: "bas",
      ...d,
    });
  F.push(
    html(
      "div",
      { class: "gestes" },
      a(
        "tilt",
        "Every angle, every side",
        { a: "Two more rings to tip it over, and its width, height and depth one by one." },
        () => {
          POI.bascule(!POI.bascule());
          garde("tilt", POI.bascule() ? 1 : 0);
          reglages();
          change();
        },
        { "aria-pressed": POI.bascule(), disabled: n > 1 },
      ),
      a(
        "fall",
        "Put it down",
        { a: "On the ground, straight again." },
        () =>
          essaie(() => {
            T.fait({
              op: "move",
              ...cible(),
              ...(n > 1
                ? { raise: -(c.inst.get(choisi).t?.lift || 0) }
                : { hold: "ground", lift: 0, ...(mont ? {} : { rot: [0, t.rot[1], 0] }) }),
            });
            reglages();
          }),
        { disabled: ferme },
      ),
      ...(mont
        ? []
        : [
            a(
              "bed",
              "Bring the ground to it",
              { a: "It does not move: the ground rises or sinks to its foot, and joins the land around." },
              () =>
                essaie(() => {
                  T.fait({ op: "bed", ...cible() });
                  reglages();
                }),
              { disabled: ferme },
            ),
          ]),
      a("copy", "Copy", { t: "Ctrl+D" }, double),
      a(
        "group",
        "Hold together",
        { t: "Ctrl+G", a: "Shift and click takes several: they then move as one. Again, and each is on its own." },
        lie,
        { "aria-pressed": !!t.group, disabled: n < 2 },
      ),
      ...(L.some((id) => feux(c.inst.get(id).m))
        ? [
            a(
              "flame",
              t.fire ? "Put it out" : "Light it",
              { a: "The flame or the smoke stands on it as in the game, and follows it." },
              () =>
                essaie(() => {
                  T.fait({ op: "move", ...cible(), fire: !t.fire });
                  reglages();
                }),
              { "aria-pressed": !!t.fire, disabled: ferme },
            ),
          ]
        : []),
      a("dropper", "Place more like it", { t: "O" }, () => prendObjet(i)),
      a("same", "Select all like it", { a: "Every one of the same object on the map." }, () => semblables(i)),
      a(
        "swap",
        n > 1 ? "Replace them all" : "Replace it",
        { a: "Another object takes the place, facing the same way and filling the same room." },
        remplace,
        { disabled: ferme },
      ),
      a(
        ferme ? "lock" : "unlock",
        ferme ? "Unlock" : "Lock",
        { a: "Locked, it cannot be moved or removed by mistake." },
        () =>
          essaie(() => {
            T.fait({ op: "move", ...cible(), lock: !ferme });
            POI.montre(tenables());
            reglages();
          }),
        { "aria-pressed": ferme },
      ),
    ),
  );
  F.push(...feuilleLien(ferme));
  F.push(
    html("p", { class: "legende" }, n > 1 ? `${n} objects` : i.m.split("/").pop()),
    html(
      "button",
      { class: "fin", onclick: supprime, disabled: ferme },
      sceau("retire"),
      html("span", {}, n > 1 ? "Remove them" : "Remove"),
      html("kbd", {}, "Del"),
    ),
  );
  const T3 = F.find((e) => e.classList?.contains("tenue"));
  if (T3)
    T3.querySelectorAll("button").forEach((x, j) => {
      x.disabled = ferme;
      x.onclick = () => tient(i, ["ground", "fixed", "on"][j]);
    });
  return F;
}
/** the way it holds changes, never where it is : the figure is worked out again */
function tient(i, h) {
  const c = K(),
    t = tenueDe(c, i),
    y = c.yDe(i);
  if (h === t.hold) return;
  if (h === "ground") essaie(() => T.fait({ op: "move", target: i.id, hold: h, lift: r3(y - c.haut(i.p[0], i.p[2])) }));
  else if (h === "fixed") essaie(() => T.fait({ op: "move", target: i.id, hold: h, lift: r3(y) }));
  else {
    let p = null,
      d0 = 1e9;
    for (const q of c.inst.values()) {
      if (q === i || q.s === "mont" || q.t?.on === i.id) continue;
      const d = Math.hypot(q.p[0] - i.p[0], q.p[2] - i.p[2]);
      if (d < c.rayon(q) + 0.15 && d < d0) {
        d0 = d;
        p = q;
      }
    }
    if (!p) return (dit("Drag it over another object first: a tower, a house, a rock", true), reglages());
    essaie(() => {
      T.fait({ op: "move", target: i.id, hold: h, on: p.id, lift: r3(y - c.yDe(p)) });
      dit("It now stands on: " + nomObjet(p));
    });
  }
  reglages();
}

// ================================================================ sheet of the current tool
/** the number at the end of a slider is a field too : click it, type, Enter. Escape leaves it as it was */
const tapable = (s, c, lis, pose) => {
  s.tabIndex = 0;
  s.classList.add("tapable");
  s.setAttribute("role", "button");
  s.title = "Click to type a value";
  const ouvre = () => {
    if (s.querySelector("input") || s.closest("label")?.querySelector("input[type=range]")?.disabled) return;
    const p = /%/.test(c.f(c.max)) ? 100 : 1,
      i = html("input", {
        type: "text",
        inputMode: "decimal",
        value: String(+(lis() * p).toFixed(3)),
        "aria-label": c.n,
      });
    let fini = false;
    const clos = (bon) => {
      if (fini) return;
      fini = true;
      const v = parseFloat(i.value.replace(",", ".")) / p;
      s.textContent = c.f(lis());
      if (bon && Number.isFinite(v)) pose(v);
    };
    i.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Enter") {
        e.preventDefault();
        clos(true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        clos(false);
      }
    };
    i.onblur = () => clos(true);
    i.onclick = i.onpointerdown = (e) => e.stopPropagation();
    s.replaceChildren(i);
    i.focus();
    i.select();
  };
  s.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    ouvre();
  };
  s.onkeydown = (e) => {
    if (e.target === s && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      e.stopPropagation();
      ouvre();
    }
  };
};
const curseur = (c, o, apres, fin) => {
  const v = val[o.id],
    s = html("output", {}, c.f(v[c.k])),
    i = html("input", {
      type: "range",
      min: c.min,
      max: c.max,
      step: c.pas,
      value: v[c.k],
      "aria-label": c.n,
      "data-k": c.k,
    }),
    e = html("label", { class: "champ", "data-d": c.k }),
    p = () => e.style.setProperty("--p", (i.value - c.min) / (c.max - c.min));
  p();
  i.oninput = () => {
    v[c.k] = +i.value;
    s.textContent = c.f(v[c.k]);
    p();
    change();
    apres?.();
  };
  tapable(
    s,
    c,
    () => v[c.k],
    (q) => {
      v[c.k] = fin ? q : borne(q, c.min, c.max);
      i.value = v[c.k];
      s.textContent = c.f(v[c.k]);
      p();
      change();
      apres?.();
      fin?.();
    },
  );
  e.append(
    explique(html("span", { class: "quoi" }, icone(c.k)), {
      i: c.k,
      n: c.n,
      cote: "gauche",
      t: ["radius", "width", "yaw"].includes(c.k) && o.id !== "sel" ? "Shift + wheel" : null,
    }),
    i,
    s,
  );
  return e;
};
const vignettes = new Map(),
  vignette = (m) => {
    if (!vignettes.has(m)) {
      vignettes.set(m, R.vignette(m, 160).toDataURL("image/jpeg", 0.88));
      besoin = true;
    }
    return vignettes.get(m);
  },
  aDessiner = [];
let dessineT = null;
/** pictures drawn here one at a time, so that the map keeps moving */
const dessine = (m, im) => {
  if (vignettes.has(m)) return void (im.src = vignettes.get(m));
  aDessiner.push([m, im]);
  const suit = () => {
    dessineT = null;
    if (!geste) {
      const q = aDessiner.shift();
      if (q?.[1].isConnected || (q && vignettes.has(q[0]))) q[1].src = vignette(q[0]);
    }
    if (aDessiner.length) dessineT = setTimeout(suit, 12);
  };
  dessineT ||= setTimeout(suit, 12);
};
const pipe = (v) => {
  if (v && outil.id !== "place") choisitOutil(OUTILS.find((o) => o.id === "place"));
  pipette = v;
  [...document.querySelectorAll(".etagere [aria-label]")]
    .find((e) => enAnglais(e, "aria-label") === "Take one from the map")
    ?.setAttribute("aria-pressed", v);
  if (v) dit("Point at an object that stands on the map", false, 4000);
  pointeur();
  change();
};
/** an object of the map comes into the hand, turned, sized and raised as it stands */
const prendObjet = (i) => {
  pipette = false;
  const t = tenueDe(K(), i),
    v = val.place;
  Object.assign(v, {
    model: i.m,
    yaw: (Math.round((((t.rot[1] % 360) + 360) % 360) / 5) * 5) % 360,
    scale: Math.max(...t.size),
    size: Math.abs(t.size[0] - t.size[1]) + Math.abs(t.size[1] - t.size[2]) > 0.002 ? [...t.size] : null,
    rot: t.rot[0] || t.rot[2] ? [...t.rot] : null,
    lift: t.hold === "ground" ? t.lift : 0,
    lean: t.lean || 0,
    base: null,
  });
  choisitOutil(OUTILS.find((o) => o.id === "place"));
  dit(ficheObjet(i.m).n + " is in your hand");
};
const ETAL = etagere({
  sc: b.sc,
  nom,
  kingdom: false,
  inst: () => K().inst.values(),
  dessine,
  vignette,
  vignetteDe: (m) => (b.sc.modeles[m] ? vignette(m) : null),
  dit,
  explique,
  courant: () => val.place?.model,
  pipette: () => pipe(!pipette),
  pipetteOn: () => pipette,
  prend: (m) => {
    if (echange) return echangeAvec(m);
    const v = val.place,
      mont = b.sc.modeles[m].sorte === "mont";
    if (v.model !== m)
      Object.assign(v, {
        model: m,
        scale: mont ? 0.8 : vie(m)?.size || (estMarque(m) ? Math.min(3, tailleMarque(m)) : 1),
        lean: mont ? 0 : pente(m),
        lift: vie(m)?.k === "lamp" ? 0.3 : 0,
        size: null,
        rot: null,
        base: null,
      });
    if (outil.id === "place") reglages();
    change();
  },
});
/** what a ground is like up close, read off the game's own picture of it : coarse or even, and the coloured dots that make a meadow look spotted from afar */
const grains = new Map(),
  grain = (k) => {
    if (grains.has(k)) return grains.get(k);
    let pire = 0,
      rude = 0,
      n = 0;
    for (const s of ["", "0", "1", "2", "3"]) {
      const r = b.sc.sols[b.sc.noms_sols[k + s]];
      if (r == null) continue;
      let m = 0,
        y1 = 0,
        y2 = 0,
        N = 0,
        rouge = 0;
      for (const tour of [0, 1])
        for (let i = 0; i < 262144; i += 7) {
          const q = (r * 262144 + i) * 4,
            R = b.textures[q],
            G = b.textures[q + 1],
            B = b.textures[q + 2];
          if (!tour) {
            const y = 0.3 * R + 0.59 * G + 0.11 * B;
            m += R;
            y1 += y;
            y2 += y * y;
            N++;
          } else if (R > G * 1.45 && R > 95 && R - m / N > 25) rouge++;
        }
      pire = Math.max(pire, rouge / N);
      rude += Math.sqrt(Math.max(0, y2 / N - (y1 / N) ** 2));
      n++;
    }
    const d = [
      pire > 0.012 ? "dotted with red: small touches only" : "",
      rude / n > 12 ? "coarse" : rude / n < 5 ? "even" : "",
    ]
      .filter(Boolean)
      .join(", ");
    grains.set(k, d);
    return d;
  };
function textures(v) {
  const n = [...new Set(Object.keys(b.sc.noms_sols).map((k) => k.replace(/\d$/, "")))].filter(
      (k) => b.sc.sols[b.sc.noms_sols[k + "1"] ?? b.sc.noms_sols[k + "0"] ?? b.sc.noms_sols[k]] != null,
    ),
    leg = html("p", {}),
    dis = (k) => {
      const g = grain(k);
      leg.textContent = k.replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase()) + (g ? ": " + g : "");
    };
  dis(v.texture);
  return [
    html(
      "div",
      { class: "textures" },
      n.map((k) => {
        if (!vignettes.has(k)) {
          const r = b.sc.sols[b.sc.noms_sols[k + "1"] ?? b.sc.noms_sols[k + "0"] ?? b.sc.noms_sols[k]],
            c = document.createElement("canvas");
          c.width = c.height = 96;
          const x = c.getContext("2d"),
            d = x.createImageData(96, 96);
          for (let j = 0; j < 96; j++)
            for (let i = 0; i < 96; i++) {
              const q = (r * 262144 + (j * 4 * 512 + i * 4)) * 4;
              d.data.set([b.textures[q], b.textures[q + 1], b.textures[q + 2], 255], (j * 96 + i) * 4);
            }
          x.putImageData(d, 0, 0);
          vignettes.set(k, c.toDataURL("image/jpeg", 0.85));
        }
        const n = k.replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase());
        return explique(
          html(
            "button",
            {
              "aria-label": n,
              "aria-pressed": v.texture === k,
              style: `background-image:url(${vignettes.get(k)})`,
              onclick: (e) => {
                v.texture = k;
                dis(k);
                parmi(e.currentTarget.parentNode, e.currentTarget);
              },
            },
            cachet(),
          ),
          { img: vignettes.get(k), n, cote: "gauche" },
        );
      }),
    ),
    leg,
  ];
}
/** a row of pictures, one chosen ; its name is written underneath */
function rangee(v, k, l, cls = "", apres, avant = "") {
  const leg = html("p", { class: "legende" }),
    G = html("div", { class: "choix " + cls, role: "group" }),
    dis = () => {
      leg.textContent = avant + (l.find((q) => q.v === v[k])?.n || (v[k] === "auto" ? "" : v[k]) || "");
    };
  G.append(
    ...l.map((q) =>
      tuile(
        { ...q, cote: "gauche" },
        {
          "aria-pressed": v[k] === q.v,
          onclick: (e) => {
            v[k] = q.v;
            parmi(G, e.currentTarget);
            dis();
            apres?.();
            change();
          },
        },
      ),
    ),
  );
  dis();
  return [G, leg];
}
const nomDuPort = (k) => {
    const v = VILLES_DU_JEU.find((v) => modeleDePort(v) === k && v !== k);
    return v ? nomDuModele(v) + ", harbour" : null;
  },
  imageVille = (k) => {
    const m = "ville:" + k;
    if (!b.sc.modeles[m]) return "/api/objet?m=" + encodeURIComponent(m);
    if (!vignettes.has(m)) {
      vignettes.set(m, R.vignette(m, 160).toDataURL("image/jpeg", 0.88));
      besoin = true;
    }
    return vignettes.get(m);
  },
  NOMV = (k) =>
    nomDuModele(k) ||
    nomDuPort(k) ||
    k
      .replace(/_level_\d|_\d$/g, "")
      .replaceAll("_", " ")
      .replace(/^\w/, (c) => c.toUpperCase())
      .replace("Bretonnia major", "Bretonnian city")
      .replace("Bretonnia minor", "Bretonnian village")
      .replace("major", "hold")
      .replace("minor", "outpost");
/** what a river will do to an army, said while it is being chosen : the same rule as the gesture (noyau.js, river) */
const passageDe = (v) =>
    v.crossable === "no" || (!v.crossable && v.width > 1.1)
      ? (v.crossable ? "" : "At this width it stops armies. ") +
        "Give it a bridge, or a ramp of stones, where they must pass."
      : (v.crossable ? "" : "At this width armies wade it. ") +
        "A brook costs them little, a wide river most of a turn. They never stop in the water.",
  direPassage = () => {
    const p = $("#passage");
    if (p) p.textContent = passageDe(val.river);
  };
// ---- whose town it is : a people, one of its towns, then one of its factions
/** the peoples whose towns can stand here : all of them when the game is on this computer, else those this map holds */
const peuplesIci = () =>
  Object.keys(PEUPLES)
    .filter((k) => FACTIONS?.length || modelesDe(k).length)
    .sort((p, q) => PEUPLES[p].people.replace("The ", "").localeCompare(PEUPLES[q].people.replace("The ", ""), "en"));
/** the towns of a people : its city, its town, those made for one place, and what this map brought with it */
function modelesDe(k) {
  const M = b.sc.modeles,
    jeu = FACTIONS?.length,
    L = villesDe(k)
      .map((t) => t[0])
      .filter((m) => jeu || M["ville:" + m]);
  return [
    ...L,
    ...Object.keys(b.sc.prefabs || {}).filter(
      (m) =>
        M["ville:" + m] &&
        !L.includes(m) &&
        peupleDuModele(m) === k &&
        !(jeu && villesDe(k).some((t) => t[0].replace(/\d+$/, "") === m.replace(/\d+$/, ""))),
    ),
  ];
}
/** the first people shown : the one most towns of this map belong to, else the last one chosen */
function premierPeuple() {
  const n = {};
  for (const v of K().villes) {
    const p = v.peuple_choisi || peupleDuModele(v.prefab);
    if (p) n[p] = (n[p] || 0) + 1;
  }
  const I = peuplesIci(),
    d = Object.keys(n).sort((p, q) => n[q] - n[p])[0],
    g = garde("people");
  return I.includes(d) ? d : I.includes(g) ? g : I.includes("emp") ? "emp" : I[0] || "brt";
}
function prendPeuple(v, k) {
  const grand = v.prefab && rangDuModele(v.prefab) === "majeure",
    L = modelesDe(k);
  v.people = k;
  v.prefab = L.find((m) => (rangDuModele(m) === "majeure") === !!grand) || L[0] || "";
  const f = (FACTIONS || []).find((q) => q.name === v.dukedom || q.key === v.dukedom);
  if (v.dukedom && f && f.people !== PEUPLES[k].people) v.dukedom = "";
  amene(v.prefab);
}
/** a town this map has never had is fetched in the game, once */
const enRoute = new Map(),
  estLa = (m) =>
    m.startsWith("bois:")
      ? !!b.sc.bois?.includes(m.slice(5))
      : m.startsWith("pays:")
        ? paysLa(m.slice(5))
        : m.startsWith("scene:")
          ? paysVus.has(m) || piecesDe([sceneQ(m.slice(6)) || "farm"]).every((q) => b.sc.modeles[q])
          : !!b.sc.modeles[m];
const paysVus = new Set(),
  paysLa = (k) =>
    paysVus.has(k) ||
    (modelesDuBiome(k).every((m) => b.sc.modeles[m]) && boisDuBiome(k).every((q) => b.sc.bois?.includes(q)));
function amene(k, sorte = "ville:") {
  const m = sorte + k,
    foret = sorte === "bois:",
    nomme = foret ? `trees: ${BOIS[k]?.name}` : sorte ? NOMV(k) : "object";
  if (!k || estLa(m)) return Promise.resolve(true);
  if (["pays:", "scene:"].includes(sorte) && !enRoute.has(m))
    enRoute.set(
      m,
      (async () => {
        const sc = sorte === "scene:",
          n = sc ? sceneQ(k).name : BIOMES[k].name;
        dit(
          sc
            ? `Fetching the pieces of this scene in the game: ${n}`
            : `Fetching ${n} in the game: its trees, rocks and mountains`,
          false,
          60000,
        );
        PAYS.attend(k, true);
        try {
          const r = await fetch(`/api/carte/${nom}/objets`, {
              method: "POST",
              headers: { "x-cartographe": "1" },
              body: JSON.stringify({ model: m }),
            }),
            j = await r.json();
          if (!r.ok) throw Error(j.error);
          const la = () =>
            (j.models || []).every((q) => (q.startsWith("bois:") ? b.sc.bois?.includes(q.slice(5)) : b.sc.modeles[q]));
          for (let i = 0; i < 600 && !la(); i++) await new Promise((q) => setTimeout(q, 50));
          paysVus.add(sc ? m : k);
          if (sc ? val.scene.scene === k : val.biome.land === k)
            dit(sc ? `${n}: click where it stands` : `${n} is ready: paint`);
          change();
          return true;
        } catch (e) {
          dit(e.message, true);
          return false;
        } finally {
          PAYS.attend(k, false);
          enRoute.delete(m);
        }
      })(),
    );
  if (!enRoute.has(m))
    enRoute.set(
      m,
      (async () => {
        dit(`Fetching the ${nomme} in the game`, false, 20000);
        try {
          const r = await fetch(`/api/carte/${nom}/objets`, {
              method: "POST",
              headers: { "x-cartographe": "1" },
              body: JSON.stringify({ model: m }),
            }),
            j = await r.json();
          if (!r.ok) throw Error(j.error);
          for (let n = 0; n < 200 && !estLa(m); n++) await new Promise((q) => setTimeout(q, 50));
          if (foret ? val.forest.species === k : val.town.prefab === k)
            dit(foret ? `${BOIS[k].name}: paint where it grows` : `The ${NOMV(k)} is ready: click where it stands`);
          change();
          return true;
        } catch (e) {
          dit(e.message, true);
          return false;
        } finally {
          enRoute.delete(m);
        }
      })(),
    );
  return enRoute.get(m);
}
function choixPeuple(v) {
  chargeFactions();
  if (!v.people || !peuplesIci().includes(v.people)) {
    v.people = premierPeuple();
    v.prefab = "";
  }
  if (!v.prefab || !modelesDe(v.people).includes(v.prefab)) {
    const L = modelesDe(v.people);
    v.prefab = L.find((m) => rangDuModele(m) !== "majeure") || L[0] || "";
  }
  return html(
    "label",
    { class: "champ" },
    html("span", { class: "quoi" }, icone("people")),
    html(
      "select",
      {
        "aria-label": "People",
        onchange: (e) => {
          prendPeuple(v, e.target.value);
          garde("people", v.people);
          reglages();
          change();
        },
      },
      ...peuplesIci().map((k) =>
        html("option", { value: k, ...(k === v.people ? { selected: "" } : {}) }, PEUPLES[k].people),
      ),
    ),
  );
}
/** who holds it : the shields we have, then every faction of this people, then anybody else */
let autreMaitre = false;
function choixMaitre(v) {
  const L = (FACTIONS || []).filter((f) => f.people === PEUPLES[v.people]?.people),
    n = (f) => (f.twin ? f.key : f.name),
    tenu = L.find((f) => n(f) === v.dukedom || f.key === v.dukedom),
    ecus = v.people === "brt" ? DUCHES.filter(ecu) : [],
    ailleurs = autreMaitre || (v.dukedom && !tenu && !ecus.includes(v.dukedom)),
    o = (k, t, s) => html("option", { value: k, ...(s ? { selected: "" } : {}) }, t),
    prets = L.filter((f) => f.start),
    reste = L.filter((f) => !f.start),
    pose = (k) => {
      autreMaitre = k === "\u0001";
      v.dukedom = autreMaitre ? "" : k;
      reglages();
      change();
      if (autreMaitre) $("#reglages input[list]")?.focus();
    };
  const sel = html(
    "label",
    { class: "champ" },
    html("span", { class: "quoi" }, icone("claim")),
    html(
      "select",
      { "aria-label": "Owner", onchange: (e) => pose(e.target.value) },
      o("", "Owner: a neighbour of its people", !v.dukedom && !ailleurs),
      ...(ecus.includes(v.dukedom) && !tenu ? [o(v.dukedom, v.dukedom, true)] : []),
      ...(prets.length
        ? [html("optgroup", { label: "Ready to start" }, ...prets.map((f) => o(n(f), nomF(f), f === tenu)))]
        : []),
      ...(reste.length
        ? [html("optgroup", { label: "No lord to start with yet" }, ...reste.map((f) => o(n(f), nomF(f), f === tenu)))]
        : []),
      o("\u0001", "Somebody else\u2026", !!ailleurs),
    ),
  );
  return [
    ...(ecus.length
      ? [
          rangee(
            v,
            "dukedom",
            ecus.map((d) => ({ v: d, n: d, img: ecu(d) })),
            "ecus",
            () => {
              autreMaitre = false;
              reglages();
            },
          )[0],
        ]
      : []),
    sel,
    ...(ailleurs
      ? [
          html(
            "label",
            { class: "champ" },
            html("span", { class: "quoi" }),
            html("input", {
              type: "text",
              "aria-label": "Another owner",
              placeholder: "A name, or any faction of the game",
              value: v.dukedom || "",
              maxlength: 120,
              list: "lesmaitres",
              onchange: (e) => {
                v.dukedom = nomMaitre(e.target.value).nom;
                reglages();
                change();
              },
            }),
          ),
          listeMaitres(K()),
        ]
      : []),
  ];
}
let dernierO = null;
const PAYS = etalPays({
  v: val.biome,
  explique,
  prend: (k) => {
    garde("land", k);
    reglages();
    if (jeuLa) amene(k, "pays:");
  },
});
$("#vue").append(PAYS.boite);
const vieIci = () => jaugeDeVie(K(), val.biome.land, cam.x, cam.z);
let vieT = 0;
const relisVie = () => {
  clearTimeout(vieT);
  vieT = setTimeout(() => {
    if (outil.id === "biome") $("#vie")?.replaceChildren(vieIci());
  }, 260);
};
function reglages(leger) {
  const o = outil,
    v = val[o.id],
    S = $("#reglages");
  if (leger) {
    for (const c of o.c || [])
      if (c.min != null) {
        const i = S.querySelector(`[data-k=${c.k}]`);
        if (i) {
          i.value = v[c.k];
          i.parentNode.style.setProperty("--p", (i.value - c.min) / (c.max - c.min));
          i.parentNode.querySelector("output").textContent = c.f(v[c.k]);
        }
      }
    return;
  }
  const t =
      o.id === "look" && objet()
        ? R.choisi.size > 1
          ? R.choisi.size + " objects"
          : nomObjet(objet())
        : o.id === "look" && larmee()
          ? larmee().nom
          : o.id === "look" && riviere()
            ? riviere().nom || "River"
            : o.id === "look" && larue()
              ? K().chemins.find((q) => q.nom && K().pres(q.P, ...rue.p)[0] < 0.8)?.nom || "Road"
              : echange
                ? "Replace"
                : o.t,
    neuf = dernierO !== o,
    F = [
      html(
        "h2",
        { class: neuf ? "neuf" : null },
        html("span", { class: "lettrine", "aria-hidden": "true" }, icone(o.id, "vif")),
        html("span", {}, t),
      ),
      html(
        "p",
        {},
        echange
          ? `Choose what takes the place of ${echange.length > 1 ? "these " + echange.length + " objects" : "this object"}. Each keeps its spot, its facing and its room.`
          : o.a,
      ),
    ],
    cases = [];
  dernierO = o;
  for (const c of o.c || []) {
    if ((c.si && !c.si(v)) || (o.id === "place" && c.k !== "model" && (!v.model || echange))) continue;
    if (c.choix)
      F.push(
        ...rangee(
          v,
          c.k,
          c.choix.map(([k, n, i]) => ({ v: k, n, i: i || k })),
          "",
          o.id === "road"
            ? () => {
                pts = [];
                pointeur();
                setTimeout(reglages);
              }
            : ["sculpt", "ground", "forest", "tint", "rules", "biome"].includes(o.id)
              ? () => setTimeout(reglages)
              : o.id === "dress"
                ? () => {
                    if (v.mode === "marks" && jeuLa)
                      (async () => {
                        for (const m of SEMES) if (!(await amene(m, ""))) return;
                        dit("The marks are here: brush the land");
                      })();
                  }
                : o.id === "river"
                  ? direPassage
                  : undefined,
        ),
      );
    else if (c.bois) {
      F.push(
        html("h3", {}, "Woods of other lands"),
        ...(!jeuLa
          ? [
              html(
                "p",
                { class: "legende" },
                "Jungle, desert, Chaos and more: their trees come from the game, which was not found on this computer.",
              ),
            ]
          : rangee(
              v,
              c.k,
              Object.keys(BOIS).map((k) => ({ v: k, n: BOIS[k].name, i: "forest", img: `/api/objet?m=bois:${k}` })),
              "villes",
              () => {
                amene(v.species, "bois:");
                setTimeout(reglages);
              },
            )),
      );
    } else if (c.peuple) F.push(choixPeuple(v));
    else if (c.modeles)
      F.push(
        ...rangee(
          v,
          c.k,
          modelesDe(v.people).map((k) => ({ v: k, n: NOMV(k), img: imageVille(k) })),
          "villes",
          () => amene(v.prefab),
        ),
      );
    else if (c.tient) F.push(...choixMaitre(v));
    else if (c.scenes)
      F.push(
        choixScene({
          v,
          jeu: jeuLa,
          explique,
          own: MIENNES,
          garde: (q) =>
            q
              ? gardeScene(q).then((k) => k && prendScene(k))
              : dit("This file is not a scene of The Cartographer", true),
          retire: (k) =>
            scenesMoi({ remove: k })
              .then(() => {
                dit(`${MIENNES[k].name} is put away. What you placed stays on your maps`, false, 5000);
                delete MIENNES[k];
                if (val.scene.scene === k) val.scene.scene = "farm";
                reglages();
              })
              .catch((e) => dit(e.message, true)),
          prend: (k) => {
            if (jeuLa) amene(k, "scene:");
            reglages(true);
            change();
          },
        }),
      );
    else if (c.textures) F.push(...textures(v));
    else if (c.biblio) {
      if (echange)
        F.push(
          html(
            "button",
            { class: "fin", onclick: () => choisitOutil(OUTILS[0]) },
            trait("back"),
            html("span", {}, "Keep the old"),
            html("kbd", {}, "Esc"),
          ),
        );
      F.push(ETAL.contenu());
      if (v.model && !echange)
        F.push(
          html(
            "p",
            { class: "enmain" },
            html("span", {}, ficheObjet(v.model).n),
            html("small", {}, "in your hand"),
            explique(
              html(
                "button",
                {
                  class: "de",
                  "aria-label": "Vary",
                  "aria-pressed": !!v.vary,
                  onclick: (e) => {
                    v.vary = !v.vary;
                    v.base = null;
                    e.currentTarget.setAttribute("aria-pressed", v.vary);
                  },
                },
                icone("vary"),
              ),
              {
                i: "vary",
                n: "Vary",
                a: "Each one is turned and sized a little differently from the last. Good for rocks, graves and trees.",
                cote: "gauche",
              },
            ),
          ),
        );
    } else if (c.teinte)
      F.push(
        html(
          "label",
          { class: "champ" },
          html("span", { class: "quoi" }, icone("tint")),
          html("input", {
            type: "color",
            "aria-label": c.teinte,
            title: c.teinte,
            value: v[c.k],
            onkeydown: (e) => e.stopPropagation(),
            oninput: (e) => {
              v[c.k] = e.target.value;
            },
          }),
        ),
      );
    else if (c.texte)
      F.push(
        html(
          "label",
          { class: "champ" },
          html("span", { class: "quoi" }, icone("name")),
          html("input", {
            type: "text",
            "aria-label": c.texte,
            placeholder: ["town", "army"].includes(outil.id)
              ? `${freeName(K(), outil.id, v.prefab)}, or a name of yours`
              : "Name it",
            value: v[c.k],
            maxlength: 60,
            oninput: (e) => {
              v[c.k] = e.target.value;
            },
          }),
        ),
      );
    else if (c.coche)
      cases.push(
        tuile(
          { i: c.i, n: c.coche, a: c.dit, cote: "gauche" },
          {
            "aria-pressed": !!v[c.k],
            onclick: (e) => {
              v[c.k] = !v[c.k];
              if (c.suite || o.id === "rules") {
                c.suite?.(v);
                return void setTimeout(reglages);
              }
              e.currentTarget.setAttribute("aria-pressed", v[c.k]);
            },
          },
        ),
      );
    else
      F.push(
        curseur(
          c,
          o,
          o.id === "river" && c.k === "width"
            ? direPassage
            : o.type === "land"
              ? () => {
                  TERRE.change();
                  relisTerre();
                }
              : undefined,
        ),
      );
  }
  if (o.id === "river") F.push(html("p", { class: "legende", id: "passage" }, passageDe(v)));
  if (cases.length && o.id === "bulldoze") {
    for (const t of cases) t.append(html("small", {}, enAnglais(t, "aria-label")));
    F.push(html("div", { class: "choix nommes" }, cases));
  } else if (cases.length) {
    const L = html("p", { class: "legende" }),
      G = html("div", { class: "choix" }, cases),
      mots = () => {
        L.textContent = cases
          .map((e) => enAnglais(e, "aria-label") + (e.getAttribute("aria-pressed") === "true" ? ": on" : ": off"))
          .join(" \u00b7 ");
      };
    G.addEventListener("click", mots);
    mots();
    F.push(G, L);
  }
  if (o.type === "ligne")
    F.push(
      html(
        "button",
        { class: "gros", disabled: pts.length < 2, onclick: acheve },
        sceau("valide", "miel"),
        html("span", {}, o.b),
      ),
    );
  if (o.type === "ligne" && !pts.length) F[1].textContent += " Click or hold to draw, double-click to finish.";
  if (o.type === "land")
    F.push(
      html(
        "button",
        { class: "gros", id: "pose-terre", disabled: true, onclick: () => TERRE.fait() },
        sceau("valide", "miel"),
        html("span", {}, "Set it down"),
      ),
      html("p", { class: "legende", id: "mots-terre", "aria-live": "polite" }),
      html("p", { class: "legende mal", id: "mal-terre", role: "alert" }),
    );
  if (o.id === "light") F.push(...feuilleL());
  if (o.id === "claim") F.push(...feuilleR());
  if (o.id === "rules")
    F.push(
      ...reglesVue(v, {
        c: K(),
        refait: () => {
          reglages();
          change();
        },
        fait: (op) => {
          essaie(() => T.fait(op));
          setTimeout(reglages);
        },
        vole: (t) => vole(t.x, t.z),
      }),
    );
  if (o.id === "coast") F.push(...feuilleC());
  if (o.id === "look") {
    const i = objet();
    if (i && !i.ville) {
      F[1].textContent =
        R.choisi.size > 1
          ? "Drag them, or use the ring, the arrow and the knob."
          : i.s === "mont"
            ? "Drag it, or use the ring, the arrow and the knob. Shift and click takes several."
            : "Drag it on the ground, or use the ring, the arrow and the knob. Shift and click takes several.";
      F.push(...feuilleObjet(i));
    } else if (i) {
      F[1].textContent = i.ville
        ? "A town. Drag it: the ground is levelled and its roads follow. Alt leaves the roads where they are."
        : "Drag it on the ground. Shift and wheel turn it.";
      const q = { id: "sel" };
      val.sel = { turn: 0, grow: 1 };
      const pr = html(
        "div",
        {},
        curseur(
          R_("turn", "Turn", -180, 180, 0, (v) => Math.round(v) + "\u00b0", 5),
          q,
        ),
        curseur(R_("grow", "Resize", 0.5, 1.6, 1, pct), q),
      );
      pr.querySelectorAll("input").forEach(
        (x) =>
          (x.onchange = () => {
            const { turn, grow } = val.sel;
            val.sel = { turn: 0, grow: 1 };
            const m = { op: "move", target: i.id };
            if (turn) m.turn = turn;
            if (grow !== 1) m.grow = r3(grow);
            if (turn || grow !== 1) essaie(() => T.fait(m));
            setTimeout(reglages);
          }),
      );
      F.push(
        pr,
        ...(i.ville ? [allureVille(i), quaiVille(i)] : []),
        html(
          "button",
          { class: "fin", onclick: supprime },
          sceau("retire"),
          html("span", {}, "Remove"),
          html("kbd", {}, "Del"),
        ),
      );
    }
  }
  if (o.id === "look" && riviere()) {
    const r = riviere(),
      e = K().cl,
      c = { [e.riviere]: "ford", [e.riviere_infranchissable]: "deep", [e.fleuve_navigable]: "ships" },
      n = {};
    for (let k = 0; k < r.x.length; k += 3) {
      const q = c[K().val("T", r.x[k], r.z[k])];
      if (q) n[q] = (n[q] || 0) + 1;
    }
    const v = { kind: Object.keys(n).sort((a, b) => n[b] - n[a])[0] || "deep" },
      av = v.kind;
    F[1].textContent =
      "Pull it to where it should flow: the old bed closes, the new one is dug. Pull its mouth onto another river, a lake or the sea to tie it there, or away to untie it. What flows into it follows.";
    F.push(
      ...rangee(
        v,
        "kind",
        [
          {
            v: "ford",
            n: "Armies wade it: nearly a whole turn, so only one that has not marched yet. A way that matters wants a bridge",
            i: "yes",
          },
          { v: "deep", n: "Only by its bridges", i: "no" },
          { v: "ships", n: "Ships sail it, armies use its bridges", i: "sea" },
        ],
        "",
        () => {
          if (v.kind !== av) {
            essaie(() => coule({ op: "current", target: r.id, name: r.nom, kind: v.kind }));
            setTimeout(reglages);
          }
        },
      ),
    );
  }
  if (o.id === "look" && larue()) {
    const r = larue(),
      D = devient(K(), r.P),
      seul = r.bouts
        .map((q, i) => (q === "end" ? (i ? r.P.at(-1) : r.P[0]) : null))
        .filter(
          (q) =>
            q &&
            !K().villes.some((v) => Math.hypot(v.x - q[0], v.z - q[1]) < 3.4) &&
            !K().lieux.some((v) => Math.hypot(v.x - q[0], v.z - q[1]) < 2.5) &&
            Math.min(q[0], q[1], K().LX - q[0], K().LZ - q[1]) > 1.5,
        );
    F[1].textContent =
      "Pull it to where it should pass. It goes round the water and builds its bridges; hold Alt and it follows your hand exactly. A free end holds to a town or to another road.";
    F.push(
      html("p", { class: "legende" }, conte(D)),
      ...seul.map((q) =>
        html("p", { class: "etroit", onclick: () => vole(...q) }, "It stops far from any town: see where"),
      ),
      html("button", { class: "fin", onclick: lisseRue }, icone("smoothroad"), html("span", {}, "Smooth this road")),
      ...r.bouts
        .map((q, i) =>
          q === "cross" && r.long > 4
            ? html(
                "button",
                { class: "fin", onclick: () => detache(i) },
                icone("dry"),
                html("span", {}, "Untie it from this crossroads"),
                html("small", {}, i ? "far end" : "near end"),
              )
            : null,
        )
        .filter(Boolean),
      html(
        "button",
        { class: "fin", onclick: effaceRue },
        sceau("retire"),
        html("span", {}, "Wipe off this stretch"),
        html("kbd", {}, "Del"),
      ),
    );
  }
  if (o.id === "look" && larmee()) {
    const a = larmee(),
      j = jugeA(a);
    F[1].textContent = [
      a.faction,
      a.kind === "invasion" ? "comes in later" : a.jouable ? "playable, first turn" : "first turn",
      `hex ${K().hex(a.x, a.z).join(", ")}`,
    ]
      .filter(Boolean)
      .join(" \u00b7 ");
    F.push(
      ...(j?.why.length
        ? j.why.map((w) => html("p", { class: j.level > 1 ? "etroit" : "legende" }, w[0].toUpperCase() + w.slice(1)))
        : [html("p", { class: "legende" }, "Good ground: open, flat and in sight.")]),
      html("p", {}, "Drag the banner to move it."),
      html(
        "button",
        { class: "fin", onclick: supprime },
        sceau("retire"),
        html("span", {}, "Remove"),
        html("kbd", {}, "Del"),
      ),
    );
  }
  if (o.id === "mesure" && mesure) {
    const r = mesure.r;
    F.push(
      r
        ? r.turns == null
          ? html("p", { class: "etroit" }, "No army can go there: every way is closed.")
          : html(
              "table",
              {},
              html(
                "tbody",
                {},
                html("tr", {}, html("td", {}, "March"), html("td", { class: "n" }, `${r.turns.toFixed(1)} turns`)),
                ...(r.wades
                  ? [
                      html(
                        "tr",
                        {},
                        html("td", {}, "Rivers waded"),
                        html("td", { class: "n" }, `${r.wades}, ${(r.wades * 0.86).toFixed(1)} turns`),
                      ),
                    ]
                  : []),
                html(
                  "tr",
                  { onclick: () => r.narrowest_at && vole(...r.narrowest_at) },
                  html("td", {}, "Narrowest place"),
                  html(
                    "td",
                    { class: "n" + (r.narrowest_hex < 3 ? " etroit" : "") },
                    r.narrowest_hex >= 99 ? "open" : `${r.narrowest_hex} hexes`,
                  ),
                ),
              ),
            )
        : html("p", {}, "Now click the destination."),
    );
  }
  if (o.id === "biome") {
    if (v.mode !== "clear") F.push(...apports({ v, explique }));
    F.push(html("div", { id: "vie" }, vieIci()));
    if (!jeuLa && v.mode !== "clear")
      F.push(
        html(
          "p",
          { class: "legende" },
          "The game was not found on this computer: the land is painted with what this map already holds.",
        ),
      );
  }
  PAYS.montre(o.id === "biome" && v.mode !== "clear");
  S.replaceChildren(...F);
  relisTerre();
  if (neuf) S.scrollTop = 0;
  $("#panneau").classList.toggle(
    "large",
    o.id === "place" || (o.id === "scene" && innerHeight < 900) || o.id === "rules" || !!S.querySelector(".lum"),
  );
  if (o.id === "place") ETAL.remet();
  pointeur();
}

// ================================================================ sheets below : chronicle, warnings, marches
const GESTE = {
    banks: "sculpt",
    reroute: "road",
    unroad: "clear",
    bend: "river",
    current: "river",
    shape: "sculpt",
    move: "look",
    copy: "look",
    model: "town",
    swap: "place",
    link: "look",
    stamp: "place",
    bed: "sculpt",
    rampart: "place",
    remove: "clear",
    landmark: "noms",
    sheet: "noms",
    campaign: "capital",
    seas: "water",
    harbour: "harbour",
    coasts: "coast",
    siege: "town",
  },
  cire = (op) =>
    html(
      "span",
      { class: "fait" },
      icone(
        op.op === "mark"
          ? op.what === "snow"
            ? "snowfall"
            : "rules"
          : op.op === "dress"
            ? op.mode
            : op.op === "forest" && op.mode === "clear"
              ? "clear"
              : op.op === "terrain" && op.mode === "open"
                ? "open"
                : GESTE[op.op] || op.op,
      ),
      sceau(op.by === "you" ? "toi" : "ia", op.by === "you" ? "rouge" : "bleu"),
    );
const lieuDe = (op) =>
    op.points?.length
      ? op.points[op.points.length >> 1]
      : op.x != null
        ? [op.x, op.z]
        : op.op === "land"
          ? ((v) => v.va(...v.milieu))(voyage(K(), op))
          : op.op === "sheet"
            ? ((v) => (v ? [v.x, v.z] : null))(
                [...K().villes, ...K().lieux].find((v) => clefFiche(v.en || v.nom) === clefFiche(op.name)),
              )
            : null,
  matiere = (s) => (s || "").replaceAll("_", " ");
const raconte = (op) =>
  op.note?.title ||
  {
    bed: "Brought the ground to an object",
    link: op.off ? "Let a linked copy go" : "Linked a set of objects",
    stamp: "Placed a linked copy",
    rampart: "Drew a wall",
    campaign: "Changed the campaign sheet",
    coast:
      op.mode === "cliff"
        ? "Closed the coast with cliffs"
        : op.mode === "free"
          ? "Left a coast undecided"
          : "Opened a beach",
    coasts: op.all ? "Decided every coast anew" : "Decided the coasts",
    harbour: op.on === false ? `${op.town} left the shore` : `${op.town} took a quay`,
    seas: op.all ? "Shared the seas anew" : "Shared and named the seas",
    holding: op.land ? `Gave ${op.town} its own land` : `${op.town} holds no region`,
    banks: "Set the banks of a bridge",
    claim: `Moved the border of ${(regionDe(K(), op.region) || {}).name || "a region"}`,
    regions: op.tidy ? "Tidied the borders" : op.all ? "Drew every border anew" : "Shared the land among the towns",
    light: op.light
      ? `${op.light.name || CIELS[op.light.mood].name}${op.all ? " over the whole map" : ` over ${op.regions.length > 1 ? op.regions.length + " regions" : (regionDe(K(), op.regions[0]) || {}).name || "a region"}`}`
      : "Gave lands back to the light of the map",
    province:
      op.capital != null
        ? `${(regionDe(K(), op.regions[0]) || {}).name || "A region"} ${op.capital ? "leads its province" : "no longer leads its province"}`
        : op.name
          ? `Named the region ${op.name}`
          : op.province
            ? `${(op.regions || []).map((i) => (regionDe(K(), i) || {}).name || "A region").join(", ")}: now in ${op.province}`
            : "Took regions out of their province",
    sculpt: {
      raise: "Raised the land",
      lower: "Lowered the land",
      smooth: "Smoothed the land",
      level: "Flattened the land",
      roughen: "Roughened the land",
      slope: op.angle ? `Flattened to ${op.angle}\u00b0 at most` : "Softened the slopes",
      erode: "Broke the land into rock",
    }[op.mode],
    shape: op.amount < 0 ? "Hollowed the land" : "Shaped the land",
    ridge: "Raised a mountain range",
    pass: "Carved a pass",
    ramp: "Built a ramp",
    scene: `Set down a scene: ${op.title || (SCENES[op.scene] || {}).name}`,
    land: op.turn ? "Moved and turned a piece of land" : "Moved a piece of land",
    river: op.name ? `The ${op.name} flows` : "Drew a river",
    water:
      { fill: "Filled a hollow", ford: "Opened a ford", fall: "Made a waterfall", dry: "Dried up the water" }[
        op.mode
      ] || (op.sea ? "Painted the sea" : "Dug a lake"),
    road: op.name ? `Built ${op.name}` : "Built a road",
    forest:
      op.mode === "clear"
        ? "Cleared trees"
        : op.mode === "change"
          ? "Changed the trees"
          : `Planted ${op.species === "shrubs" ? "shrubs" : "a forest"}`,
    ground:
      op.mode === "natural"
        ? "Laid natural ground"
        : op.mode === "blend"
          ? "Softened a border"
          : `Painted ${matiere(op.texture)}`,
    mark:
      op.what === "snow"
        ? { lay: "Laid snow", melt: "Melted the snow", clear: "Left the snow to the height" }[op.mode]
        : op.what === "corruption"
          ? {
              spread: "Opened land to corruption",
              guard: "Kept land from corruption",
              clear: "Left corruption to the land",
            }[op.mode]
          : op.value
            ? `${{ climate: "Climate", losses: "Losses", battles: "Battlefield" }[op.what]}: ${(COUCHES[op.what].L[op.value] || {}).name}`
            : {
                climate: "Left the climate to the land",
                losses: "Took losses away",
                battles: "Left the battlefields to the land",
              }[op.what],
    siege: op.map ? `Siege of ${op.town}: ${SIEGES[op.map].name}` : `${op.town}: besieged as its people`,
    tint:
      {
        light: "Lightened the ground",
        dark: "Darkened the ground",
        colour: "Tinted the ground",
        clear: "Took a tint away",
      }[op.mode] || "Tinted the ground as the land asks",
    dress: {
      fields: "Laid out fields",
      marks: "Laid marks on the ground",
      rocks: "Scattered rocks",
      flowers: "Sowed flowers",
      clear: "Cleared fields and rocks",
    }[op.mode],
    terrain: op.mode === "open" ? "Opened the way" : "Closed the way",
    town: `Founded ${op.name}`,
    place: `Placed ${op.model ? nomObjet({ m: op.model }).toLowerCase() : "an object"}`,
    current: `${op.name || "A river"}: ${{ ford: "armies can ford it", deep: "only by its bridges", ships: "ships sail it" }[op.kind]}`,
    bend: op.name ? `Led the ${op.name} another way` : "Led a river another way",
    reroute: "Led a road another way",
    model: `Gave ${op.town} another face`,
    copy: (op.ids || []).length > 1 ? `Copied ${op.ids.length} objects` : "Copied an object",
    swap: `Put ${op.model ? nomObjet({ m: op.model }).toLowerCase() : "another object"} in the place of ${op.like ? "every " + nomObjet({ m: op.like }).toLowerCase() : (op.ids || []).length > 1 ? op.ids.length + " objects" : "one"}`,
    unroad: "Wiped off a road",
    bulldoze: op.towns?.length
      ? `Razed ${op.towns.join(", ")}`
      : ((l) =>
          l.length > 3 ? "Bulldozed everything" : l.length ? "Bulldozed " + l.join(", ") : "Used the bulldozer")(
          op.kinds || RASE,
        ),
    move: op.targets?.length > 1 ? `Moved ${op.targets.length} objects` : "Moved an object",
    remove: "Removed objects",
    landmark: `Named ${op.name}`,
    sheet: op.text || op.fields || op.image ? `Wrote about ${op.name}` : `Wiped the sheet of ${op.name}`,
    army: op.target ? `Moved ${K().armees.find((a) => a.id === op.target)?.nom || "an army"}` : `Placed ${op.name}`,
    region: `${Nom(op.name || "region")} came home`,
  }[op.op] ||
  op.op;
const heure = (t) => (t ? new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "");
let vus = K().passe.length;
const FEUILLES = [
  ["sceaux", "Seals", "Small goals that teach the tool one by one, and how alive each region is."],
  ["alertes", "Warnings", "What would go wrong in the game: closed roads, narrow passes, empty land."],
  ["chronique", "History", "Everything done to the map, by you or by the AI. Each gesture can be taken back alone."],
  ["marches", "Marches", "How many turns between the towns, and the narrowest place on the way."],
];
const litiges = () =>
  K()
    .passe.filter((r) => r.op.alert)
    .map((r) => r.op)
    .sort((a, z) => z.alert.level - a.alert.level);
const mot = (t, a, f) =>
    html(
      "button",
      {
        title: a,
        onclick: (e) => {
          e.stopPropagation();
          f();
        },
      },
      t,
    ),
  tranche = (op, how, dit1) =>
    T.regle(op.id, how)
      .then(() => dit(`${raconte(op)}: ${dit1}`))
      .catch((e) => dit(e.message, true));
/** what the new terrain and the hand do not agree on, and what waits aside */
function calqueHaut() {
  const l = litiges();
  return [
    ...(l.length
      ? [
          html("h4", {}, "The land changed under your hand"),
          l.length > 3
            ? html(
                "div",
                { class: "ligne tranche" },
                html("span", {}),
                html(
                  "span",
                  {},
                  `${l.length} gestures to look at`,
                  html("small", {}, "They are on the map already. Keep them all if it looks right."),
                  html(
                    "span",
                    { class: "choix" },
                    mot("Keep them all", "Every one stays as it is on the new ground", () =>
                      T.regle("all", "keep")
                        .then((r) => dit(`${r.kept} gestures kept`))
                        .catch((e) => dit(e.message, true)),
                    ),
                  ),
                ),
              )
            : null,
          ...l.map((op) => {
            const p = lieuDe(op) || ((i) => i && [i.p[0], i.p[2]])(K().inst.get(op.target || op.ids?.[0]));
            return html(
              "div",
              { class: "ligne litige", onclick: () => p && vole(...p, 26) },
              html("span", { class: "pion" + (op.alert.level < 2 ? " n1" : "") }, "!"),
              html(
                "span",
                {},
                raconte(op),
                html("small", {}, op.alert.why),
                html(
                  "span",
                  { class: "choix" },
                  mot("Keep", "It stays as it is on the new ground", () => tranche(op, "keep", "kept")),
                  op.alert.dh && (op.level != null || (op.op === "shape" && op.target != null))
                    ? mot("Redo", "Make it again at the new height of the ground", () =>
                        tranche(op, "redo", "made again at the new height"),
                      )
                    : null,
                  mot("Set aside", "It leaves the map and waits in this list", () => tranche(op, "aside", "set aside")),
                ),
              ),
            );
          }),
          html("h4", {}, "On the map"),
        ].filter(Boolean)
      : []),
  ].filter(Boolean);
}
const calqueBas = () =>
  T.apart.length
    ? [
        html("h4", {}, "Set aside"),
        ...T.apart
          .slice(-60)
          .reverse()
          .map(({ op, why, taken }) =>
            html(
              "div",
              {
                class: "ligne litige",
                onclick: () => {
                  const p = lieuDe(op);
                  p && vole(...p, 26);
                },
              },
              cire(op),
              html(
                "span",
                {},
                raconte(op),
                html("small", {}, why),
                taken
                  ? null
                  : html(
                      "span",
                      { class: "choix" },
                      mot("Put back", "Make this gesture again, on the map as it is now", () =>
                        tranche(op, "back", "back on the map"),
                      ),
                    ),
              ),
            ),
          ),
      ]
    : [];
function onglets() {
  const n = (alertes?.warnings.filter((a) => a.level > 1).length || 0) + litiges().length,
    G = $("#onglets");
  if (!G.firstChild)
    G.append(
      ...FEUILLES.map(([k, t, a]) =>
        explique(
          html(
            "button",
            {
              role: "tab",
              "aria-label": t,
              "data-k": k,
              onclick: () => {
                onglet = k;
                trace = null;
                onglets();
                page();
                const P = $("#page");
                P.classList.remove("tourne");
                P.offsetWidth;
                P.classList.add("tourne");
                etiq(true);
                change();
              },
            },
            html("span", {}, t),
            html("em", { hidden: true }),
          ),
          { i: k, n: t, a, cote: "gauche" },
        ),
      ),
    );
  for (const e of G.children) {
    e.hidden = e.dataset.k === "sceaux" && !sceaux;
    e.setAttribute("aria-selected", onglet === e.dataset.k);
    if (e.dataset.k === "alertes") {
      const m = e.querySelector("em");
      m.hidden = !n;
      if (n && m.textContent !== String(n)) {
        m.textContent = n;
        m.style.animation = "none";
        m.offsetWidth;
        m.style.animation = "";
      }
    }
  }
}
const PILES = {
    sketch: "objects drawn for the example alone",
    rim: "towns the storm of the edge may hide",
    joint: "roads that miss the gate of their town",
    region_town: "towns and regions that do not match",
    region_split: "pieces cut off from their region",
    port_bad: "harbours whose quay is wrong",
    coast_bare: "coasts nobody has decided",
    landing_shut: "beaches that lead nowhere",
    landing_gate: "beaches at the gates of a town",
    landing_none: "towns no fleet can reach",
    land_alone: "islands without a town",
    off_edge: "mountains past the edge of the map",
    coast_point: "points of land too thin for the game",
    region_bare: "lands without a region",
    sea_bare: "seas without a name",
    sea_coasts: "seas that touch too many regions",
    capital_small: "small towns that lead a province",
    region_small: "very small regions",
    region_alone: "regions without a province",
    region_straight: "borders drawn with a ruler",
    province_big: "provinces of more than four regions",
    province_split: "provinces in pieces",
    army: "armies badly placed",
    army1: "armies to look at",
    unreachable: "towns no army can reach",
    stand_in: "towns with a borrowed look",
    scenery: "regions left bare on the minimap",
    overlap: "towns too close together",
    wade: "towns reached only through the water",
    road_wet: "roads through the water, without a bridge",
    ship_bridge: "bridges over deep water to look at",
    fall_hidden: "waterfalls the player hardly sees",
    narrow: "narrow ways",
    pocket: "lands no army can enter",
    no_road2: "towns without a road",
    unlinked: "towns no road or path leads to",
    no_road1: "towns the road only brushes",
    uneven: "towns on uneven ground",
    sunk: "towns a hollow would swallow",
    crossroads: "tangled crossroads",
    road_knot: "tangles of roads",
    road_sharp: "roads with too sharp a bend",
    road_wander: "roads that wander",
    road_close: "roads side by side",
    dead_end: "roads that lead nowhere",
    bridge_off: "bridges beside their road",
    no_bridge: "roads through the water, no bridge",
    crossings: "crossings too close together",
    deck: "bridges and banks that do not meet",
    empty: "bare stretches of land",
    river: "rivers that do not flow right",
    steep: "steep stretches of road",
    rock_road: "rocks across the road",
    peak_road: "mountains with a foot on the road",
    tree_slope: "slopes too steep for their trees",
    river_join: "rivers that climb where they meet",
    bridge_long: "bridges over too much water",
    hard_edge: "hard borders between meadow and rock",
    repeated: "identical peaks side by side",
  },
  FAIRE = {
    region_split: "Fix it gives them all to the land around them.",
    region_bare: "Fix it gives them to the nearest town.",
    sea_bare: "Fix it shares the open sea.",
    sea_coasts: "Push the border of the sea next to it.",
    capital_small: "Choose the great town, in Borders.",
    region_small: "Push their borders.",
    region_straight: "Push them onto a stream, a crest or a wood.",
    province_big: "Give one to a neighbour.",
    province_split: "Give the far piece to the province around it.",
    no_bridge: "Draw the road again over it, or open a ford.",
    crossings: "Keep one, or part them by 6 hexes.",
    deck: "Bring the bank to the height of the bridge.",
    crossroads: "Let the roads meet a few hexes apart.",
    dead_end: "Lead them on to a town, or wipe off the end.",
    bridge_off: "Fix it lays the bridge on the hexes of the road, and brings the road straight onto it.",
    empty: "A wood, some rocks or a farm would do.",
    river: "Select the river and pull it to lower ground.",
    repeated: "Turn one, or pick another mountain.",
    narrow: "Widen them with the pass brush.",
    rock_road: "Move the rock or the road.",
    peak_road: "Move the mountain back, or make it smaller.",
    tree_slope: "Wipe the trees off, or soften the ground.",
    river_join: "Bring both waters to the same height.",
    bridge_long: "Cross where the river is narrow.",
    hard_edge: "Lay natural ground there, or soften them.",
    steep: "Lay a ramp there.",
  },
  deplies = new Set(),
  cleA = (a) => a.type + a.level;
const REPARE = {
  sketch: ["Put those of the game in their place", "They are those of the game now"],
  deck: ["Bring both banks to the height of the bridge", "The banks meet the bridge now"],
  road_wet: ["Build the bridge that is missing", "The road has its bridge now"],
  bridge_off: ["Lay the bridge in the line of its road", "The bridge is in the line of its road now"],
  hard_edge: ["Let the grounds in between come in along this border", "The border is softer now"],
  region_split: [
    "Give every stray piece to the neighbour that touches it most",
    "The stray pieces have gone to their neighbours",
  ],
  region_bare: ["Give all the land nobody holds to the nearest towns", "Every hex of land has its region now"],
  coast_point: ["Give this thin point of land to the sea", "The shore has its shape for the game now"],
  coast_bare: [
    "Decide the coasts from their shore: beaches where the ground is low and open, cliffs elsewhere",
    "Every coast is a beach or a cliff now",
  ],
  port_bad: ["Set the quay again on the nearest shore", "The quay is in the water again"],
  sea_bare: [
    "Share the open sea into named parts",
    "The seas have their names: press one in Borders to choose another",
  ],
  peak_road: ["Make this mountain just small enough to leave the road alone", "The mountain leaves the road alone now"],
  river_end: ["Lead it to the nearest water or to the edge, without climbing", "The river has its mouth now"],
  off_edge: ["Bring it back inside the map", "Every mountain stands on the map now"],
  repeated: ["Turn this peak, away from its twins", "They no longer look alike"],
  autre: ["Mend it", "Mended"],
};
/** a repair, then the list again at once. Until it is back its buttons sleep : pressed twice, the same one would work twice on a border already soft */
let enTravaux = false;
function repare(f) {
  f();
  enTravaux = true;
  page();
  verifie(60);
}
function lignesA(W) {
  const L = [];
  W.forEach((a, i) => {
    const k = cleA(a);
    L.at(-1)?.k === k ? L.at(-1).l.push([a, i]) : L.push({ k, l: [[a, i]] });
  });
  const ligne = ([a, i], fille) =>
    html(
      "div",
      { class: "ligne" + (fille ? " fille" : ""), "data-a": i, onclick: () => vole(a.x, a.z, 26) },
      html("span", { class: "pion" + (a.level < 2 ? " n1" : "") }, i + 1),
      html(
        "span",
        {},
        a.text,
        html("small", {}, `Hex ${a.hex.join(", ")}`),
        a.fix
          ? html(
              "span",
              { class: "choix" },
              mot("Fix it", (REPARE[a.type] || REPARE.autre)[0] + ", in one gesture you can take back", async () => {
                if (a.fix.op === "swap" && !(await amene(a.fix.model, ""))) return;
                essaie(() => {
                  repare(() => T.fait(structuredClone(a.fix)));
                  vole(a.x, a.z, 26);
                  dit((REPARE[a.type] || REPARE.autre)[1] + ". Ctrl+Z takes it back");
                });
              }),
            )
          : null,
      ),
    );
  // the repairs of a pile become one gesture when they only differ by where they touch
  const joueT = (o) => T.fait(o),
    ensemble = (l) => {
      const t = l.map((q) => q[0].fix).filter((q) => q?.op === "move" && q.target && q.turn);
      if (t.length > 1)
        return {
          op: "move",
          follow: true,
          targets: t.map((q) => q.target),
          turns: t.map((q) => q.turn),
          note: { title: "Turned the twin peaks" },
        };
      const f = l.map((q) => q[0].fix).filter((q) => q?.exact && q.points),
        s = new Set(f.map(({ points, ...q }) => JSON.stringify(q)));
      return f.length > 1 && s.size === 1 ? { ...structuredClone(f[0]), points: f.flatMap((q) => q.points) } : null;
    };
  return L.flatMap(({ k, l }) => {
    if (l.length < 3) return l.map((q) => ligne(q));
    const D = html("div", { class: "pile", hidden: !deplies.has(k) }, ...l.map((q) => ligne(q, true))),
      a = l[0][0],
      T = html(
        "button",
        {
          class: "ligne tas",
          "aria-expanded": deplies.has(k),
          onclick: () => {
            const o = deplies.has(k);
            o ? deplies.delete(k) : deplies.add(k);
            D.hidden = o;
            T.setAttribute("aria-expanded", !o);
          },
        },
        html("span", { class: "pion" + (a.level < 2 ? " n1" : "") }, "\u203a"),
        html(
          "span",
          {},
          `${l.length} ${PILES[k] || PILES[a.type] || "warnings of a kind"}`,
          html(
            "small",
            {},
            `${FAIRE[a.type] ? FAIRE[a.type] + " " : ""}${l[0][1] + 1} to ${l.at(-1)[1] + 1} on the map.`,
          ),
        ),
      ),
      tout = ensemble(l),
      R = REPARE[a.type] || REPARE.autre;
    return [
      T,
      ...(tout
        ? [
            html(
              "div",
              { class: "tout" },
              html(
                "span",
                { class: "choix" },
                mot(
                  `Fix all ${l.filter((q) => q[0].fix).length}`,
                  R[0] + ", everywhere, in one gesture you can take back",
                  () =>
                    essaie(() => {
                      repare(() => joueT(tout));
                      dit(`${R[1]}. Ctrl+Z takes it back`);
                    }),
                ),
              ),
            ),
          ]
        : []),
      D,
    ];
  });
}
/** a seal clicked on the map : its words, and its line in the sheet, the pile opened */
function montreA(a, i) {
  dit(a.text);
  if (alertes.warnings.filter((q) => cleA(q) === cleA(a)).length > 2 && !deplies.has(cleA(a))) {
    deplies.add(cleA(a));
    page();
  }
  const l = $(`#page [data-a="${i}"]`);
  l?.scrollIntoView({ block: "nearest" });
  if (l) {
    l.classList.remove("neuve");
    l.offsetWidth;
    l.classList.add("neuve");
  }
}
/** the name of a gesture and its reason, written in its own line of the history */
let enNote = null;
function noteDe(op) {
  const n = op.note || {},
    titre = html("input", {
      type: "text",
      maxlength: 80,
      placeholder: raconte({ ...op, note: null }),
      "aria-label": "Name of this gesture",
    }),
    why = html("textarea", {
      maxlength: 300,
      rows: 3,
      placeholder: "Why it was made",
      "aria-label": "Why it was made",
    }),
    prop = html("input", { type: "checkbox" });
  titre.value = n.title || "";
  why.value = n.why || "";
  prop.checked = op.note ? !!n.proposed : true;
  const ferme = () => {
      enNote = null;
      page();
    },
    garde = () => {
      const v = { title: titre.value, why: why.value, proposed: prop.checked };
      T.annote(op.id, v.title.trim() || v.why.trim() ? v : null)
        .then(ferme)
        .catch((e) => dit(e.message, true));
    };
  return html(
    "form",
    {
      class: "ligne noter",
      onsubmit: (e) => {
        e.preventDefault();
        garde();
      },
      onclick: (e) => e.stopPropagation(),
      onkeydown: (e) => {
        e.stopPropagation();
        if (e.key === "Escape") ferme();
        else if (e.key === "Enter" && e.target === why && !e.shiftKey) {
          e.preventDefault();
          garde();
        }
      },
    },
    titre,
    why,
    html("label", {}, prop, "Proposed, not decided yet"),
    html(
      "span",
      { class: "choix" },
      html("button", { type: "submit" }, "Save"),
      html("button", { type: "button", onclick: ferme }, "Cancel"),
    ),
  );
}
function page() {
  if (enNote && onglet === "chronique" && $("#page .noter")) return;
  const P = $("#page"),
    y = P.scrollTop;
  if (onglet === "chronique") {
    const l = K().passe,
      N = l.length;
    P.replaceChildren(
      ...(N
        ? [...l]
            .reverse()
            .slice(0, 200)
            .map(({ op }, j) => {
              const i = N - 1 - j,
                p = lieuDe(op);
              if (enNote === op.id) return noteDe(op);
              return html(
                "div",
                { class: "ligne" + (i >= vus ? " neuve" : ""), onclick: () => p && vole(...p) },
                cire(op),
                html(
                  "span",
                  {},
                  raconte(op),
                  op.note?.why ? html("small", { class: "raison" }, op.note.why) : null,
                  html(
                    "small",
                    {},
                    `${op.note?.proposed ? "Proposed. " : ""}${op.by === "you" ? "You" : op.by}, ${heure(op.at)}. `,
                    html(
                      "button",
                      {
                        class: "lien",
                        onclick: (e) => {
                          e.stopPropagation();
                          enNote = null;
                          $("#page .noter")?.remove();
                          enNote = op.id;
                          page();
                          $("#page .noter input")?.focus();
                        },
                      },
                      op.note ? "Change the note" : "Say why",
                    ),
                  ),
                ),
                explique(
                  html(
                    "button",
                    {
                      class: "retour",
                      "aria-label": "Compare with the map before this",
                      onclick: (e) => {
                        e.stopPropagation();
                        comparer(true, i);
                      },
                    },
                    sceau("compare", "miel"),
                  ),
                  {
                    c: ["compare", "miel"],
                    n: "Before this",
                    a: "Compare the map with how it was before this gesture.",
                    cote: "gauche",
                  },
                ),
                explique(
                  html(
                    "button",
                    {
                      class: "retour",
                      "aria-label": "Take back only this gesture",
                      onclick: (e) => {
                        e.stopPropagation();
                        T.enleve(op.id)
                          .then(() => dit(`${raconte(op)}: taken back. What came after stays.`))
                          .catch((q) => dit(q.message, true));
                      },
                    },
                    sceau("annule", "rouge"),
                  ),
                  {
                    c: ["annule", "rouge"],
                    n: "Take back only this",
                    a: "Whatever was done after it stays.",
                    cote: "gauche",
                  },
                ),
              );
            })
        : [
            html(
              "p",
              { class: "vide" },
              "The page is blank. Everything you or the AI does to the map is written here, and all of it can be undone.",
            ),
          ]),
    );
    vus = N;
  } else if (onglet === "sceaux" && faitsS) P.replaceChildren(...feuilleSceaux());
  else if (!alertes)
    P.replaceChildren(
      ...(onglet === "alertes" ? calqueHaut().filter(Boolean) : []),
      html("p", { class: "vide" }, "Riding out to look at the roads\u2026"),
    );
  else if (onglet === "alertes")
    P.replaceChildren(
      ...calqueHaut(),
      ...(alertes.warnings.length
        ? lignesA(alertes.warnings)
        : [
            html("p", { class: "vide" }, "Nothing to report. Every town can be reached and every pass is wide enough."),
          ]),
      ...calqueBas(),
    );
  else
    P.replaceChildren(
      html(
        "table",
        {},
        html(
          "thead",
          {},
          html(
            "tr",
            {},
            html("th", {}, "From, to"),
            html("th", { class: "n" }, "Turns"),
            html("th", { class: "n" }, "Narrowest"),
          ),
        ),
        html(
          "tbody",
          {},
          alertes.routes.map((r) =>
            html(
              "tr",
              { onclick: () => montreRoute(r) },
              html("td", {}, `${r.from}, ${r.to}`),
              html("td", { class: "n" }, r.turns ?? "closed"),
              html(
                "td",
                { class: "n" + (r.narrowest_hex < 3 ? " etroit" : "") },
                r.narrowest_hex == null ? "" : r.narrowest_hex >= 99 ? "open" : r.narrowest_hex + " hex",
              ),
            ),
          ),
        ),
      ),
    );
  if (enTravaux && onglet === "alertes")
    for (const q of P.querySelectorAll(".choix button")) {
      q.disabled = true;
      if (q.closest(".tout")) q.textContent = "Fixing\u2026";
    }
  P.scrollTop = y;
}
function montreRoute(r) {
  const a = K().villes.find((v) => v.en === r.from),
    z = K().villes.find((v) => v.en === r.to);
  if (!a || !z) return;
  const t = trajet(K(), a, z);
  trace = t.path || null;
  vole((a.x + z.x) / 2, (a.z + z.z) / 2, Math.max(24, Math.hypot(a.x - z.x, a.z - z.z) * 1.15));
  if (!trace) dit("Every way between them is closed", true);
  change();
}
/** the seals : read again each time the map rests. What was won stays won ; the first look at a map says nothing aloud */
let sceaux = garde("seals") !== "away",
  gagnes = null,
  terresV = [],
  faitsS = null;
function relisSceaux() {
  if (!sceaux) return;
  terresV = vieDesRegions(K());
  faitsS = faitsDesSceaux(K(), terresV, !!garde("played-" + nom));
  const cle = "won-" + nom,
    su = gagnes || ((q) => (q == null ? null : new Set(q.split(" "))))(garde(cle)),
    eu = SEALS.filter((s) => s.won(faitsS)).map((s) => s.k),
    neufs = su ? eu.filter((k) => !su.has(k)) : [];
  gagnes = new Set([...(su || []), ...eu]);
  garde(cle, [...gagnes].join(" "));
  if (neufs.length)
    tombe(
      SEALS.find((s) => s.k === neufs.at(-1)),
      SEALS.find((s) => !gagnes.has(s.k)),
    );
}
function rangeSceaux(on) {
  sceaux = on;
  garde("seals", on ? "on" : "away");
  onglet = on ? "sceaux" : "alertes";
  relisSceaux();
  onglets();
  page();
  if (!on) dit("The seals are put away. Help brings them back", false, 5000);
}
/** from a goal to the hand : the tool comes out, its picture beats once, and one line says what to do */
function sortOutil(id, mots) {
  const o = OUTILS.find((o) => o.id === id);
  if (!o) return;
  choisitOutil(o);
  const B = document.querySelector(`#outils [data-o="${id}"]`);
  if (B) {
    B.classList.remove("bat");
    B.offsetWidth;
    B.classList.add("bat");
    setTimeout(() => B.classList.remove("bat"), 2600);
  }
  if (mots) dit(mots, false, 7000);
}
/** the last seal : the trip to the game has gone to its end once */
const jeuLu = (e) => {
    if (!garde("played-" + nom) && (e?.playing || e?.played || (e?.mod?.made && e.expert?.until === "game"))) {
      garde("played-" + nom, 1);
      relisSceaux();
      if (onglet === "sceaux") page();
    }
  },
  relisJeu = () => {
    if (!garde("played-" + nom))
      fetch(`/api/carte/${nom}/play`)
        .then((r) => r.json())
        .then(jeuLu)
        .catch(() => 0);
  };
const montreSceau = (s) => {
    if (s.k === "play") return T.jeu ? essaiJeu() : dit(PASJEU, true);
    if (s.k === "life") {
      const r = terresV.find((r) => r.at && r.share < 0.75);
      if (r) {
        vole(...r.at, 24);
        if (r.land) {
          garde("scenes-land", r.land);
        }
      }
    }
    sortOutil(s.i, s.go);
  },
  aideTerre = (id, r) => {
    if (r.at) vole(...r.at, 24);
    if (id === "biome" && r.land) val.biome.land = r.land;
    if (id === "scene" && r.land) garde("scenes-land", r.land);
    sortOutil(
      id,
      id === "forest"
        ? "Paint the woods where the land is bare."
        : id === "biome"
          ? "Paint the land again: it brings its grass, its stones and its life."
          : "Choose a scene, then click on flat ground.",
    );
  };
const feuilleSceaux = () =>
  pageDesSceaux({
    f: faitsS,
    won: gagnes || new Set(),
    lands: terresV,
    montre: montreSceau,
    aide: aideTerre,
    va: (r) => r.at && vole(...r.at, 26),
    cache: () => rangeSceaux(false),
    explique,
  });
let verT = null,
  verN = 0;
function verifie(d = 700) {
  clearTimeout(verT);
  verT = setTimeout(async () => {
    if (geste || T.attente.length) return verifie(300);
    const n = ++verN,
      r = await fetch(`/api/carte/${nom}/controles`)
        .then((r) => r.json())
        .catch(() => null);
    if (n === verN && enTravaux) {
      enTravaux = false;
      if (!r?.warnings) page();
    }
    if (r?.warnings && n === verN) {
      alertes = r;
      relisSceaux();
      onglets();
      if (onglet !== "chronique") page();
      etiq(true);
      change();
    }
  }, d);
}

// ================================================================ names on the view
const villeR = (r) => K().villes.find((v) => v.nom === r.town || v.en === r.town),
  provinces = () => {
    const P = new Map();
    for (const r of K().regions) if (r.province) P.has(r.province) ? P.get(r.province).push(r) : P.set(r.province, [r]);
    return [...P].sort((a, b) => a[0].localeCompare(b[0]));
  };
/** the sheet of the borders : the region in hand, its province, and all the provinces */
function feuilleR() {
  const aMer = K().cl.mer != null && K().C.T.a.includes(K().cl.mer);
  const c = K(),
    fait = (op, m) =>
      essaie(() => {
        T.fait(op);
        etiq(true);
        reglages();
        if (m) dit(m, false, 5000);
      }),
    bouton2 = (i, n, f) => html("button", { class: "fin", onclick: f }, icone(i), html("span", {}, n));
  if (!c.regions.length)
    return [
      html(
        "p",
        { class: "legende" },
        "Every hex of land belongs to one region, and every region to one town. The land is shared by the march, so the borders fall on rivers and crests; then you push them where you like.",
      ),
      html(
        "button",
        {
          class: "gros",
          disabled: !c.villes.length,
          onclick: () => fait({ op: "regions" }, "Now press inside a region and push its border"),
        },
        sceau("valide", "miel"),
        html("span", {}, "Share the land"),
      ),
    ];
  const r = regionDe(c, paysC),
    o = [];
  if (r) {
    let n = 0;
    for (const v of c.C.P.a) if (v === r.id) n++;
    const champ = (k, t, v, l) =>
      html(
        "label",
        { class: "champ" },
        html(
          "span",
          { class: "quoi" },
          k === "owner" && drapeauDe(r)
            ? html("img", { class: "tenant", src: drapeauDe(r), alt: "" })
            : icone(k === "owner" ? "town" : k),
        ),
        html("input", {
          type: "text",
          "aria-label": t,
          placeholder: t,
          value: v,
          maxlength: 60,
          list: l,
          onchange: (e) => {
            const q = e.target.value.trim();
            if (q === v || (k === "name" && !q)) return;
            fait({ op: "province", regions: [r.id], [k]: q });
          },
        }),
      );
    o.push(
      html("h3", {}, NR(r)),
      html(
        "p",
        { class: "legende" },
        [
          ...(r.sea
            ? [
                `${n.toLocaleString("en-US")} hexes of open sea`,
                `touches ${((q) => (q === 1 ? "one region" : (q || "no") + " regions"))(mesureMers(c).mers.get(r.id)?.terres.size)}`,
              ]
            : [`${n} hexes`, r.province || "no province yet", r.owner]),
        ]
          .filter(Boolean)
          .join(" \u00b7 "),
      ),
      champ("name", r.sea ? "Name of the sea" : "Name of the region", r.name),
      ...(r.sea
        ? [couleurR(r, fait)]
        : [
            champ("province", "Its province", r.province || "", "lesprovinces"),
            html(
              "datalist",
              { id: "lesprovinces" },
              provinces().map(([n]) => html("option", { value: n })),
            ),
            capitaleR(r, c, fait),
            ...maitre(r, c, fait),
            joueR(r, fait),
            secretR(r, fait),
          ].filter(Boolean)),
    );
  } else o.push(html("p", { class: "legende" }, "Press a region or a sea on the map to hold it."));
  if (r && villeR(r))
    o.push(
      bouton2("claim", "A castle: it holds no region", () =>
        fait({ op: "holding", town: villeR(r).nom, land: false }, `${NR(r)} stands on its neighbours' land now`),
      ),
    );
  const nues = c.villes.filter((v) => v.sans);
  o.push(
    bouton2("claim", "Share out what nobody holds", () => fait({ op: "regions" })),
    bouton2("regions", "Start again from the towns", () =>
      fait({ op: "regions", all: true }, "Every border is drawn anew. Ctrl+Z brings the others back"),
    ),
  );
  if (aMer)
    o.push(
      bouton2("water", c.regions.some((r) => r.sea) ? "Share the seas anew" : "Share and name the seas", () => {
        dit("The seas are being measured...");
        setTimeout(
          () =>
            fait(
              { op: "seas", ...(c.regions.some((r) => r.sea) ? { all: true } : {}) },
              "Press a sea to give it its own name",
            ),
          60,
        );
      }),
    );
  const seules = c.regions.filter((r) => !r.province && !r.void && !r.sea),
    mers = c.regions.filter((r) => r.sea),
    L = [...provinces(), ...(seules.length ? [["No province", seules]] : [])];
  o.push(
    html(
      "div",
      { class: "regions" },
      L.map(([n, l]) =>
        html(
          "div",
          {
            class: "ligne",
            onclick: () => {
              const v = villeR(l[0]);
              paysC = l[0].id;
              reglages();
              v && vole(v.x, v.z, 60);
            },
          },
          drapeauDe(l[0]) ? html("img", { class: "tenant", src: drapeauDe(l[0]), alt: "" }) : icone("claim"),
          html(
            "span",
            {},
            n,
            html(
              "small",
              { class: l.length > 4 && n !== "No province" ? "etroit" : null },
              ((d) =>
                l
                  .map((r) => (r === d ? html("b", { title: "Its capital" }, NR(r)) : NR(r)))
                  .flatMap((q, i) => (i ? [", ", q] : [q])))(n === "No province" ? null : capitaleDe(c, n)),
            ),
          ),
          html("small", {}, l.length),
        ),
      ),
    ),
  );
  o.push(...premierTour(c));
  if (mers.length)
    o.push(
      html("h3", {}, "Seas"),
      html("p", { class: "legende" }, "Press one to name it. A sea touches five regions at most, for comfort."),
      html(
        "div",
        { class: "regions" },
        mers.map((r) =>
          html(
            "div",
            {
              class: "ligne",
              onclick: () => {
                const q = placesMers(c).get(r.id);
                paysC = r.id;
                reglages();
                q && vole(...q, 60);
              },
            },
            icone("water"),
            html("span", {}, NR(r)),
            html("small", {}, ""),
          ),
        ),
      ),
    );
  if (nues.length)
    o.push(
      html("h3", {}, "Castles and forts"),
      html("p", { class: "legende" }, "They hold no region. Press one to give it land."),
      html(
        "div",
        { class: "regions" },
        nues.map((v) =>
          html(
            "div",
            { class: "ligne", onclick: () => fait({ op: "holding", town: v.nom, land: true }) },
            icone("town"),
            html("span", { "data-as-typed": "" }, v.en || v.nom),
            html("small", {}, ""),
          ),
        ),
      ),
    );
  return o;
}
/** the first turn, faction by faction : where it starts, with whom, and what is still missing */
let campagneVue = null;
const titreCarte = b.sc.titre || nom[0].toUpperCase() + nom.slice(1).replaceAll("-", " ");
/** the campaign sheet : what players read and choose before the first turn */
const faitsDeCarte = () => {
  const c = K();
  return {
    written: c.campagne,
    title: titreCarte,
    land: paysage(c),
    stale: perimes(c),
    regions: c.regions.map((r) => ({ ...r, capital: !!r.province && capitaleDe(c, r.province) === r })),
    towns: c.villes,
    armies: c.armees,
    factions: FACTIONS || [],
  };
};
function laFeuille() {
  chargeFactions();
  const f = feuilleDeCampagne({
    parchment: (l) => minimapDuJeu(l),
    minimap: () => {
      venuDe = laFeuille;
      laMinimap();
    },
    busy: () => geste,
    say: (m, mal) => dit(m, !!mal),
    act: (op) => T.fait(op),
    flag: (n) => drapeauDe(K().regions.find((r) => r.name === n)),
    image: (n) => `/cartes/${nom}/images/${n}`,
    map: faitsDeCarte,
    send: async (q) => (await poste(nom, "picture", q, q.type)).image,
    shot: () =>
      new Promise((bon) => {
        const cv = R.image(V, camera(), 1920, 1080, { propre: true, lumiere: "game" });
        change();
        cv.toBlob(bon, "image/jpeg", 0.92);
      }),
    go: (x) => {
      boite.close();
      if (x.tool) choisitOutil(OUTILS.find((o) => o.id === x.tool));
      if (x.region) {
        const r = K().regions.find((r) => r.name === x.region),
          v = r && villeR(r);
        choisitOutil(OUTILS.find((o) => o.id === "claim"));
        if (r) {
          paysC = r.id;
          reglages();
        }
        v && vole(v.x, v.z, 60);
      }
      if (x.place) {
        const v = K().villes.find((v) => (v.en || v.nom) === x.place);
        v && vole(v.x, v.z, 40);
      }
    },
  });
  ouvreBoite(
    false,
    ...f.corps,
    barre(
      html("p", { class: "mot" }, "Saved with the map."),
      html(
        "button",
        {
          class: "fin",
          disabled: !T.jeu,
          title: T.jeu ? null : PASJEU,
          onclick: () => {
            venuDe = laFeuille;
            essaiJeu();
          },
        },
        sceau("valide"),
        html("span", {}, "Play my map"),
      ),
    ),
  );
  boite.className = "feuilleC campagneC";
  campagneVue = f;
  boite.querySelector("input")?.blur();
}
/** the languages of the window, and the flag of the one in use */
const languesM = () =>
    Object.entries(LANGUES).map(([c, n]) => [
      n,
      null,
      () => parleEn(c),
      { on: langue() === c, image: () => banniere(c) },
    ]),
  parleEn = async (c) => {
    await choisitLangue(c);
    montreLangue();
  },
  montreLangue = () => {
    const c = langue();
    $("#langue")?.replaceChildren(banniere(c) || html("span", {}, c.toUpperCase()));
  };
/** the two pictures the game shows of the whole map */
/** who holds land on this map, the greatest first, and the colour the drawing gives them */
function tenants() {
  const c = K(),
    C = couleursDe(c, "owners", FACTIONS || []),
    main = choisies(c),
    L = new Map();
  for (const r of c.regions) {
    const k = tenant(r);
    if (!k || r.sea || r.void || r.secret || !C.has(r.id)) continue;
    const q = L.get(k);
    if (q) q.regions++;
    else
      L.set(k, {
        key: k,
        name: r.owner || k,
        regions: 1,
        chosen: main.has(k),
        colour:
          "#" +
          C.get(r.id)
            .map((v) => Math.round(v).toString(16).padStart(2, "0"))
            .join(""),
      });
  }
  return [...L.values()].sort((p, q) => q.regions - p.regions || p.name.localeCompare(q.name));
}
function laMinimap() {
  chargeFactions();
  const c0 = K(),
    k = 2816 / Math.max(c0.LX, c0.LZ),
    t = [c0.LX, c0.LZ].map((v) => Math.max(8, Math.round((v * k) / 8) * 8)),
    f = atelierMinimap({
      art: () => K().campagne?.art || {},
      stale: () => perimes(K()),
      act: (op) => T.fait(op),
      paint: (u, nue, l) => minimapDuJeu(l, u, nue, true),
      bring: (q, u, how) => poste(nom, `art?use=${u}&how=${how}`, q, "image/png"),
      layers: (u) => poste(nom, "layers", { use: u }),
      holders: tenants,
      say: (m, mal) => dit(m, !!mal, mal ? undefined : 6000),
      size: (u) => (u === "zoomed" ? t : t.map((v) => v / 2)),
    });
  ouvreBoite(false, ...f.corps, barre(html("p", { class: "mot" }, "Saved with the map.")));
  boite.className = "feuilleC minimapC";
  campagneVue = f;
}
const premierTour = (c) => {
  chargeFactions();
  const F = ouverture({
    regions: c.regions.map((r) => ({ ...r, capital: !!r.province && capitaleDe(c, r.province) === r })),
    towns: c.villes,
    armies: c.armees,
    factions: FACTIONS || [],
  }).factions.filter((f) => f.regions.length || f.lords.length);
  if (!F.length) return [];
  return [
    html("h3", { style: "margin-top:22px" }, "The first turn"),
    html("p", { class: "legende" }, "Who starts where, and with whom. Press a faction to go to its capital."),
    html("button", { class: "fin", onclick: laFeuille }, icone("capital"), html("span", {}, "Campaign sheet\u2026")),
    html(
      "div",
      { class: "regions" },
      F.map((f) => {
        const t = c.regions.find((r) => r.name === (f.capital || f.regions[0]?.name)),
          a = f.regions.find((r) => r.name === f.capital)?.at || f.lords[0]?.at,
          d = t && drapeauDe(t),
          m = f.missing.filter((q) => FACTIONS?.length || !/of the game|start screen/.test(q));
        return html(
          "div",
          {
            class: "ligne",
            onclick: () => {
              if (t) {
                paysC = t.id;
                reglages();
              }
              a && vole(...a, 60);
            },
          },
          d ? html("img", { class: "tenant", src: d, alt: "" }) : icone("town"),
          html(
            "span",
            {},
            f.name,
            html("small", {}, [f.capital, ...f.lords.map((l) => l.name)].filter(Boolean).join(", ")),
            ...m.map((q) =>
              html("small", { class: /^no lord/.test(q) ? null : "etroit" }, q[0].toUpperCase() + q.slice(1)),
            ),
          ),
          html("small", {}, f.regions.length),
        );
      }),
    ),
  ];
};
/** the capital of its province : the region in hand, or a button that makes it so */
const capitaleR = (r, c, fait) => {
  if (!r.province || !villeR(r)) return null;
  const d = capitaleDe(c, r.province);
  return d === r
    ? html("p", { class: "legende" }, `The capital of ${r.province}`)
    : html(
        "button",
        {
          class: "fin",
          title: d ? `Now ${NR(d)}` : null,
          onclick: () => fait({ op: "province", regions: [r.id], capital: true }, `${NR(r)} leads ${r.province}`),
        },
        icone("capital"),
        html("span", {}, "Make it the capital"),
      );
};
/** is this land played, or is it scenery ? The map works it out ; a portal or a script can only be told by hand */
const joueR = (r, fait) =>
  html(
    "label",
    { class: "champ" },
    html("span", { class: "quoi" }, icone("regions")),
    html(
      "select",
      {
        "aria-label": "On the minimap",
        title: "Where no army can go, the minimap leaves the parchment bare",
        onchange: (e) => fait({ op: "province", regions: [r.id], play: e.target.value }),
      },
      [
        ["", "On the minimap: coloured where armies can go"],
        ["yes", "On the minimap: always coloured"],
        ["no", "On the minimap: scenery, bare parchment"],
      ].map(([k, n]) => html("option", { value: k, ...((r.play || "") === k ? { selected: "" } : {}) }, n)),
    ),
  );
/** a hideout : nothing betrays it on the minimap nor in the menu of the game */
const secretR = (r, fait) =>
  html(
    "label",
    { class: "ligne" },
    html("input", {
      type: "checkbox",
      checked: r.secret ? "" : null,
      onchange: (e) => fait({ op: "province", regions: [r.id], secret: e.target.checked }),
    }),
    html(
      "span",
      {},
      "Secret",
      html("small", {}, "Its land and its borders never show on the minimap, nor on the pictures made for the game"),
    ),
  );
const couleurR = (r, fait) => {
  const auto = teintes(K()).get(r.id),
    hexa = r.rgb && "#" + r.rgb.map((v) => v.toString(16).padStart(2, "0")).join("");
  return html(
    "label",
    { class: "champ" },
    html("span", { class: "quoi" }, icone("regions")),
    html("input", {
      type: "color",
      "aria-label": "Its colour on the map of the game",
      title: "Its colour on the map of the game",
      value:
        hexa ||
        (auto
          ? "#" +
            auto
              .map((v) =>
                Math.round(v * 255)
                  .toString(16)
                  .padStart(2, "0"),
              )
              .join("")
          : "#8a6d3b"),
      onchange: (e) =>
        fait({
          op: "province",
          regions: [r.id],
          rgb: [1, 3, 5].map((i) => parseInt(e.target.value.slice(i, i + 2), 16)),
        }),
    }),
    html("small", {}, hexa ? "" : "chosen for you"),
  );
};
/** who holds a region, among all the factions of the game when its kit is here, then what the game takes the land for */
let jeuLa = true;
fetch("/api/machine")
  .then((r) => r.json())
  .then((m) => {
    jeuLa = m.game?.state !== "missing";
    if (!jeuLa && ["forest", "biome", "scene"].includes(outil.id)) reglages();
  })
  .catch(() => {});
let FACTIONS = null;
T.factions = () => FACTIONS || [];
const nomF = (f) => (f.twin ? `${f.name} \u00b7 ${f.key}` : f.name);
function chargeFactions() {
  if (FACTIONS) return;
  FACTIONS = [];
  fetch("/api/factions")
    .then((q) => (q.ok ? q.json() : []))
    .then((l) => {
      if (!Array.isArray(l) || !l.length) return;
      FACTIONS = l;
      if (teinteMini === "owners") petite();
      if (["claim", "town"].includes(outil.id) && !document.activeElement?.matches?.("#reglages input")) reglages();
      else document.querySelector("#lesmaitres")?.replaceWith(listeMaitres(K()));
      campagneVue?.refais();
    })
    .catch(() => {});
}
/** what is typed for an owner : the faction of the game it names, if any, and the name to keep. Two factions with one name are told apart by their key */
const nomMaitre = (s) => {
  const q = s.trim(),
    n = q.toLowerCase(),
    g = (FACTIONS || []).find((f) => nomF(f).toLowerCase() === n || f.key === n);
  return { q, g, nom: g ? (g.twin ? g.key : g.name) : q };
};
const listeMaitres = (c) => {
  const L = FACTIONS || [],
    eux = new Set(L.map((q) => q.name)),
    nous = [...new Set([...DUCHES, ...c.regions.map((q) => q.owner)])].filter((n) => n && !eux.has(n)).sort();
  return html(
    "datalist",
    { id: "lesmaitres" },
    nous.map((n) => html("option", { value: n })),
    L.map((q) => html("option", { value: nomF(q), label: q.people + (q.start ? "" : ", no lord to start with yet") })),
  );
};
function maitre(r, c, fait) {
  chargeFactions();
  const f = FACTIONS.find((q) => q.key === r.faction);
  const change = (e) => {
    const { q, g } = nomMaitre(e.target.value);
    if (q === (f ? nomF(f) : r.owner || "")) return;
    fait({ op: "province", regions: [r.id], owner: g ? g.name : q, ...(g ? { faction: g.key } : {}) });
  };
  return [
    html(
      "label",
      { class: "champ" },
      html(
        "span",
        { class: "quoi" },
        drapeauDe(r) ? html("img", { class: "tenant", src: drapeauDe(r), alt: "" }) : icone("town"),
      ),
      html("input", {
        type: "text",
        "aria-label": "Who holds it",
        placeholder: "Who holds it: a name, a people",
        value: f ? nomF(f) : r.owner || "",
        maxlength: 120,
        list: "lesmaitres",
        onchange: change,
      }),
    ),
    listeMaitres(c),
    f && !f.start
      ? html(
          "p",
          { class: "legende" },
          "The Immortal Empires give this faction no lord: another one of its people will stand in for it.",
        )
      : null,
    html(
      "label",
      { class: "champ" },
      html("span", { class: "quoi" }, icone("climate")),
      html(
        "select",
        {
          "aria-label": "Climate",
          onchange: (e) => fait({ op: "province", regions: [r.id], climate: e.target.value }),
        },
        html(
          "option",
          { value: "" },
          "Climate: as the land says" +
            ((n) => (n ? ", " + CLIMATS[n].name.toLowerCase() : ""))(climatsPeints(c).get(r.id)),
        ),
        Object.entries(CLIMATS).map(([k, n]) =>
          html("option", { value: k, ...(r.climate === k ? { selected: "" } : {}) }, n.name),
        ),
      ),
    ),
    couleurR(r, fait),
  ].filter(Boolean);
}
let placesP = null,
  etiqs = [],
  etiqK = "",
  marques = [];
function etiq(neuf) {
  if (marques.length && performance.now() - marques[0].t > 9000) {
    marques = marques.filter((m) => performance.now() - m.t < 9000);
    neuf = true;
  }
  const E = $("#etiquettes");
  if (neuf) {
    const c = K(),
      brut = [
        ...c.villes.map((v) => ({
          x: v.x,
          z: v.z,
          y: v.unique ? 6.4 : v.rang === "majeure" ? 2.7 : 1.7,
          c: "ville" + (v.rang === "majeure" ? "" : " mineure"),
          n: v.en,
          i: drapeau(v),
          p: v.rang === "majeure" ? 0 : 1,
        })),
        ...c.lieux.map((l) => ({ x: l.x, z: l.z, y: 1.3, c: "lieu", n: l.nom, p: 2 })),
        ...(calque.regions || outil.id === "claim"
          ? [...placesMers(c)].map(([i, [x, z]]) => ({ x, z, y: 0.5, c: "lieu mer", n: NR(regionDe(c, i)), p: 0 }))
          : []),
        ...(calque.regions || outil.id === "claim"
          ? provinces()
              .map(([n, l], i) => {
                if (!i) placesP = placesDe(c);
                const V = l.map(villeR).filter(Boolean);
                return (
                  V.length &&
                  !(V.length === 1 && [V[0].en, V[0].nom].includes(n)) && {
                    pro: 1,
                    ou: placesP.get(n) || [],
                    x: V.reduce((s, v) => s + v.x, 0) / V.length,
                    z: V.reduce((s, v) => s + v.z, 0) / V.length,
                    y: 1,
                    c: "lieu province",
                    n,
                    p: -0.5,
                  }
                );
              })
              .filter(Boolean)
          : []),
        ...(calque.armees ? c.armees.map((a) => ({ x: a.x, z: a.z, y: 0, arm: a, n: a.nom, p: 1 })) : []),
        ...marques.map((m) => ({ x: m.x, z: m.z, y: 0.4, c: "marque", n: "", p: -2, a: { text: m.n }, m })),
        ...(onglet === "alertes" && alertes
          ? alertes.warnings.map((a, i) => ({ x: a.x, z: a.z, y: 0.5, c: "alerte", a, k: i + 1, n: "", p: -1 }))
          : []),
      ],
      cle = JSON.stringify([
        E.lang,
        ...brut.map(({ arm, m, ...e }) => [
          e,
          arm && [
            arm.id,
            arm.kind,
            armee === arm.id,
            NIV[jugeA(arm)?.level || 0],
            tenue?.id === arm.id && tenue.why[0],
          ],
          m?.t,
        ]),
      ]);
    if (cle === etiqK && etiqs.length === brut.length)
      for (const e of etiqs) {
        const b = brut[e.nb];
        e.x = b.x;
        e.z = b.z;
        e.a = b.a;
        e.arm = b.arm;
        e.ou = b.ou;
      } // a stroke of the brush changes no name : a great map has hundreds of them, they are not made again
    else {
      etiqK = cle;
      etiqs = brut
        .map((e, nb) => {
          e.nb = nb;
          e.el = e.m
            ? (e.m.el ||= html(
                "div",
                { class: "e alerte marque", title: "The AI: " + e.m.n, onclick: () => vole(e.x, e.z, 22) },
                sceau("ia", "bleu"),
              ))
            : e.arm
              ? html(
                  "div",
                  {
                    class: "e armee" + (armee === e.arm.id ? " tenue" : ""),
                    "data-v": NIV[jugeA(e.arm)?.level || 0],
                    onpointerdown: (q) => prendArmee(q, e.arm.id, e.el),
                  },
                  html("span", {}, e.n, html("small", {}, tenue?.id === e.arm.id ? tenue.why[0] || "" : "")),
                  etendard(e.arm.kind),
                )
              : e.a
                ? html(
                    "div",
                    { class: "e alerte", title: e.a.text, onclick: () => montreA(e.a, e.k - 1) },
                    html("span", { class: "pion" + (e.a.level < 2 ? " n1" : "") }, e.k),
                  )
                : html("div", { class: "e " + e.c }, e.i ? html("img", { src: e.i, alt: "" }) : null, e.n);
          return e;
        })
        .sort((a, b) => a.p - b.p);
      E.classList.add("net");
      requestAnimationFrame(() => requestAnimationFrame(() => E.classList.remove("net")));
      E.replaceChildren(...etiqs.map((e) => e.el));
    }
    for (const e of etiqs) {
      e.w = e.el.offsetWidth;
      e.h = e.el.offsetHeight;
    }
  }
  E.classList.toggle("outille", outil.type !== "main");
  E.classList.toggle("rase", outil.id === "bulldoze");
  let murs = null;
  const W = E.clientWidth,
    H = E.clientHeight,
    pris = [],
    loin = false;
  for (const e of etiqs) {
    if (tenue && e.arm?.id === tenue.id) {
      e.x = tenue.x;
      e.z = tenue.z;
    }
    const q = V.cam && R.projette(V.cam, e.x, K().haut(e.x, e.z) + e.y, e.z);
    let o =
      q &&
      q[0] > -0.05 &&
      q[0] < 1.05 &&
      q[1] > -0.05 &&
      q[1] < 1.05 &&
      (e.a ? e.m || e.a.level > 1 || cam.l < 28 : e.arm ? 1 : calque.noms)
        ? 1
        : 0;
    let X = 0,
      Y = 0;
    if (o) {
      let x = q[0] * W - e.w / 2,
        y = q[1] * H - e.h * (e.a || e.pro ? 0.5 : 1);
      const prend = (x, y, w, h) => pris.some((r) => x < r[2] && x + w > r[0] && y < r[3] && y + h > r[1]);
      if (e.pro) {
        // on its own land, clear of the towns and of the other names ; smaller if it must, or not at all
        murs ??= etiqs
          .filter((v) => v.i || /^ville/.test(v.c))
          .map((v) => {
            const q = R.projette(V.cam, v.x, K().haut(v.x, v.z), v.z);
            if (!q || q[0] < -0.1 || q[0] > 1.1 || q[1] < -0.1 || q[1] > 1.1) return null;
            const h = loin
              ? H * (v.p < 1 ? 0.047 : 0.029) * (1 - 0.7 * lisse(borne((q[2] - 200) / 500, 0, 1)))
              : borne((H * 2.4) / q[2], 14, 90);
            return [q[0] * W - h * 0.7, q[1] * H - h, q[0] * W + h * 0.7, q[1] * H];
          })
          .filter(Boolean);
        let bon = null;
        const libre = (i, g) => {
          const p = e.ou[i],
            q = p && R.projette(V.cam, p[0], K().haut(...p), p[1]);
          if (!q) return;
          const w = e.w * g,
            h = e.h * g,
            X = q[0] * W - w / 2,
            Y = q[1] * H - h / 2;
          if (
            X < 4 ||
            Y < 4 ||
            X + w > W - 4 ||
            Y + h > H - 4 ||
            prend(X, Y, w, h) ||
            murs.some((r) => X < r[2] && X + w > r[0] && Y < r[3] && Y + h > r[1])
          )
            return;
          bon = [X, Y, w, h, g, i];
          return true;
        };
        if (!(e.cote && libre(...e.cote)))
          for (const g of [1, 0.78]) {
            for (let i = 0; i < e.ou.length && !bon; i++) libre(i, g);
            if (bon) break;
          }
        if (!bon) o = 0;
        else {
          [x, y] = bon;
          e.cote = [bon[5], bon[4]];
          e.g = bon[4];
          pris.push([x - 4, y - 1, x + bon[2] + 4, y + bon[3] + 1]);
        }
      } else if (e.arm) {
        const tenu = armee === e.arm.id || tenue?.id === e.arm.id;
        if (q[2] > 150) o = 0;
        else {
          const muet = !tenu && prend(x, y, e.w, 19);
          e.el.classList.toggle("muet", muet);
          if (!muet) pris.push([x, y, x + e.w, y + 19]);
        }
      } else if (!e.a && !e.pro && loin && e.p <= 1) {
        if (q[2] > (e.p === 1 ? 300 : e.p ? 700 : 1e4)) o = 0;
        else {
          const seul = q[2] > 420 && !!e.i;
          e.el.classList.toggle("blason", seul);
          const h = H * (e.p < 1 ? 0.047 : 0.029) * (1 - 0.7 * lisse(borne((q[2] - 200) / 500, 0, 1))),
            B = q[1] * H,
            P = [
              [q[0] * W + h * 0.75, B - h * 0.5 - e.h / 2],
              [q[0] * W - h * 0.75 - e.w, B - h * 0.5 - e.h / 2],
              [x, B - h * 1.35 - e.h],
              [x, B + 3],
            ],
            n = seul ? 0 : [e.cote ?? 0, 0, 1, 2, 3].find((k) => !prend(P[k][0], P[k][1], e.w, e.h));
          if (n == null) o = 0;
          else if (seul) {
            x = q[0] * W - 11;
            y = B - 13;
            if (e.p || prend(x, y, 18, 22)) o = 0;
            else pris.push([x, y, x + 18, y + 22]);
          } else {
            e.cote = n;
            [x, y] = P[n];
            pris.push([x - 4, y - 1, x + e.w + 4, y + e.h + 1], [q[0] * W - h * 0.6, B - h, q[0] * W + h * 0.6, B]);
          }
        }
      } else if (!e.a) {
        if (q[2] > (e.p === 2 ? 95 : 190) || pris.some((r) => x < r[2] && x + e.w > r[0] && y < r[3] && y + e.h > r[1]))
          o = 0;
        else pris.push([x - 4, y - 2, x + e.w + 4, y + e.h + 2]);
      }
      X = x;
      Y = y;
      e.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)` + (e.g < 1 ? ` scale(${e.g})` : "");
    }
    e.o = o;
    e.X = o ? X : -1e4;
    e.Y = o ? Y : -1e4;
    e.el.style.opacity = o;
    e.el.style.visibility = q ? "" : "hidden";
    if (e.a || e.arm) e.el.style.pointerEvents = o ? "" : "none";
  }
}

// ================================================================ the sheet of a place : its first words under the pointer, all of it on a click
const bref = (f) =>
  [
    html("h3", {}, f.name),
    f.where?.trim() ? html("p", { class: "ou" }, f.where) : null,
    html("p", { class: "legende" }, "Click to read its sheet"),
  ].filter(Boolean);
let ficheT = null,
  ficheE = null,
  fixe = false,
  ficheN = 0;
const F_ = $("#fiche"),
  cacheF = () => {
    clearTimeout(ficheT);
    ficheN++;
    ficheE = null;
    fixe = false;
    F_.classList.remove("on", "fixe");
    F_.hidden = true;
  };
/** the card beside the place, whole inside the map whatever its length */
/** what a card must not hide, as boxes on the screen with a weight : the name, the walls, the roads that lead to the gate, then the other names and the small map */
function autour(n, x, y) {
  const c = K(),
    W = toile.clientWidth,
    H = toile.clientHeight,
    Z = [],
    v = c.villes.find((v) => (v.en || v.nom) === n),
    p = v || c.lieux.find((l) => l.nom === n),
    ecran = (x, y, z) => {
      const q = R.projette(V.cam, x, y, z);
      return q && [q[0] * W, q[1] * H];
    },
    B = [x - 8, y - 8, x + 8, y + 8],
    met = (B, q) => {
      if (q) {
        B[0] = Math.min(B[0], q[0]);
        B[1] = Math.min(B[1], q[1]);
        B[2] = Math.max(B[2], q[0]);
        B[3] = Math.max(B[3], q[1]);
      }
    };
  for (const e of etiqs)
    if (e.o && !e.a) {
      const q = [e.X - 4, e.Y - 3, e.X + e.w + 4, e.Y + e.h + 3],
        moi = e.n === n && !e.arm;
      Z.push([...q, moi ? 60 : 6]);
      if (moi) {
        met(B, q);
        met(B, q.slice(2));
      }
    }
  if (p) {
    const M = v ? [...c.inst.values()].filter((i) => i.ville === v.nom) : [],
      C = [1e9, 1e9, -1e9, -1e9];
    let r = 1.2;
    for (const i of M) {
      const b = c.sc.modeles[i.m],
        m = c.mDe(i),
        Y = c.yDe(i);
      if (!b?.lo) continue;
      for (let k = 0; k < 8; k++) {
        const a = [k & 1 ? b.hi[0] : b.lo[0], k & 2 ? b.hi[1] : b.lo[1], k & 4 ? b.hi[2] : b.lo[2]],
          w = [0, 1, 2].map((j) => m[j] * a[0] + m[j + 3] * a[1] + m[j + 6] * a[2]);
        r = Math.max(r, Math.min(6, Math.hypot(w[0], w[2]) * 0.8));
        met(C, ecran(i.p[0] + w[0], Y + w[1], i.p[2] + w[2]));
      }
    }
    if (!M.length)
      for (let k = 0; k < 8; k++) {
        const X = p.x + r * Math.cos(k * 0.785),
          z = p.z + r * Math.sin(k * 0.785);
        met(C, ecran(X, c.haut(X, z), z));
      }
    if (C[2] > C[0]) {
      Z.push([...C, 12]);
      met(B, C);
      met(B, C.slice(2));
    }
    if (v)
      for (let a = -r - 2.6; a <= r + 2.6; a += 0.35)
        for (let b = -r - 2.6; b <= r + 2.6; b += 0.35) {
          const X = p.x + a,
            z = p.z + b;
          if (Math.hypot(a, b) > r + 2.6 || X < 0 || z < 0 || X > c.LX || z > c.LZ || !c.val("R", X, z)) continue;
          const q = ecran(X, c.haut(X, z), z);
          if (q) Z.push([q[0] - 5, q[1] - 5, q[0] + 5, q[1] + 5, 9]);
        }
  }
  const m = $("#petite").getBoundingClientRect(),
    t = toile.getBoundingClientRect();
  if (m.width) Z.push([m.left - t.left, m.top - t.top, m.right - t.left, m.bottom - t.top, 3]);
  return { Z, B: [Math.max(0, B[0]), Math.max(0, B[1]), Math.min(W, B[2]), Math.min(H, B[3])] };
}
/** the corner where a card of w by h hides the least, as near as can be */
function coteLibre({ Z, B }, w, h, W, H) {
  const bx = (v) => borne(v, 8, Math.max(8, W - w - 8)),
    by = (v) => borne(v, 8, Math.max(8, H - h - 8)),
    mx = (B[0] + B[2]) / 2,
    my = (B[1] + B[3]) / 2;
  let m = null;
  for (const l of [B[2] + 16, B[0] - w - 16, mx - w / 2, 8, W - w - 8, B[2] - w, B[0]].map(bx))
    for (const t of [my - h / 3, my - h / 2, B[1] - h - 16, B[3] + 16, 8, H - h - 8, B[1], B[3] - h].map(by)) {
      let q =
        0.9 * Math.hypot(Math.max(0, l - B[2], B[0] - l - w), Math.max(0, t - B[3], B[1] - t - h)) * 10 +
        0.2 * Math.abs(t + h / 2 - my);
      for (const z of Z)
        q +=
          z[4] *
          Math.max(0, Math.min(l + w, z[2]) - Math.max(l, z[0])) *
          Math.max(0, Math.min(t + h, z[3]) - Math.max(t, z[1]));
      if (!m || q < m[0]) m = [q, l, t];
    }
  return m.slice(1);
}
function degage(n, a, b, w, h, W, H) {
  const { Z } = autour(n, -99, -99),
    dessous = Z.filter((z) => (z[4] === 60 || z[4] === 9) && z[0] < a + w && z[2] > a && z[1] < b + h && z[3] > b),
    c = K(),
    p = c.villes.find((v) => (v.en || v.nom) === n) || c.lieux.find((l) => l.nom === n);
  if (!p || !(dessous.some((z) => z[4] === 60) || dessous.length > 3)) return;
  const droite = W - w - 8,
    g = R.touche(V, droite / 2 / W, 0.42);
  if (!g) return;
  F_.style.left = Math.max(8, droite) + "px";
  but.x += p.x - g[0];
  but.z += p.z - g[1];
  serre();
  besoin = true;
}
function poseF(x, y, l, n) {
  const W = toile.clientWidth,
    H = toile.clientHeight;
  F_.replaceChildren(...l);
  F_.hidden = false;
  F_.scrollTop = 0;
  F_.style.maxHeight = H - 16 + "px";
  const w = F_.offsetWidth,
    h = F_.offsetHeight;
  const [a, b] = n
    ? coteLibre(autour(n, x, y), w, h, W, H)
    : [
        borne(x + 22 + w > W && x - w - 22 >= 8 ? x - w - 22 : x + 22, 8, Math.max(8, W - w - 8)),
        borne(y - h / 3, 8, Math.max(8, H - h - 8)),
      ];
  F_.style.left = a + "px";
  F_.style.top = b + "px";
  if (n) degage(n, a, b, w, h, W, H);
  F_.classList.add("on");
}
/** what the author wrote of a place, on any map */
const mienne = (n) => {
  const m = fichePropre(K(), n);
  return [
    html("h3", {}, n),
    m?.image ? html("img", { class: "vue", src: `/cartes/${nom}/images/${m.image}`, alt: "Picture of " + n }) : null,
    m?.text ? html("p", { class: "dit libre" }, m.text) : null,
    m?.fields ? html("dl", {}, ...m.fields.flatMap(([a, b]) => [html("dt", {}, a), html("dd", {}, b)])) : null,
    m ? null : html("p", { class: "legende" }, "Nothing is written about this place yet."),
    html(
      "button",
      { class: "fin", onclick: () => ecrisF(n) },
      sceau("plume", "miel"),
      html("span", {}, m ? "Change this sheet" : "Write about it"),
    ),
  ].filter(Boolean);
};
function ecrisF(n) {
  cacheF();
  const m = fichePropre(K(), n) || {};
  let image = m.image || "";
  const texte = html("textarea", {
    rows: 6,
    maxlength: 4000,
    "aria-label": "What to say of " + n,
    placeholder: "Its story, its people, what waits there\u2026",
  });
  texte.value = m.text || "";
  const L = html("div", { class: "champs" }),
    ligne = (a = "", b = "") => {
      const d = html(
        "div",
        {},
        html("input", {
          type: "text",
          maxlength: 40,
          value: a,
          placeholder: "Population, ruler\u2026",
          "aria-label": "Name of the line",
        }),
        html("input", {
          type: "text",
          maxlength: 300,
          value: b,
          placeholder: "What it says",
          "aria-label": "What the line says",
        }),
        html(
          "button",
          {
            class: "clos",
            "aria-label": "Take this line away",
            onclick: () => {
              d.remove();
              plus.disabled = false;
            },
          },
          "\u00d7",
        ),
      );
      L.append(d);
      plus.disabled = L.children.length >= MAXCHAMPS;
      return d;
    },
    plus = html(
      "button",
      { class: "fin", onclick: () => ligne().querySelector("input").focus() },
      sceau("valide", "miel"),
      html("span", {}, "Add a line"),
    );
  const vue = html("div", { class: "vue" }),
    montre = () =>
      vue.replaceChildren(
        ...(image
          ? [
              html("img", { src: `/cartes/${nom}/images/${image}`, alt: "" }),
              html(
                "button",
                {
                  class: "fin",
                  onclick: () => {
                    image = "";
                    montre();
                  },
                },
                sceau("retire"),
                html("span", {}, "Take the picture away"),
              ),
            ]
          : [
              html(
                "label",
                { class: "fin" },
                sceau("image", "miel"),
                html("span", {}, "Choose a picture\u2026"),
                html("input", {
                  type: "file",
                  accept: "image/png,image/jpeg,image/webp",
                  hidden: true,
                  onchange: async (e) => {
                    const f = e.target.files[0];
                    if (!f) return;
                    try {
                      if (f.size > 1e7) throw Error("This picture is over 10 MB: take a smaller one");
                      image = (await poste(nom, "picture", f, f.type)).image;
                      montre();
                    } catch (q) {
                      dit(q.message, true);
                    }
                  },
                }),
              ),
            ]),
      );
  const garde_ = () => {
    try {
      T.fait({
        op: "sheet",
        name: n,
        text: texte.value,
        fields: [...L.children].map((d) => [...d.querySelectorAll("input")].map((i) => i.value)),
        ...(image ? { image } : {}),
      });
      boite.close();
      dit("Written. Ctrl+Z takes it back.");
    } catch (e) {
      dit(e.message, true);
    }
  };
  for (const [a, b] of m.fields || []) ligne(a, b);
  montre();
  ouvreBoite(
    false,
    html("h2", {}, n),
    texte,
    html("h3", {}, "Lines of your own"),
    L,
    plus,
    html("h3", {}, "Picture"),
    vue,
    barre(html("button", { class: "fin", onclick: garde_ }, sceau("valide"), html("span", {}, "Keep this sheet"))),
  );
  texte.focus();
}
function ouvreF(n, x, y) {
  cacheF();
  fixe = true;
  F_.classList.add("fixe");
  poseF(
    x,
    y,
    [
      html(
        "button",
        {
          class: "clos",
          "aria-label": "Close the card",
          onclick: () => {
            cacheF();
            toile.focus({ preventScroll: true });
          },
        },
        "\u00d7",
      ),
      ...mienne(n),
    ],
    n,
  );
}
/** the place under the pointer : its name first, then its ground */
const surNom = (x, y) =>
  etiqs.find((e) => e.o && !e.a && !e.arm && x > e.X - 3 && x < e.X + e.w + 3 && y > e.Y - 2 && y < e.Y + e.h + 2);
function souslaMain(x, y) {
  const e = surNom(x, y);
  if (e) return e;
  vise();
  return (
    (sol0 &&
      etiqs
        .filter((e) => !e.a && !e.arm)
        .map((e) => [Math.hypot(e.x - sol0[0], e.z - sol0[1]), e])
        .filter(([d, e]) => d < (e.p === 2 ? 0.8 : 1.7))
        .sort((a, b) => a[0] - b[0])[0]?.[1]) ||
    null
  );
}
toile.addEventListener("pointermove", (e) => {
  if (fixe) return;
  clearTimeout(ficheT);
  const r = toile.getBoundingClientRect(),
    x = e.clientX - r.left,
    y = e.clientY - r.top;
  if (geste || e.buttons || outil.id !== "look") return cacheF();
  if (ficheE && Math.hypot(x - ficheE.x, y - ficheE.y) > 14 && souslaMain(x, y)?.n !== ficheE.n) cacheF();
  if (!ficheE)
    ficheT = setTimeout(() => {
      const q = souslaMain(x, y),
        m = q && fichePropre(K(), q.n),
        f = m ? { name: q.n, where: m.text?.split("\n")[0].slice(0, 90), known: true } : null;
      if (!f || fixe || geste || outil.id !== "look") return;
      ficheE = { x, y, n: q.n };
      poseF(x, y, bref(f));
    }, 260);
});
for (const n of ["pointerdown", "pointerleave", "wheel"])
  toile.addEventListener(n, () => fixe || cacheF(), { passive: true });

// ================================================================ parchment, small and unfolded
const mini = $("#mini"),
  miniv = $("#miniv"),
  grande = $("#grande"),
  grandev = $("#grandev");
let miniT = null;
const CHAMP = 120;
let ouvrier = null,
  nPetite = 0,
  nCommande = 0;
const commandes = new Map();
try {
  ouvrier = new Worker("petite.js", { type: "module" });
  const { modeles, neige, royaume, classes, u, hex, UX, UZ } = b.sc;
  ouvrier.postMessage({
    sc: {
      modeles: Object.fromEntries(Object.entries(modeles).map(([m, q]) => [m, { lo: q.lo, hi: q.hi }])),
      neige,
      royaume,
      classes,
      u,
      hex,
      UX,
      UZ,
    },
  });
  ouvrier.onmessage = ({ data: d }) => {
    rends(d.C);
    if (d.faute) return ouvrier?.onerror({ message: d.faute });
    if (commandes.has(d.n)) {
      commandes.get(d.n)(d.im);
      commandes.delete(d.n);
      return;
    }
    if (d.n !== nPetite) return d.im.close();
    mini.width = d.im.width;
    mini.height = d.im.height;
    mini.getContext("2d").drawImage(d.im, 0, 0);
    d.im.close();
  };
  ouvrier.onerror = (e) => {
    console.error("parchment worker: " + e.message);
    ouvrier = null;
    for (const f of commandes.values()) f(null);
    commandes.clear();
    petite();
  };
} catch {}
let teinteMini = localStorage.getItem("cartographer-minimap") === "owners" ? "owners" : "provinces";
const teinteB = $("#teinte"),
  ditTeinte = () => {
    teinteB.setAttribute("aria-pressed", teinteMini === "owners");
    teinteB.title =
      teinteMini === "owners"
        ? "Colours of the owners. Neighbours too alike are set a little apart. Press for the provinces"
        : "Colours of the provinces. Press for the owners";
    teinteB.setAttribute("aria-label", teinteB.title);
  };
teinteB.append(icone("regions"));
teinteB.onclick = () => {
  teinteMini = teinteMini === "owners" ? "provinces" : "owners";
  localStorage.setItem("cartographer-minimap", teinteMini);
  chargeFactions();
  ditTeinte();
  petite();
};
ditTeinte();
function petite() {
  clearTimeout(miniT);
  miniT = setTimeout(() => {
    if (geste) return petite();
    const w = 540,
      h = Math.round((w * K().LZ) / K().LX),
      o = { leger: true, couleurs: couleursDe(K(), teinteMini, FACTIONS || []), ...mainDe("minimap") };
    miniv.width = w;
    miniv.height = h;
    if (ouvrier) {
      const n = ++nPetite;
      colis(K(), w, h, n, o, () => n !== nPetite || !!geste).then((m) => {
        if (m && n === nPetite) ouvrier?.postMessage(...m);
        else if (n === nPetite) petite();
      });
    } else {
      mini.width = w;
      mini.height = h;
      mini.getContext("2d").putImageData(new ImageData(minimap(K(), w, h, o), w, h), 0, 0);
    }
    champ(miniv);
    if (!$("#parchemin").hidden) deplie();
  }, 500);
}
/** what the author changed on a picture of the game : their picture, and how strongly ours is drawn */
const mainDe = (u) => {
  const f = K().campagne?.art?.[u]?.image;
  return { forces: forcesDe(K()), dessus: f ? `/cartes/${nom}/images/${f}` : null };
};
/** the minimap of the game, painted apart for a sheet : an address of picture */
async function minimapDuJeu(large, use = "zoomed", nue = false, entiere = false) {
  const c = K(),
    cadre = entiere ? [0, 0, c.LX, c.LZ] : cadreOuvert(c),
    plus = { ...mainDe(use), gras: use === "minimap" ? 2 : 1 },
    LX = cadre[2] - cadre[0],
    LZ = cadre[3] - cadre[1],
    w = Math.round(Math.min(large, (large * LX) / LZ)),
    h = Math.round((w * LZ) / LX),
    couleurs = nue ? null : couleursDe(c, "owners", FACTIONS || []),
    cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const x = cv.getContext("2d");
  if (ouvrier) {
    const n = --nCommande,
      m = await colis(c, w, h, n, { couleurs, cadre, ...plus }),
      im = await new Promise((bon) => {
        ouvrier ? (commandes.set(n, bon), ouvrier.postMessage(...m)) : bon(null);
      });
    if (im) {
      x.drawImage(im, 0, 0);
      im.close();
      return cv.toDataURL("image/jpeg", 0.88);
    }
  }
  x.putImageData(
    new ImageData(minimap(c, w, h, { couleurs, cadre, gras: plus.gras, forces: plus.forces }), w, h),
    0,
    0,
  );
  return cv.toDataURL("image/jpeg", 0.88);
}
function deplie() {
  const c = K(),
    k = Math.min((innerWidth * 0.9) / c.LX, (innerHeight - 90) / c.LZ),
    s = Math.min(2, 1.4 * devicePixelRatio);
  for (const q of [grande, grandev]) {
    q.width = Math.round(c.LX * k * s);
    q.height = Math.round(c.LZ * k * s);
    q.style.width = c.LX * k + "px";
    q.style.height = c.LZ * k + "px";
  }
  peintCarte(grande, c, { alertes: onglet === "alertes" ? alertes?.warnings : [] });
  champ(grandev);
}
function champ(cv) {
  const c = V.cam;
  if (!c) return;
  const x = cv.getContext("2d"),
    W = cv.width,
    H = cv.height,
    P = [
      [0, 1],
      [1, 1],
      [1, 0.12],
      [0, 0.12],
    ].map(([u, w]) => {
      let d = R.rayon(c, u, w);
      const t = d[1] < -0.02 ? Math.min(c.oeil[1] / -d[1], CHAMP) : CHAMP;
      return [((c.oeil[0] + d[0] * t) / K().LX) * W, H - ((c.oeil[2] + d[2] * t) / K().LZ) * H];
    });
  x.clearRect(0, 0, W, H);
  x.beginPath();
  P.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
  x.closePath();
  x.fillStyle = `rgba(142,40,32,${cv === miniv ? 0.1 : 0.05})`;
  x.fill();
  x.lineWidth = cv === miniv ? 2 : 1.6;
  x.strokeStyle = "rgba(142,40,32,.85)";
  x.stroke();
}
const parchemin = (o) => {
  $("#parchemin").hidden = !o;
  if (o) {
    deplie();
    $(".ferme").focus({ preventScroll: true });
  } else toile.focus();
};
const surCarte = (cv, apres) => {
  let on = false;
  const va = (e) => {
    const r = cv.getBoundingClientRect();
    vole(((e.clientX - r.left) / r.width) * K().LX, (1 - (e.clientY - r.top) / r.height) * K().LZ, but.l);
  };
  cv.onpointerdown = (e) => {
    on = true;
    cv.setPointerCapture(e.pointerId);
    va(e);
  };
  cv.onpointermove = (e) => on && va(e);
  cv.onpointerup = () => {
    on = false;
    apres?.();
  };
};
surCarte(mini);
surCarte(grande, () => parchemin(false));
$("#grand").onclick = () => parchemin(true);
$(".ferme").onclick = () => parchemin(false);
$("#parchemin").onclick = (e) => {
  if (e.target.id === "parchemin") parchemin(false);
};

// ================================================================ before and after
function comparer(o, n = 0) {
  if (o) {
    if (!avantV || avantN !== n) {
      if (avantV) R.lache(avantV);
      const c = new Carte(b.sc, b);
      for (const { op } of K().passe.slice(0, n)) c.applique(structuredClone(op));
      avantV = R.vue(c);
      avantN = n;
    }
  } else if (avantV) {
    R.lache(avantV);
    avantV = null;
  }
  compare = o;
  $("#glissoir").hidden = !o;
  $("#glissoir .avant").textContent = n ? "Before this" : "Before";
  $("#glissoir .apres").textContent = "Now";
  bouton("compare", o);
  if (o) glisse(part);
  change();
}
const glisse = (p) => {
  part = borne(p, 0.03, 0.97);
  $("#glissoir").style.left = part * 100 + "%";
  change();
};
{
  const g = $("#glissoir button");
  let on = false;
  g.onpointerdown = (e) => {
    on = true;
    g.setPointerCapture(e.pointerId);
  };
  g.onpointermove = (e) => {
    if (on) {
      const r = toile.getBoundingClientRect();
      glisse((e.clientX - r.left) / r.width);
    }
  };
  g.onpointerup = () => (on = false);
  g.onkeydown = (e) => {
    const d = { ArrowLeft: -0.03, ArrowRight: 0.03 }[e.key];
    if (d) {
      e.stopPropagation();
      glisse(part + d);
    }
  };
}

// ================================================================ head
// what everyone knows keeps its usual place, name, sign and key ; what only this tool does has its own pictures, in the margin
const B = {},
  bouton = (k, v) => B[k]?.setAttribute(B[k].getAttribute("role") ? "aria-checked" : "aria-pressed", v),
  ic = (k, t, touche, f, press, a) =>
    (B[k] = explique(
      html(
        "button",
        { class: "u", "aria-label": t, ...(press === undefined ? {} : { "aria-pressed": press }), onclick: f },
        trait(k),
      ),
      { n: t, t: touche, a, cote: "bas" },
    ));
const bascule = (k, v = !calque[k]) => {
    if (k === "lumiere") {
      localStorage.setItem("cartographer-light", v ? "game" : "neutral");
      dit(
        v
          ? "Light of the game: cold sun, blue shadows, mist"
          : "Neutral light: white, almost no mist, to judge the colours",
      );
    }
    if (k === "pente" && v) dit("Yellow: steeper than 17\u00b0. Orange: 27\u00b0. Red: 40\u00b0", false, 6000);
    if (k === "regions" && v && !K().regions.length)
      return dit("This map has no region yet. Take the Borders tool to share the land among the towns");
    calque[k] = v;
    bouton(k, v);
    if (k === "armees" || k === "regions") etiq(true);
    change();
  },
  plein = (v = !document.body.classList.contains("plein")) => {
    document.body.classList.toggle("plein", v);
    setTimeout(taille, 480);
    if (v) {
      if (bords) dit("Push the mouse against an edge to travel. F comes back", false, 5000);
      document.documentElement
        .requestFullscreen?.()
        .then(() => navigator.keyboard?.lock?.(["Escape"]))
        .catch(() => {});
    } else if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); // Escape stays ours : it puts the tool down before it leaves
  };
/** the whole map ; of a kingdom, the lands that hold towns : the rest is still parchment */
function vueTout() {
  const k = K();
  return { x: k.LX / 2, z: k.LZ * 0.42, l: k.LZ * 0.86, t: 1.12 };
}
const range = (d, h) => {
    Object.assign(but, pose(d, h));
    but.cap = Math.round(but.cap / 360) * 360;
    change();
  },
  tout = () => {
    const w = vueTout();
    quitte(
      Math.hypot(w.x - but.x, w.z - but.z) > but.l * 0.1 ||
        Math.abs(but.t - w.t) > 0.1 ||
        Math.abs(Math.log(w.l / but.l)) > 0.1,
    );
    Object.assign(but, vueTout());
    but.cap = Math.round(but.cap / 360) * 360;
    change();
  };
const VUESN = [
  ["Far", "A wide look over the land.", () => range(40, 40)],
  ["Game", "The camera of the campaign, as the player sees it.", () => range(23.64, 17.88)],
  ["Near", "Down among the houses.", () => range(9, 6.5)],
  ["Whole map", "Everything at once, from above.", tout],
];
const CALQUES = [
    ["noms", "Names", "N"],
    ["armees", "Lords and armies", "Y"],
    ["arbres", "Trees", "L"],
    ["relief", "Contour lines", "K"],
    ["pente", "Steep ground", ""],
    ["regions", "Regions and provinces", ""],
    ["jeu", "Army view", "J"],
    ...(Z.length ? [["gardes", "Protected ground", ""]] : []),
    ["lumiere", "Light of the game", "I"],
  ],
  ici = () => K().passe.findLast((r) => r.op.by === "you");
// a line of a menu : [name, key, what it does, { on : ticked or not, off : why it cannot be used, reste : the menu stays open }], null draws a rule, a lone text is a heading
const calquesM = () => CALQUES.map(([k, n, t]) => [n, t, () => bascule(k), { on: calque[k], reste: 1 }]);
const PASJEU = "This map does not go to the game from here.";
/** the map as files, with the folder where they are */
let exporteEnCours = false;
async function exporteCarte() {
  if (exporteEnCours) return;
  exporteEnCours = true;
  ouvreBoite(false, html("h2", {}, "Export"), html("p", {}, "The map is being written as files\u2026"), barre());
  try {
    const r = await poste(nom, "exporter", {});
    ouvreBoite(
      false,
      html("h2", {}, "Export"),
      html("p", {}, r.log),
      html("p", {}, "The files are in this folder:"),
      html("p", {}, html("code", {}, r.folder)),
      html(
        "p",
        { class: "etroit" },
        "Nothing was written into the game. To walk on this land, press Play my map: it does the rest.",
      ),
      barre(),
    );
  } catch (e) {
    ouvreBoite(
      false,
      html("h2", {}, "Export"),
      html("p", { class: "etroit" }, "The export failed: " + e.message),
      barre(),
    );
  } finally {
    exporteEnCours = false;
  }
}
/** the last trip, step by step, for whoever wants to know : how long each took, and what was said on the way */
function rapportJeu(e) {
  const L = e.report || [],
    t = (s) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`),
    texte = () =>
      [
        `The Cartographer ${e.version || "?"}, a map of ${b.sc.hex.join(" x ")} hexes`,
        ...L.flatMap((s) => [
          `${s.ok ? "ok" : s.ok === false ? "STOPPED" : "..."}  ${s.step}, ${t(s.seconds || 0)}`,
          ...(s.notes || []).map((n) => "    " + n),
        ]),
        ...(e.wrong ? [e.wrong] : []),
      ].join("\n");
  ouvreBoite(
    false,
    html("h2", {}, "The last trip, step by step"),
    L.length
      ? html(
          "ol",
          { class: "rapport" },
          ...L.map((s) =>
            html(
              "li",
              { class: s.ok ? "fini" : s.ok === false ? "mal" : "court" },
              html("b", {}, s.step),
              html("em", {}, s.ok == null ? "\u2026" : t(s.seconds || 0)),
              ...(s.notes || []).map((n) => html("p", {}, n)),
            ),
          ),
        )
      : html("p", {}, "No trip yet: press Play my map first."),
    e.wrong ? html("p", { class: "non" }, e.wrong) : null,
    barre(
      L.length
        ? html(
            "button",
            {
              class: "fin",
              onclick: () =>
                navigator.clipboard.writeText(texte()).then(
                  () => dit("Copied: paste it in your message", false, 5000),
                  () => dit("The browser did not let us copy", true),
                ),
            },
            sceau("plume"),
            html("span", {}, "Copy the report"),
          )
        : null,
      html("button", { class: "fin", onclick: essaiJeu }, sceau("annule"), html("span", {}, "Back to the page")),
    ),
  );
  boite.className = "pageJeu rapportJeu";
}
/** the way to the Steam Workshop. The launcher of the game does it, with the account of the person : nothing goes out from here */
function partageMod(e) {
  const pas = (t, d) => html("li", {}, html("b", {}, t), html("p", {}, d));
  ouvreBoite(
    false,
    html("h2", {}, "Give your map to everyone"),
    html(
      "p",
      {},
      "The game's own launcher sends mods to the Steam Workshop, under your name. Your picture and your pack are already where it looks.",
    ),
    html(
      "ol",
      { class: "rapport conseils" },
      pas("Play it once more", "From the menu, with another lord. What you check now, nobody will have to tell you."),
      pas("Open the launcher, then Mod Manager", "Your map is in the list, with its picture."),
      pas("Press the arrow beside your map", "The launcher calls it Upload. Choose the tag Campaign."),
      pas(
        "Write its page on Steam",
        "The page is hidden at first. Say what your map is, who it is for, and what is not finished. Then make it public, when you are ready.",
      ),
    ),
    html(
      "p",
      { class: "calme" },
      "Changed your map later? Make your mod again, then press the same arrow: the page stays, and players get the new version.",
    ),
    barre(
      html("button", { class: "fin", onclick: essaiJeu }, sceau("annule"), html("span", {}, "Back to the page")),
      html(
        "button",
        {
          class: "fin",
          onclick: () => {
            const a = html("a", { href: "steam://run/1142710" });
            document.body.append(a);
            a.click();
            a.remove();
          },
        },
        sceau("valide"),
        html("span", {}, "Open the launcher"),
      ),
    ),
  );
  boite.className = "pageJeu rapportJeu";
}
let essaiN = 0; /** what was pressed has been heard : the page holds its buttons until it is written again */
const occupee = () => {
  boite.classList.add("occupe");
  setTimeout(() => boite.classList.remove("occupe"), 12e3);
};
/** where the tools are : asked by the page "Play my map", or by the Help menu */
async function lesOutils(L) {
  const depuis = !!L;
  if (!L) {
    const e = await fetch(`/api/carte/${nom}/play`)
      .then((r) => r.json())
      .catch(() => null);
    if (!e?.tools)
      return dit(
        e?.error || "The Cartographer does not answer. Close this window, then open it again: your map is safe",
        true,
      );
    L = e.tools;
  }
  venuDe = depuis ? essaiJeu : null;
  feuilleOutils({ ouvre: ouvreBoite, barre }, L, (q) => poste(nom, "play", q));
}
/** a trip draws its page again every second : while a finger is down on it, that waits, or the button would go away before the click (31.12.2026 : a Stop could be lost) */
let appui = null,
  remet = null;
$("#boite").addEventListener(
  "pointerdown",
  () => {
    appui = new Promise((ok) => {
      const fin = (e) => {
        if (e.type === "blur" && e.target !== window) return;
        for (const t of ["pointerup", "pointercancel", "blur"]) removeEventListener(t, fin, true);
        setTimeout(() => {
          appui = null;
          ok();
        }, 40);
      };
      for (const t of ["pointerup", "pointercancel", "blur"]) addEventListener(t, fin, true);
    });
  },
  true,
);
/** one question at a time : a trip speaks several times a second, and six pages asked at once were drawn only after the last answer, so Stop came ten seconds late (31.12.2026). What was said meanwhile is asked once more, at the end */
let enLecture = null,
  relire = false;
function essaiJeu() {
  if (enLecture) {
    relire = true;
    return enLecture;
  }
  return (enLecture = dessineJeu().finally(() => {
    enLecture = null;
    if (relire) {
      relire = false;
      if (boite.open && boite.classList.contains("pagePlay")) essaiJeu();
    }
  }));
}
async function dessineJeu() {
  chargeFactions();
  const n = ++essaiN,
    e = await fetch(`/api/carte/${nom}/play`)
      .then((r) => r.json())
      .catch(() => null);
  jeuLu(e);
  if (!e || e.error)
    return dit(
      e?.error || "The Cartographer does not answer. Close this window, then open it again: your map is safe",
      true,
    );
  const image = await petiteCarte();
  if (n !== essaiN) return;
  const F = faitsDeCarte(),
    s = campagne(F),
    T_ = F.regions.filter((r) => !r.sea && !r.void),
    teinte = (k) => {
      const c = F.factions.find((f) => f.key === k)?.colour;
      return c && "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
    },
    dela = s.happens.filter((h) => h.level === "stops"),
    rate = (x) => {
      boite.classList.remove("occupe");
      if (!x.reseau || !coupee()) dit(x.message, true);
    },
    moi = (q) =>
      poste(nom, "play", q)
        .then(() => essaiJeu())
        .catch(rate),
    part = (go) =>
      poste(nom, "play", { go })
        .then(() => essaiJeu())
        .catch(rate),
    chez = (u) => {
      const a = html("a", { href: u, target: "_blank", rel: "noreferrer" });
      document.body.append(a);
      a.click();
      a.remove();
    };
  const L = s.lords.filter((l) => l.shown),
    lui = L.find((l) => l.key === e.lord) || L.find((l) => l.first) || [...L].sort((a, b) => b.holds - a.holds)[0],
    run =
      e.run ||
      (e.kept
        ? {
            stopped: {
              what: "Your game still holds this map",
              then: "The last trip was cut short. Press the button, and your game is put back as it was.",
              show: "Put my game back",
              act: "back",
            },
            steps: { start: { ok: false } },
          }
        : dela.length
          ? {
              stopped: { what: dela[0].what, then: dela[0].then, show: "Show me where", fix: dela[0].fix },
              steps: { read: { ok: false } },
            }
          : null);
  const va = {
    play: () => part("play"),
    again: () => part("again"),
    mod: () => part("mod"),
    stop: () => {
      const h = boite.querySelector(".halte .actes button");
      if (h) {
        h.disabled = true;
        h.querySelector("span:last-child")?.replaceWith(html("span", {}, "Stopping\u2026"));
      }
      poste(nom, "play", { stop: true })
        .then(() => dit("It stops in a few seconds", false, 5000))
        .catch(rate);
    },
    look: essaiJeu,
    tools: () => lesOutils(e.tools),
    report: () => rapportJeu(e),
    sheet: () => {
      venuDe = essaiJeu;
      laFeuille();
    },
    lord: (k) => moi({ set: { lord: k } }),
    helpers: () => moi({ helpers: true }),
    extras: () =>
      poste(nom, "play", { extras: true })
        .then((r) => dit("Put your files in this folder: " + r.folder, false, 9000))
        .catch(rate),
    caime: () => chez("https://github.com/TW-Campaign-Map-Modding-Team/campaignmaptoolkit/releases/latest"),
    "steam:game": () => chez(e.needs.game.state === "missing" ? "steam://store/1142710" : "steam://nav/downloads"),
    "steam:kit": () => chez(e.needs.kit.state === "missing" ? "steam://install/1880380" : "steam://nav/downloads"),
    folder: () =>
      poste(nom, "play", { folder: true })
        .then((r) => dit("Your pack is in this folder: " + r.folder, false, 9000))
        .catch(rate),
    remove: () =>
      poste(nom, "play", { out: true })
        .then(() => essaiJeu())
        .catch(rate),
    launcher: () => chez("steam://run/1142710"),
    share: () => partageMod(e),
    prepare: () => {
      const q = needs(e.needs).find((q) => q.faire && q.k !== "memory");
      q && va[q.faire]();
    },
    show: () => {
      const q = run.stopped,
        f = q.fix || {};
      if (q.act === "back") return part("back");
      boite.close();
      if (q.at) return vole((q.at[0] + 0.5) * K().UX, (K().H - q.at[1] - 0.5) * K().UZ, 40);
      if (f.place) {
        const v = K().villes.find((v) => (v.en || v.nom) === f.place);
        return v && vole(v.x, v.z, 40);
      }
      if (f.tool) return choisitOutil(OUTILS.find((o) => o.id === f.tool));
      if (f.sheet) return va.sheet();
      onglet = "alertes";
      onglets();
      page();
    },
  };
  for (const [k, q] of [
    ["mod-name", "name"],
    ["mod-author", "author"],
    ["mod-file", "file"],
    ["until", "until"],
    ["keep", "keep"],
    ["prefix", "prefix"],
  ])
    va[k] = (v) => moi({ set: { [q]: v } });
  const corps = [
    html("h2", {}, "Play my map"),
    ...playPage(
      {
        card: {
          picture: image,
          title: s.name,
          facts: [
            `${b.sc.hex[0]} \u00d7 ${b.sc.hex[1]} hexes`,
            F.towns.length === 1 ? "1 town" : F.towns.length + " towns",
            T_.length === 1 ? "1 region" : T_.length + " regions",
          ].join(" \u00b7 "),
          lords: L.map((l) => ({
            key: l.key,
            name: l.name,
            faction: l.faction,
            home: l.home,
            flag: l.home && drapeauDe(K().regions.find((r) => r.name === l.home)),
            colour: teinte(l.key),
            on: l === lui,
          })),
          asleep: !L.length && s.lords.length > 0,
        },
        ...e,
        run,
      },
      (q, v) => {
        if (!va[q]) return dit("Not ready yet", true);
        if (["play", "again", "mod", "remove", "helpers"].includes(q)) occupee();
        va[q](v);
      },
    ),
    html("button", { class: "ferme", "aria-label": "Close", onclick: () => boite.close() }, sceau("menace", "rouge")),
  ];
  if (boite.open && boite.classList.contains("pagePlay")) {
    if (appui) {
      remet ||= appui.then(() => {
        remet = null;
        if (boite.open && boite.classList.contains("pagePlay")) essaiJeu();
      });
      return;
    }
    boite.replaceChildren(...corps);
  } else ouvreBoite(false, ...corps);
  boite.className = "pageJeu pagePlay";
}
/** the program behind the window is gone while a map was on its way : the page says it, and stops counting the time */
function coupee() {
  const h = boite.open && boite.classList.contains("pagePlay") && boite.querySelector(".enroute ~ .halte");
  if (!h) return false;
  const la = boite.querySelector(".haltes .court");
  if (la) la.className = "mal";
  boite.querySelector(".onglets em")?.remove();
  h.className = "halte mal";
  h.replaceChildren(
    html(
      "div",
      { role: "alert" },
      html("h3", {}, "The Cartographer closed by itself"),
      html(
        "p",
        {},
        "Close this window, then open The Cartographer again. Your map is safe, and it takes back what it lent to your game.",
      ),
      html(
        "p",
        { class: "calme" },
        "If the game is still open, close it first. If it happens again, look whether your antivirus stopped The Cartographer.",
      ),
    ),
  );
  return true;
}
let petiteFaite = 0; /** the land as it is now, small : taken again when something was drawn */
async function petiteCarte() {
  const q = K().passe.length + 1;
  if (petiteFaite !== q) {
    petiteFaite = q;
    await Promise.race([imageDeCarte(), new Promise((f) => setTimeout(f, 2500))]);
  }
  return `/cartes/${nom}/images/card.jpg?${q}`;
}
const MENUS = {
  File: () => [
    ["Home", null, chezSoi],
    null,
    ["New map\u2026", null, nouvelle],
    ["Open a map\u2026", "Ctrl+O", cartes],
    ["Open a CAIME or Terry project\u2026", null, projet],
    ["Size of this map\u2026", null, pesee],
    ["Return points\u2026", null, retours],
    null,
    ["Save", "Ctrl+S", sauve],
    ["Save a picture", "P", photo],
    ["Fine render with Blender\u2026", null, rendu],
    null,
    ["Campaign sheet\u2026", null, laFeuille],
    ["Minimap\u2026", null, laMinimap],
    ["Play my map\u2026", null, essaiJeu],
    ["Export\u2026", null, exporteCarte],
  ],
  Edit: () => {
    const r = ici();
    return [
      [r ? "Undo: " + raconte(r.op) : "Undo", "Ctrl+Z", actions.annule, { off: r ? 0 : 1 }],
      ["Redo", "Ctrl+Y", actions.refait, { off: T.redo ? 0 : 1 }],
      null,
      ["Delete the selected object", "Del", supprime, { off: objet() ? 0 : 1 }],
      null,
      ["Compare before and now", "C", () => comparer(!compare), { on: !!compare }],
    ];
  },
  View: () => [
    "Camera",
    ...VUESN.map(([n, , f]) => [n, null, f]),
    "Layers",
    ...calquesM(),
    null,
    ["Parchment map", "M", () => parchemin(true)],
    ["Full view", "F", () => plein()],
    [
      "Travel by the edges, in full view",
      null,
      () => {
        bords = !bords;
        garde("edges", bords ? 1 : 0);
      },
      { on: bords, reste: 1 },
    ],
    [
      "Still pictures",
      null,
      () => calmer(!document.documentElement.classList.contains("calme")),
      { on: document.documentElement.classList.contains("calme") },
    ],
    "Language",
    ...languesM(),
  ],
  Help: () => [
    ["First steps", null, () => guide(true)],
    ["Seals, the small goals", null, () => rangeSceaux(!sceaux), { on: sceaux, reste: 1 }],
    ["Keys and gestures", "H", aide],
    null,
    ["Tools and folders\u2026", null, () => lesOutils()],
    [
      "Something is wrong? Tell us\u2026",
      null,
      () =>
        feuilleDire(
          { ouvre: ouvreBoite, barre },
          {
            map: `${b.sc.hex.join(" x ")} hexes, ${K().passe.length} gesture${K().passe.length === 1 ? "" : "s"}, ${K().villes.length} town${K().villes.length === 1 ? "" : "s"}`,
            errors: PANNES,
          },
        ),
    ],
    ["Version and updates\u2026", null, () => feuilleVersion({ ouvre: ouvreBoite, barre, boite })],
  ],
};
const menu = html("div", { id: "menu", role: "menu", hidden: true });
document.body.append(menu);
let menuDe = null;
function ferme(rend) {
  if (!menuDe) return;
  const m = menuDe;
  menuDe = null;
  menu.hidden = true;
  m.el.setAttribute("aria-expanded", false);
  if (rend) m.el.focus();
}
function deroule(el, liste, clavier) {
  if (menuDe) menuDe.el.setAttribute("aria-expanded", false);
  menuDe = { el, liste };
  el.setAttribute("aria-expanded", true);
  clearTimeout(carteT);
  carte.classList.remove("on");
  menu.replaceChildren(
    ...liste().map((l) =>
      !l
        ? html("hr")
        : typeof l === "string"
          ? html("b", {}, l)
          : html(
              "button",
              {
                role: l[3]?.on === undefined ? "menuitem" : "menuitemcheckbox",
                ...(l[3]?.on === undefined ? {} : { "aria-checked": l[3].on }),
                disabled: !!l[3]?.off,
                title: typeof l[3]?.off === "string" ? l[3].off : null,
                "data-n": l[0],
                onclick: () => {
                  if (l[3]?.reste) {
                    l[2]();
                    deroule(el, liste);
                    [...menu.querySelectorAll("button")].find((x) => x.dataset.n === l[0])?.focus();
                  } else {
                    ferme();
                    l[2]();
                  }
                },
              },
              html("i", {}, l[3]?.on ? trait("coche") : null),
              html("span", {}, l[3]?.image?.(), l[0]),
              l[1] ? html("kbd", {}, l[1]) : null,
            ),
    ),
  );
  menu.hidden = false;
  const r = el.getBoundingClientRect();
  menu.style.left = borne(r.left, 6, innerWidth - menu.offsetWidth - 6) + "px";
  menu.style.top = r.bottom + 4 + "px";
  if (clavier) menu.querySelector("button:not(:disabled)")?.focus();
}
const ouvreur = (el, liste) => {
  el.setAttribute("aria-haspopup", "menu");
  el.setAttribute("aria-expanded", false);
  el.onclick = (e) => (menuDe?.el === el ? ferme() : deroule(el, liste, e.detail === 0));
  el.addEventListener("pointerenter", () => {
    if (menuDe && menuDe.el !== el && menuDe.el.parentNode === el.parentNode) deroule(el, liste);
  });
  return el;
};
addEventListener(
  "pointerdown",
  (e) => {
    if (menuDe && !menu.contains(e.target) && !menuDe.el.contains(e.target)) ferme();
  },
  true,
);
addEventListener("blur", () => ferme());
menu.onkeydown = (e) => {
  e.stopPropagation();
  const l = [...menu.querySelectorAll("button:not(:disabled)")],
    i = l.indexOf(document.activeElement),
    M = [...$("#menus").children],
    j = M.indexOf(menuDe?.el);
  if (e.key === "ArrowDown") l[(i + 1) % l.length].focus();
  else if (e.key === "ArrowUp") l[(i - 1 + l.length) % l.length].focus();
  else if (e.key === "Escape") ferme(true);
  else if (e.key === "Tab") return ferme();
  else if (j >= 0 && /^Arrow(Left|Right)$/.test(e.key)) {
    const m = M[(j + (e.key === "ArrowRight" ? 1 : -1) + M.length) % M.length];
    deroule(m, MENUS[enAnglais(m)], true);
  } else return;
  e.preventDefault();
};
$("#menus").append(...Object.entries(MENUS).map(([n, f]) => ouvreur(html("button", { role: "menuitem" }, n), f)));
$("#gestes").append(
  ic("annule", "Undo", "Ctrl+Z", actions.annule, undefined, () => {
    const r = ici();
    return r ? raconte(r.op) : "Nothing of yours to undo.";
  }),
  ic("refait", "Redo", "Ctrl+Y", actions.refait),
  ic(
    "compare",
    "Compare",
    "C",
    () => comparer(!compare),
    false,
    "The map before, the map now, and a line to drag between them.",
  ),
);
$("#vues").append(
  explique(
    html(
      "button",
      { id: "revient", hidden: "", "aria-label": "Back to where you were", onclick: reviens },
      trait("revient"),
    ),
    {
      n: "Back to where you were",
      a: "Every jump, to a warning, a town or the whole map, can be walked back.",
      k: "Backspace",
      cote: "bas",
    },
  ),
  ...VUESN.map(([n, a, f]) => explique(html("button", { onclick: f }, n), { n, a, cote: "bas" })),
);
$("#calques").append(
  explique(
    ouvreur(
      html(
        "button",
        { class: "u mot", "aria-label": "Layers" },
        trait("calques"),
        html("span", {}, "Layers"),
        trait("bas"),
      ),
      () => ["Show on the map", ...calquesM()],
    ),
    { n: "Layers", a: "Names, trees, contour lines, where armies can go, and the light.", cote: "bas" },
  ),
);
$("#actions").append(
  pastilleVersion(
    {
      ouvre: (...a) => ouvreBoite(...a),
      barre: (...a) => barre(...a),
      get boite() {
        return boite;
      },
    },
    !!garde("cartographer-last"),
  ),
);
$("#actions").append(
  explique(
    ouvreur(html("button", { id: "langue", class: "u", "aria-label": "Language" }), () => ["Language", ...languesM()]),
    { n: "Language", a: "The whole window changes at once.", cote: "bas" },
  ),
);
$("#actions").append(
  ic("image", "Save a picture", "P", photo, undefined, "This view, 2560 \u00d7 1440."),
  ic("plein", "Full view", "F", () => plein(), undefined, "Only the land. The edges travel, F comes back."),
  ic("aide", "Help", "H", aide, undefined, "Every gesture and every key."),
);
$("#actions").append(
  explique(
    html(
      "button",
      {
        class: "maitre",
        "aria-label": "Play my map",
        onclick: () => (T.jeu ? essaiJeu() : dit(PASJEU, false, 7000)),
        ...(T.jeu ? {} : { "aria-disabled": "true" }),
      },
      trait("joue"),
      html("span", {}, "Play my map"),
    ),
    { n: "Play my map", a: T.jeu ? "From this drawing to your first turn in the game." : PASJEU, cote: "bas" },
  ),
);
const FAMILLES = {
  eye: "Select",
  land: "Terrain",
  ways: "Water, roads",
  wilds: "Nature",
  realm: "Towns",
  march: "Check",
};
{
  let fam = null;
  for (const [i, o] of OUTILS.entries()) {
    if (o.f !== fam)
      $("#outils").append(html("span", { class: "famille", "aria-hidden": "true" }, FAMILLES[(fam = o.f)]));
    $("#outils").append(
      tuile(
        { i: o.id, n: o.n, t: NOMT[i], a: o.a },
        { class: "o", "data-o": o.id, "aria-pressed": i === 0, onclick: () => choisitOutil(o) },
      ),
    );
  }
}
explique($("#titre"), { n: "Open a map", t: "Ctrl+O", a: "All your maps.", cote: "bas" });
$("#grand").append(icone("whole"));
explique($("#grand"), { i: "whole", n: "Parchment map", t: "M", a: "Unfold it, then click where you want to go." });
$(".ferme").append(sceau("ferme", "miel"));
explique($(".ferme"), { c: ["ferme", "miel"], n: "Roll it up", t: "M", cote: "gauche" });
$("#glissoir button").append(sceau("glisse", "miel"));
/** how heavy a map of this size will be, on a ruler : what was measured and what is only reckoned are told apart */
function toiseDe(w, h, factions, court) {
  const J = jauge(w, h, factions),
    ou = (n) => (100 * Math.min(1, Math.sqrt(n / (COTE * COTE)))).toFixed(1) + "%";
  return html(
    "div",
    { class: "pesee n" + J.niveau },
    html(
      "div",
      { class: "toise", role: "img", "aria-label": `${J.mot}: ${J.hexes.toLocaleString("en-US")} hexes` },
      html("i", { class: "vert", style: "width:" + ou(CONSEIL) }),
      html("i", { class: "ocre", style: `left:${ou(CONSEIL)};width:calc(${ou(CONNU)} - ${ou(CONSEIL)})` }),
      html("i", { class: "rouge", style: "left:" + ou(CONNU) }),
      html("b", { style: "left:" + ou(1440 * 970), "data-label": "Immortal Empires" }),
      html("em", { style: "left:" + ou(w * h) }),
    ),
    html("p", { class: "verdict" }, html("strong", {}, J.mot + ". "), J.dit),
    html(
      "details",
      {
        ...(court ? {} : { open: "" }),
        ontoggle: (e) => {
          if (court !== undefined) coutsVus = e.target.open;
        },
      },
      html("summary", {}, "What this size costs"),
      html(
        "table",
        {},
        ...J.lignes.map(([n, v, s, d]) =>
          html(
            "tr",
            {},
            html("th", {}, n),
            html("td", {}, v),
            html("td", {}, html("small", { class: s }, s), " ", html("small", {}, d)),
          ),
        ),
      ),
    ),
  );
}
let coutsVus = false;
function pesee() {
  const n = new Set(
    K()
      .regions.map((r) => r.owner)
      .filter(Boolean),
  ).size;
  ouvreBoite(
    false,
    html("h2", {}, "Size of this map"),
    html(
      "p",
      {},
      `${K().W} \u00d7 ${K().H} hexes, ${(K().W * K().H).toLocaleString("en-US")} in all, ${K().villes.length} towns.`,
    ),
    toiseDe(K().W, K().H, n),
    barre(),
  );
}
const attends = (f) => () =>
    T.attente.length
      ? dit("One moment: the last gesture is being saved")
      : f({
          boite,
          ouvre: ouvreBoite,
          barre,
          va,
          courant: nom,
          retour: (g) => {
            venuDe = g;
          },
        }),
  nouvelle = attends(pageNouvelle),
  projet = attends(pageProjet);
const boite = $("#boite"),
  ouvreBoite = (large, ...f) => {
    campagneVue = null;
    boite.className = large ? "large" : "";
    boite.replaceChildren(...f.filter((q) => q != null && q !== false));
    if (!boite.open) boite.showModal();
  },
  barre = (...x) =>
    html(
      "div",
      { class: "barre" },
      ...x,
      venuDe
        ? html("button", { class: "fin", onclick: rentre }, sceau("annule", "miel"), html("span", {}, "Back"))
        : null,
      html("button", { class: "fin", onclick: () => boite.close() }, sceau("ferme", "miel"), html("span", {}, "Close")),
    );
/** a page opened from another one goes back to it, by its button or by Escape */
var venuDe = null;
const rentre = () => {
    const f = venuDe;
    venuDe = null;
    f?.();
  },
  depuis = (d, f) => () => {
    venuDe = d;
    f();
  };
boite.addEventListener("close", () => {
  venuDe = null;
  campagneVue = null;
});
boite.addEventListener("cancel", (e) => {
  if (venuDe && !boite.oncancel) {
    e.preventDefault();
    rentre();
  }
});
boite.onclick = (e) => {
  if (e.target === boite) boite.close();
};
/** the small picture of this map on the home page : what the camera shows, once the hand has rested */
let carton = 0;
const imageDeCarte = async () => {
    clearTimeout(carton);
    carton = 0;
    const cv = R.image(V, camera(), 1120, 630, { propre: true, lumiere: "game", relief: +calque.relief });
    change();
    const q = await new Promise((f) => cv.toBlob(f, "image/jpeg", 0.85));
    await fetch(`/api/carte/${nom}/card`, { method: "POST", headers: { "x-cartographe": "1" }, body: q }).catch(
      () => {},
    );
  },
  cartonPlusTard = (s = 20) => {
    clearTimeout(carton);
    carton = setTimeout(
      () =>
        document.hidden
          ? cartonPlusTard(s)
          : geste || Math.hypot(cam.x - but.x, cam.z - but.z) + Math.abs(cam.l - but.l) > 0.01 * cam.l
            ? cartonPlusTard(4)
            : (window.requestIdleCallback || setTimeout)(imageDeCarte),
      s * 1000,
    );
  };
/** the map as it was : each point is dated, and coming back can itself be undone from here */
async function retours() {
  const e = await fetch(`/api/carte/${nom}/points`)
    .then((r) => r.json())
    .catch(() => null);
  if (!e) return dit("The Cartographer does not answer. Close this window, then open it again: your map is safe", true);
  const mot = html("p", { class: "mot", "aria-live": "polite" }),
    revient = async (p) => {
      mot.textContent = "Going back\u2026";
      mot.classList.remove("mal");
      try {
        await poste(nom, "return", { id: p.id });
      } catch (x) {
        mot.textContent = x.message;
        mot.classList.add("mal");
      }
    };
  ouvreBoite(
    false,
    html("h2", {}, "Return points"),
    html("p", {}, "The map as it was. Going back keeps what you have now as a point of its own."),
    frise(e, `/cartes/${nom}/images/card.jpg?${K().passe.length}`, (p) => attends(() => revient(p))()),
    ...(e.folder
      ? [
          html(
            "p",
            { class: "note" },
            html("span", {}, "This map is kept in"),
            " ",
            html("bdi", { "data-as-typed": "" }, e.folder),
          ),
        ]
      : []),
    mot,
    barre(),
  );
  boite.className = "pagePoints";
}
async function chezSoi() {
  if (T.attente.length) return dit("One moment: the last gesture is being saved");
  await Promise.race([imageDeCarte(), new Promise((f) => setTimeout(f, 2500))]);
  location.href = "/home.html";
}
function photo() {
  const cv = R.image(V, camera(), 2560, 1440, {
    propre: true,
    lumiere: calque.lumiere ? "game" : "neutral",
    jeu: +calque.jeu,
    relief: +calque.relief,
    sansArbres: !calque.arbres,
  });
  change();
  cv.toBlob((q) => {
    const a = html("a", {
      href: URL.createObjectURL(q),
      download: `${nom}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.png`,
    });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 9000);
    dit(
      a.download +
        ", 2560 \u00d7 1440, is on its way to your downloads. " +
        (K().regions.some((r) => r.secret)
          ? "It shows all the camera sees, secret regions too"
          : "No region of this map is marked secret"),
    );
  });
}
async function rendu() {
  const c = camera(),
    u = html(
      "p",
      {},
      "Blender is painting this view with softer light and shadows. It takes a minute or two, and you can keep working.",
    );
  ouvreBoite(false, html("h2", {}, "Fine render"), u, barre());
  try {
    const r = await poste(nom, "rendu", {
      cams: [{ nom: "window", x: r3(c.x), z: r3(c.z), d: r3(c.d), h: r3(c.h), cap: r3(c.cap) }],
    });
    ouvreBoite(
      true,
      html("h2", {}, "Fine render"),
      html("img", {
        class: "rendu",
        alt: "Final render of the current view",
        src: `/cartes/${nom}/renders/${r.files[0].split(/[\\/]/).pop()}?${Date.now()}`,
      }),
      barre(),
    );
  } catch (e) {
    ouvreBoite(
      false,
      html("h2", {}, "Fine render"),
      html("p", { class: "etroit" }, "The render failed: " + e.message),
      barre(),
    );
  }
}
function aide() {
  const a = lettre,
    K = [
      [
        "Move around",
        "mouse",
        [
          [
            "Travel",
            ["~Drag", a("W") + a("A") + a("S") + a("D")],
            ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"],
          ],
          ["Turn and tilt", ["~Right-drag", a("Q"), a("E")], ["KeyQ", "KeyE"]],
          ["Move closer", ["~Wheel"]],
          ["Travel with any tool", ["Space", "~drag"], ["Space"]],
          ["Back to where you were", ["Backspace"], ["Backspace"]],
          ["Parchment map", ["M"], ["KeyM"]],
          ["Full view", ["F"], ["KeyF"]],
          ["Travel, in full view", ["~Push an edge"]],
        ],
      ],
      [
        "Draw",
        "terry",
        [
          [
            "Tools",
            ["1", "\u2026", "="],
            [
              "Digit1",
              "Digit2",
              "Digit3",
              "Digit4",
              "Digit5",
              "Digit6",
              "Digit7",
              "Digit8",
              "Digit9",
              "Digit0",
              "Minus",
              "Equal",
            ],
          ],
          [
            "Brush size",
            ["Shift", "~wheel", clef("BracketLeft", "["), clef("BracketRight", "]")],
            ["BracketLeft", "BracketRight"],
          ],
          ["Brush strength", ["Ctrl", "~wheel"]],
          ["The opposite gesture", ["Shift", "~while painting"], ["ShiftLeft", "ShiftRight"]],
          ["Finish a line", ["~Double-click", "Enter"], ["Enter"]],
          ["Take back a point", ["Backspace"], ["Backspace"]],
          ["Turn what you place", ["R"], ["KeyR"]],
          ["Take the object under the pointer", ["O"], ["KeyO"]],
        ],
      ],
      [
        "See",
        "oeil",
        [
          ["Names", ["N"], ["KeyN"]],
          ["Trees", ["L"], ["KeyL"]],
          ["Lords and armies", ["Y"], ["KeyY"]],
          ["Where armies can go", ["J"], ["KeyJ"]],
          ["Contours", ["K"], ["KeyK"]],
          ["Light of the game, or neutral", ["I"], ["KeyI"]],
          ["Before and now", ["C"], ["KeyC"]],
        ],
      ],
      [
        "Keep and undo",
        "sablier",
        [
          ["Undo", ["Ctrl", "Z"], ["KeyZ"]],
          ["Redo", ["Ctrl", "Y"]],
          ["Select several objects", ["Shift", "~click"]],
          ["Copy", ["Ctrl", "D"]],
          ["Hold together", ["Ctrl", "G"], ["KeyG"]],
          ["Delete what is selected", ["Del"], ["Delete"]],
          ["Open a map", ["Ctrl", "O"]],
          ["Save a picture", ["P"], ["KeyP"]],
          ["This page", ["H"], ["KeyH"]],
          ["Leave, cancel", ["Esc", "~right click"], ["Escape"]],
        ],
      ],
    ];
  const page_ = clavierVu(K);
  ouvreBoite(
    false,
    html("h2", {}, "Keys and gestures"),
    html("p", {}, "Press a key, and see what it does. Everything is saved as you go, and every gesture can be undone."),
    page_,
    html(
      "label",
      { class: "coche" },
      html("input", {
        type: "checkbox",
        checked: document.documentElement.classList.contains("calme"),
        onchange: (e) => calmer(e.target.checked),
      }),
      sceau("valide"),
      html("span", {}, "Calm: keep the pictures still"),
    ),
    barre(
      html(
        "button",
        {
          class: "fin",
          onclick: () => {
            boite.close();
            guide(true);
          },
        },
        sceau("valide", "miel"),
        html("span", {}, "First steps"),
      ),
    ),
  );
  boite.className = "pageTouches";
  page_.focus();
}
$("#titre").onclick = cartes;
async function cartes() {
  let l = await fetch("/api/cartes")
    .then((r) => r.json())
    .catch(() => null);
  venuDe = null;
  if (l) {
    l = [...l].sort((a, z) => !!a.sample - !!z.sample);
  }
  if (!l) return dit("The Cartographer does not answer. Close this window, then open it again: your map is safe", true);
  ouvreBoite(
    false,
    html("h2", {}, "Your maps"),
    galerie(l, nom, {
      va,
      nouvelle: depuis(cartes, nouvelle),
      projet: depuis(cartes, projet),
      plus: (m) => {
        venuDe = cartes;
        feuilleCarte({ ouvre: ouvreBoite, barre, va, courant: nom }, m, (garde) => {
          if (!garde) cartes();
        });
      },
    }),
    barre(
      html(
        "button",
        { class: "fin", onclick: depuis(cartes, pesee) },
        sceau("carte", "miel"),
        html("span", {}, "Size of this map"),
      ),
    ),
  );
  boite.className = "pageCartes";
  boite.querySelector(".carton.la")?.focus({ preventScroll: true });
}

// ================================================================ what the server tells us
T.quand = {
  modeles: (l) => {
    R.grandit(b);
    V.sale.inst = V.sale.arb = true;
    ETAL.arrive(l);
    change();
  },
  touche: (t) =>
    dit(
      (partiRase && K().passe.at(-1)?.op.op === "bulldoze" ? partiRase + ". " : "") +
        "Careful: this changed " +
        t +
        ". Ctrl+Z takes it back",
      false,
      6000,
    ),
  essai: () => {
    if (boite.open && boite.classList.contains("pagePlay")) essaiJeu();
  },
  regle: () => {
    onglets();
    if (onglet !== "marches") page();
  },
  change: (q, op) => {
    if (["op", "undo", "redo", "without"].includes(q)) cartonPlusTard();
    if (q === "fait") {
      $("#dit.mal")?.classList.remove("on");
      dore();
    }
    if (q === "op" && op && op.by !== "you") {
      const p = lieuDe(op);
      if (p) {
        marques.push({ x: p[0], z: p[1], t: performance.now(), n: raconte(op) });
        marques = marques.slice(-12);
      }
    }
    if (q === "without" && op && op.by !== "you") marques = [];
    if (["op", "undo", "redo", "retire", "without", "replace"].includes(q) || q === "fait") {
      if (choisi && !K().inst.has(choisi)) choisit(null);
      else if (choisi) {
        for (const id of [...R.choisi]) if (!K().inst.has(id)) R.choisi.delete(id);
        POI.montre(tenables());
      }
      etiq(true);
      petite();
      verifie();
      if (outil.id === "look" && choisi) reglages();
    }
    if (compare && ["undo", "without", "retire"].includes(q) && avantN) comparer(false);
    etatCires();
    if (onglet === "chronique") page();
    trace = mesure ? trace : null;
    campagneVue?.refais();
    change();
  },
  image: (m) =>
    repond(T, m, (d) => {
      const o = vueDemandee(R, T, V, () => (avant0 ||= R.vue(new Carte(b.sc, b))), d);
      change();
      return o;
    }),
  etat: (ok) => {
    if (!ok) setTimeout(() => enLigne || coupee(), 5000);
    if (enLigne && !ok)
      dit(
        "The Cartographer's server is closed. Open The Cartographer again: what you draw meanwhile is kept here.",
        true,
      );
    enLigne = ok;
    etatCires();
  },
  ecrit: (m) => {
    ecrit = m.type === "saved";
    etatCires();
    ecrit || dit("The disk refused the last save: " + m.why + ". Trying again\u2026", true);
  },
  erreur: (m) => dit(m, true),
  reload: () => {
    try {
      sessionStorage.setItem(
        "cartographer-eye",
        JSON.stringify({ nom, but, outil: outil.id, onglet, modele: val.place?.model || null }),
      );
    } catch {}
    T.note();
    location.reload();
  },
};
var enLigne = true,
  ecrit = true;
let avant0 = null;
/** the foot of the page tells the truth : saved, being saved, or kept here until the server is back */
function etatCires() {
  const n = T.attente.length,
    e = $("#etat");
  e.textContent = !enLigne
    ? `Offline${n ? `, ${n} gesture${n > 1 ? "s" : ""} kept here` : ""}`
    : !ecrit
      ? "Not saved yet"
      : n
        ? "Saving\u2026"
        : "Saved";
  e.classList.toggle("etroit", !enLigne || !ecrit);
  e.classList.toggle("cours", !!n);
  B.annule.disabled = !K().passe.some((r) => r.op.by === "you");
  B.refait.disabled = !T.redo;
}
addEventListener("beforeunload", (e) => {
  if (T.attente.length && !enLigne) e.preventDefault();
});
toile.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  dit("The graphics card let go of the window: it comes back by itself\u2026", true);
});
toile.addEventListener("webglcontextrestored", () => T.quand.reload());
poste(nom, "voit", { client: T.id });

/** the corners of the frame catch the light when a gesture is sealed */
let doreT = null;
function dore() {
  const c = $("#cadre");
  c.classList.remove("dore");
  c.offsetWidth;
  c.classList.add("dore");
  clearTimeout(doreT);
  doreT = setTimeout(() => c.classList.remove("dore"), 1100);
}
// ---- the first steps : three things to try, each one sealed when done
const PAS = [
    ["gauche", "Travel", "drag"],
    ["droite", "Turn", "right-drag"],
    ["molette", "Closer", "wheel"],
  ],
  su = new Set();
function appris(k) {
  if ($("#guide").hidden || su.has(k)) return;
  su.add(k);
  $(`#guide [data-k=${k}]`).classList.add("su");
  if (su.size === PAS.length) setTimeout(() => guide(false), 1500);
}
let guideN = 0;
function guide(o) {
  const G = $("#guide");
  if (!o) {
    garde("guide", 1);
    G.classList.add("part");
    setTimeout(() => {
      G.hidden = true;
    }, 420);
    return;
  }
  su.clear();
  guideN = K()?.passe.length || 0;
  G.classList.remove("part", "mince");
  G.hidden = false;
  G.replaceChildren(
    ...PAS.map(([k, n, a]) =>
      html(
        "div",
        { class: "pas", "data-k": k },
        dessinSouris(k),
        html("b", {}, n),
        html("small", {}, k === "gauche" && outil.type !== "main" ? "Space + drag" : a),
        cachet(),
      ),
    ),
    html("button", { "aria-label": "Close the first steps", onclick: () => guide(false) }, sceau("ferme", "miel")),
  );
}

// ================================================================ the loop
let ech = 1,
  lent = 0,
  der = performance.now(),
  calme = 0,
  cadence = 16;
function taille() {
  const r = $("#vue").getBoundingClientRect(),
    d = Math.min(devicePixelRatio, 1.5) * ech,
    w = Math.max(2, Math.round(r.width * d)),
    h = Math.max(2, Math.round(r.height * d));
  if (toile.width !== w || toile.height !== h) {
    toile.width = w;
    toile.height = h;
  }
  besoin = true;
}
new ResizeObserver(taille).observe($("#vue"));
let faux = 0;
function tic(n) {
  requestAnimationFrame(tic);
  try {
    image1(n);
    faux = 0;
  } catch (e) {
    console.error(e);
    if (geste) essaie(() => lache(true));
    if (++faux === 1) dit("Something went wrong in the drawing: " + e.message, true);
  }
} // one fault never freezes the window
function image1(n) {
  const dt = Math.max(0, Math.min(0.1, (n - der) / 1000));
  der = n;
  clavier(dt);
  const k = 1 - Math.exp(-dt * 13);
  let mv = 0;
  for (const q of ["x", "z", "l", "t", "cap"]) {
    const d = but[q] - cam[q];
    if (Math.abs(d) > 1e-4 * (q === "cap" ? 100 : q === "l" ? cam.l : 10)) {
      cam[q] += d * k;
      mv = 1;
    } else cam[q] = but[q];
  }
  if (geste?.t !== "trait") {
    const y = K().haut(cam.x, cam.z),
      d = y - sol;
    if (Math.abs(d) > 0.004) {
      sol += d * Math.min(1, k * 0.7);
      mv = 1;
    }
  }
  if (geste?.t === "trait") touche1();
  const actif = mv || geste;
  if (actif) {
    calme = n;
    besoin = true;
    cadence += (dt * 1000 - cadence) * 0.12;
    if (cadence > 27 && ech > 0.6 && n - lent > 350) {
      ech = Math.max(0.6, ech - 0.14);
      lent = n;
      taille();
    }
  } else if (ech < 1 && n - calme > 220) {
    ech = 1;
    cadence = 16;
    taille();
  } else if (cadence < 13.5 && !besoin && document.visibilityState === "visible" && n - bouge > 50) besoin = true; // water keeps moving when the card is quick
  if (besoin && toile.width > 2) {
    besoin = false;
    bouge = n;
    if (outil.id === "biome") relisVie();
    R.temps = (n / 1000) % 1000;
    const c = camera(),
      L = toile.width,
      H = toile.height,
      tr = outil.type === "trait",
      li = [];
    if (V.cam && souris && (!geste || geste.t !== "trait")) vise();
    if (!geste || geste.t === "ligne") cherche(sol0, altT);
    else if (!["cours", "rue"].includes(geste.t)) appel = null;
    appels(li);
    (montreMur(li), montreJoint(li));
    if (larue()) {
      const v = geste?.t === "rue" && geste.vu,
        r = larue(),
        w = Math.max(0.16, cam.l * 0.0075);
      if (v) {
        li.push({ P: r.P, large: w * 0.7, c: [0.2, 0.12, 0.06, 0.4], tirets: 1 });
        allume(li, v.D, w * 1.5);
      } else
        li.push(
          { P: r.P, large: w * 1.7, c: [0.12, 0.06, 0.02, 0.5] },
          { P: r.P, large: w, c: [1, 0.8, 0.32, 0.95], tirets: 1 },
        );
    }
    if (outil.type === "ligne" && pts.length) {
      const brut = sol0 && !geste ? [...pts, main0()] : pts,
        P = tracee(
          outil.id === "road" && val.road.guide
            ? chemin(K(), brut)
            : outil.id === "river" && brut.length > 1
              ? coule1(brut)
              : brut,
        ),
        w = outil.id === "road" ? RANGS_ROUTE[val.road.kind].width : val[outil.id].width;
      if (outil.id === "road" && val.road.kind !== "foot" && P.length > 1) {
        const D = devient(K(), P);
        trajetR = D;
        allume(li, D, Math.max(w * 0.8, cam.l * 0.008));
      } else if (P.length > 1)
        li.push(
          { P, large: w, c: outil.id === "river" ? [0.2, 0.45, 0.75, 0.4] : [0.95, 0.72, 0.28, 0.32] },
          { P, large: Math.max(0.08, cam.l * 0.006), c: [0.56, 0.12, 0.08, 0.95], tirets: 1, marche: 1 },
        );
      for (const p of pts) {
        const s = cam.l * 0.009;
        li.push({
          P: [
            [p[0] - s, p[1]],
            [p[0] + s, p[1]],
          ],
          large: s * 2,
          c: [1, 0.93, 0.74, 1],
        });
      }
      besoin = true;
    }
    if (outil.id === "coast") rivages(li);
    if (outil.type === "land") TERRE.lignes(li, cam.l);
    versees(li);
    if (Zc.length && calque.gardes && cam.l < 90 && ["trait", "ligne", "point"].includes(outil.type)) {
      let n = 0;
      for (const q of Zc) {
        if (
          Math.hypot(q.x - cam.x, q.z - cam.z) > cam.l * 1.3 + q.r ||
          q.kind === "siege" ||
          (outil.id === "coast" && !q.refuse)
        )
          continue;
        if (n++ > 80) break;
        li.push({
          P: q.P,
          large: Math.max(0.07, cam.l * 0.0045),
          c: q.refuse ? [0.72, 0.1, 0.06, 0.95] : [1, 0.8, 0.32, 0.85],
          tirets: q.refuse ? 0 : 1,
        });
      }
    }
    if (riviere()) {
      const r = riviere(),
        P = r.x.map((x, i) => [x, r.z[i]]);
      li.push({
        P,
        large: Math.max(0.14, cam.l * 0.007),
        c: geste?.mal ? [0.75, 0.1, 0.05, 0.95] : [1, 0.8, 0.32, 0.95],
        tirets: 1,
      });
      for (const q of [P[0], P.at(-1)]) {
        const s = cam.l * 0.009;
        li.push({
          P: [
            [q[0] - s, q[1]],
            [q[0] + s, q[1]],
          ],
          large: s * 2,
          c: [1, 0.93, 0.74, 1],
        });
      }
    }
    if (trace) {
      li.push(
        { P: trace, large: Math.max(0.3, cam.l * 0.012), c: [0.12, 0.05, 0.02, 0.55] },
        { P: trace, large: Math.max(0.18, cam.l * 0.007), c: [1, 0.78, 0.25, 1], tirets: 1, marche: 1 },
      );
      besoin = true;
    }
    if (mesure)
      for (const p of [mesure.a, mesure.b])
        if (p) {
          const s = cam.l * 0.011;
          li.push({
            P: [
              [p[0] - s, p[1]],
              [p[0] + s, p[1]],
            ],
            large: s * 2,
            c: [0.6, 0.1, 0.07, 1],
          });
        }
    const rase = designe(),
      o = {
        rase,
        lumiere: outil.id === "light" ? cielVu || "game" : calque.lumiere ? "game" : "neutral",
        jeu: calque.jeu ? 1 : 0,
        relief: calque.relief ? 1 : 0,
        pente: calque.pente ? 1 : 0,
        regions: !K().regions.length
          ? 0
          : outil.id === "light"
            ? cielOu !== "all"
              ? 0.4
              : 0
            : calque.regions || outil.id === "claim"
              ? 1
              : 0,
        region: outil.id === "claim" || (outil.id === "light" && cielOu === "region") ? paysC : 0,
        voile: outil.id === "rules" ? val.rules.what : null,
        sansArbres: !calque.arbres,
        vite: !!actif,
        brume: borne(1 - (cam.l - 60) / 60, 0, 1) * (1 - lisse(borne((cam.t - 0.8) / 0.3, 0, 1))),
        lignes: li,
        pinceau:
          sol0 &&
          !["pan", "tourne"].includes(geste?.t) &&
          (tr
            ? {
                x: sol0[0],
                z: sol0[1],
                r: val[outil.id].radius,
                actif: geste?.t === "trait",
                c: teinte(),
                p2:
                  outil.id === "sculpt"
                    ? [
                        0.85 * val.sculpt.edge,
                        geste?.op?.level ?? K().haut(...sol0),
                        1,
                        (geste?.op?.mode || val.sculpt.mode) === "level" ? 1 : 0,
                      ]
                    : [0.7, 0, 0, 0],
              }
            : outil.type === "point"
              ? fantome(altT)
                ? { x: fant.p[0], z: fant.p[2], r: fant.r, c: fant.c, p2: [0.9, 0, 0, 0] }
                : { x: sol0[0], z: sol0[1], r: outil.id === "town" ? 1.79 : 0.5, c: [1, 0.8, 0.35] }
              : outil.type === "ligne" && !pts.length && !geste && outil.id !== "region"
                ? {
                    x: sol0[0],
                    z: sol0[1],
                    r: Math.max(
                      0.3,
                      (outil.id === "road" ? RANGS_ROUTE[val.road.kind].width : val[outil.id]?.width || 1) / 2,
                    ),
                    c: outil.id === "river" ? [0.35, 0.72, 1] : [1, 0.8, 0.35],
                  }
                : null),
      };
    if (o.pinceau && !geste) {
      const q = o.pinceau,
        P = [];
      for (let i = 0; i <= 56; i++)
        P.push([q.x + q.r * Math.cos((i * Math.PI) / 28), q.z + q.r * Math.sin((i * Math.PI) / 28)]);
      li.push({ P, large: cam.l * 0.0035, c: [...q.c.map((v) => Math.min(1, v)), 0.42] });
    } // the ring is seen through what hides it : a rock, a wood, a peak
    if (outil.type === "point" && sol0 && fant && !geste) o.apercu = fant;
    if (R.pousse > n) besoin = true;
    if (compare && avantV) {
      const x = Math.round(L * part);
      R.dessine(avantV, c, L, H, null, {
        ...o,
        ...(typeof o.lumiere === "object" ? { lumiere: "game" } : {}),
        pinceau: null,
        lignes: [],
        ciseaux: [0, 0, x, H],
      });
      R.dessine(V, c, L, H, null, { ...o, ciseaux: [x, 0, L - x, H] });
    } else R.dessine(V, c, L, H, null, o);
    etiq();
    POI.suis();
    suitHud(n);
    suitMarches(n);
    if (mv) {
      champ(miniv);
    }
    pied();
  }
}
let sousC = "",
  sousF = null;
const sousR = (w) => {
  const k = w + K().passe.length + (K().passe.at(-1)?.op.id || "") + (geste?.op?.points.length || "");
  if (k !== sousC) {
    sousC = k;
    sousF = finale(K(), w);
  }
  return sousF;
}; // what every hex wears, kept until a gesture
let piedT = "",
  vueT = -2;
function pied() {
  if (K().passe.length > guideN) $("#guide").classList.add("mince");
  const vi = VUES.findIndex(([, d, h]) => {
      const p = pose(d, h);
      return Math.abs(but.l / p.l - 1) < 0.04 && Math.abs(but.t - p.t) < 0.04;
    }),
    v4 = vi < 0 && Math.abs(but.t - 1.12) < 0.02 && Math.abs(but.l / vueTout().l - 1) < 0.02 ? 3 : vi;
  if (v4 !== vueT) {
    vueT = v4;
    [...$("#vues").querySelectorAll("button:not(#revient)")].forEach((e, i) =>
      e.setAttribute("aria-pressed", i === v4),
    );
  }
  let t = "";
  if (sol0) {
    const [x, z] = sol0,
      h = hexDe(K(), x, z);
    t = `Hex ${h.join(", ")}   \u00b7   height ${K().haut(x, z).toFixed(1)}   \u00b7   slope ${Math.round(degres(K(), ...centreDe(K(), ...h)))}\u00b0   \u00b7   ${{ plaine: "plain", prairie: "meadow", collines: "hills", bois: "woods", foret_dense: "deep forest", marais: "marsh", montagne: "mountain, closed", infranchissable: "rock, closed", vallee_ou_passe: "pass", riviere: "river, armies wade it", fleuve_navigable: "great river, ships only", riviere_infranchissable: "deep river, closed", lac: "lake", mer: "sea", foret_infranchissable: "closed forest", bois_infranchissable: "closed woods", collines_boisees: "wooded hills" }[K().classe(x, z)] || K().classe(x, z)}${K().val("R", x, z) ? ", road" : ""}`;
  }
  if (sol0 && outil.id === "rules") {
    const w = val.rules.what,
      k = caseP(K(), ...sol0),
      d = k >= 0 && COUCHES[w].L && dessous(K(), w, k, sousR(w));
    if (d) t += `   \u00b7   ${WHAT[w][0].toLowerCase()}: ${d}`;
  }
  if (sol0 && Z.length) {
    const l = zonesEn(K(), ...sol0, Zi);
    if (l.length) t += "   \u00b7   protected: " + enMots(l);
  }
  if (t !== piedT) $("#lieu").textContent = piedT = t;
  const a = pts.length
    ? "Double-click or Enter to finish, Backspace takes back a point, Esc cancels"
    : outil.type === "trait"
      ? `${clef("BracketLeft", "[")} ${clef("BracketRight", "]")} or Shift + wheel: size${reglable(FORCE) ? ` \u00b7 Ctrl + wheel: ${reglable(FORCE).n.toLowerCase()}` : ""} \u00b7 Space + drag: travel`
      : outil.id === "place"
        ? collee
          ? "It joins the wall: move round the end to turn a corner \u00b7 Alt keeps it free"
          : "R or Shift + wheel turns it \u00b7 O takes one that stands on the map \u00b7 1 to move those already placed"
        : outil.id === "scene"
          ? "R or Shift + wheel turns it \u00b7 1 to move those already placed"
          : outil.type === "point"
            ? "R or Shift + wheel turns it \u00b7 a town holds to the road, Alt lets it go"
            : outil.id === "road" && outil.type === "ligne"
              ? "Click a town, a road or bare ground, then on to the next \u00b7 it holds to what is there, Alt keeps it free"
              : outil.id === "river" && outil.type === "ligne"
                ? "Click where it starts, then along its way \u00b7 it holds to a river, a lake or the sea, Alt keeps it free"
                : outil.type === "ligne"
                  ? "Click where it starts, then along its way"
                  : "";
  if ($("#astuce").textContent !== a) $("#astuce").textContent = a;
}

if (litiges().length) onglet = "alertes";
taille();
reglages();
onglets();
page();
etiq(true);
petite();
verifie(100);
try {
  const m = JSON.parse(sessionStorage.getItem("cartographer-eye"));
  sessionStorage.removeItem("cartographer-eye");
  if (m?.nom === nom) {
    Object.assign(but, m.but);
    Object.assign(cam, m.but);
    const o = OUTILS.find((o) => o.id === m.outil);
    if (o && o !== outil) choisitOutil(o);
    if (m.modele && b.sc.modeles[m.modele]) {
      val.place.model = m.modele;
      val.place.scale =
        b.sc.modeles[m.modele].sorte === "mont" ? 0.8 : estMarque(m.modele) ? Math.min(3, tailleMarque(m.modele)) : 1;
      reglages();
      dit(nomObjet({ m: m.modele }) + " is on this map now: click on the ground to place it", false, 6000);
    }
    onglet = m.onglet;
    onglets();
    page();
  }
} catch {}
etatCires();
if (T.reprises) dit(`${T.reprises} gesture${T.reprises > 1 ? "s" : ""} kept from last time, now on the map`);
if (T.avis || T.perdus)
  dit(
    [
      T.avis,
      T.perdus &&
        `${T.perdus} gesture${T.perdus > 1 ? "s" : ""} drawn while the table was away no longer fit${T.perdus > 1 ? "" : "s"} this map and could not be kept`,
    ]
      .filter(Boolean)
      .join(". "),
    true,
  );
requestAnimationFrame((t) => {
  der = t;
  tic(t);
  $("#accueil i").style.setProperty("--v", 1);
  setTimeout(() => {
    $("#accueil").classList.add("fini");
    if (!garde("guide")) guide(true);
    document.documentElement.dataset.pret = "1";
  }, 250);
});
tape((n) => {
  const c = K();
  return (
    !!c &&
    [c.villes, c.lieux, c.armees, c.eau, c.lacs, c.regions].some((L) =>
      L?.some((v) => v.nom === n || v.en === n || v.name === n),
    )
  );
});
parle(langueVoulue()).then(montreLangue);
window.CARTOGRAPHE = {
  parle,
  R,
  T,
  get V() {
    return V;
  },
  but,
  cam,
  choisitOutil,
  OUTILS,
  val,
  get cadence() {
    return cadence;
  },
  get ech() {
    return ech;
  },
  get pts() {
    return pts.length;
  },
  get outil() {
    return outil.id;
  },
  trame: image1,
}; // for the tests
