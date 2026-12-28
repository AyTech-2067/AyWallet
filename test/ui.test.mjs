// Oberfläche mit vorgetäuschten Quellen (kein echtes Netz). Nur öffentliche Beispielnummern.
import { createServer } from "node:http"; import { readFileSync, existsSync, mkdirSync } from "node:fs"; import assert from "node:assert/strict"; import { chromium } from "playwright";
const srv = createServer((q, r) => { const f = "www" + (q.url === "/" ? "/index.html" : q.url); if (!existsSync(f)) { r.writeHead(404); return r.end(); } r.setHeader("content-type", f.endsWith("html") ? "text/html" : f.endsWith("js") ? "text/javascript" : f.endsWith("css") ? "text/css" : "image/png"); r.end(readFileSync(f)); }).listen(0);
const exe = process.env.CHROME || (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
const br = await chromium.launch(exe ? { executablePath: exe } : {}), cx = await br.newContext({ viewport: { width: 412, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
const pg = await cx.newPage(); pg.setDefaultTimeout(6000); const errs = [], hosts = new Set(); pg.on("pageerror", (e) => errs.push(e.message)); let down = false;
await pg.clock.install({ time: new Date("2026-12-28T10:00:00") });
const B = "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4", E = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed", N = "4111111111111111", IB = "DE89370400440532013000", PIN = "274915", PIN2 = "803162";
await cx.route(/^https:/, (rt) => {
  const u = rt.request().url(); hosts.add(new URL(u).host); if (down) return rt.abort(); const J = (x) => rt.fulfill({ json: x, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
  if (u.includes("exchange-rates")) return J({ data: { rates: { EUR: u.endsWith("BTC") ? "50000" : "2000", TRY: u.endsWith("BTC") ? "2500000" : "100000" } } });
  if (u.endsWith("/txs")) return J([{ txid: "t1", status: { confirmed: true, block_time: 1766900000 }, vin: [], vout: [{ scriptpubkey_address: B, value: 2500000 }] }]);
  if (u.includes("/address/")) return J({ chain_stats: { funded_txo_sum: 2500000, spent_txo_sum: 0 }, mempool_stats: { funded_txo_sum: 0, spent_txo_sum: 0 } });
  if (u.includes("getAddressTransactions")) return J([]);
  return J({ result: "0x14d1120d7b160000" }); // 1,5 ETH
});
mkdirSync("test/shots", { recursive: true });
const shot = (n, full = false) => pg.screenshot({ path: `test/shots/${n}.png`, fullPage: full }), T = () => pg.textContent("#app"), click = (a) => pg.click(`[data-a=${a}]`), see = (t) => pg.waitForSelector(`text=${t}`), cat = (k) => pg.click(`nav [data-k=${k}]`);
const type = async (p) => { for (const c of p) await pg.keyboard.press(c); }, clip = () => pg.evaluate(() => navigator.clipboard.readText());
/** Alles, was im Browser liegt: verschlüsselter Speicher, localStorage, Verlauf */
const stored = () => pg.evaluate(async () => { const d = await new Promise((r) => { const q = indexedDB.open("aywallet"); q.onsuccess = () => r(q.result); }); const g = (m) => new Promise((r) => { const q = d.transaction("kv").objectStore("kv")[m](); q.onsuccess = () => r(q.result); }); const o = JSON.stringify([await g("getAllKeys"), await g("getAll"), { ...localStorage }, history.state]); d.close(); return o; });
const fill = async (o) => { for (const k in o) await (k === "kind" || k === "code" ? pg.selectOption("#f_" + k, o[k]) : pg.fill("#f_" + k, o[k])); };
const add = async (k, o) => { await cat("all"); await click("new"); await pg.click(`[data-a=add][data-k=${k}]`); await fill(o); await click("save"); };

// 0.1.0 hatte die Adressen offen im localStorage, dazu eine eigene Bitcoin-Quelle
await pg.goto(`http://localhost:${srv.address().port}/`); await see("PIN festlegen"); await shot("01-pin-festlegen");
await pg.evaluate(([B, E]) => localStorage.setItem("aywallet.v1", JSON.stringify({ list: [{ coin: "BTC", addr: B, name: "Hardware <b>Wallet</b>" }, { coin: "ETH", addr: E, name: "Ethereum Handy" }], cur: "EUR", own: { btc: "https://mein.knoten/api" }, bal: {}, rate: null })), [B, E]);
await type("111111"); await see("zu leicht"); await type(PIN); await see("PIN wiederholen"); await type("274916"); await see("verschieden"); await type(PIN + PIN); await see("3.000,00");
// Übernahme: Liste im Tresor, nichts mehr offen, eigene Quelle nicht still ersetzt
let raw = await stored(); assert.ok(!raw.includes(B) && !raw.includes("Ethereum") && !raw.includes("aywallet.v1")); assert.ok(!hosts.has("mempool.space"));
await cat("coin"); await see("Bitcoin pausiert"); await click("unhold"); await see("4.250,00"); assert.ok((await T()).includes("Hardware <b>Wallet</b>")); await shot("02-krypto");
await pg.click("[data-a=coin] >> nth=0"); await see("Eingang"); await shot("03-krypto-detail"); await click("copy"); assert.equal(await clip(), B); await click("back");
down = true; await click("sync"); await see("Nicht aktuell"); assert.match(await T(), /4\.250,00/); down = false;
// Seed-Wörter und Tippfehler
const seed = "abandon ".repeat(11) + "about";
await click("new"); await pg.fill("#fA", seed); await click("savecoin"); await see("Halt!"); assert.equal(await pg.inputValue("#fA"), ""); await pg.fill("#fA", B.slice(0, -1) + "5"); await click("savecoin"); await see("Tippfehler"); await click("back");
await add("loy", { title: "Laden", num: "1", note: "Merken: " + seed }); await see("Halt!"); await shot("04-halt"); assert.equal(await pg.inputValue("#f_note"), ""); await click("back"); assert.ok(!(await stored()).includes("abandon"));
// Bankkarte
await add("card", { title: "Musterbank", kind: "Kreditkarte", holder: "Erika Mustermann", num: "4111 1111 1111 1112", exp: "01/27", cvv: "987", pin: "5432", iban: IB, bic: "COBADEFFXXX", note: "Nur ein <i>Beispiel</i>" });
await see("Tippfehler"); await shot("05-karte-eingeben", true); await pg.fill("#f_num", N); await click("save"); await see("Bald fällig"); assert.match(await T(), /Läuft in 34 Tagen ab/);
await cat("card"); await shot("06-bankkarten"); assert.ok(!(await pg.innerHTML("#app")).includes(N)); await click("open"); await see("Nur ein <i>Beispiel</i>");
let html = await pg.innerHTML("#app"); for (const x of [N, "4111 1111", "987", "5432", "DE89"]) assert.ok(!html.includes(x), "verdeckt: " + x); await shot("07-karte-verdeckt");
await pg.click("[data-a=eye][data-k=cvv]"); html = await T(); assert.ok(html.includes("987") && !html.includes("5432")); await click("eyeall"); html = await T(); assert.ok(html.includes("5432") && html.includes("4111 1111 1111 1111") && html.includes("DE89 3704")); await shot("08-karte-offen");
await pg.click("[data-a=copyf][data-k=num]"); await see("geleert"); assert.equal(await clip(), N); await pg.clock.runFor(31000); await pg.waitForFunction(async () => (await navigator.clipboard.readText()) === "");
await click("back"); await click("open"); assert.ok(!(await T()).includes("5432"), "nach Zurück wieder verdeckt"); await click("fav");
// Ausweise, Kundenkarten
await add("id", { kind: "Reisepass", holder: "Erika Mustermann", num: "C01X00T47", issued: "2017-04-01", exp: "2027-04-01" }); await see("Läuft in 94 Tagen ab");
await add("id", { kind: "Fahrzeugschein", plate: "MU-ST 123", fin: "WVWZZZ1JZXW000001", exp: "2026-12-01" }); await see("überfällig");
await add("loy", { title: "Supermarkt", num: "4006381333931", code: "EAN-8" }); await see("passt nicht zum"); await pg.selectOption("#f_code", "Barcode (automatisch)"); await click("save"); await see("Supermarkt");
await add("loy", { title: "Bäckerei", num: "KUNDE-äöü-42", code: "QR-Code" }); await see("Bald fällig"); await shot("09-alles", true);
await cat("loy"); await pg.click("text=Supermarkt"); await pg.waitForSelector("#code svg rect"); await shot("10-barcode"); await click("back"); await pg.click("text=Bäckerei"); await pg.waitForSelector("#code.sq svg"); await shot("11-qr");
await click("edit"); await pg.fill("#f_title", "Bäckerei Neu"); await click("save"); await see("Bäckerei Neu"); await cat("all");
// Suche und Favoriten
const rows = () => pg.$$eval("#list .row strong:first-child", (l) => l.map((x) => x.textContent)), find = async (t) => { await pg.fill("#q", t); return rows(); };
assert.deepEqual(await find("1111 1111"), ["Musterbank"]); assert.deepEqual(await find("mustermann reise"), ["Reisepass"]); assert.deepEqual(await find("backerei"), ["Bäckerei Neu"]); assert.ok((await find("ethereum"))[0] === "Ethereum Handy");
for (const x of ["987", "5432"]) assert.deepEqual(await find(x), [], "CVV/PIN nicht durchsuchbar"); await find(""); await click("favs"); assert.deepEqual(await rows(), ["Musterbank"]); await click("favs");
// Einstellungen
await click("set"); await shot("12-einstellungen", true); await click("exp"); const list = await clip(); await pg.fill("#sI", list); await click("imp"); await see("0 übernommen, 2 schon vorhanden"); await pg.selectOption("#sC", "TRY"); await cat("coin"); await see("212.500,00");
// PIN ändern: falsche alte PIN, dann richtig
await click("set"); await click("chpin"); await type("999999" + PIN2 + PIN2); await see("bisherige PIN war falsch"); await type(PIN + PIN2 + PIN2); await see("PIN geändert");
// Speicher enthält nichts im Klartext
raw = await stored(); for (const x of [N, "Musterbank", "Mustermann", "987\"", "5432", IB, B, "C01X00T47", PIN, PIN2, "Reisepass"]) assert.ok(!raw.includes(x), "Klartext: " + x);
// Auto-Sperre: Bedienen verlängert, Ruhe sperrt, auf der Sperrseite steht nichts mehr
await pg.clock.runFor(100000); await pg.keyboard.press("Shift"); await pg.clock.runFor(100000); await see("Sicherheit"); await pg.clock.runFor(25000); await see("PIN eingeben"); await shot("13-gesperrt");
assert.ok(!(await pg.innerHTML("#app")).match(/Muster|bc1q/)); await pg.waitForFunction(() => history.state.depth === 0);
await type(PIN); await see("Falsche PIN"); await type(PIN2); await see("Bald fällig");
// Nach dem Ruhezustand springt die Uhr, ohne dass ein Timer lief: der erste Tipp sperrt nur
await pg.clock.setSystemTime(new Date("2026-12-28T12:00:00")); await pg.click("text=Reisepass >> nth=0").catch(() => {}); await see("PIN eingeben");
// Fünf Fehlversuche: Wartezeit gilt auch nach Neustart, richtige PIN hilft nicht
for (let i = 0; i < 5; i++) { await type("000001"); await pg.waitForFunction((n) => document.querySelectorAll(".pins .on").length === 0, i); } await see("Zu viele Versuche"); await pg.reload(); await see("Zu viele Versuche"); await type(PIN2); assert.ok(!(await T()).includes("Alles"));
await pg.clock.runFor(31000); await see("PIN eingeben"); await pg.waitForFunction(() => !document.querySelector("[role=alert]").textContent.includes("Versuche")); await type(PIN2); await see("Bald fällig");
// Sofort sperren beim Verlassen
await click("set"); await pg.check("#sV"); await pg.waitForTimeout(200); await pg.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); delete document.hidden; }); await see("PIN eingeben"); await type(PIN2); await see("Bald fällig");
// Löschen eines Eintrags, Breiten
await cat("loy"); await pg.click("text=Supermarkt"); await click("del"); await see("Wirklich löschen"); await click("del"); await pg.waitForFunction(() => document.querySelectorAll("[data-a=open]").length === 1);
for (const [w, h] of [[320, 640], [900, 412], [1160, 820]]) { await pg.setViewportSize({ width: w, height: h }); for (const c of ["all", "card", "coin"]) { await cat(c); assert.ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Breite ${w} ${c}`); if (c !== "coin") await shot(`14-${w}-${c}`); } }
await click("open").catch(() => {}); await cat("card"); await click("open"); await shot("15-1160-karte"); await click("edit"); await shot("16-1160-edit");
await click("lock").catch(() => {}); await cat("all"); await click("lock"); await see("PIN vergessen"); await shot("17-1160-sperre"); await pg.setViewportSize({ width: 900, height: 412 }); await shot("18-quer-sperre");
// PIN vergessen: nur Neuanfang
await click("forgot"); await click("relock"); await see("PIN eingeben"); await click("forgot"); await click("dowipe"); await see("genau LÖSCHEN"); await pg.fill("#wW", "LÖSCHEN"); await click("dowipe"); await see("PIN festlegen"); assert.equal(JSON.parse(await stored())[0].length, 0);
await type(PIN + PIN); await see("Noch nichts eingetragen"); await pg.setViewportSize({ width: 412, height: 900 }); await shot("19-leer");
assert.ok(![...hosts].includes("mein.knoten")); assert.deepEqual(errs, []); console.log("Oberfläche ok"); await br.close(); srv.close();
