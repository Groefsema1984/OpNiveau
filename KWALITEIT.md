# Kwaliteit van de inhoud

Kwaliteit staat op één. Elke vraag, elk antwoord, elke uitleg en elke knop moet kloppen: inhoudelijk, didactisch en in correct Nederlands (bij Engels: correct Brits Engels). Dit document geldt voor elke Op Niveau-app, nu en in de toekomst. Een nieuwe app krijgt deze map en dit bestand vanaf de eerste versie.

## 1. Automatische taalcheck (bij elke wijziging)

`node tools/taalcheck/taalcheck.mjs` haalt alle zichtbare teksten uit de app: vragen, antwoordopties, feedback, uitleg, knoppen en pagina's. Het controleert die teksten met **LanguageTool** op spelling en grammatica. Voor de spelling gebruikt LanguageTool de OpenTaal-woordenlijst, dezelfde basis als het Groene Boekje.

- De check draait in de automatische controle op GitHub. Een nieuwe taalmelding maakt de controle rood.
- Is een melding een echte fout? Verbeter dan de tekst.
- Is een melding geen fout, zoals een eigennaam, een vakterm of een bewust foute zin in een oefening? Kijk dat na en draai daarna `node tools/taalcheck/taalcheck.mjs --akkoord`. De melding komt dan in `tools/taalcheck/akkoord.txt`. Zet nooit een melding op akkoord zonder hem na te kijken.
- Instellingen staan in `taalcheck.json`: welke mappen worden gecontroleerd en in welke taal.
- Lokaal draaien: eerst `npm install --no-save acorn@8.14.0 acorn-walk@8.3.4`. Daarvoor zijn Java 17 of hoger en Maven nodig. LanguageTool wordt de eerste keer zelf opgehaald.
- Het rapport `taalcheck-rapport.txt` bevat ook een lijst met lange zinnen, als hulp bij het leesniveau (zie punt 3).

## 2. Nakijklijst bij elke nieuwe of gewijzigde vraag

Loop deze lijst na voordat een vraag in de app komt. Dat geldt voor Claude en voor iedereen die inhoud schrijft.

1. **Eén goed antwoord.** Is er precies één antwoord goed, ook voor een sterke leerling die verder denkt? Zijn de foute antwoorden aannemelijk, maar echt fout?
2. **Feiten.** Kloppen getallen, jaartallen, namen, regels en wetten? Gebruik een betrouwbare bron, zoals SLO, Rijksoverheid, CBR, de Canon van Nederland of de Bosatlas.
3. **Spelling.** Twijfel je over een woord? Kijk op [Woordenlijst.org](https://woordenlijst.org), het Groene Boekje.
4. **Taaladvies.** Twijfel je over een formulering, een voorzetsel of een vaste combinatie? Kijk op [Taaladvies.net](https://taaladvies.net) van de Nederlandse Taalunie of op [Onze Taal](https://onzetaal.nl/taaladvies). Is iets volgens die bronnen "allebei goed"? Reken het dan niet fout.
5. **Grammatica.** Bij twijfel over zinsbouw of terminologie: de ANS (Algemene Nederlandse Spraakkunst, e-ans.ivdnt.org).
6. **Leesniveau.** Past de tekst bij de groep? Zie punt 3.
7. **Feedback.** Legt de feedback bij een fout antwoord uit wat de denkfout is, en niet alleen wat het goede antwoord is?
8. **Toon.** Het kind spreek je aan met "je". Ouders spreek je op de vakpagina's aan met "u". Schrijf vriendelijk en zonder oordeel.
9. **Notatie.** Gebruik in de hele app dezelfde notatie: de euro, tijden (14:30), decimalen met een komma (2,5) en eenheden met een spatie (5 km).

## 3. Leesniveau per groep (richtlijn)

| Niveau | Groep of leerjaar | Zinnen in vragen | Woorden |
|---|---|---|---|
| 1-2 | groep 3-4 | hooguit 8 woorden, geen bijzinnen | alledaagse woorden; nieuwe woorden met plaatje of voorlezen |
| 3-4 | groep 5-6 | hooguit 12 woorden | schooltaal mag, met uitleg |
| 5-6 | groep 7-8 | hooguit 15 woorden | vaktermen met uitleg |
| 7-12 | vo | hooguit 20 woorden | vaktaal van het vak |

Leesteksten mogen langer zijn. De vraag zelf moet kort en eenduidig blijven, zodat het kind de stof oefent en niet het lezen van de vraag.

## 4. Vaste termen

Gebruik in alle apps dezelfde termen als de gangbare schoolmethodes.

- **Zinsontleding:** persoonsvorm, onderwerp, werkwoordelijk gezegde, naamwoordelijk gezegde, lijdend voorwerp, meewerkend voorwerp, voorzetselvoorwerp, bijwoordelijke bepaling, handelend voorwerp (in een lijdende zin: "door ..."), bijvoeglijke bepaling.
- **Woordsoorten:** zelfstandig naamwoord, bijvoeglijk naamwoord, werkwoord, lidwoord, voornaamwoord (persoonlijk, bezittelijk, aanwijzend, betrekkelijk), voorzetsel, voegwoord, telwoord, bijwoord.
- **Werkwoordspelling:** stam, stam + t, voltooid deelwoord, 't kofschip.
- **Rekenen:** de termen van de referentieniveaus (1F, 1S, 2F, 3F), zoals breuk, kommagetal, procent, verhouding, schaal, omtrek, oppervlakte en inhoud.
- **Verkeer:** de termen uit het RVV 1990 en het theorie-examen, zoals voorrang verlenen, bijzondere beweging en dode hoek.
- **Engels:** Brits Engels (en-GB); Amerikaanse varianten rekenen we goed.

Voeg een term aan deze lijst toe als je hem in een nieuwe app gaat gebruiken.

## 5. Twijfelvragen: melden, uitzetten en vervangen

- **Melden.** Onder de feedback bij elke vraag staat de knop "Klopt deze vraag niet?" (in Rekenen, Taal, Engels, Geschiedenis, Burgerschap en Natuur & Techniek; Topo en Verkeer volgen). Het kind kiest een reden: het goede antwoord klopt niet, er zijn meer goede antwoorden, de vraag is onduidelijk of er staat een taalfout in. Dat kind krijgt de vraag daarna niet meer. Een melding bevat de vraag, de opties en de reden, en geen naam.
- **Automatisch uitzetten.** Melden twee of meer kinderen dezelfde vraag, dan biedt de app hem niemand meer aan. Een opgavesjabloon (leerdoel + vraagvorm) gaat ook uit als de cijfers slecht zijn: bijna iedereen fout, vaak overgeslagen, erg traag, of sterke leerlingen fout. De regels staan in `platform/supabase/functions/_shared/kwaliteit.js` (repo rekentrainer) en in `server/Code.gs` voor de schoolpilot.
- **Maandrapport.** Op de 1e van de maand maakt de workflow "Maandrapport twijfelvragen" (repo rekentrainer) een rapport op de branch `kwaliteit-rapporten`, zonder persoonsgegevens.
- **Vervangen.** Op de 2e van de maand kijkt Claude elke twijfelvraag na met de nakijklijst (punt 2). Klopt de vraag niet, dan komt er een betere vraag voor in de plaats. Lukt dat niet meteen, dan gaat de vraag vast uit via `UITGEZET` in `src/kwaliteit.js`. Klopt de vraag wel, dan komt hij in `VRIJGEGEVEN` en gaat hij weer aan. Daarna volgen de taalcheck, de tests en een pull request, en Sander krijgt een kort verslag.
- Gaat een vraag bij veel kinderen fout die de rest wel goed hebben? Dan zit het probleem vaak in de vraag. Ook die vragen staan in het maandrapport.

## 6. Menselijke controle

- Eén keer per jaar kijkt een neerlandicus of een docent Nederlands een steekproef na uit Taal niveau 9 tot 12. Een docent Engels doet hetzelfde voor Engels op de vo-niveaus. Daarvoor is een exportbestand met alle vragen van die niveaus beschikbaar.
- Leg uitkomsten en besluiten vast in dit document, zodat ze niet opnieuw ter discussie komen.

## Besluiten

- 3-12-2026: deze werkwijze is de standaard voor alle Op Niveau-apps (besluit van Sander).
- 3-12-2026: twijfelvragen worden niet meer gebruikt en elke maand vervangen door betere (besluit van Sander).
- 3-12-2026: komma bij directe rede volgens de algemene regel van Taaladvies.net: "Ik ben moe", zei Sem. Periodenamen met kleine letter: de middeleeuwen, de renaissance (Woordenlijst).
