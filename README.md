# AyWallet – AYTECH.NET

Digitale Brieftasche hinter einer PIN: Bankkarten, Ausweise, Kundenkarten und Krypto-Guthaben (nur ansehen). Windows und Android, eine gemeinsame Versionsnummer.

**Regeln**
- Seed-Wörter und private Schlüssel gibt es nur in AySafe. Eingaben, die danach aussehen, werden abgewiesen und gelöscht.
- Keine eigene Kryptografie: Tresor-Kern aus AySafe (WebCrypto AES-256-GCM, PBKDF2, Geräteschlüssel aus Android Keystore bzw. Windows DPAPI), Adressprüfung mit @noble/hashes und @scure/base.
- Verbindungen nur zu den fest eingetragenen Diensten (`connect-src` in `src/index.html`, ein Test gleicht das mit `src/api.js` ab). Karten und Ausweise werden nie übertragen.
- Fehler werden als „nicht aktuell“ angezeigt, nie als Guthaben 0.
- In Repo und Tests nur öffentliche Beispielnummern.

**Plan:** 0.2.0 Tresor, Karten, Ausweise, Kundenkarten · 0.3.0 verschlüsselte Sicherung, YubiKey, Scans · später Senden über AySafe, zuerst nur Testnetz · 1.0.0 echte Coins erst nach unabhängiger Prüfung.

**Aufbau:** `src/vault.js` Tresor · `src/items.js` Felder, Prüfungen, Suche · `src/coins.js` Adressen, Geheimdaten-Erkennung · `src/api.js` Abfragen · `src/app.js` Oberfläche · `android/` Capacitor mit `AyWalletPlugin` · `desktop/` Tauri 2 (`devkey.rs`, `clip.rs`)

```
npm ci && npm test
npx cap sync android && cd android && ./gradlew assembleDebug   # Node 24, JDK 21, Android SDK
cd desktop && npx tauri build
```
`android/app/aywallet-debug.keystore` ist nur für Test-APKs, nicht der Play-Store-Schlüssel.
