# Lichtplan

Web-App fürs iPhone, um Lichtpläne für die Theaterbühne per Hand einzugeben und beim Einrichten abzuhaken,
welche Geräte gerichtet sind. Läuft komplett offline, die Daten bleiben auf dem Gerät.

## Veröffentlichen (GitHub Pages)

1. Dieses Projekt in ein GitHub-Repository pushen (Branch `main`).
2. Im Repository: **Settings → Pages → Build and deployment → Source: „GitHub Actions“**.
3. Nach dem nächsten Push baut die Action die App und veröffentlicht sie unter
   `https://<dein-name>.github.io/<repo>/`.

## Aufs iPhone

1. Die Adresse in **Safari** öffnen.
2. **Teilen → „Zum Home-Bildschirm“**.
3. Ab jetzt über das Icon starten. Die App funktioniert dann auch ohne Netz.

## Sicherungen

Die Daten liegen nur auf dem iPhone. Unter **Daten → Sicherung speichern** eine Datei z. B. in iCloud Drive ablegen.
Über **Sicherung wiederherstellen** lässt sie sich auf demselben oder einem neuen Gerät einspielen.
Die App erinnert, wenn die letzte Sicherung älter als eine Woche ist und sich seitdem etwas geändert hat.

## Entwicklung

```bash
npm install
npm run dev        # Entwicklungsserver
npm test           # Unit- und Komponententests
npm run build && npm run e2e   # Smoke-Test im simulierten iPhone
```

Icons neu erzeugen: `node scripts/icons.mjs` (aus `public/icon.svg`).
