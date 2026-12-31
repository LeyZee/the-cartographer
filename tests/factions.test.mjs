// factions.test.mjs - who can hold a region: the list read in the tables of a kit, and what the region keeps of the choice.   node tests/factions.test.mjs
import { factions, factionsDe, lignes } from "../server/factions.mjs";
import { charge, exemple } from "../server/charger.mjs";
import { Carte } from "../app/noyau.js";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  refus = (f) => {
    try {
      f();
      return "";
    } catch (e) {
      return e.message;
    }
  };
const xml = `<factions a="1"><key>x_emp_one</key><screen_name state="OK">Smith &amp; Sons</screen_name><is_rebel>0</is_rebel></factions><factions a="2"><key>x_brt_two</key><screen_name>Two</screen_name><is_rebel>0</is_rebel></factions><factions a="3"><key>x_brt_reb</key><screen_name>Rebels</screen_name><is_rebel>1</is_rebel></factions><factions a="4"><key>x_brt_twin</key><screen_name>Two</screen_name><is_rebel>0</is_rebel></factions>`;
const F = lignes(xml, "factions", ["key", "screen_name", "is_rebel"]),
  L = factionsDe(
    F,
    [
      { ID: "7", campaign: "wh3_main_combi", faction: "x_brt_two", playable: "1" },
      { ID: "8", campaign: "other", faction: "x_emp_one", playable: "1" },
    ],
    [
      { faction: "7", Type: "general" },
      { faction: "8", Type: "general" },
    ],
  );
ok("the table is read, signs and all", F.length === 4 && F[0].screen_name === "Smith & Sons");
ok("rebels are not offered", L.length === 3);
ok(
  "the one with a lord comes first",
  L[0].key === "x_brt_two" && L[0].start && L[0].playable && L[0].people === "Bretonnia",
);
ok("another campaign gives no start", !L.find((f) => f.key === "x_emp_one").start);
ok("two factions of one name are told apart", L.filter((f) => f.twin).length === 2);
ok("no kit, no list, and no error", factions("") === null && factions("/nowhere") === null);
const jeu = factions();
if (jeu)
  ok(
    "the game of this computer",
    jeu.length > 100 && jeu.some((f) => f.start && f.people === "Bretonnia"),
    `${jeu.length} factions, ${jeu.filter((f) => f.start).length} ready to start, ${jeu.filter((f) => f.people === "Others").length} of no known people`,
  );
else console.log("       no Assembly Kit here: the game's own list is not tried");
await exemple();
const { sc, b } = await charge("example"),
  c = new Carte(structuredClone(sc), b);
if (!c.regions.length) c.applique({ id: "a", op: "regions" });
const [r, q] = c.regions,
  de = (i) => c.regions.find((x) => x.id === i),
  avant = JSON.stringify(c.regions);
c.applique({
  id: "b",
  op: "province",
  regions: [r.id],
  owner: "Two",
  faction: "x_brt_two",
  climate: "marsh",
  rgb: [10, 20, 30],
});
ok(
  "the region keeps its faction, its climate and its colour",
  de(r.id).faction === "x_brt_two" && de(r.id).climate === "marsh" && de(r.id).rgb.join() === "10,20,30",
);
ok(
  "two regions never share a colour",
  /already has this colour/.test(
    refus(() => c.applique({ id: "c", op: "province", regions: [q.id], rgb: [10, 20, 30] })),
  ),
);
ok(
  "nor does one gesture colour several",
  !!refus(() => c.applique({ id: "d", op: "province", regions: [r.id, q.id], rgb: [1, 2, 3] })),
);
c.applique({ id: "e", op: "province", regions: [r.id], province: "Elsewhere" });
ok("a new province leaves the faction alone", de(r.id).faction === "x_brt_two");
c.applique({ id: "f", op: "province", regions: [r.id], owner: "Someone new" });
ok("a new owner forgets the old one's faction", !de(r.id).faction && de(r.id).owner === "Someone new");
c.applique({ id: "g", op: "province", regions: [r.id], climate: "" });
ok("and the climate goes back to the land", !de(r.id).climate);
for (let i = 0; i < 4; i++) c.annule();
ok("all of it can be undone", JSON.stringify(c.regions) === avant);
console.log(rates ? rates + " failed" : "all good");
process.exit(rates ? 1 : 0);
