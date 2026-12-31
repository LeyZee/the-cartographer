// trouve-jeu.test.mjs - the search for the game and its kit, on computers made up for the trial.     node tests/trouve-jeu.test.mjs
import { join, normalize } from "node:path";
import { JEU, KIT, NOM, bibliotheques, dossierDuJeu, trouve } from "../server/trouve-jeu.mjs";
let rates = 0;
const ok = (n, v, d = "") => {
  if (!v) rates++;
  console.log(v ? "  ok  " : "FAILED", n, d);
};
/** a computer : f { path: text }, and every folder above each */
const pc = (f, steam = "c:/steam") => {
  const n = (p) => normalize(p).toLowerCase().replaceAll("\\", "/"),
    F = Object.fromEntries(Object.entries(f).map(([k, v]) => [n(k), v])),
    T = new Set();
  for (const k in F) for (let q = k; q.includes("/"); q = q.slice(0, q.lastIndexOf("/"))) T.add(q);
  return { existe: (p) => T.has(n(p)), lit: (p) => F[n(p)] ?? "", env: {}, steam: () => steam };
};
const carte = (e, x = "") => `"AppState"\n{\n "StateFlags"\t\t"${e}"\n "installdir"\t\t"${NOM}"\n${x}}`,
  D = "e:/games/steamapps/common/" + NOM,
  jeu = (d) => ({ [d + "/Warhammer3.exe"]: "x", [d + "/data/data.pack"]: "x" }),
  kit = (d) => ({ [d + "/assembly_kit/raw_data/db/a.xml"]: "x", [d + "/assembly_kit/binaries/bob.exe"]: "x" }),
  listes = {
    "c:/steam/config/libraryfolders.vdf": `"libraryfolders"{"0"{"path" "C:\\\\Steam"}"1"{"path"\t\t"E:\\\\Games"}}`,
  },
  C = (id, t) => ({ [`e:/games/steamapps/appmanifest_${id}.acf`]: t }),
  P = (p) => p?.toLowerCase().replaceAll("\\", "/");
{
  const B = bibliotheques(pc({ ...listes, ...jeu(D) }));
  ok("the folders of Steam, on every disk, each once", B.length === 2, B.join(" ; "));
}
{
  const r = trouve("", pc({ ...listes, ...C(JEU, carte(4)), ...C(KIT, carte(4)), ...jeu(D), ...kit(D) }));
  ok(
    "on another disk, both ready",
    r.game.state === "ready" &&
      r.kit.state === "ready" &&
      P(r.game.path) === P(D) &&
      P(r.kit.path) === P(D + "/assembly_kit"),
    JSON.stringify(r),
  );
}
{
  const r = trouve("", pc({ ...listes, ...C(JEU, carte(4)), ...jeu(D) }));
  ok("the kit was never installed", r.game.state === "ready" && r.kit.state === "missing" && r.kit.path === null);
}
{
  const r = trouve(
    "",
    pc({
      ...listes,
      ...C(JEU, carte(4)),
      ...C(KIT, carte(1026, ` "BytesToDownload" "4000"\n "BytesDownloaded" "1390"\n`)),
      ...jeu(D),
    }),
  );
  ok("the kit is on its way, and how far", r.kit.state === "coming" && r.kit.percent === 34, JSON.stringify(r.kit));
}
{
  const r = trouve("", pc({ ...listes, ...C(JEU, carte(6)), ...C(KIT, carte(4)), ...jeu(D), ...kit(D) }));
  ok("an update waits", r.game.state === "update" && r.kit.state === "ready");
}
{
  const r = trouve("", pc({ ...listes, ...C(JEU, carte(4)) }));
  ok("the disk is unplugged : the card stays, the files are away", r.game.state === "away" && P(r.game.path) === P(D));
}
{
  const r = trouve("", pc({}, null));
  ok("no Steam, no game, no error", r.game.state === "missing" && r.kit.state === "missing" && r.steam === false);
}
{
  const M = pc({ ...jeu("d:/xbox/w3"), ...kit("d:/xbox/w3") }, null),
    r = trouve("D:\\xbox\\w3", M);
  ok("a folder shown by hand", r.game.state === "ready" && r.game.by === "hand" && r.kit.state === "ready");
  ok(
    "its kit, its exe or a quoted path lead to it",
    ["D:/xbox/w3/assembly_kit/binaries", "D:/xbox/w3/Warhammer3.exe", '"D:\\xbox\\w3\\"'].every(
      (p) => P(dossierDuJeu(p, M).path) === "d:/xbox/w3",
    ),
  );
  ok(
    "a wrong folder says what to look for",
    /Warhammer3\.exe/.test(dossierDuJeu("d:/xbox", M).why) &&
      /no folder/.test(dossierDuJeu("z:/none", M).why) &&
      /which/.test(dossierDuJeu("  ", M).why),
  );
}
{
  const M = pc({ ...listes, ...C(JEU, carte(4)), ...C(KIT, carte(4)), ...jeu(D), ...kit(D) });
  ok("the library itself leads to the game", P(dossierDuJeu("E:/Games", M).path) === P(D));
  const r = trouve("f:/gone", M);
  ok("a folder that is gone : said, and Steam answers instead", r.wrong === "f:/gone" && r.game.state === "ready");
}
{
  const t = performance.now(),
    r = trouve();
  ok(
    "this computer",
    ["ready", "update", "coming", "away", "missing"].includes(r.game.state),
    `${r.game.state}, kit ${r.kit.state}, ${(performance.now() - t).toFixed(0)} ms`,
  );
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
