# De Google Sheet koppelen (ongeveer 10 minuten)

Doe dit ingelogd met het aparte Google-account van het materiaaloverzicht.

1. Ga naar sheets.new en noem de sheet **Materiaaloverzicht**.
2. Kies in het menu **Extensies > Apps Script**.
3. Verwijder wat er in `Code.gs` staat en plak de volledige inhoud van `apps-script/Code.gs`. Klik op het diskette-icoon (Opslaan).
4. Kies bovenin bij de functies **installeer** en klik op **Uitvoeren**.
   Google vraagt toestemming: kies het account, klik op **Geavanceerd** > **Ga naar … (onveilig)** > **Toestaan**. Dat "onveilig" staat er omdat het je eigen script is dat Google niet heeft gecontroleerd.
   De sheet krijgt nu de tabbladen Locaties, Boten, Onderdelen, Weken en Meldingen, gevuld met de boten van Us Hiem. In je Drive staat een map "Materiaaloverzicht foto's".
5. Klik rechtsboven op **Implementeren > Nieuwe implementatie**. Kies bij het tandwiel **Web-app**.
   - Beschrijving: `v1`
   - Uitvoeren als: **Ik**
   - Wie heeft toegang: **Iedereen**
   Klik op **Implementeren** en kopieer de **URL van de web-app** (eindigt op `/exec`).
6. Stuur die URL naar Claude. Die zet hem in `docs/js/config.js`, en dan is de site live gekoppeld.

## Later aanpassen
- **Boot toevoegen:** nieuwe rij in tabblad Boten (ID zoals `HIEM-VAGO-8`). Sticker printen via Beheer op de site.
- **Boot uit de vloot:** zet de status op `uit de vloot`. De geschiedenis blijft bewaard.
- **Foute melding:** zet in tabblad Meldingen in de kolom `verborgen` een `x`.
- **Weekrooster:** tabblad Weken, één rij per week met begin- en einddatum.
- **Script gewijzigd?** Implementeren > Implementaties beheren > potloodje > Versie: Nieuwe versie > Implementeren. De URL blijft dan hetzelfde.

## Update naar versie 2 (december 2026)
Nieuw: de toegangscodes staan in de sheet en worden door het script gecontroleerd, boten kunnen verplaatst worden, en meerdere meldingen kunnen in één keer worden opgeslagen.
1. Open de sheet › Extensies › Apps Script.
2. Selecteer alles in `Code.gs` (Ctrl+A), plak de nieuwe versie uit `apps-script/Code.gs` en sla op.
3. Kies bovenin de functie **instellingenAanmaken** en klik op Uitvoeren. Er komt een tabblad **Instellingen** met de kadercode en beheercode. Pas de codes daar aan naar nieuwe, eigen codes.
4. Implementeren › Implementaties beheren › potloodje › Versie: **Nieuwe versie** › Implementeren. De URL blijft hetzelfde.
5. Iedereen met een code moet die daarna één keer opnieuw invullen op de site.

## Update naar versie 3 (december 2026): algemeen materiaal
1. Extensies › Apps Script › plak de nieuwe `Code.gs` over de oude en sla op.
2. Kies de functie **materiaalAanmaken** › Uitvoeren. Er komen drie tabbladen bij: **Algemeen materiaal** (de artikelen), **Materiaallog** (alle tellingen en wijzigingen) en **Minimum** (optioneel: per locatie en artikel een minimumaantal; daaronder wordt het rood).
3. Implementeren › Implementaties beheren › potloodje › Nieuwe versie › Implementeren.


## Update naar versie 4 (toegangsniveaus)

1. Open de Google Sheet › Extensies › Apps Script.
2. Vervang alles in Code.gs door de nieuwe versie en klik op Opslaan.
3. Kies bovenin de functie `instellingenAanmaken` en klik op Uitvoeren. In het tabblad Instellingen staan daarna vier codes:
   instructeurscode, kadercode, kluscode (de oude beheercode) en beheercode (nieuw).
4. Implementeren › Implementaties beheren › potloodje › Versie: Nieuwe versie › Implementeren. De URL blijft hetzelfde.
5. Pas daarna wordt de nieuwe site gepubliceerd.

Niveaus: 1 instructeur · 2 schipper, zeilcoach · 3 HI, kluscommissie · 4 beheerder.
Zonder geldige code geeft het script geen gegevens meer terug.

## Update naar versie 6 (zeilen, motoren, bootpaspoort) · klaargezet, nog niet live

Het script staat in `apps-script/Code-versie-6.gs`. Versie 5 zit hierin.
Eerst het script, dan de site. De huidige site blijft op het nieuwe script gewoon werken.

1. Maak een kopie van de Google Sheet (Bestand › Kopie maken).
2. Controleer in het tabblad **Instellingen** of er vier eigen codes staan. Nieuwe codes werken meteen.
3. Extensies › Apps Script › selecteer alles in `Code.gs`, plak de inhoud van `apps-script/Code-versie-6.gs` en sla op.
4. Kies bovenin de functie **bijwerken** en klik op Uitvoeren. De sheet krijgt de tabbladen **Zeilen** en **Types**, extra kolommen bij Boten, Meldingen en Locaties, en twee zeilmakers (Friesland en Zeeland). Bestaande gegevens blijven staan.
5. Implementeren › Implementaties beheren › potloodje › Versie: **Nieuwe versie** › Implementeren. De URL blijft hetzelfde.
6. Daarna de site: `./naar-live.sh`, controleren, commit en push. `Code.gs` kan dan vervangen worden door versie 6.

### Wat pas je waar aan
- **Op de site** (beheercode): boten, motoren, zeilen en ander materiaal toevoegen, gegevens wijzigen, uit de vloot halen, stickers printen, proefgegevens toevoegen of weghalen.
- **In de sheet**: codes (Instellingen), weekrooster (Weken), onderdelen per type (Onderdelen), levensduur, nieuwprijs en checklist per type (Types), minimumaantallen (Minimum), een foute melding verbergen (Meldingen, kolom `verborgen`).
- **Nog een zeilmaker**: nieuwe rij in tabblad Locaties met een eigen id, de naam, `extern` bij soort en de regio. De zeilmaker met dezelfde regio als de locatie krijgt op de site de opvallende knop.
