// Tresor-Kern, übernommen aus AySafe (src/vault.js) und auf das Nötige gekürzt.
//   DEK = zufälliger 256-Bit-Datenschlüssel, verschlüsselt den gesamten Inhalt (AES-256-GCM).
//   PIN -> PBKDF2-SHA256 (310.000 Runden, Salz) -> HMAC mit dem Geräteschlüssel (Android: Keystore, Windows: DPAPI) -> KEK.
//   Der KEK umhüllt den DEK. Aus kopierten Dateien allein lässt sich die PIN deshalb nicht durchprobieren.
//   Gespeichert wird nur Chiffrat (IndexedDB "aywallet"). Klartext gibt es nur im Arbeitsspeicher, solange offen.
const DB = "aywallet", ST = "kv", ITER = 310000;
const te = (s) => new TextEncoder().encode(s), td = (u) => new TextDecoder().decode(u);
const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
const wipe = (u8) => { if (u8) u8.fill(0); };
const error = (msg, code, more) => Object.assign(new Error(msg), { code }, more);

// ---------- Gerätefunktionen: Android-Plugin oder Rust, gleiche Namen ----------
const CP = globalThis.Capacitor, TAURI = globalThis.__TAURI_INTERNALS__;
const NATIVE = !!TAURI || !!CP?.isNativePlatform?.();
/** Nur die Oberflächentests laufen ohne Geräteschlüssel (http://localhost:<Port>). */
const TEST = !NATIVE && location.protocol === "http:" && location.hostname === "localhost" && !!location.port;
/** Fehlt die Verbindung zum Gerät, wird nie still ein schwächerer Tresor angelegt. */
export const usable = () => NATIVE || TEST;
const nat = (method, opts = {}) => (TAURI ? TAURI.invoke("ay", { method, opts }).catch((e) => { throw new Error(String(e?.message || e)); }) : CP.nativePromise("AyWallet", method, opts));
export const native = {
  /** Geheimes kopieren: nicht in den Verlauf der Zwischenablage, nach ms wieder leeren. */
  async copySecret(text, ms) {
    if (NATIVE) return nat("clipCopy", { text, ms });
    await navigator.clipboard.writeText(text);
    setTimeout(async () => { try { if ((await navigator.clipboard.readText()) === text) await navigator.clipboard.writeText(""); } catch { /* nur Test */ } }, globalThis.__clipMs ?? ms);
  },
  /** Helligkeit nur für dieses Fenster (Kundenkarte an der Kasse), -1 = System. Nur Handy. */
  async brightness(level) { if (NATIVE && !TAURI) try { await nat("brightness", { level }); } catch { /* unwichtig */ } },
};

// ---------- Speicher ----------
let dbp = null;
const db = () => (dbp ||= new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(ST);
  r.onsuccess = () => res(r.result); r.onerror = () => { dbp = null; rej(r.error); };
}));
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(ST, mode, mode === "readwrite" ? { durability: "strict" } : undefined), out = fn(t.objectStore(ST));
    t.oncomplete = () => res(out?.result); t.onerror = t.onabort = () => rej(t.error);
  });
}
const get = (k) => tx("readonly", (s) => s.get(k));
const put = (o) => tx("readwrite", (s) => { for (const k in o) s.put(o[k], k); });

// ---------- Krypto ----------
const aes = (raw) => crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
async function seal(key, u8, aad) {
  const iv = rnd(12);
  return { iv: b64(iv), ct: b64(new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: te(aad) }, key, u8))) };
}
const open = async (key, box, aad) => new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv), additionalData: te(aad) }, key, unb64(box.ct)));
async function pinKek(pin, meta) {
  const base = await crypto.subtle.importKey("raw", te(pin), "PBKDF2", false, ["deriveBits"]);
  let k = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unb64(meta.salt), iterations: meta.iter }, base, 256));
  if (meta.dev) { const m = unb64((await nat("deviceMac", { data: b64(k) })).mac); wipe(k); k = m; }
  return k;
}

// ---------- Zustand ----------
let raw = null, key = null, index = null, queue = Promise.resolve();
export const isOpen = () => !!key;
export const data = () => index;
export const exists = async () => !!(await get("meta"));

const pinOk = (p) => { if (!/^\d{6}$/.test(p)) throw error("Die PIN braucht 6 Ziffern", "PIN"); };
export async function setup(pin, content) {
  pinOk(pin);
  if (!usable()) throw error("Gerätespeicher nicht erreichbar", "DEVICE");
  if (await exists()) throw error("Tresor existiert bereits", "EXISTS");
  const meta = { v: 1, salt: b64(rnd(16)), iter: ITER, dev: NATIVE, fails: 0, until: 0 }, r = rnd(32), kek = await pinKek(pin, meta);
  meta.wrap = await seal(await aes(kek), r, "dek"); wipe(kek);
  const k = await aes(r);
  await put({ meta, index: await seal(k, te(JSON.stringify(content)), "index") });
  raw = r; key = k; index = content;
}

/** Wartezeit wie in AySafe: ab 5 Fehlern 30 s, dann jeweils doppelt, höchstens 1 Stunde. */
const pause = (n) => (n < 5 ? 0 : Math.min(3600e3, 30e3 * 2 ** (n - 5)));
export async function waitLeft() { const m = await get("meta"); return m ? Math.max(0, m.until - Date.now()) : 0; }

/** Prüft die PIN und gibt { meta, r } zurück. Der Versuch zählt schon vor der Prüfung, Beenden der App hilft also nicht. */
async function check(pin) {
  const meta = await get("meta");
  if (!meta) throw error("Kein Tresor", "NONE");
  if (Date.now() < meta.until) throw error("Bitte warten", "WAIT", { wait: meta.until - Date.now() });
  const kek = await pinKek(pin, meta); // Gerätefehler zählen nicht als falsche PIN
  meta.fails++; meta.until = Date.now() + pause(meta.fails); await put({ meta });
  let r;
  try { r = await open(await aes(kek), meta.wrap, "dek"); }
  catch { throw error("Falsche PIN", "WRONG", { wait: pause(meta.fails) }); }
  finally { wipe(kek); }
  meta.fails = 0; meta.until = 0; await put({ meta });
  return { meta, r };
}
export async function unlock(pin) {
  const { r } = await check(pin), k = await aes(r), box = await get("index");
  let c; try { c = JSON.parse(td(await open(k, box, "index"))); } catch { wipe(r); throw error("Der Tresor-Inhalt ist beschädigt", "DAMAGED"); }
  raw = r; key = k; index = c;
}
export async function changePin(oldPin, newPin) {
  pinOk(newPin); if (!key) throw error("gesperrt", "LOCKED");
  const { meta, r } = await check(oldPin);
  meta.salt = b64(rnd(16));
  const kek = await pinKek(newPin, meta);
  meta.wrap = await seal(await aes(kek), r, "dek"); wipe(kek); wipe(r);
  await put({ meta });
}
export function lock() { wipe(raw); raw = null; key = null; index = null; }

/** Speichert den Stand von jetzt. Aufträge laufen nacheinander, der letzte Stand gewinnt immer. */
export function save() {
  if (!key) return Promise.reject(error("gesperrt", "LOCKED"));
  const k = key, u = te(JSON.stringify(index));
  const p = queue.then(async () => { const box = await seal(k, u, "index"); wipe(u); await put({ index: box }); });
  queue = p.catch(() => {});
  return p;
}
/** Alles löschen, auch den Geräteschlüssel. */
export async function destroy() {
  lock(); await queue;
  await tx("readwrite", (s) => s.clear());
  if (NATIVE) await nat("wipe");
}
