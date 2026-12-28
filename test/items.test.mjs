import test from "node:test"; import assert from "node:assert/strict";
import { clean, expiry, hasSecret, ibanOk, luhn, mask, matches, texts, fieldsOf } from "../src/items.js";
// Nur öffentliche Beispielnummern
const N = "4111111111111111", I = "DE89370400440532013000";
test("Kartennummer und IBAN", () => {
  assert.ok(luhn(N) && !luhn("4111111111111112") && ibanOk(I) && ibanOk("TR330006100519786457841326") && !ibanOk("DE89370400440532013001") && !ibanOk("DE8937040044053201300"));
  const r = clean("card", { title: " Bank ", kind: "Kreditkarte", num: "4111 1111-1111 1111", exp: "8/2029", iban: "de89 3704 0044 0532 0130 00" });
  assert.deepEqual(r, { f: { title: "Bank", kind: "Kreditkarte", num: N, exp: "08/29", iban: I }, soft: "" });
  assert.match(clean("card", { title: "x", kind: "Kreditkarte", num: "4111111111111112" }).soft, /Tippfehler/);
  assert.equal(clean("card", { title: "x", kind: "Girokarte", num: "1234567890" }).soft, "");
  assert.match(clean("card", {}).err, /Bank oder Name/); assert.match(clean("card", { title: "x", exp: "13/29" }).err, /Monat/); assert.match(clean("card", { title: "x", cvv: "12a" }).err, /Ziffern/);
});
test("Felder passen zur Ausweisart", () => {
  assert.deepEqual(clean("id", { kind: "Reisepass", plate: "X-Y 1", num: "c01x 00t47" }).f, { kind: "Reisepass", num: "C01X00T47" });
  assert.ok(fieldsOf({ k: "id", f: { kind: "Fahrzeugschein" } }).some((d) => d.l === "Nächste Hauptuntersuchung"));
});
test("Wallet-Geheimnisse werden abgewiesen, normaler Text nicht", () => {
  const w = "abandon ".repeat(11) + "about";
  for (const x of [w, "Meine Wörter: 1. " + w.split(" ").join(" 2. "), "key=" + " 0x" + "ab".repeat(32), w.toUpperCase()]) assert.ok(hasSecret(x), x);
  for (const x of ["Diese Karte bitte nur zum Tanken im Urlaub nutzen und danach wieder in die Schublade legen", N, I, ""]) assert.ok(!hasSecret(x), x);
  assert.equal(clean("loy", { title: "Laden", num: "1", note: w }).err, "secret");
});
test("Ablauf", () => {
  const now = new Date(2026, 11, 28, 15), id = (exp, kind = "Personalausweis") => expiry({ k: "id", f: { exp, kind } }, now), c = (exp) => expiry({ k: "card", f: { exp } }, now);
  assert.equal(id("2026-12-27").text, "Abgelaufen"); assert.equal(id("2026-12-28").text, "Läuft heute ab"); assert.equal(id("2026-12-29").text, "Läuft morgen ab");
  assert.equal(id("2027-05-01"), null); assert.equal(id("2027-05-01", "Reisepass").bad, false); assert.match(id("2026-12-01", "Fahrzeugschein").text, /überfällig/);
  assert.equal(c("12/26").n, 3); assert.ok(c("11/26").bad); assert.equal(c("03/27"), null); assert.equal(id(undefined), null);
});
test("Suche und Verdecken", () => {
  const it = { k: "card", f: { title: "Müller Bank", num: N, cvv: "987", pin: "5432" } };
  for (const q of ["muller", "bank mül", "1111 1111", "bankkarte", ""]) assert.ok(matches(q, texts(it)), q);
  for (const q of ["987", "5432", "sparkasse"]) assert.ok(!matches(q, texts(it)), q);
  assert.equal(mask({ k: "num" }, N), "•••• 1111"); assert.equal(mask({ k: "num" }, "C01X00T47"), "••••"); assert.equal(mask({ k: "pin" }, "5432"), "••••");
});
