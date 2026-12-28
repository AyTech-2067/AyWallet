// Trägt die App-Version (aus version.json) in die PC-Version ein.
import { readFileSync, writeFileSync } from "node:fs";
import { VER, verName } from "./version.mjs";
const v = verName(VER);
for (const f of ["desktop/tauri.conf.json"]) { const j = JSON.parse(readFileSync(f, "utf8")); j.version = v; writeFileSync(f, JSON.stringify(j, null, 2) + "\n"); }
const c = readFileSync("desktop/Cargo.toml", "utf8").replace(/^version = ".*"$/m, `version = "${v}"`);
writeFileSync("desktop/Cargo.toml", c);
console.log("PC-Version " + v);
