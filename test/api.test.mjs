import test from "node:test"; import assert from "node:assert/strict";
import { balance, history, prices } from "../src/api.js";
const A = "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4", E = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed"; let seen;
const net = (f) => { seen = []; globalThis.fetch = async (u, o) => { seen.push(u); const r = f(u, o); return { ok: r !== undefined, status: r === undefined ? 503 : 200, json: async () => r }; }; };
const st = (a, b) => ({ funded_txo_sum: a, spent_txo_sum: b });
test("Bitcoin mit Ersatzquelle", async () => {
  net((u) => (u.includes("mempool.space") ? undefined : { chain_stats: st(500, 200), mempool_stats: st(0, 50) }));
  assert.deepEqual(await balance("BTC", A), { conf: 300n, pend: -50n }); assert.equal(seen.length, 2);
});
test("Eigene Quelle weicht nie auf fremde aus", async () => {
  net(() => undefined); await assert.rejects(balance("BTC", A, { btc: "https://mein.knoten/api/" })); assert.deepEqual(seen, [`https://mein.knoten/api/address/${A}`]);
});
test("Ethereum genau, Fehler nie als 0", async () => {
  net(() => ({ result: "0x1bc16d674ec80001" })); assert.equal((await balance("ETH", E)).conf, 2000000000000000001n);
  net(() => ({ error: { code: -1 } })); await assert.rejects(balance("ETH", E));
});
test("Verlauf", async () => {
  net(() => [{ txid: "a", status: { confirmed: false }, vin: [{ prevout: { scriptpubkey_address: A, value: 1000 } }], vout: [{ scriptpubkey_address: "x", value: 600 }, { scriptpubkey_address: A, value: 390 }] }]);
  assert.deepEqual(await history("BTC", A), [{ id: "a", t: null, d: -610n, ok: true }]);
  net(() => ({ items: [{ hash: "h", status: "error", value: "5", from: { hash: E }, to: { hash: "0x1" }, fee: { value: "2" }, timestamp: "2026-12-01T00:00:00Z" }, { hash: "i", status: "ok", value: "5", from: { hash: "0x1" }, to: { hash: E }, fee: { value: "2" }, timestamp: null }] }));
  assert.deepEqual((await history("ETH", E)).map((x) => [x.d, x.ok]), [[-2n, false], [5n, true]]);
});
test("Kurse", async () => { net((u) => ({ data: { rates: { EUR: u.endsWith("BTC") ? "50000" : "2000" } } })); assert.deepEqual(await prices("EUR"), { BTC: 50000, ETH: 2000 }); await assert.rejects(prices("TRY")); });
