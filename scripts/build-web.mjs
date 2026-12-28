import { mkdirSync, copyFileSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { buildSync } from "esbuild";
import { VER, verName, dVer } from "./version.mjs";
rmSync("www", { recursive: true, force: true }); mkdirSync("www", { recursive: true });
buildSync({ entryPoints: ["src/app.js"], bundle: true, format: "iife", minify: true, target: "es2020", outfile: "www/app.js", legalComments: "inline", logLevel: "warning",
  define: { __VER__: JSON.stringify(verName(VER)), __DVER__: JSON.stringify(process.env.DVER || dVer()) } });
for (const f of ["index.html", "app.css", "logo.svg"]) copyFileSync("src/" + f, "www/" + f);
console.log("www/ gebaut, Ver. " + verName(VER));
