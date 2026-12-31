// trip.mjs - "Play my map", from the exported map to a pack the game can open. Our Python lays the hexes and the tables, CAIME makes the map that armies walk on, AtlasWH3 the ground, RPFM the pack, and the game itself computes the first turn.
import { crc32 } from "node:zlib";
import { spawn } from "node:child_process";
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { copyFolder, makePack, versionsOf } from "./pack-make.mjs";
import { connect } from "./rpfm.mjs";
import { computeStart } from "./start.mjs";
/** a program of ours that broke down : the reader gets one plain sentence, the report keeps the line of code that helps us */
export const NOUS =
    "Our own program tripped. It is our fault, not your map's. Open the report and send it to us: it says where.",
  fauteNous = (t) => {
    const L = t
        .trim()
        .split(/\r?\n/)
        .filter((l) => l.trim() && !/^[\s^~]+$/.test(l)),
      ou = L.filter((l) => /^\s*File "/.test(l))
        .slice(-3)
        .map((l) => l.trim().replace(/File ".*?([^"\\/]+)", line (\d+), in (.*)/, "$1:$2 $3"));
    return `${L.at(-1) || "it said nothing"}${ou.length ? ` (${ou.join(" > ")})` : ""}`.slice(0, 600);
  };
const lis = (f) => JSON.parse(readFileSync(f, "utf8")),
  vide = (d) => {
    rmSync(d, { recursive: true, force: true });
    mkdirSync(d, { recursive: true });
  },
  fin = (t) => t.trim().split(/\r?\n/).slice(-3).join(" ").slice(-400);
/** a CAIME or a Terry project that nobody opened since we made it is ours, and is made again : what a person changed there is kept. P : the folder of the trip, which remembers how each was left. One made before this memory counts as theirs */
export function main(P) {
  const f = join(P, "ours.json"),
    vu = (d) => {
      const L = [],
        va = (x, n) => {
          for (const e of readdirSync(x, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)))
            e.isDirectory()
              ? va(join(x, e.name), n + e.name + "/")
              : L.push(n + e.name, statSync(join(x, e.name)).size, Math.round(statSync(join(x, e.name)).mtimeMs));
        };
      try {
        va(d, "");
      } catch {
        return "";
      }
      return crc32(L.join("|")).toString(16) + L.length;
    },
    J = () => {
      try {
        return JSON.parse(readFileSync(f, "utf8"));
      } catch {
        return {};
      }
    };
  return {
    touche: (k, d) => J()[k] !== vu(d),
    note: (k, d) => {
      try {
        writeFileSync(f, JSON.stringify({ ...J(), [k]: vu(d) }));
      } catch {}
    },
  };
}
/** AtlasWH3 makes the ground, and the paths of the AI are left to the game, which makes them with the first turn */
const ATLAS = "heightmaps,tile_list,trees,global_map,masks,rivers,global_props,camera_heightmap",
  CAIME = ["--dynamic-resources", "--map-data", "--pathfinding", "--borders", "--trade-routes"];
/** runs a program and gives what it said. stop : { cut } receives the way to cut it short */
export const lance = (exe, args, { cwd, env, stop = {}, ligne = () => {}, limite = 36e5 } = {}) =>
  new Promise((bon, non) => {
    const p = spawn(exe, args, { cwd, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: "utf-8", ...env } });
    let t = "",
      r = "",
      coupe = null;
    const tue = (m) => {
        coupe = m;
        process.platform === "win32"
          ? spawn("taskkill", ["/f", "/t", "/pid", String(p.pid)], { windowsHide: true, stdio: "ignore" })
          : p.kill("SIGKILL");
      },
      h = setTimeout(() => tue("it took more than an hour"), limite);
    stop.cut = () => tue("You stopped it");
    const lu = (d) => {
      t += d;
      r += d;
      const L = r.split(/\r?\n/);
      r = L.pop();
      L.forEach(ligne);
    };
    p.stdout.setEncoding("utf8").on("data", lu);
    p.stderr.setEncoding("utf8").on("data", lu);
    p.on("error", (e) => {
      clearTimeout(h);
      non(Error(`${basename(exe)} did not start: ${e.message}`));
    });
    p.on("close", (c) => {
      clearTimeout(h);
      stop.cut = null;
      coupe ? non(Error(coupe)) : bon({ code: c, text: t });
    });
  });
/** Writes the names of the seas in a map CAIME has just made : no table says which regions are sea, CAIME 1.3 reads it in the map itself and has no command for it.
 *  After the names of the game and of the map come the list of the lands, empty, then the list of the seas. A checksum closes the file */
export function nameSeas(file, names) {
  const b = readFileSync(file);
  let o = 16;
  for (let i = 0; i < 2; i++) o += 4 + b.readInt32LE(o);
  if (b.readInt32LE(o) || b.readInt32LE(o + 4))
    throw Error("CAIME writes a new map in a new way: The Cartographer needs an update for its seas.");
  const u = (n) => {
      const q = Buffer.alloc(4);
      q.writeInt32LE(n);
      return q;
    },
    corps = Buffer.concat([
      b.subarray(0, o + 4),
      u(names.length),
      ...[...names].sort().flatMap((n) => [u(n.length), Buffer.from(n, "latin1")]),
      b.subarray(o + 8, b.length - 4),
    ]),
    fin = Buffer.alloc(4);
  fin.writeUInt32LE(crc32(corps));
  writeFileSync(file, Buffer.concat([corps, fin]));
}
/**
 * the whole trip. q : { name, folder of the map (export/ is ready in it), engine the folder of play.py, python, game, tools { caime, atlas, rpfm the programs }, choices { file, until, extras, keep : "hexes", "land" or "both", what somebody corrected by hand in play/caime or play/terry }, env, stop { cut, asked }, step(name), note(text) }
 * until : "files" stops once every file is there, "pack" once the pack is made, "game" goes on to the first turn. Gives { pack, inside, notes }
 */
export async function trip(q, M = { lance, connect, computeStart, makePack }) {
  const X = join(q.folder, "export"),
    T = join(X, "work"),
    P = join(q.folder, "play"),
    S = (q.stop ||= {}),
    step = async (nom, faire) => {
      if (S.asked) throw Error("You stopped it");
      q.step?.(nom);
      return faire();
    },
    note = (t) => q.note?.(t),
    py = async (quoi) => {
      const r = await M.lance(q.python, ["-u", "-B", join(q.engine, "play.py"), q.name, quoi], {
        cwd: q.engine,
        env: q.env,
        stop: S,
        ligne: (l) => l.startsWith("NOTE ") && note(l.slice(5)),
      });
      if (r.code) {
        const s = r.text.match(/^STOP (.*)$/m);
        if (s) throw Error(s[1]);
        note(fauteNous(r.text));
        throw Error(NOUS);
      }
    };
  const sien = main(P),
    garde = (k, d) => ["both", k].includes(q.choices.keep) && sien.touche(k, d);
  const data = join(q.game, "data"),
    jeuA = [],
    laisse = (f) => {
      q.lend?.(f);
      jeuA.push(f);
      return f;
    };
  let api = null;
  vide(T);
  mkdirSync(P, { recursive: true });
  try {
    await step("The hexes, the regions and the armies", () => py("hexes"));
    const C = lis(join(X, "campaign.json")),
      K = lis(join(X, "caime", "known.json")),
      nom = q.choices.file || `${C.prefix}.pack`,
      commun = { prefix: C.prefix, campaign: C.campaign, map: C.map, tables: C.tables, words: C.words };
    api = await step("RPFM opens", async () => {
      const a = await M.connect(dirname(q.tools.rpfm));
      api = a;
      await a.job("session.set_game", { game: "warhammer_3", rebuild_dependencies: false }).then(async (s) => {
        if (!s.schema_loaded) {
          note("RPFM fetches the list of the game's tables, once");
          await a.job("schema.update", {});
          s = await a.job("session.set_game", { game: "warhammer_3", rebuild_dependencies: false });
        }
        if (!s.schema_loaded)
          throw Error(
            "RPFM does not know the tables of the game. Open RPFM once, update its schemas, then press again.",
          );
      });
      return a;
    });
    const versions = await versionsOf(api, join(data, "db.pack"), Object.keys(C.tables)),
      noms = `${C.prefix}_names.pack`;
    await step("The names of your land", () =>
      M.makePack({ api, name: noms, out: laisse(join(data, noms)), ...commun, versions }),
    );
    // ---- CAIME : a new map in a folder of ours, our hexes brought in, everything computed
    const cible = join(P, "caime"),
      hex = join(cible, C.map, "map.hex"),
      rendu = join(X, "compiled");
    vide(rendu);
    mkdirSync(cible, { recursive: true });
    const journal = join(T, "caime.txt"),
      caime = async (quoi, ...a) => {
        const r = await M.lance(q.tools.caime, a, { cwd: dirname(q.tools.caime), stop: S });
        appendFileSync(journal, `== ${a.slice(0, 2).join(" ")}\n${r.text}\n`);
        if (r.code) {
          const mal = r.text
            .split(/\r?\n/)
            .filter((l) => /^(warning|error):/i.test(l))
            .map((l) => l.replace(/^\w+: */, ""));
          throw Error(
            `CAIME, ${quoi}: ${mal.slice(0, 2).join(" ") || fin(r.text)}${mal.length > 2 ? ` (and ${mal.length - 2} more)` : ""}`,
          );
        }
        return r.text;
      };
    await step("The map armies walk on (CAIME)", async () => {
      const siens = [];
      for (const k of ["output-folder", "rpfm-path", "assembly-kit-integration"])
        siens.push([
          k,
          (await caime("its settings", "config", "get", k))
            .trim()
            .split(/\r?\n/)
            .pop()
            .replace(/^\(not set\)$/, ""),
        ]); // these settings belong to the person : they come back at the end
      try {
        await caime(
          "its settings",
          "config",
          "set",
          `rpfm-path=${dirname(q.tools.rpfm)}`,
          `output-folder=${rendu}`,
          "assembly-kit-integration=false",
        );
        if (garde("hexes", dirname(hex)) && existsSync(hex)) note("Your own hexes are kept, as you left them in CAIME");
        else {
          await caime(
            "the new map",
            "create",
            "--name",
            C.map,
            "--game",
            "warhammer3",
            "--width",
            String(K.size[0]),
            "--height",
            String(K.size[1]),
            "--output",
            cible,
            "--force",
          );
          for (const n of ["dynamic_resources.png", "dynamic_resources_database.xml"])
            copyFileSync(join(X, "caime", n), join(dirname(hex), n));
          writeFileSync(
            join(dirname(hex), "caime_metadata.json"),
            JSON.stringify({ version: 4, campaign_map_name: C.map, mod_pack_name: noms }, null, 2),
          ); // where CAIME finds our names. Without its version, it takes the file for an old one and forgets the pack
          if (K["Sea regions"]) nameSeas(hex, K["Sea regions"]);
          const L = [
              ["ground-types", "Land ground types", "Sea ground types"],
              ["climates", "Climates"],
              ["attritions", "Attritions"],
              ["regions", "Land regions"],
            ]
              .map(([couche, ...F]) => [couche, F.flatMap((n) => K[n] || [])])
              .filter(([, k]) => k.length)
              .map(([couche, k]) => `fill-swatches --layer ${couche} ${k.map((n) => "--key " + n).join(" ")}`),
            f = join(T, "caime-commands.txt");
          writeFileSync(f, [...L, `import-layer --dir "${join(X, "caime", "layers")}"`].join("\r\n") + "\r\n");
          await caime("the hexes", "batch", "-m", hex, "--file", f);
        }
        await caime("the check", "validate", "-m", hex, "--all");
        await caime("the map", "process", "-m", hex, ...CAIME);
      } finally {
        sien.note("hexes", dirname(hex));
        await M.lance(q.tools.caime, ["config", "set", ...siens.map(([k, v]) => `${k}=${v}`)], {
          cwd: dirname(q.tools.caime),
        })
          .then((r) => {
            if (r.code) throw 0;
          })
          .catch(() => note("CAIME keeps our folder in its settings: choose yours again there"));
      }
    });
    // ---- AtlasWH3 : it wants a kit, and is given one that holds our map alone ; and the pack of the campaign, with the map CAIME made
    await step("The ground, the woods and the water (AtlasWH3)", async () => {
      const kit = join(T, "kit"),
        pose = join(kit, "raw_data", "terrain", "campaigns", C.map),
        pack = join(T, C.campaign + ".pack"),
        terry = join(P, "terry");
      if (garde("land", join(terry, C.map)) && existsSync(join(terry, C.map)))
        note("Your own land is kept, as you left it in Terry");
      else {
        rmSync(terry, { recursive: true, force: true });
        copyFolder(join(X, "terry"), terry);
        sien.note("land", join(terry, C.map));
      }
      copyFolder(join(terry, C.map), pose);
      if (existsSync(join(terry, "models"))) copyFolder(join(terry, "models"), rendu);
      mkdirSync(join(kit, "raw_data", "EmpireDesignData", "campaign_maps", C.map), { recursive: true });
      await M.makePack({ api, name: basename(pack), out: pack, ...commun, versions, folders: [rendu], loose: true });
      mkdirSync(join(T, "settings"));
      writeFileSync(
        join(T, "settings", "settings.json"),
        JSON.stringify({ dataFolder: join(T, "data"), rpfmFolder: dirname(q.tools.rpfm), gameFolder: q.game }),
      );
      const r = await M.lance(
        q.tools.atlas,
        ["--ak", kit, "--map", C.map, "--pack", pack, "build-campaign", "--steps", ATLAS, "--out", rendu],
        { cwd: dirname(q.tools.atlas), env: { ATLASWH3_SETTINGS_DIR: join(T, "settings") }, stop: S },
      );
      writeFileSync(join(T, "atlas.txt"), r.text);
      const etat = Object.fromEntries(
          [...r.text.matchAll(/^(\w+) +(ok|blocked|failed|skipped)\b/gm)].map((m) => [m[1], m[2]]),
        ),
        mal = ATLAS.split(",").filter((s) => etat[s] !== "ok");
      if (r.code || mal.length)
        throw Error(
          `AtlasWH3 did not finish${mal.length ? ` (${mal.join(", ").replaceAll("_", " ")})` : ""}: ${(r.text.match(/^ +! (.*)$/m) || [, fin(r.text)])[1]}`,
        );
      if (existsSync(join(terry, "models"))) copyFolder(join(terry, "models"), rendu); // once more : AtlasWH3 empties the folder of the rivers before it writes its own, and the water of our lakes lies there
    });
    await step("The last files", () => py("finish"));
    if (q.choices.until === "files") return { files: join(X, "files") };
    // ---- the pack : without its first turn, the game shows it and cannot start it
    const final = join(P, nom),
      depart = join(X, "start"),
      extras = q.choices.extras && existsSync(q.choices.extras) ? q.choices.extras : null,
      tout = (dossiers, out) => M.makePack({ api, name: nom, out, ...commun, versions, folders: dossiers, extras });
    let fait = await step("The pack", () => tout([join(X, "files")], final));
    if (q.choices.until === "pack") {
      note("The pack is ready but for its first turn, which the game computes: press Play for it.");
      return { pack: final, inside: fait.inside };
    }
    await step("The game computes the first turn", async () => {
      const un = `${C.prefix}_first_turn.pack`,
        deux = `${C.prefix}_start.pack`;
      copyFileSync(final, laisse(join(data, un)));
      await M.makePack({
        api,
        name: deux,
        out: laisse(join(data, deux)),
        prefix: C.prefix,
        campaign: C.campaign,
        map: C.map,
        tables: C.start,
      });
      for (const f of [
        ["campaigns", C.campaign, "startpos.esf"],
        ["campaign_maps", C.map, "hlp_data.esf"],
        ["campaign_maps", C.map, "spd_data.esf"],
      ])
        q.lend?.(join(data, ...f));
      vide(depart);
      vide(join(depart, "campaigns", C.campaign));
      mkdirSync(join(depart, "campaign_maps", C.map), { recursive: true });
      const r = await M.computeStart({
        game: q.game,
        packs: [un, deux],
        campaign: C.campaign,
        map: C.map,
        out: join(T, "start"),
        stop: () => !!S.asked,
        say: note,
      });
      for (const f of r.files)
        copyFileSync(
          f,
          join(
            depart,
            ...(basename(f) === "startpos.esf" ? ["campaigns", C.campaign] : ["campaign_maps", C.map]),
            basename(f),
          ),
        );
    });
    fait = await step("The pack, with its first turn", () => tout([join(X, "files"), depart], final));
    return {
      pack: final,
      inside: fait.inside,
      lord: C.lord,
      lords: C.playable.length,
      campaign: C.campaign,
      area: C.tables.campaign_map_playable_areas[0].index,
    };
  } finally {
    for (const f of jeuA)
      try {
        rmSync(f, { force: true });
      } catch {
        note(`${basename(f)} stays in the game's folder: close what reads it, then erase it`);
      }
    await api?.close();
    if (!q.keep) rmSync(T, { recursive: true, force: true });
  }
}
