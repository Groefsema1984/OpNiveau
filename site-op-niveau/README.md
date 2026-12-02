# Op Niveau · overkoepelende site (op-niveau.nl)

Statische site voor het merk Op Niveau: alle zes apps, uitleg, prijzen met rekenhulp, aanmelden en inloggen.

- **Staat op op-niveau.nl** via repo doorsturen-op-niveau (branch claude/project-thread-alvmdi). Nog niet vindbaar: `meta robots noindex` + `robots.txt` Disallow; bij de lancering weghalen. Wijzigingen in beide repos doorvoeren.
- Inloggen en Aanmelden gaan voorlopig naar het bestaande ouderportaal op `taalenrekenenopniveau.nl/account.html`
  (de server accepteert alleen dat adres). Verhuizen naar op-niveau.nl kan later: dan `TOEGESTANE_ORIGINS` uitbreiden.
- Prijzen in `js/tarieven.js` zijn een kopie om te tonen; de server rekent zelf (RekenenopNiveau `platform/supabase/functions/_shared/regels.js`). Topo: prijs volgt.
- Huisstijl v1 in `huisstijl/` (kopie uit het huisstijlpakket).
- Publiceren: deze map als root van een GitHub Pages-repo met `CNAME` `op-niveau.nl`.
