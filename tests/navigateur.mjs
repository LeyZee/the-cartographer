// navigateur.mjs - a hidden Edge with a real mouse and keyboard, for the tests. ferme() always closes what was opened.
import { spawn } from "node:child_process";
import { fermeProfil } from "../server/fermer.mjs";
import { manque, programme } from "../server/reglages.mjs";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
export const attend = (ms) => new Promise((r) => setTimeout(r, ms));
/** waits for something to be true, as long as a slow computer needs, then gives it back ; the last answer if it never is */
export const jusqua = async (f, ms = 9000) => {
  let v;
  for (const fin = Date.now() + ms; ;) {
    v = await f();
    if (v || Date.now() > fin) return v;
    await attend(120);
  }
};
/** a busy computer starts its server late */
export const debout = async (U) => {
  for (let i = 0; i < 200; i++) {
    try {
      return await (await fetch(U + "/api/ping")).json();
    } catch {
      await attend(150);
    }
  }
  throw Error("the map table never answered");
};
export async function navigateur(url, w = 1720, h = 980, dpr = 1) {
  if (!programme("browser")) throw Error(manque("browser"));
  const d = await mkdtemp(join(tmpdir(), "cartographe-essai-")),
    p = spawn(
      programme("browser"),
      [
        "--headless=new",
        "--remote-debugging-port=0",
        "--no-first-run",
        "--disable-extensions",
        "--force_high_performance_gpu",
        "--user-data-dir=" + d,
        `--window-size=${w},${h}`,
        "about:blank",
      ],
      { stdio: "ignore" },
    ),
    erreurs = [];
  const ferme = async () => {
    fermeProfil(d);
  };
  try {
    let port;
    for (let i = 0; i < 100 && !port; i++) {
      await attend(100);
      port = await readFile(join(d, "DevToolsActivePort"), "utf8")
        .then((t) => t.split("\n")[0])
        .catch(() => null);
    }
    const pg = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"),
      ws = new WebSocket(pg.webSocketDebuggerUrl),
      att = new Map();
    let n = 0;
    await new Promise((r) => (ws.onopen = r));
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id) {
        att.get(m.id)?.(m);
        att.delete(m.id);
      } else if (m.method === "Runtime.exceptionThrown")
        erreurs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error")
        erreurs.push(m.params.args.map((a) => a.value || a.description).join(" "));
    };
    const dit = (method, params = {}) =>
        new Promise((r) => {
          const id = ++n;
          att.set(id, r);
          ws.send(JSON.stringify({ id, method, params }));
        }),
      ev = async (x) => {
        const r = await dit("Runtime.evaluate", {
          expression: x,
          awaitPromise: true,
          returnByValue: true,
          replMode: true,
        });
        if (r.result?.exceptionDetails)
          throw Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
        return r.result?.result?.value;
      };
    const m = (type, x, y, o = {}) => dit("Input.dispatchMouseEvent", { type, x, y, button: "none", ...o }),
      pret = async () => {
        for (let i = 0; i < 750; i++) {
          await attend(80);
          if (await ev("document.title==='ready'||document.documentElement.dataset.pret==='1'").catch(() => 0)) return;
        }
        throw Error("page never ready: " + erreurs.join("\n"));
      };
    await dit("Runtime.enable");
    await dit("Page.enable");
    await dit("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dpr, mobile: false });
    await dit("Page.navigate", { url });
    await pret();
    return {
      ev,
      erreurs,
      profil: d,
      ferme,
      pret,
      dit,
      clic: async (x, y, o = {}) => {
        await m("mouseMoved", x, y);
        await m("mousePressed", x, y, { button: "left", clickCount: 1, ...o });
        await m("mouseReleased", x, y, { button: "left", clickCount: 1, ...o });
        await attend(30);
      },
      glisse: async (P, o = {}) => {
        await m("mouseMoved", ...P[0]);
        await attend(30);
        await m("mousePressed", ...P[0], { button: "left", buttons: 1, clickCount: 1, ...o });
        for (let i = 1; i < P.length; i++)
          for (let k = 1; k <= 12; k++) {
            await m(
              "mouseMoved",
              P[i - 1][0] + ((P[i][0] - P[i - 1][0]) * k) / 12,
              P[i - 1][1] + ((P[i][1] - P[i - 1][1]) * k) / 12,
              { button: "left", buttons: 1, ...o },
            );
            await attend(14);
          }
        await m("mouseReleased", ...P.at(-1), { button: "left", clickCount: 1, ...o });
        await attend(40);
      },
      survole: (x, y) => m("mouseMoved", x, y),
      roule: (x, y, dy, mod = 0) =>
        dit("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY: dy, modifiers: mod }),
      touche: async (key, code, mod = 0) => {
        const vk = { Enter: 13, Escape: 27, Backspace: 8, Delete: 46 }[key] || key.toUpperCase().charCodeAt(0),
          q = { key, code, modifiers: mod, windowsVirtualKeyCode: vk };
        await dit("Input.dispatchKeyEvent", { type: "keyDown", ...q });
        await dit("Input.dispatchKeyEvent", { type: "keyUp", ...q });
        await attend(30);
      },
      photo: async (f) => {
        const r = await dit("Page.captureScreenshot", { format: "png" });
        await writeFile(f, Buffer.from(r.result.data, "base64"));
      },
    };
  } catch (e) {
    await ferme();
    throw e;
  }
}
