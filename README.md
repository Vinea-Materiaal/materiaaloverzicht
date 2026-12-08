# Materiaaloverzicht · Vinea Zeilscholen

Mobiele website om per boot schade, reparaties en controles te melden. Elke boot heeft een QR-code die naar zijn eigen pagina verwijst (`…/?b=<boot-id>`).

- `docs/`: de website (statisch, voor GitHub Pages). Geen build-stap nodig.
- `apps-script/Code.gs`: het script achter de Google Sheet (opslag van boten, onderdelen, weken, meldingen en foto's).
- `INSTALLATIE.md`: stappenplan om de Google Sheet te koppelen.

## Modi
- **Demo** (`API_URL` leeg in `docs/js/config.js`): voorbeeldgegevens, meldingen alleen op het eigen apparaat.
- **Live** (`API_URL` ingevuld): iedereen ziet dezelfde meldingen uit de Google Sheet. Zonder bereik worden meldingen bewaard en later verstuurd.

## Schermen
Start · overzicht per locatie · bootpagina (status, open meldingen, geschiedenis) · schade-, reparatie- en controlemelding · klussenlijst voor de kluscommissie · beheer (QR-stickers printen).

QR-codes worden gemaakt met [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT).
