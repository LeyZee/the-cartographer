// voyage.mjs - one map on its way to the game, as the page "Play my map" follows it : the trip, its steps, the pack kept beside the map, the game opened on it, and the mod made for others.
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statfsSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { choices, choose, extrasOf, halteDe, openExtras, playState } from "./play.mjs";
import { caime, fetchHelpers, needsOf, SOURCES, TOOLS, shown } from "./needs.mjs";
import { slug } from "../app/pack.js";
import { trip } from "./trip.mjs";
import { back, openGame, ready, VRAI } from "./start.mjs";
import { vieux } from "./rpfm.mjs";
import { leftovers } from "./leftovers.mjs";
const lis = (f) => {
    try {
      return JSON.parse(readFileSync(f, "utf8"));
    } catch {
      return null;
    }
  },
  faute = (m, code = 400) => Object.assign(Error(m), { code }),
  COUPE = "You stopped it";
const VERSION = lis(join(join(import.meta.dirname, ".."), "package.json"))?.version || ""; // the report says which version it comes from
/**
 * H : what the map table lends { maps the folder of all maps, helpers the folder of the two helpers, game() where the game is, python() the program, engine the folder of the Python, export(k, step) writes export/ whole, then the minimap, sheet(k) the campaign sheet with its picture,
 *     print(k) what the drawing holds now, tell(k) the page asks again, title(k), show(folder) opens a folder }. M : the trip, the game and its list of mods, given by a test
 */
export function voyages(H, M = { trip, openGame, back, ready, old: vieux, open: () => VRAI.open("Warhammer3.exe") }) {
  const reste = leftovers(H.maps, H.game);
  let aides = null;
  const la = (k) => join(H.maps, k.nom),
    F = (k) => join(la(k), "play", "made.json"),
    empreinte = (k) => H.print(k) + "|" + (choices(la(k)).lord || "") + "|" + VERSION,
    tous = new Set(),
    fait = (k) => {
      const v = lis(F(k));
      return v && existsSync(join(la(k), "play", v.file)) ? v : null;
    };
  /** the state in the words play.mjs reads (essai) */
  const etat = (k) => {
    const v = fait(k),
      V = k.voyage;
    return {
      running: null,
      last: null,
      error: null,
      busy: [...tous].find((q) => q !== k) ? "Another map is on its way to the game. Wait for its end." : null,
      play: V || null,
      ready: v?.start ? { when: v.when, stale: v.print !== empreinte(k) } : null,
      kept: false,
    };
  };
  const taken = () => {
      try {
        return readdirSync(join(H.game(), "data")).filter((n) => /\.pack$/i.test(n));
      } catch {
        return [];
      }
    },
    outils = () => ({ helpers: H.helpers, caime: H.caime?.() || "", ...(H.tools?.() || {}) });
  /** how long each stop takes : on this computer when a trip went to its end, else as on ours, by the size of the map */
  const TEMPS = join(H.maps, ".times.json"),
    PRIS = { read: 38, hexes: 20, land: 26, pack: 5, start: 24, open: 60 },
    taille = (k) => H.hexes?.(k) || 25000,
    prevu = (k) => {
      const T = lis(TEMPS) || {},
        g = 0.3 + (0.7 * taille(k)) / 25000;
      return Object.fromEntries(
        Object.entries(PRIS).map(([h, s]) => {
          const q = T[h];
          return [
            h,
            Math.max(
              2,
              Math.round(
                q?.s ? (h === "open" ? q.s : (q.s * g) / (0.3 + (0.7 * q.n) / 25000)) : s * (h === "open" ? 1 : g),
              ),
            ),
          ];
        }),
      );
    };
  const parHalte = (V) => {
      const o = {};
      let h = "read";
      for (const s of V.steps) {
        h = halteDe(s.step, h);
        o[h] = (o[h] || 0) + (s.ok === null ? (Date.now() - s.t) / 1000 : s.seconds || 0);
      }
      return o;
    },
    retiensTemps = (k, V) => {
      try {
        const T = lis(TEMPS) || {};
        for (const [h, s] of Object.entries(parHalte(V)))
          if (h !== "open" || V.vu) T[h] = { s: Math.max(1, Math.round(h === "open" ? V.vu : s)), n: taille(k) };
        writeFileSync(TEMPS, JSON.stringify(T));
      } catch {}
    };
  function page(k) {
    const v = fait(k),
      c = choices(la(k)),
      nom = c.file || slug(c.name || H.title(k)) + ".pack",
      s = playState(
        {
          dossier: la(k),
          home: H.maps,
          nom: k.nom,
          title: H.title(k),
          trial: etat(k),
          taken: taken().filter((n) => n !== v?.installed),
          tools: outils(),
          mod: {
            soon: false,
            made: !!v?.installed,
            stale: !!v && (v.print !== empreinte(k) || v.installed !== nom),
            inside: v?.inside || null,
          },
        },
        H.M,
      );
    if (s.run && k.voyage) {
      s.run.goal = k.voyage.goal;
      s.run.stopping = !!k.voyage.stop?.asked;
      if (!s.run.stopped) {
        const P = prevu(k),
          D = parHalte(k.voyage),
          fin =
            k.voyage.goal === "mod" || (choices(la(k)).until || "game") !== "game"
              ? ["read", "hexes", "land", "pack", "start"]
              : Object.keys(P);
        s.run.pace = { spent: D, expect: P, stops: k.voyage.short ? ["open"] : fin };
      }
    }
    if (aides)
      s.needs.helpers = {
        ...s.needs.helpers,
        state: aides.error ? s.needs.helpers.state : "coming",
        percent: aides.percent,
        error: aides.error,
      };
    s.version = VERSION;
    const T = outils();
    s.tools = [
      ["game", "The game", s.needs.game.path],
      ["kit", "The Assembly Kit", s.needs.kit.path],
      ["caime", "CAIME", s.needs.caime.path && dirname(s.needs.caime.path), s.needs.caime.version],
      ["atlas", "AtlasWH3", s.needs.helpers.atlas && dirname(s.needs.helpers.atlas)],
      ["rpfm", "RPFM", s.needs.helpers.rpfm && dirname(s.needs.helpers.rpfm)],
      ["blender", "Blender", H.blender?.() && dirname(H.blender())],
    ].map(([key, name, path, version]) => ({
      key,
      name,
      path: path || null,
      version: version && version !== "unknown" ? version : null,
      by: (key === "game" ? H.gameShown?.() : T[key]) ? "hand" : null,
    }));
    return s;
  }
  /** what still lacks before a trip, in one sentence, or null */
  const manque = () => {
    const n = needsOf(outils(), H.M);
    return n.game.state !== "ready"
      ? "The game is not ready on this computer."
      : n.kit.state !== "ready"
        ? "The Assembly Kit is not ready on this computer."
        : n.caime.state !== "ready"
          ? "CAIME is not on this computer yet, or it is too old."
          : n.helpers.state !== "ready"
            ? "The two helpers are not here yet."
            : null;
  };
  /** what would stop the trip later is looked at now : an older RPFM that is open, a disk that is nearly full */
  const avant = async (k) => {
    if (await M.old?.()) throw Error("An older RPFM is open. Close it, then press again.");
    for (const d of new Set([la(k), H.game() || la(k)])) {
      let l = null;
      try {
        const f = statfsSync(d);
        l = (f.bavail * f.bsize) / 1e9;
      } catch {}
      if (l != null && l < 1.5)
        throw Error(
          `Only ${l.toFixed(1)} GB are free on the disk of ${d === la(k) ? "your maps" : "the game"}. Make some room, then press again: 1.5 GB is enough.`,
        );
    }
  };
  async function part(k, mode) {
    if (tous.size)
      throw faute(
        tous.has(k) ? "This map is already on its way" : "Another map is on its way to the game: wait for its end",
        409,
      );
    const v = fait(k),
      court = (v?.start && v.print === empreinte(k) && mode !== "again") || mode === "again";
    if (mode === "again" && !v?.start) throw faute("This map was never played from here: press Play", 409);
    if (!court) {
      const m = manque();
      if (m) throw faute(m + " Look at the page: it says what to do.", 409);
    }
    const V = (k.voyage = {
        goal: mode === "mod" ? "mod" : "play",
        short: court,
        running: true,
        playing: false,
        since: Date.now(),
        steps: [],
        error: null,
        stop: {},
      }),
      dit = () => H.tell(k),
      clos = () => {
        const s = V.steps.at(-1);
        if (s?.ok === null) Object.assign(s, { ok: true, seconds: Math.round((Date.now() - s.t) / 1000) });
      },
      step = (t) => {
        clos();
        V.steps.push({ step: t, ok: null, t: Date.now(), notes: [] });
        dit();
      },
      note = (t) => {
        V.steps.at(-1)?.notes.push(t);
        dit();
      };
    tous.add(k);
    dit();
    V.end = (async () => {
      let m = v;
      if (!court) {
        const vu = empreinte(k),
          c = choices(la(k)),
          X = join(la(k), "export");
        step("Your drawing");
        if ((choices(la(k)).until || "game") === "game") await M.ready?.(note, undefined, () => !!V.stop.asked);
        reste.sweep();
        await avant(k);
        if (V.stop.asked) throw Error(COUPE);
        await H.export(k, step, V.stop);
        if (V.stop.asked) throw Error(COUPE);
        mkdirSync(X, { recursive: true });
        writeFileSync(join(X, "sheet.json"), JSON.stringify(H.sheet(k)));
        writeFileSync(
          join(X, "choices.json"),
          JSON.stringify({ prefix: c.prefix || slug(c.name || H.title(k)), lord: c.lord || null }),
        );
        const n = needsOf(outils(), H.M),
          jusque = mode === "mod" && (!c.until || c.until === "game") ? "game" : c.until || "game",
          jeu = H.game();
        const r = await M.trip({
          name: k.nom,
          folder: la(k),
          engine: H.engine,
          python: H.python(),
          game: jeu,
          tools: { caime: n.caime.path, atlas: n.helpers.atlas, rpfm: n.helpers.rpfm },
          choices: {
            file: c.file || slug(c.name || H.title(k)) + ".pack",
            extras: extrasOf(la(k)),
            until: jusque,
            keep: c.keep || "",
          },
          env: { CARTOGRAPHE_CARTES: H.maps, ...(jeu ? { CARTOGRAPHE_GAME: jeu } : {}) },
          stop: V.stop,
          step,
          note,
          lend: reste.lend,
        });
        reste.sweep();
        clos();
        if (r.files) {
          V.files = r.files;
          return;
        }
        m = {
          file: basename(r.pack),
          when: new Date().toISOString(),
          print: vu,
          start: !!r.campaign,
          campaign: r.campaign || null,
          area: r.area || null,
          lords: r.lords || 0,
          inside: r.inside,
          installed: v?.installed || null,
        };
        const vieux = v && v.file !== m.file && join(la(k), "play", v.file);
        if (vieux) rmSync(vieux, { force: true });
        writeFileSync(F(k), JSON.stringify(m, null, 1));
        dit();
      }
      const voulu = choices(la(k)).file || slug(choices(la(k)).name || H.title(k)) + ".pack";
      if (mode === "mod" && m.file !== voulu) {
        renameSync(join(la(k), "play", m.file), join(la(k), "play", voulu));
        m = { ...m, file: voulu };
        writeFileSync(F(k), JSON.stringify(m, null, 1));
      } // only its name changed : nothing to make again
      if (mode === "mod") {
        installe(k, m);
        return;
      }
      if (!m.start) return;
      step("The game opens on your map");
      const t1 = Date.now();
      await M.openGame({
        game: H.game(),
        pack: join(la(k), "play", m.file),
        campaign: m.campaign,
        area: m.area,
        lords: m.lords,
        stop: () => !!V.stop.asked,
        opened: () => {
          V.vu = Math.round((Date.now() - t1) / 1000);
          clos();
          V.playing = true;
          dit();
        },
        say: note,
      });
    })()
      .catch((e) => {
        const s = V.steps.at(-1);
        if (s && s.ok === null) Object.assign(s, { ok: false, seconds: Math.round((Date.now() - s.t) / 1000) });
        V.error = e.message;
      })
      .finally(() => {
        clos();
        if (!V.error) retiensTemps(k, V);
        V.running = V.playing = false;
        V.stop = {};
        tous.delete(k);
        dit();
      });
    return page(k);
  }
  /** the finished pack and its picture, put where the launcher looks. A pack of somebody else that bears the same name is never replaced */
  function installe(k, m = fait(k)) {
    if (!m?.start) throw faute("The pack is not whole yet: press Make my mod", 409);
    const data = join(H.game() || "", "data");
    if (!existsSync(data)) throw faute("The game was not found");
    const nous = m.installed;
    if (existsSync(join(data, m.file)) && nous !== m.file)
      throw faute(`${m.file} is already in your launcher, and it is not ours. Give your pack another name.`, 409);
    if (nous && nous !== m.file)
      for (const f of [nous, nous.replace(/\.pack$/i, ".png")]) rmSync(join(data, f), { force: true });
    copyFileSync(join(la(k), "play", m.file), join(data, m.file));
    const im = join(la(k), "export", "launcher.png");
    if (existsSync(im)) copyFileSync(im, join(data, m.file.replace(/\.pack$/i, ".png")));
    writeFileSync(F(k), JSON.stringify({ ...lis(F(k)), installed: m.file }, null, 1));
  }
  function retire(k) {
    const m = fait(k);
    if (!m?.installed) throw faute("This mod is not in your launcher", 409);
    const data = join(H.game() || "", "data");
    for (const f of [m.installed, m.installed.replace(/\.pack$/i, ".png")]) rmSync(join(data, f), { force: true });
    writeFileSync(F(k), JSON.stringify({ ...lis(F(k)), installed: null }, null, 1));
  }
  async function act(k, b) {
    if (b.set) {
      try {
        choose(la(k), b.set, H.maps);
      } catch (e) {
        throw faute(e.message);
      }
      H.tell(k);
      return page(k);
    }
    if (b.helpers) {
      if (!aides || aides.error) {
        aides = { percent: 0 };
        let der = 0;
        const n = needsOf(outils(), H.M).helpers;
        fetchHelpers(
          H.helpers,
          (p) => {
            aides.percent = p;
            if (p >= der + 2) {
              der = p;
              H.tell(k);
            }
          },
          SOURCES,
          fetch,
          [n.atlas && TOOLS.atlas.exe, n.rpfm && TOOLS.rpfm.exe].filter(Boolean),
        )
          .then(
            () => {
              aides = null;
            },
            (e) => {
              aides = { error: e.message };
            },
          )
          .then(() => H.tell(k));
      }
      return page(k);
    }
    if (typeof b.caime === "string") {
      const d = b.caime
          .trim()
          .replace(/^"|"$/g, "")
          .replace(/[\\/]CAIME\.exe$/i, ""),
        c = d ? caime(d, H.M) : null;
      if (!c || !c.path || !c.path.startsWith(join(d))) throw faute("CAIME.exe is not in this folder.");
      if (c.state === "old") throw faute(`This CAIME is version ${c.version}, and we need 1.3 or later.`);
      H.keepCaime(d);
      H.tell(k);
      return page(k);
    }
    if (b.tool) {
      // a tool, or the game, kept in a folder of one's own. An empty folder gives the search back
      if (tous.size) throw faute("A map is on its way to the game: wait for its end", 409);
      const { key, path = "" } = b.tool;
      if (typeof path !== "string" || !["game", ...Object.keys(TOOLS)].includes(key))
        throw faute("Which tool, and which folder?");
      if (key === "game") {
        const m = H.keepGame(path);
        if (m?.why) throw faute(m.why);
      } else {
        let d = "";
        if (path.trim())
          try {
            d = shown(key, path, H.M);
          } catch (e) {
            throw faute(e.message);
          }
        key === "caime" ? H.keepCaime(d) : H.keepTool(key, d);
      }
      H.tell(k);
      return page(k);
    }
    if (b.browse)
      return { path: await H.browse(b.browse === "game" ? "Total War: WARHAMMER III" : TOOLS[b.browse]?.name || "") };
    if (b.extras) {
      const p = openExtras(la(k));
      H.show(p);
      return { ok: true, folder: p };
    }
    if (b.folder) {
      const p = join(la(k), "play");
      mkdirSync(p, { recursive: true });
      H.show(p);
      return { ok: true, folder: p };
    }
    if (b.stop) {
      if (!k.voyage?.running) throw faute("Nothing is on its way", 409);
      k.voyage.stop.asked = true;
      k.voyage.stop.cut?.();
      H.tell(k);
      return { ok: true };
    }
    if (b.go) {
      if (b.go === "back") {
        M.back();
        return page(k);
      }
      if (!["play", "again", "mod"].includes(b.go)) throw faute("go is play, again or mod");
      return part(k, b.go);
    }
    if (b.out) {
      retire(k);
      H.tell(k);
      return page(k);
    }
    throw faute("Say what to do: set, go, stop, helpers, extras, folder or out");
  }
  /** once, when the map table opens : a computer that went off in the middle of a trip gets its list of mods back, and nothing of ours stays in the folder of the game */
  const reveil = async () => {
    try {
      if (await M.open?.()) return false;
      const l = M.back();
      return reste.sweep().length > 0 || l;
    } catch {
      return false;
    }
  };
  return { page, act, reveil };
}
