# Lichtplan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Offline-fähige iPhone-Web-App (PWA), in der ein Beleuchter Lichtpläne per Hand eingibt und beim Einrichten abhakt, welche Geräte gerichtet sind.

**Architecture:** Statische Preact-SPA ohne Server. Reine Logik-Funktionen (`src/logic/`) werden getrennt von der Speicherschicht (`src/db.ts`, IndexedDB via `idb`) und den Bildschirmen (`src/screens/`) gehalten. Hash-Routing für GitHub Pages; Service Worker via `vite-plugin-pwa`.

**Tech Stack:** Vite, TypeScript (strict), Preact, idb, vite-plugin-pwa, Vitest + jsdom + @testing-library/preact + fake-indexeddb, Playwright (Smoke-Test), GitHub Actions → GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-18-lichtplan-design.md`

## Global Constraints

- UI-Texte auf Deutsch.
- Daten nur lokal (IndexedDB), kein Netzwerkzugriff zur Laufzeit außer dem eigenen Origin.
- Dunkles Design, Tippflächen ≥ 44 px (CSS-px), Druckansicht hell.
- Gerät hat genau: Position, Reihenfolge, Nummer, Kanal, Typ, Filter, Fokus-Notiz, Foto (optional), gerichtet, Notiz. **Keine** Felder für Adresse/Universum, Gobo, Stromkreis, gehängt, gepatcht, Watt.
- Doppelte Kanäle sind erlaubt, keine Warnung.
- CSV: Semikolon-getrennt, UTF-8 mit BOM.
- Backup-Hinweis: letztes Backup (bzw. erste Nutzung) älter als 7 Tage **und** seitdem Änderungen.
- Löschen von Produktion, Position und „Alle zurücksetzen“ und Wiederherstellen eines Backups erfordern `confirm()`.
- Vite `base: './'` damit es unter `https://<user>.github.io/<repo>/` läuft.

## Review Focus

1. **Leere Nummer/Kanal beim Duplizieren und Mehrfach-Anlegen** – bleibt leer (`null`), nie `NaN`. Test in Task 3.
2. **Kaputte oder fremde Backup-Datei** – wird mit Meldung abgelehnt, vorhandene Daten bleiben unverändert. Test in Task 4.
3. **Position mit Geräten löschen** – Geräte werden mitgelöscht, Fortschritt stimmt danach. Test in Task 2.
4. **Gerätetyp löschen, der benutzt wird** – Geräte bleiben, `typeId` wird `null`, Anzeige „–“. Test in Task 2.
5. **Fokus-Notizen mit `;`, `"`, Zeilenumbruch, Umlauten im CSV** – korrekt gequotet, BOM vorhanden. Test in Task 4.

---

## Datei-Struktur

```
index.html
vite.config.ts            # Preact, PWA, base './', vitest config
src/main.tsx              # mount + persist() Anfrage
src/app.tsx               # Router-Schalter
src/router.ts             # Hash-Routing
src/styles.css            # dunkles Theme + @media print
src/types.ts              # Datenmodell
src/db.ts                 # IndexedDB-Repository
src/logic/fixtures.ts     # duplizieren, mehrfach anlegen, verschieben, filtern, Fortschritt, zurücksetzen
src/logic/csv.ts          # CSV-Export
src/logic/backup.ts       # Backup-Serialisierung/-Validierung, Erinnerung
src/logic/photo.ts        # Bild verkleinern
src/screens/Productions.tsx
src/screens/PositionView.tsx   # Hauptansicht
src/screens/Positions.tsx      # Positionen verwalten
src/screens/FixtureEdit.tsx
src/screens/BulkCreate.tsx
src/screens/Types.tsx
src/screens/Data.tsx
src/screens/Print.tsx
tests/*.test.ts(x)        # Vitest
e2e/smoke.spec.ts         # Playwright
.github/workflows/deploy.yml
```

---

### Task 1: Projektgerüst, Theme, Router

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/app.tsx`, `src/router.ts`, `src/styles.css`, `.gitignore`
- Test: `tests/router.test.ts`

**Interfaces:**
- Produces:
  - `type Route = {name:'productions'} | {name:'production', id:string} | {name:'positions', id:string} | {name:'fixture', id:string, fixtureId:string|'new', positionId?:string} | {name:'bulk', id:string, positionId?:string} | {name:'types'} | {name:'data'} | {name:'print', id:string}`
  - `parseRoute(hash: string): Route` – Muster: `''`/`#/` → productions, `#/p/:id`, `#/p/:id/positions`, `#/p/:id/f/:fid` (+ `?pos=`), `#/p/:id/bulk` (+ `?pos=`), `#/types`, `#/data`, `#/p/:id/print`; Unbekanntes → productions.
  - `href(r: Route): string` (Umkehrung von `parseRoute`)
  - `useRoute(): Route` (Preact-Hook auf `hashchange`)

- [ ] **Step 1:** Projekt anlegen: `npm create vite@latest . -- --template preact-ts`, dann `npm i idb` und `npm i -D vitest jsdom @testing-library/preact fake-indexeddb vite-plugin-pwa @playwright/test`. Vitest mit `environment: 'jsdom'`, `setupFiles: ['fake-indexeddb/auto']`. Script `"test": "vitest run"`.
- [ ] **Step 2: Failing test** `tests/router.test.ts`:
  ```ts
  expect(parseRoute('')).toEqual({name:'productions'});
  expect(parseRoute('#/p/abc')).toEqual({name:'production', id:'abc'});
  expect(parseRoute('#/p/abc/f/new?pos=x')).toEqual({name:'fixture', id:'abc', fixtureId:'new', positionId:'x'});
  expect(parseRoute('#/quatsch')).toEqual({name:'productions'});
  for (const r of [{name:'types'},{name:'bulk',id:'a',positionId:'b'},{name:'print',id:'a'}] as Route[]) expect(parseRoute(href(r))).toEqual(r);
  ```
- [ ] **Step 3:** `npm test` → FAIL. Router implementieren. `npm test` → PASS.
- [ ] **Step 4:** `styles.css`: CSS-Variablen (Hintergrund ~#0d0d0f, Text ~#d8d8d8, Akzent gedämpftes Bernstein), Basisgröße 17px, `button, input, select {min-height:44px}`, `@media print` mit weißem Hintergrund/schwarzer Schrift, `.no-print{display:none}`. `app.tsx` rendert vorläufig Platzhalter je Route.
- [ ] **Step 5:** `npm run build` → erfolgreich. Commit `"Projektgerüst und Router"`.

---

### Task 2: Datenmodell und Speicherschicht

**Files:**
- Create: `src/types.ts`, `src/db.ts`
- Test: `tests/db.test.ts`

**Interfaces:**
- Produces (`src/types.ts`):
  ```ts
  export type FixtureKind = 'PAR'|'Profiler'|'Fresnel'|'PC'|'Moving Head'|'Sonstiges';
  export interface Production { id:string; name:string; venue:string; date:string; note:string; createdAt:number }
  export interface Position { id:string; productionId:string; name:string; order:number }
  export interface FixtureType { id:string; name:string; kind:FixtureKind }
  export interface Fixture { id:string; productionId:string; positionId:string; order:number;
    unit:number|null; channel:number|null; typeId:string|null; color:string; focus:string;
    note:string; photo:Blob|null; focused:boolean }
  export type MetaKey = 'lastBackupAt'|'lastChangeAt'|'firstUseAt';
  export const newId: () => string; // crypto.randomUUID()
  ```
- Produces (`src/db.ts`), alle `async`:
  `listProductions(): Production[]` (neueste zuerst), `getProduction(id)`, `putProduction(p)`, `deleteProduction(id)` (löscht Positionen + Geräte mit),
  `listPositions(productionId): Position[]` (nach `order`), `putPosition(p)`, `deletePosition(id)` (löscht Geräte mit),
  `listFixtures(productionId): Fixture[]`, `getFixture(id)`, `putFixtures(fs: Fixture[])` (eine Transaktion), `deleteFixture(id)`,
  `listTypes(): FixtureType[]` (nach Name), `putType(t)`, `deleteType(id)` (setzt `typeId=null` bei betroffenen Geräten),
  `getMeta(k: MetaKey): number|null`, `setMeta(k, v:number)`,
  `exportAll(): {productions, positions, fixtures, types}`, `replaceAll(data)` (eine Transaktion, löscht alles und schreibt neu),
  `_resetForTests()`.
  Jede schreibende Funktion außer `setMeta`/`replaceAll` setzt `lastChangeAt = Date.now()`. Beim ersten `openDb` wird `firstUseAt` gesetzt, falls leer. Stores: `productions`, `positions` (Index `productionId`), `fixtures` (Indizes `productionId`, `positionId`, `typeId`), `types`, `meta`.

- [ ] **Step 1: Failing tests** `tests/db.test.ts` (vor jedem Test `_resetForTests()`):
  - `deletePosition löscht Geräte mit`: Produktion + 2 Positionen mit je 2 Geräten; `deletePosition(pos1)` → `listFixtures(prod)` hat Länge 2, alle `positionId===pos2`.
  - `deleteProduction löscht alles`: danach `listPositions` und `listFixtures` leer.
  - `deleteType setzt typeId auf null`: Gerät mit `typeId:t1`; `deleteType(t1)` → `getFixture(f).typeId === null`, Gerät existiert.
  - `Schreiben setzt lastChangeAt`: `getMeta('lastChangeAt')` ist nach `putProduction` eine Zahl.
  - `replaceAll ersetzt komplett`: alte Produktion ist danach weg, neue da.
- [ ] **Step 2:** `npm test` → FAIL. Implementieren. `npm test` → PASS.
- [ ] **Step 3:** Commit `"Datenmodell und IndexedDB-Speicher"`.

---

### Task 3: Geräte-Logik

**Files:**
- Create: `src/logic/fixtures.ts`
- Test: `tests/fixtures.test.ts`

**Interfaces:**
- Consumes: `Fixture`, `FixtureType`, `newId` aus Task 2.
- Produces (alle rein, ohne Seiteneffekte; geben **nur geänderte/neue** Geräte zurück, damit sie mit `putFixtures` gespeichert werden):
  - `duplicateFixture(all: Fixture[], id: string): Fixture[]` – Kopie mit neuer id, gleicher Position/Typ/Filter, `unit`/`channel` +1 (null bleibt null), `focus:''`, `note:''`, `photo:null`, `focused:false`; steht direkt hinter dem Original: Rückgabe = Kopie + alle Geräte derselben Position mit verschobenem `order`.
  - `bulkCreate(all: Fixture[], p: {productionId:string; positionId:string; count:number; typeId:string|null; color:string; startUnit:number|null; startChannel:number|null}): Fixture[]` – hängt `count` Geräte ans Ende der Position, Nummer/Kanal zählen je +1 (null bleibt null). `count` < 1 oder > 100 → `[]`.
  - `moveFixture(all: Fixture[], id: string, dir: -1|1): Fixture[]` – tauscht `order` mit dem Nachbarn derselben Position; am Rand `[]`.
  - `sortedForPosition(all: Fixture[], positionId: string): Fixture[]` (nach `order`).
  - `filterFixtures(all: Fixture[], types: FixtureType[], f: {query:string; onlyOpen:boolean}): Fixture[]` – `onlyOpen` → nur `!focused`. Query getrimmt; leer → alles; nur Ziffern → `channel===n || unit===n`; sonst case-insensitive Teilstring in Typname, Filter, Fokus, Notiz.
  - `progress(all: Fixture[]): {done:number; total:number}`
  - `resetFocused(all: Fixture[]): Fixture[]` – alle mit `focused:true` als `focused:false` zurück.

- [ ] **Step 1: Failing tests** `tests/fixtures.test.ts` mit Helfer `fx(partial)`:
  - Duplizieren: Original `{order:0, unit:3, channel:12, color:'L201', focus:'x', focused:true}`, Nachbar `order:1` → Kopie hat `unit:4, channel:13, color:'L201', focus:'', focused:false, order:1`, Nachbar hat `order:2`.
  - Duplizieren mit `unit:null, channel:null` → Kopie `unit:null, channel:null` (Review Focus 1).
  - `bulkCreate` count 3, startChannel 11, startUnit null, Position hat schon 2 Geräte → Kanäle `[11,12,13]`, units alle `null`, orders `[2,3,4]`; `count:0` → `[]`.
  - `moveFixture` nach oben am ersten Gerät → `[]`; sonst sind die `order`-Werte getauscht.
  - `filterFixtures`: Query `'12'` findet Kanal 12 und Nummer 12, nicht Kanal 120; Query `'sessel'` findet Fokus „Sessel links“; `onlyOpen` blendet gerichtete aus.
  - `progress` von 3 Geräten, 1 gerichtet → `{done:1,total:3}`; leer → `{done:0,total:0}`.
  - `resetFocused` gibt nur die vorher gerichteten zurück, alle `focused:false`.
- [ ] **Step 2:** `npm test` → FAIL. Implementieren. `npm test` → PASS.
- [ ] **Step 3:** Commit `"Geräte-Logik"`.

---

### Task 4: CSV, Backup, Backup-Erinnerung, Foto

**Files:**
- Create: `src/logic/csv.ts`, `src/logic/backup.ts`, `src/logic/photo.ts`
- Test: `tests/csv.test.ts`, `tests/backup.test.ts`

**Interfaces:**
- Consumes: Typen aus Task 2, `sortedForPosition` aus Task 3, `exportAll`/`replaceAll` aus Task 2.
- Produces:
  - `toCsv(positions: Position[], fixtures: Fixture[], types: FixtureType[]): string` – BOM `\uFEFF`, Kopfzeile exakt `Position;Nr;Kanal;Typ;Filter;Fokus;Gerichtet;Notiz`, Zeilenende `\r\n`, sortiert nach Positions-`order` dann Geräte-`order`, `null` → leer, unbekannter Typ → leer, gerichtet → `ja`/`nein`. Felder mit `;`, `"`, `\n`, `\r` in `"…"`, `"` verdoppelt.
  - `serializeBackup(data: Awaited<ReturnType<typeof exportAll>>): Promise<string>` – JSON `{app:'lichtplan', version:1, createdAt, ...data}`, Fotos als Data-URL-Strings.
  - `parseBackup(json: string): ReturnType<typeof exportAll>` – wirft `Error('Keine gültige Lichtplan-Sicherung')`, wenn kein JSON, `app!=='lichtplan'`, `version!==1` oder eines der vier Arrays fehlt; wandelt Data-URLs zurück in `Blob`.
  - `needsBackupReminder(m: {lastBackupAt:number|null; lastChangeAt:number|null; firstUseAt:number|null}, now:number): boolean` – `since = lastBackupAt ?? firstUseAt`; true genau wenn `since` und `lastChangeAt` gesetzt, `lastChangeAt > since` und `now - since > 7*24*3600*1000`.
  - `shrinkPhoto(file: Blob, maxEdge = 1280): Promise<Blob>` – `createImageBitmap` + Canvas, JPEG Qualität 0.8 (kein Unit-Test; jsdom hat kein Canvas).

- [ ] **Step 1: Failing tests:**
  - `csv.test.ts`: beginnt mit `\uFEFFPosition;Nr;Kanal;Typ;Filter;Fokus;Gerichtet;Notiz\r\n`; Fokus `Tür "hinten"; Kopf\nhöhe` erscheint als `"Tür ""hinten""; Kopf\nhöhe"`; Reihenfolge folgt Positions-order (Position order 1 vor order 0 angelegt → order 0 zuerst); `channel:null` → leeres Feld; gerichtet → `ja`.
  - `backup.test.ts`: Roundtrip `parseBackup(await serializeBackup(d))` liefert gleiche Produktionen/Positionen/Geräte (Foto-Blob mit gleichem `size` und `type`); `parseBackup('{}')`, `parseBackup('kaputt')`, `parseBackup(JSON.stringify({app:'lichtplan',version:2,...}))` werfen; Integrationsfall: DB mit Produktion A, `parseBackup` einer kaputten Datei wirft **bevor** `replaceAll` aufgerufen wird → A ist noch da (Review Focus 2).
  - `needsBackupReminder`: 8 Tage seit Backup + Änderung danach → true; 8 Tage, keine Änderung seitdem → false; 3 Tage + Änderung → false; nie gesichert, erste Nutzung vor 8 Tagen, Änderung → true.
- [ ] **Step 2:** `npm test` → FAIL. Implementieren. `npm test` → PASS.
- [ ] **Step 3:** Commit `"CSV-Export, Backup und Erinnerung"`.

---

### Task 5: Produktionen und Positionen verwalten

**Files:**
- Create: `src/screens/Productions.tsx`, `src/screens/Positions.tsx`
- Modify: `src/app.tsx`
- Test: `tests/productions.test.tsx`

**Interfaces:**
- Consumes: db-Funktionen (Task 2), `progress` (Task 3), `needsBackupReminder` (Task 4), `href` (Task 1).
- Produces: Bildschirme für Routen `productions` und `positions`.

Verhalten:
- **Produktionen**: Kopfzeile „Lichtpläne“ mit Links „Gerätetypen“ und „Daten“. Liste: Name, Spielstätte · Datum, Fortschrittsbalken + Text `„{done}/{total} gerichtet“`. Button „Neue Produktion“ öffnet Formular (Name Pflicht, Spielstätte, Datum, Notiz). Pro Eintrag Menü: Bearbeiten, Duplizieren (kopiert Positionen und Geräte mit neuen ids, `focused:false`, Name + „ (Kopie)“), Löschen (confirm). Wenn `needsBackupReminder` → Banner „Letzte Sicherung ist über eine Woche her.“ mit Link zu Daten.
- **Positionen** (`#/p/:id/positions`): Liste mit Name, Hoch/Runter-Tasten, Umbenennen, Löschen (confirm mit Anzahl Geräte: „Position „{name}“ mit {n} Geräten löschen?“). Eingabe + „Hinzufügen“ hängt ans Ende an.

- [ ] **Step 1: Failing test** (`@testing-library/preact`, fake-indexeddb): Produktion „Faust“ anlegen über Formular → erscheint in Liste mit „0/0 gerichtet“; Produktion mit 2 Geräten (1 gerichtet) in DB → Liste zeigt „1/2 gerichtet“.
- [ ] **Step 2:** FAIL → implementieren → `npm test` PASS.
- [ ] **Step 3:** Commit `"Produktionen und Positionen"`.

---

### Task 6: Hauptansicht (Positionsansicht)

**Files:**
- Create: `src/screens/PositionView.tsx`
- Modify: `src/app.tsx`
- Test: `tests/positionView.test.tsx`

**Interfaces:**
- Consumes: `listPositions`, `listFixtures`, `listTypes`, `putFixtures` (Task 2); `sortedForPosition`, `filterFixtures`, `progress`, `resetFocused` (Task 3).

Verhalten:
- Kopf: Produktionsname, Gesamtfortschritt, Suchfeld (`inputmode="search"`), Schalter „Nur offene“, Menü: Positionen bearbeiten, Mehrere anlegen, Druckansicht, Alle Haken zurücksetzen (confirm „Alle Haken in „{name}“ zurücksetzen?“).
- Pro Position ein Abschnitt (Name + `„{done}/{total}“`) mit Geräten in Reihenfolge. Zeile: `#{unit}  K {channel}  {Typname|–}  {color|–}`, darunter Fokus-Notiz einzeilig gekürzt. Tippen auf die Zeile → Bearbeiten. Rechts Haken-Taste (min. 56×56 px, `aria-label="gerichtet"`, `aria-pressed`) togglet `focused` sofort und speichert. Pro Abschnitt Button „+ Gerät“ (→ `fixture new` mit `positionId`).
- Abschnitte ohne Treffer werden bei aktiver Suche/Filter ausgeblendet. Keine Positionen → Hinweis mit Link „Positionen anlegen“.

- [ ] **Step 1: Failing test:** Produktion mit Position „1. Zug“ und Geräten K12 (offen) und K13 (gerichtet). Rendern → beide sichtbar, „1/2“. Klick auf Haken von K12 → `aria-pressed="true"`, und `listFixtures` zeigt beide gerichtet. „Nur offene“ an (vorher K13 wieder öffnen) → nur offene sichtbar. Suche „13“ → nur K13.
- [ ] **Step 2:** FAIL → implementieren → PASS.
- [ ] **Step 3:** Commit `"Hauptansicht mit Abhaken, Suche und Filter"`.

---

### Task 7: Gerät bearbeiten, Mehrere anlegen, Gerätetypen

**Files:**
- Create: `src/screens/FixtureEdit.tsx`, `src/screens/BulkCreate.tsx`, `src/screens/Types.tsx`
- Modify: `src/app.tsx`
- Test: `tests/fixtureEdit.test.tsx`

**Interfaces:**
- Consumes: db (Task 2); `duplicateFixture`, `bulkCreate`, `moveFixture` (Task 3); `shrinkPhoto` (Task 4).

Verhalten:
- **Gerät bearbeiten/neu**: Felder Position (Select), Nummer und Kanal (`inputmode="numeric"`, leer erlaubt → `null`), Typ (Select inkl. „–“ und „+ Neuer Typ…“ inline), Filter, Fokus (Textarea), Notiz, gerichtet (Schalter), Foto (`<input type="file" accept="image/*" capture="environment">` → `shrinkPhoto`, Vorschau, Entfernen). Neues Gerät: Vorbelegung aus dem letzten Gerät der Position (Typ, Filter; Nummer/Kanal +1). Buttons: Speichern (zurück zur Hauptansicht), Duplizieren (speichert, dupliziert, öffnet die Kopie), Hoch/Runter, Löschen (confirm).
- **Mehrere anlegen**: Position, Anzahl (1–100), Typ, Filter, Start-Nummer, Start-Kanal → `bulkCreate` → `putFixtures` → zurück.
- **Gerätetypen**: Liste, Anlegen (Name Pflicht, Art), Umbenennen, Löschen (confirm; Hinweis „Geräte behalten ihre Daten, Typ wird „–“.“).

- [ ] **Step 1: Failing tests:** Neues Gerät in Position mit letztem Gerät `{unit:4, channel:20, color:'L201'}` → Formular vorbelegt mit Nummer 5, Kanal 21, Filter L201. Kanal-Feld leeren + speichern → gespeichert `channel:null`. „Duplizieren“ → zwei Geräte, die Kopie hat Kanal +1 und steht direkt dahinter.
- [ ] **Step 2:** FAIL → implementieren → PASS.
- [ ] **Step 3:** Commit `"Geräte bearbeiten, mehrfach anlegen, Gerätetypen"`.

---

### Task 8: Daten-Bildschirm und Druckansicht

**Files:**
- Create: `src/screens/Data.tsx`, `src/screens/Print.tsx`
- Modify: `src/app.tsx`, `src/main.tsx`
- Test: `tests/data.test.tsx`

**Interfaces:**
- Consumes: `toCsv`, `serializeBackup`, `parseBackup` (Task 4); `exportAll`, `replaceAll`, `setMeta`, `listProductions` (Task 2).

Verhalten:
- **Daten**: „Sicherung speichern“ → Download `lichtplan-sicherung-YYYY-MM-DD.json` (über `navigator.share` mit File, falls verfügbar, sonst `<a download>`), danach `setMeta('lastBackupAt', now)`. „Sicherung wiederherstellen“ → Datei wählen → `parseBackup` (Fehler → Meldung, nichts geändert) → confirm „Alle aktuellen Daten werden ersetzt. Fortfahren?“ → `replaceAll`. Pro Produktion „CSV“ → `{name}.csv`. Zeigt Datum der letzten Sicherung und ob dauerhafter Speicher gewährt ist (`navigator.storage.persisted()`). Hinweis: „Auf dem iPhone: In Safari über Teilen → Zum Home-Bildschirm hinzufügen installieren.“
- **Druckansicht** (`#/p/:id/print`): hell, Tabelle pro Position (Nr, Kanal, Typ, Filter, Fokus, ☐/☑), Button „Drucken“ (`window.print()`, `.no-print`).
- `main.tsx`: beim Start `navigator.storage?.persist?.()` aufrufen.

- [ ] **Step 1: Failing test:** Wiederherstellen mit Datei `kaputt` → Meldung „Keine gültige Lichtplan-Sicherung“ sichtbar, vorhandene Produktion noch da, `confirm` nie aufgerufen. Gültige Datei + `confirm`→true → neue Daten da.
- [ ] **Step 2:** FAIL → implementieren → PASS.
- [ ] **Step 3:** Commit `"Daten-Bildschirm und Druckansicht"`.

---

### Task 9: PWA, Smoke-Test, Deployment

**Files:**
- Modify: `vite.config.ts`, `index.html`
- Create: `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png` (schlichtes Scheinwerfer-Symbol, per Skript aus SVG erzeugt), `e2e/smoke.spec.ts`, `playwright.config.ts`, `.github/workflows/deploy.yml`, `README.md`

- [ ] **Step 1:** `VitePWA({registerType:'autoUpdate', manifest:{name:'Lichtplan', short_name:'Lichtplan', lang:'de', display:'standalone', background_color:'#0d0d0f', theme_color:'#0d0d0f', icons:[…]}, workbox:{globPatterns:['**/*.{js,css,html,png,svg}']}})`. In `index.html`: `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style=black-translucent`, `apple-touch-icon`, `viewport-fit=cover`; Safe-Area-Padding in CSS.
- [ ] **Step 2: Smoke-Test** `e2e/smoke.spec.ts` (Gerät `devices['iPhone 13']`, gegen `vite preview`, `--trace off`): Produktion anlegen → Position „1. Zug“ → 3 Geräte über „Mehrere anlegen“ ab Kanal 11 → in Hauptansicht K11 abhaken → „1/3 gerichtet“. Dann Service Worker abwarten, `context.setOffline(true)`, neu laden → App und Daten sind da.
- [ ] **Step 3:** `npm run build && npx playwright test --trace off` → PASS. `npm test` → PASS.
- [ ] **Step 4:** `deploy.yml`: bei Push auf `main` → `npm ci`, `npm test`, `npm run build`, `actions/upload-pages-artifact` (`dist`), `actions/deploy-pages`. README: Einrichtung GitHub Pages (Settings → Pages → Source: GitHub Actions), Installation aufs iPhone, Hinweis zu Sicherungen.
- [ ] **Step 5:** Commit `"PWA, Smoke-Test und Deployment"`.
