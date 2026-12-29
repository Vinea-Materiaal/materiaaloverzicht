// Materiaaloverzicht · schermen
(function () {
  'use strict';
  const L = window.Logica, $ = (s, el) => (el || document).querySelector(s), $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const app = $('#app'), ico = window.ico, cfg = window.APP_CONFIG || {}, TEST = !Api.LIVE;
  let D = null;   // alle gegevens, met per item de berekende status (D.per)

  // ---------- gebruiker en toegang ----------
  const ROLLEN = ['Instructeur', 'Schipper', 'Zeilcoach', 'HI', 'Kluscommissie', 'Beheerder'];
  const ROL_NIVEAU = { Instructeur: 1, Schipper: 2, Zeilcoach: 2, HI: 3, Kluscommissie: 3, Beheerder: 4 };
  const CODENAAM = ['', 'instructeurscode', 'kadercode', 'kluscode', 'beheercode'];
  const user = () => Api.lees(Api.P + 'user');
  const toegang = () => Api.lees(Api.K.toegang);
  const niveau = () => { const t = toegang(); return t && t.v === 4 ? t.niveau || 0 : 0; };
  const kader = () => niveau() >= 2, klus = () => niveau() >= 3, beheer = () => niveau() >= 4;
  const wieIk = () => { const u = user() || { naam: 'Onbekend', rol: '' }; return { naam: u.naam, rol: u.rol }; };
  const ikBen = (m) => !!user() && m.naam.trim().toLowerCase() === user().naam.trim().toLowerCase();

  // ---------- kleine hulpjes ----------
  const DAGEN = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'], MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  const dag = (d) => { d = new Date(d); return DAGEN[d.getDay()] + ' ' + d.getDate() + ' ' + MAANDEN[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); };
  const dagenGeleden = (d) => Math.max(0, Math.round((new Date(L.ymd(new Date())) - new Date(L.ymd(new Date(d)))) / 86400000));
  const geleden = (d) => { const n = dagenGeleden(d); return n === 0 ? 'vandaag' : n === 1 ? 'gisteren' : n < 60 ? n + ' dagen geleden' : n < 700 ? Math.round(n / 30.4) + ' maanden geleden' : Math.round(n / 365) + ' jaar geleden'; };
  const open = (d) => { const n = dagenGeleden(d); return n === 0 ? 'vandaag' : n === 1 ? '1 dag' : n < 60 ? n + ' dagen' : Math.round(n / 30.4) + ' maanden'; };
  const wk = (m) => m.week || L.weekLabel(m.datum, D.weken);
  const euro = (n) => '€\u00a0' + Math.round(n).toLocaleString('nl-NL');
  const wie = (m) => esc(m.naam) + (m.rol ? ' (' + esc(m.rol) + ')' : '');
  const item = (id) => D.per.get(id);
  const naam = L.itemNaam;
  const klein = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const lid = (b) => L.CATEGORIE[b.categorie].lid;
  const meer = (n, een, meerv) => n + ' ' + (n === 1 ? een : meerv);
  const locNaam = (id) => id === L.ZEILMAKER ? 'Zeilmaker' : (D.locaties.find(l => l.id === id) || { naam: id }).naam;
  const isMaker = (id) => id === L.ZEILMAKER || D.makers.has(id);
  const plekken = () => D.locaties.filter(l => !isMaker(l.id));
  const plek = () => { const l = Api.lees(Api.P + 'loc'); return plekken().some(x => x.id === l) ? l : ''; };
  const zetPlek = (l) => { if (l && !isMaker(l)) Api.schrijf(Api.P + 'loc', l); };
  // De zeilmakers, met die uit de regio van deze locatie vooraan. ver = zit in een andere regio.
  const makers = (loc) => { const r = (D.locaties.find(l => l.id === loc) || {}).regio, l = D.locaties.filter(x => isMaker(x.id)), bij = l.some(x => r && x.regio === r); return l.map(x => Object.assign({ ver: bij && x.regio !== r }, x)).sort((a, b) => a.ver - b.ver); };
  const makerNaam = (id) => locNaam(id).replace(/^Zeilmaker\b/, 'zeilmaker');
  // Waar hoort een zeil naartoe als het terugkomt van de zeilmaker?
  const thuisVan = (p) => [p.vorigePlek, p.b.thuis, plek(), plekken()[0].id].find(x => x && !isMaker(x));
  const items = (f) => { const u = []; D.per.forEach(p => { if (L.inVloot(p.b) && f(p.b, p)) u.push(p); }); return u; };
  const opNummer = (a, b) => L.natuurlijk(a.b.nummer, b.b.nummer);
  const TYPEVOLG = () => D.types.map(t => t.type);
  const groepeer = (l, f) => { const m = new Map(); l.forEach(x => { const k = f(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return m; };
  const typeSort = (a, b) => { const T = TYPEVOLG(), i = T.indexOf(a), j = T.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || L.natuurlijk(a, b); };

  const STATUS = { ja: 'Inzetbaar', let: 'Inzetbaar, met gebrek', nee: 'Niet inzetbaar', maker: 'Bij de zeilmaker', onb: 'Status nog niet bekend' };
  const statusTekst = (p) => p.status === 'maker' ? 'Bij ' + makerNaam(p.b.locatie) : STATUS[p.status];
  const STATICO = { ja: 'goed', let: 'let', nee: 'fout', maker: 'schaar', onb: 'klok' };

  // Het nummerplaatje van een boot: zelfde vorm als de tag op de boot
  const tag = (p, k) => `<a class="tag s-${p.status}${/tag weg|[a-z]{4}/i.test(p.b.nummer) ? ' lang' : ''}${k ? ' ' + k : ''}" href="#/boot/${encodeURIComponent(p.b.id)}" aria-label="${esc(naam(p.b))}, ${klein(STATUS[p.status])}">${esc(p.b.nummer)}</a>`;
  const tagLos = (p, k) => `<span class="tag s-${p.status}${/tag weg|[a-z]{4}/i.test(p.b.nummer) ? ' lang' : ''}${k ? ' ' + k : ''}">${esc(p.b.nummer)}</span>`;
  // Alleen de kleuren uitleggen die in deze lijst voorkomen
  const legenda = (l) => { const er = new Set(l.map(p => p.status)); return `<p class="legenda">${[['ja', 'Inzetbaar'], ['let', 'Met gebrek'], ['nee', 'Niet inzetbaar'], ['onb', 'Onbekend']].filter(x => er.has(x[0])).map(x => `<span><i class="s-${x[0]}"></i>${x[1]}</span>`).join('')}</p>`; };
  const breek = (t) => esc(t).replace('boordmotor', '&shy;boordmotor');   // past anders niet in een smalle kolom

  // ---------- kopbalk, tabbladen en berichten ----------
  function kop(titel, o) {
    o = o || {}; const u = user();
    return `<header class="kop"><div class="kop-in">
      ${o.terug ? `<a class="pijl" href="${o.terug}" data-terug aria-label="Terug">${ico('links')}</a>` : `<a class="merk" href="#/" aria-label="Naar de startpagina"><img src="img/vinea-logo-wit.svg" alt="Vinea" width="62" height="15"></a>`}
      <div class="kt"><h1>${esc(titel)}</h1>${o.sub ? `<span class="ks">${esc(o.sub)}</span>` : ''}</div>
      <span class="stand" id="stand"></span>
      ${u ? `<a class="ik" href="#/ik" title="${esc(u.naam)} (${esc(u.rol)})">${esc(u.naam.split(' ')[0].slice(0, 12))}</a>` : ''}
      ${o.tabs === false ? '' : tabs(o.tab)}
    </div></header>${teststrook()}<div id="berichten"></div>`;
  }
  function tabs(aan) {
    if (!D || !niveau()) return '';
    const t = [['boten', '#/', 'huis', 'Start']];
    if (kader()) t.push(['overzicht', '#/locatie/' + (plek() || plekken()[0].id), 'overzicht', 'Overzicht']);
    if (klus()) t.push(['klussen', '#/klussen', 'sleutel', 'Klussen'], ['vloot', '#/vloot', 'anker', 'Vloot']);
    if (t.length < 2) return '';   // een instructeur heeft alleen de startpagina: geen balk nodig
    return `<nav class="tabs" aria-label="Hoofdmenu">${t.map(x => `<a href="${x[1]}"${aan === x[0] ? ' class="aan" aria-current="page"' : ''}>${ico(x[2])}<span>${x[3]}</span></a>`).join('')}</nav>`;
  }
  // De locaties altijd als vier knoppen in beeld, zodat je ziet waar je bent en met één tik wisselt
  const plekbalk = (loc, naar, alle) => `<div class="plekbalk${alle ? ' vijf' : ''}" role="group" aria-label="Locatie">${(alle ? [{ id: '', naam: 'Alle' }] : []).concat(plekken()).map(l => `<button type="button"${l.id === loc ? ' class="aan" aria-pressed="true"' : ''} data-doe="plek" data-id="${l.id}" data-naar="${esc(naar)}">${esc(l.naam)}</button>`).join('')}</div>`;
  function teststrook() {
    if (!TEST) return '';
    const n = niveau();
    return `<div class="test"><label><b>Testversie</b><span>met verzonnen gegevens. </span>Bekijk als <select data-rolwissel><option value="0"${n ? '' : ' selected'}>bezoeker</option>${[['1', 'instructeur'], ['2', 'schipper of zeilcoach'], ['3', 'HI of kluscommissie'], ['4', 'beheerder']].map(r => `<option value="${r[0]}"${+r[0] === n ? ' selected' : ''}>${r[1]}</option>`).join('')}</select></label></div>`;
  }
  function toonStand() {
    const s = Api.stand(), el = $('#stand'), b = $('#berichten');
    if (el) { const st = s.wacht ? (s.offline ? ['geenbereik', s.wacht + ' wacht'] : ['laden draait', 'Versturen']) : s.offline ? ['geenbereik', ''] : null; el.innerHTML = st ? `<span class="${st[0] === 'geenbereik' ? 'wacht' : ''}">${ico(st[0].split(' ')[0], st[0].split(' ')[1])}${st[1]}</span>` : ''; }
    if (!b) return;
    const pc = s.probleem.filter(e => e.probleem === 'code'), pf = s.probleem.filter(e => e.probleem === 'fout');
    b.innerHTML = (s.offline && s.wacht ? `<p class="bericht">Geen verbinding. ${s.wacht === 1 ? 'Je melding is bewaard en wordt' : s.wacht + ' meldingen zijn bewaard en worden'} vanzelf verstuurd.</p>` : '')
      + (pc.length && !/^#\/ik/.test(location.hash) ? `<p class="bericht fout">${meer(pc.length, 'melding wacht', 'meldingen wachten')}: de toegangscode is veranderd. <a href="#/ik?terug=${encodeURIComponent(location.hash || '#/')}">Nieuwe code invullen</a></p>` : '')
      + pf.map(e => `<p class="bericht fout">Niet opgeslagen: ${esc(e.fout)} <button type="button" class="link" data-doe="opnieuw" data-q="${e.qid}">Opnieuw</button> <button type="button" class="link" data-doe="weggooien" data-q="${e.qid}">Weggooien</button></p>`).join('');
  }
  Api.opStand(toonStand);

  function toast(tekst, o) {
    $$('.toast').forEach(x => x.remove());
    const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status');
    el.innerHTML = `<span>${esc(tekst)}</span>${o && o.ongedaan ? '<button type="button">Ongedaan maken</button>' : ''}`;
    if (o && o.ongedaan) $('button', el).onclick = () => { el.remove(); o.ongedaan(); };
    el.addEventListener('click', () => el.remove());   // wegtikken als hij in de weg zit
    document.body.appendChild(el); setTimeout(() => el.remove(), o && o.ongedaan ? 7000 : 3500);
  }
  // Venster van onderaf (telefoon) of in het midden (laptop)
  function venster(html, bind) {
    const d = document.createElement('dialog'); d.className = 'venster';
    d.innerHTML = `<div class="v-in">${html}</div>`;
    const dicht = () => { if (d.open) d.close(); };
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-dicht]')) dicht(); });
    document.body.appendChild(d); d.showModal(); if (bind) bind(d, dicht);
    return dicht;
  }
  const vKop = (t, sub) => `<div class="v-kop"><div><h2>${t}</h2>${sub ? `<p>${sub}</p>` : ''}</div><button type="button" class="rond" data-dicht aria-label="Sluiten">${ico('kruis')}</button></div>`;
  function vraag(titel, tekst, knop, o) {
    return new Promise(res => {
      let uit = null;
      venster(`${vKop(esc(titel))}${tekst ? `<p>${esc(tekst)}</p>` : ''}<form>${o && o.veld ? `<label class="veld"><span>${esc(o.veld)}</span><textarea rows="2" placeholder="${esc(o.hint || '')}"></textarea></label>` : ''}
        <div class="knoppen"><button type="submit" class="knop${o && o.rood ? ' rood' : ''}">${esc(knop)}</button><button type="button" class="knop licht" data-dicht>Annuleren</button></div></form>`, (d, dicht) => {
        $('form', d).onsubmit = (e) => { e.preventDefault(); uit = $('textarea', d) ? $('textarea', d).value.trim() : 'ja'; dicht(); };
        d.addEventListener('close', () => res(uit));
      });
    });
  }

  // ---------- opslaan ----------
  // Meteen zichtbaar op het scherm; versturen gaat op de achtergrond
  // Een dubbele tik telt één keer: de knop gaat uit en het scherm negeert heel even nieuwe tikken
  let opgeslagen = 0;
  const eenKeer = () => { opgeslagen = Date.now(); $$('.onderbalk button').forEach(b => { b.disabled = true; }); };
  async function sla(meldingen) {
    eenKeer();
    const w = wieIk(), nu = Date.now();
    const l = meldingen.map((m, i) => Object.assign({ id: Api.uid('m'), datum: new Date(nu + i * 10).toISOString(), week: D.weekNu, soort: '', onderdeel: '', beschrijving: '', inzetbaar: '', oplossing: '', refs: [], actie: '', foto: '', kosten: '' }, w, m));
    const qid = await Api.stuur({ actie: 'meldingen', meldingen: l });
    D = Api.gegevens();
    return { qid, l };
  }
  // Toevoegen en wijzigen: één bericht, met een regel voor de geschiedenis van elk item
  async function slaBeheer(body, soort, tekst, inzetbaar) {
    eenKeer();
    const w = wieIk(), nu = Date.now(), ids = body.ids || body.items.map(i => i.id);
    body.log = ids.map((id, i) => Object.assign({ id: Api.uid('b'), datum: new Date(nu + i * 10).toISOString(), week: D.weekNu, bootId: id, type: 'beheer', soort, onderdeel: '', beschrijving: tekst || '', inzetbaar: inzetbaar || '', oplossing: '', refs: [], actie: '', foto: '', kosten: '' }, w));
    await Api.stuur(body); D = Api.gegevens();
  }
  async function ongedaan(r) {
    if (!(await Api.trekTerug(r.qid))) {
      const per = groepeer(r.l, m => m.bootId);
      await sla([...per].map(([id, ms]) => ({ bootId: id, type: 'intrekking', refs: ms.map(m => m.id), beschrijving: 'Ongedaan gemaakt' })));
    }
    D = Api.gegevens(); teken(true); toast('Ongedaan gemaakt');
  }
  function verklein(file, max, q) {
    return new Promise((res) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', q)); };
      img.onerror = () => { URL.revokeObjectURL(url); res(''); };
      img.src = url;
    });
  }

  // ---------- welkom en inloggen ----------
  function scrWelkom(terug) {
    app.innerHTML = teststrook() + `<main class="welkom"><img src="img/vinea-logo.svg" alt="Vinea" width="190" height="45">
      <h1>Welkom op de materiaalbeheersite van Vinea Zeilscholen</h1>
      ${TEST ? '<p class="hint"><b>Dit is de testversie.</b> Kies bovenaan als wie je wilt kijken. Alle jaartallen, prijzen en meldingen zijn verzonnen. Wat je hier doet, blijft op jouw apparaat.</p>' : ''}
      <p>Hier houden instructeurs en staf van Vinea bij hoe het met de boten en het materiaal gaat.</p>
      <a class="knop groot" href="#/ik?terug=${encodeURIComponent(terug || '#/')}">Ik ben instructeur of staf bij Vinea</a>
      <p class="stil">Ben je cursist, ouder of bezoeker? Dan hoef je hier niets te doen. Zie je schade aan een boot, vertel het dan aan een instructeur.</p></main>`;
  }
  // Eén scherm: naam en code. De code bepaalt wat je kunt; daarna kies je alleen nog je rol als er meer dan één past.
  function scrIk(q) {
    const u = user() || { naam: '', rol: '' }, n = niveau(), terug = q.get('terug') || '#/', hoger = +q.get('nodig') || 0;
    const wacht = Api.stand().probleem.filter(e => e.probleem === 'code').length, fout = wacht > 0 || !!q.get('veranderd');
    const form = !n || hoger > n || q.get('code') || fout;
    const rollen = (max) => ROLLEN.filter(r => ROL_NIVEAU[r] <= max);
    const rolveld = (max, gekozen) => `<fieldset><legend>Wat doe je deze week? <small>Meer dan één mag</small></legend><div class="keuzes">${rollen(max).map(r => `<label class="keus"><input type="checkbox" name="rol" value="${r}"${gekozen.includes(r) ? ' checked' : ''}><span>${r}</span></label>`).join('')}</div></fieldset>`;
    app.innerHTML = (n ? kop('Wie ben je?', { terug, tabs: false }) : teststrook() + `<main class="smal inlog-kop"><img src="img/vinea-logo.svg" alt="Vinea" width="120" height="29"></main>`) + `<main class="smal">
      ${fout ? `<p class="bericht fout los"><b>De toegangscode is veranderd.</b> ${wacht ? (wacht === 1 ? 'Je melding is bewaard en wordt' : 'Je ' + wacht + ' meldingen zijn bewaard en worden') + ' verstuurd zodra je de nieuwe code invult.' : 'Vul de nieuwe code in.'} Je krijgt hem van de hoofdinstructeur.</p>` : ''}
      ${hoger > n && n ? `<p class="hint">Voor deze pagina heb je de ${CODENAAM[hoger]} nodig. Die krijg je van ${hoger === 2 ? 'de hoofdinstructeur' : 'de beheerder van de site'}.</p>` : ''}
      <form class="vorm" id="inlog" novalidate>
        <label class="veld"><span>Je naam</span><input name="naam" value="${esc(u.naam)}" autocomplete="given-name" placeholder="Voornaam" maxlength="60"></label>
        ${form ? `<label class="veld"><span>Toegangscode</span><input name="code" type="password" autocomplete="off" autocapitalize="none" placeholder="De code van je locatie"></label>${TEST ? '<p class="stil">Testversie: code 1 is instructeur, 2 is kader, 3 is HI en kluscommissie, 4 is beheer.</p>' : ''}` : rolveld(n, u.rol.split(', '))}
        <p class="fouttekst" hidden></p>
        <button class="knop groot" type="submit">${form ? 'Verder' : 'Opslaan'}</button>
        ${form ? '<p class="stil">Je telefoon onthoudt je naam en code. Je naam komt bij je meldingen te staan, zodat anderen weten wie ze kunnen vragen.</p>' : ''}
      </form>
      ${n ? `<section class="blok"><h2>Toegang op deze telefoon</h2><p>Je bent ingelogd met de ${CODENAAM[n]}.</p><div class="knoppen">${form ? '' : `<a class="knop licht" href="#/ik?code=1&terug=${encodeURIComponent(terug)}">Andere code invullen</a>`}<button type="button" class="knop licht" data-doe="wissel">Iemand anders gebruikt deze telefoon</button><button type="button" class="knop licht roodtekst" data-doe="uitloggen">${ico('uit')}Uitloggen</button></div><p class="stil">Uitloggen wist je naam en de code op deze telefoon. Meldingen blijven bewaard.</p></section>` : ''}
      <p class="stil versie">Versie ${(($('script[src*="app.js"]') || {}).src || '').split('v=')[1] || '?'} van de site${navigator.serviceWorker && navigator.serviceWorker.controller ? ', opent ook zonder bereik' : ''}.</p>
    </main>`;
    toonStand();
    const f = $('#inlog'), er = $('.fouttekst', f), bt = $('button[type=submit]', f);
    const mis = (t) => { er.textContent = t; er.hidden = false; bt.disabled = false; bt.textContent = form ? 'Verder' : 'Opslaan'; };
    const af = (naamNu, rol) => { Api.schrijf(Api.P + 'user', { naam: naamNu, rol }); ga(terug); };
    f.onsubmit = async (e) => {
      e.preventDefault(); er.hidden = true;
      const fd = new FormData(f), nm = (fd.get('naam') || '').trim();
      if (!nm) return mis('Vul je naam in.');
      if (!form) { const r = fd.getAll('rol'); if (!r.length) return mis('Kies minstens één rol.'); return af(nm, r.join(', ')); }
      const c = (fd.get('code') || '').trim(); if (!c) return mis('Vul de toegangscode in.');
      bt.disabled = true; bt.textContent = 'Controleren…';
      let nieuw; try { nieuw = await Api.controleer(c); } catch (x) { return mis('Geen verbinding. Probeer het zo nog een keer.'); }
      if (!nieuw) return mis('Deze code klopt niet. Kijk of hij goed is overgenomen.');
      if (nieuw < hoger) return mis('Dit is de ' + CODENAAM[nieuw] + '. Voor deze pagina heb je de ' + CODENAAM[hoger] + ' nodig.');
      const ander = nieuw !== n;
      Api.schrijf(Api.K.toegang, { code: c, niveau: nieuw, v: 4 }); Api.opnieuw();
      if (!D || ander || Api.LIVE) { try { D = await Api.ververs(); } catch (x) { if (!D) return mis(x.uitleg ? x.message : 'De gegevens konden niet worden opgehaald. Probeer het zo nog een keer.'); } }
      const oud = (u.rol || '').split(', ').filter(r => ROL_NIVEAU[r] && ROL_NIVEAU[r] <= nieuw), past = rollen(nieuw).filter(r => ROL_NIVEAU[r] === nieuw);
      if (oud.some(r => ROL_NIVEAU[r] === nieuw)) return af(nm, oud.join(', '));
      if (past.length === 1) return af(nm, past[0]);
      f.innerHTML = `<p>Hoi ${esc(nm)}, de code klopt.</p><fieldset><legend>Wat doe je deze week? <small>Meer dan één mag</small></legend><div class="keuzes">${past.concat(rollen(nieuw).filter(r => !past.includes(r) && r !== 'Instructeur')).map(r => `<label class="keus"><input type="checkbox" name="rol" value="${r}"><span>${r}</span></label>`).join('')}</div></fieldset><p class="fouttekst" hidden></p><button class="knop groot" type="submit">Beginnen</button>`;
      f.onsubmit = (e2) => { e2.preventDefault(); const r = new FormData(f).getAll('rol'); if (!r.length) { const x = $('.fouttekst', f); x.textContent = 'Kies minstens één rol.'; x.hidden = false; return; } af(nm, r.join(', ')); };
    };
    if (form && !u.naam) $('[name=naam]', f).focus({ preventScroll: true });
  }

  // ---------- start: boten ----------
  const recent = () => (Api.lees(Api.P + 'recent') || []).map(item).filter(p => p && L.inVloot(p.b));
  const onthoud = (id) => Api.schrijf(Api.P + 'recent', [id].concat((Api.lees(Api.P + 'recent') || []).filter(x => x !== id)).slice(0, 6));
  // 71 en 071 zijn hetzelfde nummer; wat op jouw locatie ligt staat bovenaan
  const kaal = (s) => s.toLowerCase().replace(/^0+(?=.)/, '');
  function zoek(q) {
    const w = q.toLowerCase().split(/\s+/).filter(Boolean); if (!w.length) return [];
    const hier = plek(), nr = kaal(w[w.length - 1]);
    return items(b => { const t = (L.typeNaam(b) + ' ' + b.nummer + ' ' + (b.serienummer || '')).toLowerCase(); return w.every(x => t.includes(x)); })
      .map(p => ({ p, s: (kaal(p.b.nummer) === nr ? 0 : kaal(p.b.nummer).startsWith(nr) ? 1 : 2) * 10 + (p.b.categorie === 'zeil' ? 5 : 0) + (p.b.locatie === hier ? 0 : 2) }))
      .sort((a, b) => a.s - b.s || opNummer(a.p, b.p)).map(x => x.p);
  }
  const rij = (p, extra) => `<a class="rij" href="#/boot/${encodeURIComponent(p.b.id)}">${tagLos(p)}<span class="r-t"><b>${esc(L.typeNaam(p.b))}</b><small>${esc(locNaam(p.b.locatie))}${extra ? ', ' + extra : ''}</small></span><span class="r-s t-${p.status}">${STATUS[p.status]}</span>${ico('rechts')}</a>`;
  function scrStart() {
    const loc = plek();
    if (!loc) {
      app.innerHTML = kop('Materiaaloverzicht', { sub: 'Vinea Zeilscholen', tab: 'boten' }) + `<main><h2 class="vraagkop">Op welke locatie ben je?</h2><div class="plekken">${plekken().map(l => `<button type="button" class="plekgroot" data-doe="plek" data-id="${l.id}" data-naar="#/">${ico('plek')}<span>${esc(l.naam)}</span><small>${meer(items(b => b.locatie === l.id && b.categorie !== 'zeil').length, 'item', 'items')}</small></button>`).join('')}</div></main>`;
      return;
    }
    const hier = items(b => b.locatie === loc && b.categorie !== 'zeil'), tel = (st) => hier.filter(p => p.status === st).length, nc = hier.filter(p => !p.dezeWeek).length;
    const zeil = items(b => b.categorie === 'zeil' && b.locatie === loc), weg = items((b, p) => b.categorie === 'zeil' && p.maker && p.vorigePlek === loc).length, V = L.voorraad(D);
    const mat = V.tel[loc] ? [...groepeer(D.materiaal.artikelen, a => a.categorie)].slice(0, 2).map(([k, as]) => as.reduce((t, a) => t + (V.get(loc, a.id) || 0), 0) + ' ' + klein(k)) : ['Nog niet geteld'];
    const groep = (cats) => { const g = groepeer(hier.filter(p => cats.includes(p.b.categorie)), p => p.b.type); return [...g.keys()].sort(typeSort).map(t => `<section class="trij"><h3>${breek(t)}</h3><div class="tags">${g.get(t).sort(opNummer).map(p => tag(p)).join('')}</div></section>`).join(''); };
    const deel = (titel, cats) => { const h = groep(cats); return h ? `<h2>${titel}</h2><div class="tlijst">${h}</div>` : ''; };
    app.innerHTML = kop('Materiaaloverzicht', { sub: 'Vinea Zeilscholen', tab: 'boten' }) + `<main>
      ${kader() ? '' : '<p class="tip">Scan de QR-code op de boot, of kies hem hier.</p>'}
      ${plekbalk(loc, '#/')}
      <form class="zoek" role="search">${ico('zoek')}<input type="search" name="q" placeholder="Zoek op nummer of type" autocomplete="off" autocapitalize="none" enterkeyhint="search" aria-label="Zoek op nummer of type"></form>
      <div id="gevonden"></div>
      <div id="alles">
      ${kader() ? `<a class="samen" href="#/locatie/${loc}">${ico('overzicht')}<span><b>Overzicht ${esc(locNaam(loc))}</b><small>${nc ? nc + ' deze week nog controleren' : 'Alles is deze week gecontroleerd'}</small></span><em class="pil p-ja">${tel('ja') + tel('let')}</em><em class="pil p-nee">${tel('nee')}</em>${ico('rechts')}</a>` : ''}
      <div class="tweekaart"><a class="samen" href="#/zeilen?loc=${loc}">${ico('zeil')}<span><b>Zeilen</b><small>${zeil.length} hier${weg ? '<br>' + weg + ' bij de zeilmaker' : ''}</small></span></a><a class="samen" href="#/materiaal?loc=${loc}">${ico('vest')}<span><b>Materiaal</b><small>${mat.map(esc).join('<br>')}</small></span></a></div>
      ${hier.length ? legenda(hier) + deel('Zeilboten', ['boot']) + deel('Motorboten en motoren', ['motorboot', 'motor']) + deel('Surf', ['surf']) : '<p class="leeg">Hier liggen nu geen boten.</p>'}
      </div></main>`;
    const inp = $('.zoek input'), uit = $('#gevonden'), al = $('#alles');
    const laatst = recent();
    const doe = () => { const v = inp.value.trim(); al.hidden = !!v; if (!v) { uit.innerHTML = document.activeElement === inp && laatst.length ? `<h2>Laatst bekeken</h2><div class="rijen">${laatst.slice(0, 4).map(p => rij(p)).join('')}</div>` : ''; return; } const r = zoek(v); uit.innerHTML = r.length ? `<div class="rijen">${r.slice(0, 25).map(p => rij(p)).join('')}</div>${r.length > 25 ? `<p class="stil">Nog ${r.length - 25} gevonden. Typ verder om te verfijnen.</p>` : ''}` : `<p class="leeg">Niets gevonden voor "${esc(v)}". Probeer alleen het nummer.</p>`; };
    inp.addEventListener('input', doe); inp.addEventListener('focus', doe); 
    const sluit = () => { if (vinger) setTimeout(sluit, 120); else if (inp.isConnected) doe(); };   // pas als je vinger los is, anders verspringt de lijst
    inp.addEventListener('blur', () => setTimeout(sluit, 200));
    $('.zoek').onsubmit = (e) => { e.preventDefault(); const v = inp.value.trim(), r = zoek(v), hier = r.filter(p => p.b.locatie === loc && p.b.categorie !== 'zeil' && kaal(p.b.nummer) === kaal(v)), een = r.length === 1 ? r[0] : hier.length === 1 ? hier[0] : null; if (een) location.hash = '#/boot/' + encodeURIComponent(een.b.id); else inp.blur(); };
  }

  // ---------- pagina van een boot, motor of zeil ----------
  function meldingKaart(g, b, o) {
    o = o || {}; const m = g.m, x = [];
    if (g.laatste && g.staat !== 'open') x.push(`<p class="erna"><b>${L.STAAT[g.staat]}.</b> ${esc(g.laatste.beschrijving || '')} <small>${wie(g.laatste)}, ${geleden(g.laatste.datum)}</small></p>`);
    if (g.klus.besteld) x.push(`<p class="erna">${ico('pakket')}<b>Onderdeel besteld.</b> ${esc(g.klus.besteld.beschrijving || '')} <small>${wie(g.klus.besteld)}, ${geleden(g.klus.besteld.datum)}</small></p>`);
    if (g.klus.opgepakt) x.push(`<p class="erna">${ico('hand')}<b>${ikBen(g.klus.opgepakt) ? 'Jij hebt dit opgepakt.' : 'Opgepakt door ' + esc(g.klus.opgepakt.naam) + '.'}</b> ${esc(g.klus.opgepakt.beschrijving || '')} <small>${geleden(g.klus.opgepakt.datum)}</small></p>`);
    if (g.klus.teruggegeven) x.push(`<p class="erna">${ico('terug')}Teruggegeven door ${esc(g.klus.teruggegeven.naam)}. ${esc(g.klus.teruggegeven.beschrijving || '')} <small>${geleden(g.klus.teruggegeven.datum)}</small></p>`);
    return `<article class="kaart k-${g.staat}">
      ${o.boot ? `<a class="k-boot" href="#/boot/${encodeURIComponent(b.id)}">${tagLos(item(b.id))}<span><b>${esc(L.typeNaam(b))}</b><small>${esc(locNaam(b.locatie))}</small></span><time>${open(m.datum)}</time></a>` : ''}
      <h3>${esc(m.onderdeel || 'Onderdeel onbekend')} <span>${esc(klein(L.SOORTEN[m.soort] || 'gebrek'))}</span>${o.boot ? '' : `<em class="pil p-${g.staat}">${{ open: 'Open', tijdelijk: 'Tijdelijk opgelost', onderdeel: 'Onderdeel nodig' }[g.staat] || ''}</em>`}</h3>
      ${m.beschrijving ? `<p>${esc(m.beschrijving)}</p>` : ''}
      ${m.foto ? `<button type="button" class="foto" data-doe="foto"><img src="${esc(m.foto)}" alt="Foto bij de melding" loading="lazy"></button>` : ''}
      ${o.boot ? '' : `<p class="wie">${wie(m)}, ${geleden(m.datum)}${m._wacht ? '<span class="wv">, wordt verstuurd</span>' : ''}</p>`}
      ${x.join('')}${o.knoppen || ''}</article>`;
  }
  function gebeurtenis(p, m) {
    const ref = new Map(p.ms.map(x => [x.id, x])), b = p.b;
    let t = '', k = '', i = '';
    const bij = () => (m.refs || []).map(r => ref.get(r) && ref.get(r).onderdeel).filter(Boolean).join(', ');
    if (m.type === 'schade') { t = m.onderdeel + ' ' + klein(L.SOORTEN[m.soort] || 'stuk'); k = 'g-schade'; i = 'let'; }
    else if (m.type === 'reparatie') { t = L.OPLOSSING[m.oplossing] + ': ' + (bij() || m.onderdeel || 'los'); k = m.oplossing === 'definitief' ? 'g-goed' : 'g-tijd'; i = 'sleutel'; }
    else if (m.type === 'controle') { const mis = /niet in orde/i.test(m.beschrijving || ''); t = 'Gecontroleerd'; k = mis ? 'g-tijd' : 'g-goed'; i = 'controle'; }
    else if (m.type === 'verplaatsing') { t = isMaker(m.actie) ? 'Naar ' + makerNaam(m.actie) : isMaker(m.soort) ? 'Terug van ' + makerNaam(m.soort) + ', naar ' + locNaam(m.actie) : 'Van ' + locNaam(m.soort) + ' naar ' + locNaam(m.actie); k = 'g-plek'; i = isMaker(m.actie) ? 'schaar' : 'wissel'; }
    else if (m.type === 'beheer') { t = { toegevoegd: 'Toegevoegd', gewijzigd: 'Gegevens gewijzigd', uit: 'Uit de vloot', terug: 'Terug in de vloot' }[m.soort] || 'Beheer'; k = 'g-plek'; i = 'paspoort'; }
    else { t = ({ besteld: 'Onderdeel besteld: ', opgepakt: 'Klus opgepakt: ', teruggegeven: 'Klus teruggegeven: ' }[m.actie] || 'Klus: ') + bij(); k = 'g-klus'; i = { besteld: 'pakket', opgepakt: 'hand', teruggegeven: 'terug' }[m.actie] || 'sleutel'; }
    const mag = !['beheer'].includes(m.type) && ((ikBen(m) && dagenGeleden(m.datum) <= 2) || (klus() && dagenGeleden(m.datum) <= 14));
    return `<li class="gb ${k}${m._wacht ? ' wacht' : ''}">${ico(i)}<div><b>${esc(t)}</b>${m.beschrijving ? `<p>${esc(m.beschrijving)}</p>` : ''}${m.foto ? `<button type="button" class="foto" data-doe="foto"><img src="${esc(m.foto)}" alt="Foto" loading="lazy"></button>` : ''}
      <small>${wie(m)}, ${dag(m.datum)}${m.inzetbaar ? (m.inzetbaar === 'ja' ? ', inzetbaar' : ', niet inzetbaar') : ''}${klus() && L.getal(m.kosten) ? ', ' + euro(L.getal(m.kosten)) : ''}${m._wacht ? '<span class="wv">, wordt verstuurd</span>' : ''}</small>${mag ? `<button type="button" class="link klein" data-doe="intrek" data-id="${esc(m.id)}" data-boot="${esc(b.id)}">Klopt niet, intrekken</button>` : ''}</div></li>`;
  }
  function geschiedenis(p, alles) {
    const ms = p.ms.slice().reverse(), toon = alles ? ms : ms.slice(0, 6), g = groepeer(toon, wk);
    const w = [...g.keys()].sort((a, b) => L.weekSleutel(a, D.weken) < L.weekSleutel(b, D.weken) ? 1 : -1);
    return (w.map(k => `<h3 class="week">${esc(k)}</h3><ul class="tijdlijn">${g.get(k).map(m => gebeurtenis(p, m)).join('')}</ul>`).join('') || '<p class="leeg">Nog niets gemeld.</p>') + (ms.length > toon.length ? `<button type="button" class="knop licht" data-doe="alles" data-id="${esc(p.b.id)}">Hele geschiedenis tonen (${ms.length})</button>` : '');
  }
  function scrItem(id) {
    const p = item(id);
    if (!p) { app.innerHTML = kop('Niet gevonden', { terug: '#/', tab: 'boten' }) + `<main><p>Deze code hoort niet bij een boot of zeil dat in de lijst staat.</p><p class="stil">Code: ${esc(id)}</p><a class="knop" href="#/">Zoek de boot op nummer</a></main>`; return; }
    const b = p.b, z = b.categorie === 'zeil', url = '#/boot/' + encodeURIComponent(id), uit = !L.inVloot(b);
    zetPlek(b.locatie); if (!uit) onthoud(id);
    const reden = p.status === 'nee' || p.status === 'let' ? p.open.slice().reverse()[0] : null;
    const verder = p.open.length > 1 ? ` en nog ${p.open.length - 1}` : '';
    const thuis = thuisVan(p);
    const zeilActies = z && kader() && !uit ? (p.maker
      ? `<div class="verzet"><button type="button" class="knop groot" data-doe="zeilterug" data-id="${esc(id)}" data-naar="${thuis}">${ico('goed')}Weer inzetbaar op ${esc(locNaam(thuis))}</button><div class="knoppen">${plekken().filter(l => l.id !== thuis).map(l => `<button type="button" class="knop licht" data-doe="zeilterug" data-id="${esc(id)}" data-naar="${l.id}">Terug op ${esc(l.naam)}</button>`).join('')}${makers(thuis).filter(l => l.id !== b.locatie).map(l => `<button type="button" class="knop paars licht" data-doe="zeilnaar" data-id="${esc(id)}" data-naar="${l.id}">${ico('schaar')}Naar ${esc(makerNaam(l.id))}</button>`).join('')}</div></div>`
      : `<div class="verzet"><h2>Dit zeil gaat naar</h2><div class="knoppen">${plekken().filter(l => l.id !== b.locatie).map(l => `<button type="button" class="knop licht" data-doe="zeilnaar" data-id="${esc(id)}" data-naar="${l.id}">${esc(l.naam)}</button>`).join('')}${makers(b.locatie).map(l => `<button type="button" class="knop paars${l.ver ? ' licht' : ''}" data-doe="zeilnaar" data-id="${esc(id)}" data-naar="${l.id}">${ico('schaar')}${esc(l.naam)}</button>`).join('')}</div></div>`) : '';
    app.innerHTML = kop(L.typeNaam(b) + ' · ' + b.nummer, { terug: z ? '#/zeilen' : '#/', sub: locNaam(b.locatie), tab: 'boten' }) + `<main class="itempag">
      <section class="bord b-${uit ? 'onb' : p.status}">
        <div class="b-t"><p class="b-s">${ico(uit ? 'archief' : STATICO[p.status])}${uit ? 'Uit de vloot' : esc(statusTekst(p))}</p>
        <p>${reden ? `${esc(reden.m.onderdeel)} ${esc(klein(L.SOORTEN[reden.m.soort] || 'stuk'))}${verder}` : p.status === 'maker' ? (p.verplaatst ? 'Sinds ' + dag(p.verplaatst.datum) : '') : p.oordeel ? '' : 'Er is nog niets gemeld of gecontroleerd.'}</p>
        <small>${p.oordeel ? wie(p.oordeel) + ', ' + geleden(p.oordeel.datum) : ''}${z || uit ? '' : (p.oordeel ? '. ' : '') + (p.dezeWeek ? 'Deze week gecontroleerd.' : 'Deze week nog niet gecontroleerd.')}</small></div></section>
      ${uit ? '' : `<div class="hoofdacties"><a class="knop groot" href="${url}/schade">${ico('let')}Schade melden</a><a class="knop groot donker" href="${url}/reparatie">${ico('sleutel')}Reparatie melden</a><a class="knop groot licht" href="${url}/controle">${ico('controle')}${z ? 'Controle' : 'Bootcontrole'}</a></div>`}
      ${zeilActies}
      <div class="kolommen"><section><h2>Open meldingen${p.open.length ? ` <small>${p.open.length}</small>` : ''}</h2>
      ${p.open.length ? p.open.slice().reverse().map(g => meldingKaart(g, b, { knoppen: `<div class="k-knoppen"><a class="knop mini licht" href="${url}/reparatie?ref=${encodeURIComponent(g.m.id)}">${ico('vink')}Gemaakt</a>${klus() && !g.klus.opgepakt ? `<button type="button" class="knop mini licht" data-doe="klus" data-actie="opgepakt" data-ref="${esc(g.m.id)}" data-boot="${esc(b.id)}">${ico('hand')}Ik pak dit op</button>` : ''}</div>` })).join('') : '<p class="leeg">Geen open meldingen.</p>'}
      ${klus() ? `<h2>Meer</h2><div class="knoppen"><a class="knop licht" href="${url}/paspoort">${ico('paspoort')}Paspoort en kosten</a>${z || uit ? '' : `<a class="knop licht" href="#/verplaatsen?boot=${encodeURIComponent(id)}">${ico('wissel')}Naar andere locatie</a>`}${beheer() ? `<a class="knop licht" href="${url}/wijzigen">${ico('potlood')}Gegevens wijzigen</a><a class="knop licht" href="#/stickers?id=${encodeURIComponent(id)}">${ico('qr')}QR-sticker</a>` : ''}</div>` : ''}</section>
      <section><h2>Geschiedenis</h2><div id="gesch">${geschiedenis(p)}</div></section></div></main>`;
  }

  // ---------- formulieren: schade, gemaakt, controle ----------
  const jaNee = (b, def) => `<fieldset class="inzet"><legend>Is ${lid(b)} nu inzetbaar?</legend><div class="janee"><label class="keus ja"><input type="radio" name="inzetbaar" value="ja"${def === 'ja' ? ' checked' : ''}><span>${ico('goed')}Ja</span></label><label class="keus nee"><input type="radio" name="inzetbaar" value="nee"${def === 'nee' ? ' checked' : ''}><span>${ico('fout')}Nee</span></label></div></fieldset>`;
  const fotoVeld = () => `<div class="fotoveld"><label class="knop licht">${ico('camera')}<span>Foto maken of kiezen</span><input type="file" accept="image/*"></label><div class="fprev"></div></div>`;
  function weekVeld() {
    const nu = D.weekNu, uit = [nu], v = L.ymd(new Date());
    D.weken.filter(w => w.van <= v).forEach(w => { if (!uit.includes(w.label)) uit.push(w.label); });
    for (let i = 1; i <= 12; i++) { const d = new Date(); d.setDate(d.getDate() - 7 * i); const l = L.weekLabel(d, D.weken); if (!uit.includes(l)) uit.push(l); }
    uit.sort((a, b) => L.weekSleutel(a, D.weken) < L.weekSleutel(b, D.weken) ? 1 : -1);
    return `<details class="eerder"><summary>Was het in een eerdere week?</summary><label class="veld"><span>Week</span><select name="week">${uit.map(w => `<option${w === nu ? ' selected' : ''}>${esc(w)}</option>`).join('')}</select></label></details>`;
  }
  const doorWie = () => { const w = wieIk(); return `<p class="stil">Je meldt dit als ${esc(w.naam)}${w.rol ? ' (' + esc(w.rol) + ')' : ''}. <a href="#/ik?terug=${encodeURIComponent(location.hash)}">Wijzig</a></p>`; };
  // Onderdelen op volgorde: wat bij dit type het vaakst stukgaat staat vooraan
  function onderdelenVan(b) {
    const z = b.categorie === 'zeil', lijst = (D.onderdelen[z ? 'Zeil' : b.type] || (b.categorie === 'motor' ? D.onderdelen.Buitenboordmotor : null) || []).slice();
    const check = L.typeInfo(D, b).checklist || []; check.forEach(c => { if (!lijst.includes(c)) lijst.push(c); });
    const n = {}; D.per.forEach(p => { if (z ? p.b.categorie === 'zeil' : p.b.type === b.type && p.b.categorie !== 'zeil') p.gebreken.forEach(g => { n[g.m.onderdeel] = (n[g.m.onderdeel] || 0) + 1; }); });
    const s = (o) => (n[o] || 0) * 10 + (check.includes(o) ? 5 : 0);
    return lijst.map((o, i) => [o, i]).sort((a, c) => s(c[0]) - s(a[0]) || a[1] - c[1]).map(x => x[0]);
  }
  function onderdeelKeuze(b, nm) {
    const l = onderdelenVan(b), top = l.slice(0, 8), rest = l.slice(8);
    const k = (o) => `<label class="keus"><input type="radio" name="${nm}" value="${esc(o)}"><span>${esc(o)}</span></label>`;
    return `<div class="keuzes ond">${top.map(k).join('')}${rest.length ? `<button type="button" class="keus-meer" data-meer>Meer onderdelen</button><div class="rest" hidden>${rest.map(k).join('')}</div>` : ''}<label class="keus"><input type="radio" name="${nm}" value="__anders"><span>Iets anders</span></label></div>
      <label class="veld anders" hidden><span>Welk onderdeel?</span><input name="${nm}_anders" maxlength="60" placeholder="Bijvoorbeeld: klemmetje voorlandvast"></label>`;
  }
  const soortKeuze = (nm) => `<div class="drie">${Object.keys(L.SOORTEN).map((k, i) => `<label class="keus"><input type="radio" name="${nm}" value="${k}"${i ? '' : ' checked'}><span>${L.SOORTEN[k]}</span></label>`).join('')}</div>`;
  function bindVorm(f) {
    f.addEventListener('click', (e) => { const x = e.target.closest('[data-meer]'); if (x) { x.nextElementSibling.hidden = false; x.remove(); } });
    f.addEventListener('change', async (e) => {
      const t = e.target;
      if (t.type === 'radio' && t.closest('.ond')) { const a = t.closest('.ond').nextElementSibling; a.hidden = t.value !== '__anders'; if (!a.hidden) $('input', a).focus(); }
      if (t.type === 'file' && t.files[0]) {
        const v = t.closest('.fotoveld'), pr = $('.fprev', v); pr.textContent = 'Foto verkleinen…';
        v._foto = await verklein(t.files[0], 1100, 0.62);
        pr.innerHTML = v._foto ? `<img src="${v._foto}" alt="Gekozen foto"><button type="button" class="link" data-fotoweg>Weghalen</button>` : 'Deze foto kan niet worden geopend.';
        $('label span', v).textContent = 'Andere foto';
      }
    });
    f.addEventListener('click', (e) => { if (!e.target.closest('[data-fotoweg]')) return; const v = e.target.closest('.fotoveld'); v._foto = ''; $('.fprev', v).innerHTML = ''; $('input', v).value = ''; $('label span', v).textContent = 'Foto maken of kiezen'; });
  }
  const leesOnderdeel = (el, nm) => { const r = $(`input[name="${nm}"]:checked`, el); if (!r) return ''; return r.value === '__anders' ? $(`input[name="${nm}_anders"]`, el).value.trim() : r.value; };
  const foutmelder = (f) => (tekst, el) => { const e = $('.fouttekst', f); e.textContent = tekst; e.hidden = false; $$('.mis', f).forEach(x => x.classList.remove('mis')); if (el) { el.classList.add('mis'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } };
  const onderbalk = (t) => `<div class="onderbalk"><p class="fouttekst" hidden></p><button class="knop groot" type="submit">${t}</button></div>`;
  const magMelden = () => { if (user()) return true; location.hash = '#/ik?terug=' + encodeURIComponent(location.hash); return false; };
  const ZEILDEEL = /^(Grootzeil|Fok|Gennaker|Zeil)$/;

  function scrSchade(id) {
    const p = item(id); if (!p || !magMelden()) return p ? 0 : scrItem(id);
    const b = p.b, url = '#/boot/' + encodeURIComponent(id);
    app.innerHTML = kop('Schade melden', { terug: url, sub: naam(b), tabs: false }) + `<main class="smal"><form class="vorm" novalidate>
      <fieldset id="f-ond"><legend>Wat is er stuk?</legend>${onderdeelKeuze(b, 'ond')}</fieldset>
      <div id="welkzeil"></div>
      <fieldset><legend>Wat is ermee?</legend>${soortKeuze('soort')}</fieldset>
      ${jaNee(b, '')}
      <label class="veld"><span>Toelichting</span><textarea name="wat" rows="2" maxlength="1500" placeholder="Bijvoorbeeld: doorgesleten bij het blok"></textarea><small>Een zin of een foto helpt de kluscommissie om meteen het goede mee te nemen.</small></label>
      ${fotoVeld()}${weekVeld()}${doorWie()}${onderbalk('Schade melden')}</form></main>`;
    const f = $('form'), mis = foutmelder(f); bindVorm(f);
    let doel = b;   // het zeil met een nummer, als dat gekozen is
    f.addEventListener('change', (e) => {
      if (e.target.name === 'ond' && b.categorie !== 'zeil') {
        const o = e.target.value, w = $('#welkzeil'); doel = b; w.innerHTML = ''; zetVraag();
        const zs = ZEILDEEL.test(o) ? items(x => x.categorie === 'zeil' && x.type === b.type && x.soort === o && x.locatie === b.locatie).sort(opNummer) : [];
        if (zs.length) w.innerHTML = `<fieldset><legend>Welk nummer staat er op het zeil?</legend><div class="keuzes">${zs.map(x => `<label class="keus nr"><input type="radio" name="zeilnr" value="${esc(x.b.id)}"><span>${esc(x.b.nummer)}</span></label>`).join('')}<label class="keus"><input type="radio" name="zeilnr" value=""><span>Weet ik niet</span></label></div></fieldset><fieldset id="zeildeel" hidden><legend>Wat aan het zeil?</legend><div class="keuzes">${(D.onderdelen.Zeil || ['Doek']).slice(0, 6).map((o, i) => `<label class="keus"><input type="radio" name="zeildeel" value="${esc(o)}"${i ? '' : ' checked'}><span>${esc(o)}</span></label>`).join('')}</div></fieldset>`;
      }
      if (e.target.name === 'zeilnr') { doel = e.target.value ? item(e.target.value).b : b; $('#zeildeel').hidden = !e.target.value; zetVraag(); }
    });
    const zetVraag = () => { $('.inzet', f).outerHTML = jaNee(doel, ''); };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(f), ond = leesOnderdeel(f, 'ond');
      if (!ond) return mis('Kies wat er stuk is.', $('#f-ond'));
      if (!fd.get('inzetbaar')) return mis('Geef aan of ' + lid(doel) + ' nog inzetbaar is.', $('.inzet', f));
      const r = await sla([{ bootId: doel.id, type: 'schade', week: fd.get('week'), soort: fd.get('soort'), onderdeel: doel === b ? ond : fd.get('zeildeel') || 'Doek', beschrijving: (fd.get('wat') || '').trim(), inzetbaar: fd.get('inzetbaar'), foto: $('.fotoveld', f)._foto || '' }]);
      ga(url); toast(doel === b ? 'Schade gemeld' : 'Gemeld bij ' + klein(naam(doel)), { ongedaan: () => ongedaan(r) });
    };
  }

  function scrReparatie(id, q) {
    const p = item(id); if (!p || !magMelden()) return p ? 0 : scrItem(id);
    const b = p.b, url = '#/boot/' + encodeURIComponent(id), pre = (q.get('ref') || '').split(',').filter(Boolean), terug = q.get('van') === 'klussen' ? stapel.slice().reverse().find(h => /^#\/klussen/.test(h)) || '#/klussen' : url;
    const op = p.open.slice().reverse(), aan = (g) => pre.length ? pre.includes(g.m.id) : op.length === 1;
    app.innerHTML = kop('Reparatie melden', { terug, sub: naam(b), tabs: false }) + `<main class="smal"><form class="vorm" novalidate>
      <fieldset id="f-ref"><legend>Wat heb je gemaakt?</legend>${op.map(g => `<label class="vinkrij"><input type="checkbox" name="refs" value="${esc(g.m.id)}"${aan(g) ? ' checked' : ''}><span><b>${esc(g.m.onderdeel)} ${esc(klein(L.SOORTEN[g.m.soort] || ''))}</b>${g.m.beschrijving ? `<small>${esc(g.m.beschrijving)}</small>` : ''}${g.staat !== 'open' ? `<em class="t-${g.staat}">${L.STAAT[g.staat]}</em>` : ''}</span></label>`).join('')}
        <label class="vinkrij"><input type="checkbox" name="los" value="1"${op.length ? '' : ' checked'}><span><b>Iets dat nog niet gemeld was</b></span></label></fieldset>
      <fieldset id="f-los"${op.length ? ' hidden' : ''}><legend>Welk onderdeel?</legend>${onderdeelKeuze(b, 'ond')}</fieldset>
      <fieldset><legend>Hoe is het nu?</legend><div class="keuzes op3"><label class="keus"><input type="radio" name="opl" value="definitief" checked><span>Helemaal gemaakt</span></label><label class="keus"><input type="radio" name="opl" value="tijdelijk"><span>Tijdelijk opgelost</span></label><label class="keus"><input type="radio" name="opl" value="onderdeel"><span>Lukt niet, onderdeel nodig</span></label></div></fieldset>
      ${jaNee(b, '')}
      <label class="veld"><span id="t-wat">Wat heb je gedaan?</span><textarea name="wat" rows="2" maxlength="1500" placeholder="Bijvoorbeeld: nieuwe schoot erop"></textarea></label>
      ${klus() ? `<label class="veld kort"><span>Kosten <small>als je ze weet</small></span><span class="metteken">€<input name="kosten" inputmode="decimal" autocomplete="off" placeholder="0"></span></label>` : ''}
      ${fotoVeld()}${weekVeld()}${doorWie()}${onderbalk('Opslaan')}</form></main>`;
    const f = $('form'), mis = foutmelder(f); bindVorm(f);
    f.addEventListener('change', (e) => {
      if (e.target.name === 'los') $('#f-los').hidden = !e.target.checked;
      if (e.target.name === 'opl') { const o = e.target.value; $('#t-wat').textContent = o === 'onderdeel' ? 'Welk onderdeel is er nodig?' : o === 'tijdelijk' ? 'Wat heb je gedaan, en wat moet er nog?' : 'Wat heb je gedaan?'; $('[name=wat]', f).placeholder = o === 'onderdeel' ? 'Bijvoorbeeld: nieuwe hangbanden, 2 stuks' : o === 'tijdelijk' ? 'Bijvoorbeeld: met tape vastgezet, nieuw roerblad nodig' : 'Bijvoorbeeld: nieuwe schoot erop'; }
    });
    f.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(f), refs = fd.getAll('refs'), los = fd.get('los'), opl = fd.get('opl'), wat = (fd.get('wat') || '').trim();
      if (!refs.length && !los) return mis('Vink aan wat je hebt gemaakt.', $('#f-ref'));
      const ond = los ? leesOnderdeel(f, 'ond') : '';
      if (los && !ond) return mis('Kies welk onderdeel het was.', $('#f-los'));
      if (opl === 'onderdeel' && !wat) return mis('Schrijf op welk onderdeel er nodig is, dan kan het besteld worden.', $('[name=wat]', f).closest('.veld'));
      if (!fd.get('inzetbaar')) return mis('Geef aan of ' + lid(b) + ' nu inzetbaar is.', $('.inzet', f));
      const basis = { bootId: id, week: fd.get('week'), inzetbaar: fd.get('inzetbaar') }, l = [], r2 = refs.slice();
      // Iets dat niet gemeld was maar ook niet klaar is, moet wel op de klussenlijst komen: dan ook een schademelding maken
      if (los && opl !== 'definitief') { const s = { id: Api.uid('m'), bootId: id, week: fd.get('week'), type: 'schade', soort: 'kapot', onderdeel: ond, beschrijving: wat, inzetbaar: fd.get('inzetbaar') }; l.push(s); r2.push(s.id); }
      l.push(Object.assign({}, basis, { type: 'reparatie', refs: r2, oplossing: opl, onderdeel: los && opl === 'definitief' ? ond : '', beschrijving: wat, foto: $('.fotoveld', f)._foto || '', kosten: fd.get('kosten') ? L.getal(fd.get('kosten')) : '' }));
      const r = await sla(l);
      ga(terug); toast({ definitief: 'Mooi, gemaakt', tijdelijk: 'Opgeslagen als tijdelijk opgelost', onderdeel: 'Staat op de bestellijst' }[opl], { ongedaan: () => ongedaan(r) });
    };
  }

  function scrControle(id) {
    const p = item(id); if (!p || !magMelden()) return p ? 0 : scrItem(id);
    const b = p.b, url = '#/boot/' + encodeURIComponent(id), z = b.categorie === 'zeil', op = p.open.slice().reverse();
    let punten = L.typeInfo(D, b).checklist || []; if (z) punten = D.types.find(t => t.type === 'Zeil') ? D.types.find(t => t.type === 'Zeil').checklist : []; if (!punten.length) punten = onderdelenVan(b).slice(0, 6);
    let nr = 0;
    const blok = (punt) => { const n = ++nr; return `<div class="sm" data-n="${n}" data-punt="${esc(punt)}">${punt ? '' : `<div class="sm-ond">${onderdeelKeuze(b, 'o' + n)}</div>`}${soortKeuze('s' + n)}<label class="veld"><span>Toelichting</span><textarea rows="2" placeholder="Wat is er mis?"></textarea></label>${fotoVeld()}<button type="button" class="link klein" data-smweg>${punt ? 'Toch in orde' : 'Weghalen'}</button></div>`; };
    app.innerHTML = kop(z ? 'Controle' : 'Bootcontrole', { terug: url, sub: naam(b), tabs: false }) + `<main class="smal"><form class="vorm" novalidate>
      ${op.length ? `<fieldset><legend>Al gemeld. Is het nog zo?</legend>${op.map(g => `<div class="algemeld"><p><b>${esc(g.m.onderdeel)} ${esc(klein(L.SOORTEN[g.m.soort] || ''))}</b> ${esc(g.m.beschrijving)}</p><div class="twee"><label class="keus"><input type="radio" name="g-${esc(g.m.id)}" value="nog" checked><span>Nog steeds zo</span></label><label class="keus"><input type="radio" name="g-${esc(g.m.id)}" value="weg"><span>Is gemaakt</span></label></div></div>`).join('')}</fieldset>` : ''}
      <fieldset><legend>Loop langs en tik aan wat niet in orde is</legend><div class="punten">${punten.map(x => `<div class="punt"><button type="button" class="puntknop" aria-pressed="false" data-punt="${esc(x)}">${ico('goed', 'pg')}${ico('fout', 'pf')}<span>${esc(x)}</span><small>in orde</small></button><div class="sms"></div></div>`).join('')}</div>
      <div id="extra"></div><button type="button" class="knop licht" data-extra>${ico('plus')}Iets anders is niet in orde</button></fieldset>
      ${jaNee(b, 'ja')}${weekVeld()}${doorWie()}${onderbalk('Alles in orde')}</form></main>`;
    const f = $('form'), mis = foutmelder(f), bt = $('.onderbalk button', f); bindVorm(f);
    let zelf = false;
    const bij = () => {
      const n = $$('.sm', f).length, w = $$('input[value=weg]:checked', f).length;
      bt.textContent = n ? meer(n, 'schade melden', 'schades melden') : w ? 'Opslaan' : 'Alles in orde';
      if (!zelf) $$('[name=inzetbaar]', f).forEach(r => { r.checked = r.value === 'ja' && !n; });
    };
    f.addEventListener('change', (e) => { if (e.target.name === 'inzetbaar') zelf = true; else bij(); });
    f.addEventListener('click', (e) => {
      const k = e.target.closest('.puntknop'), x = e.target.closest('[data-extra]'), w = e.target.closest('[data-smweg]');
      if (k) { const aan = k.getAttribute('aria-pressed') !== 'true', s = k.nextElementSibling; k.setAttribute('aria-pressed', aan); $('small', k).textContent = aan ? 'niet in orde' : 'in orde'; s.innerHTML = aan ? blok(k.dataset.punt) + `<button type="button" class="link klein" data-nogeen>Nog iets mis met ${esc(klein(k.dataset.punt))}</button>` : ''; bij(); }
      if (e.target.closest('[data-nogeen]')) { e.target.closest('[data-nogeen]').insertAdjacentHTML('beforebegin', blok(e.target.closest('.punt').querySelector('.puntknop').dataset.punt)); bij(); }
      if (x) { $('#extra').insertAdjacentHTML('beforeend', blok('')); bij(); }
      if (w) { const s = w.closest('.sm'), pt = s.closest('.punt'); s.remove(); if (pt && !$('.sm', pt)) $('.puntknop', pt).click(); bij(); }
    });
    f.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(f), inz = fd.get('inzetbaar'), week = fd.get('week'), sch = [];
      for (const s of $$('.sm', f)) {
        const n = s.dataset.n, ond = s.dataset.punt || leesOnderdeel(s, 'o' + n);
        if (!ond) return mis('Kies welk onderdeel niet in orde is.', s);
        sch.push({ bootId: id, week, type: 'schade', soort: $(`input[name=s${n}]:checked`, s).value, onderdeel: ond, beschrijving: $('textarea', s).value.trim(), inzetbaar: inz, foto: $('.fotoveld', s)._foto || '' });
      }
      if (!inz) return mis('Geef aan of ' + lid(b) + ' nu inzetbaar is.', $('.inzet', f));
      const weg = op.filter(g => fd.get('g-' + g.m.id) === 'weg');
      const tel = {}; sch.forEach(s => { tel[s.onderdeel] = (tel[s.onderdeel] || 0) + 1; });
      const nok = Object.keys(tel).map(k => tel[k] > 1 ? k + ' (' + tel[k] + '×)' : k);
      const tekst = (nok.length ? 'Niet in orde: ' + nok.join(', ') : 'Alles in orde') + (weg.length ? '. Opgelost: ' + weg.map(g => g.m.onderdeel).join(', ') : '');
      const r = await sla(weg.map(g => ({ bootId: id, week, type: 'reparatie', refs: [g.m.id], oplossing: 'definitief', beschrijving: 'Bij de controle bleek dit in orde.', inzetbaar: inz })).concat(sch, [{ bootId: id, week, type: 'controle', soort: 'bootcontrole', beschrijving: tekst, inzetbaar: inz }]));
      const van = Api.lees(Api.P + 'ronde'); // vanuit het overzicht: door naar de volgende boot
      ga(van ? '#/locatie/' + van : url); toast(sch.length ? 'Controle en ' + meer(sch.length, 'schade', 'schades') + ' opgeslagen' : naam(b) + ' gecontroleerd', { ongedaan: () => ongedaan(r) });
    };
  }

  // ---------- materiaal: zeilen ----------
  const segment = (l, aan) => `<div class="segment">${l.map(x => `<a href="${x[1]}"${x[0] === aan ? ' class="aan" aria-current="page"' : ''}>${x[2]}</a>`).join('')}</div>`;
  let keuze = null;   // aangevinkte zeilen (null = niet aan het kiezen)
  function scrZeilen(q) {
    const maker = isMaker(q.get('loc') || ''), loc = maker ? L.ZEILMAKER : (plekken().some(l => l.id === q.get('loc')) ? q.get('loc') : plek() || plekken()[0].id);
    if (q.get('loc')) zetPlek(loc);
    if (keuze && keuze.loc && keuze.loc !== loc) { keuze = null; document.body.classList.remove('kiest'); }   // keuze geldt voor één locatie
    if (keuze) keuze.loc = loc;
    const ligt = (l) => items((b, p) => b.categorie === 'zeil' && (l === L.ZEILMAKER ? p.maker : b.locatie === l)), hier = ligt(loc);
    const g = groepeer(hier, p => p.b.type), stuk = hier.filter(p => p.status === 'nee').length, met = hier.filter(p => p.status === 'let').length;
    const vandaan = maker ? null : items((b, p) => b.categorie === 'zeil' && p.maker && p.vorigePlek === loc);
    const plaat = (p) => keuze ? `<button type="button" class="tag s-${p.status}${keuze.has(p.b.id) ? ' gekozen' : ''}" aria-pressed="${keuze.has(p.b.id)}" data-doe="kieszeil" data-id="${esc(p.b.id)}">${esc(p.b.nummer)}</button>` : `<button type="button" class="tag s-${p.status}" data-doe="zeil" data-id="${esc(p.b.id)}" aria-label="${esc(naam(p.b))}, ${klein(STATUS[p.status])}">${esc(p.b.nummer)}</button>`;
    app.innerHTML = kop('Zeilen', { terug: maker ? '#/zeilen' : '#/', sub: maker ? 'Bij de zeilmaker' : locNaam(loc), tab: 'boten' }) + `<main>${maker ? '' : plekbalk(loc, '#/zeilen?loc=')}
      ${maker ? '' : `<a class="samen smal" href="#/zeilen?loc=${L.ZEILMAKER}">${ico('schaar')}<span><b>${ligt(L.ZEILMAKER).length} bij de zeilmaker</b>${vandaan.length ? `<small>waarvan ${vandaan.length} van ${esc(locNaam(loc))}</small>` : ''}</span>${ico('rechts')}</a>`}
      <div class="kopregel"><p>${maker ? meer(hier.length, 'zeil', 'zeilen') + ' bij de zeilmaker' : `${meer(hier.length, 'zeil', 'zeilen')} hier${stuk ? `, <b class="rood">${stuk} niet inzetbaar</b>` : ''}${met ? `, ${met} met een gebrek` : ''}`}</p>${kader() && hier.length ? `<button type="button" class="knop mini licht" data-doe="kiesaan">${keuze ? 'Klaar' : 'Meer tegelijk'}</button>` : ''}</div>
      ${maker ? makers(plek()).map(k => { const l = hier.filter(p => p.b.locatie === k.id); return `<h2>${esc(k.naam)} <small>${l.length}</small></h2>${l.length ? `<div class="rijen">${l.sort((a, b) => a.verplaatst && b.verplaatst && a.verplaatst.datum < b.verplaatst.datum ? -1 : 1).map(p => { const t = thuisVan(p); return `<div class="rij maker">${keuze ? plaat(p) : tagLos(p)}<a class="r-t" href="#/boot/${encodeURIComponent(p.b.id)}"><b>${esc(L.typeNaam(p.b))}</b><small>Van ${esc(locNaam(t))}${p.verplaatst ? ', ' + open(p.verplaatst.datum) + ' weg' : ''}${p.open.length ? '. ' + esc(p.open.map(x => x.m.onderdeel + ' ' + klein(L.SOORTEN[x.m.soort])).join(', ')) : ''}</small></a>${kader() && !keuze ? `<button type="button" class="knop mini licht" data-doe="zeilterug" data-id="${esc(p.b.id)}" data-naar="${t}">${ico('goed')}Weer inzetbaar op ${esc(locNaam(t))}</button>` : ''}</div>`; }).join('')}</div>` : '<p class="leeg">Hier zijn nu geen zeilen.</p>'}`; }).join('')
        : hier.length ? legenda(hier) + `<div class="soorten">${[...g.keys()].sort(typeSort).map(t => { const s = groepeer(g.get(t), p => p.b.soort); return `<section class="soort zeil"><h3>${esc(t)}</h3>${[...s.keys()].map(k => `<div class="zrij"><span>${esc(k)}</span><div class="tags">${s.get(k).sort(opNummer).map(plaat).join('')}</div></div>`).join('')}</section>`; }).join('')}</div>` : `<p class="leeg">Op ${esc(locNaam(loc))} liggen nu geen zeilen.</p>`}
      ${keuze ? `<div class="kiesbalk"><p>${keuze.size ? meer(keuze.size, 'zeil', 'zeilen') + ' gekozen. Waar gaan ze heen?' : 'Tik de zeilen aan die je wilt verplaatsen.'}</p>${keuze.size ? `<div class="knoppen">${plekken().filter(l => l.id !== loc).map(l => `<button type="button" class="knop mini" data-doe="keuzenaar" data-naar="${l.id}">${maker ? 'Terug op ' : ''}${esc(l.naam)}</button>`).join('')}${maker ? '' : makers(loc).map(l => `<button type="button" class="knop mini paars${l.ver ? ' licht' : ''}" data-doe="keuzenaar" data-naar="${l.id}">${esc(l.naam)}</button>`).join('')}</div>` : ''}</div>` : ''}
    </main>`;
  }
  function zeilVenster(id) {
    const p = item(id), b = p.b, laatste = p.open[p.open.length - 1];
    venster(`${vKop(esc(naam(b)), `<span class="t-${p.status}">${ico(STATICO[p.status])}${esc(statusTekst(p))}</span>${laatste ? `<br>${esc(laatste.m.onderdeel)} ${esc(klein(L.SOORTEN[laatste.m.soort]))}. ${esc(laatste.m.beschrijving)}` : ''}`)}
      ${kader() ? `<h3>Dit zeil gaat naar</h3><div class="knoppen">${plekken().filter(l => l.id !== b.locatie).map(l => `<button type="button" class="knop licht" data-doe="zeilnaar" data-id="${esc(id)}" data-naar="${l.id}" data-dicht>${esc(l.naam)}</button>`).join('')}${makers(b.locatie).map(l => `<button type="button" class="knop paars${l.ver ? ' licht' : ''}" data-doe="zeilnaar" data-id="${esc(id)}" data-naar="${l.id}" data-dicht>${ico('schaar')}${esc(l.naam)}</button>`).join('')}</div>` : ''}
      <h3>Of</h3><div class="knoppen"><a class="knop licht" href="#/boot/${encodeURIComponent(id)}/schade" data-dicht>${ico('let')}Schade melden</a>${p.open.length ? `<a class="knop licht" href="#/boot/${encodeURIComponent(id)}/reparatie" data-dicht>${ico('sleutel')}Reparatie melden</a>` : ''}<a class="knop licht" href="#/boot/${encodeURIComponent(id)}" data-dicht>${ico('geschiedenis')}Alles over dit zeil</a></div>`);
  }
  // Zeilen verplaatsen. Terug van de zeilmaker = gemaakt en weer inzetbaar; de open meldingen gaan dan dicht.
  async function zeilenNaar(ids, naar) {
    const l = [];
    ids.forEach(id => {
      const p = item(id), van = p.b.locatie, terug = isMaker(van) && !isMaker(naar);
      if (terug && p.open.length) l.push({ bootId: id, type: 'reparatie', refs: p.open.map(g => g.m.id), oplossing: 'definitief', beschrijving: 'Terug van ' + makerNaam(van) + '.', inzetbaar: 'ja' });
      l.push({ bootId: id, type: 'verplaatsing', soort: van, actie: naar, inzetbaar: isMaker(naar) ? 'nee' : terug ? 'ja' : '' });
    });
    const r = await sla(l); keuze = null; teken(true);
    const wat = ids.length === 1 ? L.typeNaam(item(ids[0]).b) + ' ' + item(ids[0]).b.nummer : ids.length + ' zeilen';
    toast(isMaker(naar) ? wat + (ids.length === 1 ? ' is' : ' zijn') + ' bij ' + makerNaam(naar) : wat + (ids.length === 1 ? ' ligt' : ' liggen') + ' nu op ' + locNaam(naar), { ongedaan: () => ongedaan(r) });
  }

  // ---------- materiaal: vesten, pakken, helmen, ankers ----------
  const art = (id) => D.materiaal.artikelen.find(a => a.id === id) || { id, categorie: '', maat: id };
  const artNaam = (id) => { const a = art(id); return a.categorie ? a.categorie + ' ' + a.maat : id; };
  const minimum = (l, a) => { const m = D.materiaal.minimum.find(x => x.locatie === l && x.artikel === a); return m ? m.minimum : 0; };
  const MAT = { telling: 'Geteld', uit: 'Uit gebruik', terug: 'Terug in gebruik', erbij: 'Aangeschaft', verplaatst: 'Verplaatst' };
  function scrMateriaal(q) {
    const loc = plekken().some(l => l.id === q.get('loc')) ? q.get('loc') : (plek() || plekken()[0].id); if (q.get('loc')) zetPlek(loc);
    const V = L.voorraad(D), t = V.tel[loc], c = groepeer(D.materiaal.artikelen, a => a.categorie);
    const log = D.materiaal.log.filter(r => r.locatie === loc || r.naar === loc).sort((x, y) => x.datum < y.datum ? 1 : -1), samen = [];
    log.forEach(r => { const p = samen[samen.length - 1]; if (r.soort === 'telling' && p && p.soort === 'telling' && p.datum.slice(0, 16) === r.datum.slice(0, 16) && p.naam === r.naam) p.n++; else samen.push(Object.assign({ n: 1 }, r)); });
    app.innerHTML = kop('Algemeen materiaal', { terug: '#/', sub: locNaam(loc), tab: 'boten' }) + `<main>${plekbalk(loc, '#/materiaal?loc=')}
      <div class="kopregel"><p>Kapot, kwijt of weer terug? Tik op de maat. <small>${t ? 'Geteld op ' + dag(t.datum) + ' door ' + esc(t.naam) + '.' : 'Hier is nog niet geteld.'}</small></p>${kader() ? `<a class="knop mini licht" href="#/materiaal/tellen?loc=${loc}">${ico('lijst')}Tellen</a>` : ''}</div>
      <div class="matkol">${[...c].map(([k, as]) => `<section class="matcat"><h3>${esc(k)}</h3>${as.map(a => { const n = V.get(loc, a.id), min = minimum(loc, a.id), laag = min && n < min; return `<button type="button" class="matrij${laag ? ' laag' : ''}" data-doe="artikel" data-id="${esc(a.id)}" data-loc="${loc}"><span>${esc(a.maat)}</span>${laag ? `<small>minimaal ${min}</small>` : ''}<b>${V.bekend(loc, a.id) ? n : '–'}</b>${ico('rechts')}</button>`; }).join('')}</section>`).join('')}</div>
      ${kader() ? `<div class="knoppen"><a class="knop licht" href="#/materiaal/verplaatsen?loc=${loc}">${ico('wissel')}Meer tegelijk naar een andere locatie</a></div>
      <details class="blok"><summary>Alle locaties naast elkaar</summary><div class="scrollx"><table class="tabel"><thead><tr><th>Artikel</th>${plekken().map(l => `<th>${esc(l.naam)}</th>`).join('')}<th>Totaal</th></tr></thead><tbody>${D.materiaal.artikelen.map(a => { let s = 0; const x = plekken().map(l => { const n = V.get(l.id, a.id); s += n; return `<td${minimum(l.id, a.id) && n < minimum(l.id, a.id) ? ' class="rood"' : ''}>${V.bekend(l.id, a.id) ? n : '–'}</td>`; }).join(''); return `<tr><th>${esc(artNaam(a.id))}</th>${x}<td><b>${s}</b></td></tr>`; }).join('')}</tbody></table></div></details>` : ''}
      <details class="blok"><summary>Logboek</summary><ul class="tijdlijn">${samen.slice(0, 40).map(r => `<li class="gb ${r.soort === 'uit' ? 'g-schade' : r.soort === 'verplaatst' ? 'g-plek' : 'g-goed'}">${ico({ telling: 'lijst', uit: 'min', terug: 'plus', erbij: 'plus', verplaatst: 'wissel' }[r.soort] || 'lagen')}<div><b>${r.soort === 'telling' ? (r.n > 1 ? r.n + ' artikelen geteld' : esc(artNaam(r.artikel)) + ' geteld: ' + r.aantal) : `${MAT[r.soort]}: ${r.aantal}× ${esc(klein(artNaam(r.artikel)))}`}${r.soort === 'verplaatst' ? ', van ' + esc(locNaam(r.locatie)) + ' naar ' + esc(locNaam(r.naar)) : ''}</b>${r.opmerking ? `<p>${esc(r.opmerking)}</p>` : ''}<small>${wie(r)}, ${dag(r.datum)}</small></div></li>`).join('') || '<li class="leeg">Nog niets vastgelegd.</li>'}</ul></details></main>`;
  }
  async function slaMat(regels, tekst) {
    const w = wieIk(), nu = Date.now();
    const l = regels.map((r, i) => Object.assign({ id: Api.uid('a'), datum: new Date(nu + i).toISOString(), week: D.weekNu, naar: '', opmerking: '' }, w, r));
    const qid = await Api.stuur({ actie: 'materiaal', regels: l }); D = Api.gegevens(); teken(true);
    const om = { uit: 'terug', terug: 'uit', erbij: 'uit' };
    toast(tekst, l.length === 1 && (om[l[0].soort] || l[0].soort === 'verplaatst') ? { ongedaan: async () => {
      if (!(await Api.trekTerug(qid))) { const r = l[0]; await Api.stuur({ actie: 'materiaal', regels: [Object.assign({}, r, { id: Api.uid('a'), datum: new Date().toISOString(), opmerking: 'Ongedaan gemaakt' }, r.soort === 'verplaatst' ? { locatie: r.naar, naar: r.locatie } : { soort: om[r.soort] })] }); }
      D = Api.gegevens(); teken(true); toast('Ongedaan gemaakt');
    } } : null);
  }
  function artikelVenster(id, loc) {
    if (!magMelden()) return;
    const V = L.voorraad(D); let n = 1;
    venster(`${vKop(esc(artNaam(id)), V.bekend(loc, id) ? `Nu ${V.get(loc, id)} op ${esc(locNaam(loc))}` : `Nog niet geteld op ${esc(locNaam(loc))}`)}
      <div class="stap"><button type="button" class="rond" data-s="-1" aria-label="Eén minder">${ico('min')}</button><output>1</output><button type="button" class="rond" data-s="1" aria-label="Eén meer">${ico('plus')}</button></div>
      <div class="knoppen"><button type="button" class="knop" data-w="Kapot">Kapot</button><button type="button" class="knop" data-w="Kwijt">Kwijt</button><button type="button" class="knop licht" data-w="terug">Weer terug</button>${kader() ? '<button type="button" class="knop licht" data-w="erbij">Nieuw gekocht</button>' : ''}</div>
      ${kader() ? `<h3>Naar een andere locatie</h3><div class="knoppen">${plekken().filter(l => l.id !== loc).map(l => `<button type="button" class="knop licht" data-w="naar" data-naar="${l.id}">${esc(l.naam)}</button>`).join('')}</div>` : ''}
      <label class="veld"><span>Toelichting <small>mag leeg blijven</small></span><input maxlength="200" placeholder="Bijvoorbeeld: rits stuk"></label>`, (d, dicht) => {
      d.addEventListener('click', (e) => {
        const s = e.target.closest('[data-s]'), w = e.target.closest('[data-w]');
        if (s) { n = Math.max(1, Math.min(99, n + +s.dataset.s)); $('output', d).textContent = n; }
        if (!w) return;
        const o = $('input', d).value.trim(), nm = klein(artNaam(id)), k = w.dataset.w; dicht();
        if (k === 'Kapot' || k === 'Kwijt') slaMat([{ locatie: loc, artikel: id, soort: 'uit', aantal: n, opmerking: k + (o ? ': ' + o : '') }], n + '× ' + nm + ' ' + k.toLowerCase());
        else if (k === 'naar') slaMat([{ locatie: loc, artikel: id, soort: 'verplaatst', aantal: n, naar: w.dataset.naar, opmerking: o }], n + '× ' + nm + ' naar ' + locNaam(w.dataset.naar));
        else slaMat([{ locatie: loc, artikel: id, soort: k, aantal: n, opmerking: o }], n + '× ' + nm + (k === 'terug' ? ' terug in gebruik' : ' erbij'));
      });
    });
  }
  function scrMatLijst(soort, q) {
    if (!magMelden()) return;
    const loc = plekken().some(l => l.id === q.get('loc')) ? q.get('loc') : (plek() || plekken()[0].id), V = L.voorraad(D), c = groepeer(D.materiaal.artikelen, a => a.categorie), tel = soort === 'tellen', mnd = new Date().getMonth();
    app.innerHTML = kop(tel ? 'Tellen' : 'Materiaal verplaatsen', { terug: '#/materiaal?loc=' + loc, sub: locNaam(loc), tabs: false }) + `<main class="smal"><form class="vorm" novalidate>
      <p>${tel ? 'Vul in wat je geteld hebt. Wat je leeg laat, blijft zoals het was.' : 'Vul in hoeveel er van ' + esc(locNaam(loc)) + ' naar een andere locatie gaat.'}</p>
      ${tel ? '' : `<fieldset><legend>Naar</legend><div class="keuzes">${plekken().filter(l => l.id !== loc).map((l, i) => `<label class="keus"><input type="radio" name="naar" value="${l.id}"${i ? '' : ' checked'}><span>${esc(l.naam)}</span></label>`).join('')}</div></fieldset>`}
      ${[...c].map(([k, as]) => `<fieldset class="matcat"><legend>${esc(k)}</legend>${as.map(a => `<label class="telrij"><span>${esc(a.maat)}</span><small>${V.bekend(loc, a.id) ? 'nu ' + V.get(loc, a.id) : 'nog niet geteld'}</small><input type="number" inputmode="numeric" min="0" max="9999" name="n_${esc(a.id)}" aria-label="${esc(artNaam(a.id))}"></label>`).join('')}</fieldset>`).join('')}
      <label class="veld"><span>Opmerking <small>mag leeg blijven</small></span><input name="opm" maxlength="200" value="${tel && mnd >= 3 && mnd <= 6 ? 'Telling begin seizoen' : ''}"></label>
      ${doorWie()}${onderbalk(tel ? 'Telling opslaan' : 'Verplaatsen')}</form></main>`;
    const f = $('form'), mis = foutmelder(f);
    f.onsubmit = async (e) => {
      e.preventDefault(); const fd = new FormData(f), opm = (fd.get('opm') || '').trim(), naar = fd.get('naar'), l = [];
      D.materiaal.artikelen.forEach(a => { const s = fd.get('n_' + a.id); if (s === '' || s === null) return; const n = Math.max(0, parseInt(s, 10) || 0); if (tel) l.push({ locatie: loc, artikel: a.id, soort: 'telling', aantal: n, opmerking: opm }); else if (n) l.push({ locatie: loc, artikel: a.id, soort: 'verplaatst', aantal: n, naar, opmerking: opm }); });
      if (!l.length) return mis('Vul bij minstens één artikel een aantal in.');
      const te = tel ? [] : l.filter(r => V.bekend(loc, r.artikel) && r.aantal > V.get(loc, r.artikel));
      if (te.length && !(await vraag('Meer dan er ligt?', 'Volgens de telling ligt er minder: ' + te.map(r => artNaam(r.artikel) + ' (nu ' + V.get(loc, r.artikel) + ')').join(', ') + '.', 'Toch verplaatsen'))) return;
      ga('#/materiaal?loc=' + loc); slaMat(l, tel ? meer(l.length, 'artikel', 'artikelen') + ' geteld' : 'Verplaatst naar ' + locNaam(naar));
    };
  }

  // ---------- overzicht per locatie (kader) ----------
  function scrOverzicht(loc) {
    if (!plekken().some(l => l.id === loc)) loc = plek() || plekken()[0].id;
    zetPlek(loc); Api.wis(Api.P + 'ronde');
    const hier = items(b => b.locatie === loc && b.categorie !== 'zeil'), n = (s) => hier.filter(p => p.status === s).length, gez = hier.filter(p => p.dezeWeek).length;
    const g = groepeer(hier, p => p.b.type), nee = hier.filter(p => p.status === 'nee'), kl = L.klussen(D, { loc }).filter(x => x.b.categorie !== 'zeil');
    const tijd = kl.filter(x => x.staat === 'tijdelijk'), best = L.bestellijst(D, loc), V = L.voorraad(D);
    const laag = D.materiaal.minimum.filter(m => m.locatie === loc && V.bekend(loc, m.artikel) && V.get(loc, m.artikel) < m.minimum);
    const zeil = items((b, p) => b.categorie === 'zeil' && (b.locatie === loc || (p.maker && p.vorigePlek === loc)));
    const week = D.meldingen.filter(m => { const p = item(m.bootId); return p && p.b.locatie === loc && wk(m) === D.weekNu; }), tel = (t) => week.filter(m => m.type === t).length;
    const wat = (p) => p.open.map(x => `${esc(x.m.onderdeel)} ${esc(klein(L.SOORTEN[x.m.soort] || ''))}${x.klus.besteld ? ' (besteld)' : x.klus.opgepakt ? ' (opgepakt door ' + esc(x.klus.opgepakt.naam) + ')' : x.staat === 'onderdeel' ? ' (onderdeel nodig)' : ''}`).join(', ');
    app.innerHTML = kop('Overzicht', { sub: D.weekNu, tab: 'overzicht' }) + `<main>${plekbalk(loc, '#/locatie/')}
      <div class="cijfers"><div class="c-ja"><b>${n('ja') + n('let')}</b><span>inzetbaar${n('let') ? `<br>${n('let')} met gebrek` : ''}</span></div><div class="c-nee"><b>${n('nee')}</b><span>niet inzetbaar</span></div><div><b>${gez}/${hier.length}</b><span>deze week gecontroleerd</span></div></div>
      <div class="kolommen"><section>
      <h2>Per type</h2><div class="ptype"><div class="pt-kop"><span>Type</span><span>Totaal</span><span>Inzetbaar</span><span>Niet</span><span>Nog controleren</span></div>
      ${[...g.keys()].sort(typeSort).map(t => { const l = g.get(t).sort(opNummer), ja = l.filter(p => p.status === 'ja' || p.status === 'let').length, ne = l.filter(p => p.status === 'nee').length, nc = l.filter(p => !p.dezeWeek); return `<details data-k="${esc(t)}"><summary><span>${breek(t)}</span><span>${l.length}</span><span>${ja ? `<em class="pil p-ja">${ja}</em>` : '–'}</span><span>${ne ? `<em class="pil p-nee">${ne}</em>` : '–'}</span><span>${nc.length || '–'}</span></summary><div class="pt-in">${nc.length ? `<p>Nog controleren</p><div class="tags">${nc.map(p => `<a class="tag s-${p.status}" href="#/boot/${encodeURIComponent(p.b.id)}/controle" data-ronde="${loc}">${esc(p.b.nummer)}</a>`).join('')}</div>` : ''}${l.length > nc.length ? `<p>Deze week gecontroleerd</p><div class="tags">${l.filter(p => p.dezeWeek).map(p => tag(p)).join('')}</div>` : ''}</div></details>`; }).join('')}</div>
      <p class="stil">Tik op een type en dan op een nummer om die boot te controleren.</p></section><section>
      <h2>Niet inzetbaar <small>${nee.length}</small></h2>${nee.length ? `<div class="rijen">${nee.sort((a, b) => a.oordeel.datum < b.oordeel.datum ? -1 : 1).map(p => `<a class="rij" href="#/boot/${encodeURIComponent(p.b.id)}">${tagLos(p)}<span class="r-t"><b>${esc(p.b.type)}</b><small>${wat(p) || 'Zie de pagina van de boot'}</small></span><time>${open(p.oordeel.datum)}</time>${ico('rechts')}</a>`).join('')}</div>` : '<p class="leeg">Alles is inzetbaar.</p>'}
      <h2>Bestellijst <small>${best.filter(x => !x.besteld).length}</small></h2>${best.length ? `<ul class="lijst">${best.map(x => `<li${x.besteld ? ' class="gedaan"' : ''}><b>${x.klussen.length}× ${esc(x.onderdeel)}</b> voor ${esc(x.type)} ${x.klussen.map(k => esc(k.b.nummer)).join(', ')}${x.besteld ? ', besteld' : ''}</li>`).join('')}</ul>` : '<p class="leeg">Er hoeft niets besteld te worden.</p>'}
      <h2>Tijdelijk opgelost <small>${tijd.length}</small></h2>${tijd.length ? `<ul class="lijst">${tijd.map(x => `<li><a href="#/boot/${encodeURIComponent(x.b.id)}">${esc(naam(x.b))}</a>: ${esc(klein(x.m.onderdeel))}, sinds ${dag(x.m.datum)}</li>`).join('')}</ul>` : '<p class="leeg">Niets tijdelijk opgelost.</p>'}
      ${laag.length ? `<h2>Te weinig materiaal <small>${laag.length}</small></h2><ul class="lijst">${laag.map(m => `<li><a href="#/materiaal?loc=${loc}">${esc(artNaam(m.artikel))}</a>: ${V.get(loc, m.artikel)}, minimaal ${m.minimum}</li>`).join('')}</ul>` : ''}
      <h2>Zeilen</h2><a class="samen" href="#/zeilen?loc=${loc}">${ico('zeil')}<span>${meer(zeil.filter(p => p.b.locatie === loc).length, 'zeil', 'zeilen')} hier, ${zeil.filter(p => p.status === 'nee').length} niet inzetbaar, ${zeil.filter(p => p.status === 'maker').length} bij de zeilmaker</span>${ico('rechts')}</a>
      <h2>Deze week</h2><p>${meer(tel('schade'), 'schademelding', 'schademeldingen')}, ${meer(tel('reparatie'), 'reparatie', 'reparaties')} en ${meer(tel('controle'), 'controle', 'controles')}.</p></section></div></main>`;
  }

  // ---------- klussen (HI en kluscommissie) ----------
  function scrKlussen(q) {
    const w = q.get('w') || 'doen', loc = q.get('loc') || '', cat = q.get('cat') || '', vrij = q.get('vrij') === '1';
    const u = (o) => { const p = new URLSearchParams(q); Object.keys(o).forEach(k => o[k] ? p.set(k, o[k]) : p.delete(k)); const s = p.toString(); return '#/klussen' + (s ? '?' + s : ''); };
    let l = L.klussen(D, { loc, cat }); const mijn = l.filter(g => g.klus.opgepakt && ikBen(g.klus.opgepakt)); const alle = l.length;
    if (vrij) l = l.filter(g => !g.klus.opgepakt);
    const knop = (g) => isMaker(g.b.locatie) ? `<div class="k-knoppen"><button type="button" class="knop mini licht" data-doe="zeilterug" data-id="${esc(g.b.id)}" data-naar="${thuisVan(item(g.b.id))}">${ico('goed')}Weer inzetbaar op ${esc(locNaam(thuisVan(item(g.b.id))))}</button></div>` : `<div class="k-knoppen">${g.klus.opgepakt ? (ikBen(g.klus.opgepakt) ? `<button type="button" class="knop mini licht" data-doe="klus" data-actie="teruggegeven" data-ref="${esc(g.m.id)}" data-boot="${esc(g.b.id)}">${ico('terug')}Teruggeven</button>` : '') : `<button type="button" class="knop mini licht" data-doe="klus" data-actie="opgepakt" data-ref="${esc(g.m.id)}" data-boot="${esc(g.b.id)}">${ico('hand')}Ik pak dit op</button>`}${g.klus.besteld ? '' : `<button type="button" class="knop mini licht" data-doe="klus" data-actie="besteld" data-ref="${esc(g.m.id)}" data-boot="${esc(g.b.id)}">${ico('pakket')}Besteld</button>`}<a class="knop mini" href="#/boot/${encodeURIComponent(g.b.id)}/reparatie?van=klussen&ref=${encodeURIComponent(g.m.id)}">${ico('vink')}Gemaakt</a></div>`;
    const breed = breedScherm.matches;
    const stand = (g) => { const x = [g.klus.opgepakt && ico('hand') + (ikBen(g.klus.opgepakt) ? 'Jij' : esc(g.klus.opgepakt.naam)), g.klus.besteld ? ico('pakketok') + 'Besteld' : g.staat === 'onderdeel' && ico('pakket') + 'Onderdeel nodig'].filter(Boolean); return x.length ? `<small class="door">${x.map(y => `<span>${y}</span>`).join('')}</small>` : ''; };
    const kaart = (g) => `<details class="klus k-${g.staat}" data-k="${esc(g.m.id)}"><summary>${tagLos(item(g.b.id))}<span class="r-t"><b>${esc(g.m.onderdeel || 'Onderdeel onbekend')} ${esc(klein(L.SOORTEN[g.m.soort] || 'gebrek'))}</b><small>${esc(L.typeNaam(g.b))}, ${esc(locNaam(g.b.locatie))}</small>${stand(g)}</span><time>${open(g.m.datum)}</time>${ico('omlaag')}</summary>${meldingKaart(g, g.b, { knoppen: knop(g) + `<a class="link klein" href="#/boot/${encodeURIComponent(g.b.id)}">Alles over ${esc(naam(g.b))}</a>` })}</details>`;
    let in_ = '';
    if (w === 'doen') { const g = groepeer(l, x => x.groep); in_ = Object.keys(L.KLUSGROEP).map(k => { const x = g.get(k) || [], K = L.KLUSGROEP[k]; return `<details class="kgroep kg-${k}" data-k="kg-${k}"${k === 'stil' || breed ? ' open' : ''}><summary><h2>${K.naam} <small>${x.length}</small></h2><p class="stil">${K.uitleg.charAt(0).toUpperCase() + K.uitleg.slice(1)}</p>${ico('omlaag')}</summary>${x.length ? `<div class="kluslijst">${x.map(kaart).join('')}</div>` : '<p class="leeg">Niets.</p>'}</details>`; }).join(''); in_ = `<div class="kbord">${in_}</div>`; }
    if (w === 'mijn') in_ = mijn.length ? `<div class="kluslijst">${mijn.map(kaart).join('')}</div>` : '<p class="leeg">Je hebt nog niets opgepakt. Tik bij een klus op "Ik pak dit op", dan staat hij hier.</p>';
    if (w === 'per') { const g = groepeer(l, x => x.klus.opgepakt ? x.klus.opgepakt.naam : ''); in_ = `<div class="kbord">${[...g.keys()].sort((a, b) => !a - !b || L.natuurlijk(a, b)).map(k => `<section class="kgroep"><h2>${k ? esc(k) : 'Nog van niemand'} <small>${g.get(k).length}</small></h2><div class="kluslijst">${g.get(k).map(kaart).join('')}</div></section>`).join('')}</div>`; }
    if (w === 'bestel') { const b = L.bestellijst(D, loc), rijB = (x) => `<li class="best${x.besteld ? ' gedaan' : ''}"><div><b>${x.klussen.length}× ${esc(x.onderdeel)}</b><span>${esc(x.type)}</span></div><div class="tags">${x.klussen.map(k => tag(item(k.b.id))).join('')}</div>${x.klussen.map(k => (k.laatste && k.laatste.beschrijving) || (k.klus.besteld && k.klus.besteld.beschrijving) ? `<p>${esc(k.b.nummer)}: ${esc(x.besteld ? k.klus.besteld.beschrijving : k.laatste.beschrijving)}</p>` : '').join('')}${x.besteld ? '' : `<button type="button" class="knop mini licht" data-doe="allebesteld" data-refs="${esc(x.klussen.map(k => k.b.id + '|' + k.m.id).join(','))}">${ico('pakket')}Besteld</button>`}</li>`;
      in_ = `<div class="kolommen"><section><h2>Nog bestellen <small>${b.filter(x => !x.besteld).length}</small></h2><ul class="bestel">${b.filter(x => !x.besteld).map(rijB).join('') || '<li class="leeg">Er hoeft niets besteld te worden.</li>'}</ul></section><section><h2>Besteld <small>${b.filter(x => x.besteld).length}</small></h2><ul class="bestel">${b.filter(x => x.besteld).map(rijB).join('') || '<li class="leeg">Er is niets onderweg.</li>'}</ul></section></div>`; }
    const naarLoc = u({ loc: '' }); app.innerHTML = kop('Klussen', { sub: 'Wat er nog stuk is', tab: 'klussen' }) + `<main class="breed">${plekbalk(loc, naarLoc + (naarLoc.includes('?') ? '&' : '?') + 'loc=', true)}
      ${segment([['doen', u({ w: '' }), `Te doen <b>${alle}</b>`], ['mijn', u({ w: 'mijn' }), `Van mij <b>${mijn.length}</b>`], ['per', u({ w: 'per' }), 'Per klusser'], ['bestel', u({ w: 'bestel' }), 'Bestellijst']], w)}
      ${w === 'bestel' ? '' : `<div class="filters naast"><label><span class="alleenlezer">Soort</span><select data-filter="cat"><option value="">Alle soorten</option>${L.CAT_VOLGORDE.map(c => `<option value="${c}"${c === cat ? ' selected' : ''}>${L.CATEGORIE[c].meer}</option>`).join('')}</select></label>
      ${w === 'doen' ? `<label class="schuif"><input type="checkbox" data-filter="vrij" value="1"${vrij ? ' checked' : ''}><span>Alleen vrije klussen</span></label>` : ''}</div>`}
      ${in_}<div class="knoppen onder"><a class="knop licht" href="#/verplaatsen${loc ? '?van=' + loc : ''}">${ico('wissel')}Boten naar een andere locatie</a></div></main>`;
  }

  // ---------- boten verplaatsen ----------
  function scrVerplaatsen(q) {
    if (!magMelden()) return;
    const een = q.get('boot') ? item(q.get('boot')) : null, van = een ? een.b.locatie : (q.get('van') || plek() || plekken()[0].id), alles = van === '*';
    const l = een ? [een] : items(b => b.categorie !== 'zeil' && (alles || b.locatie === van)), g = groepeer(l, p => p.b.type), terug = een ? '#/boot/' + encodeURIComponent(een.b.id) : '#/klussen';
    app.innerHTML = kop(een ? 'Naar andere locatie' : 'Boten verplaatsen', { terug, sub: een ? naam(een.b) : '', tabs: false }) + `<main class="smal"><form class="vorm" novalidate>
      ${een ? `<p>${esc(naam(een.b))} ligt nu op ${esc(locNaam(van))}.</p><input type="hidden" name="boot" value="${esc(een.b.id)}">` : `<label class="veld"><span>Van</span><select id="van">${plekken().map(x => `<option value="${x.id}"${x.id === van ? ' selected' : ''}>${esc(x.naam)} (${items(b => b.categorie !== 'zeil' && b.locatie === x.id).length})</option>`).join('')}${beheer() ? `<option value="*"${alles ? ' selected' : ''}>Alle locaties</option>` : ''}</select></label>
      <fieldset id="f-welk"><legend>Wat gaat er mee?</legend><label class="vinkrij"><input type="checkbox" id="alles"><span><b>Alles van ${esc(alles ? 'alle locaties' : locNaam(van))}</b></span></label>
      ${[...g.keys()].sort(typeSort).map(t => `<div class="vgroep"><label class="vinkrij klein"><input type="checkbox" class="pertype"><span><b>${esc(t)}</b> <small>${g.get(t).length}</small></span></label><div class="keuzes">${g.get(t).sort(opNummer).map(p => `<label class="keus nr"><input type="checkbox" name="boot" value="${esc(p.b.id)}"><span>${esc(p.b.nummer)}</span></label>`).join('')}</div></div>`).join('') || '<p class="leeg">Hier liggen geen boten.</p>'}</fieldset>`}
      <fieldset><legend>Waarheen?</legend><div class="keuzes op3">${plekken().filter(x => x.id !== van).map(x => `<label class="keus"><input type="radio" name="naar" value="${x.id}"><span>${esc(x.naam)}</span></label>`).join('')}${beheer() ? `<label class="keus"><input type="radio" name="naar" value="UIT"><span>${ico('archief')}Uit de vloot</span></label>` : ''}</div></fieldset>
      <label class="veld"><span>Opmerking <small>mag leeg blijven</small></span><input name="opm" maxlength="200" placeholder="Bijvoorbeeld: naar het Kerkhof voor de winter, of drukke week"></label>${doorWie()}${onderbalk('Verplaatsen')}</form></main>`;
    const f = $('form'), mis = foutmelder(f);
    if ($('#van')) $('#van').onchange = (e) => { location.replace('#/verplaatsen?van=' + e.target.value); };
    f.addEventListener('change', (e) => { if (e.target.id === 'alles') $$('[name=boot],.pertype', f).forEach(c => { c.checked = e.target.checked; }); if (e.target.className === 'pertype') $$('[name=boot]', e.target.closest('.vgroep')).forEach(c => { c.checked = e.target.checked; }); if (e.target.name === 'naar') $('.onderbalk button', f).textContent = e.target.value === 'UIT' ? 'Uit de vloot halen' : 'Verplaatsen'; });
    f.onsubmit = async (e) => {
      e.preventDefault(); const fd = new FormData(f), ids = fd.getAll('boot').filter(id => fd.get('naar') === 'UIT' || item(id).b.locatie !== fd.get('naar')), naar = fd.get('naar'), opm = (fd.get('opm') || '').trim();
      if (!fd.getAll('boot').length) return mis('Kies minstens één boot.', $('#f-welk'));
      if (!naar) return mis('Kies waar ze heen gaan.');
      if (naar === 'UIT') { if (await uitVloot(ids, opm)) ga(een ? terug : '#/vloot'); return; }
      if (ids.length > 1 && !(await vraag(ids.length + ' boten verplaatsen', (alles ? 'Alles wat je hebt aangevinkt' : 'Van ' + locNaam(van)) + ' naar ' + locNaam(naar) + '. De QR-stickers blijven gewoon werken.', 'Verplaatsen'))) return;
      const r = await sla(ids.map(id => ({ bootId: id, type: 'verplaatsing', soort: item(id).b.locatie, actie: naar, beschrijving: opm })));
      ga(terug); toast(ids.length === 1 ? naam(item(ids[0]).b) + ' ligt nu op ' + locNaam(naar) : ids.length + ' boten liggen nu op ' + locNaam(naar), { ongedaan: () => ongedaan(r) });
    };
  }
  async function uitVloot(ids, reden) {
    const t = await vraag(meer(ids.length, 'item', 'items') + ' uit de vloot halen', 'Ze verdwijnen uit de lijsten. De geschiedenis blijft bewaard en een beheerder kan ze terugzetten.', 'Uit de vloot halen', { rood: true, veld: reden ? '' : 'Waarom?', hint: 'Bijvoorbeeld: verkocht, total loss, afgeschreven' });
    if (t === null) return false;
    reden = reden || (t === 'ja' ? '' : t);
    for (let i = 0; i < ids.length; i += 200) await slaBeheer({ actie: 'wijzigen', ids: ids.slice(i, i + 200), velden: { status: 'uit de vloot' } }, 'uit', reden);
    toast(meer(ids.length, 'item is', 'items zijn') + ' uit de vloot', { ongedaan: async () => { await slaBeheer({ actie: 'wijzigen', ids, velden: { status: 'in de vloot' } }, 'terug'); teken(true); toast('Teruggezet'); } });
    return true;
  }

  // ---------- vloot: lijst, vervanging, paspoort ----------
  const vlootSegment = (aan) => segment([['lijst', '#/vloot', 'Lijst'], ['vervanging', '#/vloot/vervanging', 'Vervanging']].concat(beheer() ? [['beheer', '#/beheer', 'Beheer']] : []), aan);
  const signaal = (n) => `<span class="sig sig-${n}">${ico({ vervangen: 'fout', volgen: 'let', goed: 'goed', onb: 'klok' }[n])}${L.ADVIES[n]}</span>`;
  const SORTEER = { type: 'Type en nummer', leeftijd: 'Oudste eerst', schades: 'Meeste schades', kosten: 'Hoogste reparatiekosten', signaal: 'Signaal' };
  // Op de telefoon staan de keuzes achter één regel, op de laptop naast elkaar
  const breedScherm = window.matchMedia('(min-width: 900px)');
  const filterblok = (aan, velden, erbij) => { const t = aan.filter(Boolean); return breedScherm.matches ? `<div class="filters">${velden}${erbij || ''}</div>` : `<div class="filterrij"><details class="filterblok" data-k="filter"><summary>${ico('filter')}<span>${t.length ? esc(t.join(', ')) : 'Filteren'}</span>${ico('omlaag')}</summary><div class="filters">${velden}</div></details>${erbij || ''}</div>`; };
  function scrVloot(q) {
    const cat = L.CATEGORIE[q.get('cat')] ? q.get('cat') : 'boot', loc = q.get('loc') || '', type = q.get('type') || '', s = SORTEER[q.get('s')] ? q.get('s') : 'type';
    const u = (o) => { const p = new URLSearchParams(q); Object.keys(o).forEach(k => o[k] ? p.set(k, o[k]) : p.delete(k)); const x = p.toString(); return '#/vloot' + (x ? '?' + x : ''); };
    const gem = L.typeGemiddelden(D), nu = new Date(), incat = items(b => b.categorie === cat), n = (c) => items(b => b.categorie === c).length;
    let l = incat.filter(p => (!loc || p.b.locatie === loc) && (!type || p.b.type === type)).map(p => ({ p, a: L.advies(D, p.b, gem, nu) }));
    const op = { type: (a, b) => typeSort(a.p.b.type, b.p.b.type) || L.natuurlijk(a.p.b.soort || '', b.p.b.soort || '') || opNummer(a.p, b.p), leeftijd: (a, b) => (b.a.p.leeftijd || -1) - (a.a.p.leeftijd || -1), schades: (a, b) => b.a.p.schades2 - a.a.p.schades2, kosten: (a, b) => b.a.p.kosten2 - a.a.p.kosten2, signaal: (a, b) => b.a.punten - a.a.punten || b.a.p.kosten2 - a.a.p.kosten2 };
    l.sort((a, b) => op[s](a, b) || op.type(a, b));
    const oud = l.filter(x => x.a.p.leeftijd !== null), waarde = l.reduce((t, x) => t + x.a.p.prijs, 0), kosten = l.reduce((t, x) => t + (x.a.p.reeks.find(r => r.jaar === nu.getFullYear()) || { kosten: 0 }).kosten, 0);
    const vrij = ({ p, a }) => `<a class="v-rij" href="#/boot/${encodeURIComponent(p.b.id)}/paspoort">${tagLos(p)}<span class="v-type">${esc(L.typeNaam(p.b))}</span><span class="v-loc">${esc(locNaam(p.b.locatie))}</span><span class="v-oud">${a.p.leeftijd === null ? '–' : a.p.leeftijd + ' jaar'}</span><span class="v-koop">${a.p.koop || '–'}${a.p.prijs ? ', ' + euro(a.p.prijs) : ''}</span><span class="v-sch">${a.p.schades2}</span><span class="v-kos">${a.p.kosten2 ? euro(a.p.kosten2) : '–'}</span>${signaal(a.niveau)}</a>`;
    // Op de telefoon per type inklapbaar, anders is het een lijst van tien schermen
    const vrijen = (l) => { if (!l.length) return '<p class="leeg">Niets gevonden met deze keuze.</p>'; if (breedScherm.matches || s !== 'type' || type) return l.map(vrij).join(''); const g = groepeer(l, x => L.typeNaam(x.p.b)); return [...g].map(([t, x]) => { const o = x.filter(y => y.a.p.leeftijd !== null), nv = x.filter(y => y.a.niveau === 'vervangen').length, nv2 = x.filter(y => y.a.niveau === 'volgen').length; return `<details class="vtype" data-k="v-${esc(t)}"><summary><span class="r-t"><b>${esc(t)}</b><small>${meer(x.length, 'stuk', 'stuks')}${o.length ? ', gemiddeld ' + Math.round(o.reduce((q, y) => q + y.a.p.leeftijd, 0) / o.length) + ' jaar' : ''}</small></span>${nv ? `<em class="pil p-nee">${nv} vervangen</em>` : nv2 ? `<em class="pil p-tijdelijk">${nv2} in de gaten</em>` : ''}${ico('omlaag')}</summary>${x.map(vrij).join('')}</details>`; }).join(''); };
    app.innerHTML = kop('Vloot', { sub: 'Alles wat Vinea heeft', tab: 'vloot' }) + `<main class="breed">${vlootSegment('lijst')}
      <div class="plekrij cats">${L.CAT_VOLGORDE.map(c => `<a href="${u({ cat: c === 'boot' ? '' : c, type: '' })}"${c === cat ? ' class="aan"' : ''}>${L.CATEGORIE[c].meer} <b>${n(c)}</b></a>`).join('')}</div>
      ${filterblok([loc && locNaam(loc), type, s !== 'type' && SORTEER[s]], `<label><span>Locatie</span><select data-filter="loc"><option value="">Alle locaties</option>${D.locaties.filter(x => cat === 'zeil' || !isMaker(x.id)).map(x => `<option value="${x.id}"${x.id === loc ? ' selected' : ''}>${esc(x.naam)}</option>`).join('')}</select></label>
      <label><span>Type</span><select data-filter="type"><option value="">Alle types</option>${[...new Set(incat.map(p => p.b.type))].sort(typeSort).map(t => `<option${t === type ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <label><span>Volgorde</span><select data-filter="s">${Object.keys(SORTEER).map(k => `<option value="${k === 'type' ? '' : k}"${k === s ? ' selected' : ''}>${SORTEER[k]}</option>`).join('')}</select></label>`, beheer() ? `<a class="knop mini" href="#/toevoegen?soort=${cat}">${ico('plus')}Toevoegen</a>` : '')}
      <p class="kopregel">${meer(l.length, L.CATEGORIE[cat].een.toLowerCase(), L.CATEGORIE[cat].meer.toLowerCase())}${oud.length ? ', gemiddeld ' + Math.round(oud.reduce((t, x) => t + x.a.p.leeftijd, 0) / oud.length) + ' jaar oud' : ''}. Aangeschaft voor ${euro(waarde)}, reparaties in ${nu.getFullYear()}: ${euro(kosten)}.</p>
      <div class="vlijst"><div class="v-kopr"><span>Nummer</span><span>Type</span><span>Locatie</span><span>Leeftijd</span><span>Aangeschaft</span><span>Schades 2 jaar</span><span>Reparaties 2 jaar</span><span>Signaal</span></div>
      ${vrijen(l)}</div></main>`;
  }
  function scrVervanging(q) {
    const cat = L.CATEGORIE[q.get('cat')] ? q.get('cat') : '', nu = new Date(), jaar = nu.getFullYear() + (nu.getMonth() >= 8 ? 1 : 0), gem = L.typeGemiddelden(D);
    const l = items(b => !cat || b.categorie === cat).map(p => ({ p, a: L.advies(D, p.b, gem, nu) }));
    const jaren = []; for (let j = jaar; j < jaar + 10; j++) jaren.push({ j, n: 0, som: 0, wat: {} });
    let over = { n: 0, som: 0 }, zonder = 0, later = 0;
    l.forEach(({ p, a }) => { const v = a.p.vervangJaar; if (!v) { zonder++; return; } const k = L.typeNaam(p.b); if (v < jaar) { over.n++; over.som += a.p.nieuw; return; } const x = jaren.find(y => y.j === v); if (!x) { later++; return; } x.n++; x.som += a.p.nieuw; x.wat[k] = (x.wat[k] || 0) + 1; });
    const max = Math.max(1, ...jaren.map(x => x.som)), eerst = l.filter(x => x.a.niveau === 'vervangen').sort((a, b) => b.a.punten - a.a.punten || b.a.p.kosten2 - a.a.p.kosten2 || b.a.p.leeftijd - a.a.p.leeftijd);
    const pt = groepeer(l, x => L.typeNaam(x.p.b)), gemi = (x, f) => x.reduce((t, y) => t + f(y), 0) / x.length;
    app.innerHTML = kop('Vloot', { sub: 'Wanneer investeren?', tab: 'vloot' }) + `<main class="breed">${vlootSegment('vervanging')}
      <div class="plekrij cats"><a href="#/vloot/vervanging"${cat ? '' : ' class="aan"'}>Alles</a>${L.CAT_VOLGORDE.map(c => `<a href="#/vloot/vervanging?cat=${c}"${c === cat ? ' class="aan"' : ''}>${L.CATEGORIE[c].meer}</a>`).join('')}</div>
      <section class="blok"><h2>Verwachte vervanging per jaar</h2><p class="stil">Bouwjaar plus de verwachte levensduur, in euro's tegen de nieuwprijs van nu.</p>
      <div class="staven" role="img" aria-label="${jaren.map(x => x.j + ': ' + euro(x.som)).join(', ')}">${jaren.map(x => `<button type="button" class="staaf" data-doe="staaf" data-tekst="${esc(x.j + ': ' + euro(x.som) + (x.n ? ', ' + Object.entries(x.wat).sort((a, b) => b[1] - a[1]).map(([k, n]) => n + '× ' + k).join(', ') : ''))}"><span class="s-w">${x.som ? (x.som >= 1000 ? Math.round(x.som / 1000) + 'k' : Math.round(x.som)) : ''}</span><i style="--h:${x.som ? Math.max(.01, x.som / max).toFixed(4) : 0}"></i><span class="s-j">'${String(x.j).slice(2)}</span></button>`).join('')}</div><p id="staaftekst" class="staaftekst">Tik op een jaar om te zien wat eraan komt.</p>
      ${over.n ? `<p>${ico('let')}<b>${meer(over.n, 'item heeft', 'items hebben')} de verwachte levensduur al bereikt.</b> Alles tegelijk vervangen zou ${euro(over.som)} kosten. Welke het eerst aan de beurt zijn, staat hieronder.</p>` : ''}${zonder ? `<p class="stil">${meer(zonder, 'item heeft', 'items hebben')} nog geen bouwjaar of aanschafjaar en ${zonder === 1 ? 'telt' : 'tellen'} niet mee.</p>` : ''}</section>
      <section><h2>Eerst aan de beurt <small>${eerst.length}</small></h2>${eerst.length ? `<div class="rijen">${eerst.slice(0, 15).map(({ p, a }) => `<a class="rij" href="#/boot/${encodeURIComponent(p.b.id)}/paspoort">${tagLos(p)}<span class="r-t"><b class="r-kop"><span>${esc(L.typeNaam(p.b))}, ${esc(locNaam(p.b.locatie))}</span><span>${euro(a.p.nieuw)}</span></b><small>${esc(a.redenen.join('. '))}.</small></span></a>`).join('')}</div>${eerst.length > 15 ? `<p class="stil">En nog ${eerst.length - 15}. Kies hierboven een soort om verder te kijken.</p>` : ''}` : '<p class="leeg">Er springt niets uit.</p>'}</section>
      <section><h2>Kosten per type</h2><div class="scrollx"><table class="tabel"><thead><tr><th>Type</th><th>Aantal</th><th>Leeftijd</th><th>Levensduur</th><th>Schades per jaar</th><th>Reparatie per jaar</th><th>Nieuwprijs</th></tr></thead><tbody>${[...pt.keys()].sort((a, b) => gemi(pt.get(b), x => x.a.p.kosten2) - gemi(pt.get(a), x => x.a.p.kosten2)).map(k => { const x = pt.get(k), o = x.filter(y => y.a.p.leeftijd !== null); return `<tr><th>${esc(k)}</th><td>${x.length}</td><td>${o.length ? Math.round(gemi(o, y => y.a.p.leeftijd)) : '–'}</td><td>${x[0].a.p.levensduur || '–'}</td><td>${(gemi(x, y => y.a.p.schades2) / 2).toFixed(1).replace('.', ',')}</td><td>${euro(gemi(x, y => y.a.p.kosten2) / 2)}</td><td>${x[0].a.p.nieuw ? euro(x[0].a.p.nieuw) : '–'}</td></tr>`; }).join('')}</tbody></table></div><p class="stil">Gemiddelden per stuk over de laatste twee jaar. Levensduur en nieuwprijs zijn schattingen; je past ze aan in de Google Sheet, tabblad Types.</p></section></main>`;
  }
  function scrPaspoort(id) {
    const x = item(id); if (!x) return scrItem(id);
    const b = x.b, a = L.advies(D, b), p = a.p, url = '#/boot/' + encodeURIComponent(id), max = Math.max(1, ...p.reeks.map(r => r.kosten)), deel = p.leeftijd !== null && p.levensduur ? Math.min(1, p.leeftijd / p.levensduur) : 0;
    const veld = (t, v) => `<div><dt>${t}</dt><dd>${v || '<span class="stil">niet ingevuld</span>'}</dd></div>`;
    app.innerHTML = kop('Paspoort', { terug: url, sub: naam(b), tab: 'vloot' }) + `<main class="itempag">
      <section class="pas"><div class="pas-kop"><div class="b-tag klein">${esc(b.nummer)}</div><div><h2>${esc(L.typeNaam(b))}</h2><p>${esc(locNaam(b.locatie))}${b.sectie ? ', sectie ' + esc(b.sectie) : ''}${L.inVloot(b) ? '' : ', uit de vloot'}</p></div>${signaal(a.niveau)}</div>
      <p class="redenen">${esc(a.redenen.join('. '))}.</p>
      <dl>${veld('Bouwjaar', p.bouw)}${veld('Aangeschaft', p.koop)}${veld('Aanschafprijs', p.prijs ? euro(p.prijs) : '')}${veld('Serienummer', esc(b.serienummer || ''))}${b.opmerking ? veld('Opmerking', esc(b.opmerking)) : ''}</dl>
      ${beheer() ? `<a class="knop licht mini" href="${url}/wijzigen">${ico('potlood')}Gegevens wijzigen</a>` : ''}</section>
      <div class="kolommen"><section><h2>Levensduur</h2>${p.leeftijd !== null && p.levensduur ? `<div class="leven"><div class="balk${deel >= 1 ? ' vol' : ''}"><i style="width:${100 * deel}%"></i></div><p><b>${p.leeftijd} van de ${p.levensduur} jaar.</b> ${p.vervangJaar > p.jaar ? 'Verwachte vervanging rond ' + p.vervangJaar + (p.nieuw ? ', nieuw kost ongeveer ' + euro(p.nieuw) : '') + '.' : 'De verwachte levensduur is ' + (p.vervangJaar === p.jaar ? 'dit jaar' : 'sinds ' + p.vervangJaar) + ' voorbij' + (p.nieuw ? '. Nieuw kost ongeveer ' + euro(p.nieuw) : '') + '.'}</p></div>` : '<p class="leeg">Vul het bouwjaar of aanschafjaar in om dit te zien.</p>'}
      <h2>Kosten tot nu toe</h2><dl class="kosten">${veld('Aanschaf', p.prijs ? euro(p.prijs) : '')}<div><dt>Reparaties</dt><dd>${euro(p.kosten)}</dd></div>${p.perJaar ? `<div class="tot"><dt>Samen, per jaar in gebruik</dt><dd>${euro(p.perJaar)}</dd></div>` : ''}</dl>
      <h2>Vaakst stuk</h2>${p.delen.some(d => d[1] > 1) ? `<ul class="lijst">${p.delen.filter(d => d[1] > 1).slice(0, 5).map(d => `<li><b>${d[1]}×</b> ${esc(d[0])}</li>`).join('')}</ul>` : `<p class="leeg">${p.schades ? 'Geen onderdeel is vaker dan één keer stukgegaan.' : 'Nog geen schades.'}</p>`}</section>
      <section><h2>Schades en reparatiekosten per jaar</h2><table class="jaren"><thead><tr><th>Jaar</th><th>Schades</th><th colspan="2">Reparaties</th></tr></thead><tbody>${p.reeks.slice().reverse().map(r => `<tr><th>${r.jaar}</th><td>${r.schades || '–'}</td><td class="j-b"><i style="width:${100 * r.kosten / max}%"></i></td><td>${r.kosten ? euro(r.kosten) : '–'}</td></tr>`).join('')}</tbody></table>
      <h2>Geschiedenis</h2><div id="gesch">${geschiedenis(x)}</div></section></div></main>`;
  }

  // ---------- toevoegen en wijzigen (beheer) ----------
  const MERK = ['Tohatsu', 'Honda', 'Yamaha', 'Mercury'], PK = ['5', '6', '8', '9.9'], ZSOORT = ['Grootzeil', 'Fok', 'Gennaker', 'Spinnaker', 'Zeil'];
  const pasVelden = (b, t) => `<div class="tweevak"><label class="veld"><span>Bouwjaar</span><input name="bouwjaar" inputmode="numeric" maxlength="4" value="${esc(b.bouwjaar || '')}" placeholder="2015"></label><label class="veld"><span>Aanschafjaar</span><input name="aanschafjaar" inputmode="numeric" maxlength="4" value="${esc(b.aanschafjaar || '')}" placeholder="2016"></label>
      <label class="veld"><span>Aanschafprijs</span><span class="metteken">€<input name="aanschafprijs" inputmode="decimal" value="${esc(b.aanschafprijs || '')}" placeholder="0"></span></label><label class="veld"><span>Levensduur in jaren</span><input name="levensduur" inputmode="numeric" maxlength="3" value="${esc(b.levensduur || '')}" placeholder="${t && t.levensduur ? 'standaard ' + t.levensduur : ''}"></label></div>
      <label class="veld"><span>Serienummer of zeilnummer</span><input name="serienummer" maxlength="60" value="${esc(b.serienummer || '')}"></label><label class="veld"><span>Opmerking</span><input name="opmerking" maxlength="300" value="${esc(b.opmerking || '')}" placeholder="Bijvoorbeeld: tweedehands gekocht in Lemmer"></label>`;
  function leesPas(fd, mis) {
    const v = {}, j = new Date().getFullYear() + 1;
    for (const k of ['bouwjaar', 'aanschafjaar']) { const x = (fd.get(k) || '').trim(); if (x && !(/^\d{4}$/.test(x) && +x >= 1950 && +x <= j)) { mis('Vul bij ' + k + ' een jaartal van vier cijfers in.', $(`[name=${k}]`).closest('.veld')); return null; } v[k] = x ? +x : ''; }
    v.aanschafprijs = (fd.get('aanschafprijs') || '').trim() ? L.getal(fd.get('aanschafprijs')) : ''; v.levensduur = (fd.get('levensduur') || '').trim() ? L.getal(fd.get('levensduur')) : '';
    v.serienummer = (fd.get('serienummer') || '').trim(); v.opmerking = (fd.get('opmerking') || '').trim();
    return v;
  }
  let vorige = {};   // onthoudt je keuzes voor "Toevoegen en nog één"
  function scrToevoegen(q) {
    if (!magMelden()) return;
    const c = q.get('soort');
    if (!L.CATEGORIE[c] && c !== 'artikel') {
      app.innerHTML = kop('Toevoegen', { terug: '#/beheer', tabs: false }) + `<main class="smal"><h2 class="vraagkop">Wat wil je toevoegen?</h2><div class="plekken">${L.CAT_VOLGORDE.map(k => `<a class="plekgroot" href="#/toevoegen?soort=${k}">${ico(L.CATEGORIE[k].icoon)}<span>${L.CATEGORIE[k].een}</span></a>`).join('')}<a class="plekgroot" href="#/toevoegen?soort=artikel">${ico('vest')}<span>Ander materiaal</span><small>Vesten, pakken, helmen</small></a></div></main>`; return;
    }
    if (c === 'artikel') return scrArtikel();
    const C = L.CATEGORIE[c], v = vorige[c] || {}, types = D.types.filter(t => t.categorie === c && (c !== 'zeil')).map(t => t.type), bootTypes = [...new Set(D.boten.filter(b => b.categorie === 'boot' || b.categorie === 'surf').map(b => b.type).concat(D.types.filter(t => t.categorie === 'boot' || t.categorie === 'surf').map(t => t.type)))].sort(typeSort);
    const kies = (nm, l, sel, anders) => `<select name="${nm}"><option value="">Kies…</option>${l.map(x => `<option${x === sel ? ' selected' : ''}>${esc(x)}</option>`).join('')}${anders ? `<option value="__nieuw">${anders}</option>` : ''}</select>`;
    app.innerHTML = kop(C.een + ' toevoegen', { terug: '#/toevoegen', tabs: false }) + `<main class="smal"><form class="vorm" novalidate>
      ${c === 'boot' ? `<label class="veld"><span>Type</span>${kies('type', types, v.type, 'Ander type…')}</label><label class="veld" id="nieuwtype" hidden><span>Naam van het type</span><input name="type_nieuw" maxlength="40" placeholder="Bijvoorbeeld: Hobie Cat 16"></label>` : ''}
      ${c === 'motor' ? `<fieldset><legend>Merk</legend><div class="keuzes">${MERK.map(m => `<label class="keus"><input type="radio" name="merk" value="${m}"${m === v.merk ? ' checked' : ''}><span>${m}</span></label>`).join('')}</div></fieldset><fieldset><legend>Vermogen</legend><div class="keuzes">${PK.map(m => `<label class="keus"><input type="radio" name="pk" value="${m}"${m === v.pk ? ' checked' : ''}><span>${m.replace('.', ',')} pk</span></label>`).join('')}</div></fieldset>` : ''}
      ${c === 'zeil' ? `<label class="veld"><span>Van welke boot?</span>${kies('type', bootTypes, v.type)}</label><fieldset><legend>Soort zeil</legend><div class="keuzes">${ZSOORT.map(m => `<label class="keus"><input type="radio" name="zsoort" value="${m}"${m === v.zsoort ? ' checked' : ''}><span>${m === 'Zeil' ? 'Enige zeil' : m}</span></label>`).join('')}</div></fieldset>` : ''}
      <label class="veld"><span>Nummer</span><input name="nummer" autocomplete="off" maxlength="200" placeholder="${c === 'zeil' ? 'Bijvoorbeeld 3 of 1-12' : c === 'motor' ? 'Bijvoorbeeld 27' : 'Bijvoorbeeld 054 of 054-058'}"><small id="voorbeeld">${c === 'zeil' ? 'Het nummer dat op het zeil staat.' : 'Het nummer van de tag. Meer tegelijk mag: 054-058 of 7, 9, 12.'}</small></label>
      <fieldset><legend>Waar ligt ${C.lid.startsWith('het') ? 'het' : 'hij'} nu?</legend><div class="keuzes op3">${D.locaties.filter(x => c === 'zeil' || !isMaker(x.id)).map(x => `<label class="keus"><input type="radio" name="loc" value="${x.id}"${x.id === (v.loc || plek()) ? ' checked' : ''}><span>${esc(x.naam)}</span></label>`).join('')}</div></fieldset>
      <fieldset class="inzet"><legend>Is ${C.lid} nu inzetbaar?</legend><div class="janee"><label class="keus ja"><input type="radio" name="inz" value="ja" checked><span>${ico('goed')}Ja</span></label><label class="keus nee"><input type="radio" name="inz" value="nee"><span>${ico('fout')}Nee</span></label></div></fieldset>
      <details class="blok"${v.open ? ' open' : ''}><summary>Paspoort: bouwjaar, aanschaf en prijs <small>(mag later)</small></summary>${pasVelden(v.pas || {})}</details>
      <div class="onderbalk"><p class="fouttekst" hidden></p><div class="tweeknop"><button class="knop groot" type="submit" name="k" value="klaar">Toevoegen</button><button class="knop groot licht" type="submit" name="k" value="nog">En nog één</button></div></div></form></main>`;
    const f = $('form'), mis = foutmelder(f); let zeker = '';
    f.addEventListener('change', (e) => { if (e.target.name === 'type' && $('#nieuwtype')) { $('#nieuwtype').hidden = e.target.value !== '__nieuw'; } });
    $('[name=nummer]', f).addEventListener('input', (e) => { const n = L.nummers(e.target.value); $('#voorbeeld').textContent = n.length > 1 ? n.length + ' stuks: ' + n.slice(0, 12).join(', ') + (n.length > 12 ? '…' : '') : (c === 'zeil' ? 'Het nummer dat op het zeil staat.' : 'Het nummer van de tag. Meer tegelijk mag: 054-058 of 7, 9, 12.'); });
    f.onsubmit = async (e) => {
      e.preventDefault(); const fd = new FormData(f), nog = e.submitter && e.submitter.value === 'nog';
      let type = c === 'motorboot' ? 'Motorboot' : c === 'surf' ? 'Surfset' : (fd.get('type') === '__nieuw' ? (fd.get('type_nieuw') || '').trim() : fd.get('type') || '');
      if (c === 'motor') { if (!fd.get('merk') || !fd.get('pk')) return mis('Kies het merk en het vermogen.'); type = 'Motor ' + fd.get('merk') + ' ' + fd.get('pk').replace('.', ',') + 'pk'; }
      if (!type) return mis(c === 'zeil' ? 'Kies bij welke boot het zeil hoort.' : 'Kies het type.');
      if (c === 'zeil' && !fd.get('zsoort')) return mis('Kies de soort zeil.');
      const nrs = L.nummers(fd.get('nummer')); if (!nrs.length) return mis('Vul een nummer in.', $('[name=nummer]', f).closest('.veld'));
      if (!fd.get('loc')) return mis('Kies waar ' + C.lid + ' nu ligt.');
      const pas = leesPas(fd, mis); if (!pas) return;
      const soort = c === 'zeil' ? fd.get('zsoort') : '', dub = items(b => b.categorie === c && b.type === type && (b.soort || '') === soort && nrs.some(n => n.toLowerCase() === b.nummer.toLowerCase()));
      if (dub.length && zeker !== nrs.join()) { zeker = nrs.join(); return mis('Bestaat al: ' + dub.slice(0, 4).map(p => naam(p.b) + ' op ' + locNaam(p.b.locatie)).join(', ') + '. Klopt het toch? Tik dan nog een keer.', $('[name=nummer]', f).closest('.veld')); }
      const t = D.types.find(x => x.type === type), code = (s) => s.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 14);
      const its = nrs.map(n => Object.assign({ id: [c === 'zeil' ? 'ZEIL' : '', code(type), soort ? code(soort).slice(0, 5) : '', code(n), Math.random().toString(36).slice(2, 5).toUpperCase()].filter(Boolean).join('-'), categorie: c, type, soort, nummer: n, locatie: fd.get('loc'), sectie: t ? t.sectie : c === 'motor' || c === 'motorboot' ? 'Motor' : '', status: 'in de vloot' }, pas));
      await slaBeheer({ actie: 'toevoegen', items: its }, 'toegevoegd', '', fd.get('inz'));
      vorige[c] = { type: fd.get('type') === '__nieuw' ? type : fd.get('type'), merk: fd.get('merk'), pk: fd.get('pk'), zsoort: soort, loc: fd.get('loc'), open: $('details', f).open, pas: Object.assign({}, pas, { serienummer: '', opmerking: '' }) };
      const tekst = nrs.length === 1 ? naam(its[0]) + ' toegevoegd' : nrs.length + ' toegevoegd';
      if (nog) { scrToevoegen(q); window.scrollTo(0, 0); $('[name=nummer]').focus(); } else ga(its.length === 1 ? '#/boot/' + encodeURIComponent(its[0].id) : '#/vloot' + (c === 'boot' ? '' : '?cat=' + c));
      toast(tekst);
    };
  }
  function scrArtikel() {
    const cats = [...new Set(D.materiaal.artikelen.map(a => a.categorie))];
    app.innerHTML = kop('Ander materiaal toevoegen', { terug: '#/toevoegen', tabs: false }) + `<main class="smal"><form class="vorm" novalidate><p>Voor spullen die je per stuk telt en die geen eigen nummer hebben.</p>
      <label class="veld"><span>Soort</span><input name="categorie" list="cats" maxlength="40" placeholder="Bijvoorbeeld: Zwemvesten of Peddels"><datalist id="cats">${cats.map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
      <label class="veld"><span>Maat of omschrijving</span><input name="maat" maxlength="40" placeholder="Bijvoorbeeld: 15-25 kg"></label>${onderbalk('Toevoegen')}</form></main>`;
    const f = $('form'), mis = foutmelder(f);
    f.onsubmit = async (e) => { e.preventDefault(); const fd = new FormData(f), k = (fd.get('categorie') || '').trim(), m = (fd.get('maat') || '').trim(); if (!k || !m) return mis('Vul de soort en de maat of omschrijving in.');
      if (D.materiaal.artikelen.some(a => a.categorie.toLowerCase() === k.toLowerCase() && a.maat.toLowerCase() === m.toLowerCase())) return mis('Dit artikel staat er al in.');
      await Api.stuur({ actie: 'artikel', artikel: { id: Api.uid('ART').toUpperCase(), categorie: k, maat: m } }); D = Api.gegevens(); ga('#/materiaal'); toast(k + ' ' + m + ' toegevoegd'); };
  }
  function scrWijzigen(id) {
    const x = item(id); if (!x || !magMelden()) return x ? 0 : scrItem(id);
    const b = x.b, url = '#/boot/' + encodeURIComponent(id), z = b.categorie === 'zeil', uit = !L.inVloot(b);
    const types = [...new Set(D.types.filter(t => z ? ['boot', 'surf'].includes(t.categorie) : t.categorie === b.categorie).map(t => t.type).concat([b.type]))].sort(typeSort);
    app.innerHTML = kop('Gegevens wijzigen', { terug: url, sub: naam(b), tabs: false }) + `<main class="smal"><form class="vorm" novalidate>
      <div class="tweevak"><label class="veld"><span>Nummer</span><input name="nummer" maxlength="60" value="${esc(b.nummer)}"></label><label class="veld"><span>${z ? 'Van welke boot' : 'Type'}</span><select name="type">${types.map(t => `<option${t === b.type ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div>
      ${pasVelden(b, L.typeInfo(D, b))}<p class="stil">De QR-sticker blijft geldig, ook als je het nummer verandert.</p>${onderbalk('Opslaan')}</form>
      <section class="blok"><h2>${uit ? 'Uit de vloot' : 'Verkocht of afgeschreven?'}</h2>${uit ? `<p>Dit item staat niet meer in de lijsten.</p><button type="button" class="knop licht" id="terugvl">${ico('herstel')}Terugzetten in de vloot</button>` : `<p>Haal ${lid(b)} uit de vloot. De geschiedenis blijft bewaard.</p><button type="button" class="knop licht roodtekst" id="uitvl">${ico('archief')}Uit de vloot halen</button>`}</section></main>`;
    const f = $('form'), mis = foutmelder(f);
    if ($('#uitvl')) $('#uitvl').onclick = async () => { if (await uitVloot([id])) ga('#/vloot' + (b.categorie === 'boot' ? '' : '?cat=' + b.categorie)); };
    if ($('#terugvl')) $('#terugvl').onclick = async () => { await slaBeheer({ actie: 'wijzigen', ids: [id], velden: { status: 'in de vloot' } }, 'terug'); ga(url); toast(naam(b) + ' staat weer in de vloot'); };
    f.onsubmit = async (e) => {
      e.preventDefault(); const fd = new FormData(f), nr = (fd.get('nummer') || '').trim(); if (!nr) return mis('Vul een nummer in.');
      const v = leesPas(fd, mis); if (!v) return; v.nummer = nr; v.type = fd.get('type');
      const NAAM = { nummer: 'nummer', type: 'type', bouwjaar: 'bouwjaar', aanschafjaar: 'aanschafjaar', aanschafprijs: 'aanschafprijs', levensduur: 'levensduur', serienummer: 'serienummer', opmerking: 'opmerking' }, anders = Object.keys(v).filter(k => String(v[k]) !== String(b[k] == null ? '' : b[k]));
      if (!anders.length) { ga(url); return; }
      const velden = {}; anders.forEach(k => { velden[k] = v[k]; });
      const reden = anders.map(k => NAAM[k] + (b[k] ? ' van ' + b[k] : '') + ' naar ' + (v[k] === '' ? 'leeg' : v[k])).join(', ');
      await slaBeheer({ actie: 'wijzigen', ids: [id], velden }, 'gewijzigd', reden.charAt(0).toUpperCase() + reden.slice(1));
      ga(url + '/paspoort'); toast('Gegevens opgeslagen');
    };
  }

  // ---------- beheer ----------
  function scrBeheer() {
    const uit = [...D.per.values()].filter(p => !L.inVloot(p.b)), leeg = items(b => !b.bouwjaar && !b.aanschafjaar).length;
    app.innerHTML = kop('Vloot', { sub: 'Beheer', tab: 'vloot' }) + `<main class="breed">${vlootSegment('beheer')}
      <div class="beheer"><section class="blok"><h2>Toevoegen</h2><p>Een nieuwe boot, motor, surfset of nieuw zeil. Alleen het nummer en de locatie zijn nodig, de rest mag later.</p><div class="knoppen">${L.CAT_VOLGORDE.map(k => `<a class="knop licht" href="#/toevoegen?soort=${k}">${ico(L.CATEGORIE[k].icoon)}${L.CATEGORIE[k].een}</a>`).join('')}<a class="knop licht" href="#/toevoegen?soort=artikel">${ico('vest')}Ander materiaal</a></div></section>
      <section class="blok"><h2>QR-stickers</h2><p>Print de stickers voor boten, motoren of zeilen, of de code voor de materiaalopslag.</p><div class="knoppen"><a class="knop licht" href="#/stickers">${ico('printer')}Stickers maken</a></div></section>
      <section class="blok"><h2>Verplaatsen en opruimen</h2><p>Boten naar een andere locatie, of uit de vloot als ze verkocht of afgeschreven zijn.</p><div class="knoppen"><a class="knop licht" href="#/verplaatsen">${ico('wissel')}Boten verplaatsen</a><button type="button" class="knop licht roodtekst" data-doe="leegmaken">${ico('archief')}Nieuwe start: hele vloot eruit</button></div></section>
      <section class="blok"><h2>Gegevens</h2><p>${items(() => true).length} items in de vloot, ${D.meldingen.length} meldingen.${leeg ? ` Bij ${leeg} ontbreekt het bouwjaar en aanschafjaar.` : ''}</p>${TEST ? `<p>Dit is de testversie. Wat je hier doet, blijft op dit apparaat.</p><div class="knoppen"><button type="button" class="knop licht" data-doe="demoherstel">${ico('herstel')}Proefgegevens terugzetten</button></div>` : `<p class="stil">Codes, weekrooster, onderdelen, checklists, levensduur en nieuwprijzen pas je aan in de Google Sheet.</p><div class="knoppen"><button type="button" class="knop licht" data-doe="proefvullen">${ico('plus')}Proefgegevens toevoegen</button>${D.meldingen.some(m => /^demo/i.test(m.id)) || D.boten.some(b => /^demo/i.test(b.id)) ? `<button type="button" class="knop licht roodtekst" data-doe="proefwissen">${ico('prullenbak')}Proefgegevens weghalen</button>` : ''}</div><p class="stil" id="proefstand"></p>`}</section>
      ${uit.length ? `<details class="blok"><summary>Uit de vloot <small>${uit.length}</small></summary><div class="rijen">${uit.slice(0, 200).map(p => `<a class="rij" href="#/boot/${encodeURIComponent(p.b.id)}">${tagLos({ status: 'onb', b: p.b })}<span class="r-t"><b>${esc(L.typeNaam(p.b))}</b><small>${esc(locNaam(p.b.locatie))}</small></span>${ico('rechts')}</a>`).join('')}</div></details>` : ''}</div></main>`;
  }
  async function leegmaken() {
    const soort = await new Promise(res => { let u = null; venster(`${vKop('Hele vloot eruit')}<p>Voor een nieuwe start: alle gekozen items gaan uit de vloot. Daarna voeg je ze los toe met de juiste gegevens. De geschiedenis blijft in de Google Sheet staan.</p><form><fieldset><legend>Wat gaat eruit?</legend><div class="keuzes">${L.CAT_VOLGORDE.map(c => `<label class="keus"><input type="checkbox" name="c" value="${c}" checked><span>${L.CATEGORIE[c].meer} (${items(b => b.categorie === c).length})</span></label>`).join('')}</div></fieldset><label class="veld"><span>Typ LEEG om door te gaan</span><input name="ok" autocomplete="off" autocapitalize="characters"></label><div class="knoppen"><button class="knop rood" type="submit" disabled>Eruit halen</button><button type="button" class="knop licht" data-dicht>Annuleren</button></div></form>`, (d, dicht) => { const f = $('form', d); f.oninput = () => { $('.rood', f).disabled = f.ok.value.trim().toUpperCase() !== 'LEEG' || !$$('[name=c]:checked', f).length; }; f.onsubmit = (e) => { e.preventDefault(); u = $$('[name=c]:checked', f).map(x => x.value); dicht(); }; d.addEventListener('close', () => res(u)); }); });
    if (!soort) return;
    const ids = items(b => soort.includes(b.categorie)).map(p => p.b.id);
    for (let i = 0; i < ids.length; i += 200) await slaBeheer({ actie: 'wijzigen', ids: ids.slice(i, i + 200), velden: { status: 'uit de vloot' } }, 'uit', 'Nieuwe start van de vlootlijst');
    teken(true); toast(ids.length + ' items zijn uit de vloot');
  }
  // Zet de proefgegevens (bouwjaren, motoren, zeilen, historie) in de echte sheet, in porties
  async function proefVullen() {
    const P = window.DEMO_DATA(new Date()), st = $('#proefstand'), echt = (id) => !/^demo/i.test(id), heb = new Set(D.boten.map(b => b.id).filter(echt));
    const nieuw = P.boten.filter(b => !heb.has(b.id)), pas = P.boten.filter(b => heb.has(b.id) && b.bouwjaar && (!item(b.id).b.bouwjaar || item(b.id).b.opmerking === 'Proefgegevens')), ids = new Set(P.boten.map(b => b.id)), ms = P.meldingen.filter(m => ids.has(m.bootId)), log = P.materiaal.log;
    if (!(await vraag('Proefgegevens toevoegen', nieuw.length + ' zeilen en motoren, bij ' + pas.length + ' boten een bouwjaar en prijs, en ' + ms.length + ' meldingen met verzonnen namen. Proefmeldingen die er al in staan, worden vervangen. Dit duurt een paar minuten; houd de pagina open.', 'Toevoegen'))) return;
    const per = (l, n) => { const u = []; for (let i = 0; i < l.length; i += n) u.push(l.slice(i, i + n)); return u; }, taken = [{ actie: 'proefwissen' }];
    per(nieuw, 150).forEach(x => taken.push({ actie: 'toevoegen', items: x.map(b => Object.assign({ opmerking: 'Proefgegevens' }, b)) }));
    per(pas, 150).forEach(x => taken.push({ actie: 'paspoorten', items: x.map(b => ({ id: b.id, bouwjaar: b.bouwjaar, aanschafjaar: b.aanschafjaar, aanschafprijs: b.aanschafprijs, opmerking: 'Proefgegevens' })) }));
    per(ms, 250).forEach(x => taken.push({ actie: 'meldingen', meldingen: x.map(m => Object.assign({ week: L.weekLabel(m.datum, D.weken) }, m)) }));
    per(log, 200).forEach(x => taken.push({ actie: 'materiaal', regels: x }));
    for (let i = 0; i < taken.length; i++) { st.textContent = 'Bezig: stap ' + (i + 1) + ' van ' + taken.length; const r = await Api.post(taken[i]).catch(() => ({ ok: false, fout: 'geen verbinding' })); if (!r.ok) { st.textContent = 'Gestopt bij stap ' + (i + 1) + ': ' + (r.fout || 'onbekende fout') + '. Je kunt het opnieuw proberen, er ontstaan geen dubbele regels.'; return; } }
    try { D = await Api.ververs(); } catch (e) { } teken(true); toast('Proefgegevens toegevoegd');
  }
  function scrStickers(q) {
    const id = q.get('id'), cat = L.CATEGORIE[q.get('cat')] ? q.get('cat') : 'boot', loc = q.get('loc') || plek() || plekken()[0].id, type = q.get('type') || '', opslag = q.get('cat') === 'opslag';
    const basis = location.origin + location.pathname.replace(/index\.html$/, ''), incat = items(b => b.categorie === cat && b.locatie === loc);
    const l = id ? [item(id)].filter(Boolean) : incat.filter(p => !type || p.b.type === type).sort((a, b) => typeSort(a.b.type, b.b.type) || L.natuurlijk(a.b.soort || '', b.b.soort || '') || opNummer(a, b));
    const sticker = (url, t, s) => { const qr = window.qrcode(0, 'M'); qr.addData(url); qr.make(); return `<div class="sticker">${qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}<b>${esc(t)}</b><small>${esc(s)}</small></div>`; };
    app.innerHTML = kop('QR-stickers', { terug: id ? '#/boot/' + encodeURIComponent(id) : '#/beheer', tabs: false }) + `<main class="breed"><div class="nietprinten">${id ? '' : `<div class="filters"><label><span>Soort</span><select data-filter="cat">${L.CAT_VOLGORDE.map(c => `<option value="${c}"${!opslag && c === cat ? ' selected' : ''}>${L.CATEGORIE[c].meer}</option>`).join('')}<option value="opslag"${opslag ? ' selected' : ''}>Materiaalopslag</option></select></label>${opslag ? '' : `<label><span>Locatie</span><select data-filter="loc">${plekken().map(x => `<option value="${x.id}"${x.id === loc ? ' selected' : ''}>${esc(x.naam)}</option>`).join('')}</select></label><label><span>Type</span><select data-filter="type"><option value="">Alle types</option>${[...new Set(incat.map(p => p.b.type))].sort(typeSort).map(t => `<option${t === type ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`}</div>`}
      <button type="button" class="knop" data-doe="print">${ico('printer')}${opslag ? 'Print de codes' : 'Print ' + meer(l.length, 'sticker', 'stickers')}</button><p class="stil">De code blijft geldig als een boot verhuist of een ander nummer krijgt.${TEST ? ' Stickers uit de testversie openen de testversie.' : ''}</p></div>
      <div class="stickers">${opslag ? plekken().map(x => sticker(basis + '?m=' + encodeURIComponent(x.id), 'Materiaal', x.naam)).join('') : l.map(p => sticker(basis + '?b=' + encodeURIComponent(p.b.id), naam(p.b), 'Vinea materiaal, alleen voor staf')).join('') || '<p class="leeg">Niets gevonden met deze keuze.</p>'}</div></main>`;
  }

  // ---------- acties via knoppen (data-doe) ----------
  const DOE = {
    plek: (el) => { const id = el.dataset.id, n = el.dataset.naar; keuze = null; if (id) zetPlek(id); if (/[=/]$/.test(n) && n !== '#/') vervang(n + id); else if (location.hash === n || (!location.hash && n === '#/')) teken(true); else vervang(n); },
    zeil: (el) => zeilVenster(el.dataset.id),
    kiesaan: () => { keuze = keuze ? null : new Set(); teken(true); },
    kieszeil: (el) => { const id = el.dataset.id; if (keuze.has(id)) keuze.delete(id); else keuze.add(id); teken(true); },
    keuzenaar: (el) => zeilenNaar([...keuze], el.dataset.naar),
    zeilnaar: (el) => zeilenNaar([el.dataset.id], el.dataset.naar),
    zeilterug: (el) => zeilenNaar([el.dataset.id], el.dataset.naar),
    artikel: (el) => artikelVenster(el.dataset.id, el.dataset.loc),
    foto: (el) => venster(`<button type="button" class="rond fotodicht" data-dicht aria-label="Sluiten">${ico('kruis')}</button><img class="fotogroot" src="${$('img', el).src}" alt="Foto">`),
    alles: (el) => { $('#gesch').innerHTML = geschiedenis(item(el.dataset.id), true); },
    intrek: async (el) => { const id = el.dataset.id, boot = el.dataset.boot; if (!(await vraag('Melding intrekken', 'De melding telt dan niet meer mee. In de Google Sheet blijft hij staan.', 'Intrekken'))) return; await sla([{ bootId: boot, type: 'intrekking', refs: [id] }]); teken(true); toast('Melding ingetrokken'); },
    klus: async (el) => {
      if (!magMelden()) return; const a = el.dataset.actie, T = { opgepakt: ['Klus oppakken', 'Ik pak dit op', 'Wanneer doe je het?', 'Mag leeg blijven. Bijvoorbeeld: zaterdag in de werkplaats'], besteld: ['Onderdeel besteld', 'Besteld', 'Wat is er besteld, en wanneer komt het?', 'Mag leeg blijven'], teruggegeven: ['Klus teruggeven', 'Teruggeven', 'Wat is er al gedaan?', 'Mag leeg blijven'] }[a];
      const t = await vraag(T[0], '', T[1], { veld: T[2], hint: T[3] }); if (t === null) return;
      const r = await sla([{ bootId: el.dataset.boot, type: 'klus', actie: a, refs: [el.dataset.ref], beschrijving: t }]); teken(true); toast({ opgepakt: 'De klus staat op jouw naam', besteld: 'Staat als besteld', teruggegeven: 'De klus is weer vrij' }[a], { ongedaan: () => ongedaan(r) });
    },
    allebesteld: async (el) => { if (!magMelden()) return; const t = await vraag('Onderdeel besteld', '', 'Besteld', { veld: 'Wat is er besteld, en wanneer komt het?', hint: 'Mag leeg blijven' }); if (t === null) return; const r = await sla(el.dataset.refs.split(',').map(x => x.split('|')).map(([b, m]) => ({ bootId: b, type: 'klus', actie: 'besteld', refs: [m], beschrijving: t }))); teken(true); toast('Staat als besteld', { ongedaan: () => ongedaan(r) }); },
    staaf: (el) => { $$('.staaf').forEach(x => x.classList.toggle('aan', x === el)); $('#staaftekst').textContent = el.dataset.tekst; },
    print: () => window.print(),
    leegmaken, proefvullen: proefVullen,
    proefwissen: async (el) => { if (!(await vraag('Proefgegevens weghalen', 'Alle verzonnen zeilen, motoren, bouwjaren, prijzen en meldingen gaan uit de Google Sheet. Echte meldingen blijven staan.', 'Weghalen', { rood: true }))) return; el.disabled = true; el.textContent = 'Bezig…'; const r = await Api.post({ actie: 'proefwissen' }).catch(() => ({ ok: false, fout: 'Geen verbinding' })); if (!r.ok) { el.disabled = false; el.textContent = 'Opnieuw proberen'; return toast(r.fout || 'Dat lukte niet'); } D = await Api.ververs(); teken(true); toast('Proefgegevens zijn weg'); },
    demoherstel: async () => { if (!(await vraag('Proefgegevens terugzetten', 'Alles wat je op dit apparaat in de testversie hebt gedaan, wordt gewist.', 'Terugzetten'))) return; await Api.herstelDemo(); Api.wis(Api.P + 'recent'); D = await Api.ververs(); teken(true); toast('Proefgegevens teruggezet'); },
    wissel: () => { Api.wis(Api.P + 'user'); Api.wis(Api.P + 'recent'); ga('#/ik?code=1'); },
    uitloggen: () => { ['user', 'toegang', 'recent', 'loc'].forEach(k => Api.wis(Api.P + k)); Api.wisCache(); D = null; ga('#/'); toast('Je bent uitgelogd'); },
    opnieuw: (el) => Api.opnieuw(el.dataset.q),
    weggooien: async (el) => { if (await vraag('Melding weggooien', 'Deze melding is niet opgeslagen en gaat verloren.', 'Weggooien', { rood: true })) { await Api.weggooien(el.dataset.q); D = Api.gegevens(); teken(true); } }
  };
  document.addEventListener('click', (e) => {
    const r = e.target.closest('[data-ronde]'); if (r) Api.schrijf(Api.P + 'ronde', r.dataset.ronde);
    const t = e.target.closest('[data-terug]'); if (t && stapel.length > 1 && stapel[stapel.length - 2] === t.getAttribute('href')) { e.preventDefault(); history.back(); return; }
    const el = e.target.closest('[data-doe]'); if (el && DOE[el.dataset.doe] && Date.now() - opgeslagen > 300) DOE[el.dataset.doe](el);
  });
  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-filter]')) { const [p, qs] = location.hash.split('?'), q = new URLSearchParams(qs || ''), v = t.type === 'checkbox' ? (t.checked ? '1' : '') : t.value; if (v) q.set(t.dataset.filter, v); else q.delete(t.dataset.filter); if (t.dataset.filter === 'cat') q.delete('type'); const s = q.toString(); vervang(p + (s ? '?' + s : '')); }
    if (t.matches('[data-rolwissel]')) {
      const n = +t.value; keuze = null;
      if (!n) { Api.wis(Api.K.toegang); Api.wis(Api.P + 'user'); ga('#/'); return; }
      Api.schrijf(Api.K.toegang, { code: String(n), niveau: n, v: 4 }); Api.schrijf(Api.P + 'user', { naam: (user() || {}).naam || 'Tester', rol: ['', 'Instructeur', 'Zeilcoach', 'Kluscommissie', 'Beheerder'][n] });
      if (!D) D = await Api.ververs(); if (nodig(location.hash) > n || /^#\/ik/.test(location.hash)) ga('#/'); else teken(true);
    }
  });

  // ---------- navigatie ----------
  const stapel = [], hoogte = {};   // om bij "terug" weer op dezelfde plek in de lijst uit te komen
  const ga = (h) => { if ((location.hash || '#/') === h) teken(); else if (stapel.length > 1 && stapel[stapel.length - 2] === h) history.back(); else location.hash = h; };
  let vervangt = false; const vervang = (h) => { if (location.hash === h) teken(true); else { vervangt = true; stapel.pop(); location.replace(h); } };
  const blokken = {}, openStand = () => $$('details[data-k]').map(d => [d.dataset.k, d.open]), zetOpen = (l) => (l || []).forEach(([k, o]) => { const d = $(`details[data-k="${CSS.escape(k)}"]`); if (d) d.open = o; });
  function nodig(h) {
    const p = (h || '#/').slice(1).split('?')[0].split('/').filter(Boolean);
    if (p[0] === 'locatie' || (p[0] === 'materiaal' && p[1])) return 2;
    if (p[0] === 'klussen' || p[0] === 'verplaatsen' || p[0] === 'vloot' || p[2] === 'paspoort') return 3;
    if (['beheer', 'toevoegen', 'stickers'].includes(p[0]) || p[2] === 'wijzigen') return 4;
    return 1;
  }
  const FORMULIER = /^#\/(boot\/[^/]+\/(schade|reparatie|controle|wijzigen)|materiaal\/|verplaatsen|toevoegen|ik|stickers)/;
  function teken(zelfde) {
    const h = location.hash || '#/', [p, qs] = h.slice(1).split('?'), q = new URLSearchParams(qs || ''), s = p.split('/').filter(Boolean).map(decodeURIComponent);
    const y = window.scrollY, stand = openStand();
    document.body.classList.toggle('kiest', !!keuze && s[0] === 'zeilen');
    if (s[0] !== 'zeilen') keuze = null;
    if (s[0] !== 'ik' && s[2] !== 'controle') Api.wis(Api.P + 'ronde');
    if (s[0] === 'ik') scrIk(q);
    else if (!niveau() || !D) scrWelkom(s[0] === 'toegang' ? q.get('terug') : h);
    else if (nodig(h) > niveau()) { location.replace('#/ik?nodig=' + nodig(h) + '&terug=' + encodeURIComponent(h)); return; }
    else if (!s.length) { if (q.get('loc')) zetPlek(q.get('loc')); scrStart(); }
    else if (s[0] === 'boot' && s[2] === 'schade') scrSchade(s[1]);
    else if (s[0] === 'boot' && s[2] === 'reparatie') scrReparatie(s[1], q);
    else if (s[0] === 'boot' && s[2] === 'controle') scrControle(s[1]);
    else if (s[0] === 'boot' && s[2] === 'paspoort') scrPaspoort(s[1]);
    else if (s[0] === 'boot' && s[2] === 'wijzigen') scrWijzigen(s[1]);
    else if (s[0] === 'boot') scrItem(s[1]);
    else if (s[0] === 'zeilen') scrZeilen(q);
    else if (s[0] === 'materiaal' && ['tellen', 'verplaatsen'].includes(s[1])) scrMatLijst(s[1], q);
    else if (s[0] === 'materiaal') scrMateriaal(q);
    else if (s[0] === 'locatie') scrOverzicht(s[1]);
    else if (s[0] === 'klussen') scrKlussen(q);
    else if (s[0] === 'verplaatsen') scrVerplaatsen(q);
    else if (s[0] === 'vloot' && s[1] === 'vervanging') scrVervanging(q);
    else if (s[0] === 'vloot') scrVloot(q);
    else if (s[0] === 'toevoegen') scrToevoegen(q);
    else if (s[0] === 'beheer') scrBeheer();
    else if (s[0] === 'stickers') scrStickers(q);
    else scrStart();
    toonStand();
    if (zelfde) { zetOpen(stand); window.scrollTo(0, y); }
    const t = $('.kt h1'); document.title = (t ? t.textContent + ' · ' : '') + 'Materiaaloverzicht Vinea';
  }
  window.addEventListener('hashchange', () => {
    const h = location.hash || '#/', terug = !vervangt && stapel.length > 1 && stapel[stapel.length - 2] === h, stand = openStand();
    if (!vervangt) blokken[stapel[stapel.length - 1]] = stand;
    if (terug) stapel.pop(); else stapel.push(h);
    $$('dialog').forEach(d => d.close());
    teken(); zetOpen(vervangt ? stand : terug ? blokken[h] : null); vervangt = false; window.scrollTo(0, terug ? hoogte[h] || 0 : 0);
    if (Api.ouder(90)) ververs().catch(() => { });
  });
  window.addEventListener('scroll', () => { hoogte[location.hash || '#/'] = window.scrollY; }, { passive: true });

  // Het scherm bijwerken met nieuwe gegevens. Niet terwijl iemand iets invult, zoekt of net op een knop drukt.
  let vinger = 0;
  document.addEventListener('pointerdown', () => { vinger = Date.now(); }, { passive: true });
  ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => { vinger = 0; }, { passive: true }));
  function bijwerken() {
    if (Date.now() - vinger < 1500) { setTimeout(bijwerken, 250); return; }
    const z = $('.zoek input'), a = document.activeElement;
    if (!FORMULIER.test(location.hash) && !$('dialog[open]') && !(z && z.value) && !(a && a.matches('main input:not([type=checkbox]), main select, main textarea'))) teken(true);
  }

  breedScherm.addEventListener('change', bijwerken);   // telefoon gedraaid of venster breder gemaakt

  // Nieuwe gegevens ophalen op de achtergrond
  let haalt = false;
  async function ververs() {
    if (haalt || !niveau()) return; haalt = true;
    try {
      D = await Api.ververs(); bijwerken();
    } catch (e) {
      if (e.toegang) { D = null; Api.wis(Api.K.toegang); if (!/^#\/ik/.test(location.hash)) location.replace('#/ik?veranderd=1&terug=' + encodeURIComponent(location.hash || '#/')); }
      else if (e.uitleg && !D) app.innerHTML = `<main class="welkom"><p>${esc(e.message)}</p></main>`;
      else throw e;
    } finally { haalt = false; }
  }
  Api.naVersturen.push(() => {
    D = Api.gegevens() || D;
    if (!Api.stand().wacht) { $$('.wv').forEach(e => e.remove()); $$('.gb.wacht').forEach(e => e.classList.remove('wacht')); }
    if (Api.LIVE) setTimeout(() => ververs().catch(() => { }), 800);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Api.ouder(60)) ververs().catch(() => { }); });

  (async function start() {
    const z = new URLSearchParams(location.search), b = z.get('b'), m = z.get('m');
    if (b) history.replaceState(null, '', location.pathname + '#/boot/' + encodeURIComponent(b));
    else if (m) history.replaceState(null, '', location.pathname + '#/materiaal?loc=' + encodeURIComponent(m));
    stapel.push(location.hash || '#/');
    if (!niveau()) { teken(); return; }
    D = await Api.uitCache();
    if (D) { teken(); ververs().catch(() => { }); }
    else {
      app.innerHTML = `<main class="welkom"><img src="img/vinea-logo.svg" alt="Vinea" width="150" height="36"><p class="stil">Gegevens ophalen…</p></main>`;
      try { await ververs(); if (D) teken(); }
      catch (e) { app.innerHTML = `<main class="welkom"><img src="img/vinea-logo.svg" alt="Vinea" width="150" height="36"><h1>Geen verbinding</h1><p>De gegevens konden niet worden opgehaald. Heb je bereik?</p><button type="button" class="knop groot" onclick="location.reload()">Opnieuw proberen</button></main>`; }
    }
    Api.verstuur();
  })();

  // Zonder bereik openen, en vanzelf overstappen op een nieuwe versie van de site (niet terwijl iemand iets invult)
  if (cfg.SW !== false && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    const had = !!navigator.serviceWorker.controller; let nieuw = false;
    const wissel = () => { if (nieuw && !FORMULIER.test(location.hash) && !$('dialog[open]')) location.reload(); };
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { nieuw = true; wissel(); } });
    window.addEventListener('hashchange', () => setTimeout(wissel, 50));
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
      let t = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - t > 600000) { t = Date.now(); r.update().catch(() => { }); } });
    }).catch(() => { });
  }
})();
