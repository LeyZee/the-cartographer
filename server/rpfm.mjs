// rpfm.mjs - speaks with rpfm_server 5.3 or later (Frodo45127, MIT), the part of RPFM that has no window : it knows how every table of the game is written. JSON-RPC over a WebSocket, one session of our own : what somebody has open in RPFM is never touched.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as attend } from "node:timers/promises";
const PORT = 45127,
  EXE = process.platform === "win32" ? "rpfm_server.exe" : "rpfm_server",
  mauvaise = (v) => {
    const [a, b] = String(v).split(".").map(Number);
    return !(a > 5 || (a === 5 && b >= 3));
  };
const version = async () => {
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/version`, { signal: AbortSignal.timeout(2000) });
    return r.ok ? await r.json().catch(() => ({})) : { version: "0" };
  } catch {
    return null;
  }
};
/** an RPFM older than ours answers already : it would stop the trip half way. Said before anything begins */
export const vieux = async () => {
  const v = await version();
  return !!v && mauvaise(v.version || "0");
};
/** opens a session. folder : where rpfm_server is ; it is started when nobody has started it, and it closes by itself with its last session */
export async function connect(folder, { env = {}, wait = 40 } = {}) {
  let v = await version();
  if (v && mauvaise(v.version || "0")) throw Error("An older RPFM is open. Close it, then try again.");
  if (!v) {
    const f = join(folder, EXE);
    if (!existsSync(f)) throw Error("RPFM is not here. Fetch the two helpers first.");
    let mort = null;
    const p = spawn(f, [], {
      cwd: folder,
      detached: true,
      stdio: "ignore",
      windowsHide: true,
      env: { ...process.env, ...env },
    });
    p.on("error", (e) => {
      mort = e.message;
    });
    p.on("exit", (c) => {
      mort ??= "it closed at once, with code " + c;
    });
    p.unref();
    for (let i = 0; i < wait * 4 && !(v = await version()); i++) {
      if (mort) throw Error("RPFM did not start: " + mort);
      await attend(250);
    }
    if (!v) throw Error("RPFM did not answer. Try again.");
  }
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`),
    A = new Map();
  let n = 0,
    clos = null;
  await new Promise((ok, non) => {
    ws.onopen = ok;
    ws.onerror = () => non(Error("RPFM did not open a session"));
  });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id == null) return;
    const q = A.get(m.id);
    A.delete(m.id);
    if (q) m.error ? q[1](Error(`RPFM, ${q[2]}: ${m.error.message}`)) : q[0](m.result);
  };
  ws.onclose = () => {
    clos = Error("RPFM closed in the middle of the work");
    for (const [, non] of A.values()) non(clos);
    A.clear();
  };
  const call = (method, params = {}) =>
    new Promise((ok, non) => {
      if (clos) return non(clos);
      A.set(++n, [ok, non, method]);
      ws.send(JSON.stringify({ jsonrpc: "2.0", id: n, method, params }));
    });
  /** a long piece of work : asked once, then waited for */
  const job = async (method, params) => {
    const { job: j } = await call(method, params);
    for (;;) {
      const s = await call("job.wait", { job: j, timeout_secs: 30 });
      if (s.state === "finished") return s.result;
      if (s.state === "failed" || s.state === "cancelled")
        throw Error(`RPFM, ${method}: ${s.error?.message || s.state}`);
    }
  };
  return {
    call,
    job,
    version: v.version,
    close: async () => {
      if (!clos) await Promise.race([call("session.disconnect").catch(() => {}), attend(3000)]);
      try {
        ws.close();
      } catch {}
    },
  };
}
