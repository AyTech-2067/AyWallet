// Oberfläche mit vorgetäuschten Quellen (kein echtes Netz)
import { createServer } from "node:http"; import { readFileSync, existsSync, mkdirSync } from "node:fs"; import assert from "node:assert/strict"; import { chromium } from "playwright";
const srv = createServer((q, r) => { const f = "www" + (q.url === "/" ? "/index.html" : q.url); if (!existsSync(f)) { r.writeHead(404); return r.end(); } r.setHeader("content-type", f.endsWith("html") ? "text/html" : f.endsWith("js") ? "text/javascript" : f.endsWith("css") ? "text/css" : "image/svg+xml"); r.end(readFileSync(f)); }).listen(0);
const exe = process.env.CHROME || (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
const br = await chromium.launch(exe ? { executablePath: exe } : {}), cx = await br.newContext({ viewport: { width: 412, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
const pg = await cx.newPage(), errs = [], hosts = new Set(); pg.on("pageerror", (e) => errs.push(e.message)); let down = false;
const B = "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4", E = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";
await cx.route(/^https:/, (rt) => {
  const u = rt.request().url(); hosts.add(new URL(u).host); if (down) return rt.abort(); const J = (x) => rt.fulfill({ json: x, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
  if (u.includes("exchange-rates")) return J({ data: { rates: { EUR: u.endsWith("BTC") ? "50000" : "2000", TRY: u.endsWith("BTC") ? "2500000" : "100000" } } });
  if (u.endsWith("/txs")) return J([{ txid: "t1", status: { confirmed: true, block_time: 1766900000 }, vin: [], vout: [{ scriptpubkey_address: B, value: 2500000 }] }]);
  if (u.includes("/address/")) return J({ chain_stats: { funded_txo_sum: 2500000, spent_txo_sum: 0 }, mempool_stats: { funded_txo_sum: 0, spent_txo_sum: 0 } });
  if (u.includes("/transactions")) return J({ items: [] });
  return J({ result: "0x14d1120d7b160000" }); // 1,5 ETH
});
mkdirSync("test/shots", { recursive: true }); const shot = (n) => pg.screenshot({ path: `test/shots/${n}.png` }), T = () => pg.textContent("main"), click = (a) => pg.click(`[data-a=${a}]`);
await pg.goto(`http://localhost:${srv.address().port}/`); await shot("1-leer");
const add = async (a, n) => { await click("add"); await pg.fill("#fA", a); await pg.fill("#fN", n); await click("save"); };
const seed = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
await add(seed, "x"); assert.match(await T(), /Halt!/); assert.equal(await pg.inputValue("#fA"), ""); assert.ok(!(await pg.evaluate(() => JSON.stringify(localStorage))).includes("abandon")); await shot("2-geheim");
await pg.fill("#fA", B.slice(0, -1) + "5"); await click("save"); assert.match(await T(), /Tippfehler/);
await pg.fill("#fA", B); await pg.fill("#fN", "Hardware <b>Wallet</b>"); await click("save"); await pg.waitForSelector("text=1.250,00"); assert.ok((await T()).includes("Hardware <b>Wallet</b>"));
await add(E, "Ethereum Handy"); await pg.waitForSelector("text=4.250,00"); await shot("3-start");
await pg.click("[data-a=open] >> nth=0"); await pg.waitForSelector("text=Eingang"); await shot("4-detail"); await click("copy"); assert.equal(await pg.evaluate(() => navigator.clipboard.readText()), B);
await pg.goBack(); down = true; await click("sync"); await pg.waitForSelector("text=Nicht aktuell"); assert.match(await T(), /4\.250,00/); await shot("5-offline"); down = false;
await click("set"); await shot("6-einstellungen"); await click("exp"); const list = await pg.evaluate(() => navigator.clipboard.readText()); await pg.selectOption("#sC", "TRY"); await click("back"); await pg.waitForSelector("text=212.500,00");
await pg.evaluate(() => localStorage.clear()); await pg.reload(); await click("set"); await pg.fill("#sI", list + "\n" + list); await click("imp"); assert.match(await T(), /2 übernommen, 2 schon vorhanden, 0 ungültig/);
hosts.clear(); await pg.fill("#sB", "https://mein.knoten/api"); await pg.fill("#sT", "https://mein.eth/"); await click("own"); await pg.waitForTimeout(400); assert.deepEqual([...hosts].sort(), ["api.coinbase.com", "mein.eth", "mein.knoten"]);
await click("back"); await pg.click("[data-a=open] >> nth=1"); await click("del"); assert.match(await T(), /Wirklich entfernen/); await click("del"); await pg.waitForFunction(() => document.querySelectorAll("[data-a=open]").length === 1);
for (const w of [320, 1280]) { await pg.setViewportSize({ width: w, height: 800 }); assert.ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Breite " + w); }
assert.deepEqual(errs, []); console.log("Oberfläche ok"); await br.close(); srv.close();
