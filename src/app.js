/* AyWallet (AYTECH.NET): Brieftasche hinter einer PIN. Wallet-Schlüssel und Seed-Wörter gehören nur in AySafe, hier werden sie abgewiesen. */
import qrcode from "qrcode-generator";
import JsBarcode from "jsbarcode";
import { COINS, parseAddress, fmtCoin, toNum, looksSecret } from "./coins.js";
import { balance, history as txs, prices } from "./api.js";
import * as V from "./vault.js";
import { TYPES, fieldsOf, nameOf, clean, expiry, show, mask, matches, texts, group, hasSecret } from "./items.js";

qrcode.stringToBytes = (s) => [...new TextEncoder().encode(s)];
const OLD = "aywallet.v1", $ = document.getElementById("app"), CLIP = 30000;
const el = (id) => document.getElementById(id), val = (id) => el(id).value;
let S = null; // Inhalt des Tresors, nur solange offen
let view = { n: "list", cat: "all" }, depth = 0, busy = false, run = 0, q = "", onlyFav = false, form = null;
let pad = null; // { step, first, old, pin, msg, wait, work } solange PIN-Feld sichtbar
const fresh = () => ({ v: 1, items: [], list: [], bal: {}, rate: null, cur: "EUR", lock: 120, leave: false, hold: [] });

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const svg = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const I = {
  back: svg('<path d="M15 5l-7 7 7 7"/>'), sync: svg('<path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5"/>'),
  set: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  all: svg('<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'),
  card: svg('<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h3"/>'), id: svg('<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16c.5-1.600 1.600-2.200 3-2.200s2.500.6 3 2.200M14.500 10h4M14.500 14h4"/>'),
  loy: svg('<path d="M4 6v12M7.500 6v12M11 6v12M13.500 6v12M17 6v12M20 6v12"/>'), coin: svg('<circle cx="9" cy="9" r="5.500"/><path d="M16.800 9.700a5.500 5.500 0 1 1-7.100 7.100M8 7.500h1.500v3.500"/>'),
  star: svg('<path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1.100 5.900-5.300-2.900-5.300 2.900 1.100-5.900L3.500 9.700l5.900-.8z"/>'), find: svg('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9.500" rx="2"/><path d="M8 11V7.500a4 4 0 0 1 8 0V11"/>'), eye: svg('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>'),
  eyeoff: svg('<path d="M4 4l16 16M9.500 5.800A9 9 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-2.800 3.500M6.200 7.500A16 16 0 0 0 2.500 12S6 18.500 12 18.500a9 9 0 0 0 4-1"/>'),
  copy: svg('<rect x="8.500" y="8.500" width="12" height="12" rx="2"/><path d="M15.500 8.500v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>'), edit: svg('<path d="M4 20l1-4L16.500 4.500l3 3L8 19z"/>'),
  del: svg('<path d="M20.500 6H9L3 12l6 6h11.500zM12 9.500l5 5M17 9.500l-5 5"/>'),
};
const CATS = [["all", "Alles", I.all], ["card", "Bankkarten", I.card], ["id", "Ausweise", I.id], ["loy", "Kundenkarten", I.loy], ["coin", "Krypto", I.coin]];
const money = (n) => new Intl.NumberFormat("de-DE", { style: "currency", currency: S.cur }).format(n);
const when = (ms) => new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(ms);
const short = (a) => a.slice(0, 8) + "…" + a.slice(-6);
const rate = (c) => (S.rate && S.rate.cur === S.cur ? S.rate[c] : null);
const total = (b) => BigInt(b.conf) + BigInt(b.pend);
function toast(t) { const e = el("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 2600); }
async function save() { try { await V.save(); return true; } catch { toast("Speichern nicht möglich"); return false; } }

// ---------- Wege durch die App. Im Verlauf stehen nur Seite und Kennung, nie Inhalte. ----------
function go(v) { view = v; form = null; depth++; history.pushState({ v, depth }, ""); draw(); scrollTo(0, 0); }
function swap(v) { view = v; history.replaceState({ v, depth }, ""); draw(); scrollTo(0, 0); }
const back = () => history.back();
addEventListener("popstate", (e) => { view = e.state?.v || { n: "list", cat: "all" }; depth = e.state?.depth || 0; form = null; if (S) { pad = null; draw(); } });

const btn = (a, icon, label, more = "") => `<button class="ic" data-a="${a}" aria-label="${label}" title="${label}" ${more}>${icon}</button>`;
const head = (t, right = "") => `<header>${btn("back", I.back, "Zurück")}<h1>${esc(t)}</h1>${right}</header>`;
const syncBtn = () => `<button class="ic ${busy ? "busy" : ""}" id="sync" data-a="sync" aria-label="Aktualisieren" title="Aktualisieren">${I.sync}</button>`;
const item = () => S.items.find((x) => x.id === view.id);
const coin = () => S.list.find((x) => x.id === view.id);
const star = (x) => `<button class="ic ${x.fav ? "fav" : ""}" data-a="fav" aria-label="Favorit" aria-pressed="${!!x.fav}" title="Favorit">${I.star}</button>`;
const del = (what) => `<button class="btn del" data-a="del">${view.sure ? "Wirklich löschen? Noch einmal tippen" : what + " löschen"}</button>`;

// ---------- Listen ----------
function face(it, star = false) {
  const f = it.f, n = f.num || f.iban;
  return `<span class="face"><span class="top"><b>${esc(nameOf(it))}</b><small>${esc(f.kind || "")}</small></span><span class="top"><span class="chip"></span>${star ? `<span class="fav small">${I.star}</span>` : ""}</span><span class="nr">${n ? mask({ k: "num" }, n) : "Keine Nummer"}</span><span class="top"><small>${esc(f.holder || "")}</small><small>${f.exp ? "bis " + esc(f.exp) : ""}</small></span></span>`;
}
function row(it) {
  const x = expiry(it), sub = [it.f.title && it.f.kind, it.k === "loy" ? "" : it.f.holder, it.k === "card" && it.f.num ? mask({ k: "num" }, it.f.num) : "", it.f.plate].filter(Boolean).join(" · ");
  return `<button class="row" data-a="open" data-id="${it.id}"><span class="sym">${I[it.k]}</span><span class="main"><strong>${esc(nameOf(it))}</strong><span class="mut">${esc(sub || TYPES[it.k].one)}</span>${x ? `<span class="${x.bad ? "warn" : "soon"} mut">${x.text}</span>` : ""}</span>${it.fav ? `<span class="fav small">${I.star}</span>` : ""}</button>`;
}
function coinRow(w) {
  const b = S.bal[w.addr], r = rate(w.coin), hold = S.hold.includes(w.coin);
  return `<button class="row" data-a="coin" data-id="${w.id}"><span class="sym ${w.coin}">${w.coin}</span><span class="main"><strong>${esc(w.name)}</strong><span class="mut mono">${short(w.addr)}</span></span>${w.fav ? `<span class="fav small">${I.star}</span>` : ""}<span class="amt">${b ? `<strong>${fmtCoin(total(b), w.coin, 6)} ${w.coin}</strong><span class="mut">${r ? money(toNum(total(b), w.coin) * r) : "kein Kurs"}</span>${b.err || hold ? '<span class="warn mut">nicht aktuell</span>' : ""}` : `<span class="mut ${busy || hold ? "" : "warn"}">${hold ? "pausiert" : busy ? "wird geladen" : "keine Antwort"}</span>`}</span></button>`;
}
function coinTotal() {
  let sum = 0, miss = 0, old = 0;
  for (const w of S.list) { const b = S.bal[w.addr], r = rate(w.coin); if (!b || !r) miss++; else { sum += toNum(total(b), w.coin) * r; if (b.err || S.hold.includes(w.coin)) old++; } }
  const last = Math.min(...S.list.map((w) => S.bal[w.addr]?.t || 0)), bad = miss || old || S.rate?.err;
  const note = miss ? `${miss} von ${S.list.length} noch ohne Wert, Summe unvollständig` : bad ? `Nicht aktuell. Älteste Angabe: ${when(last)}` : last ? `Stand ${when(last)}` : "";
  return `<div class="total"><small>Gesamtwert</small><b>${miss === S.list.length ? "–" : money(sum)}</b><small class="${bad ? "warn" : ""}">${note}</small><div class="rates">${["BTC", "ETH"].map((c) => (rate(c) ? `<span>1 ${c} = ${money(rate(c))}</span>` : "")).join("")}</div></div>`;
}
const holdNote = () => (S.hold.length ? `<div class="stop"><b>${S.hold.map((c) => COINS[c].name).join(" und ")} pausiert</b><p>Du hattest eine eigene Quelle eingetragen. Diese Version fragt nur noch fest eingebaute Dienste ab. Sie sehen dann deine Adressen und deine Internet-Adresse.</p><button class="btn" data-a="unhold">Eingebaute Dienste verwenden</button></div>` : "");
function listHtml() {
  const c = view.cat, has = (x, t) => (!onlyFav || x.fav) && matches(q, t);
  const sec = (k) => S.items.filter((x) => x.k === k && has(x, texts(x))).sort((a, b) => !!b.fav - !!a.fav || nameOf(a).localeCompare(nameOf(b), "de"));
  const coins = S.list.filter((w) => has(w, [w.name, w.addr, COINS[w.coin].name, w.coin, "Krypto"])), narrowed = q.trim() || onlyFav;
  const none = `<p class="empty">${narrowed ? "Nichts gefunden." : { all: "Noch nichts eingetragen.", card: "Noch keine Bankkarte eingetragen.", id: "Noch kein Ausweis eingetragen.", loy: "Noch keine Kundenkarte eingetragen.", coin: "Trage deine Bitcoin- oder Ethereum-Adressen ein. AyWallet zeigt Guthaben, Wert und Verlauf, ohne Schlüssel." }[c]}</p>`;
  if (c === "coin") return holdNote() + (S.list.length && !narrowed ? coinTotal() : "") + (coins.map(coinRow).join("") || none);
  if (c === "card") { const l = sec("card"); return l.length ? `<div class="faces">${l.map((it) => { const x = expiry(it); return `<button data-a="open" data-id="${it.id}">${face(it, it.fav)}${x ? `<span class="${x.bad ? "warn" : "soon"} mut">${x.text}</span>` : ""}</button>`; }).join("")}</div>` : none; }
  if (c !== "all") return sec(c).map(row).join("") || none;
  const due = narrowed ? [] : S.items.map((it) => ({ it, x: expiry(it) })).filter((e) => e.x).sort((a, b) => a.x.n - b.x.n);
  return (due.length ? `<div class="due"><h2>Bald fällig</h2>${due.map(({ it, x }) => `<button data-a="open" data-id="${it.id}"><span>${esc(nameOf(it))}</span><span class="${x.bad ? "warn" : "soon"}">${x.text}</span></button>`).join("")}</div>` : "")
    + ([...["card", "id", "loy"].map((k) => [TYPES[k].many, sec(k).map(row)]), ["Krypto", coins.map(coinRow)]].filter(([, l]) => l.length).map(([t, l]) => `<h2>${t}</h2>${l.join("")}`).join("") || none);
}
const refresh = () => { if (el("list")) { el("list").innerHTML = listHtml(); el("sync")?.classList.toggle("busy", busy); } };

// ---------- Seiten ----------
const P = {
  list() {
    const c = view.cat;
    return `<header class="home"><img src="logo.png" alt=""><h1>${c === "all" ? "AyWallet" : CATS.find((x) => x[0] === c)[1]}</h1>${c === "coin" && S.list.length ? syncBtn() : ""}${btn("lock", I.lock, "Sperren")}${btn("set", I.set, "Einstellungen")}</header>
    <div class="tools"><div class="find">${I.find}<input id="q" type="search" value="${esc(q)}" placeholder="Suchen" aria-label="Suchen" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></div>
    <button class="ic ${onlyFav ? "fav" : ""}" data-a="favs" aria-label="Nur Favoriten" title="Nur Favoriten" aria-pressed="${onlyFav}">${I.star}</button><button class="btn pri new" data-a="new">${I.plus}<span>Neu</span></button></div><div id="list">${listHtml()}</div>`;
  },
  pick() {
    return `${head("Was möchtest du eintragen?")}${[["card", "Bankkarte", "Nummer, IBAN, Ablauf, PIN"], ["id", "Ausweis", "Reisepass, Personalausweis, Führerschein, Fahrzeugschein"], ["loy", "Kundenkarte", "Mit Barcode oder QR-Code zum Vorzeigen"], ["coin", "Krypto-Adresse", "Guthaben ansehen, ohne Schlüssel"]].map(([k, t, s]) => `<button class="row" data-a="add" data-k="${k}"><span class="sym">${I[k]}</span><span class="main"><strong>${t}</strong><span class="mut">${s}</span></span></button>`).join("")}`;
  },
  edit() {
    const k = view.k, f = form.f;
    return `${head(view.id ? "Bearbeiten" : "Neu: " + TYPES[k].one)}<div class="form">${fieldsOf({ k, f }).map((d) => {
      const a = `id="f_${d.k}" data-f="${d.k}" ${d.max ? `maxlength="${d.max}"` : 'maxlength="500"'} autocomplete="off" spellcheck="false"`, v = f[d.k] ?? "";
      if (d.t === "select") return `<label>${d.l}<select ${a}>${d.opt.map((o) => `<option ${o === v ? "selected" : ""}>${o}</option>`).join("")}</select></label>`;
      if (d.t === "area") return `<label class="wide">${d.l}<textarea ${a.replace('"500"', '"2000"')}>${esc(v)}</textarea></label>`;
      const hide = d.k === "cvv" || d.k === "pin", t = { digits: 'inputmode="numeric"', month: 'inputmode="numeric" placeholder="08/29"', date: 'max="2199-12-31"', code: 'autocapitalize="characters"' }[d.t] || "";
      return `<label>${d.l}<span class="${hide ? "pw" : ""}"><input type="${d.t === "date" ? "date" : "text"}" ${a} ${t} class="${hide ? "dots" : ""}" value="${esc(d.t === "digits" && d.k === "num" || d.k === "iban" ? group(v) : v)}">${hide ? btn("peek", I.eye, "Anzeigen") : ""}</span></label>`;
    }).join("")}</div><div id="fE" class="err" role="alert"></div><button class="btn pri" data-a="save">Speichern</button>`;
  },
  item() {
    const it = item();
    const x = expiry(it), sh = view.show || {}, fs = fieldsOf(it).filter((d) => it.f[d.k] && d.k !== "code" && d.k !== "title"), sec = fs.some((d) => d.s), all = fs.every((d) => !d.s || sh[d.k]);
    return `${head(nameOf(it), star(it) + btn("edit", I.edit, "Bearbeiten"))}${it.k === "card" ? face(it) : ""}${it.k === "loy" && it.f.code !== "Kein Code" ? `<div class="code" id="code"></div>` : ""}
    ${x ? `<p class="${x.bad ? "warn" : "soon"}">${x.text}</p>` : ""}
    <dl>${fs.map((d) => { const v = it.f[d.k], hid = d.s && !sh[d.k]; return `<div><dt>${d.l.replace(/ \(MM\/JJ\)|, wie auf der Karte/, "")}</dt><dd class="${d.s || d.t === "code" ? "mono" : ""} ${d.t === "area" ? "pre" : ""}">${hid ? mask(d, v) : esc(show(d, v))}</dd>${d.s ? btn("eye", hid ? I.eye : I.eyeoff, hid ? "Anzeigen" : "Verdecken", `data-k="${d.k}"`) : ""}${d.t === "select" ? "" : btn("copyf", I.copy, d.l + " kopieren", `data-k="${d.k}"`)}</div>`; }).join("")}</dl>
    ${sec ? `<button class="btn" data-a="eyeall">${all ? "Alles verdecken" : "Alles anzeigen"}</button>` : ""}${del(TYPES[it.k].one)}`;
  },
  addcoin() {
    return `${head("Krypto-Adresse eintragen")}<label>Adresse zum Empfangen<input id="fA" class="mono" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="bc1… oder 0x…"></label>
    <label>Name<input id="fN" maxlength="40" autocomplete="off" placeholder="z. B. Ledger Bitcoin"></label><div id="fE" class="err" role="alert"></div>
    <button class="btn pri" data-a="savecoin">Speichern</button>
    <p class="note">Nur die Adresse, die du auch anderen zum Bezahlen gibst. Seed-Wörter und private Schlüssel gehören <b>nur in AySafe</b>, nie hierher.</p>`;
  },
  coin() {
    const w = coin();
    const b = S.bal[w.addr], r = rate(w.coin), c = qrcode(0, "M"), hold = S.hold.includes(w.coin); c.addData(w.addr); c.make();
    const h = view.tx, link = (id) => (w.coin === "BTC" ? "https://mempool.space/tx/" : "https://etherscan.io/tx/") + id;
    return `${head(w.name, star(w) + syncBtn())}${hold ? holdNote() : ""}<div class="total"><small>${COINS[w.coin].name}</small><b class="mid">${b ? fmtCoin(total(b), w.coin) + " " + w.coin : "–"}</b>
      ${b && r ? `<span>${money(toNum(total(b), w.coin) * r)}</span><br>` : ""}${b && BigInt(b.pend) !== 0n ? `<small>davon unbestätigt: ${fmtCoin(BigInt(b.pend), w.coin)} ${w.coin}</small><br>` : ""}
      <small class="${b?.err || !b || hold ? "warn" : ""}">${b ? (b.err || hold ? "Nicht aktuell, Stand " : "Stand ") + when(b.t) : hold ? "Abfrage pausiert" : busy ? "wird geladen" : "Keine Antwort von der Quelle"}</small></div>
      <p class="keyhint">${I.lock}<span>Der Schlüssel zu dieser Adresse gehört in AySafe oder auf deine Hardware-Wallet. AyWallet kennt ihn nicht.</span></p>
      <div class="qr" role="img" aria-label="QR-Code der Adresse">${c.createSvgTag({ scalable: true, margin: 0 })}</div><p class="mono addr">${esc(w.addr)}</p>
      <button class="btn" data-a="copy">Adresse kopieren</button>
      <h2>Letzte Bewegungen</h2>${hold ? '<p class="note">Abfrage pausiert.</p>' : h === undefined ? '<p class="note">wird geladen</p>' : h === "err" ? '<p class="note warn">Der Verlauf ist gerade nicht erreichbar.</p>' : !h.length ? '<p class="note">Noch keine Bewegungen.</p>' : h.map((t) => `<div class="row"><span class="main"><strong>${!t.ok ? "Fehlgeschlagen" : t.d > 0n ? "Eingang" : t.d < 0n ? "Ausgang" : "Ohne Betrag"}</strong><span class="mut">${t.t ? when(t.t * 1000) : "noch unbestätigt"}</span></span><span class="amt ${t.d > 0n ? "in" : ""}">${t.d > 0n ? "+" : ""}${fmtCoin(t.d, w.coin)} ${w.coin}<button class="mut" data-a="txid" data-id="${esc(link(t.id))}">Link kopieren</button></span></div>`).join("")}
      ${w.coin === "ETH" ? '<p class="note">Gezeigt wird nur Ether, ohne Netzwerkgebühr. Token und Beträge aus Verträgen fehlen hier noch.</p>' : '<p class="note">Viele Bitcoin-Wallets nutzen für jede Zahlung eine neue Adresse. Diese Anzeige gilt nur für diese eine Adresse.</p>'}
      <h2>Bearbeiten</h2><label>Name<input id="rN" maxlength="40" value="${esc(w.name)}"></label><button class="btn" data-a="ren">Namen speichern</button>
      ${del("Eintrag")}<p class="note">Löschen entfernt nur den Eintrag hier. Deine Coins bleiben unberührt.</p>`;
  },
  set() {
    return `${head("Einstellungen")}<h2>Sicherheit</h2><label>Automatisch sperren nach<select id="sL">${[[30, "30 Sekunden"], [60, "1 Minute"], [120, "2 Minuten"], [300, "5 Minuten"], [900, "15 Minuten"]].map(([s, t]) => `<option value="${s}" ${s === S.lock ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="check"><input type="checkbox" id="sV" ${S.leave ? "checked" : ""}><span>Sofort sperren, wenn ich die App verlasse oder das Fenster minimiere</span></label><button class="btn" data-a="chpin">PIN ändern</button>
      <div class="stop"><b>Noch keine Sicherung</b><p>Alles liegt nur auf diesem Gerät. Geht es verloren, wird die App gelöscht oder die PIN vergessen, sind die Einträge weg. Behalte wichtige Daten bis zur Sicherungsfunktion zusätzlich in AySafe.</p></div>
      <h2>Krypto</h2><label>Währung<select id="sC">${["EUR", "TRY", "USD", "CHF", "GBP"].map((c) => `<option ${c === S.cur ? "selected" : ""}>${c}</option>`).join("")}</select></label>
      <p class="note">Adressliste auf ein anderes Gerät bringen: hier kopieren, dort einfügen. Enthält nur Krypto-Adressen und Namen.</p><button class="btn" data-a="exp">Adressliste kopieren</button>
      <label>Adressliste einfügen<textarea id="sI" class="mono" spellcheck="false" autocomplete="off"></textarea></label><div id="sE" class="err" role="alert"></div><button class="btn" data-a="imp">Übernehmen</button>
      <p class="note">Guthaben: mempool.space und blockstream.info (Bitcoin), publicnode.com, drpc.org, cloudflare-eth.com und ethplorer.io (Ethereum). Kurse: Coinbase. Diese Dienste sehen die abgefragten Adressen und deine Internet-Adresse. Andere Verbindungen lässt die App nicht zu. Karten und Ausweise werden nie übertragen.</p>
      <h2>Tresor löschen</h2><p class="note">Löscht alle Einträge auf diesem Gerät. Das lässt sich nicht rückgängig machen.</p><button class="btn del" data-a="wipe">Alles löschen</button>
      <p class="note">AyWallet ${__VER__} · AYTECH.NET<br>Gebaut ${__DVER__}. Kurse ohne Gewähr.</p>`;
  },
  wipe() {
    return `${head("Alles löschen")}<p class="note">Alle Karten, Ausweise, Kundenkarten und Adressen auf diesem Gerät werden gelöscht. Es gibt keine Sicherung und kein Zurück. Deine Coins bleiben unberührt.</p><label>Zum Bestätigen LÖSCHEN eintippen<input id="wW" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><div id="fE" class="err" role="alert"></div><button class="btn del" data-a="dowipe">Alles endgültig löschen</button>`;
  },
};
const nav = () => `<nav aria-label="Bereiche"><img src="logo.png" alt="AyWallet">${CATS.map(([k, t, i]) => `<button data-a="cat" data-k="${k}" ${view.n === "list" && view.cat === k ? 'aria-current="page"' : ""}>${i}<span>${t}</span></button>`).join("")}</nav>`;

// ---------- PIN-Feld ----------
const STEP = {
  new1: ["PIN festlegen", "6 Ziffern. Merke sie dir gut: Niemand kann sie zurücksetzen."], new2: ["PIN wiederholen", "Zur Sicherheit noch einmal."], open: ["PIN eingeben", ""],
  old: ["Bisherige PIN", ""], chg1: ["Neue PIN", "6 Ziffern"], chg2: ["Neue PIN wiederholen", ""],
};
function padHtml() {
  const [t, sub] = STEP[pad.step], w = pad.wait > Date.now() ? Math.ceil((pad.wait - Date.now()) / 1000) : 0;
  const line = w ? `Zu viele Versuche. Noch ${w >= 60 ? Math.ceil(w / 60) + " Min." : w + " s"} warten.` : pad.msg || sub;
  return `<div class="lock"><img src="logo.png" alt="AyWallet, Powered by Aytech.net"><div class="pad"><h1>${t}</h1><p class="${w || pad.msg ? "warn" : "mut"}" role="alert">${line}</p><div class="pins" aria-label="${pad.pin.length} von 6 Ziffern">${[0, 1, 2, 3, 4, 5].map((i) => `<i class="${i < pad.pin.length ? "on" : ""}"></i>`).join("")}</div>
    <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-a="key" data-n="${n}">${n}</button>`).join("")}<span></span><button data-a="key" data-n="0">0</button><button data-a="key" data-n="x" aria-label="Letzte Ziffer löschen">${I.del}</button></div>
    ${pad.step === "open" ? '<button class="link" data-a="forgot">PIN vergessen?</button>' : S ? '<button class="link" data-a="padoff">Abbrechen</button>' : ""}</div></div>`;
}
const weak = (p) => /^(\d)\1+$/.test(p) || "0123456789".includes(p) || "9876543210".includes(p);
function key(n) {
  if (!pad || pad.work || pad.wait > Date.now()) return;
  if (n === "x") pad.pin = pad.pin.slice(0, -1); else if (pad.pin.length < 6) { pad.pin += n; pad.msg = ""; }
  draw(); if (pad.pin.length === 6) enter();
}
async function enter() {
  const p = pad, pin = p.pin, next = (step, msg = "") => { p.step = step; p.pin = ""; p.msg = msg; };
  p.work = true;
  try {
    if (p.step === "new1" || p.step === "chg1") { if (weak(pin)) next(p.step, "Diese PIN ist zu leicht zu erraten."); else { p.first = pin; next(p.step.replace("1", "2")); } }
    else if (p.step === "new2" || p.step === "chg2") {
      if (pin !== p.first) { p.first = ""; next(p.step.replace("2", "1"), "Die beiden PINs waren verschieden."); }
      else if (p.step === "new2") { await V.setup(pin, fresh()); await enterVault(); return; }
      else { await V.changePin(p.old, pin); if (pad === p) { pad = null; toast("PIN geändert"); } }
    } else if (p.step === "old") { p.old = pin; next("chg1"); }
    else { await V.unlock(pin); await enterVault(); return; }
  } catch (e) {
    if (e.code === "WAIT" || e.code === "WRONG") { next(p.step === "chg2" ? "old" : p.step, e.code === "WRONG" ? (p.step === "chg2" ? "Die bisherige PIN war falsch." : "Falsche PIN") : ""); if (e.wait) p.wait = Date.now() + e.wait; }
    else next(p.step, esc(e.message));
  } finally { p.work = false; }
  draw();
}
async function enterVault() {
  S = V.data(); pad = null; last = Date.now(); view = { n: "list", cat: "all" }; q = ""; onlyFav = false;
  await takeOld(); if (!S) return;
  history.replaceState({ v: view, depth }, ""); draw(); if (S.list.length) sync();
}
/** Adressliste aus 0.1.0 (unverschlüsselt) übernehmen und erst nach dem Speichern dort löschen. */
async function takeOld() {
  let o; try { o = JSON.parse(localStorage.getItem(OLD)); } catch { /* unlesbar: liegen lassen */ }
  if (!o) return;
  for (const w of Array.isArray(o.list) ? o.list : []) addCoin(w?.addr, w?.name);
  if (typeof o.cur === "string" && /^(EUR|TRY|USD|CHF|GBP)$/.test(o.cur)) S.cur = o.cur;
  for (const [k, c] of [["btc", "BTC"], ["eth", "ETH"]]) if (o.own?.[k] && !S.hold.includes(c)) S.hold.push(c); // nie still auf fremde Quellen wechseln
  if (await save()) localStorage.removeItem(OLD);
}
function lockNow() {
  if (!S) return;
  run++; busy = false; S = null; form = null; q = ""; V.lock(); V.native.brightness(-1);
  pad = { step: "open", pin: "", msg: "" }; draw(); if (depth) history.go(-depth);
}
// Auto-Sperre: jede Bedienung verlängert. Nach Ruhezustand zählt die Uhr, nicht der (angehaltene) Timer.
let last = Date.now();
const over = () => S && Date.now() - last >= S.lock * 1000;
for (const t of ["pointerdown", "keydown", "wheel", "touchmove", "input"]) addEventListener(t, (e) => { if (over()) { if (e.cancelable && !/^(wheel|touchmove)$/.test(t)) e.preventDefault(); e.stopPropagation(); lockNow(); } else last = Date.now(); }, { capture: true, passive: t === "wheel" || t === "touchmove" });
setInterval(() => { if (over()) lockNow(); else if (pad?.wait) { if (pad.wait <= Date.now()) pad.wait = 0; draw(); } }, 1000);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { if (S?.leave) lockNow(); return; }
  if (over()) return lockNow();
  if (S?.list.length && !busy && Date.now() - Math.max(0, ...S.list.map((w) => S.bal[w.addr]?.t || 0)) > 60000) sync();
});

// ---------- Zeichnen ----------
function draw() {
  if (pad) { const f = document.activeElement?.dataset?.n; $.className = "locked"; $.innerHTML = padHtml(); if (f) $.querySelector(`[data-n="${f}"]`)?.focus(); return; }
  if (!S) return;
  if ((view.n === "item" || (view.n === "edit" && view.id)) ? !item() : view.n === "coin" && !coin()) view = { n: "list", cat: "all" }; // gelöscht, aber noch im Verlauf
  if (view.n === "edit" && !form) form = { f: view.id ? { ...item()?.f } : { kind: TYPES[view.k].fields.find((d) => d.k === "kind")?.opt[0], ...(view.k === "loy" ? { code: "Barcode (automatisch)" } : {}) } };
  const keep = {}; if (draw.n === view.n) $.querySelectorAll("#rN,#sI").forEach((e) => (keep[e.id] = e.value));
  $.className = ""; $.innerHTML = nav() + `<main>${P[view.n]()}</main>`; draw.n = view.n;
  for (const k in keep) if (el(k)) el(k).value = keep[k];
  const it = view.n === "item" && item(); if (el("code") && it) paintCode(it);
  V.native.brightness(el("code") ? 1 : -1);
}
const FMT = { "EAN-13": "EAN13", "EAN-8": "EAN8", "Code 128": "CODE128", "Code 39": "CODE39", ITF: "ITF" };
function barcode(e, num, code) {
  const v = num.replace(/\s/g, ""), test = (format, val) => { let ok = false; JsBarcode(e, val, { format, displayValue: false, margin: 0, width: 2, height: 90, valid: (x) => (ok = x) }); return ok; };
  try { return code === "Barcode (automatisch)" ? (/^\d{13}$/.test(v) && test("EAN13", v)) || test("CODE128", v) : test(FMT[code], v); } catch { return false; }
}
function paintCode(it) {
  const box = el("code"); let ok = true;
  if (it.f.code === "QR-Code") { try { const c = qrcode(0, "M"); c.addData(it.f.num); c.make(); box.innerHTML = c.createSvgTag({ scalable: true, margin: 0 }); box.classList.add("sq"); } catch { ok = false; } }
  else { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); box.append(s); ok = barcode(s, it.f.num, it.f.code); if (ok) { s.setAttribute("viewBox", `0 0 ${parseFloat(s.getAttribute("width"))} 90`); s.setAttribute("preserveAspectRatio", "none"); s.removeAttribute("width"); s.removeAttribute("height"); s.removeAttribute("style"); } }
  if (!ok) box.remove(); else box.insertAdjacentHTML("beforeend", `<span>${esc(it.f.num)}</span>`);
}

// ---------- Krypto ----------
async function sync() {
  const id = ++run, D = S, cur = S.cur; busy = true; live();
  const jobs = S.list.filter((w) => !S.hold.includes(w.coin)).map(async (w) => {
    try { const b = await balance(w.coin, w.addr); if (id === run) D.bal[w.addr] = { conf: b.conf.toString(), pend: b.pend.toString(), t: Date.now() }; }
    catch { if (id === run && D.bal[w.addr]) D.bal[w.addr].err = true; }
  });
  jobs.push(prices(cur).then((p) => { if (id === run) D.rate = { cur, ...p }; }, () => { if (id === run && D.rate) D.rate.err = true; }));
  await Promise.all(jobs); if (id !== run || S !== D) return;
  busy = false; save(); live();
}
const live = () => { if (view.n === "list") refresh(); else if (view.n === "coin" && !pad) draw(); };
async function loadTx() {
  const v = view, w = coin(); if (!w || S.hold.includes(w.coin)) return;
  let r; try { r = await txs(w.coin, w.addr); } catch { r = "err"; }
  if (S && view === v) { view.tx = r; draw(); }
}
async function copy(t, m) { try { await navigator.clipboard.writeText(t); toast(m); } catch { toast("Kopieren nicht möglich"); } }
const newId = () => crypto.randomUUID();
function addCoin(a, name) {
  const p = parseAddress(a); if (p.err) return p;
  if (S.list.some((w) => w.addr === p.addr)) return { err: "Diese Adresse steht schon in der Liste." };
  S.list.push({ id: newId(), coin: p.coin, addr: p.addr, name: String(name || "").trim().slice(0, 40) || COINS[p.coin].name }); return {};
}
const err = (h, id = "fE") => (el(id).innerHTML = h);
const STOP = '<div class="stop"><b>Halt! Das sieht nach Seed-Wörtern oder einem privaten Schlüssel aus.</b><p>Die Eingabe wurde gelöscht und nicht gespeichert. Solche Daten gehören nur in AySafe. Falls du sie kopiert hattest, leere auch die Zwischenablage.</p></div>';
const secret = (id, box) => { el(id).value = ""; if (form) delete form.f[id.slice(2)]; err(STOP, box); };

// ---------- Aktionen ----------
const LOCKED = { // auch ohne offenen Tresor erlaubt
  key: (b) => key(b.dataset.n), padoff() { pad = null; draw(); },
  forgot() { pad = null; $.className = "locked"; $.innerHTML = `<main>${P.wipe().replace('data-a="back"', 'data-a="relock"').replace("<p", '<p class="note">Die PIN kann niemand zurücksetzen, auch AYTECH.NET nicht. Du kannst nur neu anfangen.</p><p')}</main>`; },
  async relock() { pad = { step: "open", pin: "", msg: "", wait: Date.now() + await V.waitLeft() }; draw(); },
  async dowipe() {
    if (val("wW").trim().toUpperCase() !== "LÖSCHEN") return err("Bitte genau LÖSCHEN eintippen.");
    run++; S = null; busy = false;
    try { await V.destroy(); localStorage.removeItem(OLD); } catch (e) { pad = { step: "open", pin: "", msg: "Löschen nicht vollständig: " + esc(e.message) }; return draw(); }
    pad = { step: "new1", pin: "", msg: "" }; draw(); if (depth) history.go(-depth);
  },
};
const A = {
  back, sync() { sync(); if (view.n === "coin") loadTx(); }, set: () => go({ n: "set" }), wipe: () => go({ n: "wipe" }), lock: lockNow,
  cat(b) { const v = { n: "list", cat: b.dataset.k }; if (view.n === "list" && view.cat === v.cat) return; if (view.n === "list") swap(v); else go(v); },
  favs() { onlyFav = !onlyFav; draw(); },
  new() { view.cat === "all" ? go({ n: "pick" }) : A.add({ dataset: { k: view.cat } }); },
  add(b) { const k = b.dataset.k, v = k === "coin" ? { n: "addcoin" } : { n: "edit", k }; view.n === "pick" ? swap(v) : go(v); },
  open: (b) => go({ n: "item", id: b.dataset.id }), coin(b) { go({ n: "coin", id: b.dataset.id }); loadTx(); },
  edit: () => go({ n: "edit", k: item().k, id: view.id }),
  async fav() { const x = item() || coin(); x.fav = !x.fav; draw(); await save(); },
  eye(b) { const s = (view.show ||= {}); s[b.dataset.k] = !s[b.dataset.k]; draw(); },
  eyeall() { const sec = fieldsOf(item()).filter((d) => d.s && item().f[d.k]), on = !sec.every((d) => view.show?.[d.k]); view.show = Object.fromEntries(sec.map((d) => [d.k, on])); draw(); },
  peek(b) { const i = b.previousElementSibling, on = i.classList.toggle("dots"); b.innerHTML = on ? I.eye : I.eyeoff; b.setAttribute("aria-label", on ? "Anzeigen" : "Verdecken"); },
  async copyf(b) {
    const it = item(), d = fieldsOf(it).find((x) => x.k === b.dataset.k), v = it.f[d.k];
    if (!d.s) return copy(d.t === "date" ? show(d, v) : v, "Kopiert");
    try { await V.native.copySecret(v, CLIP); toast(`Kopiert, wird nach ${CLIP / 1000} Sekunden geleert`); } catch { toast("Kopieren nicht möglich"); }
  },
  async save() {
    const r = clean(view.k, form.f); if (r.err === "secret") return secret("f_" + r.field);
    if (r.err) return err(esc(r.err));
    if (view.k === "loy" && r.f.code !== "Kein Code" && r.f.code !== "QR-Code" && !barcode(document.createElementNS("http://www.w3.org/2000/svg", "svg"), r.f.num, r.f.code)) return err("Diese Nummer passt nicht zum gewählten Barcode. Wähle „Barcode (automatisch)“ oder „QR-Code“.");
    if (r.soft && form.soft !== r.soft) { form.soft = r.soft; return err(esc(r.soft) + " Bitte prüfen. Stimmt sie so, noch einmal auf Speichern tippen."); }
    const it = view.id && item(), old = it && it.f; let x;
    if (it) it.f = r.f; else S.items.push(x = { id: newId(), k: view.k, f: r.f });
    if (await save()) { if (S) back(); } else if (S) { if (it) it.f = old; else S.items.splice(S.items.indexOf(x), 1); }
  },
  async savecoin() {
    if (hasSecret(val("fN")) || looksSecret(val("fN"))) return secret("fN");
    const r = addCoin(val("fA"), val("fN")); if (r.err === "secret") return secret("fA");
    if (r.err) return err(esc(r.err));
    if (await save() && S) { swap({ n: "list", cat: "coin" }); sync(); }
  },
  copy: () => copy(coin().addr, "Adresse kopiert"), txid: (b) => copy(b.dataset.id, "Link kopiert"),
  async ren() { const n = val("rN").trim(); if (!n || hasSecret(n) || looksSecret(n)) return toast("Bitte einen normalen Namen eingeben"); coin().name = n; if (await save() && S) { draw(); toast("Gespeichert"); } },
  async del() {
    if (!view.sure) { view.sure = true; return draw(); }
    const w = coin(); if (w) { S.list.splice(S.list.indexOf(w), 1); delete S.bal[w.addr]; } else S.items.splice(S.items.indexOf(item()), 1);
    if (await save() && S) back();
  },
  async unhold() { S.hold = []; await save(); if (!S) return; draw(); A.sync(); },
  chpin() { pad = { step: "old", pin: "", msg: "" }; draw(); },
  exp: () => (S.list.length ? copy(S.list.map((w) => `${w.addr} ${w.name}`).join("\n"), "Adressliste kopiert") : toast("Die Liste ist leer")),
  async imp() {
    const t = val("sI"); if (looksSecret(t) || hasSecret(t)) return secret("sI", "sE");
    let n = 0, bad = 0, dup = 0;
    for (const l of t.split(/\n/).map((x) => x.trim()).filter(Boolean)) { const [a, ...r] = l.split(/\s+/), x = addCoin(a, r.join(" ")); if (!x.err) n++; else if (/steht schon/.test(x.err)) dup++; else bad++; }
    el("sI").value = ""; await save(); if (!S) return; err(`${n} übernommen, ${dup} schon vorhanden, ${bad} ungültig.`, "sE"); if (n) sync();
  },
};
$.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (!b) return; const a = b.dataset.a; if (LOCKED[a]) LOCKED[a](b); else if (S && !pad) A[a](b); });
$.addEventListener("input", (e) => {
  const t = e.target; if (!S) return;
  if (t.id === "q") { q = t.value; refresh(); }
  if (t.dataset.f && form) { form.f[t.dataset.f] = t.value; if (t.dataset.f === "kind") { draw(); el("f_kind").focus(); } }
});
$.addEventListener("change", async (e) => {
  const t = e.target; if (!S) return;
  if (t.id === "sC") { S.cur = t.value; await save(); if (S?.list.length) sync(); }
  if (t.id === "sL") { S.lock = +t.value; save(); }
  if (t.id === "sV") { S.leave = t.checked; save(); }
});
document.addEventListener("keydown", (e) => {
  if (pad) { if (/^\d$/.test(e.key)) key(e.key); else if (e.key === "Backspace") key("x"); return; }
  if (e.key !== "Enter" || !S || e.target.tagName !== "INPUT") return;
  if (view.n === "edit") A.save(); else if (view.n === "addcoin") A.savecoin();
});

history.replaceState({ v: view, depth: 0 }, "");
(async () => {
  try {
    if (!V.usable()) throw new Error("Die Verbindung zum Gerätespeicher fehlt. Bitte die App neu starten.");
    pad = { step: (await V.exists()) ? "open" : "new1", pin: "", msg: "", wait: Date.now() + await V.waitLeft() }; draw();
  } catch (e) { $.className = "locked"; $.innerHTML = `<main><h1>AyWallet kann nicht starten</h1><p class="warn">${esc(e.message)}</p></main>`; }
})();
