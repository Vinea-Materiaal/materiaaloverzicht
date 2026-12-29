# Materiaaloverzicht · Vinea Zeilscholen

Mobiele website om per boot, motor en zeil schade, reparaties en controles te melden. Elke boot heeft een QR-code die naar zijn eigen pagina verwijst (`…/?b=<boot-id>`).

- `docs/`: de live site, https://vinea-materiaal.nl (statisch, GitHub Pages, geen build-stap).
- `docs/test/`: de testversie, https://vinea-materiaal.nl/test/. Verzonnen gegevens, en wat je doet blijft op je eigen apparaat. Nieuwe dingen komen eerst hier.
- `apps-script/Code.gs`: het script dat nu achter de Google Sheet draait (versie 4). `Code-versie-6.gs` hoort bij de testversie.
- `INSTALLATIE.md`: stappenplannen voor de Google Sheet en het script.
- `versie.sh`: nieuw versienummer voor de testversie, nodig bij elke wijziging. `naar-live.sh`: zet de testversie op de live site.
- `tests/`: automatische tests.

## Opbouw van de testversie
- `js/logica.js`: rekenregels (status, open meldingen, klussen, paspoort en vervangingsadvies). Zonder scherm, dus ook te testen in Node.
- `js/api.js`: gegevens en wachtrij. Het scherm wacht niet op de sheet: meldingen staan meteen op het scherm en worden op de achtergrond verstuurd, ook als er even geen bereik is.
- `js/app.js`: alle schermen. `js/demo-data.js`: proefgegevens. `sw.js`: opent de site ook zonder bereik.
- Met `API_URL` leeg in `js/config.js` draait de site op proefgegevens, met een adres op de Google Sheet.

## Toegang
Vier codes in het tabblad Instellingen: instructeur, kader, klus en beheer. Het script controleert ze bij elk verzoek. Bedragen gaan alleen mee vanaf de kluscode.
Zet nooit codes of wachtwoorden in deze repository: hij is openbaar.

## Testen
```
node tests/test_script.js            # het script, in een nagebootste Google Sheet
python3 tests/test_site.py demo      # alle knoppen, met proefgegevens
python3 tests/test_site.py live      # alle knoppen met het script erachter, ook met storingen
python3 tests/test_offline.py        # zonder bereik, nieuwe versie, overstap van oud naar nieuw
```
Nodig: Node, Python met `playwright`, en Chrome.

## Licenties
QR-codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT). Iconen: [Lucide](https://lucide.dev) (ISC). Lettertypen: Figtree (OFL) en TeX Gyre Adventor (GUST Font License), ingekort tot de gebruikte tekens.
