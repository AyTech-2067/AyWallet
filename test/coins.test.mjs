import test from "node:test"; import assert from "node:assert/strict";
import { parseAddress as p, looksSecret as s, fmtCoin as f } from "../src/coins.js";
test("gültige Adressen (öffentliche Beispiele aus BIP173/BIP350/EIP-55)", () => {
  assert.equal(p("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa").coin, "BTC");
  assert.equal(p("3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy").coin, "BTC");
  assert.equal(p("BC1QW508D6QEJXTDG4Y5R3ZARVARY0C5XW7KV8F3T4").addr, "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4");
  assert.equal(p("bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0").coin, "BTC");
  assert.equal(p("bitcoin:1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa?amount=1").coin, "BTC");
  for (const a of ["0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed", "0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359"]) { assert.equal(p(a).addr, a); assert.equal(p(a.toLowerCase()).addr, a); }
});
test("Tippfehler fallen auf", () => {
  for (const a of ["1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNb", "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t5", "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAeD", "0x123", "tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx", "bc1p38j9r5y49hruaue7wxjce0updqjuyyx0kh56v8s25huc6995vvpql3jow4", "hallo", ""]) assert.ok(p(a).err && p(a).err !== "secret", a);
});
test("Geheimdaten werden erkannt", () => {
  const w = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
  for (const x of [w, w.toUpperCase(), w.split(" ").map((v, i) => `${i + 1}. ${v}`).join("\n"), "5HueCGU8rMjxEXxiPuD5BDku4MkFqeZyd4dZ1jvhTVqvbTLvyTJ", "0x" + "ab".repeat(32), "xprv9s21ZrQH143K3QTDL4LXw2F7HEK3wJUD2nW2nRk4stbPy6cq3jPPqjiChkVvvNKmPGJxWUtg6LnF5kejMRNNU3TGtRBeJgk33yuGBxrMPHi"]) { assert.ok(s(x)); assert.equal(p(x).err, "secret"); }
  assert.ok(!s("Ledger Bitcoin")); assert.ok(!s("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa"));
});
test("Beträge", () => {
  assert.equal(f(123456789012n, "BTC"), "1.234,56789012"); assert.equal(f(0n, "ETH"), "0"); assert.equal(f(1n, "BTC"), "0,00000001");
  assert.equal(f(1n, "ETH"), "unter 0,00000001"); assert.equal(f(-150000000n, "BTC"), "-1,5"); assert.equal(f(1999999999999999999n, "ETH", 6), "1,999999");
});
