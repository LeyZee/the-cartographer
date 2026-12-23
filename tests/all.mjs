// all.mjs - every test, one after the other, on the example map. The game is not needed ; a browser is.     npm test
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const failed = [];
for (const name of [
  "adapte",
  "armees",
  "attaches",
  "bibliotheque",
  "calque",
  "carnet",
  "chutes",
  "export",
  "factions",
  "fenetre",
  "fils",
  "hauteurs",
  "marches",
  "mcp",
  "nouvelle",
  "noyau",
  "ouvrir",
  "parcours",
  "passages",
  "pentes",
  "pertes",
  "ponts",
  "premier",
  "regions",
  "routes",
  "rue",
  "sols",
  "traits",
  "voies",
  "zones",
]) {
  console.log(`\n==== ${name}`);
  const r = spawnSync(process.execPath, [fileURLToPath(new URL(`${name}.test.mjs`, import.meta.url))], {
    stdio: "inherit",
  });
  if (r.status) failed.push(name);
}
console.log(failed.length ? `\nFAILED: ${failed.join(", ")}` : "\nEvery test passed");
process.exit(failed.length ? 1 : 0);
