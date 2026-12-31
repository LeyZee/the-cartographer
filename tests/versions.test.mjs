// versions.test.mjs - which version, whether a newer one is out, and what the page says of it. The setup and GitHub are made here.     node tests/versions.test.mjs
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { plusNeuf, versions } from "../server/versions.mjs";
import { said } from "../app/version-vue.js";
let bad = 0;
const ok = (n, v, m = "") => {
    if (!v) bad++;
    console.log(v ? "  ok  " : "FAILED", n, v ? "" : JSON.stringify(m));
  },
  D = mkdtempSync(join(tmpdir(), "É versions ")),
  J = (f, o) => writeFileSync(join(D, f), JSON.stringify(o));
let sortie = "0.5.1",
  lances = [],
  arrive = true,
  panne = false;
const fetch_ = async () => {
    if (panne) throw Error("no net");
    return { ok: true, json: async () => ({ version: sortie }) };
  },
  spawn_ = (a, d) => {
    lances.push([a.join(" "), d]);
    const f = {};
    setTimeout(() => {
      if (a.includes("/look") && arrive) {
        mkdirSync(join(D, "app.new", "setup"), { recursive: true });
        J("app.new/setup/news.json", { "0.5.1": { en: ["A new brush"], fr: ["Un pinceau"] } });
        J("ready.json", { version: sortie });
      }
      f.exit?.();
    }, 20);
    return {
      on: (e, g) => {
        f[e] = g;
      },
      unref() {},
    };
  };
const M = { home: D, version: "0.5.0", posed: { updates: true }, fetch: fetch_, spawn: spawn_ },
  V = versions(M);
J("installed.json", { version: "0.5.0", updates: true });
ok(
  "numbers are compared as numbers",
  plusNeuf("0.10.0", "0.9.9") && !plusNeuf("0.5.0", "0.5.0") && !plusNeuf(null, "0.5.0"),
);
let e = V.etat();
ok(
  "before any question: the version, and a way to look",
  e.version === "0.5.0" && e.state === "unknown" && e.automatic && said(e)[2] === "look",
  e,
);
e = await V.regarde();
ok(
  "a newer one is out: it is brought, and said",
  e.state === "comes" &&
    e.newer === "0.5.1" &&
    lances[0][0] === "/silent /look" &&
    /0\.5\.1 is on its way/.test(said(e)[0]),
  e,
);
await V.fini();
e = V.etat();
ok(
  "it waits, with its news, and one button",
  e.state === "waits" && e.news.en[0] === "A new brush" && said(e)[2] === "restart",
  e,
);
await V.regarde();
ok("it is not brought twice", lances.length === 1);
V.repart();
ok("restart: the setup takes over, on its own", lances[1][0] === "" && lances[1][1] === true);
rmSync(join(D, "ready.json"));
sortie = "0.5.0";
e = await V.regarde();
ok("nothing newer: said", e.state === "last" && said(e)[0] === "You have the last version", e);
let non = "";
try {
  V.repart();
} catch (x) {
  non = x.message;
}
ok("no restart for nothing", /No new version/.test(non));
ok(
  "switched off, and on again: the setup reads the same word",
  !V.auto(false).automatic &&
    JSON.parse(readFileSync(join(D, "installed.json"), "utf8")).updates === false &&
    V.auto(true).automatic,
);
panne = true;
e = await V.regarde();
ok("GitHub does not answer: said, and one can try again", e.state === "silent" && said(e)[2] === "look", e);
panne = false;
sortie = "0.6.0";
arrive = false;
await V.regarde();
await V.fini();
e = V.etat();
ok("it could not be brought: the page of the setup", e.state === "out" && said(e)[2] === "page", e);
const S = versions({ ...M, home: undefined, posed: null, version: "0.5.0" });
lances = [];
e = await S.regarde();
ok(
  "from its source: told, and nothing is started",
  e.state === "out-source" && !lances.length && said(e)[2] === "page",
  e,
);
rmSync(D, { recursive: true, force: true });
console.log(bad ? `${bad} FAILED` : "all good");
process.exit(bad ? 1 : 0);
