# Lichtplan – Design

Stand: 2026-12-18

## Zweck und Warum

Eine Web-App fürs iPhone, mit der ein Beleuchter die Lichtpläne seiner Theaterproduktionen
**selbst per Hand eingibt** und beim **Einrichten auf der Bühne** nutzt: Geräte finden, sehen, was wo
hängt (Kanal, Adresse, Filter, Fokus), und den Fortschritt abhaken (gehängt → gepatcht → gerichtet).
Benutzt wird sie mit einer Hand, oft auf der Leiter, im Dunkeln und häufig ohne Netz.

## Ziele

- Schnelle Eingabe per Hand auf dem iPhone
- Übersicht nach Positionen (Zügen) in Hänge-Reihenfolge
- Abhaken pro Gerät: gehängt (H), gepatcht (P), gerichtet (R), mit Fortschritt pro Produktion
- Läuft vollständig offline und ist installierbar auf dem Home-Bildschirm
- Warnung bei überlappenden DMX-Adressen
- Export: CSV, druckbare Geräteliste (über die Druckfunktion als PDF), Backup als Datei samt Wiederherstellung

## Nicht-Ziele (vorerst)

- Cue-/Stimmungsliste
- Grafischer Grundriss bzw. Zeichenwerkzeug
- Sync zwischen Geräten oder mehrere Benutzer, Konten, Server
- Import aus Vectorworks, Lightwright oder Pult-Software
- Steuerung von Lichtpulten

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch funktioniert)

- Die Eingabe ist auf dem Handy mühsam (viele Felder, viel Tippen pro Gerät)
- Datenverlust
- Die App braucht auf der Bühne Netz
- Die App ist im Dunkeln schlecht lesbar oder die Tippflächen sind zu klein

## Rahmenbedingungen

- Zielgerät ist das iPhone mit Safari, als installierte Web-App (PWA). Läuft auch auf dem Desktop.
- Daten nur lokal auf dem Gerät (IndexedDB). Es gibt keinen Server.
- Hosting auf GitHub Pages. Das Repository legt der Nutzer selbst an.
- Oberfläche auf Deutsch.

## Ansätze

| Ansatz | Abwägung |
|---|---|
| **A) PWA auf GitHub Pages** ✅ gewählt | Offline-fähig, installierbar, feste Adresse. Braucht einen GitHub-Account. |
| B) Claude-Artefakt | Kein Hosting nötig, aber Login erforderlich und nicht offline nutzbar. |
| C) Einzelne HTML-Datei | Auf dem iPhone umständlich, Datenspeicherung unzuverlässig. |

Der Nutzer hat **A** gewählt. Ausschlaggebend ist der Offline-Betrieb auf der Bühne.

## Vom Nutzer entschieden

- Web-App, kein natives iOS
- Hauptzweck ist das Einrichten
- Pläne werden per Hand eingegeben, es gibt keinen Import
- Hosting als PWA auf GitHub Pages

## Datenmodell (Vorschlag)

- **Produktion**: Name, Spielstätte, Datum, Notiz
- **Position**: gehört zu einer Produktion. Name (z. B. „1. Zug“, „Portal links“, „Saal-Brücke“) und Reihenfolge
- **Gerätetyp** (global, als Vorlage): Name (z. B. „PAR LED RGBW“), Anzahl DMX-Kanäle, Leistung in Watt, Art (PAR/Profiler/Fresnel/PC/Moving Head/Sonstiges)
- **Gerät**: Position, Platz/Reihenfolge auf der Position, Gerätenummer (Unit #), Kanal (Pult), Gerätetyp, DMX-Universum + Startadresse, Farbfilter, Gobo, Stromkreis/Dimmer, Fokus-Notiz, Foto (optional), Status H/P/R (je ein Boolean), Notiz

## Bildschirme

1. **Produktionen**: Liste mit Fortschrittsbalken („42/60 gerichtet“). Anlegen, duplizieren, löschen.
2. **Produktion, Positionsansicht** (Hauptansicht): Positionen als Abschnitte in Reihenfolge. Pro Gerät eine Zeile
   mit `#  Kanal  Typ  Uni.Adresse  Filter`, rechts drei große Haken-Tasten H/P/R.
   Oben stehen die Suche (Kanal, Adresse, Text) und Filter wie „nicht gehängt / nicht gepatcht / nicht gerichtet“
   und „nur Konflikte“.
3. **Gerätedetail/-bearbeitung**: Alle Felder, Foto aufnehmen, Buttons „Duplizieren“ und „Löschen“.
4. **Mehrere anlegen**: Anzahl, Typ, Position, Startkanal, Startadresse. Kanal zählt +1, Adresse zählt + Kanalanzahl des Typs.
5. **Gerätetypen** verwalten.
6. **Daten**: CSV-Export pro Produktion, Druckansicht (Geräteliste nach Position, hell, für Papier),
   Backup als JSON exportieren und wiederherstellen.

## Regeln

- **Duplizieren**: übernimmt Typ, Position, Filter und Gobo. Kanal wird +1, Adresse + Kanalanzahl, der Status wird zurückgesetzt.
  Das neue Gerät steht direkt hinter dem Original.
- **Adresskonflikt**: Zwei Geräte im selben Universum mit überlappendem Bereich `[Start, Start+Kanäle−1]`
  werden markiert, ebenso ein Bereich über 512 hinaus. Ohne Adresse gibt es keine Prüfung.
- **Doppelter Pult-Kanal** ist erlaubt (mehrere Geräte auf einem Kanal sind üblich), es gibt keine Warnung.
- **Datensicherheit**: `navigator.storage.persist()` wird angefragt. Ein Hinweis zum Backup erscheint, wenn das letzte Backup älter als 7 Tage ist
  und es seitdem Änderungen gab. Gelöschte Produktionen erfordern eine Bestätigung.
- **Darstellung**: dunkles Design mit wenig Weißanteil, Tippflächen ≥ 44 pt, gut lesbare Schrift.
  Die Druckansicht ist hell.

## Technik (Entscheidung von Claude)

- Vite + TypeScript + Preact, IndexedDB über `idb`, Service Worker/Manifest über `vite-plugin-pwa`
- Tests: Vitest für die Logik (Adresse weiterzählen, Konflikte, CSV, Backup), Playwright für einen Rauchtest im mobilen Viewport
- Deployment über GitHub Actions auf GitHub Pages

## Dem Bauenden überlassen

- Genaue Gestaltung und Komponentenaufteilung
- Bildkompression für Fotos (Richtwert: lange Kante ≈ 1280 px, JPEG)
- Routing-Lösung (Hash-Routing reicht für GitHub Pages)
- Reihenfolge der Geräte auf einer Position ändern (Vorschlag: Hoch/Runter-Tasten im Bearbeitungsmodus, kein Drag & Drop auf der Leiter)
- Universum-Standardwert 1
- Format der CSV-Spalten (Semikolon als Trennzeichen, damit Excel auf Deutsch sie direkt öffnet)
