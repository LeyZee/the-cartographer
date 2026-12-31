// pack.test.mjs - the name of a pack, its shelves, and the look over it. Nothing is written.
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withoutNotes } from "../server/pack-make.mjs";
import { SHELVES, checkName, inspect, slug } from "../app/pack.js";
let mal = 0;
const ok = (n, v, d = "") => {
  mal += !v;
  console.log(v ? "  ok  " : "FAILED", n, v ? "" : JSON.stringify(d));
};
ok(
  "a letter without an accent to take off, a name that Windows keeps, a name like those of the game",
  slug("\u0141\u00f3d\u017a") === "lodz" &&
    slug("Con") === "my_con" &&
    slug("wh3 main") === "my_wh3_main" &&
    slug("Wharf") === "wharf",
  [slug("\u0141\u00f3d\u017a"), slug("Con"), slug("wh3 main"), slug("Wharf")].join(),
);
ok(
  "a title becomes a clean file name",
  slug("The Vale of Ash") === "vale_of_ash" &&
    slug("L'\u00cele d'\u00c9tain") === "ile_d_etain" &&
    slug("Les Marches  du Nord!") === "marches_du_nord" &&
    slug("The Lady's Realm") === "ladys_realm" &&
    slug("The") === "the" &&
    slug("\u9f8d") === "my_map",
  [slug("L'\u00cele d'\u00c9tain"), slug("The")],
);
ok(
  "a clean name is a good name",
  ["The Vale of Ash", "Les Marches du Nord", "Old World"].every((t) => !checkName(slug(t))?.stop),
);
ok("with or without .pack", checkName("vale_of_ash.pack") === null);
ok(
  "what is wrong is said, with something better",
  /space or an accent/.test(checkName("Vale of Ash").say) &&
    checkName("Vale of Ash").better === "vale_of_ash" &&
    /No need for a !/.test(checkName("!!my_map").say) &&
    /Three letters/.test(checkName("ab").say) &&
    /files that begin like this/.test(checkName("wh3_map").say) &&
    /already has this name/.test(checkName("vale", ["Vale.pack"]).say),
);
ok(
  "a working word is advice, not a wall",
  checkName("vale_final").stop === false && checkName("Vale of Ash final!").better === "vale_of_ash",
);
const k = {
    campaign: "ash",
    map: "ash_map",
    prefix: "ash",
    game: (p) => p === "ui/skins/default/icon.png",
    extras: ["db/units_tables/mine"],
  },
  f = (path, size = 100000, sum = path) => ({ path, size, sum }),
  bon = [
    f("campaigns/ash/startpos.esf"),
    f("campaign_maps/ash_map/map_data.esf"),
    f("terrain/campaigns/ash_map/tile_list.bin"),
    f("db/regions_tables/ash_map"),
    f("text/db/ash_map.loc"),
    f("script/campaign/ash/ash_victories.lua"),
    f("ui/frontend UI/campaign_images/ash.png"),
    f("db/units_tables/mine"),
  ];
let r = inspect(bon, k);
ok(
  "a good pack passes, shelf after shelf",
  r.ok && r.files === 8 && r.shelves[0].shelf === "The first day" && r.shelves.reduce((s, q) => s + q.files, 0) === 8,
  r,
);
ok("no two shelves have the same name", new Set(SHELVES.map((q) => q[1])).size === SHELVES.length);
r = inspect(
  [
    ...bon,
    f("campaign_maps/ash_map/lookup.bmp"),
    f("notes/idea.md", 10),
    f("terrain/campaigns/ash_map/nothing.dds", 0),
    f("ui/skins/default/icon.png"),
  ],
  k,
);
ok(
  "what has no place is left out",
  !r.ok &&
    ["campaign_maps/ash_map/lookup.bmp", "notes/idea.md", "terrain/campaigns/ash_map/nothing.dds"].every((p) =>
      r.out.includes(p),
    ),
  r.out,
);
ok(
  "a file of the game is never replaced in silence",
  r.problems.some((p) => p.path === "ui/skins/default/icon.png" && /place of a file of the game/.test(p.what)),
);
r = inspect([...bon, f("ui/skins/default/icon.png")], { ...k, extras: [...k.extras, "ui/skins/default/icon.png"] });
ok("unless the author wants it: then it is a word of advice", r.ok && r.notes.some((n) => /You chose it/.test(n.then)));
r = inspect([...bon, f("campaign_maps/ash_map/twin.esf", 100000, "campaign_maps/ash_map/map_data.esf")], k);
ok("twins are told", r.ok && /The same as/.test(r.notes[0]?.what), r.notes);
{
  // the three papers RPFM leaves in a pack go away, and nothing else moves
  const D = mkdtempSync(join(tmpdir(), "pack-")),
    file = join(D, "a.pack"),
    P = [
      ["notes.rpfm_reserved", "x"],
      ["db\\regions_tables\\ash_map", "rows"],
      ["settings.rpfm_reserved", "{}"],
      ["ui\\a.png", "picture"],
    ],
    pose = (L) => {
      const I = Buffer.concat(
          L.map(([p, t]) => {
            const b = Buffer.alloc(p.length + 6);
            b.writeUInt32LE(t.length, 0);
            b.write(p, 5, "latin1");
            return b;
          }),
        ),
        H = Buffer.alloc(28);
      H.write("PFH5", 0, "latin1");
      H.writeUInt32LE(3, 4);
      H.writeUInt32LE(L.length, 16);
      H.writeUInt32LE(I.length, 20);
      H.writeUInt32LE(77, 24);
      return Buffer.concat([H, I, ...L.map((q) => Buffer.from(q[1]))]);
    };
  writeFileSync(file, pose(P));
  ok(
    "the pack loses the papers of RPFM, and only them",
    withoutNotes(file) && readFileSync(file).equals(pose(P.filter((q) => !/reserved/.test(q[0])))),
  );
  ok("a clean pack is left alone", !withoutNotes(file));
  writeFileSync(file, "not a pack at all, but long enough");
  ok("so is what is not a pack", !withoutNotes(file));
}
console.log(mal ? mal + " FAILED" : "all good");
process.exit(mal ? 1 : 0);
