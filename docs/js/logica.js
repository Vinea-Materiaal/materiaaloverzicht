// Rekenregels van het materiaaloverzicht: status, open meldingen, locatie, klussen en het paspoort (levensduur en kosten).
// Los van het scherm, zodat dezelfde regels in de site, de testversie en de tests gelden.
(function (root, maak) {
  const L = maak();
  if (typeof module !== 'undefined' && module.exports) module.exports = L; else root.Logica = L;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const ZEILMAKER = 'ZEILMAKER';   // het scherm met alle zeilmakers samen; de zeilmakers zelf zijn locaties met soort 'extern'
  const CATEGORIE = {
    boot: { een: 'Boot', meer: 'Boten', lid: 'de boot', icoon: 'boot' },
    motorboot: { een: 'Motorboot', meer: 'Motorboten', lid: 'de motorboot', icoon: 'schip' },
    motor: { een: 'Motor', meer: 'Motoren', lid: 'de motor', icoon: 'motor' },
    surf: { een: 'Surfset', meer: 'Surfsets', lid: 'de surfset', icoon: 'golf' },
    zeil: { een: 'Zeil', meer: 'Zeilen', lid: 'het zeil', icoon: 'zeil' }
  };
  const CAT_VOLGORDE = ['boot', 'motorboot', 'motor', 'surf', 'zeil'];
  const SOORTEN = { kapot: 'Kapot', ontbreekt: 'Ontbreekt', 'werkt slecht': 'Werkt slecht' };
  const OPLOSSING = { definitief: 'Gemaakt', tijdelijk: 'Tijdelijk opgelost', onderdeel: 'Onderdeel nodig' };
  const STAAT = { open: 'Open', tijdelijk: 'Tijdelijk opgelost', onderdeel: 'Onderdeel nodig', gerepareerd: 'Gemaakt' };

  // ---------- tijd en weken ----------
  const twee = (n) => String(n).padStart(2, '0');
  const ymd = (d) => d.getFullYear() + '-' + twee(d.getMonth() + 1) + '-' + twee(d.getDate());
  function isoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dag = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dag);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return { w: Math.ceil(((t - y0) / 86400000 + 1) / 7), y: t.getUTCFullYear() };
  }
  function weekLabel(datum, weken) {
    const d = new Date(datum), s = ymd(d);
    const w = (weken || []).find(x => s >= x.van && s <= x.tot);
    if (w) return w.label;
    const i = isoWeek(d);
    return 'Week ' + i.w + " '" + String(i.y).slice(2);
  }
  // Begin van de week, om weken op volgorde te zetten
  function weekSleutel(label, weken) {
    const r = (weken || []).find(x => x.label === label); if (r) return r.van;
    const m = /^Week (\d+) '(\d\d)$/.exec(label || ''); if (!m) return '';
    const y = 2000 + +m[2], w = +m[1], j4 = new Date(Date.UTC(y, 0, 4)), dow = j4.getUTCDay() || 7;
    const ma = new Date(j4); ma.setUTCDate(j4.getUTCDate() - dow + 1 + (w - 1) * 7);
    return ma.toISOString().slice(0, 10);
  }

  // ---------- items ----------
  function categorieVan(b) {
    if (b.categorie && CATEGORIE[b.categorie]) return b.categorie;
    const t = b.type || '';
    if (/^motorboot/i.test(t)) return 'motorboot';
    if (/^motor |buitenboord/i.test(t)) return 'motor';
    if (/surf/i.test(t)) return 'surf';
    return 'boot';
  }
  const inVloot = (b) => !/uit de vloot/i.test(b.status || '');
  const typeNaam = (b) => b.categorie === 'zeil' ? b.type + ' ' + (b.soort || 'zeil').toLowerCase() : b.type;
  const itemNaam = (b) => b ? typeNaam(b) + ' · ' + b.nummer : 'Onbekend';
  const natuurlijk = (a, b) => String(a).localeCompare(String(b), 'nl', { numeric: true });

  // Eén wijziging toepassen op de gegevens. Gebruikt voor de testversie, voor meldingen die nog verstuurd worden
  // en meteen na het versturen. De regels in het script (Code.gs) doen hetzelfde in de sheet.
  function pasToe(D, w, wacht) {
    if (w.log) { const er = new Set(D.meldingen.map(m => m.id)); w.log.forEach(m => { if (!er.has(m.id)) D.meldingen.push(wacht ? Object.assign({ _wacht: true }, m) : m); }); }
    if (w.actie === 'meldingen') {
      const er = new Set(D.meldingen.map(m => m.id));
      w.meldingen.forEach(m => {
        if (er.has(m.id)) return;
        D.meldingen.push(wacht ? Object.assign({ _wacht: true }, m) : m);
        const b = D.boten.find(x => x.id === m.bootId);
        if (b && (m.type === 'schade' || m.type === 'reparatie') && m.onderdeel) {
          const k = b.categorie === 'zeil' ? 'Zeil' : b.type, l = D.onderdelen[k] = D.onderdelen[k] || [];
          if (!l.some(o => o.toLowerCase() === m.onderdeel.toLowerCase())) l.push(m.onderdeel);
        }
      });
    } else if (w.actie === 'materiaal') {
      const er = new Set(D.materiaal.log.map(r => r.id));
      w.regels.forEach(r => { if (!er.has(r.id)) D.materiaal.log.push(r); });
    } else if (w.actie === 'toevoegen') {
      const er = new Set(D.boten.map(b => b.id));
      w.items.forEach(i => {
        if (er.has(i.id)) return;
        D.boten.push(Object.assign({ status: 'in de vloot' }, i));
        if (i.categorie !== 'zeil' && !D.types.some(t => t.type === i.type)) D.types.push({ type: i.type, categorie: i.categorie, sectie: i.sectie || '', levensduur: 0, nieuwprijs: 0, checklist: [] });
      });
    } else if (w.actie === 'wijzigen') {
      const ids = new Set(w.ids);
      D.boten.forEach(b => { if (ids.has(b.id)) Object.assign(b, w.velden); });
    } else if (w.actie === 'artikel') {
      if (!D.materiaal.artikelen.some(a => a.id === w.artikel.id)) D.materiaal.artikelen.push(w.artikel);
    }
    return D;
  }

  // Alles per item één keer uitrekenen (locatie, open meldingen, status), zodat de schermen snel blijven
  function indexeer(D, nu) {
    nu = nu || new Date();
    const weekNu = weekLabel(nu, D.weken);
    const weg = new Set();
    D.meldingen.forEach(m => { if (m.type === 'intrekking') (m.refs || []).forEach(r => weg.add(r)); });
    const per = new Map();
    D.boten.forEach(b => { b.categorie = categorieVan(b); per.set(b.id, { b, ms: [] }); });
    const opVolgorde = D.meldingen.map((m, i) => [m, i]).sort((x, y) => x[0].datum < y[0].datum ? -1 : x[0].datum > y[0].datum ? 1 : x[1] - y[1]);
    opVolgorde.forEach(([m]) => { if (m.type === 'intrekking' || weg.has(m.id)) return; const p = per.get(m.bootId); if (p) p.ms.push(m); });
    const loc = new Set(D.locaties.map(l => l.id)), makers = new Set(D.locaties.filter(l => l.soort === 'extern').map(l => l.id));
    per.forEach(p => {
      const g = new Map(); let oordeel = null, laatstePlek = null, vorigePlek = null, gezien = null;
      // Eerst alle schades: de sheet rondt tijden af, dus een reparatie van hetzelfde moment kan er net vóór staan
      p.ms.forEach(m => { if (m.type === 'schade') g.set(m.id, { m, staat: 'open', laatste: null, klus: {}, kosten: 0 }); });
      p.ms.forEach(m => {
        if (m.type === 'reparatie') (m.refs || []).forEach(r => { const x = g.get(r); if (!x) return; x.staat = m.oplossing === 'definitief' ? 'gerepareerd' : m.oplossing; x.laatste = m; });
        if (m.type === 'klus') (m.refs || []).forEach(r => { const x = g.get(r); if (!x) return; x.klus[m.actie] = m; if (m.actie === 'teruggegeven') delete x.klus.opgepakt; if (m.actie === 'opgepakt') delete x.klus.teruggegeven; });
        if (m.type === 'verplaatsing' && loc.has(m.actie)) { const van = laatstePlek ? laatstePlek.actie : (p.b.thuis || p.b.locatie); if (!makers.has(van)) vorigePlek = van; laatstePlek = m; }   // de zeilmaker telt niet als vorige plek
        if (m.inzetbaar === 'ja' || m.inzetbaar === 'nee') oordeel = m;
        if (['schade', 'reparatie', 'controle'].includes(m.type)) gezien = m;
      });
      const b = p.b;
      b.thuis = b.thuis || b.locatie;
      b.locatie = laatstePlek ? laatstePlek.actie : b.thuis;
      p.vorigePlek = vorigePlek; p.verplaatst = laatstePlek;
      p.gebreken = [...g.values()];
      p.open = p.gebreken.filter(x => x.staat !== 'gerepareerd');
      p.oordeel = oordeel;
      p.gezien = gezien;
      p.dezeWeek = p.ms.some(m => ['schade', 'reparatie', 'controle'].includes(m.type) && (m.week || weekLabel(m.datum, D.weken)) === weekNu);
      p.maker = makers.has(b.locatie);
      p.status = p.maker ? 'maker' : !oordeel ? 'onb' : oordeel.inzetbaar === 'nee' ? 'nee' : p.open.length ? 'let' : 'ja';
    });
    D.per = per; D.weekNu = weekNu; D.makers = makers;
    return D;
  }

  // ---------- klussen ----------
  // Volgorde van urgentie: ligt stil → vaart met gebrek → tijdelijk gemaakt → wacht op een besteld onderdeel
  const KLUSGROEP = {
    stil: { naam: 'Niet inzetbaar', uitleg: 'eerst maken' },
    vaart: { naam: 'Nog inzetbaar, met gebrek', uitleg: 'maken als er tijd is' },
    tijdelijk: { naam: 'Tijdelijk opgelost', uitleg: 'nog echt maken' },
    wacht: { naam: 'Wachten', uitleg: 'onderdeel besteld of bij de zeilmaker' }
  };
  function klusgroep(D, g) {
    const p = D.per.get(g.m.bootId);
    if (g.klus.besteld || p.maker) return 'wacht';
    if (p.status === 'nee' && (g.staat !== 'tijdelijk' || p.open.every(x => x.staat === 'tijdelijk'))) return 'stil';
    if (g.staat === 'tijdelijk') return 'tijdelijk';
    return 'vaart';
  }
  function klussen(D, filter) {
    filter = filter || {};
    const uit = [];
    D.per.forEach(p => {
      if (!inVloot(p.b)) return;
      if (filter.loc && p.b.locatie !== filter.loc && !(p.maker && p.vorigePlek === filter.loc)) return;
      if (filter.cat && p.b.categorie !== filter.cat) return;
      p.open.forEach(g => uit.push(Object.assign({ groep: klusgroep(D, g), b: p.b }, g)));
    });
    return uit.sort((a, b) => a.m.datum < b.m.datum ? -1 : 1);
  }
  // Wat moet er besteld worden: per type en onderdeel bij elkaar
  function bestellijst(D, loc) {
    const m = new Map();
    klussen(D, { loc }).forEach(g => {
      if (g.staat !== 'onderdeel' && !g.klus.besteld) return;
      const k = typeNaam(g.b) + '|' + g.m.onderdeel + '|' + (g.klus.besteld ? 1 : 0);
      if (!m.has(k)) m.set(k, { type: typeNaam(g.b), onderdeel: g.m.onderdeel, besteld: !!g.klus.besteld, klussen: [] });
      m.get(k).klussen.push(g);
    });
    return [...m.values()].sort((a, b) => a.besteld - b.besteld || b.klussen.length - a.klussen.length || natuurlijk(a.type, b.type));
  }

  // ---------- paspoort: levensduur en kosten ----------
  // "8.500" is 8500, "24,50" is 24.5 en "1.234,50" is 1234.5
  const getal = (x) => {
    if (typeof x === 'number') return isFinite(x) ? x : 0;
    let s = String(x == null ? '' : x).replace(/[^\d.,-]/g, '').replace(/(?!^)-/g, '');
    if (/^-?\d{1,3}(\.\d{3})+(,\d*)?$/.test(s)) s = s.replace(/\./g, '');
    const n = Number(s.replace(',', '.')); return isFinite(n) ? n : 0;
  };
  function typeInfo(D, b) {
    const t = b.categorie === 'zeil'
      ? D.types.find(x => x.type === b.type + ' ' + (b.soort || '').toLowerCase()) || D.types.find(x => x.type === 'Zeil')
      : D.types.find(x => x.type === b.type);
    return t || { levensduur: 0, nieuwprijs: 0, checklist: [] };
  }
  function paspoort(D, b, nu) {
    nu = nu || new Date();
    const jaar = nu.getFullYear(), p = D.per.get(b.id), t = typeInfo(D, b);
    const bouw = getal(b.bouwjaar), koop = getal(b.aanschafjaar), prijs = getal(b.aanschafprijs);
    const start = bouw || koop, levensduur = getal(b.levensduur) || getal(t.levensduur), nieuw = getal(t.nieuwprijs) || prijs;
    const jaren = {};
    const zet = (j) => jaren[j] = jaren[j] || { jaar: j, schades: 0, kosten: 0 };
    const delen = {};
    p.ms.forEach(m => {
      const j = new Date(m.datum).getFullYear();
      if (m.type === 'schade') { zet(j).schades++; delen[m.onderdeel] = (delen[m.onderdeel] || 0) + 1; }
      if (getal(m.kosten)) zet(j).kosten += getal(m.kosten);
    });
    const eerste = Math.min(jaar, ...Object.keys(jaren).map(Number));
    for (let j = Math.max(eerste, jaar - 5); j <= jaar; j++) zet(j);
    const reeks = Object.values(jaren).sort((a, c) => a.jaar - c.jaar);
    const kosten = reeks.reduce((s, x) => s + x.kosten, 0), schades = reeks.reduce((s, x) => s + x.schades, 0);
    const recent = reeks.filter(x => x.jaar >= jaar - 1);
    const kosten2 = recent.reduce((s, x) => s + x.kosten, 0), schades2 = recent.reduce((s, x) => s + x.schades, 0);
    const inGebruik = koop ? Math.max(1, jaar - koop) : 0;
    return {
      jaar, bouw, koop, prijs, nieuw, levensduur, reeks, kosten, schades, kosten2, schades2, inGebruik,
      leeftijd: start ? jaar - start : null,
      vervangJaar: start && levensduur ? start + levensduur : null,
      perJaar: prijs && inGebruik ? (prijs + kosten) / inGebruik : null,
      delen: Object.entries(delen).sort((a, c) => c[1] - a[1])
    };
  }
  // Gemiddeld aantal schades in de laatste twee jaar per type, om een item mee te vergelijken
  function typeGemiddelden(D, nu) {
    const jaar = (nu || new Date()).getFullYear(), som = {};
    D.per.forEach(p => {
      if (!inVloot(p.b)) return;
      const k = typeNaam(p.b), s = som[k] = som[k] || { n: 0, schades: 0, kosten: 0 };
      s.n++;
      p.ms.forEach(m => { if (new Date(m.datum).getFullYear() < jaar - 1) return; if (m.type === 'schade') s.schades++; s.kosten += getal(m.kosten); });
    });
    Object.values(som).forEach(s => { s.gem = s.schades / s.n; s.gemKosten = s.kosten / s.n; });
    return som;
  }
  // Signaal voor investeren. Bewust simpel en uitlegbaar: elk signaal heeft een reden in gewone taal.
  function advies(D, b, gem, nu) {
    const p = paspoort(D, b, nu), g = (gem || typeGemiddelden(D, nu))[typeNaam(b)] || { gem: 0 }, r = [];
    let punten = 0, los = 0;   // los = signaal uit schades of kosten, dus niet alleen de leeftijd
    if (p.leeftijd !== null && p.levensduur) {
      const deel = p.leeftijd / p.levensduur;
      if (deel >= 1) { punten += 2; r.push(p.leeftijd + ' jaar oud, verwachte levensduur is ' + p.levensduur + ' jaar'); }
      else if (deel >= 0.8) { punten += 1; r.push('Nog ' + (p.levensduur - p.leeftijd) + ' jaar tot het einde van de verwachte levensduur'); }
    }
    if (p.nieuw && p.kosten2 >= 0.25 * p.nieuw) { punten += 2; los++; r.push('Reparaties in ' + (p.jaar - 1) + ' en ' + p.jaar + ' kostten ' + Math.round(100 * p.kosten2 / p.nieuw) + '% van de nieuwprijs'); }
    else if (p.nieuw && p.kosten2 >= 0.12 * p.nieuw) { punten += 1; los++; r.push('Reparaties in ' + (p.jaar - 1) + ' en ' + p.jaar + ' kostten ' + Math.round(100 * p.kosten2 / p.nieuw) + '% van de nieuwprijs'); }
    if (p.schades2 >= 3 && p.schades2 >= 1.8 * g.gem) { punten += 1; los++; r.push(p.schades2 + ' schades in twee jaar, gemiddeld is ' + g.gem.toFixed(1).replace('.', ',') + ' bij dit type'); }
    const niveau = p.leeftijd === null && !p.kosten2 && p.schades2 < 3 ? 'onb' : punten >= 3 ? 'vervangen' : punten >= 2 || los ? 'volgen' : 'goed';
    if (niveau === 'onb') r.push('Vul het bouwjaar of aanschafjaar in voor een signaal');
    if (niveau === 'goed' && !r.length) r.push('Geen bijzonderheden');
    return { niveau, redenen: r, punten, p };
  }
  const ADVIES = { vervangen: 'Vervangen', volgen: 'In de gaten houden', goed: 'Goed', onb: 'Nog geen gegevens' };

  // "054-058", "1 t/m 12" of "7, 9, Calypso" → losse nummers, met behoud van voorloopnullen
  function nummers(tekst) {
    const uit = [];
    String(tekst || '').split(/[,;\n]+/).map(s => s.trim()).filter(Boolean).forEach(s => {
      const m = /^(\D*?)(\d+)\s*(?:-|–|t\/m|tm|tot en met)\s*(\D*?)(\d+)$/i.exec(s);
      if (m && +m[4] >= +m[2] && +m[4] - +m[2] < 200 && (!m[3] || m[3] === m[1])) {
        const breed = m[2].length;
        for (let i = +m[2]; i <= +m[4]; i++) uit.push(m[1] + String(i).padStart(m[2][0] === '0' ? breed : 1, '0'));
      } else uit.push(s);
    });
    return [...new Set(uit)];
  }

  // ---------- algemeen materiaal ----------
  function voorraad(D) {
    const v = {}, tel = {};
    const zet = (l, a, n) => { (v[l] = v[l] || {})[a] = n; };
    const get = (l, a) => (v[l] && v[l][a]) || 0;
    const bekend = (l, a) => !!(v[l] && a in v[l]);
    D.materiaal.log.map((r, i) => [r, i]).sort((x, y) => x[0].datum < y[0].datum ? -1 : x[0].datum > y[0].datum ? 1 : x[1] - y[1]).forEach(([r]) => {
      if (r.soort === 'telling') { zet(r.locatie, r.artikel, r.aantal); if (!tel[r.locatie] || tel[r.locatie].datum <= r.datum) tel[r.locatie] = r; }
      else if (r.soort === 'uit') zet(r.locatie, r.artikel, Math.max(0, get(r.locatie, r.artikel) - r.aantal));
      else if (r.soort === 'terug' || r.soort === 'erbij') zet(r.locatie, r.artikel, get(r.locatie, r.artikel) + r.aantal);
      else if (r.soort === 'verplaatst') { zet(r.locatie, r.artikel, Math.max(0, get(r.locatie, r.artikel) - r.aantal)); zet(r.naar, r.artikel, get(r.naar, r.artikel) + r.aantal); }
    });
    return { get, tel, bekend };
  }

  return {
    ZEILMAKER, CATEGORIE, CAT_VOLGORDE, SOORTEN, OPLOSSING, STAAT, KLUSGROEP, ADVIES,
    ymd, isoWeek, weekLabel, weekSleutel, categorieVan, inVloot, typeNaam, itemNaam, natuurlijk, getal, nummers,
    pasToe, indexeer, klussen, klusgroep, bestellijst, typeInfo, paspoort, typeGemiddelden, advies, voorraad
  };
});
