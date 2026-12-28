import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { balance, history, prices, BTC_SRC, ETH_RPC, ETH_HIST } from "../src/api.js";
const A = "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4", E = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed"; let seen;
const net = (f) => { seen = []; globalThis.fetch = async (u, o) => { seen.push(u); const r = f(u, o); return { ok: r !== undefined, status: r === undefined ? 503 : 200, json: async () => r }; }; };
const st = (a, b) => ({ funded_txo_sum: a, spent_txo_sum: b });
test("Bitcoin mit Ersatzquelle", async () => {
  net((u) => (u.includes("mempool.space") ? undefined : { chain_stats: st(500, 200), mempool_stats: st(0, 50) }));
  assert.deepEqual(await balance("BTC", A), { conf: 300n, pend: -50n }); assert.equal(seen.length, 2);
});
test("Alle Quellen aus api.js sind in der CSP erlaubt, sonst keine", () => {
  const csp = readFileSync("src/index.html", "utf8").match(/connect-src ([^;]+)/)[1].split(" ").filter((x) => x.startsWith("https:")).sort();
  assert.deepEqual(csp, [...new Set([...BTC_SRC, ...ETH_RPC, ETH_HIST, "https://api.coinbase.com"].map((u) => new URL(u).origin))].sort());
});
test("Ethereum genau, Fehler nie als 0", async () => {
  net(() => ({ result: "0x1bc16d674ec80001" })); assert.equal((await balance("ETH", E)).conf, 2000000000000000001n);
  net(() => ({ error: { code: -1 } })); await assert.rejects(balance("ETH", E));
});
test("Verlauf", async () => {
  net(() => [{ txid: "a", status: { confirmed: false }, vin: [{ prevout: { scriptpubkey_address: A, value: 1000 } }], vout: [{ scriptpubkey_address: "x", value: 600 }, { scriptpubkey_address: A, value: 390 }] }]);
  assert.deepEqual(await history("BTC", A), [{ id: "a", t: null, d: -610n, ok: true }]);
  net(() => [{ hash: "h", success: false, rawValue: "5", from: E.toLowerCase(), to: "0x1", timestamp: 1 }, { hash: "i", success: true, rawValue: "5", from: "0x1", to: E.toLowerCase(), timestamp: 2 }, { hash: "j", success: true, rawValue: "7", from: E, to: "0x1", timestamp: 3 }]);
  assert.deepEqual((await history("ETH", E)).map((x) => [x.d, x.ok]), [[0n, false], [5n, true], [-7n, true]]);
  net(() => ({ error: {} })); await assert.rejects(history("ETH", E));
});
test("Kurse", async () => { net((u) => ({ data: { rates: { EUR: u.endsWith("BTC") ? "50000" : "2000" } } })); assert.deepEqual(await prices("EUR"), { BTC: 50000, ETH: 2000 }); await assert.rejects(prices("TRY")); });
