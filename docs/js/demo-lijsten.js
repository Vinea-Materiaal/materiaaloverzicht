// Onderdelen per type en de artikelen van het algemeen materiaal: gelijk aan de lijsten in de Google Sheet.
(function (root) {
  const O = {};
  [
    [['Valk'], 'Romp|Mast|Giek|Grootzeil|Fok|Roer|Roerblad|Helmstok|Roerophouder|Zwaard|Grootschoot|Fokkenschoot|Val|Neerhouder|Cunningham|Onderlijkstrekker|Want / stagen|Blokken|Lensdop|Landvast|Vooronder|Luik vooronder|Kikker|Fokkeloet|Zelflozer|Neus (rubber)|Clip val|Anker'],
    [['Laser Vago'], 'Romp|Mast|Giek|Grootzeil|Fok|Roer|Roerblad|Helmstok|Roerophouder|Zwaard|Grootschoot|Fokkenschoot|Val|Neerhouder|Cunningham|Onderlijkstrekker|Want / stagen|Blokken|Lensdop|Landvast|Hangbanden|Grootval|Gennaker|Gennakerval|Gennakersysteem|Rolfok|Wartel fok|Klipje zwaard|Roer-optreksysteem'],
    [['Bahia','RS Feva'], 'Romp|Mast|Giek|Grootzeil|Fok|Roer|Roerblad|Helmstok|Roerophouder|Zwaard|Grootschoot|Fokkenschoot|Val|Neerhouder|Cunningham|Onderlijkstrekker|Want / stagen|Blokken|Lensdop|Landvast|Hangbanden|Gennaker|Gennakerval'],
    [['Topaz Uno'], 'Romp|Mast|Giek|Grootzeil|Fok|Roer|Roerblad|Helmstok|Roerophouder|Zwaard|Grootschoot|Fokkenschoot|Val|Neerhouder|Cunningham|Onderlijkstrekker|Want / stagen|Blokken|Lensdop|Landvast|Hangbanden|Ophanging landvast'],
    [['Topaz Tres'], 'Romp|Mast|Giek|Grootzeil|Fok|Roer|Roerblad|Helmstok|Roerophouder|Zwaard|Grootschoot|Fokkenschoot|Val|Neerhouder|Cunningham|Onderlijkstrekker|Want / stagen|Blokken|Lensdop|Landvast|Hangbanden|Gennaker|Gennakerval|Retriever'],
    [['Laser Pico'], 'Romp|Mast|Giek|Grootzeil|Fok|Roer|Roerblad|Helmstok|Zwaard|Grootschoot|Fokkenschoot|Klem fokkenschoot|Neerhouder|Lensdop|Landvast'],
    [['Open Bic'], 'Romp|Mast|Giek|Zeil|Roer|Roerclip|Zwaard|Elastiek zwaard|Schoot|Handvat|Landvast'],
    [['Optimist'], 'Romp|Mast|Giek|Spriet|Zeil|Roer|Roerbeslag|Helmstok|Zwaard|Schoot|Blokken|Lensdop|Zelflozer|Drijfzakken|Hoosblik|Landvast'],
    [['Topaz 16','Topaz 14','Dart 16'], 'Drijvers|Trampoline|Mast|Grootzeil|Fok|Roerbladen|Crossbar|Joystick|Achterbeam|Voorbeam|Traveller|Grootschoot|Fokkenschoot|Want / stagen|Voorstag|Trapeze|Trapeze-elastiek|Neerhouder roer|Voorlandvast'],
    [['Hobie T1'], 'Drijvers|Trampoline|Mast|Grootzeil|Fok|Roerbladen|Crossbar|Joystick|Achterbeam|Doppen beam|Traveller|Grootschoot|Want / stagen'],
    [['Hobie Catsy'], 'Drijvers|Trampoline|Mast|Grootzeil|Roerbladen|Crossbar|Joystick|Traveller|Grootschoot|Want / stagen'],
    [['Motorboot'], 'Romp|Lek|Stuur|Bijboot-kussens|Peddel|Anker|Ankerklep|Stalen buis|Landvast|Brandstoftank|Brandstofleiding|Motorbeugel'],
    [['Surfset'], 'Plank|Zeil|Mast|Giek|Mastvoet|Vin|Uphaul|Verlengstuk'],
    [['Motor Tohatsu 8pk','Motor Tohatsu 5/6pk','Motor Honda 8pk','Buitenboordmotor','Motor Tohatsu 6pk'], 'Starter / trekkoord|Choke|Schakelbak|Dodemansknop|Gashendel|Schroef|Koelwater|Bougie|Brandstofleiding']
  ].forEach(([typen, lijst]) => typen.forEach(t => { O[t] = lijst.split('|'); }));
  root.DEMO_ONDERDELEN = O;
  root.DEMO_ARTIKELEN = [['ZV-25','Zwemvesten','25–40 kg'],['ZV-40','Zwemvesten','40–60 kg'],['ZV-60','Zwemvesten','60–80 kg'],['ZV-80','Zwemvesten','80+ kg'],['WS-XS','Wetsuits','XS'],['WS-S','Wetsuits','S'],['WS-M','Wetsuits','M'],['WS-L','Wetsuits','L'],['WS-XL','Wetsuits','XL'],['TV-XS','Trapezevesten','XS'],['TV-S','Trapezevesten','S'],['TV-M','Trapezevesten','M'],['TV-L','Trapezevesten','L'],['TV-XL','Trapezevesten','XL'],['HE-S','Helmen','S'],['HE-M','Helmen','M'],['HE-L','Helmen','L'],['AN-DAN','Ankers','Danforth'],['AN-POOL','Ankers','Poolanker'],['AN-PAR','Ankers','Paraplu-anker'],['BOEI','Boeien','Boei']];
})(typeof window !== 'undefined' ? window : globalThis);
