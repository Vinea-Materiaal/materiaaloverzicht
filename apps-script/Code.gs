/**
 * Materiaaloverzicht · Google Apps Script (backend)
 *
 * Dit script hoort bij de Google Sheet van het materiaaloverzicht.
 * Het levert de gegevens aan de website en schrijft nieuwe meldingen weg.
 *
 * Eenmalig instellen: zie INSTALLATIE.md
 *  1. Extensies > Apps Script, plak dit bestand in Code.gs en sla op.
 *  2. Kies bovenin de functie "installeer" en klik op Uitvoeren (geef toestemming).
 *  3. Implementeren > Nieuwe implementatie > Web-app,
 *     Uitvoeren als: ik · Toegang: iedereen. Kopieer de URL van de web-app.
 */

const TABS = {
  Locaties: ['id', 'naam'],
  Boten: ['id', 'type', 'nummer', 'locatie', 'sectie', 'status'],
  Onderdelen: ['type', 'onderdeel', 'opmerking'],
  Weken: ['label', 'van', 'tot'],
  Meldingen: ['id', 'datum', 'week', 'bootId', 'type', 'naam', 'rol', 'soort', 'onderdeel', 'beschrijving', 'inzetbaar', 'oplossing', 'refs', 'actie', 'foto', 'verborgen']
};
const FOTOMAP = 'Materiaaloverzicht foto\'s';

// Startgegevens voor Us Hiem (uit de overdrachtsheet). Alleen gebruikt door "installeer".
const SEED = {"locaties": [["HIEM", "Us Hiem"]], "boten": [["HIEM-VALK-11", "Valk", "11", "HIEM", "KB", "in de vloot"], ["HIEM-VALK-12", "Valk", "12", "HIEM", "KB", "in de vloot"], ["HIEM-VALK-13", "Valk", "13", "HIEM", "KB", "in de vloot"], ["HIEM-VALK-14", "Valk", "14", "HIEM", "KB", "in de vloot"], ["HIEM-VALK-15", "Valk", "15", "HIEM", "KB", "in de vloot"], ["HIEM-VAGO-1", "Laser Vago", "1", "HIEM", "ZB", "in de vloot"], ["HIEM-VAGO-2", "Laser Vago", "2", "HIEM", "ZB", "in de vloot"], ["HIEM-VAGO-3", "Laser Vago", "3", "HIEM", "ZB", "in de vloot"], ["HIEM-VAGO-4", "Laser Vago", "4", "HIEM", "ZB", "in de vloot"], ["HIEM-VAGO-5", "Laser Vago", "5", "HIEM", "ZB", "in de vloot"], ["HIEM-VAGO-147", "Laser Vago", "147", "HIEM", "ZB", "in de vloot"], ["HIEM-BAHIA-6", "Bahia", "6", "HIEM", "ZB", "in de vloot"], ["HIEM-TOPAZ-6455", "Topaz Uno/Duo", "6455", "HIEM", "ZB", "in de vloot"], ["HIEM-TOPAZ-6456", "Topaz Uno/Duo", "6456", "HIEM", "ZB", "in de vloot"], ["HIEM-TOPAZ-7422", "Topaz Uno/Duo", "7422", "HIEM", "ZB", "in de vloot"], ["HIEM-TRES-3501", "Topaz Tres", "3501", "HIEM", "ZB", "in de vloot"], ["HIEM-TRES-3647", "Topaz Tres", "3647", "HIEM", "ZB", "in de vloot"], ["HIEM-FEVA-140", "RS Feva", "140", "HIEM", "ZB", "in de vloot"], ["HIEM-FEVA-146", "RS Feva", "146", "HIEM", "ZB", "in de vloot"], ["HIEM-FEVA-7135", "RS Feva", "7135", "HIEM", "ZB", "in de vloot"], ["HIEM-FEVA-7522", "RS Feva", "7522", "HIEM", "ZB", "in de vloot"], ["HIEM-T16-7", "Topaz 16", "7", "HIEM", "CAT", "in de vloot"], ["HIEM-T16-8", "Topaz 16", "8", "HIEM", "CAT", "in de vloot"], ["HIEM-T16-9", "Topaz 16", "9", "HIEM", "CAT", "in de vloot"], ["HIEM-T16-10", "Topaz 16", "10", "HIEM", "CAT", "in de vloot"], ["HIEM-HOBIE-141", "Hobie T1", "141", "HIEM", "CAT", "in de vloot"], ["HIEM-HOBIE-143", "Hobie T1", "143", "HIEM", "CAT", "in de vloot"], ["HIEM-HOBIE-144", "Hobie T1", "144", "HIEM", "CAT", "in de vloot"], ["HIEM-MB-16", "Motorboot", "16", "HIEM", "Motor", "in de vloot"], ["HIEM-MB-17", "Motorboot", "17", "HIEM", "Motor", "in de vloot"], ["HIEM-MB-18", "Motorboot", "18", "HIEM", "Motor", "in de vloot"], ["HIEM-MB-19", "Motorboot", "19", "HIEM", "Motor", "in de vloot"], ["HIEM-MB-20", "Motorboot", "20", "HIEM", "Motor", "in de vloot"], ["HIEM-MB-21", "Motorboot", "21", "HIEM", "Motor", "in de vloot"], ["HIEM-MB-22", "Motorboot", "22", "HIEM", "Motor", "in de vloot"], ["HIEM-MB-32", "Motorboot", "32", "HIEM", "Motor", "in de vloot"], ["HIEM-MOT-24", "Buitenboordmotor", "24", "HIEM", "Motor", "in de vloot"], ["HIEM-MOT-25", "Buitenboordmotor", "25", "HIEM", "Motor", "in de vloot"], ["HIEM-MOT-26", "Buitenboordmotor", "26", "HIEM", "Motor", "in de vloot"], ["HIEM-MOT-27", "Buitenboordmotor", "27", "HIEM", "Motor", "in de vloot"], ["HIEM-MOT-28", "Buitenboordmotor", "28", "HIEM", "Motor", "in de vloot"], ["HIEM-MOT-29", "Buitenboordmotor", "29", "HIEM", "Motor", "in de vloot"], ["HIEM-MOT-30", "Buitenboordmotor", "30", "HIEM", "Motor", "in de vloot"], ["HIEM-MOT-31", "Buitenboordmotor", "31", "HIEM", "Motor", "in de vloot"], ["HIEM-SURF-077", "Surfset", "077", "HIEM", "Surf", "in de vloot"], ["HIEM-SURF-078", "Surfset", "078", "HIEM", "Surf", "in de vloot"], ["HIEM-SURF-079", "Surfset", "079", "HIEM", "Surf", "in de vloot"], ["HIEM-SURF-080", "Surfset", "080", "HIEM", "Surf", "in de vloot"], ["HIEM-VLOT-1", "Vlot", "1", "HIEM", "Algemeen", "in de vloot"]], "onderdelen": [["Valk", "Romp"], ["Valk", "Mast"], ["Valk", "Giek"], ["Valk", "Grootzeil"], ["Valk", "Fok"], ["Valk", "Roer"], ["Valk", "Roerblad"], ["Valk", "Helmstok"], ["Valk", "Roerophouder"], ["Valk", "Zwaard"], ["Valk", "Grootschoot"], ["Valk", "Fokkenschoot"], ["Valk", "Val"], ["Valk", "Neerhouder"], ["Valk", "Cunningham"], ["Valk", "Onderlijkstrekker"], ["Valk", "Want / stagen"], ["Valk", "Blokken"], ["Valk", "Lensdop"], ["Valk", "Vooronder"], ["Valk", "Kikker"], ["Valk", "Fokkeloet"], ["Valk", "Anker"], ["Laser Vago", "Romp"], ["Laser Vago", "Mast"], ["Laser Vago", "Giek"], ["Laser Vago", "Grootzeil"], ["Laser Vago", "Fok"], ["Laser Vago", "Roer"], ["Laser Vago", "Roerblad"], ["Laser Vago", "Helmstok"], ["Laser Vago", "Roerophouder"], ["Laser Vago", "Zwaard"], ["Laser Vago", "Grootschoot"], ["Laser Vago", "Fokkenschoot"], ["Laser Vago", "Val"], ["Laser Vago", "Neerhouder"], ["Laser Vago", "Cunningham"], ["Laser Vago", "Onderlijkstrekker"], ["Laser Vago", "Want / stagen"], ["Laser Vago", "Blokken"], ["Laser Vago", "Lensdop"], ["Laser Vago", "Hangbanden"], ["Laser Vago", "Gennaker"], ["Laser Vago", "Gennakerval"], ["Laser Vago", "Gennakersysteem"], ["Laser Vago", "Rolfok"], ["Laser Vago", "Wartel fok"], ["Laser Vago", "Klipje zwaard"], ["Bahia", "Romp"], ["Bahia", "Mast"], ["Bahia", "Giek"], ["Bahia", "Grootzeil"], ["Bahia", "Fok"], ["Bahia", "Roer"], ["Bahia", "Roerblad"], ["Bahia", "Helmstok"], ["Bahia", "Roerophouder"], ["Bahia", "Zwaard"], ["Bahia", "Grootschoot"], ["Bahia", "Fokkenschoot"], ["Bahia", "Val"], ["Bahia", "Neerhouder"], ["Bahia", "Cunningham"], ["Bahia", "Onderlijkstrekker"], ["Bahia", "Want / stagen"], ["Bahia", "Blokken"], ["Bahia", "Lensdop"], ["Bahia", "Hangbanden"], ["Bahia", "Gennaker"], ["Bahia", "Gennakerval"], ["Topaz Uno/Duo", "Romp"], ["Topaz Uno/Duo", "Mast"], ["Topaz Uno/Duo", "Giek"], ["Topaz Uno/Duo", "Grootzeil"], ["Topaz Uno/Duo", "Fok"], ["Topaz Uno/Duo", "Roer"], ["Topaz Uno/Duo", "Roerblad"], ["Topaz Uno/Duo", "Helmstok"], ["Topaz Uno/Duo", "Roerophouder"], ["Topaz Uno/Duo", "Zwaard"], ["Topaz Uno/Duo", "Grootschoot"], ["Topaz Uno/Duo", "Fokkenschoot"], ["Topaz Uno/Duo", "Val"], ["Topaz Uno/Duo", "Neerhouder"], ["Topaz Uno/Duo", "Cunningham"], ["Topaz Uno/Duo", "Onderlijkstrekker"], ["Topaz Uno/Duo", "Want / stagen"], ["Topaz Uno/Duo", "Blokken"], ["Topaz Uno/Duo", "Lensdop"], ["Topaz Uno/Duo", "Hangbanden"], ["Topaz Tres", "Romp"], ["Topaz Tres", "Mast"], ["Topaz Tres", "Giek"], ["Topaz Tres", "Grootzeil"], ["Topaz Tres", "Fok"], ["Topaz Tres", "Roer"], ["Topaz Tres", "Roerblad"], ["Topaz Tres", "Helmstok"], ["Topaz Tres", "Roerophouder"], ["Topaz Tres", "Zwaard"], ["Topaz Tres", "Grootschoot"], ["Topaz Tres", "Fokkenschoot"], ["Topaz Tres", "Val"], ["Topaz Tres", "Neerhouder"], ["Topaz Tres", "Cunningham"], ["Topaz Tres", "Onderlijkstrekker"], ["Topaz Tres", "Want / stagen"], ["Topaz Tres", "Blokken"], ["Topaz Tres", "Lensdop"], ["Topaz Tres", "Hangbanden"], ["Topaz Tres", "Gennaker"], ["Topaz Tres", "Gennakerval"], ["Topaz Tres", "Retriever"], ["RS Feva", "Romp"], ["RS Feva", "Mast"], ["RS Feva", "Giek"], ["RS Feva", "Grootzeil"], ["RS Feva", "Fok"], ["RS Feva", "Roer"], ["RS Feva", "Roerblad"], ["RS Feva", "Helmstok"], ["RS Feva", "Roerophouder"], ["RS Feva", "Zwaard"], ["RS Feva", "Grootschoot"], ["RS Feva", "Fokkenschoot"], ["RS Feva", "Val"], ["RS Feva", "Neerhouder"], ["RS Feva", "Cunningham"], ["RS Feva", "Onderlijkstrekker"], ["RS Feva", "Want / stagen"], ["RS Feva", "Blokken"], ["RS Feva", "Lensdop"], ["RS Feva", "Hangbanden"], ["RS Feva", "Gennaker"], ["RS Feva", "Gennakerval"], ["Topaz 16", "Drijvers"], ["Topaz 16", "Trampoline"], ["Topaz 16", "Mast"], ["Topaz 16", "Grootzeil"], ["Topaz 16", "Fok"], ["Topaz 16", "Roerbladen"], ["Topaz 16", "Crossbar"], ["Topaz 16", "Joystick"], ["Topaz 16", "Achterbeam"], ["Topaz 16", "Voorbeam"], ["Topaz 16", "Traveller"], ["Topaz 16", "Grootschoot"], ["Topaz 16", "Fokkenschoot"], ["Topaz 16", "Neerhouder roer"], ["Topaz 16", "Voorlandvast"], ["Topaz 16", "Want / stagen"], ["Hobie T1", "Drijvers"], ["Hobie T1", "Trampoline"], ["Hobie T1", "Mast"], ["Hobie T1", "Grootzeil"], ["Hobie T1", "Fok"], ["Hobie T1", "Roerbladen"], ["Hobie T1", "Crossbar"], ["Hobie T1", "Joystick"], ["Hobie T1", "Achterbeam"], ["Hobie T1", "Doppen beam"], ["Hobie T1", "Traveller"], ["Hobie T1", "Grootschoot"], ["Hobie T1", "Want / stagen"], ["Motorboot", "Romp"], ["Motorboot", "Lek"], ["Motorboot", "Stuur"], ["Motorboot", "Bijboot-kussens"], ["Motorboot", "Peddel"], ["Motorboot", "Anker"], ["Motorboot", "Landvast"], ["Motorboot", "Brandstoftank"], ["Motorboot", "Brandstofleiding"], ["Buitenboordmotor", "Starter / trekkoord"], ["Buitenboordmotor", "Choke"], ["Buitenboordmotor", "Schakelbak"], ["Buitenboordmotor", "Dodemansknop"], ["Buitenboordmotor", "Gashendel"], ["Buitenboordmotor", "Schroef"], ["Buitenboordmotor", "Koelwater"], ["Buitenboordmotor", "Bougie"], ["Buitenboordmotor", "Brandstofleiding"], ["Surfset", "Plank"], ["Surfset", "Zeil"], ["Surfset", "Mast"], ["Surfset", "Giek"], ["Surfset", "Mastvoet"], ["Surfset", "Vin"], ["Surfset", "Uphaul"], ["Surfset", "Verlengstuk"], ["Vlot", "Drijvers"], ["Vlot", "Planken"], ["Vlot", "Touwen"], ["Vlot", "Anker"]], "weken": [["Voorseizoen 1", "2027-04-24", "2027-04-30"], ["Zomerweek 1", "2027-07-03", "2027-07-09"], ["Zomerweek 2", "2027-07-10", "2027-07-16"], ["Zomerweek 3", "2027-07-17", "2027-07-23"], ["Zomerweek 4", "2027-07-24", "2027-07-30"], ["Zomerweek 5", "2027-07-31", "2027-08-06"], ["Zomerweek 6", "2027-08-07", "2027-08-13"], ["Zomerweek 7", "2027-08-14", "2027-08-20"], ["Zomerweek 8", "2027-08-21", "2027-08-27"]]};

function installeer() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(TABS).forEach(naam => {
    let sh = ss.getSheetByName(naam);
    if (!sh) sh = ss.insertSheet(naam);
    if (sh.getLastRow() === 0) {
      sh.appendRow(TABS[naam]);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, TABS[naam].length).setFontWeight('bold').setBackground('#e6f4f4');
    }
  });
  const vul = (naam, rijen) => { const sh = ss.getSheetByName(naam); if (sh.getLastRow() === 1 && rijen.length) sh.getRange(2, 1, rijen.length, rijen[0].length).setValues(rijen); };
  vul('Locaties', SEED.locaties);
  vul('Boten', SEED.boten);
  vul('Onderdelen', SEED.onderdelen.map(r => [r[0], r[1], '']));
  vul('Weken', SEED.weken);
  ss.getSheetByName('Meldingen').getRange('B:B').setNumberFormat('yyyy-mm-dd hh:mm');
  ss.getSheetByName('Weken').getRange('B:C').setNumberFormat('yyyy-mm-dd');
  const s1 = ss.getSheetByName('Sheet1') || ss.getSheetByName('Blad1');
  if (s1 && s1.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s1);
  fotomap_();
  return 'Klaar';
}

function rijen_(naam) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(naam);
  const v = sh.getDataRange().getValues();
  const kop = v.shift();
  return v.filter(r => r.join('') !== '').map(r => { const o = {}; kop.forEach((k, i) => o[k] = r[i]); return o; });
}
const tz_ = () => Session.getScriptTimeZone();
const dag_ = (d) => d instanceof Date ? Utilities.formatDate(d, tz_(), 'yyyy-MM-dd') : String(d || '');
const tijdstip_ = (d) => d instanceof Date ? d.toISOString() : String(d || '');

function alles_() {
  const onderdelen = {};
  rijen_('Onderdelen').forEach(r => (onderdelen[r.type] = onderdelen[r.type] || []).push(String(r.onderdeel)));
  return {
    locaties: rijen_('Locaties').map(r => ({ id: String(r.id), naam: String(r.naam) })),
    boten: rijen_('Boten').map(r => ({ id: String(r.id), type: String(r.type), nummer: String(r.nummer), locatie: String(r.locatie), sectie: String(r.sectie), status: String(r.status) })),
    onderdelen: onderdelen,
    weken: rijen_('Weken').map(r => ({ label: String(r.label), van: dag_(r.van), tot: dag_(r.tot) })),
    meldingen: rijen_('Meldingen').filter(r => !r.verborgen).map(r => ({
      id: String(r.id), datum: tijdstip_(r.datum), week: String(r.week), bootId: String(r.bootId), type: String(r.type),
      naam: String(r.naam), rol: String(r.rol), soort: String(r.soort), onderdeel: String(r.onderdeel), beschrijving: String(r.beschrijving),
      inzetbaar: String(r.inzetbaar), oplossing: String(r.oplossing), refs: String(r.refs || '').split(',').filter(String), actie: String(r.actie), foto: String(r.foto)
    }))
  };
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet(e) {
  try { return json_(alles_()); }
  catch (err) { return json_({ fout: String(err) }); }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const body = JSON.parse(e.postData.contents);
    if (body.actie !== 'melding') return json_({ ok: false, fout: 'Onbekende actie' });
    const m = body.melding || {};
    const boten = rijen_('Boten');
    const b = boten.find(x => String(x.id) === String(m.bootId));
    if (!b) return json_({ ok: false, fout: 'Onbekende boot' });
    if (['schade', 'reparatie', 'controle', 'klus'].indexOf(m.type) < 0) return json_({ ok: false, fout: 'Onbekend type melding' });
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Meldingen');
    // Dubbel versturen (bijv. na geen bereik) voorkomen
    const ids = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(r => String(r[0])) : [];
    if (ids.indexOf(String(m.id)) >= 0) return json_({ ok: true, dubbel: true });
    let foto = '';
    if (m.foto && String(m.foto).indexOf('data:image') === 0) foto = bewaarFoto_(m.foto, b, m);
    const t = (s, n) => String(s || '').slice(0, n || 2000);
    sh.appendRow([t(m.id, 60), new Date(m.datum || Date.now()), t(m.week, 40), t(m.bootId, 60), m.type, t(m.naam, 80), t(m.rol, 40), t(m.soort, 40), t(m.onderdeel, 120),
      t(m.beschrijving), t(m.inzetbaar, 5), t(m.oplossing, 20), (m.refs || []).join(','), t(m.actie, 20), foto, '']);
    // Zelf toegevoegd onderdeel bijschrijven, zodat de beheerder het kan controleren
    if (m.type !== 'klus' && m.onderdeel) {
      const lijst = rijen_('Onderdelen').filter(r => String(r.type) === String(b.type)).map(r => String(r.onderdeel).toLowerCase());
      if (lijst.indexOf(String(m.onderdeel).toLowerCase()) < 0)
        SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Onderdelen').appendRow([b.type, t(m.onderdeel, 120), 'nieuw, toegevoegd door ' + t(m.naam, 80)]);
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, fout: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function fotomap_() {
  const it = DriveApp.getFoldersByName(FOTOMAP);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOTOMAP);
}
function submap_(ouder, naam) {
  const it = ouder.getFoldersByName(naam);
  return it.hasNext() ? it.next() : ouder.createFolder(naam);
}
function bewaarFoto_(dataUrl, b, m) {
  const parts = String(dataUrl).split(',');
  const mime = (parts[0].match(/data:(.*?);/) || [])[1] || 'image/jpeg';
  const blob = Utilities.newBlob(Utilities.base64Decode(parts[1]), mime,
    Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HHmm') + ' ' + b.type + ' ' + b.nummer + ' ' + (m.onderdeel || m.type) + '.jpg');
  const map = submap_(submap_(fotomap_(), String(b.locatie)), b.type + ' ' + b.nummer);
  const f = map.createFile(blob);
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return 'https://drive.google.com/thumbnail?id=' + f.getId() + '&sz=w1200';
}
