/**
 * Materiaaloverzicht · Google Apps Script · VERSIE 6
 *
 * Dit script hoort bij de Google Sheet "Materiaaloverzicht". Het levert de gegevens aan vinea-materiaal.nl
 * en schrijft nieuwe meldingen, zeilen, boten en motoren weg.
 *
 * BIJWERKEN (5 minuten):
 *  1. Open de Google Sheet › Extensies › Apps Script.
 *  2. Selecteer alles in Code.gs, plak dit bestand eroverheen en sla op.
 *  3. Kies bovenin de functie "bijwerken" en klik op Uitvoeren.
 *  4. Implementeren › Implementaties beheren › potloodje › Versie: Nieuwe versie › Implementeren.
 *     (Niet "Nieuwe implementatie": dan verandert het adres.)
 *
 * Nieuw in versie 6: tabblad Zeilen, tabblad Types (levensduur, nieuwprijs, checklist), paspoortgegevens per boot en
 * motor, toevoegen en wijzigen vanaf de site, kosten per reparatie, twee zeilmakers, meldingen intrekken.
 * Versie 5 (geen startcodes in het script) zit hierin.
 * Bestaande gegevens blijven staan. Er wordt niets overschreven behalve velden die je zelf wijzigt.
 */
const VERSIE = 6;
const TABS = {
  'Locaties': ['id', 'naam', 'soort', 'regio'],
  'Boten': ['id', 'type', 'nummer', 'locatie', 'sectie', 'status', 'categorie', 'bouwjaar', 'aanschafjaar', 'aanschafprijs', 'levensduur', 'serienummer', 'opmerking'],
  'Zeilen': ['id', 'type', 'soort', 'nummer', 'locatie', 'status', 'bouwjaar', 'aanschafjaar', 'aanschafprijs', 'levensduur', 'serienummer', 'opmerking'],
  'Types': ['type', 'categorie', 'sectie', 'levensduur', 'nieuwprijs', 'checklist'],
  'Onderdelen': ['type', 'onderdeel', 'opmerking'],
  'Weken': ['label', 'van', 'tot'],
  'Meldingen': ['id', 'datum', 'week', 'bootId', 'type', 'naam', 'rol', 'soort', 'onderdeel', 'beschrijving', 'inzetbaar', 'oplossing', 'refs', 'actie', 'foto', 'verborgen', 'kosten'],
  'Algemeen materiaal': ['id', 'categorie', 'maat'],
  'Materiaallog': ['id', 'datum', 'week', 'locatie', 'artikel', 'soort', 'aantal', 'naar', 'naam', 'rol', 'opmerking', 'verborgen'],
  'Minimum': ['locatie', 'artikel', 'minimum'],
  'Instellingen': ['naam', 'waarde', 'uitleg']
};
const FOTOMAP = 'Materiaaloverzicht foto\'s';
// Een zeilmaker is een locatie met soort "extern": daar kunnen alleen zeilen heen. Nog een zeilmaker? Voeg een rij toe in
// tabblad Locaties. De zeilmaker met dezelfde regio als de locatie krijgt op de site de opvallende knop.
const LOCATIES_START = [
  ['HIEM', 'Us Hiem', '', 'Friesland'], ['STEVEN', 'De Steven', '', 'Friesland'], ['VIKING', 'De Viking', '', 'Zeeland'], ['WINTER', 'Winterstalling', '', ''],
  ['ZM-FRIESLAND', 'Zeilmaker Friesland', 'extern', 'Friesland'], ['ZM-ZEELAND', 'Zeilmaker Zeeland', 'extern', 'Zeeland']
];

// Startwaarden voor tabblad Types: type, categorie, sectie, levensduur (jaar), nieuwprijs (euro), checklist.
// Levensduur en nieuwprijs zijn schattingen. Pas ze aan in de sheet, niet hier.
const TYPES_START = [
  ['Valk', 'boot', 'KB', 35, 17500, 'Romp, Lensdop, Roer, Zwaard, Want / stagen, Grootzeil, Val, Grootschoot, Fokkenschoot, Anker'],
  ['Laser Vago', 'boot', 'ZB', 14, 6900, 'Romp, Lensdop, Roer, Zwaard, Want / stagen, Grootzeil, Grootschoot, Fokkenschoot, Hangbanden'],
  ['Bahia', 'boot', 'ZB', 14, 8900, 'Romp, Lensdop, Roer, Zwaard, Want / stagen, Grootzeil, Grootschoot, Fokkenschoot, Hangbanden'],
  ['Topaz Tres', 'boot', 'ZB', 15, 7400, 'Romp, Lensdop, Roer, Zwaard, Want / stagen, Grootzeil, Grootschoot, Fokkenschoot, Hangbanden'],
  ['RS Feva', 'boot', 'ZB', 12, 6500, 'Romp, Lensdop, Roer, Zwaard, Want / stagen, Grootzeil, Grootschoot, Fokkenschoot, Hangbanden'],
  ['Topaz Uno', 'boot', 'JZ-1M', 15, 3900, 'Romp, Lensdop, Roer, Zwaard, Want / stagen, Grootzeil, Grootschoot, Fokkenschoot, Hangbanden'],
  ['Topaz 16', 'boot', 'CAT', 13, 8200, 'Drijvers, Trampoline, Roerbladen, Joystick, Want / stagen, Voorstag, Grootzeil, Grootschoot, Fokkenschoot, Trapeze'],
  ['Topaz 14', 'boot', 'CAT', 13, 6900, 'Drijvers, Trampoline, Roerbladen, Joystick, Want / stagen, Voorstag, Grootzeil, Grootschoot, Fokkenschoot, Trapeze'],
  ['Dart 16', 'boot', 'CAT', 15, 8900, 'Drijvers, Trampoline, Roerbladen, Joystick, Want / stagen, Voorstag, Grootzeil, Grootschoot, Fokkenschoot, Trapeze'],
  ['Hobie T1', 'boot', 'CAT', 13, 7900, 'Drijvers, Trampoline, Roerbladen, Joystick, Crossbar, Want / stagen, Grootzeil, Grootschoot'],
  ['Hobie Catsy', 'boot', 'JZ-Cat', 13, 4300, 'Drijvers, Trampoline, Roerbladen, Joystick, Want / stagen, Grootzeil, Grootschoot'],
  ['Laser Pico', 'boot', 'JZ-2M', 16, 3200, 'Romp, Lensdop, Roer, Zwaard, Mast, Grootschoot'],
  ['Open Bic', 'boot', 'JZ-1M', 12, 2600, 'Romp, Roer, Zwaard, Mast, Schoot'],
  ['Optimist', 'boot', 'JZ-1M', 18, 1650, 'Drijfzakken, Romp, Roer, Zwaard, Schoot'],
  ['Motorboot', 'motorboot', 'Motor', 25, 5200, 'Romp, Lek, Stuur, Brandstoftank, Anker, Peddel, Landvast'],
  ['Surfset', 'surf', 'SURF', 9, 1150, 'Plank, Mastvoet, Vin, Uphaul, Zeil'],
  ['Motor Tohatsu 5pk', 'motor', 'Motor', 11, 1450, 'Starter / trekkoord, Dodemansknop, Schakelbak, Koelwater, Schroef, Brandstofleiding'],
  ['Motor Tohatsu 6pk', 'motor', 'Motor', 11, 1650, 'Starter / trekkoord, Dodemansknop, Schakelbak, Koelwater, Schroef, Brandstofleiding'],
  ['Motor Tohatsu 5/6pk', 'motor', 'Motor', 11, 1550, 'Starter / trekkoord, Dodemansknop, Schakelbak, Koelwater, Schroef, Brandstofleiding'],
  ['Motor Tohatsu 8pk', 'motor', 'Motor', 11, 2250, 'Starter / trekkoord, Dodemansknop, Schakelbak, Koelwater, Schroef, Brandstofleiding'],
  ['Motor Honda 5pk', 'motor', 'Motor', 13, 1850, 'Starter / trekkoord, Dodemansknop, Schakelbak, Koelwater, Schroef, Brandstofleiding'],
  ['Motor Honda 6pk', 'motor', 'Motor', 13, 1995, 'Starter / trekkoord, Dodemansknop, Schakelbak, Koelwater, Schroef, Brandstofleiding'],
  ['Motor Honda 8pk', 'motor', 'Motor', 13, 2650, 'Starter / trekkoord, Dodemansknop, Schakelbak, Koelwater, Schroef, Brandstofleiding'],
  ['Buitenboordmotor', 'motor', 'Motor', 11, 1600, 'Starter / trekkoord, Dodemansknop, Schakelbak, Koelwater, Schroef, Brandstofleiding'],
  ['Zeil', 'zeil', '', 7, 500, 'Doek, Zeillat, Pees / voorlijk, Oog / kous'],
  ['Valk grootzeil', 'zeil', '', 7, 950, ''],
  ['Valk fok', 'zeil', '', 7, 480, ''],
  ['Laser Vago grootzeil', 'zeil', '', 7, 620, ''],
  ['Laser Vago fok', 'zeil', '', 7, 290, ''],
  ['Laser Vago gennaker', 'zeil', '', 8, 540, ''],
  ['Bahia grootzeil', 'zeil', '', 7, 690, ''],
  ['Bahia fok', 'zeil', '', 7, 320, ''],
  ['Bahia gennaker', 'zeil', '', 8, 590, ''],
  ['Topaz Tres grootzeil', 'zeil', '', 7, 590, ''],
  ['Topaz Tres fok', 'zeil', '', 7, 270, ''],
  ['Topaz Tres gennaker', 'zeil', '', 8, 560, ''],
  ['RS Feva grootzeil', 'zeil', '', 7, 480, ''],
  ['RS Feva fok', 'zeil', '', 7, 240, ''],
  ['RS Feva gennaker', 'zeil', '', 8, 520, ''],
  ['Topaz Uno grootzeil', 'zeil', '', 7, 420, ''],
  ['Topaz Uno fok', 'zeil', '', 7, 210, ''],
  ['Topaz 16 grootzeil', 'zeil', '', 7, 890, ''],
  ['Topaz 16 fok', 'zeil', '', 7, 390, ''],
  ['Topaz 14 grootzeil', 'zeil', '', 7, 760, ''],
  ['Topaz 14 fok', 'zeil', '', 7, 340, ''],
  ['Dart 16 grootzeil', 'zeil', '', 7, 920, ''],
  ['Dart 16 fok', 'zeil', '', 7, 390, ''],
  ['Hobie T1 grootzeil', 'zeil', '', 7, 850, ''],
  ['Hobie Catsy grootzeil', 'zeil', '', 7, 420, ''],
  ['Laser Pico grootzeil', 'zeil', '', 7, 390, ''],
  ['Laser Pico fok', 'zeil', '', 7, 180, ''],
  ['Open Bic zeil', 'zeil', '', 7, 240, ''],
  ['Optimist zeil', 'zeil', '', 8, 210, ''],
  ['Surfset zeil', 'zeil', '', 8, 280, '']
];
const ONDERDELEN_START = [
  [['Valk'], 'Romp|Mast|Giek|Grootzeil|Fok|Roer|Roerblad|Helmstok|Roerophouder|Zwaard|Grootschoot|Fokkenschoot|Val|Neerhouder|Cunningham|Onderlijkstrekker|Want / stagen|Blokken|Lensdop|Landvast|Vooronder|Luik vooronder|Kikker|Fokkeloet|Zelflozer|Neus (rubber)|Clip val|Anker'],
  [['Laser Vago'], 'Romp|Mast|Giek|Grootzeil|Fok|Roer|Roerblad|Helmstok|Roerophouder|Zwaard|Grootschoot|Fokkenschoot|Val|Neerhouder|Cunningham|Onderlijkstrekker|Want / stagen|Blokken|Lensdop|Landvast|Hangbanden|Grootval|Gennaker|Gennakerval|Gennakersysteem|Rolfok|Wartel fok|Klipje zwaard|Roer-optreksysteem'],
  [['Bahia', 'RS Feva'], 'Romp|Mast|Giek|Grootzeil|Fok|Roer|Roerblad|Helmstok|Roerophouder|Zwaard|Grootschoot|Fokkenschoot|Val|Neerhouder|Cunningham|Onderlijkstrekker|Want / stagen|Blokken|Lensdop|Landvast|Hangbanden|Gennaker|Gennakerval'],
  [['Topaz Uno'], 'Romp|Mast|Giek|Grootzeil|Fok|Roer|Roerblad|Helmstok|Roerophouder|Zwaard|Grootschoot|Fokkenschoot|Val|Neerhouder|Cunningham|Onderlijkstrekker|Want / stagen|Blokken|Lensdop|Landvast|Hangbanden|Ophanging landvast'],
  [['Topaz Tres'], 'Romp|Mast|Giek|Grootzeil|Fok|Roer|Roerblad|Helmstok|Roerophouder|Zwaard|Grootschoot|Fokkenschoot|Val|Neerhouder|Cunningham|Onderlijkstrekker|Want / stagen|Blokken|Lensdop|Landvast|Hangbanden|Gennaker|Gennakerval|Retriever'],
  [['Laser Pico'], 'Romp|Mast|Giek|Grootzeil|Fok|Roer|Roerblad|Helmstok|Zwaard|Grootschoot|Fokkenschoot|Klem fokkenschoot|Neerhouder|Lensdop|Landvast'],
  [['Open Bic'], 'Romp|Mast|Giek|Zeil|Roer|Roerclip|Zwaard|Elastiek zwaard|Schoot|Handvat|Landvast'],
  [['Optimist'], 'Romp|Mast|Giek|Spriet|Zeil|Roer|Roerbeslag|Helmstok|Zwaard|Schoot|Blokken|Lensdop|Zelflozer|Drijfzakken|Hoosblik|Landvast'],
  [['Topaz 16', 'Topaz 14', 'Dart 16'], 'Drijvers|Trampoline|Mast|Grootzeil|Fok|Roerbladen|Crossbar|Joystick|Achterbeam|Voorbeam|Traveller|Grootschoot|Fokkenschoot|Want / stagen|Voorstag|Trapeze|Trapeze-elastiek|Neerhouder roer|Voorlandvast'],
  [['Hobie T1'], 'Drijvers|Trampoline|Mast|Grootzeil|Fok|Roerbladen|Crossbar|Joystick|Achterbeam|Doppen beam|Traveller|Grootschoot|Want / stagen'],
  [['Hobie Catsy'], 'Drijvers|Trampoline|Mast|Grootzeil|Roerbladen|Crossbar|Joystick|Traveller|Grootschoot|Want / stagen'],
  [['Motorboot'], 'Romp|Lek|Stuur|Bijboot-kussens|Peddel|Anker|Ankerklep|Stalen buis|Landvast|Brandstoftank|Brandstofleiding|Motorbeugel'],
  [['Surfset'], 'Plank|Zeil|Mast|Giek|Mastvoet|Vin|Uphaul|Verlengstuk'],
  [['Motor Tohatsu 8pk', 'Motor Tohatsu 5/6pk', 'Motor Honda 8pk', 'Buitenboordmotor', 'Motor Tohatsu 6pk'], 'Starter / trekkoord|Choke|Schakelbak|Dodemansknop|Gashendel|Schroef|Koelwater|Bougie|Brandstofleiding'],
  [['Zeil'], 'Doek|Zeillat|Zeillathoes|Pees / voorlijk|Oog / kous|Leuvers / rits|Raampje|Reefoog|Zeiltas']
];
const MATERIAAL_START = [
  ['ZV-25', 'Zwemvesten', '25–40 kg'], ['ZV-40', 'Zwemvesten', '40–60 kg'], ['ZV-60', 'Zwemvesten', '60–80 kg'], ['ZV-80', 'Zwemvesten', '80+ kg'],
  ['WS-XS', 'Wetsuits', 'XS'], ['WS-S', 'Wetsuits', 'S'], ['WS-M', 'Wetsuits', 'M'], ['WS-L', 'Wetsuits', 'L'], ['WS-XL', 'Wetsuits', 'XL'],
  ['TV-XS', 'Trapezevesten', 'XS'], ['TV-S', 'Trapezevesten', 'S'], ['TV-M', 'Trapezevesten', 'M'], ['TV-L', 'Trapezevesten', 'L'], ['TV-XL', 'Trapezevesten', 'XL'],
  ['HE-S', 'Helmen', 'S'], ['HE-M', 'Helmen', 'M'], ['HE-L', 'Helmen', 'L'],
  ['AN-DAN', 'Ankers', 'Danforth'], ['AN-POOL', 'Ankers', 'Poolanker'], ['AN-PAR', 'Ankers', 'Paraplu-anker'], ['BOEI', 'Boeien', 'Boei']
];

// ---------- opzet van de sheet ----------
// Maakt ontbrekende tabbladen en kolommen aan. Kan zo vaak als je wilt; wat er al staat blijft staan.
function bijwerken() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(TABS).forEach(function (naam) {
    let sh = ss.getSheetByName(naam);
    if (!sh) sh = ss.insertSheet(naam);
    if (naam === 'Meldingen' || naam === 'Materiaallog') sh.getRange('B:B').setNumberFormat('yyyy-mm-dd hh:mm');
    if (naam === 'Weken') sh.getRange('B:C').setNumberFormat('yyyy-mm-dd');
    const kop = sh.getLastRow() ? sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String) : [];
    const mist = TABS[naam].filter(function (k) { return kop.indexOf(k) < 0; });
    if (mist.length) {
      const tekort = kop.length + mist.length - sh.getMaxColumns(); if (tekort > 0) sh.insertColumnsAfter(sh.getMaxColumns(), tekort);
      sh.getRange(1, kop.length + 1, 1, mist.length).setValues([mist]).setFontWeight('bold').setBackground('#e6f4f4');
      sh.setFrozenRows(1);
    }
  });
  const vul = function (naam, rijen) { const sh = ss.getSheetByName(naam); if (sh.getLastRow() < 2 && rijen.length) schrijf_(naam, rijen); };
  vul('Algemeen materiaal', MATERIAAL_START.map(function (r) { return { id: r[0], categorie: r[1], maat: r[2] }; }));
  // Types en onderdelen: alleen toevoegen wat er nog niet staat
  const heb = {}; rijen_('Types').forEach(function (r) { heb[r.type] = 1; });
  schrijf_('Types', TYPES_START.filter(function (r) { return !heb[r[0]]; }).map(function (r) { return { type: r[0], categorie: r[1], sectie: r[2], levensduur: r[3], nieuwprijs: r[4], checklist: r[5] }; }));
  const ond = {}; rijen_('Onderdelen').forEach(function (r) { ond[r.type] = 1; });
  const nieuw = []; ONDERDELEN_START.forEach(function (x) { x[0].forEach(function (t) { if (!ond[t]) x[1].split('|').forEach(function (o) { nieuw.push({ type: t, onderdeel: o }); }); }); });
  schrijf_('Onderdelen', nieuw);
  // Locaties: de regio invullen waar die leeg is, en de zeilmakers toevoegen als er nog geen zeilmaker in staat
  const loc = rijen_('Locaties'), regio = {}, maker = loc.some(function (r) { return r.soort === 'extern'; });
  LOCATIES_START.forEach(function (l) { if (l[3] && loc.some(function (r) { return r.id === l[0] && !r.regio; })) regio[l[0]] = { regio: l[3] }; });
  pasAan_('Locaties', regio);
  schrijf_('Locaties', LOCATIES_START.filter(function (l) { return !loc.length || (l[2] === 'extern' && !maker); }).map(function (l) { return { id: l[0], naam: l[1], soort: l[2], regio: l[3] }; }));
  instellingen_();
  fotomap_();
  PropertiesService.getScriptProperties().setProperty('opzet', String(VERSIE));
  return 'Klaar: de sheet is bijgewerkt naar versie ' + VERSIE;
}
function installeer() { return bijwerken(); }
// Vergeten om bijwerken uit te voeren? Dan doet het script dat zelf bij het eerste bezoek.
function klaar_() {
  const af = function () { return PropertiesService.getScriptProperties().getProperty('opzet') === String(VERSIE); };
  if (af()) return;
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try { if (!af()) { bijwerken(); SpreadsheetApp.flush(); } } finally { lock.releaseLock(); }
}

// ---------- lezen en schrijven ----------
const tab_ = function (naam) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(naam); };
function rijen_(naam) {
  const v = tab_(naam).getDataRange().getValues(), kop = v.shift();
  return v.filter(function (r) { return r.join('') !== ''; }).map(function (r) { const o = {}; kop.forEach(function (k, i) { o[k] = r[i]; }); return o; });
}
// Tekst die Sheets zou omzetten (054 naar 54, =… naar een formule, "mei 2027" naar een datum) blijft zo gewoon tekst
const OMZET = /^[=+\-@'\d]|^(true|false|waar|onwaar)$|^(jan|feb|maart|mrt|mar|apr|mei|may|jun|jul|aug|sep|okt|oct|nov|dec)[a-z]*\.?[ -]?\d/i;
function cel_(x) {
  if (typeof x !== 'string' || x === '') return x === undefined || x === null ? '' : x;
  return OMZET.test(x) ? "'" + x : x;
}
// Voegt rijen onderaan toe. De volgorde van de kolommen in de sheet maakt niet uit.
function schrijf_(naam, rijen) {
  if (!rijen.length) return;
  const sh = tab_(naam), kop = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), van = sh.getLastRow() + 1;
  if (van + rijen.length > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), rijen.length + 500);
  sh.getRange(van, 1, rijen.length, kop.length).setValues(rijen.map(function (r) { return kop.map(function (k) { return cel_(r[k]); }); }));
}
// Past velden aan: per = { id: { veld: waarde } }. Schrijft per veld één keer de hele kolom, dus ook 200 boten tegelijk gaat snel.
function pasAan_(naam, per) {
  const sh = tab_(naam); if (sh.getLastRow() < 2) return 0;
  const v = sh.getDataRange().getValues(), kop = v[0].map(String), idk = kop.indexOf('id'), velden = {};
  Object.keys(per).forEach(function (id) { Object.keys(per[id]).forEach(function (k) { velden[k] = 1; }); });
  let n = 0; for (let i = 1; i < v.length; i++) if (per[String(v[i][idk])]) n++;
  if (n) Object.keys(velden).forEach(function (k) {
    const c = kop.indexOf(k); if (c < 0) return;
    sh.getRange(2, c + 1, v.length - 1, 1).setValues(v.slice(1).map(function (r) { const p = per[String(r[idk])]; return [cel_(p && k in p ? p[k] : r[c])]; }));
  });
  return n;
}
const kolom_ = function (naam, k) { const sh = tab_(naam); if (sh.getLastRow() < 2) return []; const kop = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String); return sh.getRange(2, kop.indexOf(k) + 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); }); };
const tz_ = function () { return Session.getScriptTimeZone(); };
const dag_ = function (d) { return d instanceof Date ? Utilities.formatDate(d, tz_(), 'yyyy-MM-dd') : String(d || ''); };
const tijdstip_ = function (d) { return d instanceof Date ? d.toISOString() : String(d || ''); };
const t_ = function (s, n) { s = String(s === undefined || s === null ? '' : s); return (s[0] === "'" && OMZET.test(s.slice(1)) ? s.slice(1) : s).slice(0, n || 2000); };
// "8.500" is 8500, "24,50" is 24.5, leeg blijft leeg
const num_ = function (x) {
  if (typeof x === 'number') return isFinite(x) ? x : '';
  let s = String(x === undefined || x === null ? '' : x).replace(/[€\s]|(?!^)-/g, ''); if (!s) return '';
  if (/^-?\d{1,3}(\.\d{3})+(,\d*)?$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s.replace(',', '.')); return isFinite(n) ? n : '';
};

// ---------- alles voor de site ----------
function alles_(n) {
  const geld = n >= 3;   // bedragen zijn er alleen voor de HI, de kluscommissie en de beheerder
  const item = function (r) { const o = { id: t_(r.id), type: t_(r.type), nummer: t_(r.nummer), locatie: t_(r.locatie), sectie: t_(r.sectie), status: t_(r.status), categorie: t_(r.categorie), bouwjaar: num_(r.bouwjaar), aanschafjaar: num_(r.aanschafjaar), levensduur: num_(r.levensduur), serienummer: t_(r.serienummer), opmerking: t_(r.opmerking) }; if (geld) o.aanschafprijs = num_(r.aanschafprijs); return o; };
  const onderdelen = {}; rijen_('Onderdelen').forEach(function (r) { (onderdelen[r.type] = onderdelen[r.type] || []).push(String(r.onderdeel)); });
  let ms = rijen_('Meldingen').filter(function (r) { return !r.verborgen; }).map(function (r) {
    const o = { id: t_(r.id), datum: tijdstip_(r.datum), week: t_(r.week), bootId: t_(r.bootId), type: t_(r.type), naam: t_(r.naam), rol: t_(r.rol), soort: t_(r.soort), onderdeel: t_(r.onderdeel), beschrijving: t_(r.beschrijving), inzetbaar: t_(r.inzetbaar), oplossing: t_(r.oplossing), refs: t_(r.refs).split(',').filter(String), actie: t_(r.actie), foto: t_(r.foto) };
    if (geld) o.kosten = num_(r.kosten);
    return o;
  });
  if (n < 3) ms = recent_(ms);
  return {
    versie: VERSIE, niveau: n,
    locaties: rijen_('Locaties').map(function (r) { return { id: t_(r.id), naam: t_(r.naam), soort: t_(r.soort), regio: t_(r.regio) }; }),
    types: rijen_('Types').map(function (r) { return { type: t_(r.type), categorie: t_(r.categorie), sectie: t_(r.sectie), levensduur: num_(r.levensduur) || 0, nieuwprijs: geld ? num_(r.nieuwprijs) || 0 : 0, checklist: t_(r.checklist).split(',').map(function (x) { return x.trim(); }).filter(String) }; }),
    boten: rijen_('Boten').map(item).concat(rijen_('Zeilen').map(function (r) { const o = item(r); o.categorie = 'zeil'; o.soort = t_(r.soort); return o; })),
    onderdelen: onderdelen,
    weken: rijen_('Weken').map(function (r) { return { label: t_(r.label), van: dag_(r.van), tot: dag_(r.tot) }; }),
    materiaal: {
      artikelen: rijen_('Algemeen materiaal').map(function (r) { return { id: t_(r.id), categorie: t_(r.categorie), maat: t_(r.maat) }; }),
      minimum: rijen_('Minimum').map(function (r) { return { locatie: t_(r.locatie), artikel: t_(r.artikel), minimum: num_(r.minimum) || 0 }; }),
      log: rijen_('Materiaallog').filter(function (r) { return !r.verborgen; }).map(function (r) { return { id: t_(r.id), datum: tijdstip_(r.datum), week: t_(r.week), locatie: t_(r.locatie), artikel: t_(r.artikel), soort: t_(r.soort), aantal: num_(r.aantal) || 0, naar: t_(r.naar), naam: t_(r.naam), rol: t_(r.rol), opmerking: t_(r.opmerking) }; })
    },
    meldingen: ms
  };
}
// Instructeurs en kader krijgen de laatste 14 maanden, plus alles wat nog meetelt (open meldingen, laatste status en plek).
// Zo blijft de site op de telefoon snel, ook als er jaren aan geschiedenis in staan.
function recent_(ms) {
  const grens = new Date(Date.now() - 425 * 86400000).toISOString(), dicht = {}, weg = {}, st = {}, pl = {};
  ms.forEach(function (m) { if (m.type === 'intrekking') m.refs.forEach(function (r) { weg[r] = 1; }); });
  ms.forEach(function (m) {
    if (weg[m.id]) return;
    if (m.type === 'reparatie' && m.oplossing === 'definitief') m.refs.forEach(function (r) { dicht[r] = 1; });
    if (m.inzetbaar && (!st[m.bootId] || st[m.bootId].datum <= m.datum)) st[m.bootId] = m;
    if (m.type === 'verplaatsing' && (!pl[m.bootId] || pl[m.bootId].datum <= m.datum)) pl[m.bootId] = m;
  });
  return ms.filter(function (m) { return m.datum >= grens || st[m.bootId] === m || pl[m.bootId] === m || (m.type === 'schade' && !dicht[m.id]) || (m.refs.length > 0 && m.refs.some(function (r) { return !dicht[r]; })); });
}

// ---------- toegangscodes ----------
// De codes staan in tabblad Instellingen (kolom A = naam, kolom B = waarde). Pas ze daar aan; ze werken meteen.
// Er staan bewust geen codes in dit script, want de repository is openbaar. Ontbreekt er een code,
// dan komt er een willekeurige in de sheet, bijvoorbeeld kfmt-7r3x-hq9w.
function nieuweCode_() {
  const tekens = 'abcdefghjkmnpqrstuvwxyz23456789';   // zonder i, l, o, 0 en 1, want die lijken op elkaar
  const hex = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''), bron = hex.slice(0, 12) + hex.slice(17, 32) + hex.slice(32, 44) + hex.slice(49, 64);
  let c = ''; for (let i = 0; i < 12; i++) c += (i && i % 4 === 0 ? '-' : '') + tekens[parseInt(bron.substr(i * 4, 4), 16) % tekens.length];
  return c;
}
function instellingen_() {
  const sh = tab_('Instellingen');
  const lees = function () { const o = {}; sh.getDataRange().getValues().slice(1).forEach(function (r) { if (r[0]) o[String(r[0]).trim()] = String(r[1]).trim(); }); return o; };
  const o = lees(), erbij = [];
  if (!('instructeurscode' in o)) erbij.push(['instructeurscode', nieuweCode_(), 'Niveau 1 · instructeur: boten bekijken, controle doen, schade en reparatie melden']);
  if (!('kadercode' in o)) erbij.push(['kadercode', nieuweCode_(), 'Niveau 2 · schipper en zeilcoach: daarnaast overzicht per locatie, zeilen en materiaal verplaatsen, tellen']);
  if (!('kluscode' in o)) erbij.push(['kluscode', nieuweCode_(), 'Niveau 3 · hoofdinstructeur en kluscommissie: daarnaast klussen, vloot en paspoorten met kosten, boten verplaatsen']);
  if (!('beheercode' in o)) erbij.push(['beheercode', nieuweCode_(), 'Niveau 4 · beheerder: daarnaast toevoegen, wijzigen, uit de vloot halen en QR-stickers']);
  if (erbij.length) { sh.getRange(sh.getLastRow() + 1, 1, erbij.length, 3).setValues(erbij); return lees(); }
  return o;
}
// 0 = geen toegang, 1 = instructeur, 2 = kader, 3 = klus, 4 = beheer
function niveau_(code) {
  code = t_(code).trim(); if (!code) return 0;
  const s = instellingen_();
  return code === s.beheercode ? 4 : code === s.kluscode ? 3 : code === s.kadercode ? 2 : code === s.instructeurscode ? 1 : 0;
}
function instellingenAanmaken() { bijwerken(); return 'Klaar'; }
function foutPoging_() { Utilities.sleep(1500); }   // vertraging na een foute code, tegen raden
const CODENAAM = ['', 'instructeurscode', 'kadercode', 'kluscode', 'beheercode'];

// ---------- verzoeken van de site ----------
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
const GEEN = { ok: false, fout: 'De toegangscode klopt niet meer', code: 'toegang' };

function doGet(e) {   // voor telefoons die nog een oude versie van de site open hebben staan
  try {
    const p = (e && e.parameter) || {}, n = niveau_(p.code);
    if (!n) foutPoging_();
    if (p.actie === 'check') return json_({ niveau: n });
    if (!n) return json_({ fout: 'Geen toegang', code: 'toegang' });
    klaar_(); const d = alles_(n);
    d.boten = d.boten.filter(function (b) { return b.categorie !== 'zeil'; }); d.locaties = d.locaties.filter(function (l) { return l.soort !== 'extern'; });
    return json_(d);
  } catch (err) { return json_({ fout: String(err) }); }
}

const HANDEL = {
  melding: function (b, n) { return meldingen_([b.melding || {}], n); },
  meldingen: function (b, n) { return meldingen_(b.meldingen || [], n); },
  materiaal: function (b, n) { return materiaal_(b.regels || [], n); },
  toevoegen: function (b, n) { return toevoegen_(b, n); },
  wijzigen: function (b, n) { return wijzigen_(b, n); },
  paspoorten: function (b, n) { return paspoorten_(b, n); },
  artikel: function (b, n) { return artikel_(b, n); },
  proefwissen: function (b, n) { return proefwissen_(n); }
};
function doPost(e) {
  let b; try { b = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, fout: 'Onleesbaar bericht' }); }
  const lock = LockService.getScriptLock(); let vast = false;
  try {
    const n = niveau_(b.code);
    if (b.actie === 'check') { if (!n) foutPoging_(); return json_({ niveau: n, versie: VERSIE }); }
    if (!n) { foutPoging_(); return json_(GEEN); }
    klaar_();
    if (b.actie === 'alles') return json_(alles_(n));
    if (!HANDEL[b.actie]) return json_({ ok: false, fout: 'Onbekende actie' });
    lock.waitLock(25000); vast = true;
    return json_(HANDEL[b.actie](b, n));
  } catch (err) {
    return json_({ ok: false, tijdelijk: true, fout: String(err) });   // de site probeert het later vanzelf opnieuw
  } finally { if (vast) { SpreadsheetApp.flush(); lock.releaseLock(); } }
}
const telaag_ = function (nodig) { return { ok: false, fout: 'Hiervoor heb je de ' + CODENAAM[nodig] + ' nodig' }; };

// ---------- meldingen ----------
function locaties_() { const o = {}; rijen_('Locaties').forEach(function (r) { o[r.id] = { extern: r.soort === 'extern' }; }); return o; }
const MELDTYPE = { schade: 1, reparatie: 1, controle: 1, intrekking: 1, verplaatsing: 3, klus: 3 };   // minimaal niveau
function meldingen_(lijst, n) {
  if (!lijst.length) return { ok: true };
  if (lijst.length > 300) return { ok: false, fout: 'Te veel meldingen tegelijk' };
  const item = {}; rijen_('Boten').forEach(function (r) { item[r.id] = { type: t_(r.type), naam: r.type + ' ' + r.nummer, locatie: t_(r.locatie) }; });
  rijen_('Zeilen').forEach(function (r) { item[r.id] = { type: 'Zeil', zeil: true, naam: r.type + ' ' + r.soort + ' ' + r.nummer, locatie: t_(r.locatie) }; });
  const loc = locaties_();
  const er = {}; kolom_('Meldingen', 'id').forEach(function (x) { er[x] = 1; });
  for (let i = 0; i < lijst.length; i++) {   // eerst alles controleren, dan pas schrijven
    const m = lijst[i], b = item[m.bootId];
    if (!b) return { ok: false, fout: 'Deze boot of dit zeil staat niet (meer) in de lijst: ' + t_(m.bootId, 60) };
    if (!(m.type in MELDTYPE)) return { ok: false, fout: 'Onbekend soort melding' };
    const nodig = m.type === 'verplaatsing' && b.zeil ? 2 : MELDTYPE[m.type]; if (n < nodig) return telaag_(nodig);
    if (m.type === 'verplaatsing' && !loc[m.actie]) return { ok: false, fout: 'Onbekende locatie' };
    if (m.type === 'verplaatsing' && loc[m.actie].extern && !b.zeil) return { ok: false, fout: 'Alleen zeilen kunnen naar de zeilmaker' };
  }
  const uit = [], fotos = {}, ond = {}, extra = [];
  rijen_('Onderdelen').forEach(function (r) { ond[(r.type + '|' + r.onderdeel).toLowerCase()] = 1; });
  lijst.forEach(function (m) {
    if (er[m.id]) return; er[m.id] = 1;   // al opgeslagen, bijvoorbeeld bij opnieuw versturen
    const b = item[m.bootId]; let foto = '';
    if (m.foto && String(m.foto).indexOf('data:image') === 0) { foto = bewaarFoto_(m.foto, b, m); fotos[m.id] = foto; }
    uit.push(meldrij_(m, foto, n));
    const k = (b.type + '|' + t_(m.onderdeel, 120)).toLowerCase();
    if ((m.type === 'schade' || m.type === 'reparatie') && m.onderdeel && !ond[k]) { ond[k] = 1; extra.push({ type: b.type, onderdeel: t_(m.onderdeel, 120), opmerking: 'nieuw, toegevoegd door ' + t_(m.naam, 80) }); }
  });
  schrijf_('Meldingen', uit); schrijf_('Onderdelen', extra);
  return { ok: true, opgeslagen: uit.length, fotos: fotos };
}
function meldrij_(m, foto, n) {
  return { id: t_(m.id, 60), datum: new Date(m.datum || Date.now()), week: t_(m.week, 40), bootId: t_(m.bootId, 80), type: m.type, naam: t_(m.naam, 80), rol: t_(m.rol, 80), soort: t_(m.soort, 40), onderdeel: t_(m.onderdeel, 120), beschrijving: t_(m.beschrijving), inzetbaar: m.inzetbaar === 'ja' || m.inzetbaar === 'nee' ? m.inzetbaar : '', oplossing: t_(m.oplossing, 20), refs: (m.refs || []).join(','), actie: t_(m.actie, 20), foto: foto || '', kosten: n >= 3 ? num_(m.kosten) : '' };
}
// Regels voor de geschiedenis bij toevoegen en wijzigen
function beheerlog_(log, n) {
  const er = {}; kolom_('Meldingen', 'id').forEach(function (x) { er[x] = 1; });
  schrijf_('Meldingen', (log || []).filter(function (m) { return m.type === 'beheer' && !er[m.id]; }).map(function (m) { return meldrij_(m, '', n); }));
}

// ---------- boten, motoren en zeilen toevoegen of wijzigen (beheerder) ----------
const VELDEN = ['type', 'soort', 'nummer', 'sectie', 'status', 'categorie', 'bouwjaar', 'aanschafjaar', 'aanschafprijs', 'levensduur', 'serienummer', 'opmerking'];
const GETAL = { bouwjaar: 1, aanschafjaar: 1, aanschafprijs: 1, levensduur: 1 };
const veld_ = function (k, x) { return GETAL[k] ? num_(x) : t_(x, 300); };
function toevoegen_(b, n) {
  if (n < 4) return telaag_(4);
  const l = b.items || []; if (!l.length) return { ok: true }; if (l.length > 300) return { ok: false, fout: 'Te veel tegelijk' };
  const er = {}, loc = locaties_(); kolom_('Boten', 'id').concat(kolom_('Zeilen', 'id')).forEach(function (x) { er[x] = 1; });
  for (let i = 0; i < l.length; i++) { const x = l[i]; if (!x.id || !x.type || !t_(x.nummer).trim()) return { ok: false, fout: 'Type en nummer zijn verplicht' }; if (!loc[x.locatie]) return { ok: false, fout: 'Onbekende locatie' }; if (loc[x.locatie].extern && x.categorie !== 'zeil') return { ok: false, fout: 'Alleen zeilen kunnen bij de zeilmaker liggen' }; }
  const maak = function (x) { const o = { id: t_(x.id, 80), locatie: t_(x.locatie, 20) }; VELDEN.forEach(function (k) { o[k] = veld_(k, x[k]); }); o.status = o.status || 'in de vloot'; return o; };
  const nieuw = l.filter(function (x) { return !er[x.id]; });
  schrijf_('Boten', nieuw.filter(function (x) { return x.categorie !== 'zeil'; }).map(maak));
  schrijf_('Zeilen', nieuw.filter(function (x) { return x.categorie === 'zeil'; }).map(maak));
  const tp = {}; kolom_('Types', 'type').forEach(function (x) { tp[x] = 1; }); const nt = [];
  nieuw.forEach(function (x) { if (x.categorie !== 'zeil' && !tp[x.type]) { tp[x.type] = 1; nt.push({ type: t_(x.type, 60), categorie: t_(x.categorie, 20), sectie: t_(x.sectie, 20) }); } });
  schrijf_('Types', nt); beheerlog_(b.log, n);
  return { ok: true, opgeslagen: nieuw.length };
}
function wijzigen_(b, n) {
  if (n < 4) return telaag_(4);
  const v = {}; Object.keys(b.velden || {}).forEach(function (k) { if (VELDEN.indexOf(k) >= 0) v[k] = veld_(k, b.velden[k]); });
  const per = {}; (b.ids || []).forEach(function (id) { per[id] = v; });
  const k = pasAan_('Boten', per) + pasAan_('Zeilen', per);
  if (!k) return { ok: false, fout: 'Niet gevonden in de lijst' };
  beheerlog_(b.log, n);
  return { ok: true, opgeslagen: k };
}
function paspoorten_(b, n) {   // bouwjaar, aanschafjaar en prijs voor veel boten tegelijk
  if (n < 4) return telaag_(4);
  const per = {}; (b.items || []).forEach(function (x) { const o = {}; ['bouwjaar', 'aanschafjaar', 'aanschafprijs', 'opmerking'].forEach(function (k) { if (k in x) o[k] = veld_(k, x[k]); }); per[x.id] = o; });
  return { ok: true, opgeslagen: pasAan_('Boten', per) + pasAan_('Zeilen', per) };
}
// Haalt de proefgegevens weg: alles waarvan de id met "demo" begint, meldingen bij verzonnen zeilen en motoren,
// en verzonnen bouwjaren en prijzen bij echte boten
function proefwissen_(n) {
  if (n < 4) return telaag_(4);
  let k = 0;
  ['Boten', 'Zeilen', 'Meldingen', 'Materiaallog'].forEach(function (naam) {
    const demo = kolom_(naam, 'id').map(function (x) { return /^demo/i.test(x); }), sh = tab_(naam);
    if (naam === 'Meldingen') kolom_(naam, 'bootId').forEach(function (x, i) { if (/^demo/i.test(x)) demo[i] = true; });
    let i = demo.length - 1;   // van onder naar boven, aaneengesloten rijen in één keer
    while (i >= 0) { if (!demo[i]) { i--; continue; } let j = i; while (j > 0 && demo[j - 1]) j--; sh.deleteRows(j + 2, i - j + 1); k += i - j + 1; i = j - 1; }
  });
  const per = {}; rijen_('Boten').forEach(function (r) { if (r.opmerking === 'Proefgegevens') per[r.id] = { bouwjaar: '', aanschafjaar: '', aanschafprijs: '', opmerking: '' }; });
  pasAan_('Boten', per);
  return { ok: true, opgeslagen: k };
}

// ---------- algemeen materiaal ----------
const MATSOORT = { uit: 1, terug: 1, erbij: 2, telling: 2, verplaatst: 2 };   // minimaal niveau
function materiaal_(regels, n) {
  if (!regels.length) return { ok: true }; if (regels.length > 250) return { ok: false, fout: 'Te veel regels tegelijk' };
  const alle = locaties_(), loc = {}, art = {}, er = {}; Object.keys(alle).forEach(function (l) { if (!alle[l].extern) loc[l] = 1; }); kolom_('Algemeen materiaal', 'id').forEach(function (x) { art[x] = 1; }); kolom_('Materiaallog', 'id').forEach(function (x) { er[x] = 1; });
  for (let i = 0; i < regels.length; i++) { const r = regels[i]; if (!(r.soort in MATSOORT)) return { ok: false, fout: 'Onbekende soort' }; if (n < MATSOORT[r.soort]) return telaag_(MATSOORT[r.soort]); if (!loc[r.locatie] || (r.soort === 'verplaatst' && !loc[r.naar])) return { ok: false, fout: 'Onbekende locatie' }; if (!art[r.artikel]) return { ok: false, fout: 'Onbekend artikel' }; }
  const uit = regels.filter(function (r) { return !er[r.id]; }).map(function (r) { return { id: t_(r.id, 60), datum: new Date(r.datum || Date.now()), week: t_(r.week, 40), locatie: t_(r.locatie, 20), artikel: t_(r.artikel, 40), soort: r.soort, aantal: Math.max(0, Math.min(9999, Math.round(Number(r.aantal) || 0))), naar: t_(r.naar, 20), naam: t_(r.naam, 80), rol: t_(r.rol, 80), opmerking: t_(r.opmerking, 500) }; });
  schrijf_('Materiaallog', uit);
  return { ok: true, opgeslagen: uit.length };
}
function artikel_(b, n) {
  if (n < 4) return telaag_(4);
  const a = b.artikel || {}; if (!a.id || !t_(a.categorie).trim() || !t_(a.maat).trim()) return { ok: false, fout: 'Soort en maat zijn verplicht' };
  if (kolom_('Algemeen materiaal', 'id').indexOf(String(a.id)) < 0) schrijf_('Algemeen materiaal', [{ id: t_(a.id, 40), categorie: t_(a.categorie, 60), maat: t_(a.maat, 60) }]);
  return { ok: true };
}

// ---------- foto's ----------
function fotomap_() { const it = DriveApp.getFoldersByName(FOTOMAP); return it.hasNext() ? it.next() : DriveApp.createFolder(FOTOMAP); }
function submap_(ouder, naam) { const it = ouder.getFoldersByName(naam); return it.hasNext() ? it.next() : ouder.createFolder(naam); }
function bewaarFoto_(dataUrl, b, m) {
  const d = String(dataUrl).split(','), mime = (d[0].match(/data:(.*?);/) || [])[1] || 'image/jpeg';
  const blob = Utilities.newBlob(Utilities.base64Decode(d[1]), mime, Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HHmm') + ' ' + b.naam + ' ' + (m.onderdeel || m.type) + '.jpg');
  const f = submap_(submap_(fotomap_(), b.locatie || 'Overig'), b.naam).createFile(blob);
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return 'https://drive.google.com/thumbnail?id=' + f.getId() + '&sz=w1200';
}
