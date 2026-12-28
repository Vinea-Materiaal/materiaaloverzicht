/**
 * Materiaaloverzicht · Google Apps Script (backend)
 *
 * Dit script hoort bij de Google Sheet van het materiaaloverzicht.
 * Het levert de gegevens aan de website en schrijft nieuwe meldingen weg.
 *
 * Eenmalig instellen: zie INSTALLATIE.md
 * Versie 5 (december 2026): geen startcodes meer in het script; ontbrekende codes worden willekeurig gemaakt.
 * Versie 4 (december 2026): vier toegangsniveaus (instructeur, kader, klus, beheer); zonder code geen gegevens.
 * Versie 3 (december 2026): algemeen materiaal (aantallen per locatie).
 * Versie 2 (december 2026): toegangscodes in tabblad Instellingen, verplaatsen van boten, meerdere meldingen tegelijk.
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
// ---------- algemeen materiaal (aantallen per locatie, geen tags) ----------
const MAT_TABS = {
  'Algemeen materiaal': ['id', 'categorie', 'maat'],
  'Materiaallog': ['id', 'datum', 'week', 'locatie', 'artikel', 'soort', 'aantal', 'naar', 'naam', 'rol', 'opmerking', 'verborgen'],
  'Minimum': ['locatie', 'artikel', 'minimum']
};
const MAT_START = [
  ['ZV-25', 'Zwemvesten', '25–40 kg'], ['ZV-40', 'Zwemvesten', '40–60 kg'], ['ZV-60', 'Zwemvesten', '60–80 kg'], ['ZV-80', 'Zwemvesten', '80+ kg'],
  ['WS-XS', 'Wetsuits', 'XS'], ['WS-S', 'Wetsuits', 'S'], ['WS-M', 'Wetsuits', 'M'], ['WS-L', 'Wetsuits', 'L'], ['WS-XL', 'Wetsuits', 'XL'],
  ['TV-XS', 'Trapezevesten', 'XS'], ['TV-S', 'Trapezevesten', 'S'], ['TV-M', 'Trapezevesten', 'M'], ['TV-L', 'Trapezevesten', 'L'], ['TV-XL', 'Trapezevesten', 'XL'],
  ['HE-S', 'Helmen', 'S'], ['HE-M', 'Helmen', 'M'], ['HE-L', 'Helmen', 'L'],
  ['AN-DAN', 'Ankers', 'Danforth'], ['AN-POOL', 'Ankers', 'Poolanker'], ['AN-PAR', 'Ankers', 'Paraplu-anker'],
  ['BOEI', 'Boeien', 'Boei']
];
function materiaalTabs_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(MAT_TABS).forEach(naam => {
    let sh = ss.getSheetByName(naam);
    if (!sh) {
      sh = ss.insertSheet(naam);
      sh.appendRow(MAT_TABS[naam]); sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, MAT_TABS[naam].length).setFontWeight('bold').setBackground('#e6f4f4');
      if (naam === 'Algemeen materiaal') sh.getRange(2, 1, MAT_START.length, 3).setValues(MAT_START);
      if (naam === 'Materiaallog') sh.getRange('B:B').setNumberFormat('yyyy-mm-dd hh:mm');
    }
  });
}
// Eenmalig uitvoeren na de update (gebeurt anders automatisch bij het eerste gebruik)
function materiaalAanmaken() { materiaalTabs_(); return 'Klaar'; }

const FOTOMAP = 'Materiaaloverzicht foto\'s';

// Startgegevens voor Us Hiem, De Steven en De Viking (tagnummers uit de overdrachtsheet). Alleen gebruikt door "installeer".
const SEED = {"locaties": [["HIEM", "Us Hiem"], ["STEVEN", "De Steven"], ["VIKING", "De Viking"]], "boten": [["STEVEN-VALK-001", "Valk", "001", "STEVEN", "KB", "in de vloot"], ["STEVEN-VALK-002", "Valk", "002", "STEVEN", "KB", "in de vloot"], ["STEVEN-TOPAZUNO-003", "Topaz Uno", "003", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-TOPAZUNO-004", "Topaz Uno", "004", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-TOPAZUNO-005", "Topaz Uno", "005", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-RSFEVA-006", "RS Feva", "006", "STEVEN", "ZB", "in de vloot"], ["STEVEN-RSFEVA-007", "RS Feva", "007", "STEVEN", "ZB", "in de vloot"], ["STEVEN-RSFEVA-008", "RS Feva", "008", "STEVEN", "ZB", "in de vloot"], ["STEVEN-HOBIECATSY-009", "Hobie Catsy", "009", "STEVEN", "JZ-Cat", "in de vloot"], ["STEVEN-HOBIECATSY-010", "Hobie Catsy", "010", "STEVEN", "JZ-Cat", "in de vloot"], ["STEVEN-HOBIECATSY-011", "Hobie Catsy", "011", "STEVEN", "JZ-Cat", "in de vloot"], ["STEVEN-LASERPICO-012", "Laser Pico", "012", "STEVEN", "JZ-2M", "in de vloot"], ["STEVEN-LASERPICO-013", "Laser Pico", "013", "STEVEN", "JZ-2M", "in de vloot"], ["STEVEN-LASERPICO-014", "Laser Pico", "014", "STEVEN", "JZ-2M", "in de vloot"], ["STEVEN-LASERPICO-015", "Laser Pico", "015", "STEVEN", "JZ-2M", "in de vloot"], ["STEVEN-LASERPICO-016", "Laser Pico", "016", "STEVEN", "JZ-2M", "in de vloot"], ["STEVEN-LASERPICO-017", "Laser Pico", "017", "STEVEN", "JZ-2M", "in de vloot"], ["STEVEN-OPTIMIST-018", "Optimist", "018", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-019", "Optimist", "019", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-020", "Optimist", "020", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-021", "Optimist", "021", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-022", "Optimist", "022", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-023", "Optimist", "023", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-024", "Optimist", "024", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-025", "Optimist", "025", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-026", "Optimist", "026", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-027", "Optimist", "027", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-028", "Optimist", "028", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-029", "Optimist", "029", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-030", "Optimist", "030", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-031", "Optimist", "031", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-032", "Optimist", "032", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-033", "Optimist", "033", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-034", "Optimist", "034", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-035", "Optimist", "035", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-036", "Optimist", "036", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-037", "Optimist", "037", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-038", "Optimist", "038", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-039", "Optimist", "039", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-040", "Optimist", "040", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-041", "Optimist", "041", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-042", "Optimist", "042", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-043", "Optimist", "043", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-044", "Optimist", "044", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-045", "Optimist", "045", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-046", "Optimist", "046", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-OPTIMIST-047", "Optimist", "047", "STEVEN", "JZ-1M", "in de vloot"], ["STEVEN-SURFSET-048", "Surfset", "048", "STEVEN", "SURF", "in de vloot"], ["STEVEN-SURFSET-049", "Surfset", "049", "STEVEN", "SURF", "in de vloot"], ["STEVEN-SURFSET-050", "Surfset", "050", "STEVEN", "SURF", "in de vloot"], ["STEVEN-SURFSET-051", "Surfset", "051", "STEVEN", "SURF", "in de vloot"], ["STEVEN-SURFSET-052", "Surfset", "052", "STEVEN", "SURF", "in de vloot"], ["STEVEN-SURFSET-053", "Surfset", "053", "STEVEN", "SURF", "in de vloot"], ["HIEM-VALK-054", "Valk", "054", "HIEM", "KB", "in de vloot"], ["HIEM-VALK-055", "Valk", "055", "HIEM", "KB", "in de vloot"], ["HIEM-VALK-056", "Valk", "056", "HIEM", "KB", "in de vloot"], ["HIEM-VALK-057", "Valk", "057", "HIEM", "KB", "in de vloot"], ["HIEM-VALK-058", "Valk", "058", "HIEM", "KB", "in de vloot"], ["HIEM-LASERVAGO-059", "Laser Vago", "059", "HIEM", "ZB", "in de vloot"], ["HIEM-LASERVAGO-060", "Laser Vago", "060", "HIEM", "ZB", "in de vloot"], ["HIEM-LASERVAGO-061", "Laser Vago", "061", "HIEM", "ZB", "in de vloot"], ["HIEM-LASERVAGO-062", "Laser Vago", "062", "HIEM", "ZB", "in de vloot"], ["HIEM-LASERVAGO-063", "Laser Vago", "063", "HIEM", "ZB", "in de vloot"], ["HIEM-BAHIA-064", "Bahia", "064", "HIEM", "ZB", "in de vloot"], ["HIEM-TOPAZTRES-065", "Topaz Tres", "065", "HIEM", "ZB", "in de vloot"], ["HIEM-TOPAZTRES-066", "Topaz Tres", "066", "HIEM", "ZB", "in de vloot"], ["HIEM-TOPAZTRES-067", "Topaz Tres", "067", "HIEM", "ZB", "in de vloot"], ["HIEM-RSFEVA-068", "RS Feva", "068", "HIEM", "ZB", "in de vloot"], ["HIEM-RSFEVA-069", "RS Feva", "069", "HIEM", "ZB", "in de vloot"], ["HIEM-RSFEVA-070", "RS Feva", "070", "HIEM", "ZB", "in de vloot"], ["HIEM-TOPAZ16-071", "Topaz 16", "071", "HIEM", "CAT", "in de vloot"], ["HIEM-TOPAZ16-072", "Topaz 16", "072", "HIEM", "CAT", "in de vloot"], ["HIEM-TOPAZ16-073", "Topaz 16", "073", "HIEM", "CAT", "in de vloot"], ["HIEM-HOBIET1-074", "Hobie T1", "074", "HIEM", "CAT", "in de vloot"], ["HIEM-HOBIET1-075", "Hobie T1", "075", "HIEM", "CAT", "in de vloot"], ["HIEM-HOBIET1-076", "Hobie T1", "076", "HIEM", "CAT", "in de vloot"], ["HIEM-SURFSET-077", "Surfset", "077", "HIEM", "SURF", "in de vloot"], ["HIEM-SURFSET-078", "Surfset", "078", "HIEM", "SURF", "in de vloot"], ["HIEM-SURFSET-079", "Surfset", "079", "HIEM", "SURF", "in de vloot"], ["HIEM-SURFSET-080", "Surfset", "080", "HIEM", "SURF", "in de vloot"], ["HIEM-SURFSET-081", "Surfset", "081", "HIEM", "SURF", "in de vloot"], ["HIEM-SURFSET-082", "Surfset", "082", "HIEM", "SURF", "in de vloot"], ["VIKING-MOTORTOHAT-33", "Motor Tohatsu 5/6pk", "33", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORTOHAT-34", "Motor Tohatsu 5/6pk", "34", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORTOHAT-35", "Motor Tohatsu 5/6pk", "35", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORTOHAT-36", "Motor Tohatsu 5/6pk", "36", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORTOHAT-37", "Motor Tohatsu 5/6pk", "37", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORTOHAT-TW", "Motor Tohatsu 6pk", "tag weg", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORHONDA-38", "Motor Honda 8pk", "38", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORTOHAT-39", "Motor Tohatsu 8pk", "39", "VIKING", "Motor", "in de vloot"], ["VIKING-DART16-43", "Dart 16", "43", "VIKING", "CAT", "in de vloot"], ["VIKING-TOPAZ16-42", "Topaz 16", "42", "VIKING", "CAT", "in de vloot"], ["VIKING-TOPAZ16-41", "Topaz 16", "41", "VIKING", "CAT", "in de vloot"], ["VIKING-TOPAZ14-44", "Topaz 14", "44", "VIKING", "CAT", "in de vloot"], ["VIKING-TOPAZ14-45", "Topaz 14", "45", "VIKING", "CAT", "in de vloot"], ["VIKING-TOPAZ14-46", "Topaz 14", "46", "VIKING", "CAT", "in de vloot"], ["VIKING-LASERVAGO-47", "Laser Vago", "47", "VIKING", "ZB", "in de vloot"], ["VIKING-LASERVAGO-48", "Laser Vago", "48", "VIKING", "ZB", "in de vloot"], ["VIKING-LASERVAGO-49", "Laser Vago", "49", "VIKING", "ZB", "in de vloot"], ["VIKING-TOPAZTRES-TWZWARTEGENN", "Topaz Tres", "tag weg (zwarte gennakerzak)", "VIKING", "ZB", "in de vloot"], ["VIKING-TOPAZTRES-TW", "Topaz Tres", "tag weg", "VIKING", "ZB", "in de vloot"], ["VIKING-TOPAZTRES-1681", "Topaz Tres", "1681", "VIKING", "ZB", "in de vloot"], ["VIKING-MOTORBOOT-54", "Motorboot", "54", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORBOOT-55", "Motorboot", "55", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORBOOT-56", "Motorboot", "56", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORBOOT-57", "Motorboot", "57", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORBOOT-58", "Motorboot", "58", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORBOOT-59", "Motorboot", "59", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORBOOT-60", "Motorboot", "60", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORBOOT-61", "Motorboot", "61", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORBOOT-62", "Motorboot", "62", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORBOOT-63", "Motorboot", "63", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORBOOT-64", "Motorboot", "64", "VIKING", "Motor", "in de vloot"], ["VIKING-MOTORBOOT-65", "Motorboot", "65", "VIKING", "Motor", "in de vloot"], ["VIKING-LASERPICO-66", "Laser Pico", "66", "VIKING", "JZ-2M", "in de vloot"], ["VIKING-LASERPICO-67", "Laser Pico", "67", "VIKING", "JZ-2M", "in de vloot"], ["VIKING-LASERPICO-68", "Laser Pico", "68", "VIKING", "JZ-2M", "in de vloot"], ["VIKING-LASERPICO-69", "Laser Pico", "69", "VIKING", "JZ-2M", "in de vloot"], ["VIKING-OPENBIC-70", "Open Bic", "70", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPENBIC-71", "Open Bic", "71", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPENBIC-72", "Open Bic", "72", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPENBIC-73", "Open Bic", "73", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPENBIC-74", "Open Bic", "74", "VIKING", "JZ-1M", "in de vloot"], ["STEVEN-MOTORBOOT-127", "Motorboot", "127", "STEVEN", "Motor", "in de vloot"], ["STEVEN-MOTORBOOT-128", "Motorboot", "128", "STEVEN", "Motor", "in de vloot"], ["STEVEN-MOTORBOOT-129", "Motorboot", "129", "STEVEN", "Motor", "in de vloot"], ["STEVEN-MOTORBOOT-130", "Motorboot", "130", "STEVEN", "Motor", "in de vloot"], ["STEVEN-MOTORBOOT-131", "Motorboot", "131", "STEVEN", "Motor", "in de vloot"], ["STEVEN-MOTORBOOT-132", "Motorboot", "132", "STEVEN", "Motor", "in de vloot"], ["STEVEN-MOTORBOOT-133", "Motorboot", "133", "STEVEN", "Motor", "in de vloot"], ["STEVEN-MOTORBOOT-134", "Motorboot", "134", "STEVEN", "Motor", "in de vloot"], ["STEVEN-MOTORBOOT-135", "Motorboot", "135", "STEVEN", "Motor", "in de vloot"], ["STEVEN-MOTORBOOT-136", "Motorboot", "136", "STEVEN", "Motor", "in de vloot"], ["STEVEN-MOTORBOOT-137", "Motorboot", "137", "STEVEN", "Motor", "in de vloot"], ["HIEM-MOTORBOOT-138", "Motorboot", "138", "HIEM", "Motor", "in de vloot"], ["HIEM-MOTORBOOT-139", "Motorboot", "139", "HIEM", "Motor", "in de vloot"], ["HIEM-MOTORBOOT-140", "Motorboot", "140", "HIEM", "Motor", "in de vloot"], ["HIEM-MOTORBOOT-141", "Motorboot", "141", "HIEM", "Motor", "in de vloot"], ["HIEM-MOTORBOOT-142", "Motorboot", "142", "HIEM", "Motor", "in de vloot"], ["HIEM-MOTORBOOT-143", "Motorboot", "143", "HIEM", "Motor", "in de vloot"], ["HIEM-MOTORBOOT-144", "Motorboot", "144", "HIEM", "Motor", "in de vloot"], ["HIEM-MOTORBOOT-145", "Motorboot", "145", "HIEM", "Motor", "in de vloot"], ["HIEM-MOTORBOOT-146", "Motorboot", "146", "HIEM", "Motor", "in de vloot"], ["HIEM-BUITENBOOR-28", "Buitenboordmotor", "28", "HIEM", "Motor", "in de vloot"], ["VIKING-OPENBIC-75", "Open Bic", "75", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-VALK-76", "Valk", "76", "VIKING", "KB", "in de vloot"], ["VIKING-VALK-77", "Valk", "77", "VIKING", "KB", "in de vloot"], ["VIKING-VALK-CALYPSO", "Valk", "Calypso", "VIKING", "KB", "in de vloot"], ["VIKING-TOPAZUNO-53", "Topaz Uno", "53", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-TOPAZUNO-9402", "Topaz Uno", "9402", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-TOPAZUNO-TRESROMP5", "Topaz Uno", "Tres romp 5", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW1", "Optimist", "tag weg 1", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW2", "Optimist", "tag weg 2", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW3", "Optimist", "tag weg 3", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW4", "Optimist", "tag weg 4", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW5", "Optimist", "tag weg 5", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW6", "Optimist", "tag weg 6", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW7", "Optimist", "tag weg 7", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW8", "Optimist", "tag weg 8", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW9", "Optimist", "tag weg 9", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW10", "Optimist", "tag weg 10", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-69", "Optimist", "69", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW11", "Optimist", "tag weg 11", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW12", "Optimist", "tag weg 12", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW13", "Optimist", "tag weg 13", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW14", "Optimist", "tag weg 14", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW15", "Optimist", "tag weg 15", "VIKING", "JZ-1M", "in de vloot"], ["VIKING-OPTIMIST-TW16", "Optimist", "tag weg 16", "VIKING", "JZ-1M", "in de vloot"]], "onderdelen": [["Valk", "Romp"], ["Valk", "Mast"], ["Valk", "Giek"], ["Valk", "Grootzeil"], ["Valk", "Fok"], ["Valk", "Roer"], ["Valk", "Roerblad"], ["Valk", "Helmstok"], ["Valk", "Roerophouder"], ["Valk", "Zwaard"], ["Valk", "Grootschoot"], ["Valk", "Fokkenschoot"], ["Valk", "Val"], ["Valk", "Neerhouder"], ["Valk", "Cunningham"], ["Valk", "Onderlijkstrekker"], ["Valk", "Want / stagen"], ["Valk", "Blokken"], ["Valk", "Lensdop"], ["Valk", "Landvast"], ["Valk", "Vooronder"], ["Valk", "Luik vooronder"], ["Valk", "Kikker"], ["Valk", "Fokkeloet"], ["Valk", "Zelflozer"], ["Valk", "Neus (rubber)"], ["Valk", "Clip val"], ["Valk", "Anker"], ["Laser Vago", "Romp"], ["Laser Vago", "Mast"], ["Laser Vago", "Giek"], ["Laser Vago", "Grootzeil"], ["Laser Vago", "Fok"], ["Laser Vago", "Roer"], ["Laser Vago", "Roerblad"], ["Laser Vago", "Helmstok"], ["Laser Vago", "Roerophouder"], ["Laser Vago", "Zwaard"], ["Laser Vago", "Grootschoot"], ["Laser Vago", "Fokkenschoot"], ["Laser Vago", "Val"], ["Laser Vago", "Neerhouder"], ["Laser Vago", "Cunningham"], ["Laser Vago", "Onderlijkstrekker"], ["Laser Vago", "Want / stagen"], ["Laser Vago", "Blokken"], ["Laser Vago", "Lensdop"], ["Laser Vago", "Landvast"], ["Laser Vago", "Hangbanden"], ["Laser Vago", "Grootval"], ["Laser Vago", "Gennaker"], ["Laser Vago", "Gennakerval"], ["Laser Vago", "Gennakersysteem"], ["Laser Vago", "Rolfok"], ["Laser Vago", "Wartel fok"], ["Laser Vago", "Klipje zwaard"], ["Laser Vago", "Roer-optreksysteem"], ["Bahia", "Romp"], ["Bahia", "Mast"], ["Bahia", "Giek"], ["Bahia", "Grootzeil"], ["Bahia", "Fok"], ["Bahia", "Roer"], ["Bahia", "Roerblad"], ["Bahia", "Helmstok"], ["Bahia", "Roerophouder"], ["Bahia", "Zwaard"], ["Bahia", "Grootschoot"], ["Bahia", "Fokkenschoot"], ["Bahia", "Val"], ["Bahia", "Neerhouder"], ["Bahia", "Cunningham"], ["Bahia", "Onderlijkstrekker"], ["Bahia", "Want / stagen"], ["Bahia", "Blokken"], ["Bahia", "Lensdop"], ["Bahia", "Landvast"], ["Bahia", "Hangbanden"], ["Bahia", "Gennaker"], ["Bahia", "Gennakerval"], ["Topaz Uno", "Romp"], ["Topaz Uno", "Mast"], ["Topaz Uno", "Giek"], ["Topaz Uno", "Grootzeil"], ["Topaz Uno", "Fok"], ["Topaz Uno", "Roer"], ["Topaz Uno", "Roerblad"], ["Topaz Uno", "Helmstok"], ["Topaz Uno", "Roerophouder"], ["Topaz Uno", "Zwaard"], ["Topaz Uno", "Grootschoot"], ["Topaz Uno", "Fokkenschoot"], ["Topaz Uno", "Val"], ["Topaz Uno", "Neerhouder"], ["Topaz Uno", "Cunningham"], ["Topaz Uno", "Onderlijkstrekker"], ["Topaz Uno", "Want / stagen"], ["Topaz Uno", "Blokken"], ["Topaz Uno", "Lensdop"], ["Topaz Uno", "Landvast"], ["Topaz Uno", "Hangbanden"], ["Topaz Uno", "Ophanging landvast"], ["Topaz Tres", "Romp"], ["Topaz Tres", "Mast"], ["Topaz Tres", "Giek"], ["Topaz Tres", "Grootzeil"], ["Topaz Tres", "Fok"], ["Topaz Tres", "Roer"], ["Topaz Tres", "Roerblad"], ["Topaz Tres", "Helmstok"], ["Topaz Tres", "Roerophouder"], ["Topaz Tres", "Zwaard"], ["Topaz Tres", "Grootschoot"], ["Topaz Tres", "Fokkenschoot"], ["Topaz Tres", "Val"], ["Topaz Tres", "Neerhouder"], ["Topaz Tres", "Cunningham"], ["Topaz Tres", "Onderlijkstrekker"], ["Topaz Tres", "Want / stagen"], ["Topaz Tres", "Blokken"], ["Topaz Tres", "Lensdop"], ["Topaz Tres", "Landvast"], ["Topaz Tres", "Hangbanden"], ["Topaz Tres", "Gennaker"], ["Topaz Tres", "Gennakerval"], ["Topaz Tres", "Retriever"], ["RS Feva", "Romp"], ["RS Feva", "Mast"], ["RS Feva", "Giek"], ["RS Feva", "Grootzeil"], ["RS Feva", "Fok"], ["RS Feva", "Roer"], ["RS Feva", "Roerblad"], ["RS Feva", "Helmstok"], ["RS Feva", "Roerophouder"], ["RS Feva", "Zwaard"], ["RS Feva", "Grootschoot"], ["RS Feva", "Fokkenschoot"], ["RS Feva", "Val"], ["RS Feva", "Neerhouder"], ["RS Feva", "Cunningham"], ["RS Feva", "Onderlijkstrekker"], ["RS Feva", "Want / stagen"], ["RS Feva", "Blokken"], ["RS Feva", "Lensdop"], ["RS Feva", "Landvast"], ["RS Feva", "Hangbanden"], ["RS Feva", "Gennaker"], ["RS Feva", "Gennakerval"], ["Laser Pico", "Romp"], ["Laser Pico", "Mast"], ["Laser Pico", "Giek"], ["Laser Pico", "Grootzeil"], ["Laser Pico", "Fok"], ["Laser Pico", "Roer"], ["Laser Pico", "Roerblad"], ["Laser Pico", "Helmstok"], ["Laser Pico", "Zwaard"], ["Laser Pico", "Grootschoot"], ["Laser Pico", "Fokkenschoot"], ["Laser Pico", "Klem fokkenschoot"], ["Laser Pico", "Neerhouder"], ["Laser Pico", "Lensdop"], ["Laser Pico", "Landvast"], ["Open Bic", "Romp"], ["Open Bic", "Mast"], ["Open Bic", "Giek"], ["Open Bic", "Zeil"], ["Open Bic", "Roer"], ["Open Bic", "Roerclip"], ["Open Bic", "Zwaard"], ["Open Bic", "Elastiek zwaard"], ["Open Bic", "Schoot"], ["Open Bic", "Handvat"], ["Open Bic", "Landvast"], ["Optimist", "Romp"], ["Optimist", "Mast"], ["Optimist", "Giek"], ["Optimist", "Spriet"], ["Optimist", "Zeil"], ["Optimist", "Roer"], ["Optimist", "Roerbeslag"], ["Optimist", "Helmstok"], ["Optimist", "Zwaard"], ["Optimist", "Schoot"], ["Optimist", "Blokken"], ["Optimist", "Lensdop"], ["Optimist", "Zelflozer"], ["Optimist", "Drijfzakken"], ["Optimist", "Hoosblik"], ["Optimist", "Landvast"], ["Topaz 16", "Drijvers"], ["Topaz 16", "Trampoline"], ["Topaz 16", "Mast"], ["Topaz 16", "Grootzeil"], ["Topaz 16", "Fok"], ["Topaz 16", "Roerbladen"], ["Topaz 16", "Crossbar"], ["Topaz 16", "Joystick"], ["Topaz 16", "Achterbeam"], ["Topaz 16", "Voorbeam"], ["Topaz 16", "Traveller"], ["Topaz 16", "Grootschoot"], ["Topaz 16", "Fokkenschoot"], ["Topaz 16", "Want / stagen"], ["Topaz 16", "Voorstag"], ["Topaz 16", "Trapeze"], ["Topaz 16", "Trapeze-elastiek"], ["Topaz 16", "Neerhouder roer"], ["Topaz 16", "Voorlandvast"], ["Topaz 14", "Drijvers"], ["Topaz 14", "Trampoline"], ["Topaz 14", "Mast"], ["Topaz 14", "Grootzeil"], ["Topaz 14", "Fok"], ["Topaz 14", "Roerbladen"], ["Topaz 14", "Crossbar"], ["Topaz 14", "Joystick"], ["Topaz 14", "Achterbeam"], ["Topaz 14", "Voorbeam"], ["Topaz 14", "Traveller"], ["Topaz 14", "Grootschoot"], ["Topaz 14", "Fokkenschoot"], ["Topaz 14", "Want / stagen"], ["Topaz 14", "Voorstag"], ["Topaz 14", "Trapeze"], ["Topaz 14", "Trapeze-elastiek"], ["Topaz 14", "Neerhouder roer"], ["Topaz 14", "Voorlandvast"], ["Dart 16", "Drijvers"], ["Dart 16", "Trampoline"], ["Dart 16", "Mast"], ["Dart 16", "Grootzeil"], ["Dart 16", "Fok"], ["Dart 16", "Roerbladen"], ["Dart 16", "Crossbar"], ["Dart 16", "Joystick"], ["Dart 16", "Achterbeam"], ["Dart 16", "Voorbeam"], ["Dart 16", "Traveller"], ["Dart 16", "Grootschoot"], ["Dart 16", "Fokkenschoot"], ["Dart 16", "Want / stagen"], ["Dart 16", "Voorstag"], ["Dart 16", "Trapeze"], ["Dart 16", "Trapeze-elastiek"], ["Dart 16", "Neerhouder roer"], ["Dart 16", "Voorlandvast"], ["Hobie T1", "Drijvers"], ["Hobie T1", "Trampoline"], ["Hobie T1", "Mast"], ["Hobie T1", "Grootzeil"], ["Hobie T1", "Fok"], ["Hobie T1", "Roerbladen"], ["Hobie T1", "Crossbar"], ["Hobie T1", "Joystick"], ["Hobie T1", "Achterbeam"], ["Hobie T1", "Doppen beam"], ["Hobie T1", "Traveller"], ["Hobie T1", "Grootschoot"], ["Hobie T1", "Want / stagen"], ["Hobie Catsy", "Drijvers"], ["Hobie Catsy", "Trampoline"], ["Hobie Catsy", "Mast"], ["Hobie Catsy", "Grootzeil"], ["Hobie Catsy", "Roerbladen"], ["Hobie Catsy", "Crossbar"], ["Hobie Catsy", "Joystick"], ["Hobie Catsy", "Traveller"], ["Hobie Catsy", "Grootschoot"], ["Hobie Catsy", "Want / stagen"], ["Motorboot", "Romp"], ["Motorboot", "Lek"], ["Motorboot", "Stuur"], ["Motorboot", "Bijboot-kussens"], ["Motorboot", "Peddel"], ["Motorboot", "Anker"], ["Motorboot", "Ankerklep"], ["Motorboot", "Stalen buis"], ["Motorboot", "Landvast"], ["Motorboot", "Brandstoftank"], ["Motorboot", "Brandstofleiding"], ["Motorboot", "Motorbeugel"], ["Surfset", "Plank"], ["Surfset", "Zeil"], ["Surfset", "Mast"], ["Surfset", "Giek"], ["Surfset", "Mastvoet"], ["Surfset", "Vin"], ["Surfset", "Uphaul"], ["Surfset", "Verlengstuk"], ["Motor Tohatsu 8pk", "Starter / trekkoord"], ["Motor Tohatsu 8pk", "Choke"], ["Motor Tohatsu 8pk", "Schakelbak"], ["Motor Tohatsu 8pk", "Dodemansknop"], ["Motor Tohatsu 8pk", "Gashendel"], ["Motor Tohatsu 8pk", "Schroef"], ["Motor Tohatsu 8pk", "Koelwater"], ["Motor Tohatsu 8pk", "Bougie"], ["Motor Tohatsu 8pk", "Brandstofleiding"], ["Motor Tohatsu 5/6pk", "Starter / trekkoord"], ["Motor Tohatsu 5/6pk", "Choke"], ["Motor Tohatsu 5/6pk", "Schakelbak"], ["Motor Tohatsu 5/6pk", "Dodemansknop"], ["Motor Tohatsu 5/6pk", "Gashendel"], ["Motor Tohatsu 5/6pk", "Schroef"], ["Motor Tohatsu 5/6pk", "Koelwater"], ["Motor Tohatsu 5/6pk", "Bougie"], ["Motor Tohatsu 5/6pk", "Brandstofleiding"], ["Motor Honda 8pk", "Starter / trekkoord"], ["Motor Honda 8pk", "Choke"], ["Motor Honda 8pk", "Schakelbak"], ["Motor Honda 8pk", "Dodemansknop"], ["Motor Honda 8pk", "Gashendel"], ["Motor Honda 8pk", "Schroef"], ["Motor Honda 8pk", "Koelwater"], ["Motor Honda 8pk", "Bougie"], ["Motor Honda 8pk", "Brandstofleiding"], ["Buitenboordmotor", "Starter / trekkoord"], ["Buitenboordmotor", "Choke"], ["Buitenboordmotor", "Schakelbak"], ["Buitenboordmotor", "Dodemansknop"], ["Buitenboordmotor", "Gashendel"], ["Buitenboordmotor", "Schroef"], ["Buitenboordmotor", "Koelwater"], ["Buitenboordmotor", "Bougie"], ["Buitenboordmotor", "Brandstofleiding"], ["Motor Tohatsu 6pk", "Starter / trekkoord"], ["Motor Tohatsu 6pk", "Choke"], ["Motor Tohatsu 6pk", "Schakelbak"], ["Motor Tohatsu 6pk", "Dodemansknop"], ["Motor Tohatsu 6pk", "Gashendel"], ["Motor Tohatsu 6pk", "Schroef"], ["Motor Tohatsu 6pk", "Koelwater"], ["Motor Tohatsu 6pk", "Bougie"], ["Motor Tohatsu 6pk", "Brandstofleiding"]], "weken": []};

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
  instellingen_();
  materiaalTabs_();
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
  materiaalTabs_();
  const onderdelen = {};
  rijen_('Onderdelen').forEach(r => (onderdelen[r.type] = onderdelen[r.type] || []).push(String(r.onderdeel)));
  return {
    locaties: rijen_('Locaties').map(r => ({ id: String(r.id), naam: String(r.naam) })),
    boten: rijen_('Boten').map(r => ({ id: String(r.id), type: String(r.type), nummer: String(r.nummer), locatie: String(r.locatie), sectie: String(r.sectie), status: String(r.status) })),
    onderdelen: onderdelen,
    weken: rijen_('Weken').map(r => ({ label: String(r.label), van: dag_(r.van), tot: dag_(r.tot) })),
    materiaal: {
      artikelen: rijen_('Algemeen materiaal').map(r => ({ id: String(r.id), categorie: String(r.categorie), maat: String(r.maat) })),
      minimum: rijen_('Minimum').map(r => ({ locatie: String(r.locatie), artikel: String(r.artikel), minimum: Number(r.minimum) || 0 })),
      log: rijen_('Materiaallog').filter(r => !r.verborgen).map(r => ({ id: String(r.id), datum: tijdstip_(r.datum), week: String(r.week), locatie: String(r.locatie),
        artikel: String(r.artikel), soort: String(r.soort), aantal: Number(r.aantal) || 0, naar: String(r.naar), naam: String(r.naam), rol: String(r.rol), opmerking: String(r.opmerking) }))
    },
    meldingen: rijen_('Meldingen').filter(r => !r.verborgen).map(r => ({
      id: String(r.id), datum: tijdstip_(r.datum), week: String(r.week), bootId: String(r.bootId), type: String(r.type),
      naam: String(r.naam), rol: String(r.rol), soort: String(r.soort), onderdeel: String(r.onderdeel), beschrijving: String(r.beschrijving),
      inzetbaar: String(r.inzetbaar), oplossing: String(r.oplossing), refs: String(r.refs || '').split(',').filter(String), actie: String(r.actie), foto: String(r.foto)
    }))
  };
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ---------- toegangscodes ----------
// De codes staan in het tabblad "Instellingen" (kolom A = naam, kolom B = waarde).
// Pas ze daar aan; de site hoeft niet opnieuw. Bestaat het tabblad niet, dan maakt het script het aan.
// Willekeurige startcode, bijv. "kfmt-7r3x-hq9w". Er staan bewust geen codes in dit script: de repository is openbaar.
function nieuweCode_() {
  const tekens = 'abcdefghjkmnpqrstuvwxyz23456789';   // zonder i, l, o, 0 en 1 (lezen lastig)
  const hex = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  let c = '';
  // Per teken 4 hexcijfers uit de willekeurige delen van de UUID's (vaste versiecijfers overgeslagen)
  const bron = hex.slice(0, 12) + hex.slice(17, 32) + hex.slice(32, 44) + hex.slice(49, 64);
  for (let i = 0; i < 12; i++) {
    if (i && i % 4 === 0) c += '-';
    c += tekens[parseInt(bron.substr(i * 4, 4), 16) % tekens.length];
  }
  return c;
}
function instellingen_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Instellingen');
  if (!sh) {
    sh = ss.insertSheet('Instellingen');
    sh.getRange(1, 1, 1, 3).setValues([['naam', 'waarde', 'uitleg']]);
    sh.setFrozenRows(1); sh.getRange(1, 1, 1, 3).setFontWeight('bold').setBackground('#e6f4f4');
  }
  const lees = () => { const o = {}; sh.getDataRange().getValues().slice(1).forEach(r => { if (r[0]) o[String(r[0]).trim()] = String(r[1]).trim(); }); return o; };
  let o = lees();
  // Overstap naar versie 4: de oude beheercode wordt de kluscode; er komen een instructeurscode en een nieuwe beheercode bij.
  if (!('kluscode' in o)) {
    const v = sh.getDataRange().getValues();
    for (let i = 1; i < v.length; i++) if (String(v[i][0]).trim() === 'beheercode') sh.getRange(i + 1, 1).setValue('kluscode');
    o = lees();
    const erbij = [];
    if (!('instructeurscode' in o)) erbij.push(['instructeurscode', nieuweCode_(), 'Niveau 1 · instructeur: site openen, bootcontrole, schade en reparatie melden, materiaal uit/terug']);
    if (!('kadercode' in o)) erbij.push(['kadercode', nieuweCode_(), 'Niveau 2 · schipper en zeilcoach: daarnaast overzicht per locatie en materiaal tellen/verplaatsen/aanschaf']);
    if (!('kluscode' in o)) erbij.push(['kluscode', nieuweCode_(), 'Niveau 3 · hoofdinstructeur en kluscommissie: daarnaast klussenlijst en boten verplaatsen']);
    erbij.push(['beheercode', nieuweCode_(), 'Niveau 4 · beheerder: daarnaast Beheer (QR-codes, proefmeldingen)']);
    sh.getRange(sh.getLastRow() + 1, 1, erbij.length, 3).setValues(erbij);
    const w = sh.getDataRange().getValues();
    for (let i = 1; i < w.length; i++) {
      const k = String(w[i][0]).trim();
      if (k === 'kadercode') sh.getRange(i + 1, 3).setValue('Niveau 2 · schipper en zeilcoach: daarnaast overzicht per locatie en materiaal tellen/verplaatsen/aanschaf');
      if (k === 'kluscode') sh.getRange(i + 1, 3).setValue('Niveau 3 · hoofdinstructeur en kluscommissie: daarnaast klussenlijst en boten verplaatsen');
    }
    o = lees();
  }
  return o;
}
// 0 = geen toegang, 1 = instructeur, 2 = kader, 3 = klus, 4 = beheer
function niveau_(code) {
  const s = instellingen_(); code = String(code || '').trim();
  if (!code) return 0;
  if (code === s.beheercode) return 4;
  if (code === s.kluscode) return 3;
  if (code === s.kadercode) return 2;
  if (code === s.instructeurscode) return 1;
  return 0;
}
// Materiaal: telling, uit (uit gebruik), terug (terug in gebruik), erbij (aangeschaft), verplaatst
const MAT_SOORTEN_ = { uit: 1, terug: 1, erbij: 2, telling: 2, verplaatst: 2 };   // minimaal niveau
function materiaalOpslaan_(body) {
  materiaalTabs_();
  const regels = body.regels || [];
  if (!regels.length) return { ok: true };
  if (regels.length > 200) return { ok: false, fout: 'Te veel regels tegelijk' };
  const n = niveau_(body.code);
  const locaties = rijen_('Locaties').map(r => String(r.id));
  const artikelen = rijen_('Algemeen materiaal').map(r => String(r.id));
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Materiaallog');
  const ids = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(r => String(r[0])) : [];
  const t = (s, k) => String(s || '').slice(0, k || 500);
  const rijen = [];
  for (const r of regels) {
    if (!(r.soort in MAT_SOORTEN_)) return { ok: false, fout: 'Onbekende soort' };
    if (n < MAT_SOORTEN_[r.soort]) { foutPoging_(); return { ok: false, fout: n ? 'Geen toegang: hiervoor is de kadercode nodig' : 'Geen toegang: vul je toegangscode opnieuw in', code: 'toegang' }; }
    if (locaties.indexOf(String(r.locatie)) < 0) return { ok: false, fout: 'Onbekende locatie' };
    if (artikelen.indexOf(String(r.artikel)) < 0) return { ok: false, fout: 'Onbekend artikel' };
    if (r.soort === 'verplaatst' && locaties.indexOf(String(r.naar)) < 0) return { ok: false, fout: 'Onbekende locatie' };
    const aantal = Math.max(0, Math.min(9999, Math.round(Number(r.aantal) || 0)));
    if (ids.indexOf(String(r.id)) >= 0) continue;
    ids.push(String(r.id));
    rijen.push([t(r.id, 60), new Date(r.datum || Date.now()), t(r.week, 40), t(r.locatie, 20), t(r.artikel, 30), r.soort, aantal, t(r.naar, 20), t(r.naam, 80), t(r.rol, 60), t(r.opmerking), '']);
  }
  if (rijen.length) sh.getRange(sh.getLastRow() + 1, 1, rijen.length, rijen[0].length).setValues(rijen);
  return { ok: true, opgeslagen: rijen.length };
}

// Eenmalig uitvoeren na de update: maakt het tabblad Instellingen aan (als het er nog niet is).
function instellingenAanmaken() { instellingen_(); return 'Klaar'; }

// Vertraging na een foute code, tegen raden
function foutPoging_() { Utilities.sleep(1500); }

function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    if (p.actie === 'check') {
      const n = niveau_(p.code);
      if (!n) foutPoging_();
      return json_({ niveau: n });
    }
    // Zonder geldige code (minimaal instructeur) geen gegevens
    if (niveau_(p.code) < 1) { foutPoging_(); return json_({ fout: 'Geen toegang', code: 'toegang' }); }
    return json_(alles_());
  }
  catch (err) { return json_({ fout: String(err) }); }
}

const TYPES_ = ['schade', 'reparatie', 'controle', 'klus', 'verplaatsing'];
const KLUS_TYPES_ = ['klus', 'verplaatsing'];   // alleen met kluscode (of beheercode)

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    const body = JSON.parse(e.postData.contents);
    let lijst;
    if (body.actie === 'materiaal') return json_(materiaalOpslaan_(body));
    if (body.actie === 'melding') lijst = [body.melding || {}];
    else if (body.actie === 'meldingen') lijst = body.meldingen || [];
    else return json_({ ok: false, fout: 'Onbekende actie' });
    if (!lijst.length) return json_({ ok: true });
    if (lijst.length > 300) return json_({ ok: false, fout: 'Te veel meldingen tegelijk' });
    const n = niveau_(body.code);
    if (n < 1) { foutPoging_(); return json_({ ok: false, fout: 'Geen toegang: vul je toegangscode opnieuw in', code: 'toegang' }); }
    if (lijst.some(m => KLUS_TYPES_.indexOf(m.type) >= 0) && n < 3) {
      foutPoging_();
      return json_({ ok: false, fout: 'Geen toegang: hiervoor is de kluscode nodig', code: 'toegang' });
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const boten = rijen_('Boten');
    const locaties = rijen_('Locaties').map(r => String(r.id));
    const sh = ss.getSheetByName('Meldingen');
    const ids = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(r => String(r[0])) : [];
    const t = (s, n) => String(s || '').slice(0, n || 2000);
    const rijen = [];
    for (const m of lijst) {
      const b = boten.find(x => String(x.id) === String(m.bootId));
      if (!b) return json_({ ok: false, fout: 'Onbekende boot: ' + t(m.bootId, 60) });
      if (TYPES_.indexOf(m.type) < 0) return json_({ ok: false, fout: 'Onbekend type melding' });
      if (m.type === 'verplaatsing' && locaties.indexOf(String(m.actie)) < 0) return json_({ ok: false, fout: 'Onbekende locatie' });
      if (ids.indexOf(String(m.id)) >= 0) continue;   // al opgeslagen (bijv. opnieuw verstuurd)
      ids.push(String(m.id));
      let foto = '';
      if (m.foto && String(m.foto).indexOf('data:image') === 0) foto = bewaarFoto_(m.foto, b, m);
      rijen.push([t(m.id, 60), new Date(m.datum || Date.now()), t(m.week, 40), t(m.bootId, 60), m.type, t(m.naam, 80), t(m.rol, 60), t(m.soort, 40), t(m.onderdeel, 120),
        t(m.beschrijving), t(m.inzetbaar, 5), t(m.oplossing, 20), (m.refs || []).join(','), t(m.actie, 20), foto, '']);
      // Zelf toegevoegd onderdeel bijschrijven, zodat de beheerder het kan controleren
      if ((m.type === 'schade' || m.type === 'reparatie') && m.onderdeel) {
        const ol = rijen_('Onderdelen').filter(r => String(r.type) === String(b.type)).map(r => String(r.onderdeel).toLowerCase());
        if (ol.indexOf(String(m.onderdeel).toLowerCase()) < 0)
          ss.getSheetByName('Onderdelen').appendRow([b.type, t(m.onderdeel, 120), 'nieuw, toegevoegd door ' + t(m.naam, 80)]);
      }
    }
    if (rijen.length) sh.getRange(sh.getLastRow() + 1, 1, rijen.length, rijen[0].length).setValues(rijen);
    return json_({ ok: true, opgeslagen: rijen.length });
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
