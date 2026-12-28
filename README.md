# AyWallet – AYTECH.NET

Bitcoin- und Ethereum-Guthaben ansehen, ohne Schlüssel. Windows und Android, eine gemeinsame Versionsnummer.

**Regeln**
- Diese App kennt nie Schlüssel oder Wiederherstellungswörter. Eingaben, die danach aussehen, werden abgewiesen und gelöscht.
- Schlüssel liegen später nur in AySafe (ohne Internet). AyWallet bereitet vor und sendet, AySafe zeigt an und gibt frei. Schlüssel sind vom AySafe-Abgleich ausgenommen.
- Keine eigene Kryptografie: Adressprüfung mit @noble/hashes und @scure/base (MIT).
- Fehler werden als „nicht aktuell“ angezeigt, nie als Guthaben 0. Eine eigene Quelle weicht nie still auf fremde aus.
- In Repo und Tests nur öffentliche Beispieladressen.

**Plan:** 0.1.0 ansehen · 0.2.0 empfangen/senden über AySafe, nur Testnetz · 0.3.0 Hardware-Wallet · 1.0.0 echte Coins erst nach unabhängiger Prüfung.

**Aufbau:** `src/coins.js` Adressen, Beträge, Geheimdaten-Erkennung · `src/api.js` Abfragen · `src/app.js` Oberfläche · `android/` Capacitor · `desktop/` Tauri 2

```
npm ci && npm test
npx cap sync android && cd android && ./gradlew assembleDebug   # Node 24, JDK 21, Android SDK
cd desktop && npx tauri build
```
`android/app/aywallet-debug.keystore` ist nur für Test-APKs, nicht der Play-Store-Schlüssel.
