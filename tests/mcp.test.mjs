// mcp.test.mjs - the AI's side, over real stdio, on a throwaway copy of the example map.     node tests/mcp.test.mjs [folder for the pictures]
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { createInterface } from "node:readline";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { balaie } from "../server/fermer.mjs";
const IM = process.argv[2],
  D = await mkdtemp(join(tmpdir(), "cartographe-copie-")),
  PORT = await new Promise((r) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => r(port));
    });
  });
await mkdir(join(D, "example"));
await cp(await exemple(), join(D, "example", "base"), { recursive: true });
const env = { ...process.env, CARTOGRAPHE_CARTES: D, CARTOGRAPHE_PORT: String(PORT) },
  p = spawn(process.execPath, [join(ICI, "mcp.mjs")], { env, stdio: ["pipe", "pipe", "inherit"] }),
  att = new Map();
let n = 0,
  rates = 0;
createInterface({ input: p.stdout }).on("line", (l) => {
  const m = JSON.parse(l);
  att.get(m.id)?.(m);
  att.delete(m.id);
});
const rpc = (method, params) =>
    new Promise((r) => {
      const id = ++n;
      att.set(id, r);
      p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    }),
  ok = (t, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", t, d);
  };
const outil = async (name, args = {}, f) => {
  const t = Date.now(),
    r = (await rpc("tools/call", { name, arguments: args })).result,
    im = r.content.find((c) => c.type === "image");
  if (im && f && IM) await writeFile(join(IM, f + ".png"), Buffer.from(im.data, "base64"));
  return {
    o: im ? im.data.length : 0,
    t: r.content
      .filter((c) => c.type === "text")
      .map((c) => c.text)
      .join("\n"),
    im: !!im,
    ko: r.isError,
    ms: Date.now() - t,
  };
};
try {
  // a wide river, sailed, and a road over it : the bridge comes whole in the answer and in the export
  const i = (
    await rpc("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "test", version: "1" },
    })
  ).result;
  ok("initialize", i.serverInfo.name === "cartographer" && i.instructions.length > 500);
  const l = (await rpc("tools/list")).result.tools;
  ok(
    "tools",
    l.length === 84 &&
      JSON.stringify(l).length < 1.02e5 &&
      l.every((t) => t.description.length > 20 && t.inputSchema.type === "object"),
    l.length,
  );
  let r = await outil("map_overview", {}, "m-overview");
  ok("overview, server started by itself", r.im && /Aubercourt at/.test(r.t), r.ms + " ms");
  console.log(r.t.slice(0, 1500));
  r = await outil("look", { at: "Aubercourt", view: "far", army_view: true }, "m-army");
  ok("look", r.im, r.ms + " ms");
  r = await outil(
    "draw_many",
    {
      gestures: [
        {
          tool: "raise_mountains",
          args: {
            points: [
              [70, 58],
              [82, 54],
              [94, 58],
              [106, 52],
            ],
            height: 4.5,
            width: 13,
          },
        },
        {
          tool: "carve_pass",
          args: {
            points: [
              [88, 48],
              [89, 56],
              [88, 66],
            ],
            width: 5,
            road: true,
          },
        },
        {
          tool: "draw_river",
          args: {
            points: [
              [70, 68],
              [66, 76],
              [74, 82],
              [90, 86],
            ],
            width: 1.2,
            name: "Test Water",
          },
        },
        { tool: "place_town", args: { name: "Testburg", at: [80, 72], dukedom: "Aubercourt" } },
        { tool: "draw_road", args: { points: [[88, 66], "Testburg", [70, 64], "Aubercourt"] } },
        {
          tool: "forest",
          args: {
            points: [
              [76, 66],
              [80, 64],
            ],
            radius: 4,
          },
        },
      ],
    },
    "m-scene",
  );
  ok("a whole scene in one call", r.im && !r.ko && (r.t.match(/done/g) || []).length === 6, r.ms + " ms");
  console.log(r.t);
  r = await outil("look", { at: "Testburg", compare: true }, "m-compare");
  ok("before and now", r.im, r.ms + " ms");
  r = await outil("measure_march", { from: "Testburg", to: "Aubercourt" }, "m-march");
  ok("march", /turns/.test(r.t), r.t);
  r = await outil("carve_pass", {
    points: [
      [98, 48],
      [99, 62],
    ],
    width: 1.6,
  });
  ok("too narrow a pass", !r.ko, r.t.split("\n").slice(0, 3).join(" / "));
  r = await outil("place_town", { name: "Nowhere", at: [500, 2] });
  ok("off the map is refused clearly", r.ko, r.t);
  r = await outil("draw_road", { points: ["Altdorf", "Aubercourt"] });
  ok("unknown town is refused clearly", r.ko, r.t.slice(0, 90));
  r = await outil("shape_land", { points: [[40, 60]], radius: 3 });
  ok("missing amount is refused", r.ko, r.t);
  r = await outil("bend_river", {
    river: "Test Water",
    points: [
      [66, 76],
      [70, 82],
      [80, 83.5],
    ],
    picture: false,
  });
  ok("a river led another way", !r.ko || /too close|bend|river/i.test(r.t), r.t.split("\n")[0]);
  r = await outil("set_river", { river: "Test Water", crossing: "ships" });
  ok("too narrow for ships is refused clearly", r.ko && /wide/.test(r.t), r.t);
  r = await outil("set_river", { river: "Test Water", crossing: "deep", picture: false });
  ok("only by its bridges", !r.ko && /closed to armies/.test(r.t), r.t.split("\n")[0]);
  r = await outil("draw_water", { mode: "fall", radius: 1, points: [[66, 76]], picture: false });
  ok("a waterfall on flat land is refused clearly", r.ko && /flat|river/i.test(r.t), r.t.split("\n")[0]);
  r = await outil("draw_river", {
    points: [
      [100, 2],
      [101, 20],
      [103, 38],
    ],
    width: 3.4,
    name: "Broad Water",
    picture: false,
  });
  r = r.ko ? r : await outil("set_river", { river: "Broad Water", crossing: "ships", picture: false });
  r = r.ko
    ? r
    : await outil("draw_road", {
        points: [
          [93, 22],
          [109, 22],
        ],
        picture: false,
      });
  ok(
    "a bridge over ships is a whole block",
    !r.ko && +(/ships sail: (\d+) water/.exec(r.t)?.[1] || 0) >= 6,
    r.t.split("\n")[0],
  );
  {
    const e = await outil("export_map"),
      d = e.t.split("\n")[0].trim(),
      lit = async (f) => JSON.parse(await readFile(join(d, f), "utf8")),
      L = e.ko
        ? []
        : await lit("ponts_navires.json").then(
            (q) => q.bridges,
            async () => (await lit("map.json")).ship_bridges,
          );
    ok(
      "the export carries the block",
      L.length === 1 && L[0].water.length >= 6 && L[0].road.length >= 1,
      e.ko ? e.t.slice(0, 300) : `${L.length} bridge, ${L[0]?.water.length} water hexes`,
    );
  }
  r = await outil("claim_land", { region: "Aubercourt", points: ["Testburg"], radius: 3 });
  ok("no region yet is said clearly", r.ko && /share_land/.test(r.t), r.t);
  r = await outil("share_land", {}, "m-regions");
  ok("the land is shared", !r.ko, r.t.split("\n")[0]);
  r = await outil("claim_land", {
    region: "Sainte-Aude",
    points: [
      [62, 60],
      [64, 66],
    ],
    radius: 3,
    picture: false,
  });
  ok("a border is pushed", !r.ko, r.t.split("\n")[0]);
  r = await outil("set_province", { regions: ["Testburg", "Aubercourt"], province: "Test March", picture: false });
  ok("two regions, one province", !r.ko, r.t.split("\n")[0]);
  r = await outil("set_holding", { town: "Testburg", holds_a_region: false, picture: false });
  ok("a castle holds no region", !r.ko && !/region_town|no region of its own/.test(r.t), r.t.split("\n")[0]);
  r = await outil("set_holding", { town: "Testburg", holds_a_region: true, picture: false });
  r = await outil("set_province", { regions: ["Testburg"], province: "Test March", picture: false });
  r = await outil("list_regions");
  ok("the regions, province by province", /Test March\n  \S+ \(capital\): \d+ hexes/.test(r.t), r.t.slice(0, 160));
  r = await outil("set_province", { regions: ["Aubercourt"], province: "Test March", capital: true, picture: false });
  r = await outil("list_regions");
  ok("another town leads the province", /Aubercourt \(capital\)/.test(r.t) && !/Testburg \(capital\)/.test(r.t));
  r = await outil("shape_coast", { picture: false });
  ok(
    "the banks of a river ships sail are a coast too, and the answer says what was decided",
    !r.ko && /% of the coast is beach|coast is closed/.test(r.t),
    r.t.split("\n")[0],
  );
  r = await outil("set_harbour", { town: "Testburg", picture: false });
  ok("no shore, no harbour, and it says why", r.ko && /No quay fits/.test(r.t), r.t);
  r = await outil("share_land", { seas: true, picture: false });
  ok("no sea to share is said plainly", r.ko && /no open sea/.test(r.t), r.t);
  r = await outil("look", { at: "Aubercourt", view: "whole", regions: true }, "m-provinces");
  ok("seen in colour", r.im);
  {
    const vu = () => outil("look", { at: [30, 55], view: "near" });
    const a = await vu();
    await outil("forest", { points: [[30, 55]], radius: 9, density: 2, species: "mountain", picture: false });
    r = await outil("look", { at: [30, 55], view: "near" }, "m-forest");
    ok("a wood just planted is seen, trees and all, by a window already open", r.o > a.o * 1.01, a.o + " then " + r.o);
  }
  r = await outil("bend_river", {
    river: "No Such",
    points: [
      [1, 1],
      [2, 2],
    ],
  });
  ok("unknown river is refused clearly", r.ko, r.t);
  r = await outil("inspect", { at: "Testburg", radius: 8 });
  ok("inspect", /town Testburg/.test(r.t), r.t.split("\n").slice(0, 3).join(" / "));
  const id = r.t.match(/^(\S+)\s+town Testburg/m)?.[1];
  r = await outil("move_object", { id, turn: 30, picture: false });
  ok("turn the town, no picture", !r.ko && !r.im, r.t.split("\n")[0]);
  r = await outil("list_library", { search: "mountain" });
  ok("library", !r.ko, r.t.split("\n").length + " mountains");
  await fetch(`http://127.0.0.1:${PORT}/api/carte/example/op`, {
    method: "POST",
    headers: { "x-cartographe": "1" },
    body: JSON.stringify({ by: "you", op: { op: "shape", points: [[60, 60]], radius: 3, amount: 1 } }),
  });
  r = await outil("undo");
  {
    const h = (await outil("history")).t;
    ok(
      "takes back its own gesture, the person's stays",
      !r.ko && !r.t.includes("(you)") && /by you/.test(h.trim().split("\n").at(-1)),
      r.t,
    );
  }
  r = await outil("undo", { count: 12, even_from_others: true });
  ok("undo when asked", !r.ko, r.t);
  r = await outil("check");
  ok("check", /warnings/.test(r.t), r.t.split("\n")[0]);
} catch (e) {
  rates++;
  console.log("FAILED", e.stack);
} finally {
  p.kill();
  const g = await fetch(`http://127.0.0.1:${PORT}/api/ping`)
    .then((r) => r.json())
    .catch(() => null);
  if (g?.app === "cartographe") {
    const { spawnSync } = await import("node:child_process");
    spawnSync("taskkill", ["/PID", String(g.pid), "/T", "/F"], { stdio: "ignore" });
  }
  await new Promise((r) => setTimeout(r, 600));
  balaie();
  await rm(D, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? rates + " failed" : "all good");
process.exit(rates ? 1 : 0);
