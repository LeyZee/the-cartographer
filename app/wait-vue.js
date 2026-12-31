// wait-vue.js - a wait that says how long it takes : a ring that fills, and the time that is left. It never closes by itself, only the end of the work does that.
import { html } from "./elements.js";
import { dessin } from "./play-art.js";
export const plein = (t) => (t < 0.85 ? t : 0.85 + 0.13 * (1 - Math.exp(-(t - 0.85) * 1.6))),
  reste = (s) =>
    s < 5
      ? "A few seconds left."
      : s < 55
        ? `About ${Math.ceil(s / 10) * 10} s left.`
        : `About ${Math.max(1, Math.round(s / 60))} min left.`;
/** mot : what is being done ; s : how long it usually takes, in seconds */
export function attente(mot, s, image = "sablier") {
  const t0 = Date.now(),
    rond = html("i", { class: "anneau" }, dessin(image)),
    dit = html("small", {}),
    va = () => {
      const t = (Date.now() - t0) / 1000 / s;
      rond.style.setProperty("--part", plein(t));
      dit.textContent = t > 1.8 ? "A little longer than usual. It is still working." : reste(s * (1 - t));
    };
  va();
  const h = setInterval(() => (rond.isConnected ? va() : Date.now() - t0 > 3000 && clearInterval(h)), 500);
  return html("div", { class: "attente1", role: "status" }, rond, html("div", {}, html("p", {}, mot), dit));
}
/** the button that opens the folders of Windows, beside a field where one can also write. quoi : folder or picture */
export const parcourir = (champ, titre, apres = () => {}, quoi = "folder") =>
  /win/i.test(navigator.platform || "")
    ? html(
        "button",
        {
          class: "fin parcourt",
          type: "button",
          onclick: async (e) => {
            const b = e.currentTarget;
            b.disabled = true;
            try {
              const r = await fetch("/api/browse", {
                method: "POST",
                headers: { "x-cartographe": "1" },
                body: JSON.stringify({ title: titre, kind: quoi }),
              }).then((r) => r.json());
              if (r.path) {
                champ.value = r.path;
                champ.dispatchEvent(new Event("input", { bubbles: true }));
                apres(r.path);
              }
            } catch {
              champ.focus();
            }
            b.disabled = false;
          },
        },
        html("span", {}, "Browse\u2026"),
      )
    : null;
