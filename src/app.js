/* AyWallet (AYTECH.NET) 0.1: nur ansehen. Es gibt in dieser App keine Stelle, die Schlüssel annimmt oder speichert. */
import qrcode from "qrcode-generator";
import { COINS, parseAddress, fmtCoin, toNum, looksSecret } from "./coins.js";
import { balance, history as txs, prices } from "./api.js";

const KEY = "aywallet.v1", $ = document.getElementById("app");
const S = Object.assign({ list: [], cur: "EUR", own: {}, bal: {}, rate: null }, load());
let view = { n: "home" }, busy = false, run = 0;

function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast("Speichern nicht möglich"); } }
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const svg = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const I = { back: svg('<path d="M15 5l-7 7 7 7"/>'), sync: svg('<path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5"/>'), set: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>') };
const money = (n) => new Intl.NumberFormat("de-DE", { style: "currency", currency: S.cur }).format(n);
const when = (ms) => new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(ms);
const short = (a) => a.slice(0, 8) + "…" + a.slice(-6);
const rate = (c) => (S.rate && S.rate.cur === S.cur ? S.rate[c] : null);
function toast(t) { const e = document.getElementById("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 2600); }
const total = (b) => BigInt(b.conf) + BigInt(b.pend);

function go(v, push = true) { view = v; if (push) history.pushState(v, ""); draw(); scrollTo(0, 0); }
const back = () => history.back();
addEventListener("popstate", (e) => { view = e.state || { n: "home" }; draw(); });

const head = (t, right = "") => `<header><button class="ic" data-a="back" aria-label="Zurück">${I.back}</button><h1>${esc(t)}</h1>${right}</header>`;
const syncBtn = () => `<button class="ic ${busy ? "busy" : ""}" data-a="sync" aria-label="Aktualisieren">${I.sync}</button>`;

const V = {
  home() {
    let sum = 0, miss = 0, old = 0;
    for (const w of S.list) { const b = S.bal[w.addr], r = rate(w.coin); if (!b || !r) miss++; else { sum += toNum(total(b), w.coin) * r; if (b.err) old++; } }
    const has = S.list.length > 0, last = Math.min(...S.list.map((w) => S.bal[w.addr]?.t || 0));
    const note = !has ? "" : miss ? `${miss} von ${S.list.length} noch ohne Wert, Summe unvollständig` : old || S.rate?.err ? `Nicht aktuell. Älteste Angabe: ${when(last)}` : last ? `Stand ${when(last)}` : "";
    return `<header>${has ? '<img src="logo.png" alt="">' : ""}<h1>AyWallet</h1>${has ? syncBtn() : ""}<button class="ic" data-a="set" aria-label="Einstellungen">${I.set}</button></header>
    ${has ? `<div class="total"><small>Gesamtwert</small><b>${miss === S.list.length ? "–" : money(sum)}</b><small class="${miss || old || S.rate?.err ? "warn" : ""}">${note}</small>
      <div class="rates">${["BTC", "ETH"].map((c) => (rate(c) ? `<span>1 ${c} = ${money(rate(c))}</span>` : "")).join("")}</div></div>
      <div>${S.list.map((w, i) => { const b = S.bal[w.addr], r = rate(w.coin); return `<button class="row" data-a="open" data-i="${i}"><span class="coin ${w.coin}">${w.coin}</span><div><strong>${esc(w.name)}</strong><span class="mut mono">${short(w.addr)}</span></div><span class="amt">${b ? `<strong>${fmtCoin(total(b), w.coin, 6)} ${w.coin}</strong><span class="mut">${r ? money(toNum(total(b), w.coin) * r) : "kein Kurs"}</span>${b.err ? '<br><span class="warn mut">nicht aktuell</span>' : ""}` : `<span class="mut">${busy ? "wird geladen" : '<span class="warn">keine Antwort</span>'}</span>`}</span></button>`; }).join("")}</div>`
      : `<img class="hero" src="logo.png" alt="AyWallet, Powered by Aytech.net"><div class="total"><b style="font-size:27px">Guthaben ansehen, ohne Schlüssel</b><p class="note">Trage deine Bitcoin- oder Ethereum-Adressen ein. AyWallet zeigt Guthaben, Wert und Verlauf. Senden kann diese Version nicht.</p></div>`}
    <button class="btn pri" data-a="add">Adresse eintragen</button>`;
  },
  add() {
    return `${head("Adresse eintragen")}<label>Adresse zum Empfangen<input id="fA" class="mono" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="bc1… oder 0x…"></label>
    <label>Name<input id="fN" maxlength="40" autocomplete="off" placeholder="z. B. Ledger Bitcoin"></label><div id="fE" class="err" role="alert"></div>
    <button class="btn pri" data-a="save">Speichern</button>
    <p class="note">Nur die Adresse, die du auch anderen zum Bezahlen gibst. <b>Niemals</b> Wiederherstellungswörter oder private Schlüssel, weder hier noch in einer anderen App, die danach fragt.</p>`;
  },
  one() {
    const w = S.list[view.i]; if (!w) return V.home();
    const b = S.bal[w.addr], r = rate(w.coin), q = qrcode(0, "M"); q.addData(w.addr); q.make();
    const h = view.tx, link = (id) => (w.coin === "BTC" ? "https://mempool.space/tx/" : "https://etherscan.io/tx/") + id;
    return `${head(w.name, syncBtn())}<div class="total"><small>${COINS[w.coin].name}</small><b style="font-size:clamp(24px,7.5vw,38px)">${b ? fmtCoin(total(b), w.coin) + " " + w.coin : "–"}</b>
      ${b && r ? `<span>${money(toNum(total(b), w.coin) * r)}</span><br>` : ""}${b && BigInt(b.pend) !== 0n ? `<small>davon unbestätigt: ${fmtCoin(BigInt(b.pend), w.coin)} ${w.coin}</small><br>` : ""}
      <small class="${b?.err || !b ? "warn" : ""}">${b ? (b.err ? "Nicht aktuell, Stand " : "Stand ") + when(b.t) : busy ? "wird geladen" : "Keine Antwort von der Quelle"}</small></div>
      <div class="qr" role="img" aria-label="QR-Code der Adresse">${q.createSvgTag({ scalable: true, margin: 0 })}</div><p class="mono addr">${esc(w.addr)}</p>
      <button class="btn" data-a="copy">Adresse kopieren</button>
      <h2>Letzte Bewegungen</h2>${h === undefined ? '<p class="note">wird geladen</p>' : h === "err" ? '<p class="note warn">Der Verlauf ist gerade nicht erreichbar.</p>' : h === null ? '<p class="note">Mit eigenem Ethereum-Knoten gibt es keinen Verlauf.</p>' : !h.length ? '<p class="note">Noch keine Bewegungen.</p>' : h.map((t) => `<div class="row"><div><strong>${!t.ok ? "Fehlgeschlagen" : t.d > 0n ? "Eingang" : t.d < 0n ? "Ausgang" : "Ohne Betrag"}</strong><span class="mut">${t.t ? when(t.t * 1000) : "noch unbestätigt"}</span></div><span class="amt ${t.d > 0n ? "in" : ""}">${t.d > 0n ? "+" : ""}${fmtCoin(t.d, w.coin)} ${w.coin}<br><button class="mut" data-a="txid" data-id="${esc(link(t.id))}">Link kopieren</button></span></div>`).join("")}
      ${w.coin === "ETH" ? '<p class="note">Gezeigt wird nur Ether, ohne Netzwerkgebühr. Token und Beträge aus Verträgen fehlen hier noch.</p>' : '<p class="note">Viele Bitcoin-Wallets nutzen für jede Zahlung eine neue Adresse. Diese Anzeige gilt nur für diese eine Adresse.</p>'}
      <h2>Bearbeiten</h2><label>Name<input id="rN" maxlength="40" value="${esc(w.name)}"></label><button class="btn" data-a="ren">Namen speichern</button>
      <button class="btn del" data-a="del">${view.sure ? "Wirklich entfernen? Noch einmal tippen" : "Aus der Liste entfernen"}</button><p class="note">Entfernen löscht nur den Eintrag hier. Deine Coins bleiben unberührt.</p>`;
  },
  set() {
    return `${head("Einstellungen")}<label>Währung<select id="sC">${["EUR", "TRY", "USD", "CHF", "GBP"].map((c) => `<option ${c === S.cur ? "selected" : ""}>${c}</option>`).join("")}</select></label>
      <h2>Liste auf ein anderes Gerät bringen</h2><p class="note">Kopieren, auf dem anderen Gerät einfügen. Enthält nur Adressen und Namen.</p><button class="btn" data-a="exp">Liste kopieren</button>
      <label>Liste einfügen<textarea id="sI" class="mono" spellcheck="false" autocomplete="off"></textarea></label><div id="sE" class="err" role="alert"></div><button class="btn" data-a="imp">Übernehmen</button>
      <h2>Woher die Zahlen kommen</h2><p class="note">Guthaben: mempool.space und blockstream.info (Bitcoin), publicnode.com, drpc.org, cloudflare-eth.com und ethplorer.io (Ethereum). Kurse: Coinbase. Diese Dienste sehen die abgefragten Adressen und deine Internet-Adresse.</p>
      <label>Eigene Bitcoin-Quelle (Esplora/mempool, https)<input id="sB" class="mono" value="${esc(S.own.btc || "")}" placeholder="leer lassen für Standard" autocapitalize="off" spellcheck="false"></label>
      <label>Eigener Ethereum-Knoten (JSON-RPC, https)<input id="sT" class="mono" value="${esc(S.own.eth || "")}" placeholder="leer lassen für Standard" autocapitalize="off" spellcheck="false"></label><div id="oE" class="err" role="alert"></div><button class="btn" data-a="own">Quellen speichern</button>
      <p class="note">AyWallet ${__VER__} · AYTECH.NET<br>Gebaut ${__DVER__}. Nur ansehen: Diese Version kann keine Schlüssel speichern und nichts senden. Kurse ohne Gewähr.</p>`;
  },
};
function draw() { // Eingaben beim Neuzeichnen behalten
  const keep = {}, msg = {}; $.querySelectorAll("input,textarea").forEach((e) => (keep[e.id] = e.value)); $.querySelectorAll(".err").forEach((e) => (msg[e.id] = e.innerHTML)); const f = document.activeElement?.id, same = draw.n === view.n;
  $.innerHTML = V[view.n](); draw.n = view.n;
  if (same) for (const k in keep) { const e = document.getElementById(k); if (e) e.value = keep[k]; }
  if (same) for (const k in msg) { const e = document.getElementById(k); if (e) e.innerHTML = msg[k]; }
  if (same && f) document.getElementById(f)?.focus();
}

async function sync() {
  const id = ++run; busy = true; draw();
  const jobs = S.list.map(async (w) => {
    try { const b = await balance(w.coin, w.addr, S.own); if (id === run) S.bal[w.addr] = { conf: b.conf.toString(), pend: b.pend.toString(), t: Date.now() }; }
    catch { if (id === run && S.bal[w.addr]) S.bal[w.addr].err = true; }
  });
  const cur = S.cur;
  jobs.push(prices(cur).then((p) => { if (id === run) S.rate = { cur, ...p }; }, () => { if (id === run && S.rate) S.rate.err = true; }));
  await Promise.all(jobs); if (id !== run) return;
  busy = false; save(); draw();
}
async function loadTx() {
  const v = view, w = S.list[v.i]; if (!w) return;
  let r; try { r = await txs(w.coin, w.addr, S.own); } catch { r = "err"; }
  if (view.n === "one" && S.list[view.i]?.addr === w.addr) { view.tx = r; draw(); }
}
async function copy(t, m) { try { await navigator.clipboard.writeText(t); toast(m); } catch { toast("Kopieren nicht möglich"); } }
const val = (id) => document.getElementById(id).value;
const err = (id, h) => (document.getElementById(id).innerHTML = h);
const STOP = '<div class="stop"><b>Halt! Das sieht nach geheimen Wörtern oder einem privaten Schlüssel aus.</b><br>Die Eingabe wurde gelöscht und nicht gespeichert. Wer diese Daten hat, hat dein Geld. Falls du sie kopiert hattest, leere auch die Zwischenablage.</div>';

function add(raw, name) {
  const p = parseAddress(raw); if (p.err) return p;
  if (S.list.some((w) => w.addr === p.addr)) return { err: "Diese Adresse steht schon in der Liste." };
  S.list.push({ coin: p.coin, addr: p.addr, name: String(name || "").trim().slice(0, 40) || COINS[p.coin].name }); return {};
}
const A = {
  back, sync() { sync(); if (view.n === "one") loadTx(); }, add: () => go({ n: "add" }), set: () => go({ n: "set" }),
  open(e) { go({ n: "one", i: +e.dataset.i }); loadTx(); },
  save() {
    if (looksSecret(val("fN"))) { document.getElementById("fN").value = ""; return err("fE", STOP); }
    const r = add(val("fA"), val("fN"));
    if (r.err === "secret") { document.getElementById("fA").value = ""; return err("fE", STOP); }
    if (r.err) return err("fE", esc(r.err));
    save(); back(); setTimeout(sync, 60);
  },
  copy: () => copy(S.list[view.i].addr, "Adresse kopiert"), txid: (e) => copy(e.dataset.id, "Link kopiert"),
  ren() { const n = val("rN").trim(); if (!n || looksSecret(n)) return toast("Bitte einen normalen Namen eingeben"); S.list[view.i].name = n; save(); draw(); toast("Gespeichert"); },
  del() { if (!view.sure) { view.sure = true; return draw(); } const [w] = S.list.splice(view.i, 1); delete S.bal[w.addr]; save(); back(); },
  exp: () => (S.list.length ? copy(S.list.map((w) => `${w.addr} ${w.name}`).join("\n"), "Liste kopiert") : toast("Die Liste ist leer")),
  imp() {
    const t = val("sI"); if (looksSecret(t)) { document.getElementById("sI").value = ""; return err("sE", STOP); }
    let n = 0, bad = 0, dup = 0;
    for (const l of t.split(/\n/).map((x) => x.trim()).filter(Boolean)) {
      const [a, ...r] = l.split(/\s+/), x = looksSecret(l) ? { err: "secret" } : add(a, r.join(" "));
      if (!x.err) n++; else if (/steht schon/.test(x.err)) dup++; else bad++;
    }
    document.getElementById("sI").value = ""; save(); err("sE", `${n} übernommen, ${dup} schon vorhanden, ${bad} ungültig.`); if (n) sync();
  },
  own() {
    const o = {}; for (const [k, id] of [["btc", "sB"], ["eth", "sT"]]) { const u = val(id).trim(); if (!u) continue; try { if (new URL(u).protocol !== "https:") throw 0; } catch { return err("oE", "Bitte eine vollständige Adresse mit https:// eingeben."); } o[k] = u; }
    S.own = o; save(); err("oE", ""); toast("Gespeichert"); sync();
  },
};
$.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (b) A[b.dataset.a](b); });
$.addEventListener("change", (e) => { if (e.target.id === "sC") { S.cur = e.target.value; save(); sync(); } });
$.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.target.id === "fA" || e.target.id === "fN")) A.save(); });
history.replaceState(view, ""); draw(); if (S.list.length) sync();
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.list.length && !busy && Date.now() - Math.max(0, ...S.list.map((w) => S.bal[w.addr]?.t || 0)) > 60000) sync(); });
