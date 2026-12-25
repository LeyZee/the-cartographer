// images.js - answers the server when someone (the AI, mostly) asks to see the map
import { poste } from "./table.js";
import { peintCarte } from "./parchemin.js";
import { couleursDe, dessine } from "./minicarte.js";
export function vueDemandee(R, T, V, avant, dem) {
  const L = Math.min(2400, dem.width || 1280),
    H = Math.min(1600, dem.height || 720),
    c = T.carte;
  if (dem.parchment) {
    const e = Math.min(L / c.LX, H / c.LZ),
      cv = document.createElement("canvas");
    cv.width = Math.round(c.LX * e);
    cv.height = Math.round(c.LZ * e);
    if (dem.minimap)
      cv.getContext("2d").putImageData(
        new ImageData(
          dessine(
            c,
            cv.width,
            cv.height,
            dem.minimap === "bare" ? {} : { couleurs: couleursDe(c, dem.minimap, T.factions?.() || []) },
          ),
          cv.width,
          cv.height,
        ),
        0,
        0,
      );
    else peintCarte(cv, c, { alertes: dem.warnings });
    return cv;
  }
  const o = {
      jeu: dem.play ? 1 : 0,
      relief: dem.contours ? 1 : 0,
      pente: dem.slopes ? 1 : 0,
      regions: dem.regions && c.regions.length ? 1 : 0,
      brume: dem.d + dem.h > 150 ? 0 : (dem.brume ?? 1),
      lumiere: dem.light,
      sansArbres: dem.trees === false,
      lignes: (dem.lines || []).map((l) => ({ P: l, large: 0.35, c: [1, 0.25, 0.1, 0.95] })),
    },
    une = (v, L) => {
      const cv = R.image(v, dem, L, H, o);
      if (dem.labels !== false) etiquettes(cv, R, v, dem);
      return cv;
    };
  if (!dem.compare) return une(V, L);
  const cv = document.createElement("canvas");
  cv.width = L * 2 + 12;
  cv.height = H;
  const x = cv.getContext("2d");
  x.fillStyle = "#e9d8b3";
  x.fillRect(0, 0, cv.width, H);
  x.drawImage(une(avant(), L), 0, 0);
  x.drawImage(une(V, L), L + 12, 0);
  x.font = "bold 30px Georgia";
  x.lineWidth = 6;
  for (const [t, X] of [
    ["Before", 18],
    ["Now", L + 30],
  ]) {
    x.strokeStyle = "#2a1608";
    x.strokeText(t, X, 42);
    x.fillStyle = "#f6ead0";
    x.fillText(t, X, 42);
  }
  return cv;
}
export function etiquettes(cv, R, v, dem) {
  const x = cv.getContext("2d"),
    c = v.carte;
  x.textAlign = "center";
  x.lineJoin = "round";
  const pris = [],
    pose = (n, X, Z, dy, f) => {
      const p = R.projette(v.cam, X, c.haut(X, Z) + dy, Z);
      if (!p || p[0] < 0 || p[0] > 1 || p[1] < 0 || p[1] > 1) return;
      x.font = f;
      const l = x.measureText(n).width / 2 + 5,
        a = p[0] * cv.width,
        b = p[1] * cv.height;
      if (pris.some((r) => a - l < r[2] && a + l > r[0] && b - 17 < r[3] && b + 5 > r[1])) return;
      pris.push([a - l, b - 17, a + l, b + 5]);
      x.lineWidth = 5;
      x.strokeStyle = "rgba(35,18,8,.85)";
      x.strokeText(n, p[0] * cv.width, p[1] * cv.height);
      x.fillStyle = "#fbf0d6";
      x.fillText(n, p[0] * cv.width, p[1] * cv.height);
    };
  if (dem.regions) {
    const P = new Map();
    for (const r of c.regions) {
      const v = r.province && c.villes.find((v) => v.nom === r.town || v.en === r.town);
      if (v) {
        const q = P.get(r.province) || [0, 0, 0];
        q[0] += v.x;
        q[1] += v.z;
        q[2]++;
        P.set(r.province, q);
      }
    }
    for (const [n, q] of P) pose(n.toUpperCase(), q[0] / q[2], q[1] / q[2], 0.6, "bold 19px Georgia");
  }
  for (const t of [...c.villes].sort((a, b) => (b.rang === "majeure") - (a.rang === "majeure")))
    pose(t.en, t.x, t.z, t.unique ? 6.6 : 3, "bold 18px Georgia");
  for (const l of c.lieux) pose(l.nom, l.x, l.z, 1.5, "italic 15px Georgia");
  if (dem.marks)
    for (const m of dem.marks) {
      const p = R.projette(v.cam, m.x, c.haut(m.x, m.z) + 0.3, m.z);
      if (p) {
        x.beginPath();
        x.arc(p[0] * cv.width, p[1] * cv.height, 11, 0, 7);
        x.fillStyle = "#8c1d18";
        x.fill();
        x.lineWidth = 2;
        x.strokeStyle = "#f6ead0";
        x.stroke();
        x.fillStyle = "#fff";
        x.font = "bold 13px Georgia";
        x.fillText(m.n, p[0] * cv.width, p[1] * cv.height + 5);
      }
    }
}
export async function repond(T, m, f) {
  try {
    const cv = f(m.dem),
      b = await new Promise((r) => cv.toBlob(r, "image/png"));
    await poste(T.nom, "reponse/" + m.id, b, "image/png");
  } catch (e) {
    console.error(e);
    await poste(T.nom, "reponse/" + m.id, new Blob([e.message]), "text/plain").catch(() => {});
  }
}
