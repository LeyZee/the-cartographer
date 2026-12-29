// node tests/campagne.test.mjs : the campaign sheet, on a made up world
import { campagne, phrase, pose, victoires } from "../app/campagne.js";
let rate = 0;
const ok = (n, v, p = "") => {
    if (!v) rate++;
    console.log((v ? "  ok   " : "FAILED ") + n, v ? "" : p);
  },
  jette = (f) => {
    try {
      f();
      return "";
    } catch (e) {
      return e.message;
    }
  },
  a = (s, t) => s.happens.some((h) => t.test(h.what + " " + h.then));
const towns = ["Aville", "Bigtown", "Cton", "Dham"].map((n, i) => ({
    nom: n,
    en: n,
    rang: i ? "mineure" : "majeure",
    x: i * 10,
    z: 0,
  })),
  factions = [
    { key: "wh_main_emp_empire", name: "Reikland", people: "The Empire", start: true, playable: true },
    { key: "wh_brt", name: "Couronne", people: "Bretonnia", start: true, playable: true },
    { key: "wh_x", name: "Quiet", people: "Orcs", start: true, playable: false },
  ];
const regions = [
    ["Aville", "Reikland"],
    ["Bigtown", "Couronne"],
    ["Cton", "Quiet"],
    ["Dham", ""],
  ]
    .map(([n, o]) => ({ name: n, town: n, owner: o, province: "P" }))
    .concat([{ name: "Gulf", sea: 1 }]),
  armies = [
    { nom: "Karl Franz", faction: "Reikland", x: 1, z: 1, kind: "start", jouable: 1 },
    { nom: "Grimgor", faction: "Ironhide", x: 5, z: 5, kind: "start" },
  ],
  M = { title: "The Vale", land: { mountains: 9, sea: true, rivers: ["Grismerie"] }, regions, towns, armies, factions };
let s = campagne(M);
ok(
  "it opens already filled",
  s.name === "The Vale" &&
    s.text ===
      "Couronne, Quiet and Reikland fight over a land between the mountains and the sea, where the Grismerie runs." &&
    s.ready,
  JSON.stringify(s),
);
ok("the sea is not a land to take", s.victory.regions === 4 && s.victory.short === 2 && s.victory.long === 4);
ok(
  "two lords can be chosen, by people",
  s.lords
    .filter((l) => l.shown)
    .map((l) => l.faction)
    .join() === "Couronne,Reikland",
  JSON.stringify(s.lords),
);
ok(
  "why the others cannot",
  s.lords.find((l) => l.faction === "Quiet").why.includes("start screen") &&
    s.lords.find((l) => l.faction === "Ironhide").why === "holds no town",
);
ok("who holds no town is left out, not a horde", a(s, /Grimgor holds no town.*left out/));
ok(
  "a town without a master does not stop the game",
  a(s, /Dham belongs to nobody/) && s.happens.every((h) => h.level === "know"),
);
const c = { campagne: {} };
pose(c, { name: "  My   Vale ", short: 3, lords: { wh_brt: false } });
s = campagne({ ...M, written: c.campagne });
ok(
  "what is written wins, the rest follows the map",
  s.name === "My Vale" &&
    s.victory.short === 3 &&
    s.victory.long === 4 &&
    /Grismerie/.test(s.text) &&
    s.yours.sort().join() === "lords,name,short",
  JSON.stringify(s),
);
ok("a hidden lord", s.lords.filter((l) => l.shown).length === 1);
const av = c.campagne;
pose(c, { lords: { wh_main_emp_empire: false } });
s = campagne({ ...M, written: c.campagne });
ok("nobody left to choose stops the campaign", !s.ready && a(s, /Every lord is hidden/));
ok("the sheet before is untouched, for undo", av.hidden.length === 1);
pose(c, { name: null, short: null, lords: { wh_brt: true, wh_main_emp_empire: true } });
ok("null gives a field back to the map", !Object.keys(c.campagne).length, JSON.stringify(c.campagne));
ok(
  "mistakes are said",
  /cannot ask for more/.test(jette(() => pose(c, { short: 5, long: 2 }))) &&
    /number of regions/.test(jette(() => pose(c, { short: "x" }))) &&
    /Nothing to change/.test(jette(() => pose(c, {}))) &&
    /not on the map table/.test(jette(() => pose(c, { picture: "../x.png" }))) &&
    /true or false/.test(jette(() => pose(c, { lords: { a: 1 } }))),
);
ok("a refused gesture changes nothing", !Object.keys(c.campagne).length);
ok(
  "one plain sentence, whoever is there",
  phrase(["A", "B"], {}) === "A and B face each other in a land." &&
    phrase([], { sea: true }) === "A land beside the sea waits for its masters." &&
    phrase(["A"], { mountains: 5, rivers: ["The Alder"] }) ===
      "A holds a land in the shadow of the mountains, where The Alder runs, and has no rival yet." &&
    phrase(["A", "B", "C", "D", "E"], {}) === "A, B and C and 2 others fight over a land.",
  phrase(["A", "B", "C", "D", "E"], {}),
);
ok(
  "victories follow the size",
  victoires(4).join() === "2,4" &&
    victoires(20).join() === "10,20" &&
    victoires(148).join() === "37,74" &&
    victoires(0).join() === "0,0",
);
s = campagne({ title: "", regions: [], towns: [], armies: [], factions });
ok("an empty map says what to do first", !s.ready && s.name === "A new land" && a(s, /no town/i));
s = campagne({ ...M, towns: [{ ...towns[0], port: { fleuve: 1 } }, ...towns.slice(1)] });
ok("a harbour on a river stops it", !s.ready && a(s, /Aville has its harbour on a river/));
s = campagne({ ...M, regions: regions.map((r) => (r.sea ? r : { ...r, owner: "Ruins" })) });
ok(
  "a land of ruins has nobody to play",
  !s.ready && a(s, /Every town is a ruin/) && !s.lords.some((l) => /ruin/i.test(l.faction)),
  JSON.stringify(s.happens),
);
s = campagne({ ...M, regions: regions.map((r) => (r.sea ? r : { ...r, owner: "My People" })) });
ok("a people of one's own still goes to the game", s.ready && a(s, /page in the menu of the game/));
s = campagne({ ...M, regions: regions.map((r) => (r.sea ? r : { ...r, owner: "Quiet" })) });
ok(
  "nobody the menu can show stops it, before the trip does",
  !s.ready && a(s, /No lord of this map can be chosen/),
  JSON.stringify(s.happens),
);
s = campagne({ ...M, factions: [] });
ok("without the kit, nothing breaks", Array.isArray(s.lords) && s.lords.length === 4);
{
  const k = "wh_main_emp_empire",
    d = { campagne: {} },
    lu = () => campagne({ ...M, written: d.campagne }),
    l = () => lu().lords.find((q) => q.key === k);
  ok(
    "a lord has a page before anybody writes one",
    /begins in .+ and holds \d+ region/.test(l().page.text) &&
      !l().page.yours.length &&
      ["easy", "normal", "hard"].includes(l().page.level),
    JSON.stringify(l().page),
  );
  pose(d, { hello: { title: "The snow is melting", hello: "Take the nearest town." } });
  ok(
    "the first message is for every lord",
    lu().lords.every((q) => q.page.title === "The snow is melting"),
  );
  pose(d, { pages: { [k]: { text: "Alone.", level: "hard", star: true, gold: 8000, hello: "Hold." } } });
  ok(
    "a lord's own page comes first, field by field",
    l().page.text === "Alone." &&
      l().page.level === "hard" &&
      l().page.gold === 8000 &&
      l().page.hello === "Hold." &&
      l().page.title === "The snow is melting",
  );
  const av = d.campagne;
  pose(d, { pages: { wh_brt: { star: true } } });
  ok(
    "only one lord is the good first choice",
    !d.campagne.pages[k].star && d.campagne.pages.wh_brt.star && av.pages[k].star,
  );
  pose(d, { pages: { [k]: { gold: null, text: "" } } });
  ok(
    "a field goes back to the map",
    l().page.gold === null && /begins in/.test(l().page.text) && l().page.level === "hard",
  );
  pose(d, { pages: { [k]: null, wh_brt: null }, hello: null });
  ok("nothing is left behind", !Object.keys(d.campagne).length, JSON.stringify(d.campagne));
  ok(
    "a page refuses what it cannot hold, and says it",
    /easy, normal or hard/.test(jette(() => pose(d, { pages: { [k]: { level: "brutal" } } }))) &&
      /whole number/.test(jette(() => pose(d, { pages: { [k]: { gold: -5 } } }))) &&
      /has no "colour"/.test(jette(() => pose(d, { pages: { [k]: { colour: 1 } } }))) &&
      !Object.keys(d.campagne).length,
  );
}
console.log(rate ? rate + " FAILED" : "all good");
process.exit(rate ? 1 : 0);
