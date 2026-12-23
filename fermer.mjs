// fermer.mjs - closes a hidden browser by its own profile folder, never by its number : Edge hands over to another process and the first number dies at once.
import { spawnSync } from "node:child_process";
import { readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
/** dir must be one of our throwaway profiles : %TEMP%\cartographe-<something> */
export function fermeProfil(dir) {
  const n = basename(dir);
  if (!/^cartographe-(eye|essai)-[\w-]{4,60}$/.test(n)) throw Error("Not one of our profiles: " + n);
  if (process.platform === "win32")
    spawnSync(
      "powershell",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        `Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -match '${n}' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`,
      ],
      { stdio: "ignore", windowsHide: true },
    );
  else spawnSync("pkill", ["-f", n], { stdio: "ignore" });
  for (let i = 0; i < 5; i++)
    try {
      rmSync(join(tmpdir(), n), { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
      break;
    } catch {}
}
const vivant = (p) => {
  try {
    process.kill(p, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
};
/** eyes whose server was killed without a goodbye ; the server's number is in the folder's name */
export function balaie() {
  for (const n of readdirSync(tmpdir())) {
    const m = /^cartographe-eye-(\d+)-/.exec(n);
    if (m && !vivant(+m[1])) fermeProfil(n);
  }
}
