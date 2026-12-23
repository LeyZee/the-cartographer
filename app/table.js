// table.js - loads a map and keeps it in step with the server : what I draw shows at once, what others draw arrives in the server's order.
import { CALMES, Carte } from "./noyau.js";
import { regionsDe } from "./regions.js";
export const poste = (nom, a, b, type) =>
  fetch(`/api/carte/${nom}/${a}`, {
    method: "POST",
    headers: { "x-cartographe": "1", "content-type": type || "application/json" },
    body: type ? b : JSON.stringify(b || {}),
  })
    .catch(() => {
      throw Object.assign(Error("The map table does not answer"), { reseau: true });
    })
    .then(async (r) => {
      if (!r.ok) throw Object.assign(Error((await r.json()).error), { code: r.status });
      return r.headers.get("content-type").startsWith("application/json") ? r.json() : r.blob();
    });
export async function chargeBase(nom, dit = () => {}) {
  const F = {
      sc: ["scene.json"],
      relief: ["relief.bin", Float32Array],
      sols: ["sols.bin", Uint8Array],
      classes: ["classes.bin", Uint8Array],
      routes: ["routes.bin", Uint8Array],
      arbres: ["arbres.bin", Float32Array],
      sommets: ["sommets.bin", Uint8Array],
      indices: ["indices.bin", Uint32Array],
      textures: ["textures.bin", Uint8Array],
      teintes: ["teintes.bin", Uint8Array],
    },
    b = {};
  let n = 0;
  const N = Object.keys(F).length;
  await Promise.all(
    Object.entries(F).map(async ([k, [f, T]]) => {
      const r = await fetch(`/cartes/${nom}/base/${f}`);
      if (!r.ok) {
        if (k === "teintes") return dit(++n / N);
        throw Error("Missing file: " + f);
      }
      /* a map made before the three tints */ b[k] = T ? new T(await r.arrayBuffer()) : await r.json();
      dit(++n / N);
    }),
  );
  if (b.sc.roches)
    b.roches = await Promise.all(
      Array.from({ length: b.sc.roches * 2 }, async (_, i) =>
        createImageBitmap(await (await fetch(`/cartes/${nom}/base/roche-${i >> 1}-${"cn"[i & 1]}.png`)).blob(), {
          colorSpaceConversion: "none",
          premultiplyAlpha: "none",
        }),
      ),
    ).catch(() => null); /* the rock in full, colour and relief ; without it the mountains keep their plain colour */
  if (b.sc.ruban)
    b.ruban = await fetch(`/cartes/${nom}/base/ruban.png`)
      .then((r) => (r.ok ? r.blob() : null))
      .then((q) => q && createImageBitmap(q, { colorSpaceConversion: "none", premultiplyAlpha: "none" }))
      .catch(() => null); /* the roads as the game draws them ; without it the tool draws its own */
  if (b.sc.royaume)
    b.couleur = await createImageBitmap(await (await fetch(`/cartes/${nom}/base/couleur.png`)).blob(), {
      colorSpaceConversion: "none",
      premultiplyAlpha: "none",
    });
  {
    const r = await fetch(`/cartes/${nom}/base/regions.json`);
    if (r.ok) Object.assign(b, regionsDe(await r.json(), b.sc.hex));
  }
  return b;
}
export class Table {
  constructor(nom, b) {
    this.nom = nom;
    this.b = b;
    this.id = Math.random().toString(36).slice(2, 10);
    this.carte = new Carte(b.sc, b);
    this.attente = [];
    this.retenu = [];
    this.sorties = [];
    this.pousse = false;
    this.redo = 0;
    this.perdus = 0;
    this.plan = "cartographer-pending-" + nom;
    this.cle = this.plan + ":" + this.id;
    this.occupe = false;
    this.seq = 0;
    this.quand = {
      change() {},
      image() {},
      etat() {},
      erreur() {},
      ecrit() {},
      reload() {
        globalThis.location?.reload();
      },
    };
  }
  async rejoint() {
    const j = await fetch(`/api/carte/${this.nom}/journal`).then((r) => r.json());
    for (const op of j.ops) this.carte.applique(op);
    this.seq = j.seq;
    this.run = j.run;
    this.zones = j.zones || [];
    this.redo = j.redo;
    this.apart = j.aside || [];
    this.terrain = j.terrain;
    let enPlan = [],
      cles = [];
    try {
      cles = Object.keys(localStorage).filter((k) => k === this.plan || k.startsWith(this.plan + ":"));
    } catch {}
    for (const k of cles)
      try {
        enPlan.push(...(JSON.parse(localStorage.getItem(k)) || []));
      } catch {}
    enPlan = [...new Map(enPlan.map((o) => [o.id, o])).values()].sort((a, z) => (a.at || 0) - (z.at || 0));
    for (const op of enPlan)
      if (!j.ops.some((o) => o.id === op.id))
        try {
          this.carte.applique(structuredClone(op));
          this.attente.push(op);
          this.sorties.push({ op });
        } catch {
          this.perdus++;
        }
    this.avis = j.notice || null;
    this.reprises = this.attente.length;
    this.note();
    try {
      for (const k of cles) localStorage.removeItem(k);
    } catch {}
    this.flux = new EventSource(`/api/carte/${this.nom}/flux?client=${this.id}`);
    let vu = false;
    this.flux.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.type === "hello") {
        this.quand.etat(true);
        const n = this.carte.passe.length - this.attente.length,
          meme =
            m.run === this.run ? m.seq === this.seq : m.n === n && m.last === (this.carte.passe[n - 1]?.op.id || null);
        if (!meme) return this.quand.reload();
        this.run = m.run;
        this.seq = m.seq;
        this.redo = m.redo;
        vu = true;
        this.vide();
        return;
      }
      if (m.type === "unsaved" || m.type === "saved") return this.quand.ecrit(m);
      if (m.type === "reload") return this.quand.reload();
      if (m.type === "aside") {
        this.apart = m.aside;
        return this.quand.regle?.();
      }
      if (m.type === "settled") {
        const o = this.carte.passe.find((r) => r.op.id === m.id);
        if (o) delete o.op.alert;
        return this.quand.regle?.();
      }
      this.occupe && m.type !== "image" ? this.retenu.push(m) : this.recoit(m);
    };
    this.flux.onerror = () => this.quand.etat(false);
    await new Promise((r) => {
      this.flux.addEventListener("message", r, { once: true });
    });
  }
  /** while a stroke is under the pen, what comes from elsewhere waits */
  prend() {
    this.occupe = true;
  }
  rend() {
    this.occupe = false;
    const l = this.retenu;
    this.retenu = [];
    l.forEach((m) => this.recoit(m));
  }
  recoit(m) {
    if (m.type === "refused") return this.refuse(m.op, m.e);
    if (m.type === "image") return this.quand.image(m);
    if (m.type === "noted") {
      const o = this.carte.passe.find((q) => q.op.id === m.id)?.op;
      if (o) {
        if (m.note) o.note = m.note;
        else delete o.note;
      }
      return this.quand.change("note", o);
    }
    this.seq = m.seq;
    this.redo = m.redo;
    const c = this.carte;
    const i = m.type === "op" ? this.attente.findIndex((o) => o.id === m.op.id) : -1;
    if (i >= 0) {
      if (m.client === this.id || !i) {
        const o = c.passe.find((r) => r.op.id === m.op.id);
        if (o) Object.assign(o.op, { by: m.op.by, at: m.op.at });
        this.attente.splice(i, 1);
        this.note();
        return this.quand.change("mien", m.op);
      }
    }
    for (const _ of this.attente) c.annule();
    if (i >= 0) this.attente.splice(i, 1);
    if (m.type === "without") {
      c.futur = this.futur || [];
      const r = c.sans(m.id);
      if (!r) return this.quand.reload();
      m.op = r.op;
      this.futur = [...c.futur];
    } else if (m.type === "op") c.applique(m.op);
    else if (m.type === "replace") {
      if (!c.remplace(m.id, m.op)) return this.quand.reload();
      this.futur = [];
    } else if (m.type === "undo") {
      c.futur = this.futur || [];
      const o = c.annule();
      this.futur = [...c.futur];
      m.op = o;
    } else {
      c.futur = this.futur || [];
      m.op = c.futur.at(-1)?.op.id === m.op.id ? c.refait() : (c.applique(m.op), m.op);
      this.futur = [...c.futur];
    }
    if (m.type === "op") this.futur = [];
    const f = c.futur;
    this.attente = this.attente.filter((o) => {
      try {
        c.applique(structuredClone(o));
        return true;
      } catch {
        return false;
      }
    });
    if (!this.attente.length) c.futur = f;
    this.note();
    this.quand.change(m.type, m.op);
  }
  neuf(op) {
    return {
      ...op,
      id: "g" + Math.random().toString(36).slice(2, 11),
      by: "you",
      at: Date.now(),
      ...(CALMES.has(op.op) ? { calm: true } : {}),
    };
  }
  /** a stroke drawn live is already on the map, dab by dab : the others play the same list and end up the same */
  scelle(op) {
    const c = this.carte;
    c.ferme();
    if (!op.points.length) {
      c.annule();
      c.futur = this.futur || [];
      return;
    }
    this.depose(structuredClone(op));
  }
  /** a whole gesture at once */
  fait(op) {
    op = this.neuf(op);
    this.carte.applique(structuredClone(op));
    return this.depose(op);
  }
  depose(op) {
    this.futur = [];
    this.attente.push(op);
    this.note();
    this.sorties.push({ op });
    this.vide();
    this.quand.change("fait", op);
    return op;
  }
  /** what the server has not confirmed yet is also kept on this computer : a crash on either side loses nothing */
  note() {
    try {
      this.attente.length
        ? localStorage.setItem(this.cle, JSON.stringify(this.attente))
        : localStorage.removeItem(this.cle);
    } catch {}
  }
  /** one message after the other, in the order they were made ; while the server is away, they wait */
  async vide() {
    if (this.pousse) return;
    this.pousse = true;
    while (this.sorties.length) {
      const s = this.sorties[0];
      try {
        const r = await poste(this.nom, s.op ? "op" : s.a, s.op ? { op: s.op, by: "you", client: this.id } : s.b);
        this.sorties.shift();
        if (s.op && r?.touches) this.quand.touche?.(r.touches);
        s.bon?.(r);
      } catch (e) {
        if (e.reseau) {
          this.quand.etat(false);
          await new Promise((r) => setTimeout(r, 900));
          continue;
        }
        this.sorties.shift();
        if (!s.op) s.non(e);
        else if (!/already on the map/.test(e.message)) this.refuse(s.op, e);
      }
    }
    this.pousse = false;
  }
  demande(a, b) {
    return new Promise((bon, non) => {
      this.sorties.push({ a, b, bon, non });
      this.vide();
    });
  }
  refuse(op, e) {
    if (this.occupe) return void this.retenu.push({ type: "refused", op, e });
    const i = this.attente.indexOf(op);
    if (i >= 0) {
      const s = this.attente.slice(i + 1);
      for (let k = 0; k < s.length + 1; k++) this.carte.annule();
      this.attente = s;
      for (const o of s) this.carte.applique(structuredClone(o));
      this.note();
      this.quand.change("retire", op);
    }
    this.quand.erreur(e.message);
  }
  rid() {
    return this.id + "-" + (this.nr = (this.nr || 0) + 1);
  }
  annule(n = 1) {
    return this.demande("annuler", { n, by: "you", rid: this.rid() });
  }
  refait(n = 1) {
    return this.demande("refaire", { n, rid: this.rid() });
  }
  enleve(id) {
    return this.demande("enlever", { id, rid: this.rid() });
  }
  annote(id, note) {
    return this.demande("noter", { id, note });
  }
  regle(id, how) {
    return this.demande("regler", { id, how });
  }
}
