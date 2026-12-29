// Zeichnet das AyWallet-Logo (Gegenstück zur AySafe-Stahlmappe) und alle Symbolgrößen. Aufruf: npm i --no-save @fontsource/montserrat && node design/logo.mjs
import { chromium } from "playwright"; import { readFileSync, mkdirSync } from "node:fs";
const f = (w) => readFileSync(`node_modules/@fontsource/montserrat/files/montserrat-latin-${w}-normal.woff2`).toString("base64");
const css = `<style>@font-face{font-family:M;font-weight:700;src:url(data:font/woff2;base64,${f(700)})}@font-face{font-family:M;font-weight:400;src:url(data:font/woff2;base64,${f(400)})}*{margin:0}svg{display:block}</style>`;
const svg = (vb, small) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">
<defs>
<linearGradient id="st" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="#a9a9ac"/><stop offset=".28" stop-color="#9b9b9f"/><stop offset=".55" stop-color="#a7a7aa"/><stop offset=".78" stop-color="#cfcfd2"/><stop offset="1" stop-color="#97979b"/></linearGradient>
<linearGradient id="bk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8f9094"/><stop offset=".5" stop-color="#b3b3b7"/><stop offset="1" stop-color="#85868a"/></linearGradient>
<linearGradient id="sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".12" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>
<linearGradient id="ed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#77787c"/><stop offset=".6" stop-color="#f2f2f4"/><stop offset="1" stop-color="#55565a"/></linearGradient>
<linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9d6ec"/><stop offset=".45" stop-color="#86b0d2"/><stop offset="1" stop-color="#5b8ab0"/></linearGradient>
<radialGradient id="kn" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#e4f2fc"/><stop offset=".45" stop-color="#8fb9da"/><stop offset="1" stop-color="#44729a"/></radialGradient>
<filter id="br" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".006 .55" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .9 0 0 0 -.36"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="ds" x="-.1" y="-.2" width="1.2" height="1.5"><feDropShadow dx="0" dy="5" stdDeviation="7" flood-color="#000" flood-opacity=".45"/></filter>
<clipPath id="gc"><rect x="604" y="22" width="372" height="260" rx="34"/></clipPath>
</defs>
<path d="M34 150Q34 96 88 96H1000Q1066 96 1066 162V420H34Z" fill="url(#bk)" stroke="url(#ed)" stroke-width="6"/>
<g filter="url(#ds)"><rect x="128" y="66" width="560" height="260" rx="26" fill="#f1f2f4" stroke="#c9cbd0" stroke-width="4"/></g>
<g filter="url(#ds)"><rect x="604" y="22" width="372" height="260" rx="34" fill="url(#gl)" stroke="#d5e8f6" stroke-width="5"/></g>
<g clip-path="url(#gc)"><path d="M820 0H1000V60L880 300H690Z" fill="#fff" opacity=".22"/><rect x="604" y="62" width="372" height="20" fill="#41698a" opacity=".3"/></g>
<g filter="url(#ds)"><rect x="24" y="156" width="1072" height="656" rx="64" fill="url(#st)"/></g>
<rect x="24" y="156" width="1072" height="656" rx="64" fill="#333" filter="url(#br)" opacity=".24"/>
<rect x="24" y="156" width="1072" height="656" rx="64" fill="url(#sh)"/>
<rect x="27" y="159" width="1066" height="650" rx="61" fill="none" stroke="url(#ed)" stroke-width="7"/>
${small ? "" : `<rect x="50" y="182" width="1020" height="604" rx="42" fill="none" stroke="#3a3c40" stroke-width="3.5" stroke-dasharray="20 13" opacity=".5"/>`}
<g filter="url(#ds)"><path d="M1096 ${small ? 372 : 392}H${small ? 850 : 916}a${small ? 112 : 92} ${small ? 112 : 92} 0 0 0 0 ${small ? 224 : 184}H1096Z" fill="url(#st)" stroke="url(#ed)" stroke-width="6"/></g>
<circle cx="${small ? 862 : 926}" cy="484" r="${small ? 62 : 44}" fill="url(#kn)" stroke="#f4f7f9" stroke-width="7"/>
<g font-family="M" fill="#2f3335">${small ? `<text x="92" y="570" font-weight="700" font-size="260" letter-spacing="-8">AY</text>` : `<text x="92" y="500" font-weight="700" font-size="128" letter-spacing="-1" textLength="700" lengthAdjust="spacingAndGlyphs">AYWALLET</text><text x="95" y="572" font-size="54">Powered by Aytech.net</text>`}</g></svg>`;
const exe = process.env.CHROME, b = await chromium.launch(exe ? { executablePath: exe } : {}), p = await b.newPage();
const shot = async (vb, w, h, path, small = false, bg = "") => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`${css}<div style="width:${w}px;height:${h}px;${bg}">${svg(vb, small).replace("<svg ", `<svg width="${w}" height="${h}" `)}</div>`); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path, omitBackground: true }); };
const sq = (m) => `${-m} ${420 - 560 - m} ${1120 + 2 * m} ${1120 + 2 * m}`; // Quadrat um das Logo, m = Rand
await shot("0 0 1120 842", 560, 421, "src/logo.png"); await shot(sq(0), 1024, 1024, "/tmp/aywallet-icon.png");
for (const s of [16, 24, 32, 48]) await shot(sq(0), s, s, `/tmp/aywallet-${s}.png`, true);
// Rand 486: auch die Ecken der Brieftasche liegen im sicheren Kreis (66 von 108 dp), keine Handy-Form schneidet sie ab
const dark = "background:linear-gradient(#22292d,#0b0f11);";
for (const [d, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  const o = `android/app/src/main/res/mipmap-${d}`; mkdirSync(o, { recursive: true }); await shot(sq(486), 108 * k, 108 * k, `${o}/ic_launcher_foreground.png`);
  await p.setContent(`<style>*{margin:0}</style><div style="width:${108 * k}px;height:${108 * k}px;${dark}"></div>`); await p.screenshot({ path: `${o}/ic_launcher_background.png` });
}
await b.close();
