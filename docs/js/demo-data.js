// Demo-gegevens. In de live-versie komen boten, onderdelen en weken uit de Google Sheet,
// in precies dezelfde vorm als hieronder.
window.DEMO_DATA = (function () {
  const L = 'HIEM';
  const boten = [];
  const add = (type, sectie, nummers, prefix) => nummers.forEach(n =>
    boten.push({ id: `${L}-${prefix}-${n}`, type, nummer: String(n), locatie: L, sectie, status: 'in de vloot' }));
  add('Valk', 'KB', [11, 12, 13, 14, 15], 'VALK');
  add('Laser Vago', 'ZB', [1, 2, 3, 4, 5, 147], 'VAGO');
  add('Bahia', 'ZB', [6], 'BAHIA');
  add('Topaz Uno/Duo', 'ZB', [6455, 6456, 7422], 'TOPAZ');
  add('Topaz Tres', 'ZB', [3501, 3647], 'TRES');
  add('RS Feva', 'ZB', [140, 146, 7135, 7522], 'FEVA');
  add('Topaz 16', 'CAT', [7, 8, 9, 10], 'T16');
  add('Hobie T1', 'CAT', [141, 143, 144], 'HOBIE');
  add('Motorboot', 'Motor', [16, 17, 18, 19, 20, 21, 22, 32], 'MB');
  add('Buitenboordmotor', 'Motor', [24, 25, 26, 27, 28, 29, 30, 31], 'MOT');
  add('Surfset', 'Surf', ['077', '078', '079', '080'], 'SURF');
  add('Vlot', 'Algemeen', [1], 'VLOT');

  const zeil = ['Romp', 'Mast', 'Giek', 'Grootzeil', 'Fok', 'Roer', 'Roerblad', 'Helmstok', 'Roerophouder', 'Zwaard',
    'Grootschoot', 'Fokkenschoot', 'Val', 'Neerhouder', 'Cunningham', 'Onderlijkstrekker', 'Want / stagen', 'Blokken', 'Lensdop'];
  const onderdelen = {
    'Valk': [...zeil, 'Vooronder', 'Kikker', 'Fokkeloet', 'Anker'],
    'Laser Vago': [...zeil, 'Hangbanden', 'Gennaker', 'Gennakerval', 'Gennakersysteem', 'Rolfok', 'Wartel fok', 'Klipje zwaard'],
    'Bahia': [...zeil, 'Hangbanden', 'Gennaker', 'Gennakerval'],
    'Topaz Uno/Duo': [...zeil, 'Hangbanden'],
    'Topaz Tres': [...zeil, 'Hangbanden', 'Gennaker', 'Gennakerval', 'Retriever'],
    'RS Feva': [...zeil, 'Hangbanden', 'Gennaker', 'Gennakerval'],
    'Topaz 16': ['Drijvers', 'Trampoline', 'Mast', 'Grootzeil', 'Fok', 'Roerbladen', 'Crossbar', 'Joystick', 'Achterbeam', 'Voorbeam', 'Traveller', 'Grootschoot', 'Fokkenschoot', 'Neerhouder roer', 'Voorlandvast', 'Want / stagen'],
    'Hobie T1': ['Drijvers', 'Trampoline', 'Mast', 'Grootzeil', 'Fok', 'Roerbladen', 'Crossbar', 'Joystick', 'Achterbeam', 'Doppen beam', 'Traveller', 'Grootschoot', 'Want / stagen'],
    'Motorboot': ['Romp', 'Lek', 'Stuur', 'Bijboot-kussens', 'Peddel', 'Anker', 'Landvast', 'Brandstoftank', 'Brandstofleiding'],
    'Buitenboordmotor': ['Starter / trekkoord', 'Choke', 'Schakelbak', 'Dodemansknop', 'Gashendel', 'Schroef', 'Koelwater', 'Bougie', 'Brandstofleiding'],
    'Surfset': ['Plank', 'Zeil', 'Mast', 'Giek', 'Mastvoet', 'Vin', 'Uphaul', 'Verlengstuk'],
    'Vlot': ['Drijvers', 'Planken', 'Touwen', 'Anker']
  };

  const weken = [
    { label: 'Voorseizoen 1', van: '2027-04-24', tot: '2027-04-30' },
    { label: 'Zomerweek 1', van: '2027-07-03', tot: '2027-07-09' },
    { label: 'Zomerweek 2', van: '2027-07-10', tot: '2027-07-16' },
    { label: 'Zomerweek 3', van: '2027-07-17', tot: '2027-07-23' },
    { label: 'Zomerweek 4', van: '2027-07-24', tot: '2027-07-30' },
    { label: 'Zomerweek 5', van: '2027-07-31', tot: '2027-08-06' },
    { label: 'Zomerweek 6', van: '2027-08-07', tot: '2027-08-13' },
    { label: 'Zomerweek 7', van: '2027-08-14', tot: '2027-08-20' },
    { label: 'Zomerweek 8', van: '2027-08-21', tot: '2027-08-27' }
  ];

  const locaties = [{ id: 'HIEM', naam: 'Us Hiem' }];

  // Voorbeeldmeldingen (verzonnen namen), gebaseerd op echte gebreken uit de overdrachtsheet.
  const d = (daysAgo, h) => { const t = new Date(); t.setDate(t.getDate() - daysAgo); t.setHours(h || 14, 0, 0, 0); return t.toISOString(); };
  let n = 0; const id = () => 'demo-' + (++n);
  const M = (o) => Object.assign({ id: id(), foto: '', refs: [], oplossing: '', actie: '', soort: '', onderdeel: '', beschrijving: '', inzetbaar: '' }, o);
  const meldingen = [];
  const push = (o) => { meldingen.push(M(o)); return meldingen[meldingen.length - 1].id; };

  // Topaz 16 · 7: roerblad (tijdelijk) en joystick (kapot)
  const rb = push({ bootId: 'HIEM-T16-7', type: 'schade', datum: d(16, 11), naam: 'Daan', rol: 'Zeilcoach', soort: 'kapot', onderdeel: 'Roerbladen', beschrijving: 'Roerblad SB is gescheurd bij de schroeven aan de bovenkant.', inzetbaar: 'nee' });
  push({ bootId: 'HIEM-T16-7', type: 'reparatie', datum: d(15, 16), naam: 'Daan', rol: 'Zeilcoach', refs: [rb], oplossing: 'tijdelijk', beschrijving: 'Met tape vastgezet. Er is een nieuw roerblad nodig.', inzetbaar: 'ja' });
  push({ bootId: 'HIEM-T16-7', type: 'controle', datum: d(9, 17), naam: 'Femke', rol: 'HI', beschrijving: 'Tape zit nog goed.', inzetbaar: 'ja' });
  push({ bootId: 'HIEM-T16-7', type: 'schade', datum: d(2, 10), naam: 'Sanne', rol: 'HI', soort: 'kapot', onderdeel: 'Joystick', beschrijving: 'Scharnier van de joystick is gebroken, hij zit los aan het roer. Sturen gaat bijna niet.', inzetbaar: 'nee' });

  // Laser Vago 2: hangbanden + scheur
  const hb = push({ bootId: 'HIEM-VAGO-2', type: 'schade', datum: d(15, 10), naam: 'Lotte', rol: 'Instructeur', soort: 'ontbreekt', onderdeel: 'Hangbanden', beschrijving: 'Hangbanden ontbreken helemaal.', inzetbaar: 'nee' });
  push({ bootId: 'HIEM-VAGO-2', type: 'reparatie', datum: d(14, 18), naam: 'Jip', rol: 'Schipper', refs: [hb], oplossing: 'onderdeel', beschrijving: 'Geen reserve hangbanden op locatie, moeten besteld worden.', inzetbaar: 'nee' });

  // Laser Vago 3: onderlijkstrekker werkt slecht
  push({ bootId: 'HIEM-VAGO-3', type: 'schade', datum: d(8, 12), naam: 'Femke', rol: 'HI', soort: 'werkt slecht', onderdeel: 'Onderlijkstrekker', beschrijving: 'Onderlijkstrekker is erg kort, rif leggen is niet mogelijk.', inzetbaar: 'ja' });
  // Vago 4: roerophouder ontbreekt, opgelost
  const ro = push({ bootId: 'HIEM-VAGO-4', type: 'schade', datum: d(9, 9), naam: 'Lotte', rol: 'Instructeur', soort: 'ontbreekt', onderdeel: 'Roerophouder', beschrijving: 'Roerophouder is weg.', inzetbaar: 'ja' });
  push({ bootId: 'HIEM-VAGO-4', type: 'reparatie', datum: d(8, 15), naam: 'Jip', rol: 'Schipper', refs: [ro], oplossing: 'definitief', beschrijving: 'Nieuwe roerophouder uit de werkplaats.', inzetbaar: 'ja' });

  // Hobie T1 141 en 144: achterbeam met ducktape
  ['141', '144'].forEach((nr, i) => {
    const s = push({ bootId: 'HIEM-HOBIE-' + nr, type: 'schade', datum: d(10 + i, 11), naam: 'Daan', rol: 'Zeilcoach', soort: 'kapot', onderdeel: 'Achterbeam', beschrijving: 'Achterbeam is open aan de zijkant, waardoor de traveller uit de beam schuift.', inzetbaar: 'nee' });
    push({ bootId: 'HIEM-HOBIE-' + nr, type: 'reparatie', datum: d(10 + i, 15), naam: 'Daan', rol: 'Zeilcoach', refs: [s], oplossing: 'tijdelijk', beschrijving: 'Met ducktape dichtgemaakt. Doppen voor de beam nodig.', inzetbaar: 'ja' });
  });
  // RS Feva 7522: mast
  const mf = push({ bootId: 'HIEM-FEVA-7522', type: 'schade', datum: d(20, 10), naam: 'Femke', rol: 'HI', soort: 'kapot', onderdeel: 'Mast', beschrijving: 'Mast is geknikt, er moet een nieuwe mast komen.', inzetbaar: 'nee' });
  push({ bootId: 'HIEM-FEVA-7522', type: 'klus', datum: d(6, 20), naam: 'Ruben', rol: 'Kluscommissie', refs: [mf], actie: 'besteld', beschrijving: 'Mast besteld bij de leverancier, levering over ongeveer twee weken.' });
  // Motorboot 21 lek
  push({ bootId: 'HIEM-MB-21', type: 'schade', datum: d(5, 9), naam: 'Jip', rol: 'Schipper', soort: 'kapot', onderdeel: 'Lek', beschrijving: 'Boot maakt water, moet elke ochtend leeggepompt worden.', inzetbaar: 'ja' });
  // Motor 29 schakelbak
  push({ bootId: 'HIEM-MOT-29', type: 'schade', datum: d(4, 13), naam: 'Jip', rol: 'Schipper', soort: 'werkt slecht', onderdeel: 'Schakelbak', beschrijving: 'Blijft niet in zijn achteruit staan.', inzetbaar: 'ja' });
  // Motor 30 dodemansknop
  push({ bootId: 'HIEM-MOT-30', type: 'schade', datum: d(3, 10), naam: 'Sanne', rol: 'HI', soort: 'kapot', onderdeel: 'Dodemansknop', beschrijving: 'Motor gaat niet uit als je het koord eruit trekt. Niet veilig.', inzetbaar: 'nee' });

  // Controles van vorige week voor een deel van de vloot
  boten.forEach((b, i) => {
    if (i % 2 === 0 && !meldingen.some(m => m.bootId === b.id))
      push({ bootId: b.id, type: 'controle', datum: d(8, 17), naam: 'Femke', rol: 'HI', inzetbaar: 'ja' });
    if (i % 3 === 0 && !meldingen.some(m => m.bootId === b.id && m.type === 'schade'))
      push({ bootId: b.id, type: 'controle', datum: d(1, 17), naam: 'Sanne', rol: 'HI', inzetbaar: 'ja' });
  });

  return { locaties, boten, onderdelen, weken, meldingen };
})();
