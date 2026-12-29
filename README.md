# Unsere Küche – Haushaltsassistentin fürs iPhone

Rezepte, Wochenplan, automatische Einkaufsliste und Vorrat (Kühlschrank, Tiefkühl, Vorratsschrank) – mit Spracheingabe.
**Komplett gratis**, kein Abo, keine App-Store-App. Läuft im Safari und liegt wie eine echte App am Home-Bildschirm.

| Baustein | Wie | Kosten |
|---|---|---|
| App | Web-App (HTML/CSS/JavaScript, kein Build) | 0 € |
| Hosting | GitHub Pages | 0 € |
| Sync zwischen zwei iPhones | Google Firebase, Gratis-Tarif „Spark“ (optional) | 0 € |
| KI | Google Gemini, Gratis-Schlüssel (optional) | 0 € |
| Sprache | eingebaute Spracherkennung von Safari + Diktier-Mikrofon der iPhone-Tastatur | 0 € |

Die App funktioniert **ohne KI** und **ohne Sync** – beides kann man später dazuschalten.

---

## 1. Online stellen (GitHub Pages, ca. 5 Minuten)

1. Auf [github.com](https://github.com) anmelden → rechts oben **＋ → New repository**.
   Name z. B. `kueche`, **Public** wählen (Pages ist gratis nur für öffentliche Repos – es liegen dort nur die App-Dateien, **keine** eurer Daten), **Create repository**.
2. Auf der leeren Repo-Seite **„uploading an existing file“** anklicken und den **Inhalt** dieses Ordners hineinziehen
   (alle Dateien und Ordner: `index.html`, `css`, `js`, `icons`, `manifest.webmanifest`, `sw.js` …; `.claude` und `tests.html` sind egal). **Commit changes**.
3. **Settings → Pages** → bei „Branch“ `main` und `/ (root)` wählen → **Save**.
4. Nach 1–2 Minuten steht oben der Link, z. B. `https://DEIN-NAME.github.io/kueche/`.

> Tipp: Statt Hochladen per Browser geht auch `git push` – Claude kann das auf Wunsch einrichten.

## 2. Aufs iPhone holen

1. Den Link in **Safari** öffnen.
2. Teilen-Knopf **⬆︎ → „Zum Home-Bildschirm“** → Hinzufügen.
3. Ab jetzt über das Icon „Unsere Küche“ starten – Vollbild, wie eine App, funktioniert auch offline.

**Wichtig ohne Sync:** Daten liegen dann nur auf *diesem* iPhone. Darum entweder Sync einrichten (Schritt 3) oder in den Einstellungen regelmäßig **Sichern** (z. B. in iCloud Drive).

## 3. Synchronisierung zwischen zwei iPhones einrichten (Firebase, ca. 15 Minuten)

1. [console.firebase.google.com](https://console.firebase.google.com) mit einem Google-Konto öffnen → **Projekt erstellen** (Name z. B. `unsere-kueche`, Google Analytics **aus**). Tarif bleibt **Spark (kostenlos)** – keine Kreditkarte nötig.
2. **Build → Authentication → Get started → E-Mail/Passwort** aktivieren.
   Dann **Users → Add user**: für jede Person E-Mail + eigenes, langes Passwort (mindestens 12 Zeichen, nirgends sonst verwendet).
   Danach **Settings → User actions**: Häkchen bei **„Enable create (sign-up)“** entfernen → **Save**. So kann sich niemand Fremder ein Konto anlegen.
3. **Build → Firestore Database → Create database** → Standort **europe-west** (z. B. `eur3` oder `europe-west3 Frankfurt`) → „Start in **production mode**“.
4. Reiter **Rules**: Inhalt der Datei [`firestore.rules`](firestore.rules) hineinkopieren, **die zwei Beispiel-E-Mails durch eure echten ersetzen**, **Publish**.
5. Zahnrad **⚙ Projekteinstellungen → Allgemein → Meine Apps → `</>` (Web)** → Name „Küche“ → registrieren.
   Es erscheint ein Block `const firebaseConfig = { apiKey: …, … }`.
6. Diesen Block in [`js/config.js`](js/config.js) statt `export const firebaseConfig = null;` einsetzen
   (also `export const firebaseConfig = { apiKey: "…", … };`) und die Datei auf GitHub neu hochladen.
7. **Authentication → Settings → Authorized domains → Add domain**: `DEIN-NAME.github.io`.
8. App am iPhone neu öffnen → Anmeldebildschirm → mit der eigenen E-Mail anmelden. Fertig: Was eine Person abhakt, sieht die andere sofort.

> Der `apiKey` von Firebase ist kein Geheimnis – er darf öffentlich im Code stehen. Geschützt sind eure Daten durch die Regeln aus Schritt 4 (nur eure zwei E-Mails dürfen lesen/schreiben).

**Schon Daten im lokalen Modus?** Vorher in den Einstellungen **Sichern**, nach der Anmeldung **Einspielen**.

## 4. KI dazuschalten (optional, gratis)

1. [aistudio.google.com/apikey](https://aistudio.google.com/apikey) mit einem Google-Konto öffnen → **Create API key**.
2. In der App: ⚙️ **Einstellungen → KI → Schlüssel einfügen → Testen → Speichern**.
   Mit Sync gilt der Schlüssel automatisch für beide iPhones.

Was die KI zusätzlich kann: freie, unsortierte Sätze besser verstehen und **neue Rezeptideen** aus dem Vorrat vorschlagen.
Hinweis: Was die KI lesen soll (Texte, Links, Fotos), geht an Google. Laut den Gemini-Bedingungen (Stand 23.03.2026) wird es im EWR nicht zur Verbesserung der Google-Produkte verwendet, aber für begrenzte Zeit gespeichert, um Missbrauch zu erkennen.
Falls Google das Modell umbenennt: in den Einstellungen unter „Erweitert“ ein aktuelles Modell eintragen (z. B. `gemini-2.5-flash`).

---

## So spricht man mit der App

Mikrofon-Knopf (unten rechts) → sprechen → **Weiter** → Prüfen → Speichern. Vor dem Speichern lässt sich alles korrigieren.
Klappt der Mikrofon-Knopf am iPhone nicht, einfach ins Textfeld tippen und das **🎤 der Tastatur** verwenden.

| Gesagt | Ergebnis |
|---|---|
| „Ich habe noch drei Paprika, zwei Zucchini, Feta, Eier und einen Becher Sauerrahm.“ | 5 Lebensmittel im Kühlschrank |
| „Im Gefrierschrank: ein halbes Kilo Faschiertes“ | 0,5 kg Faschiertes, Tiefkühl |
| „Joghurt läuft am 14.12. ab“ | mit Ablaufdatum |
| „Milch, Brot und 500 g Topfen auf die Einkaufsliste“ | 3 Artikel, nach Supermarkt sortiert |
| „Die Milch ist aus und die Paradeiser sind aufgebraucht“ | aus dem Vorrat entfernt |
| „Montag Mittag Spaghetti Bolognese, Freitag abends Gemüsecurry für 3 Personen“ | 2 Mahlzeiten im Wochenplan (mit euren Rezepten verknüpft) |
| „Rezept für Topfenpalatschinken für 4 Personen. Zutaten: … Zubereitung: … dann … zum Schluss …“ | neues Rezept mit Zutaten & Schritten |

Die App lernt mit: Ordnet ihr etwas einem anderen Lagerort oder Supermarkt-Bereich zu, merkt sie sich das.

## Rezepte übernehmen und drucken

- **Rezepte → 📷 Aus Foto**: gedruckte oder handgeschriebene Rezepte (braucht die KI).
- **Rezepte → 🔗 Aus Link**: Rezept von einer Webseite (braucht die KI; klappt nicht bei jeder Seite).
- **Rezepte → 📕 Buch/PDF** bzw. im Rezept **🖨️ Drucken / PDF**.
- **Original aufheben**: im Rezept unter ✎ „Original-Rezept“ beliebig viele Bilder dazulegen; sie erscheinen im Rezept und im PDF.
- **Instagram/TikTok**: Screenshot machen und „Aus Foto“ verwenden.
- **Kategorien**: Vorspeise, Suppe, Salat, Hauptspeise, Dessert, Kuchen, Torte, Kekse – beim Rezept wählbar und oben als Filter. Was ihr selbst anhakt, bleibt so. „Vegetarisch/Vegan“ gibt es nur bei Vorspeisen und Hauptspeisen.
- **Rezepte einordnen**: Knopf unter den Filtern. Zeigt Vorschläge für alle Rezepte (mit KI-Schlüssel genauer), übernommen wird erst nach „Übernehmen“; rücknehmbar.
- **Torten & Kuchen**: „Ergibt Stück“ – dann wird nicht nach Personen umgerechnet.
- Gerichte im Wochenplan stehen automatisch auf der Einkaufsliste; beim Ändern oder Löschen verschwinden ihre Mengen wieder.

## Ablauf im Alltag

1. Rezepte einmal einsprechen (oder Beispielrezepte laden).
2. **Woche**: Gerichte eintragen – beim Tippen kommen passende Vorschläge, zuerst die, für die schon am meisten zu Hause ist.
3. **Einkauf → Aus Wochenplan**: Zutaten werden zusammengerechnet, der Vorrat abgezogen, Grundzutaten (Salz, Öl …) landen unter „Schon zu Hause“.
4. Im Supermarkt abhaken → **Fertig** → Gekauftes wandert automatisch in den Vorrat.
5. **Vorrat / Start**: „Was kann ich kochen?“ zeigt, was vorhanden ist, was fehlt und was bald weg muss.

---

## Für Technik-Interessierte

```
index.html            App-Hülle mit Tab-Leiste
css/app.css           Design (Creme, Beige, Salbei)
js/app.js             Seitenwechsel, Klicks
js/store.js           Speichern: lokal (IndexedDB) oder Firebase
js/parser.js          Spracherkennung ohne KI (Mengen, Einheiten, Absicht, Rezepte, Wochenplan)
js/data/lebensmittel.js  ~200 Lebensmittel inkl. österreichischer Begriffe
js/shopping.js        Einkaufsliste erzeugen, Mengen umrechnen
js/suggest.js         Rezeptvorschläge aus dem Vorrat
js/ai.js              Gemini-Anbindung (optional)
js/voice.js           Mikrofon
js/views/*            die einzelnen Bildschirme
tests.html            Selbsttest der Erkennung (im Browser öffnen)
```

Lokal testen: im Ordner `python -m http.server 8321` und `http://localhost:8321` öffnen.
Nach Änderungen an den Dateien in `sw.js` die Versionsnummer (`CACHE`) um eins erhöhen, damit die iPhones die neue Version sicher laden.
