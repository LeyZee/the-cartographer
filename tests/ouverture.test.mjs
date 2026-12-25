// node tests/ouverture.test.mjs : the sheet of the first turn, on a made up world
import { ouverture } from "../app/ouverture.js";
let rate = 0;
const ok = (n, v, p = "") => {
  if (!v) rate++;
  console.log((v ? "  ok   " : "FAILED ") + n, v ? "" : p);
};
const towns = [
    { nom: "A", en: "Aville", rang: "mineure", x: 0, z: 0 },
    { nom: "B", en: "Bigtown", rang: "majeure", x: 10, z: 0 },
    { nom: "C", en: "Cton", rang: "mineure", x: 50, z: 0 },
    { nom: "D", en: "Dham", rang: "mineure", x: 60, z: 0 },
  ],
  factions = [
    { key: "wh_main_emp_empire", name: "Reikland", start: true },
    { key: "wh_x", name: "Quiet", start: false },
  ];
const o = ouverture({
    towns,
    factions,
    regions: [
      { name: "Aville", town: "Aville", owner: "Reikland", faction: "wh_main_emp_empire", province: "P" },
      { name: "Bigtown", town: "Bigtown", owner: "reikland", province: "P" },
      { name: "Cton", town: "Cton", owner: "My People", province: "" },
      { name: "Gulf", sea: 1 },
    ],
    armies: [
      { nom: "Karl", faction: "Reikland", x: 13, z: 4, kind: "start", jouable: 1 },
      { nom: "Horde", faction: "Quiet", x: 1, z: 1, kind: "invasion" },
      { nom: "Stray", x: 2, z: 2, kind: "start" },
    ],
  }),
  e = o.factions[0];
ok(
  "a name and a key make one faction",
  e.key === "wh_main_emp_empire" && e.regions.length === 2,
  JSON.stringify(o.factions),
);
ok("the great town is the capital", e.capital === "Bigtown");
ok("the lord is measured from home", e.lords[0].away === 5 && e.lords[0].played);
ok("nothing is missing there", !e.missing.length, e.missing);
const m = o.factions.find((f) => f.name === "My People"),
  q = o.factions.find((f) => f.name === "Quiet");
ok(
  "a people of one's own is said",
  m.missing.some((t) => /not a faction of the game/.test(t)) && m.missing.some((t) => /no lord/.test(t)),
);
ok(
  "an invasion is not a horde",
  q.later.length === 1 && !q.missing.some((t) => /horde/.test(t)) && q.missing.some((t) => /start screen/.test(t)),
);
ok(
  "the map says what it lacks",
  o.map.some((t) => /Dham/.test(t)) &&
    o.map.some((t) => /without a province: Cton/.test(t)) &&
    o.map.some((t) => /Stray serves nobody/.test(t)),
  o.map.join(" | "),
);
ok(
  "before any region, nobody is called a horde",
  !ouverture({
    towns,
    factions,
    regions: [],
    armies: [{ nom: "Karl", faction: "Reikland", x: 1, z: 1, kind: "start" }],
  }).factions[0].missing.length,
);
console.log(rate ? rate + " FAILED" : "all good");
process.exit(rate ? 1 : 0);
