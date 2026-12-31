// shields.mjs - draws the fourteen shields of app/shields. Run it again after a change: node tools/shields.mjs
// They were drawn for this tool, with simple charges that recall each dukedom. They are not the arms printed in any book.
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const INK = "#2b1a10";
const [AZURE, GULES, SABLE, VERT, OR, ARGENT, PURPLE] = [
  "#2f4f8f",
  "#a3281f",
  "#2a2426",
  "#3d6a3a",
  "#dcaa3e",
  "#f1e9d6",
  "#5f3a6b",
];
const SHAPE = "M4 4H60V36C60 54 48 65 32 71 16 65 4 54 4 36Z";

const fill = (d, colour, more = "") => `<path d="${d}" fill="${colour}" ${more}/>`;
const drawn = (d, colour, width = 1.6) =>
  fill(d, colour, `stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"`);
const line = (d, colour, width) =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${width + 2.6}" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const at = (x, y, size, drawing) => `<g transform="translate(${x} ${y}) scale(${size})">${drawing}</g>`;

// ---- the fields
const halves = (a, b) => fill("M0 0H32V74H0Z", a) + fill("M32 0H64V74H32Z", b);
const quarters = (a, b) => halves(a, b) + fill("M0 35H32V74H0Z", b) + fill("M32 35H64V74H32Z", a);
const top = (a, b) => fill("M0 0H64V74H0Z", a) + fill("M0 0H64V22H0Z", b);
const bend = (a, b) => fill("M0 0H64V74H0Z", a) + fill("M0 0H14L64 50V74H60L0 14Z", b);
const waves = (y, colour) => {
  let d = `M0 ${y}`;
  for (let x = 0; x < 64; x += 16) d += "q4-5 8 0t8 0";
  return fill(`${d}V74H0Z`, colour);
};

// ---- the charges, drawn around 0, 0
const lily = (colour) =>
  drawn("M0-17C6-10 6-3 2.600 3H-2.600C-6-3-6-10 0-17Z", colour) +
  drawn(
    "M3.500 3C5-6 15-9 16-1 16 4 11 5 10 1 8 1 7 3 6.500 5H3.500ZM-3.500 3C-5-6-15-9-16-1-16 4-11 5-10 1-8 1-7 3-6.500 5H-3.500Z",
    colour,
  ) +
  drawn("M-8 4.500H8V8H-8Z", colour) +
  drawn("M-2.500 8H2.500L5 15 0 18-5 15Z", colour);
const crown = drawn("M-17 10L-20-7-10 0 0-13 10 0 20-7 17 10Z", OR) + drawn("M-17 10H17V15H-17Z", GULES);
const sword =
  drawn("M-2.400-24L0-28 2.400-24V8H-2.400Z", ARGENT) +
  drawn("M-10 8H10V12H-10Z", OR) +
  drawn("M-1.800 12H1.800V20H-1.800Z", GULES);
const tower =
  drawn("M-12 18V-8H-15V-19H-9V-14H-3.500V-19H3.500V-14H9V-19H15V-8H12V18Z", ARGENT) +
  fill("M-4 18V7a4 4 0 018 0V18Z", INK) +
  fill("M-1.500-6h3V1h-3z", INK);
const oak =
  drawn("M-3 20L-2 4H2L3 20Z", "#7a5230") +
  drawn("M0-20C8-22 14-15 11-9 18-7 17 3 9 4 5 8-5 8-9 4-17 3-18-7-11-9-14-15-8-22 0-20Z", VERT);
const trident =
  drawn("M-1.800-20H1.800V22H-1.800Z", OR) +
  drawn("M-15-16L-11-21-8-15-10-14C-9-6-6-3 0-3S9-6 10-14L8-15 11-21 15-16 13-15C12-3 8 2 0 2S-12-3-13-15Z", OR) +
  drawn("M0-28L4-20H-4Z", OR);
const eel =
  line("M-13 17C-18 4 13 8 10-3 8-10-12-5-10-14-8-20 4-20 10-17", ARGENT, 5) +
  fill("M7.500-19a1.500 1.500 0 11.010 0z", INK);
const grail =
  drawn("M-13-16H13C13-4 8 2 3 3V11L9 16V19H-9V16L-3 11V3C-8 2-13-4-13-16Z", OR) +
  fill("M-9-12H9C8-9 7-8 6-7H-6C-7-8-8-9-9-12Z", GULES);
const wing =
  drawn(
    "M-14 14C-16-6-4-19 16-20 14-14 11-11 7-9 12-9 13-9 15-10 12-4 8-1 4 0 8 1 9 1 12 0 8 7 2 8-3 7-4 12-8 15-14 14Z",
    ARGENT,
  ) + `<path d="M-11 11C-9-2 0-10 9-15M-8 9C-3 2 3-3 9-6" fill="none" stroke="${INK}" stroke-width="1.200"/>`;
const heart = drawn("M0 17C-20 2-18-14-9-15-4-15.500-1-12 0-8 1-12 4-15.500 9-15 18-14 20 2 0 17Z", GULES);
const peaks =
  drawn("M-32 24L-15-8-6 6 5-16 32 24V44H-32Z", "#8d8478") +
  drawn("M5-16L-1-4 4-7 8-2 13-4ZM-15-8L-20 1-15-1-11 3-9.500 1Z", ARGENT, 1.2);
const flame =
  drawn("M0-21C3-11 14-8 13 6 12 16 6 19 0 19S-12 16-13 6C-13 0-10-3-8-7-7-3-5-2-3-2-6-9-3-15 0-21Z", OR) +
  drawn("M0-2C2 4 6 5 6 10 6 15 3 17 0 17S-6 15-6 10C-6 6-2 4 0-2Z", GULES, 1.2);
const star = drawn(
  "M0-11L2.800-3.600 10.500-3.400 4.400 1.400 6.500 8.900 0 4.500-6.500 8.900-4.400 1.400-10.500-3.400-2.800-3.600Z",
  OR,
);

const SHIELDS = {
  couronne: halves(AZURE, GULES) + at(32, 34, 0.98, crown),
  languille: top(AZURE, ARGENT) + waves(56, "#7fa3c4") + at(32, 40, 0.92, eel),
  lyonesse: bend(GULES, OR) + at(44, 21, 0.85, star) + at(19, 45, 0.85, star),
  artois: halves(ARGENT, OR) + at(32, 36, 1.05, oak),
  gisoreux: quarters(GULES, AZURE) + at(32, 36, 1, tower),
  bordeleaux: top(PURPLE, PURPLE) + waves(54, AZURE) + at(32, 37, 0.92, trident),
  bastonne: halves(SABLE, GULES) + at(32, 36, 1.12, flame),
  montfort: top(AZURE, AZURE) + at(32, 42, 1, peaks) + at(48, 16, 0.62, star),
  parravon: bend(AZURE, "#8fb0cf") + at(32, 35, 1.12, wing),
  quenelles: quarters(VERT, ARGENT) + at(32, 36, 1.12, lily(OR)),
  aquitaine: halves(OR, AZURE) + at(32, 35, 1.05, grail.replaceAll(OR, ARGENT)),
  brionne: quarters(ARGENT, OR) + at(32, 35, 1.05, heart),
  carcassonne: bend(ARGENT, GULES) + at(32, 40, 1.05, sword),
  mousillon: top(SABLE, SABLE) + at(32, 36, 1.15, `<g transform="rotate(180)">${lily("#8b8a86")}</g>`),
};

const folder = new URL("../app/shields/", import.meta.url);
await mkdir(folder, { recursive: true });
for (const [name, drawing] of Object.entries(SHIELDS)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 74" width="64" height="74">
<clipPath id="c"><path d="${SHAPE}"/></clipPath>
<g clip-path="url(#c)">${drawing}<path d="M4 4H22C14 24 14 46 24 68L4 60Z" fill="#fff" fill-opacity=".1"/></g>
<path d="${SHAPE}" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
<path d="${SHAPE}" fill="none" stroke="${OR}" stroke-width="2.2" stroke-linejoin="round"/>
</svg>
`;
  await writeFile(new URL(`${name}.svg`, folder), svg);
}
console.log(`${Object.keys(SHIELDS).length} shields in ${fileURLToPath(folder)}`);
