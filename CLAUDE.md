# AyWallet: Übergabe und Regeln (Stand 28.12.2026)

Projekt von Hamit ("Hamit abi", Claude heißt bei ihm "Mimi"), Dachmarke AYTECH.NET. Sprache: Deutsch, einfache Worte, kurze Antworten.
Schwester-App: AySafe (Repo `AyTech-2067/aytech-cardsafe`, neuester Stand auf Branch `claude/grundgeruest`, Ver. 0.57.0).

## Entscheidungen von Hamit
- Weg A: eigene Wallet-App für Windows und Android, Schlüssel nur auf dem eigenen Gerät.
- AyWallet und AySafe bleiben ZWEI Apps, aber verbunden: AySafe bewahrt Schlüssel auf und gibt frei (ohne Internet), AyWallet zeigt an, bereitet vor und sendet.
- Logo passend zu AySafe (gebürsteter Stahl, blaues Glas, Montserrat): `design/logo.mjs`.
- Hamit hat einen ausführlichen Prompt für den Ausbau zur Tresor-Brieftasche geschickt (Inhalt unten).

## Offen: noch NICHT von Hamit bestätigt
Frage an ihn: "0.2.0 so bauen, mit den Seed-Wörtern nur in AySafe?" Zuerst seine Antwort abwarten.
Sein Prompt nennt Seed-Phrasen und Private Keys in AyWallet. Empfehlung von Claude: nur in AySafe, weil AyWallet Internet hat; in AyWallet nur der Hinweis "Schlüssel liegt in AySafe".

## Vorschlag 0.2.0
- Tresor mit PIN, Auto-Sperre (einstellbar, z. B. 2 Min.), Kern aus AySafe `src/vault.js` übernehmen, nichts Eigenes erfinden. Bestehende Adressliste aus `localStorage` in den Tresor übernehmen und dort löschen.
- Bankkarten: Nummer, IBAN, BIC, Ablauf, CVV, PIN; verdeckt mit Anzeigen und Kopieren; Kartenbild im dunklen Design.
- Ausweise: Reisepass, Personalausweis, Führerschein, Fahrzeugschein; Nummer, Gültigkeit, Ablauf-Warnung.
- Kundenkarten: Name, Nummer, Barcode oder QR.
- Krypto-Anzeige (0.1.0) bleibt eigener Bereich.
- Suche über alles, Filter nach Kategorie, Favoriten. Zwischenablage nach dem Kopieren geheimer Felder leeren.
- CSP `connect-src` auf feste Dienste begrenzen (heute `https:` wegen eigener Quellen); eigene Quellen entfallen dann oder brauchen eine andere Lösung.
- Android: FLAG_SECURE, Schlüssel im Keystore wie in AySafe.
- Danach 0.3.0: YubiKey, verschlüsselte Scans/Dateien, verschlüsselter Export/Import. Später: Senden über AySafe, zuerst nur Testnetz. Echte Coins erst nach unabhängiger Prüfung (1.0.0).

## Design aus dem Prompt (Titan und Bronze)
Hintergrund #0E0E10, Seitenleiste #141416, Karten/Eingaben #1B1B1F, Akzent #C9A86A, Text #FFFFFF, Nebentext #9CA3AF (Kontrast prüfen), Warnung #D95B5B,
Rahmen 1px rgba(255,255,255,.08), flache Linien-Symbole (Lucide-Stil), keine Neonfarben, keine Verläufe. Oberfläche komplett Deutsch.
Der heutige Stand nutzt noch Graphit und Kupfer wie AySafe. Kein React/Tailwind nötig, Fundament bleibt (JS + esbuild, Capacitor, Tauri 2).

## Feste Regeln
- Keine echten Karten-, Ausweis- oder Wallet-Daten in Repo, Tests, Chat oder Bildern. Hamit nie nach Passwörtern, PINs oder Seed-Wörtern fragen.
- Keine selbst geschriebene Kryptografie. Fehler nie als Guthaben 0 zeigen. Eigene Quelle weicht nie still auf fremde aus.
- Wallet-Schlüssel sind vom AySafe-Abgleich ausgenommen. Keine "Passwort vergessen"-Hilfe durch uns.

## Arbeiten
- `npm ci && npm test`. Oberflächentest mit vorhandenem Browser: `CHROME=/pfad/zu/chrome npm test`. Die Capacitor-CLI braucht Node 24.
- Jeder Push auf `main` oder `claude/**` baut über GitHub Actions `AyWallet_<Version>_Android.apk` und `_Windows.exe` (Artefakte des Laufs). Neue Version: `node scripts/version.mjs --bump` oder `--fix`.
- Fertige Dateien auf Hamits PC: `D:\Desktop\D-ORDNER VER.1\2. Sicherung\Aytech App\AyWallet\{Android,Windows,Vorlagen,Projektstart}`.
- Live geprüft am 28.12.2026: mempool.space, blockstream.info, publicnode, drpc, cloudflare-eth, Ethplorer (freekey), Coinbase-Kurse. blockscout blockt Abfragen, llamarpc war gestört.

## Stand 0.1.0
Gebaut und auf GitHub grün, auf echten Geräten noch nicht bestätigt. Nur ansehen: BTC/ETH-Guthaben, Verlauf, Kurse, QR, Liste kopieren/einfügen. Fehlt: Token, xpub, PIN.
