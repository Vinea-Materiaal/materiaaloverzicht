// Proefgegevens. De boten en nummers komen uit de Google Sheet; al het andere is VERZONNEN:
// bouwjaren, prijzen, de extra motoren, de zeilen, de namen, de schades en de kosten.
// Alles wordt berekend met een vast startgetal, dus iedereen ziet dezelfde proefgegevens.
// De meldingen van de laatste weken schuiven mee met de datum van vandaag.
(function (root) {
  'use strict';
  function rng(tekst) {   // vaste "toevalsgetallen" per tekst
    let h = 1779033703 ^ tekst.length;
    for (let i = 0; i < tekst.length; i++) { h = Math.imul(h ^ tekst.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    let a = h >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const reeks = (a, b, breed) => { const u = []; for (let i = a; i <= b; i++) u.push(String(i).padStart(breed || 1, '0')); return u; };

  // ---------- typen: levensduur en nieuwprijs zijn schattingen, aan te passen in de sheet ----------
  const ZBL = 'Romp, Lensdop, Roer, Zwaard, Want / stagen, Grootzeil, Grootschoot, Fokkenschoot, Hangbanden';
  const KATL = 'Drijvers, Trampoline, Roerbladen, Joystick, Want / stagen, Voorstag, Grootzeil, Grootschoot, Fokkenschoot, Trapeze';
  const MOTL = 'Starter / trekkoord, Dodemansknop, Schakelbak, Koelwater, Schroef, Brandstofleiding';
  const TYPES = [
    ['Valk', 'boot', 'KB', 35, 17500, 'Romp, Lensdop, Roer, Zwaard, Want / stagen, Grootzeil, Val, Grootschoot, Fokkenschoot, Anker'],
    ['Laser Vago', 'boot', 'ZB', 14, 6900, ZBL], ['Bahia', 'boot', 'ZB', 14, 8900, ZBL], ['Topaz Tres', 'boot', 'ZB', 15, 7400, ZBL],
    ['RS Feva', 'boot', 'ZB', 12, 6500, ZBL], ['Topaz Uno', 'boot', 'JZ-1M', 15, 3900, ZBL],
    ['Topaz 16', 'boot', 'CAT', 13, 8200, KATL], ['Topaz 14', 'boot', 'CAT', 13, 6900, KATL], ['Dart 16', 'boot', 'CAT', 15, 8900, KATL],
    ['Hobie T1', 'boot', 'CAT', 13, 7900, 'Drijvers, Trampoline, Roerbladen, Joystick, Crossbar, Want / stagen, Grootzeil, Grootschoot'],
    ['Hobie Catsy', 'boot', 'JZ-Cat', 13, 4300, 'Drijvers, Trampoline, Roerbladen, Joystick, Want / stagen, Grootzeil, Grootschoot'],
    ['Laser Pico', 'boot', 'JZ-2M', 16, 3200, 'Romp, Lensdop, Roer, Zwaard, Mast, Grootschoot'],
    ['Open Bic', 'boot', 'JZ-1M', 12, 2600, 'Romp, Roer, Zwaard, Mast, Schoot'],
    ['Optimist', 'boot', 'JZ-1M', 18, 1650, 'Drijfzakken, Romp, Roer, Zwaard, Schoot'],
    ['Motorboot', 'motorboot', 'Motor', 25, 5200, 'Romp, Lek, Stuur, Brandstoftank, Anker, Peddel, Landvast'],
    ['Surfset', 'surf', 'SURF', 9, 1150, 'Plank, Mastvoet, Vin, Uphaul, Zeil'],
    ['Motor Tohatsu 5pk', 'motor', 'Motor', 11, 1450, MOTL], ['Motor Tohatsu 6pk', 'motor', 'Motor', 11, 1650, MOTL], ['Motor Tohatsu 5/6pk', 'motor', 'Motor', 11, 1550, MOTL], ['Motor Tohatsu 8pk', 'motor', 'Motor', 11, 2250, MOTL],
    ['Motor Honda 5pk', 'motor', 'Motor', 13, 1850, MOTL], ['Motor Honda 6pk', 'motor', 'Motor', 13, 1995, MOTL], ['Motor Honda 8pk', 'motor', 'Motor', 13, 2650, MOTL], ['Buitenboordmotor', 'motor', 'Motor', 11, 1600, MOTL],
    ['Zeil', 'zeil', '', 7, 500, 'Doek, Zeillat, Pees / voorlijk, Oog / kous']
  ];
  // Zeilen per bootsoort: soort en nieuwprijs
  const ZEIL = {
    'Valk': [['Grootzeil', 950], ['Fok', 480]], 'Laser Vago': [['Grootzeil', 620], ['Fok', 290], ['Gennaker', 540]], 'Bahia': [['Grootzeil', 690], ['Fok', 320], ['Gennaker', 590]],
    'Topaz Tres': [['Grootzeil', 590], ['Fok', 270], ['Gennaker', 560]], 'RS Feva': [['Grootzeil', 480], ['Fok', 240], ['Gennaker', 520]], 'Topaz Uno': [['Grootzeil', 420], ['Fok', 210]],
    'Topaz 16': [['Grootzeil', 890], ['Fok', 390]], 'Topaz 14': [['Grootzeil', 760], ['Fok', 340]], 'Dart 16': [['Grootzeil', 920], ['Fok', 390]], 'Hobie T1': [['Grootzeil', 850]], 'Hobie Catsy': [['Grootzeil', 420]],
    'Laser Pico': [['Grootzeil', 390], ['Fok', 180]], 'Open Bic': [['Zeil', 240]], 'Optimist': [['Zeil', 210]], 'Surfset': [['Zeil', 280]]
  };

  // ---------- boten uit de sheet: locatie | type | sectie | nummers (code=nummer als de code afwijkt) ----------
  const BOTEN = [
    ['STEVEN', 'Valk', 'KB', reeks(1, 2, 3)], ['STEVEN', 'Topaz Uno', 'JZ-1M', reeks(3, 5, 3)], ['STEVEN', 'RS Feva', 'ZB', reeks(6, 8, 3)], ['STEVEN', 'Hobie Catsy', 'JZ-Cat', reeks(9, 11, 3)],
    ['STEVEN', 'Laser Pico', 'JZ-2M', reeks(12, 17, 3)], ['STEVEN', 'Optimist', 'JZ-1M', reeks(18, 47, 3)], ['STEVEN', 'Surfset', 'SURF', reeks(48, 53, 3)],
    ['HIEM', 'Valk', 'KB', reeks(54, 58, 3)], ['HIEM', 'Laser Vago', 'ZB', reeks(59, 63, 3)], ['HIEM', 'Bahia', 'ZB', ['064']], ['HIEM', 'Topaz Tres', 'ZB', reeks(65, 67, 3)], ['HIEM', 'RS Feva', 'ZB', reeks(68, 70, 3)],
    ['HIEM', 'Topaz 16', 'CAT', reeks(71, 73, 3)], ['HIEM', 'Hobie T1', 'CAT', reeks(74, 76, 3)], ['HIEM', 'Surfset', 'SURF', reeks(77, 82, 3)],
    ['VIKING', 'Motor Tohatsu 5/6pk', 'Motor', reeks(33, 37)], ['VIKING', 'Motor Tohatsu 6pk', 'Motor', ['TW=tag weg']], ['VIKING', 'Motor Honda 8pk', 'Motor', ['38']], ['VIKING', 'Motor Tohatsu 8pk', 'Motor', ['39']],
    ['VIKING', 'Dart 16', 'CAT', ['43']], ['VIKING', 'Topaz 16', 'CAT', ['41', '42']], ['VIKING', 'Topaz 14', 'CAT', reeks(44, 46)], ['VIKING', 'Laser Vago', 'ZB', reeks(47, 49)],
    ['VIKING', 'Topaz Tres', 'ZB', ['TWZWARTEGENN=tag weg (zwarte gennakerzak)', 'TW=tag weg', '1681']], ['VIKING', 'Motorboot', 'Motor', reeks(54, 65)], ['VIKING', 'Laser Pico', 'JZ-2M', reeks(66, 69)],
    ['VIKING', 'Open Bic', 'JZ-1M', reeks(70, 75)], ['STEVEN', 'Motorboot', 'Motor', reeks(127, 137)], ['HIEM', 'Motorboot', 'Motor', reeks(138, 146)], ['HIEM', 'Buitenboordmotor', 'Motor', ['28']],
    ['VIKING', 'Valk', 'KB', ['76', '77', 'CALYPSO=Calypso']], ['VIKING', 'Topaz Uno', 'JZ-1M', ['53', '9402', 'TRESROMP5=Tres romp 5']],
    ['VIKING', 'Optimist', 'JZ-1M', reeks(1, 16).map(n => 'TW' + n + '=tag weg ' + n).concat(['69'])]
  ];
  // Verzonnen motoren: locatie, merk en pk, nummer, aanschafjaar, prijs
  const MOTOREN = [
    ['HIEM', 'Tohatsu 5pk', '24', 2016, 1190], ['HIEM', 'Tohatsu 5pk', '25', 2016, 1190], ['HIEM', 'Tohatsu 6pk', '26', 2021, 1420], ['HIEM', 'Honda 5pk', '27', 2013, 1395], ['HIEM', 'Honda 5pk', '29', 2019, 1590], ['HIEM', 'Honda 6pk', '30', 2024, 1895],
    ['STEVEN', 'Tohatsu 5pk', '111', 2014, 1150], ['STEVEN', 'Tohatsu 5pk', '112', 2018, 1275], ['STEVEN', 'Tohatsu 6pk', '113', 2020, 1395], ['STEVEN', 'Tohatsu 6pk', '114', 2020, 1395], ['STEVEN', 'Tohatsu 6pk', '115', 2025, 1590],
    ['STEVEN', 'Honda 5pk', '116', 2012, 1350], ['STEVEN', 'Honda 6pk', '117', 2017, 1650], ['STEVEN', 'Honda 6pk', '118', 2023, 1850], ['VIKING', 'Honda 5pk', '31', 2015, 1450], ['VIKING', 'Honda 6pk', '32', 2022, 1795]
  ];
  // Verzonnen aankopen per type: [aantal, bouwjaar, aanschafjaar, prijs]; op volgorde van de lijst hierboven
  const PARTIJEN = {
    'Valk': [[1, 1994, 2006, 7200], [1, 2001, 2012, 8900], [2, 1989, 2003, 5400], [2, 1998, 2009, 7600], [1, 2008, 2016, 11200], [1, 1996, 2008, 6900], [1, 1991, 2005, 5900], [1, 1986, 2002, 4600]],
    'Laser Vago': [[2, 2011, 2012, 4900], [2, 2016, 2016, 5650], [1, 2009, 2014, 3400], [2, 2012, 2013, 4800], [1, 2019, 2019, 6100]], 'Bahia': [[1, 2013, 2015, 5900]],
    'Topaz Tres': [[2, 2014, 2014, 5800], [1, 2018, 2018, 6350], [2, 2010, 2013, 3900], [1, 2016, 2017, 5400]], 'RS Feva': [[3, 2017, 2017, 5200], [2, 2013, 2015, 3600], [1, 2021, 2021, 5900]],
    'Topaz Uno': [[3, 2015, 2015, 3100], [2, 2009, 2012, 1900], [1, 2012, 2012, 2850]], 'Hobie Catsy': [[2, 2016, 2016, 3400], [1, 2020, 2020, 3850]], 'Laser Pico': [[4, 2012, 2012, 2450], [2, 2019, 2019, 2900], [2, 2008, 2011, 1500], [2, 2016, 2016, 2700]],
    'Optimist': [[10, 2009, 2010, 1180], [8, 2015, 2015, 1390], [12, 2022, 2022, 1580], [9, 2008, 2012, 650], [8, 2017, 2017, 1420]], 'Open Bic': [[4, 2014, 2014, 1950], [2, 2019, 2019, 2250]],
    'Topaz 16': [[1, 2012, 2012, 6400], [2, 2017, 2017, 7100], [1, 2014, 2014, 6650], [1, 2013, 2015, 4800]], 'Topaz 14': [[2, 2015, 2015, 5600], [1, 2020, 2020, 6200]], 'Dart 16': [[1, 2007, 2011, 4200]], 'Hobie T1': [[2, 2014, 2014, 6300], [1, 2018, 2018, 6900]],
    'Surfset': [[6, 2018, 2018, 890], [6, 2021, 2021, 980]], 'Motorboot': [[5, 2004, 2008, 2100], [7, 2013, 2013, 3650], [6, 2009, 2010, 2900], [5, 2019, 2019, 4300], [5, 2007, 2011, 2300], [4, 2016, 2016, 3900]],
    'Motor Tohatsu 5/6pk': [[2, 2015, 2015, 1250], [3, 2019, 2019, 1390]], 'Motor Tohatsu 6pk': [[1, 2013, 2013, 1210]], 'Motor Honda 8pk': [[1, 2016, 2016, 2190]], 'Motor Tohatsu 8pk': [[1, 2018, 2018, 1890]], 'Buitenboordmotor': [[1, 2014, 2014, 1295]]
  };

  // ---------- schades: onderdeel, soort, wat er mis is, wat er gedaan is, kosten van-tot ----------
  const S = {
    zb: [['Grootschoot', 'kapot', 'Doorgesleten bij het blok.', 'Nieuwe grootschoot erop.', 22, 38], ['Hangbanden', 'werkt slecht', 'Hangen te slap, je zakt er bijna uit.', 'Strakker gezet en nieuw lijntje erin.', 6, 18], ['Hangbanden', 'kapot', 'Een van de hangbanden is gescheurd.', 'Nieuwe hangbanden gemonteerd.', 28, 46], ['Roerblad', 'kapot', 'Roerblad is gescheurd bij de bovenkant.', 'Nieuw roerblad gemonteerd.', 75, 140], ['Lensdop', 'ontbreekt', 'Lensdop is weg.', 'Nieuwe lensdop erin.', 4, 8], ['Fokkenschoot', 'kapot', 'Schoot rafelt en loopt vast in de klem.', 'Fokkenschoot vervangen.', 14, 26], ['Want / stagen', 'kapot', 'Want rafelt bij de spanner.', 'Nieuwe want gezet.', 48, 90], ['Zwaard', 'kapot', 'Hoek van het zwaard is afgebroken.', 'Hoek bijgewerkt met epoxy.', 15, 45], ['Romp', 'kapot', 'Scheurtje in de romp, er komt water binnen.', 'Uitgeslepen en gerepareerd met polyester.', 45, 190], ['Landvast', 'kapot', 'Landvast is doorgesneden.', 'Nieuwe landvast erop.', 6, 14], ['Roerophouder', 'ontbreekt', 'Roerophouder is weg.', 'Nieuwe uit de werkplaats.', 9, 16], ['Neerhouder', 'werkt slecht', 'Klem houdt niet meer.', 'Klem vervangen.', 16, 32]],
    kat: [['Joystick', 'kapot', 'Scharnier van de joystick is gebroken, sturen gaat bijna niet.', 'Nieuwe joystick gemonteerd.', 28, 62], ['Crossbar', 'kapot', 'Peesje van de crossbar is kapot.', 'Nieuwe peesjes in de crossbar gezet.', 18, 44], ['Trampoline', 'kapot', 'Scheur in de trampoline bij de mastvoet.', 'Trampoline laten naaien.', 60, 150], ['Trapeze-elastiek', 'ontbreekt', 'Elastiek van de trapeze is weg.', 'Nieuw elastiek erin geregen.', 6, 12], ['Roerbladen', 'kapot', 'Roerblad stuurboord is gescheurd bij de schroeven.', 'Nieuw roerblad gemonteerd.', 95, 175], ['Voorstag', 'kapot', 'Voorstag rafelt bij de aansluiting.', 'Nieuwe voorstag gemaakt.', 55, 95], ['Traveller', 'werkt slecht', 'Traveller loopt stroef en schiet los.', 'Wagentje vervangen.', 32, 78], ['Grootschoot', 'kapot', 'Schoot is doorgesleten.', 'Nieuwe grootschoot erop.', 26, 42], ['Drijvers', 'kapot', 'Lek in de drijver aan bakboord.', 'Naad opnieuw gelijmd.', 35, 120], ['Trapeze', 'kapot', 'Draad van de trapeze begint te rafelen.', 'Nieuwe trapezedraad gezet.', 22, 40]],
    kb: [['Val', 'kapot', 'Clip van de grootzeilval is kapot.', 'Nieuwe clip aan de val.', 8, 16], ['Luik vooronder', 'kapot', 'Luik van het vooronder zit los.', 'Scharnier vervangen.', 18, 42], ['Zelflozer', 'kapot', 'Zelflozer stuurboord is afgebroken.', 'Nieuwe zelflozer geplaatst.', 28, 55], ['Neus (rubber)', 'kapot', 'Rubber op de neus laat los.', 'Nieuw rubber gemonteerd.', 70, 140], ['Landvast', 'kapot', 'Voorlandvast is doorgesleten.', 'Nieuwe landvast erop.', 10, 20], ['Roer', 'werkt slecht', 'Speling op het roer.', 'Roerbeslag vastgezet en bus vervangen.', 25, 80], ['Grootschoot', 'kapot', 'Schoot is rafelig bij het blok.', 'Nieuwe grootschoot erop.', 30, 48], ['Romp', 'kapot', 'Schade aan de romp na aanvaring met de steiger.', 'Gerepareerd met polyester en gelcoat.', 90, 340], ['Fokkeloet', 'ontbreekt', 'Fokkeloet is kwijt.', 'Nieuwe fokkeloet gemaakt.', 15, 35], ['Anker', 'ontbreekt', 'Er ligt geen anker in de boot.', 'Anker met ketting in de boot gelegd.', 40, 75]],
    jz: [['Schoot', 'kapot', 'Schoot is doorgesleten.', 'Nieuwe schoot erop.', 9, 18], ['Landvast', 'werkt slecht', 'Landvast is veel te kort.', 'Langere landvast erop.', 4, 9], ['Drijfzakken', 'kapot', 'Drijfzak loopt leeg.', 'Nieuwe drijfzak erin.', 18, 30], ['Lensdop', 'ontbreekt', 'Lensdop ontbreekt.', 'Nieuwe lensdop erin.', 4, 8], ['Roerbeslag', 'kapot', 'Clipje van het roer is afgebroken.', 'Nieuw clipje gemonteerd.', 6, 15], ['Romp', 'kapot', 'Romp is lek bij de spiegel.', 'Lek gedicht.', 20, 85], ['Zwaard', 'kapot', 'Elastiek van het zwaard ontbreekt.', 'Nieuw elastiek erin.', 3, 7], ['Helmstok', 'kapot', 'Verlenger van de helmstok is gebroken.', 'Nieuwe verlenger erop.', 14, 28]],
    motorboot: [['Lek', 'kapot', 'Boot maakt water, moet elke ochtend leeggehoosd worden.', 'Naad dichtgezet.', 40, 210], ['Landvast', 'kapot', 'Landvast aan bakboord is weg.', 'Nieuwe landvast erop.', 6, 14], ['Ankerklep', 'ontbreekt', 'Ankerklep ontbreekt.', 'Nieuwe klep gemonteerd.', 15, 30], ['Stalen buis', 'ontbreekt', 'Stalen buis aan bakboord is eraf.', 'Buis opnieuw vastgelast.', 35, 80], ['Motorbeugel', 'werkt slecht', 'Motor schuift los bij achteruitvaren.', 'Beugel vervangen.', 55, 115], ['Brandstoftank', 'kapot', 'Tank lekt bij de aansluiting.', 'Nieuwe aansluiting op de tank.', 18, 45], ['Peddel', 'ontbreekt', 'Geen peddel in de boot.', 'Peddel in de boot gelegd.', 9, 16]],
    motor: [['Schakelbak', 'werkt slecht', 'Blijft niet in zijn achteruit staan.', 'Schakelmechanisme afgesteld en nieuwe veer.', 45, 160], ['Starter / trekkoord', 'kapot', 'Trekkoord is gebroken.', 'Nieuw trekkoord erin.', 14, 36], ['Choke', 'werkt slecht', 'Chokeknop zit los, starten lukt bijna niet.', 'Choke vastgezet.', 10, 28], ['Koelwater', 'kapot', 'Er komt geen koelwater uit.', 'Impeller vervangen.', 32, 68], ['Schroef', 'kapot', 'Schroef beschadigd na een grondraking.', 'Nieuwe schroef gemonteerd.', 48, 82], ['Dodemansknop', 'kapot', 'Motor gaat niet uit als je het koord eruit trekt.', 'Nieuwe dodemansknop gemonteerd.', 19, 34], ['Bougie', 'werkt slecht', 'Slaat af bij weinig toeren.', 'Bougie en carburateur schoongemaakt.', 9, 40], ['Brandstofleiding', 'kapot', 'Balgje van de brandstofleiding is lek.', 'Nieuwe leiding met balg.', 18, 34], ['Kantelpin', 'kapot', 'Motor kan niet omhoog, de pin is verbogen.', 'Nieuwe pin geplaatst.', 15, 38]],
    surf: [['Uphaul', 'kapot', 'Uphaul is geknapt.', 'Nieuwe uphaul erop.', 12, 20], ['Vin', 'ontbreekt', 'Vin is weg.', 'Nieuwe vin eronder.', 22, 38], ['Mastvoet', 'kapot', 'Rubber van de mastvoet is gescheurd.', 'Nieuwe mastvoet.', 35, 58], ['Giek', 'werkt slecht', 'Klem van de giek houdt niet.', 'Klem vervangen.', 24, 48]],
    zeil: [['Zeillathoes', 'kapot', 'Hoes van de bovenste zeillat is gescheurd.', 'Door de zeilmaker genaaid.', 35, 65], ['Zeillat', 'ontbreekt', 'Mist de bovenste zeillat.', 'Nieuwe zeillat erin.', 11, 19], ['Doek', 'kapot', 'Scheur in het doek bij het voorlijk.', 'Door de zeilmaker gerepareerd.', 45, 140], ['Pees / voorlijk', 'werkt slecht', 'Lichte schade aan de pees bovenaan.', 'Pees vastgezet.', 15, 40], ['Oog / kous', 'kapot', 'Oog bij de schoothoek is uitgescheurd.', 'Nieuw oog gezet door de zeilmaker.', 25, 48]]
  };
  const GROEP = { 'KB': 'kb', 'ZB': 'zb', 'CAT': 'kat', 'JZ-Cat': 'kat', 'JZ-1M': 'jz', 'JZ-2M': 'jz', 'SURF': 'surf' };
  const TEMPO = { 'Valk': 0.85, 'Laser Vago': 0.95, 'Bahia': 0.8, 'Topaz Tres': 0.8, 'RS Feva': 0.8, 'Topaz Uno': 0.45, 'Topaz 16': 1.2, 'Topaz 14': 0.9, 'Dart 16': 1.3, 'Hobie T1': 0.95, 'Hobie Catsy': 0.6, 'Laser Pico': 0.4, 'Open Bic': 0.35, 'Optimist': 0.2, 'Motorboot': 0.4, 'Surfset': 0.2 };
  const NAMEN = [['Daan', 'Zeilcoach'], ['Femke', 'HI'], ['Lotte', 'Instructeur'], ['Jip', 'Schipper'], ['Sanne', 'HI'], ['Noor', 'Instructeur'], ['Thijs', 'Instructeur'], ['Bram', 'Instructeur'], ['Eva', 'Zeilcoach']];
  const KLUS = [['Ruben', 'Kluscommissie'], ['Mats', 'Kluscommissie']];

  function maak(nu) {
    nu = nu || new Date();
    const locaties = [['HIEM', 'Us Hiem', '', 'Friesland'], ['STEVEN', 'De Steven', '', 'Friesland'], ['VIKING', 'De Viking', '', 'Zeeland'], ['WINTER', 'Winterstalling', '', ''], ['ZM-FRIESLAND', 'Zeilmaker Friesland', 'extern', 'Friesland'], ['ZM-ZEELAND', 'Zeilmaker Zeeland', 'extern', 'Zeeland']].map(l => ({ id: l[0], naam: l[1], soort: l[2], regio: l[3] }));
    const types = TYPES.map(t => ({ type: t[0], categorie: t[1], sectie: t[2], levensduur: t[3], nieuwprijs: t[4], checklist: t[5].split(', ') }));
    Object.keys(ZEIL).forEach(t => ZEIL[t].forEach(z => types.push({ type: t + ' ' + z[0].toLowerCase(), categorie: 'zeil', sectie: '', levensduur: t === 'Optimist' || t === 'Surfset' ? 8 : z[0] === 'Gennaker' ? 8 : 7, nieuwprijs: z[1], checklist: [] })));
    const boten = [], teller = {};
    BOTEN.forEach(([loc, type, sectie, nrs]) => nrs.forEach(x => {
      const [c, n] = x.includes('=') ? x.split('=') : [x, x];
      const k = teller[type] = (teller[type] || 0) + 1; let rest = k, partij = null;
      (PARTIJEN[type] || []).some(p => { if (rest <= p[0]) { partij = p; return true; } rest -= p[0]; return false; });
      const code = type === 'Buitenboordmotor' ? 'BUITENBOOR' : type.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, type.startsWith('Motor ') ? 10 : 20);
      const b = { id: loc + '-' + code + '-' + c.toUpperCase(), type, nummer: n || c, locatie: loc, sectie, status: 'in de vloot' };
      if (partij) Object.assign(b, { bouwjaar: partij[1], aanschafjaar: partij[2], aanschafprijs: partij[3] });
      boten.push(b);
    }));
    MOTOREN.forEach(([loc, soort, nr, jaar, prijs]) => boten.push({ id: 'DEMO-MOTOR-' + nr, type: 'Motor ' + soort, nummer: nr, locatie: loc, sectie: 'Motor', status: 'in de vloot', bouwjaar: jaar, aanschafjaar: jaar, aanschafprijs: prijs, serienummer: (soort[0] === 'H' ? 'BZBC-' : '0') + (1000000 + Math.floor(rng('sn' + nr)() * 899999)), opmerking: 'Proefgegevens' }));

    // Zeilen: per bootsoort net zoveel als er boten zijn, met 1 reserve vanaf vier boten; doorgenummerd over alle locaties
    const zeilen = [];
    Object.keys(ZEIL).forEach(type => ZEIL[type].forEach(([soort, prijs]) => {
      const bs = boten.filter(b => b.type === type), plek = bs.map(b => b.locatie);
      if (bs.length >= 4) plek.push(bs[0].locatie);
      plek.sort((a, b) => ['HIEM', 'STEVEN', 'VIKING'].indexOf(a) - ['HIEM', 'STEVEN', 'VIKING'].indexOf(b)).forEach((loc, i) => {
        const r = rng('zeil' + type + soort + i), jaar = Math.min(2026, 2018 + Math.floor(r() * 9));
        zeilen.push({ id: 'DEMO-ZEIL-' + type.replace(/\W/g, '').toUpperCase() + '-' + soort.slice(0, 2).toUpperCase() + '-' + (i + 1), categorie: 'zeil', type, soort, nummer: String(i + 1), locatie: loc, status: 'in de vloot', bouwjaar: jaar, aanschafjaar: jaar, aanschafprijs: Math.round(prijs * (0.78 + (jaar - 2016) * 0.02) / 5) * 5 });
      });
    }));

    const onderdelen = Object.assign({}, root.DEMO_ONDERDELEN);
    MOTOREN.forEach(m => { onderdelen['Motor ' + m[1]] = onderdelen['Buitenboordmotor'].concat(['Kantelpin']); });
    onderdelen.Zeil = ['Doek', 'Zeillat', 'Zeillathoes', 'Pees / voorlijk', 'Oog / kous', 'Leuvers / rits', 'Raampje', 'Reefoog', 'Zeiltas'];

    // ---------- meldingen ----------
    const meldingen = []; let nr = 0;
    const m = (o) => { meldingen.push(Object.assign({ id: 'demo5-' + (++nr), naam: '', rol: '', soort: '', onderdeel: '', beschrijving: '', inzetbaar: '', oplossing: '', refs: [], actie: '', foto: '', kosten: '' }, o)); return meldingen[meldingen.length - 1].id; };
    const kies = (r, l) => l[Math.floor(r() * l.length)];
    const nuJaar = nu.getFullYear();

    // Geschiedenis: de afgelopen vijf zomers, oudere boten gaan vaker stuk
    const typeVan = {}; types.forEach(t => typeVan[t.type] = t);
    boten.concat(zeilen).forEach(b => {
      const zeil = b.categorie === 'zeil', t = typeVan[zeil ? b.type + ' ' + b.soort.toLowerCase() : b.type], motor = /^Motor |Buitenboord/.test(b.type);
      const set = S[zeil ? 'zeil' : motor ? 'motor' : b.type === 'Motorboot' ? 'motorboot' : GROEP[b.sectie] || 'zb'];
      const r = rng('h' + b.id);
      for (let j = nuJaar - 5; j <= nuJaar; j++) {
        if (b.aanschafjaar > j || (j === nuJaar && nu.getMonth() < 8)) continue;
        const oud = (j - b.bouwjaar) / t.levensduur;
        const kans = (zeil ? 0.1 : motor ? 0.62 : TEMPO[b.type] || 0.5) * (0.45 + Math.max(0, oud)) * (j < nuJaar - 3 ? 0.4 : 0.72);   // vroeger werd er minder vastgelegd
        let n = 0, p = Math.exp(-kans), q = r(); while (q > p && n < 5) { n++; q *= r(); if (q <= p) break; }
        for (let i = 0; i < n; i++) {
          const d = new Date(j, 6, 4 + Math.floor(r() * 54), 9 + Math.floor(r() * 8), Math.floor(r() * 60)); if (d > nu) continue;
          const s = kies(r, set), wie = kies(r, NAMEN), stil = r() < 0.45, kosten = Math.round(s[4] + r() * (s[5] - s[4]));
          const id = m({ bootId: b.id, datum: d.toISOString(), type: 'schade', naam: wie[0], rol: wie[1], soort: s[1], onderdeel: s[0], beschrijving: s[2], inzetbaar: stil ? 'nee' : 'ja' });
          let klaar = new Date(+d + (1 + Math.floor(r() * 6)) * 86400000);
          if (r() < 0.22) { const w = kies(r, NAMEN); m({ bootId: b.id, datum: new Date(+d + 5400000).toISOString(), type: 'reparatie', naam: w[0], rol: w[1], refs: [id], oplossing: 'tijdelijk', beschrijving: 'Voorlopig vastgezet met tape en een lijntje.', inzetbaar: 'ja' }); klaar = new Date(j, 9, 10 + Math.floor(r() * 20), 11); }
          if (klaar > nu) klaar = new Date(+nu - 86400000 * 3);
          const k = kies(r, KLUS);
          m({ bootId: b.id, datum: klaar.toISOString(), type: 'reparatie', naam: k[0], rol: k[1], refs: [id], oplossing: 'definitief', beschrijving: s[3], inzetbaar: 'ja', kosten });
        }
      }
    });
    // Een paar grote uitgaven, zodat het vervangingsoverzicht iets te vertellen heeft
    const groot = (id, jaar, maand, onderdeel, wat, gedaan, kosten) => { const d = new Date(jaar, maand, 12, 10); if (d > nu) return; const s = m({ bootId: id, datum: d.toISOString(), type: 'schade', naam: 'Ruben', rol: 'Kluscommissie', soort: 'kapot', onderdeel, beschrijving: wat, inzetbaar: 'nee' }); m({ bootId: id, datum: new Date(+d + 12 * 86400000).toISOString(), type: 'reparatie', naam: 'Ruben', rol: 'Kluscommissie', refs: [s], oplossing: 'definitief', beschrijving: gedaan, inzetbaar: 'ja', kosten }); };
    groot('VIKING-VALK-CALYPSO', nuJaar - 1, 9, 'Romp', 'Osmose in het onderwaterschip.', 'Onderwaterschip geschuurd en opnieuw in de epoxy.', 2850);
    groot('VIKING-VALK-77', nuJaar, 3, 'Mast', 'Mast is krom.', 'Tweedehands mast geplaatst.', 1650);
    groot('HIEM-VALK-055', nuJaar - 2, 9, 'Zwaard', 'Zwaard loopt vast in de zwaardkast.', 'Zwaardkast gereviseerd.', 980);
    groot('VIKING-DART16-43', nuJaar, 4, 'Trampoline', 'Trampoline is versleten.', 'Nieuwe trampoline gemonteerd.', 620);
    groot('HIEM-TOPAZ16-071', nuJaar - 1, 9, 'Achterbeam', 'Achterbeam is gescheurd.', 'Nieuwe achterbeam geplaatst.', 540);
    groot('DEMO-MOTOR-27', nuJaar, 5, 'Schakelbak', 'Schakelt niet meer in de vooruit.', 'Staartstuk gereviseerd bij de dealer.', 485);
    groot('DEMO-MOTOR-116', nuJaar - 1, 5, 'Motorblok', 'Loopt warm en verliest olie.', 'Koppakking vervangen bij de dealer.', 390);
    groot('STEVEN-MOTORBOOT-127', nuJaar - 1, 4, 'Romp', 'Bodem is doorgesleten.', 'Bodem versterkt met nieuw polyester.', 760);

    // Nu: wat er de laatste weken speelt
    const dagen = (n, uur) => { const d = new Date(nu); d.setDate(d.getDate() - n); d.setHours(uur, 0, 0, 0); return (d > nu ? new Date(+nu - 3600000) : d).toISOString(); };
    const schade = (id, n, uur, wie, soort, onderdeel, wat, inz) => m({ bootId: id, datum: dagen(n, uur), type: 'schade', naam: wie[0], rol: wie[1], soort, onderdeel, beschrijving: wat, inzetbaar: inz });
    const rep = (id, ref, n, uur, wie, opl, wat, inz, kosten) => m({ bootId: id, datum: dagen(n, uur), type: 'reparatie', naam: wie[0], rol: wie[1], refs: [ref], oplossing: opl, beschrijving: wat, inzetbaar: inz, kosten: kosten || '' });
    const klus = (id, ref, n, uur, wie, actie, wat) => m({ bootId: id, datum: dagen(n, uur), type: 'klus', naam: wie[0], rol: wie[1], refs: [ref], actie, beschrijving: wat || '' });
    const [daan, femke, lotte, jip, sanne, noor, thijs, bram, eva] = NAMEN, [ruben, mats] = KLUS;
    // Seizoenscontrole: bijna alles is de laatste twee weken nagekeken
    boten.forEach(b => { const r = rng('c' + b.id); if (r() < 0.9) { const w = kies(r, NAMEN); m({ bootId: b.id, datum: dagen(13 + Math.floor(r() * 4), 15 + Math.floor(r() * 3)), type: 'controle', soort: 'bootcontrole', naam: w[0], rol: w[1], beschrijving: 'Alles in orde', inzetbaar: 'ja' }); } });
    zeilen.forEach(b => m({ bootId: b.id, datum: dagen(30, 12), type: 'controle', soort: 'bootcontrole', naam: 'Mats', rol: 'Kluscommissie', beschrijving: 'Alles in orde', inzetbaar: 'ja' }));
    let x;
    // Us Hiem
    x = schade('HIEM-TOPAZ16-071', 6, 11, daan, 'kapot', 'Roerbladen', 'Roerblad stuurboord is gescheurd bij de schroeven aan de bovenkant.', 'nee'); rep('HIEM-TOPAZ16-071', x, 6, 16, daan, 'tijdelijk', 'Met tape vastgezet. Er is een nieuw roerblad nodig.', 'ja');
    schade('HIEM-TOPAZ16-071', 1, 10, sanne, 'kapot', 'Joystick', 'Scharnier van de joystick is gebroken, hij zit los aan het roer. Sturen gaat bijna niet.', 'nee');
    x = schade('HIEM-LASERVAGO-060', 5, 10, lotte, 'ontbreekt', 'Hangbanden', 'Hangbanden ontbreken helemaal.', 'nee'); rep('HIEM-LASERVAGO-060', x, 4, 17, jip, 'onderdeel', 'Geen reserve hangbanden op locatie, moeten besteld worden.', 'nee');
    schade('HIEM-LASERVAGO-061', 3, 12, femke, 'werkt slecht', 'Onderlijkstrekker', 'Onderlijkstrekker is erg kort, een rif leggen lukt niet.', 'ja');
    x = schade('HIEM-HOBIET1-074', 8, 11, daan, 'kapot', 'Achterbeam', 'Achterbeam is open aan de zijkant, de traveller schuift eruit.', 'nee'); rep('HIEM-HOBIET1-074', x, 8, 15, daan, 'tijdelijk', 'Dichtgemaakt met ducktape. Doppen voor de beam nodig.', 'ja');
    x = schade('HIEM-RSFEVA-068', 12, 10, femke, 'kapot', 'Mast', 'Mast is geknikt, er moet een nieuwe mast komen.', 'nee'); klus('HIEM-RSFEVA-068', x, 10, 20, ruben, 'opgepakt'); klus('HIEM-RSFEVA-068', x, 9, 20, ruben, 'besteld', 'Mast besteld bij de leverancier, levering over ongeveer twee weken.');
    schade('HIEM-MOTORBOOT-139', 4, 9, jip, 'kapot', 'Lek', 'Boot maakt water, moet elke ochtend leeggehoosd worden.', 'ja');
    schade('HIEM-BUITENBOOR-28', 2, 13, sanne, 'kapot', 'Dodemansknop', 'Motor gaat niet uit als je het koord eruit trekt. Niet veilig.', 'nee');
    x = schade('DEMO-MOTOR-27', 3, 9, jip, 'werkt slecht', 'Choke', 'Chokeknop zit los, koud starten lukt bijna niet.', 'ja'); klus('DEMO-MOTOR-27', x, 2, 19, mats, 'opgepakt', 'Neem ik zaterdag mee naar de werkplaats.');
    // De Steven
    x = schade('STEVEN-HOBIECATSY-011', 4, 14, eva, 'kapot', 'Voorstag', 'Voorstag is afgebroken, moet vervangen worden.', 'nee'); rep('STEVEN-HOBIECATSY-011', x, 3, 10, eva, 'onderdeel', 'Nieuwe voorstag nodig, lengte opgemeten: 5,10 m.', 'nee');
    schade('STEVEN-OPTIMIST-026', 2, 11, noor, 'werkt slecht', 'Landvast', 'Landvast is helemaal afgerafeld.', 'ja');
    schade('STEVEN-OPTIMIST-031', 5, 15, thijs, 'ontbreekt', 'Blokken', 'Er mist een katrol van de schoot.', 'nee');
    x = schade('STEVEN-LASERPICO-014', 7, 10, bram, 'ontbreekt', 'Lensdop', 'Lensdop ontbreekt.', 'nee'); rep('STEVEN-LASERPICO-014', x, 6, 9, bram, 'definitief', 'Nieuwe lensdop uit de reservebak.', 'ja', 6);
    schade('STEVEN-RSFEVA-007', 3, 16, eva, 'werkt slecht', 'Mast', 'Oog bovenop de mast is doorgesleten.', 'ja');
    x = schade('DEMO-MOTOR-116', 6, 9, jip, 'kapot', 'Starter / trekkoord', 'Trekkoord is gebroken.', 'nee'); klus('DEMO-MOTOR-116', x, 5, 21, ruben, 'opgepakt');
    x = schade('STEVEN-MOTORBOOT-133', 9, 9, jip, 'werkt slecht', 'Motorbeugel', 'Motor schuift los bij achteruitvaren.', 'ja'); rep('STEVEN-MOTORBOOT-133', x, 9, 12, jip, 'tijdelijk', 'Vastgezet met een spanband.', 'ja');
    // De Viking
    schade('VIKING-DART16-43', 5, 11, daan, 'werkt slecht', 'Voorstag', 'Voorstag is te kort, moet rond de 7 meter zijn.', 'nee');
    x = schade('VIKING-DART16-43', 5, 11, daan, 'kapot', 'Crossbar', 'Peesje van de crossbar is kapot.', 'nee'); rep('VIKING-DART16-43', x, 4, 17, daan, 'onderdeel', 'Peesjes nodig, moeten uitgeboord worden.', 'nee');
    x = schade('VIKING-TOPAZ16-42', 6, 11, daan, 'kapot', 'Crossbar', 'Peesje van de crossbar is kapot.', 'nee'); rep('VIKING-TOPAZ16-42', x, 4, 17, daan, 'onderdeel', 'Zelfde peesjes nodig als bij de Dart.', 'nee');
    x = schade('VIKING-LASERVAGO-48', 11, 10, lotte, 'kapot', 'Roerblad', 'Behuizing van het optreksysteem is kapot.', 'ja'); rep('VIKING-LASERVAGO-48', x, 11, 13, lotte, 'tijdelijk', 'Met een lijntje opgelost.', 'ja');
    schade('VIKING-VALK-77', 4, 12, sanne, 'kapot', 'Neus (rubber)', 'Rubber op de neus zit er half af.', 'ja');
    schade('VIKING-OPENBIC-70', 2, 15, noor, 'ontbreekt', 'Elastiek zwaard', 'Elastiek om het zwaard op zijn plek te houden ontbreekt.', 'ja');
    schade('VIKING-LASERPICO-69', 1, 16, thijs, 'kapot', 'Romp', 'Romp is lek, er zit een scheur in.', 'nee');
    schade('VIKING-MOTORTOHAT-TW', 3, 9, jip, 'werkt slecht', 'Schakelbak', 'Slaat af als je van veel naar weinig toeren gaat.', 'ja');
    // Deze week al gecontroleerd
    ['HIEM-VALK-054', 'HIEM-VALK-057', 'HIEM-LASERVAGO-063', 'HIEM-TOPAZTRES-066', 'HIEM-RSFEVA-069', 'HIEM-TOPAZ16-072', 'HIEM-SURFSET-078', 'HIEM-MOTORBOOT-142', 'STEVEN-VALK-001', 'STEVEN-RSFEVA-006', 'STEVEN-HOBIECATSY-009', 'VIKING-VALK-76', 'VIKING-TOPAZ14-44', 'VIKING-TOPAZ14-45'].forEach((id, i) => m({ bootId: id, datum: dagen(0, 9 + i % 3), type: 'controle', soort: 'bootcontrole', naam: i % 2 ? 'Femke' : 'Sanne', rol: 'HI', beschrijving: 'Alles in orde', inzetbaar: 'ja' }));

    // Zeilen: een paar bij de zeilmaker, een paar kapot, eentje uitgeleend
    const zl = (t, s, n) => 'DEMO-ZEIL-' + t.replace(/\W/g, '').toUpperCase() + '-' + s.slice(0, 2).toUpperCase() + '-' + n;
    const plek = (id) => zeilen.find(z => z.id === id).locatie;
    const verplaats = (id, n, uur, wie, naar, wat, inz) => m({ bootId: id, datum: dagen(n, uur), type: 'verplaatsing', soort: plek(id), actie: naar, naam: wie[0], rol: wie[1], beschrijving: wat || '', inzetbaar: inz || '' });
    [[zl('RS Feva', 'Fok', 1), 'Doek', 'Fok is gescheurd bij het achterlijk.'], [zl('RS Feva', 'Fok', 2), 'Doek', 'Scheur van 20 cm in het midden.'], [zl('Topaz 16', 'Grootzeil', 5), 'Zeillathoes', 'Hoes van de zeillat is gescheurd.'], [zl('Valk', 'Grootzeil', 4), 'Oog / kous', 'Oog bij de schoothoek is uitgescheurd.']].forEach(([id, ond, wat], i) => { schade(id, 9 - i, 14, [daan, femke, eva, sanne][i], 'kapot', ond, wat, 'nee'); verplaats(id, 7 - i, 18, [femke, femke, daan, sanne][i], plek(id) === 'VIKING' ? 'ZM-ZEELAND' : 'ZM-FRIESLAND', 'Weggebracht naar de zeilmaker', 'nee'); });
    schade(zl('Topaz Tres', 'Grootzeil', 2), 4, 13, lotte, 'werkt slecht', 'Pees / voorlijk', 'Lichte schade aan de pees boven.', 'ja');
    schade(zl('Dart 16', 'Grootzeil', 1), 3, 12, daan, 'ontbreekt', 'Zeillat', 'Mist de bovenste twee zeillatten.', 'ja');
    schade(zl('Laser Pico', 'Grootzeil', 9), 2, 11, thijs, 'kapot', 'Doek', 'Scheur in het zeil bij de mast.', 'nee');
    schade(zl('Laser Vago', 'Grootzeil', 7), 5, 10, noor, 'ontbreekt', 'Zeillat', 'Mist de bovenste zeillat.', 'ja');
    verplaats(zl('Laser Vago', 'Fok', 6), 3, 9, femke, 'STEVEN', 'Tijdelijk naar De Steven');

    // ---------- algemeen materiaal ----------
    const artikelen = root.DEMO_ARTIKELEN.map(a => ({ id: a[0], categorie: a[1], maat: a[2] }));
    const log = [], AANTAL = { HIEM: [22, 34, 18, 9, 6, 14, 21, 17, 8, 4, 9, 14, 12, 5, 24, 21, 12, 4, 6, 9, 29], STEVEN: [38, 41, 15, 7, 11, 22, 19, 9, 4, 5, 7, 6, 4, 2, 36, 28, 9, 6, 2, 11, 24], VIKING: [20, 16, 5, 8, 9, 17, 20, 14, 6, 3, 6, 9, 7, 3, 31, 18, 11, 3, 5, 7, 18] };
    let a = 0; const mat = (o) => log.push(Object.assign({ id: 'demo5-mat-' + (++a), week: '', naar: '', opmerking: '' }, o));
    Object.keys(AANTAL).forEach((loc, i) => artikelen.forEach((k, j) => mat({ datum: dagen(20 + i, 11), locatie: loc, artikel: k.id, soort: 'telling', aantal: AANTAL[loc][j], naam: ['Jip', 'Eva', 'Daan'][i], rol: ['Schipper', 'Zeilcoach', 'Zeilcoach'][i], opmerking: 'Telling begin seizoen' })));
    mat({ datum: dagen(6, 17), locatie: 'HIEM', artikel: 'WS-M', soort: 'uit', aantal: 1, naam: 'Lotte', rol: 'Instructeur', opmerking: 'Kapot: rits stuk' });
    mat({ datum: dagen(4, 9), locatie: 'STEVEN', artikel: 'ZV-40', soort: 'verplaatst', aantal: 6, naar: 'VIKING', naam: 'Eva', rol: 'Zeilcoach', opmerking: 'Drukke week op De Viking' });
    mat({ datum: dagen(2, 16), locatie: 'VIKING', artikel: 'HE-S', soort: 'uit', aantal: 1, naam: 'Noor', rol: 'Instructeur', opmerking: 'Kwijt' });
    const minimum = [['VIKING', 'ZV-60', 8], ['HIEM', 'ZV-80', 8], ['STEVEN', 'AN-POOL', 4], ['VIKING', 'BOEI', 15]].map(q => ({ locatie: q[0], artikel: q[1], minimum: q[2] }));

    const weken = [['Voorseizoen 1', '2027-04-24', '2027-04-30']].concat(reeks(1, 8).map((w, i) => { const v = new Date(Date.UTC(2027, 6, 3 + 7 * i)), t = new Date(Date.UTC(2027, 6, 9 + 7 * i)); return ['Zomerweek ' + w, v.toISOString().slice(0, 10), t.toISOString().slice(0, 10)]; })).map(w => ({ label: w[0], van: w[1], tot: w[2] }));
    return { versie: 6, locaties, types, boten: boten.concat(zeilen), onderdelen, weken, meldingen, materiaal: { artikelen, minimum, log } };
  }
  root.DEMO_DATA = maak;
  if (typeof module !== 'undefined' && module.exports) module.exports = maak;
})(typeof window !== 'undefined' ? window : globalThis);
