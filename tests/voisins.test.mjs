// voisins.test.mjs - two folders of maps open at once : each server finds its own place, and nobody draws on the maps of the other.     node tests/voisins.test.mjs
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { createServer } from "node:net";
import { cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ICI, exemple } from "../server/charger.mjs";
import { tableOuverte } from "../server/reglages.mjs";
let rates = 0;
const ok = (n, v, d = "") => {
    if (!v) rates++;
    console.log(v ? "  ok  " : "FAILED", n, d);
  },
  attend = (ms) => new Promise((r) => setTimeout(r, ms)),
  port = await new Promise((r) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => r(port));
    });
  }),
  D = [],
  P = [],
  ex = await exemple();
for (const n of ["one", "two"]) {
  const d = await mkdtemp(join(tmpdir(), "cartographe-copie-"));
  D.push(d);
  await mkdir(join(d, n));
  await cp(ex, join(d, n, "base"), { recursive: true });
}
const env = (d) => ({ ...process.env, CARTOGRAPHE_CARTES: d, CARTOGRAPHE_PORT: String(port) }),
  la = async (d) => {
    for (let i = 0; i < 100; i++) {
      const o = await tableOuverte(d);
      if (o) return o;
      await attend(150);
    }
    return null;
  };
const demande = (d, name, args = {}) =>
  new Promise((bon) => {
    const p = spawn(process.execPath, [join(ICI, "mcp.mjs")], { env: env(d), stdio: ["pipe", "pipe", "inherit"] });
    P.push(p);
    createInterface({ input: p.stdout }).on("line", (l) => {
      const m = JSON.parse(l);
      if (m.id === 1)
        bon(
          m.result.content
            .filter((c) => c.type === "text")
            .map((c) => c.text)
            .join("\n"),
        );
    });
    p.stdin.write(
      JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) + "\n",
    );
  });
try {
  P.push(
    spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(port)], { env: env(D[0]), stdio: "ignore" }),
  );
  const a = await la(D[0]);
  ok("the first has the place it asked for", a?.port === port, `${a?.port}`);
  const t = await demande(D[1], "list_maps"),
    b = await la(D[1]);
  ok("an AI on the other folder sees its own maps", /two/.test(t) && !/\bone\b/.test(t), t.split("\n")[0]);
  ok("on a server of its own, next door", b && b.port !== port && b.pid !== a.pid, `${b?.port}`);
  const u = await demande(D[0], "list_maps");
  ok("and the first keeps its own", /one/.test(u) && !/\btwo\b/.test(u));
  P.push(
    spawn(process.execPath, [join(ICI, "serveur.mjs"), "--port", String(port)], { env: env(D[1]), stdio: "ignore" }),
  );
  await attend(2500);
  ok("the same maps are never opened twice", (await la(D[1])).pid === b.pid);
  process.kill(b.pid);
} catch (e) {
  rates++;
  console.log(e);
} finally {
  for (const p of P) p.kill();
  await attend(700);
  for (const d of D) await rm(d, { recursive: true, force: true }).catch(() => {});
}
console.log(rates ? rates + " FAILED" : "all good");
process.exit(rates ? 1 : 0);
