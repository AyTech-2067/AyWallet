// Adressen prüfen (mit Prüfsumme) und Geheimdaten erkennen. Keine Schlüssel, kein Signieren.
import { sha256 } from "@noble/hashes/sha2.js";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { base58, bech32, bech32m } from "@scure/base";

export const COINS = {
  BTC: { name: "Bitcoin", dec: 8 },
  ETH: { name: "Ethereum", dec: 18 },
};

/** Sieht die Eingabe nach Wiederherstellungswörtern oder einem privaten Schlüssel aus? */
export function looksSecret(s) {
  s = String(s).trim();
  if (/^[xyztuvYZUV]prv[1-9A-HJ-NP-Za-km-z]{60,}/.test(s)) return true;
  if (/^(0x)?[0-9a-fA-F]{64}$/.test(s)) return true;
  if (/^[5KL9c][1-9A-HJ-NP-Za-km-z]{50,51}$/.test(s)) return true;
  if (/^6P[1-9A-HJ-NP-Za-km-z]{56}$/.test(s)) return true; // BIP38
  const w = s.toLowerCase().replace(/\d+[.):]?/g, " ").split(/[\s,;]+/).filter(Boolean);
  return w.length >= 6 && w.every((x) => /^\p{L}{3,9}$/u.test(x));
}

export function ethChecksum(a) {
  const low = a.slice(2).toLowerCase();
  const h = keccak_256(new TextEncoder().encode(low));
  return "0x" + [...low].map((c, i) => (((h[i >> 1] >> (i % 2 ? 0 : 4)) & 15) >= 8 ? c.toUpperCase() : c)).join("");
}

function btc(s) {
  if (/^bc1/i.test(s)) {
    if (s !== s.toLowerCase() && s !== s.toUpperCase()) return null;
    s = s.toLowerCase();
    for (const [codec, ok] of [[bech32, (v) => v === 0], [bech32m, (v) => v >= 1 && v <= 16]]) {
      try {
        const { prefix, words } = codec.decode(s, 90);
        const len = codec.fromWords(words.slice(1)).length;
        if (prefix === "bc" && ok(words[0]) && (words[0] === 0 ? len === 20 || len === 32 : words[0] === 1 ? len === 32 : len >= 2 && len <= 40)) return s;
      } catch { /* nächster Codec */ }
    }
    return null;
  }
  if (!/^[13][1-9A-HJ-NP-Za-km-z]{25,34}$/.test(s)) return null;
  try {
    const b = base58.decode(s);
    if (b.length !== 25 || (b[0] !== 0 && b[0] !== 5)) return null;
    const c = sha256(sha256(b.slice(0, 21)));
    return [0, 1, 2, 3].every((i) => c[i] === b[21 + i]) ? s : null;
  } catch { return null; }
}

/** -> {coin, addr} oder {err}. Geheimdaten werden nie zurückgegeben. */
export function parseAddress(input) {
  let s = String(input).trim();
  if (!s) return { err: "Bitte eine Adresse eingeben." };
  if (looksSecret(s)) return { err: "secret" };
  s = s.replace(/^(bitcoin|ethereum):/i, "").split(/[?@]/)[0].trim();
  if (/^0x/i.test(s)) {
    if (!/^0x[0-9a-fA-F]{40}$/i.test(s)) return { err: "Eine Ethereum-Adresse hat 0x und danach genau 40 Zeichen." };
    s = "0x" + s.slice(2);
    const c = ethChecksum(s), body = s.slice(2);
    if (body !== body.toLowerCase() && body !== body.toUpperCase() && c !== s) return { err: "Tippfehler: Die Prüfsumme dieser Ethereum-Adresse stimmt nicht." };
    return { coin: "ETH", addr: c };
  }
  if (/^(tb1|bcrt1|[mn2])/.test(s)) return { err: "Das sieht nach einer Testnetz-Adresse aus. Hier gehen nur echte Adressen." };
  if (/^[xyz]pub/.test(s)) return { err: "Sammelschlüssel (xpub) kann diese Version noch nicht. Bitte einzelne Adressen eintragen." };
  if (/^(bc1|[13])/i.test(s)) { const a = btc(s); return a ? { coin: "BTC", addr: a } : { err: "Tippfehler: Die Prüfsumme dieser Bitcoin-Adresse stimmt nicht." }; }
  return { err: "Das ist keine Bitcoin- oder Ethereum-Adresse." };
}

/** Betrag in kleinster Einheit (BigInt) -> deutscher Text, abgeschnitten statt aufgerundet */
export function fmtCoin(v, coin, max = 8) {
  const d = COINS[coin].dec, neg = v < 0n; if (neg) v = -v;
  const s = v.toString().padStart(d + 1, "0"), int = s.slice(0, -d), frac = s.slice(-d).slice(0, max).replace(/0+$/, "");
  const tiny = v > 0n && !frac && /^0+$/.test(int);
  if (tiny) return (neg ? "-" : "") + "unter 0," + "0".repeat(max - 1) + "1";
  return (neg ? "-" : "") + int.replace(/\B(?=(\d{3})+$)/g, ".") + (frac ? "," + frac : "");
}
export const toNum = (v, coin) => Number(v) / 10 ** COINS[coin].dec;
