// porte.js - the gestures of a region carried into a larger one cut from the same kingdom : the same work, on the same hexes of the kingdom.
const r3 = (v) => +v.toFixed(4),
  pt = (p, dx, dz) => [r3(p[0] + dx), r3(p[1] + dz), ...p.slice(2)];
/** how far the corner of a region moves when it is seen from another frame. Rows count from the north, z from the south */
export const ecart = (de, vers, UX, UZ) => [(de[0] - vers[0]) * UX, (vers[1] + vers[3] - de[1] - de[3]) * UZ];
/** is the frame b whole inside the frame a ? The columns must keep their parity : odd ones stand half a hex higher */
export const contient = (a, b) =>
  b[0] >= a[0] && b[1] >= a[1] && b[0] + b[2] <= a[0] + a[2] && b[1] + b[3] <= a[1] + a[3];
export const pareil = (a, b) => (a[0] - b[0]) % 2 === 0;
/** one gesture, moved. du : how far it was carried in all, so that what is rough in it stays the same. What it says of the land under it stays : the new terrain is compared with it */
export function decale(op, dx, dz) {
  const o = structuredClone(op);
  delete o.alert;
  o.du = [r3((op.du?.[0] || 0) + dx), r3((op.du?.[1] || 0) + dz)];
  for (const n of ["points", "old"]) if (Array.isArray(o[n])) o[n] = o[n].map((p) => pt(p, dx, dz));
  if (Number.isFinite(o.x) && Number.isFinite(o.z)) [o.x, o.z] = [r3(o.x + dx), r3(o.z + dz)];
  if (o.was?.o) o.was.o = o.was.o.map(([id, m, x, z]) => [id, m, r3(x + dx), r3(z + dz)]);
  return o;
}
