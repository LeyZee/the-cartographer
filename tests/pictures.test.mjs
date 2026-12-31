// The small picture engine, which replaced two libraries of 230 MB, tried by its own Python test.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { programme } from "../server/reglages.mjs";

const r = spawnSync(programme("python"), ["-B", join(dirname(fileURLToPath(import.meta.url)), "pictures.test.py")], { encoding: "utf8" });
process.stdout.write((r.stdout || "") + (r.stderr || ""));
process.exit(r.status ?? 1);
