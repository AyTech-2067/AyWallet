// Bankkarten, Ausweise, Kundenkarten: Felder, Prüfungen, Suche. Keine Oberfläche, kein Netz.
import { wordlist as en } from "@scure/bip39/wordlists/english.js";
import { wordlist as es } from "@scure/bip39/wordlists/spanish.js";
import { wordlist as fr } from "@scure/bip39/wordlists/french.js";
import { wordlist as it } from "@scure/bip39/wordlists/italian.js";
import { wordlist as pt } from "@scure/bip39/wordlists/portuguese.js";
import { wordlist as cs } from "@scure/bip39/wordlists/czech.js";
import { looksSecret } from "./coins.js";

// s = geheim (verdeckt, Zwischenablage wird geleert), t = Eingabeart, only = nur bei dieser Art, max = Länge
const car = ["Fahrzeugschein"];
export const TYPES = {
  card: { one: "Bankkarte", many: "Bankkarten", fields: [
    { k: "title", l: "Bank oder Name", req: 1 },
    { k: "kind", l: "Art", t: "select", opt: ["Girokarte", "Kreditkarte", "Debitkarte", "Prepaidkarte"] },
    { k: "holder", l: "Inhaber" },
    { k: "num", l: "Kartennummer", t: "digits", s: 1, max: 23 },
    { k: "exp", l: "Gültig bis (MM/JJ)", t: "month", max: 5 },
    { k: "cvv", l: "Prüfnummer (CVV)", t: "digits", s: 1, max: 4 },
    { k: "pin", l: "Karten-PIN", t: "digits", s: 1, max: 12 },
    { k: "iban", l: "IBAN", t: "code", s: 1, max: 42 },
    { k: "bic", l: "BIC", t: "code", max: 11 },
    { k: "note", l: "Notiz", t: "area" }] },
  id: { one: "Ausweis", many: "Ausweise", fields: [
    { k: "kind", l: "Art", t: "select", opt: ["Personalausweis", "Reisepass", "Führerschein", "Fahrzeugschein", "Anderer Ausweis"] },
    { k: "title", l: "Bezeichnung (freiwillig)" },
    { k: "holder", l: "Inhaber" },
    { k: "num", l: "Nummer", t: "code", s: 1, max: 40 },
    { k: "plate", l: "Kennzeichen", only: car, max: 15 },
    { k: "fin", l: "Fahrgestellnummer (FIN)", t: "code", s: 1, only: car, max: 17 },
    { k: "cls", l: "Klassen", only: ["Führerschein"] },
    { k: "issued", l: "Ausgestellt am", t: "date" },
    { k: "exp", l: "Gültig bis", l2: "Nächste Hauptuntersuchung", t: "date" },
    { k: "auth", l: "Behörde" },
    { k: "note", l: "Notiz", t: "area" }] },
  loy: { one: "Kundenkarte", many: "Kundenkarten", fields: [
    { k: "title", l: "Geschäft oder Name", req: 1 },
    { k: "num", l: "Kartennummer, wie auf der Karte", req: 1, max: 200 },
    { k: "code", l: "Code zum Vorzeigen", t: "select", opt: ["Barcode (automatisch)", "EAN-13", "EAN-8", "Code 128", "Code 39", "ITF", "QR-Code", "Kein Code"] },
    { k: "note", l: "Notiz", t: "area" }] },
};
export const fieldsOf = (it) => TYPES[it.k].fields.filter((f) => !f.only || f.only.includes(it.f.kind)).map((f) => (f.l2 && it.f.kind === "Fahrzeugschein" ? { ...f, l: f.l2 } : f));
export const nameOf = (it) => it.f.title || it.f.kind || TYPES[it.k].one;

// ---------- Prüfungen ----------
export function luhn(n) {
  let s = 0; for (let i = 0; i < n.length; i++) { let d = +n[n.length - 1 - i]; if (i % 2 && (d *= 2) > 9) d -= 9; s += d; }
  return n.length >= 12 && s % 10 === 0;
}
export function ibanOk(v) {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(v) || (v.startsWith("DE") && v.length !== 22) || (v.startsWith("TR") && v.length !== 26)) return false;
  let r = 0; for (const c of v.slice(4) + v.slice(0, 4)) for (const d of String(parseInt(c, 36))) r = (r * 10 + +d) % 97;
  return r === 1;
}
const LISTS = [en, es, fr, it, pt, cs].map((l) => new Set(l.map((w) => w.normalize("NFKD"))));
/** Freier Text: Schlüssel irgendwo im Text oder 12 Wörter hintereinander aus einer Wallet-Wortliste. */
export function hasSecret(text) {
  const s = String(text);
  if (s.split(/[\s,;:"'()]+/).some((x) => x && looksSecret(x))) return true;
  const w = s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{M}]+/gu, " ").trim().split(" ");
  return LISTS.some((l) => { let n = 0; return w.some((x) => (n = l.has(x) ? n + 1 : 0) >= 12); });
}
/** Eingaben säubern und prüfen -> { f } oder { err, soft }. soft = beim zweiten Speichern trotzdem erlaubt. */
export function clean(k, input) {
  const f = {}; let soft = "";
  for (const d of fieldsOf({ k, f: input })) {
    let v = String(input[d.k] ?? "").trim(); if (!v) { if (d.req) return { err: `Bitte „${d.l}“ ausfüllen.` }; continue; }
    if (hasSecret(v)) return { err: "secret", field: d.k };
    if (d.t === "digits") { v = v.replace(/[\s-]/g, ""); if (!/^\d+$/.test(v)) return { err: `„${d.l}“ darf nur Ziffern enthalten.` }; }
    if (d.t === "code") v = v.replace(/\s/g, "").toUpperCase();
    if (d.t === "month") { const m = v.match(/^(0?[1-9]|1[0-2])\s*[/.-]?\s*(?:20)?(\d\d)$/); if (!m) return { err: "Bitte „Gültig bis“ als Monat/Jahr eingeben, z. B. 08/29." }; v = m[1].padStart(2, "0") + "/" + m[2]; }
    if (k === "card" && d.k === "num" && f.kind !== "Girokarte" && !luhn(v)) soft ||= "Die Kartennummer enthält vermutlich einen Tippfehler.";
    if (d.k === "iban" && !ibanOk(v)) soft ||= "Die IBAN enthält vermutlich einen Tippfehler.";
    if (d.k === "bic" && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(v)) soft ||= "Der BIC hat normalerweise 8 oder 11 Zeichen.";
    f[d.k] = v;
  }
  return { f, soft };
}

// ---------- Ablauf ----------
/** Letzter gültiger Tag als Date (lokal) oder null. Karten gelten bis zum Monatsende. */
export function lastDay(it) {
  const e = it.f.exp; if (!e) return null;
  if (it.k === "card") return new Date(2000 + +e.slice(3), +e.slice(0, 2), 0);
  const [y, m, d] = e.split("-").map(Number); return new Date(y, m - 1, d);
}
/** -> { bad: abgelaufen, text } oder null. Vorwarnung: Karten 60 Tage, Ausweise 90, Reisepass 180 (viele Länder verlangen 6 Monate). */
export function expiry(it, now = new Date()) {
  const last = lastDay(it); if (!last) return null;
  const n = Math.round((last - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5), hu = it.f.kind === "Fahrzeugschein";
  if (n < 0) return { bad: true, n, text: hu ? "Hauptuntersuchung überfällig" : "Abgelaufen" };
  if (n > (it.k === "card" ? 60 : it.f.kind === "Reisepass" ? 180 : 90)) return null;
  const w = n === 0 ? "heute" : n === 1 ? "morgen" : `in ${n} Tagen`;
  return { bad: false, n, text: hu ? `Hauptuntersuchung ${n < 2 ? w + " fällig" : w}` : `Läuft ${w} ab` };
}

// ---------- Anzeige und Suche ----------
export const group = (v) => v.replace(/(.{4})(?=.)/g, "$1 ");
export function show(d, v) {
  if (d.t === "date") return v.split("-").reverse().join(".");
  return d.k === "iban" || (d.k === "num" && d.t === "digits") ? group(v) : v;
}
/** Verdeckt: nur bei langen Nummern bleiben die letzten vier Stellen sichtbar. */
export const mask = (d, v) => ((d.k === "num" || d.k === "iban") && v.length >= 12 ? "•••• " + v.slice(-4) : "••••");
const norm = (s) => String(s).toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/ß/g, "ss");
/** Alle Suchwörter müssen vorkommen. CVV und Karten-PIN werden nie durchsucht. */
export function matches(q, texts) {
  const words = norm(q).split(/\s+/).filter(Boolean); if (!words.length) return true;
  const hay = norm(texts.filter(Boolean).join(" ")), flat = hay.replace(/[\s-]/g, "");
  return words.every((w) => hay.includes(w)) || (/\d/.test(q) && flat.includes(norm(q).replace(/[\s-]/g, "")));
}
export const texts = (it) => [TYPES[it.k].one, ...fieldsOf(it).filter((d) => d.k !== "cvv" && d.k !== "pin" && d.k !== "code").map((d) => it.f[d.k] && (d.t === "date" ? show(d, it.f[d.k]) : it.f[d.k]))];
