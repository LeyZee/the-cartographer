// ouverture.js - the first turn on one sheet : who plays, from which capital, with which lord, and what is still missing.
const pareil = (a, b) => !!a && !!b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

/** regions : as /regions gives them ; towns [{ nom, en, x, z, sans }] ; armies [{ nom, faction, x, z, kind }] ; factions : those of the game [{ key, name, start }] */
export function ouverture({ regions, towns, armies, factions = [] }) {
  const L = [],
    connue = (n) =>
      factions.find((f) => f.key === n) ||
      factions.find((f) => pareil(f.name, n) && f.start) ||
      factions.find((f) => pareil(f.name, n)),
    terres = regions.filter((r) => !r.sea && !r.void);
  const chez = (n, cle) => {
    if (!n && !cle) return null;
    const f = connue(cle) || connue(n),
      k =
        f?.key ||
        String(n || cle)
          .trim()
          .toLowerCase();
    let q = L.find((q) => q.k === k);
    if (!q)
      L.push(
        (q = {
          k,
          name: f?.name || n || cle,
          key: f?.key || null,
          start: f ? !!f.start : null,
          capital: null,
          regions: [],
          lords: [],
          later: [],
          missing: [],
        }),
      );
    return q;
  };
  const ville = (r) =>
      towns.find((t) => r.town && (t.nom === r.town || t.en === r.town)) ||
      towns.find((t) => pareil(t.en, r.name) || pareil(t.nom, r.name)),
    libres = [];
  for (const r of terres) {
    const t = ville(r),
      e = {
        name: r.name,
        province: r.province || null,
        leads: !!r.capital,
        major: t?.rang === "majeure",
        at: t ? [t.x, t.z] : null,
      },
      q = chez(r.owner, r.faction);
    q ? q.regions.push(e) : libres.push(e);
  }
  for (const a of armies || []) {
    const q = chez(a.faction, null);
    if (q) q[a.kind === "invasion" ? "later" : "lords"].push({ name: a.nom, at: [a.x, a.z], played: !!a.jouable });
  }
  for (const q of L) {
    const note = (e) => (e.major ? 4 : 0) + (e.leads ? 2 : 0),
      S = [...q.regions].filter((e) => e.at).sort((a, b) => note(b) - note(a));
    q.capital = S[0]?.name || null;
    if (terres.length && !q.regions.length && !q.later.length)
      q.missing.push("holds no town: it is left out of the game");
    if (q.regions.length && !q.lords.length) q.missing.push("no lord placed: the game puts its own near the capital");
    if (q.key && !q.start) q.missing.push("the game has no start screen for it: it cannot be the one you play");
    if (!q.key) q.missing.push("not a faction of the game: a faction of the same people plays it in a trial");
    if (S[0])
      for (const l of q.lords) l.away = Math.min(...S.map((e) => Math.hypot(e.at[0] - l.at[0], e.at[1] - l.at[1])));
  }
  L.sort((a, b) => b.regions.length - a.regions.length || a.name.localeCompare(b.name));
  const provinces = new Map();
  for (const r of terres)
    if (r.province) (provinces.get(r.province) || provinces.set(r.province, []).get(r.province)).push(r);
  const map = terres.length ? [] : ["No region is drawn yet: share the land first, then say who holds what"];
  const sans = towns.filter((t) => !t.sans && !terres.some((r) => ville(r) === t)).map((t) => t.en || t.nom);
  if (terres.length && sans.length) map.push(`Towns without a region: ${sans.join(", ")}`);
  if (terres.some((r) => !r.province))
    map.push(
      `Regions without a province: ${terres
        .filter((r) => !r.province)
        .map((r) => r.name)
        .join(", ")}`,
    );
  for (const [p, l] of provinces)
    if (l.length > 4) map.push(`${p} holds ${l.length} regions: the provinces of the game hold four at most`);
  for (const a of armies || []) if (!a.faction) map.push(`${a.nom} serves nobody: give this army a faction`);
  return { factions: L.map(({ k, ...q }) => q), ruins: libres.map((r) => r.name), map };
}
