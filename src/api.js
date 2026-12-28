// Abfragen nur lesend. Jede Quelle hat eine Ersatzquelle. Ein Fehler wird gemeldet, nie als 0 angezeigt.
export const BTC_SRC = ["https://mempool.space/api", "https://blockstream.info/api"];
export const ETH_RPC = ["https://ethereum-rpc.publicnode.com", "https://eth.drpc.org", "https://cloudflare-eth.com"];
export const ETH_HIST = "https://api.ethplorer.io"; // "freekey": öffentlicher Gratis-Zugang des Dienstes

async function req(url, opt = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(url, { ...opt, signal: c.signal, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" });
    if (!r.ok) throw new Error("Antwort " + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
async function first(list, f) {
  let e; for (const x of list) try { return await f(x); } catch (y) { e = y; }
  throw e;
}
const int = (x) => { if (!Number.isSafeInteger(x)) throw new Error("Unerwartete Antwort"); return BigInt(x); };

const btcList = (own) => (own ? [own.replace(/\/+$/, "")] : BTC_SRC); // eigene Quelle: nie still auf fremde ausweichen
const ethList = (own) => (own ? [own] : ETH_RPC);

export async function balance(coin, addr, own = {}) {
  if (coin === "BTC") return first(btcList(own.btc), async (b) => {
    const j = await req(`${b}/address/${addr}`), c = j.chain_stats, m = j.mempool_stats;
    return { conf: int(c.funded_txo_sum) - int(c.spent_txo_sum), pend: int(m.funded_txo_sum) - int(m.spent_txo_sum) };
  });
  return first(ethList(own.eth), async (u) => {
    const j = await req(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getBalance", params: [addr, "latest"] }) });
    if (typeof j.result !== "string" || !/^0x[0-9a-f]+$/i.test(j.result)) throw new Error("Unerwartete Antwort");
    return { conf: BigInt(j.result), pend: 0n };
  });
}

/** Letzte Bewegungen: [{id, t (Sekunden oder null), d (BigInt, + rein / - raus), ok}] */
export async function history(coin, addr, own = {}) {
  if (coin === "BTC") return first(btcList(own.btc), async (b) => (await req(`${b}/address/${addr}/txs`)).slice(0, 25).map((t) => {
    let d = 0n;
    for (const o of t.vout) if (o.scriptpubkey_address === addr) d += int(o.value);
    for (const i of t.vin) if (i.prevout?.scriptpubkey_address === addr) d -= int(i.prevout.value);
    return { id: t.txid, t: t.status.confirmed ? t.status.block_time : null, d, ok: true };
  }));
  if (own.eth) return null; // ein Knoten allein kennt den Verlauf einer Adresse nicht
  const j = await req(`${ETH_HIST}/getAddressTransactions/${addr}?apiKey=freekey&limit=25`), me = addr.toLowerCase();
  if (!Array.isArray(j)) throw new Error("Unerwartete Antwort");
  return j.map((t) => {
    const ok = t.success !== false, v = BigInt(t.rawValue); let d = 0n; // Betrag ohne Netzwerkgebühr
    if (ok && t.to?.toLowerCase() === me) d += v; if (ok && t.from?.toLowerCase() === me) d -= v;
    return { id: t.hash, t: t.timestamp || null, d, ok };
  });
}

/** Kurse: {BTC, ETH} in cur */
export async function prices(cur) {
  const one = async (c) => {
    const n = Number((await req(`https://api.coinbase.com/v2/exchange-rates?currency=${c}`)).data.rates[cur]);
    if (!(n > 0)) throw new Error("Kein Kurs"); return n;
  };
  const [BTC, ETH] = await Promise.all([one("BTC"), one("ETH")]);
  return { BTC, ETH };
}
