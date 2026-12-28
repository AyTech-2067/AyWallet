# AyWallet: Übergabe und Regeln (Stand 28.12.2026)

Projekt von Hamit ("Hamit abi", Claude heißt bei ihm "Mimi"), Dachmarke AYTECH.NET. Sprache: Deutsch, einfache Worte, kurze Antworten.
Schwester-App: AySafe (Repo `AyTech-2067/aytech-cardsafe`, neuester Stand auf Branch `claude/grundgeruest`, Ver. 0.57.0).

## Entscheidungen von Hamit
- Weg A: eigene Wallet-App für Windows und Android, Schlüssel nur auf dem eigenen Gerät.
- AyWallet und AySafe bleiben ZWEI Apps, aber verbunden: AySafe bewahrt Schlüssel auf und gibt frei (ohne Internet), AyWallet zeigt an, bereitet vor und sendet.
- Logo passend zu AySafe (gebürsteter Stahl, blaues Glas, Montserrat): `design/logo.mjs`.
- Hamit hat einen ausführlichen Prompt für den Ausbau zur Tresor-Brieftasche geschickt.
- 28.12.2026: Seed-Wörter und private Schlüssel kommen nur in AySafe, nicht in AyWallet. 0.2.0 in diesem Umfang freigegeben.

## Stand 0.2.0
- Tresor (`src/vault.js`, Kern aus AySafe): PIN 6 Ziffern, Auto-Sperre 30 s bis 15 Min. (Standard 2 Min.), wahlweise sofort beim Verlassen. Ein verschlüsselter Datensatz in IndexedDB "aywallet". Wartezeit nach 5 Fehlversuchen.
- Adressliste aus 0.1.0 wird nach dem ersten Entsperren übernommen und dann aus `localStorage` gelöscht.
- Bankkarten, Ausweise, Kundenkarten (Barcode/QR), Suche (nie über CVV/PIN), Favoriten, "Bald fällig" (Karten 60, Ausweise 90, Reisepass 180 Tage).
- Eigene Quellen entfallen (CSP feste Dienste). Wer eine hatte, muss die eingebauten Dienste erst bestätigen (`S.hold`).
- Zwischenablage: geheime Felder nach 30 s leeren. Android kann das verzögern, solange die App im Hintergrund angehalten ist.
- Fehlt die Verbindung zum Geräteschlüssel, startet die App nicht (nie still ein schwächerer Tresor).
- Auf echten Geräten noch nicht bestätigt.

## Als Nächstes 0.3.0
Zuerst verschlüsselter Export/Import (heute gibt es KEINE Sicherung), dann Fingerabdruck, YubiKey, verschlüsselte Scans. Später: Senden über AySafe, zuerst nur Testnetz. Echte Coins erst nach unabhängiger Prüfung (1.0.0).

## Design aus dem Prompt (Titan und Bronze)
Hintergrund #0E0E10, Seitenleiste #141416, Karten/Eingaben #1B1B1F, Akzent #C9A86A, Text #FFFFFF, Nebentext #9CA3AF (Kontrast prüfen), Warnung #D95B5B,
Rahmen 1px rgba(255,255,255,.08), flache Linien-Symbole (Lucide-Stil), keine Neonfarben, keine Verläufe. Oberfläche komplett Deutsch.
Seit 0.2.0 umgesetzt (`src/app.css`). Kein React/Tailwind nötig, Fundament bleibt (JS + esbuild, Capacitor, Tauri 2).

## Feste Regeln
- Keine echten Karten-, Ausweis- oder Wallet-Daten in Repo, Tests, Chat oder Bildern. Hamit nie nach Passwörtern, PINs oder Seed-Wörtern fragen.
- Keine selbst geschriebene Kryptografie. Fehler nie als Guthaben 0 zeigen. Eigene Quelle weicht nie still auf fremde aus.
- Wallet-Schlüssel sind vom AySafe-Abgleich ausgenommen. Keine "Passwort vergessen"-Hilfe durch uns.

## Arbeiten
- `npm ci && npm test`. Oberflächentest mit vorhandenem Browser: `CHROME=/pfad/zu/chrome npm test`. Die Capacitor-CLI braucht Node 24.
- Jeder Push auf `main` oder `claude/**` baut über GitHub Actions `AyWallet_<Version>_Android.apk` und `_Windows.exe` (Artefakte des Laufs). Neue Version: `node scripts/version.mjs --bump` oder `--fix`.
- Fertige Dateien auf Hamits PC: `D:\Desktop\D-ORDNER VER.1\2. Sicherung\Aytech App\AyWallet\{Android,Windows,Vorlagen,Projektstart}`.
- Live geprüft am 28.12.2026: mempool.space, blockstream.info, publicnode, drpc, cloudflare-eth, Ethplorer (freekey), Coinbase-Kurse. blockscout blockt Abfragen, llamarpc war gestört.
