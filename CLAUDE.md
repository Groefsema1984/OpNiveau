# Werkafspraken voor Claude

Kwaliteit staat op één. Lees en volg [KWALITEIT.md](KWALITEIT.md) bij elke wijziging aan vragen, uitleg of andere teksten:

- Draai `node tools/taalcheck/taalcheck.mjs` (spelling en grammatica met LanguageTool) en los nieuwe meldingen op voordat je commit. Zet alleen meldingen die je hebt nagekeken en die echt geen fout zijn met `--akkoord` op de lijst.
- Loop de nakijklijst uit KWALITEIT.md na voor elke nieuwe of gewijzigde vraag: één goed antwoord, feiten gecontroleerd, spelling volgens Woordenlijst.org, twijfelgevallen volgens Taaladvies.net, leesniveau passend bij de groep.
- Een nieuwe Op Niveau-app krijgt vanaf de eerste versie `tools/taalcheck/`, `taalcheck.json`, `KWALITEIT.md`, dit bestand en de taalcheck-stap in de automatische controle.
