# Op Niveau in de App Store en Google Play

Eén app "Op Niveau" (Capacitor). De app laadt het startscherm van https://op-niveau.nl/app/ (zo komen nieuwe specials en vakken zonder nieuwe inzending in de app). Zonder internet toont hij `offline.html`. Vakken openen de bestaande sites in dezelfde app.

- `scripts/maak-www.mjs`: haalt `app/` en `huisstijl/` uit de site-repo (doorsturen-op-niveau) naar `www/`.
- `scripts/iconen.cjs`: maakt de iconen uit `huisstijl/logo/icoon.svg`.
- `capacitor.config.json`: app-id `nl.opniveau.app`, user-agent `OpNiveauApp` (de site toont dan geen kooplinks), toegestane domeinen.
- Workflow `.github/workflows/winkel-app.yml` bouwt Android (apk + aab) en iOS (simulator) bij elke wijziging.

Regel: in de winkel-app nooit prijzen of een link om te kopen. Betalen en aanmelden gebeurt alleen op op-niveau.nl in de browser.
Ondertekenen (Android-uploadsleutel, Apple-certificaat) gaat via GitHub-secrets die Sander zelf invult, nooit in de repo of in de chat.
