// elements.js - the small words every sheet is written with
import { sceau } from "./icones.js";
export const html = (t, a = {}, ...f) => {
  const e = document.createElement(t);
  for (const k in a)
    k.startsWith("on")
      ? (e[k] = a[k])
      : k === "class"
        ? (e.className = a[k])
        : k.startsWith("aria-")
          ? e.setAttribute(k, String(a[k] ?? ""))
          : a[k] === true
            ? e.setAttribute(k, "")
            : a[k] != null && a[k] !== false && e.setAttribute(k, a[k]);
  e.append(...f.flat().filter((x) => x != null));
  if (a.onclick && !["button", "a", "input"].includes(t)) {
    e.tabIndex = 0;
    e.setAttribute("role", "button");
    e.onkeydown = (q) => {
      if (q.key === "Enter" && q.target === e) {
        q.stopPropagation();
        e.onclick(q);
      }
    };
  }
  return e;
};
/** what the window remembers of this person, from one map to the next */
export const garde = (k, v) => {
  try {
    return v === undefined ? localStorage.getItem("cartographer-" + k) : localStorage.setItem("cartographer-" + k, v);
  } catch {
    return null;
  }
};
/** the wax stamped on what is chosen */
export const cachet = () => html("i", { class: "cachet", "aria-hidden": "true" }, sceau("valide"));
