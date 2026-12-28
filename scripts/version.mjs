// Versionen von AYTECH.NET: drei Stellen, je höchstens 999 (version.json).
//   1.0.1 = Fehlerkorrektur, 1.1.0 = neue Funktion, 2.0.0 = großer Umbau, 1.0.0 = erste fertige Version.
//   Eine Nummer für alle Plattformen; Dateiname: App_Version_Plattform. D.Ver. = Build-Zeit (Europe/Berlin).
// Aufruf: node scripts/version.mjs          -> gibt VER_NAME, VER_CODE, DVER aus (für $GITHUB_ENV)
//         node scripts/version.mjs --bump   -> neue Funktion (zweite Stelle), --fix -> Korrektur (dritte Stelle)
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const FILE = new URL("../version.json", import.meta.url);
const parts = JSON.parse(readFileSync(FILE, "utf8")).version.split(".").map(Number);
if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 999)) throw new Error("version.json: drei Stellen von 0 bis 999 erwartet");
if (process.argv.includes("--bump")) { parts[1] += 1; parts[2] = 0; }
if (process.argv.includes("--fix")) parts[2] += 1;
if (process.argv.includes("--bump") || process.argv.includes("--fix")) writeFileSync(FILE, JSON.stringify({ version: parts.join(".") }) + "\n");
/** Fortlaufende Zahl für Android: 1.2.3 -> 1002003. So zählt 1.1.0 als neuer als 1.0.10. */
export const VER = parts[0] * 1e6 + parts[1] * 1000 + parts[2];
export function verName(n) { return [Math.floor(n / 1e6), Math.floor(n / 1000) % 1000, n % 1000].join("."); }
export function dVer(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}.${p.month}.${p.day}.${p.hour}.${p.minute}.${p.second}`;
}
// pathToFileURL: auch unter Windows (file:///D:/...) richtig erkannt
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`VER_CODE=${VER}\nVER_NAME=${verName(VER)}\nDVER=${process.env.DVER || dVer()}`);
}
