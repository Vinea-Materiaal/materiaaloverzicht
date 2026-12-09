(function () {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const app = $('#app');

  let D = null;           // alle gegevens
  const ROLLEN = ['Instructeur', 'Schipper', 'Zeilcoach', 'HI', 'Kluscommissie', 'Beheerder'];
  const SOORTEN = { ontbreekt: 'Ontbreekt', kapot: 'Kapot', 'werkt slecht': 'Werkt slecht' };
  const OPLOSSING = { definitief: 'Definitief gerepareerd', tijdelijk: 'Tijdelijk opgelost', onderdeel: 'Lukt niet: onderdeel nodig' };
  const STAAT = { open: 'Open', tijdelijk: 'Tijdelijk opgelost', onderdeel: 'Onderdeel nodig', gerepareerd: 'Gerepareerd' };

  // ---------- gebruiker ----------
  function user() { try { return JSON.parse(localStorage.getItem('vm_user')) || memUser; } catch (e) { return memUser; } }
  let memUser = null;
  function clearUser() { memUser = null; try { localStorage.removeItem('vm_user'); } catch (e) { } }
  function setUser(u) { memUser = u; try { localStorage.setItem('vm_user', JSON.stringify(u)); } catch (e) { } }

  // ---------- toegang kluscommissie en beheer ----------
  // Eenvoudige drempel: een gedeelde code, onthouden op dit apparaat.
  // Toegang: { code, niveau } op dit apparaat. Het script controleert de code (en bij klussen/verplaatsen opnieuw).
  function toegang() { try { return JSON.parse(localStorage.getItem('vm_toegang')) || null; } catch (e) { return null; } }
  // 0 = geen toegang, 1 = instructeur, 2 = kader, 3 = klus, 4 = beheer
  function niveau() { const t = toegang(); return t && t.v === 4 ? t.niveau || 0 : 0; }
  const code = () => (toegang() || {}).code || '';
  function geenToegang() { try { localStorage.removeItem('vm_toegang'); } catch (e) { } toast('De toegangscode klopt niet meer. Vul hem opnieuw in.'); location.hash = '#/ik?terug=' + encodeURIComponent(location.hash); }
  const kader = () => niveau() >= 2, klus = () => niveau() >= 3, beheer = () => niveau() >= 4;
  const CODENAAM = ['', 'de instructeurscode', 'de kadercode', 'de kluscode', 'de beheercode'];
  const NIVNAAM = ['geen', 'instructeur', 'kader (overzicht)', 'kluscommissie (klussen)', 'beheer'];
  // Controleert een code: geeft niveau 0/1/2 terug, gooit een fout bij geen verbinding.
  async function codeNiveau(c) { return (await Api.check(c)) || 0; }
  function bewaarToegang(c, n) { try { localStorage.setItem('vm_toegang', JSON.stringify({ code: c, niveau: n, v: 4 })); localStorage.removeItem('vm_beheer'); } catch (err) { } }
  // Welke rol welke code nodig heeft (1 instructeurscode, 2 kadercode, 3 kluscode, 4 beheercode)
  const ROL_NIVEAU = { Instructeur: 1, Anders: 1, Schipper: 2, Zeilcoach: 2, HI: 3, Kluscommissie: 3, Beheerder: 4 };
  const rolNiveau = (rollen) => rollen.reduce((m, r) => Math.max(m, ROL_NIVEAU[r] || 1), 1);
  const opsom = (l) => l.length > 1 ? l.slice(0, -1).join(', ') + ' en ' + l[l.length - 1] : l[0];
  // Pop-up voor de toegangscode. Geeft {niveau, alleenInstructeur} terug, of null (annuleren).
  function codeVraag(nodig, rollen) {
    return new Promise((res) => {
      const o = document.createElement('div'); o.className = 'modal';
      o.innerHTML = `<form class="mbox"><b>Toegangscode</b><p class="cv-tekst"></p>
        <input type="password" name="code" autocomplete="off" required placeholder="Toegangscode">
        <div class="err hidden"></div>
        <div class="mrow"><button type="button" class="btn ghost" data-x>Annuleren</button><button class="btn" type="submit">Openen</button></div>
        <button type="button" class="linkbtn" data-i>Alleen de instructeurscode? Verder als instructeur</button></form>`;
      document.body.appendChild(o);
      const inp = $('input', o), er = $('.err', o), bt = $('button[type=submit]', o), li = $('[data-i]', o);
      let alleenInstr = false;
      const tekst = () => {
        $('.cv-tekst', o).textContent = 'Vul ' + CODENAAM[nodig] + ' in' + (alleenInstr ? ' om als instructeur verder te gaan.' : ' voor de rol' + (rollen.length > 1 ? 'len ' : ' ') + opsom(rollen) + '.') + ' Je telefoon onthoudt hem.';
        li.classList.toggle('hidden', nodig <= 1);
      };
      tekst(); inp.focus();
      const fout = (t) => { er.textContent = t; er.classList.remove('hidden'); bt.disabled = false; bt.textContent = 'Openen'; };
      $('[data-x]', o).onclick = () => { o.remove(); res(null); };
      li.onclick = () => {
        alleenInstr = true; nodig = 1; er.classList.add('hidden');
        if (niveau() >= 1) { o.remove(); return res({ niveau: niveau(), alleenInstructeur: true }); }
        tekst(); inp.value = ''; inp.focus();
      };
      $('form', o).onsubmit = async (e) => {
        e.preventDefault();
        const c = inp.value.trim(); if (!c) return;
        bt.disabled = true; bt.textContent = 'Controleren…';
        let n;
        try { n = await codeNiveau(c); } catch (err) { return fout('Geen verbinding. Probeer het opnieuw.'); }
        if (!n) return fout('Deze code klopt niet.');
        if (n < nodig) return fout('Deze code hoort bij een andere rol. Voor ' + opsom(rollen) + ' heb je ' + CODENAAM[nodig] + ' nodig.');
        bewaarToegang(c, n); o.remove(); res({ niveau: n, alleenInstructeur: alleenInstr });
      };
    });
  }
  // ---------- welkom (zonder code) ----------
  function scrWelkom(terug) {
    app.innerHTML = `<main class="welkom"><img class="wk-logo" src="img/vinea-logo.svg" alt="Vinea">
      <h1>Welkom op de materiaalbeheersite van Vinea Zeilscholen</h1>
      <p>Hier houden instructeurs en staf van Vinea bij hoe het met de boten en het materiaal gaat.</p>
      <a class="btn" href="#/ik?terug=${encodeURIComponent(terug || '#/')}">Ik ben instructeur of staf bij Vinea</a>
      <p class="meta">Ben je cursist, ouder of bezoeker? Dan hoef je hier niets te doen. Zie je schade aan een boot, meld het dan aan een instructeur.</p></main>`;
  }
  function scrCode(q) {
    const terug = q.get('terug') || '#/klussen';
    app.innerHTML = header('Toegang', 'Hogere toegangscode', '#/') + `<main><form class="form">
      <p>Voor deze pagina heb je een hogere toegangscode nodig. Het overzicht is voor schippers en zeilcoaches (kadercode), de klussenlijst en het verplaatsen van boten voor de hoofdinstructeur en de kluscommissie (kluscode), en het beheer voor de beheerder (beheercode). Je telefoon onthoudt de code.</p>
      <label class="fld">Toegangscode<input name="code" type="password" autocomplete="off" required></label>
      <div class="err hidden"></div><button class="btn" type="submit">Openen</button>
      <p class="meta">Een bootcontrole of schademelding doen kan met de instructeurscode, via de pagina van de boot.</p></form></main>` + nav('');
    $('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const c = new FormData(e.target).get('code').trim(), er = $('.err'), bt = $('button[type=submit]', e.target);
      bt.disabled = true; bt.textContent = 'Controleren…';
      let n = 0;
      try { n = await codeNiveau(c); } catch (err) { er.textContent = 'Geen verbinding. Probeer het opnieuw.'; er.classList.remove('hidden'); bt.disabled = false; bt.textContent = 'Openen'; return; }
      if (!n) { er.textContent = 'Deze code klopt niet.'; er.classList.remove('hidden'); bt.disabled = false; bt.textContent = 'Openen'; return; }
      bewaarToegang(c, n);
      if (!D) { try { await herlaad(); } catch (err) { } }
      location.hash = terug;
    });
  }

  // ---------- tijd en weken ----------
  const DAGEN = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
  const MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function isoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return { w: Math.ceil(((t - y0) / 86400000 + 1) / 7), y: t.getUTCFullYear() };
  }
  function weekLabel(date) {
    const d = new Date(date), s = ymd(d);
    const w = (D && D.weken || []).find(x => s >= x.van && s <= x.tot);
    if (w) return w.label;
    const iw = isoWeek(d);
    return 'Week ' + iw.w + " '" + String(iw.y).slice(2);
  }
  function dag(date) { const d = new Date(date); return DAGEN[d.getDay()] + ' ' + d.getDate() + ' ' + MAANDEN[d.getMonth()]; }
  function tijd(date) { const d = new Date(date); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  const nuWeek = () => weekLabel(new Date());
  const wk = (m) => m.week || weekLabel(m.datum);   // week waar de melding over gaat
  function weekKey(label) {   // om weken op volgorde te zetten
    const r = (D.weken || []).find(x => x.label === label); if (r) return r.van;
    const mm = /^Week (\d+) '(\d\d)$/.exec(label || ''); if (!mm) return '';
    const y = 2000 + +mm[2], w = +mm[1], j4 = new Date(Date.UTC(y, 0, 4)), dow = j4.getUTCDay() || 7;
    const ma = new Date(j4); ma.setUTCDate(j4.getUTCDate() - dow + 1 + (w - 1) * 7); return ma.toISOString().slice(0, 10);
  }
  function weekOpties() {
    const nu = nuWeek(), uit = [nu], vandaag = ymd(new Date());
    (D.weken || []).filter(w => w.van <= vandaag).sort((a, b) => a.van < b.van ? 1 : -1).forEach(w => { if (!uit.includes(w.label)) uit.push(w.label); });
    for (let i = 1; i <= 12; i++) { const d = new Date(); d.setDate(d.getDate() - 7 * i); const l = weekLabel(d); if (!uit.includes(l)) uit.push(l); }
    return uit.sort((a, b) => weekKey(a) < weekKey(b) ? 1 : -1);
  }

  // ---------- domeinlogica ----------
  const boot = (id) => D.boten.find(b => b.id === id);
  const bootNaam = (b) => b ? b.type + ' · ' + b.nummer : 'Onbekende boot';
  const locNaam = (id) => (D.locaties.find(l => l.id === id) || { naam: id }).naam;
  const actief = (b) => !/uit de vloot/i.test(b.status || '');
  function meldingenVan(id) { return D.meldingen.filter(m => m.bootId === id).sort((a, b) => a.datum < b.datum ? -1 : 1); }

  function gebreken(id) {
    const ms = meldingenVan(id), map = {};
    ms.forEach(m => {
      if (m.type === 'schade') map[m.id] = { m, staat: 'open', laatste: null, klus: {} };
      if (m.type === 'reparatie') (m.refs || []).forEach(r => { const g = map[r]; if (!g) return; g.staat = m.oplossing === 'definitief' ? 'gerepareerd' : m.oplossing; g.laatste = m; });
      if (m.type === 'klus') (m.refs || []).forEach(r => { const g = map[r]; if (!g) return; g.klus[m.actie] = m; if (m.actie === 'teruggegeven') delete g.klus.opgepakt; if (m.actie === 'opgepakt') delete g.klus.teruggegeven; });
    });
    return Object.values(map);
  }
  const openGebreken = (id) => gebreken(id).filter(g => g.staat !== 'gerepareerd');

  function status(id) {
    const ms = meldingenVan(id).filter(m => m.inzetbaar === 'ja' || m.inzetbaar === 'nee');
    if (!ms.length) return { s: 'onbekend', m: null };
    const m = ms[ms.length - 1];
    return { s: m.inzetbaar === 'ja' ? 'ja' : 'nee', m };
  }
  const gecontroleerd = (id) => meldingenVan(id).some(m => ['schade', 'reparatie', 'controle'].includes(m.type) && wk(m) === nuWeek());

  // ---------- weergave-hulpjes ----------
  function badge(st) {
    if (st.s === 'ja') return '<span class="badge ok">Inzetbaar</span>';
    if (st.s === 'nee') return '<span class="badge nee">Niet inzetbaar</span>';
    return '<span class="badge onb">Status onbekend</span>';
  }
  const wie = (m) => esc(m.naam) + (m.rol ? ' (' + esc(m.rol) + ')' : '');
  function header(title, sub, back) {
    const u = user();
    return `<header class="top"><div class="top-in">
      ${back ? `<a class="back" href="${back}" aria-label="Terug">‹</a>` : `<a class="logo" href="#/" aria-label="Start"><img src="img/vinea-logo-wit.svg" alt="Vinea"></a>`}
      <div class="tt"><div class="t1">${esc(title)}</div>${sub ? `<div class="t2">${esc(sub)}</div>` : ''}</div>
      ${location.hash.indexOf('#/ik') === 0 ? '' : `<a class="who" href="#/ik">${u ? esc(u.naam) : 'Wie ben je?'}</a>`}</div></header>`;
  }
  function demoBanner() {
    if (Api.LIVE) return D && D.offline ? '<div class="banner warn">Geen verbinding. Je ziet de laatst opgehaalde gegevens. Nieuwe meldingen worden verstuurd zodra je weer bereik hebt.</div>' : '';
    return '<div class="banner">Demo: voorbeeldgegevens met verzonnen namen. Jouw meldingen worden alleen op dit apparaat bewaard.' + (beheer() ? ' <a href="#/beheer">Demo herstellen</a>' : '') + '</div>';
  }
  const typeVolgorde = (a, b) => (/motor|surf/i.test(a) - /motor|surf/i.test(b));
  function gekozenLoc() { let l = ''; try { l = localStorage.getItem('vm_loc') || ''; } catch (e) { } return D.locaties.some(x => x.id === l) ? l : ''; }
  function kiesLoc(l) { try { localStorage.setItem('vm_loc', l); } catch (e) { } }
  function locKeuze(actief, href) {
    return `<div class="lockeuze">${D.locaties.map(l => `<a class="${actief === l.id ? 'on' : ''}" href="${href(l.id)}" data-loc="${l.id}">${esc(l.naam)}</a>`).join('')}</div>`;
  }
  function nav(active) {
    if (!D) return '';
    const l = gekozenLoc() || (D.locaties[0] ? D.locaties[0].id : '');
    const it = (h, t, k) => `<a href="${h}" class="${active === k ? 'on' : ''}">${t}</a>`;
    return `<nav class="tabbar">${it('#/', '<b>⌂</b>Start', 'start')}${kader() ? it('#/locatie/' + l, '<b>▦</b>Overzicht', 'over') : ''}${klus() ? it('#/klussen', '<b>🔧</b>Klussen', 'klus') : ''}${beheer() ? it('#/beheer', '<b>⚙</b>Beheer', 'beheer') : ''}</nav>`;
  }
  function gebrekKaart(g, opts) {
    opts = opts || {};
    const m = g.m, b = boot(m.bootId);
    const cls = { open: 'c-open', tijdelijk: 'c-tmp', onderdeel: 'c-part' }[g.staat] || '';
    const extra = [];
    if (g.laatste && g.staat !== 'open') extra.push(`${STAAT[g.staat]}: ${esc(g.laatste.beschrijving || '')} <span class="meta">${wie(g.laatste)} · ${esc(wk(g.laatste))}</span>`);
    if (g.klus.opgepakt) extra.push(`🔧 Opgepakt door ${wie(g.klus.opgepakt)} <span class="meta">${dag(g.klus.opgepakt.datum)}</span>`);
    if (g.klus.teruggegeven) extra.push(`↩ Teruggegeven door ${wie(g.klus.teruggegeven)}${g.klus.teruggegeven.beschrijving ? ': ' + esc(g.klus.teruggegeven.beschrijving) : ''} <span class="meta">${dag(g.klus.teruggegeven.datum)}</span>`);
    if (g.klus.besteld) extra.push(`📦 Onderdeel besteld${g.klus.besteld.beschrijving ? ': ' + esc(g.klus.besteld.beschrijving) : ''} <span class="meta">${wie(g.klus.besteld)} · ${dag(g.klus.besteld.datum)}</span>`);
    return `<div class="card ${cls}">
      ${opts.toonBoot ? `<a class="cb" href="#/boot/${esc(b.id)}">${esc(bootNaam(b))} <small>${esc(locNaam(b.locatie))}</small></a>` : ''}
      <div class="ch"><b>${esc(SOORTEN[m.soort] || 'Gebrek')} · ${esc(m.onderdeel || 'Onbekend onderdeel')}</b><span class="pill p-${g.staat}">${STAAT[g.staat]}</span></div>
      <div>${esc(m.beschrijving)}</div>
      ${m.foto ? `<img class="thumb" src="${esc(m.foto)}" alt="Foto bij melding" data-zoom>` : ''}
      <div class="meta">Gemeld door ${wie(m)} · ${esc(wk(m))}${wk(m) !== weekLabel(m.datum) ? ' · ingevoerd ' + dag(m.datum) : ' · ' + dag(m.datum)}</div>
      ${extra.map(x => `<div class="sub">${x}</div>`).join('')}
      ${opts.knoppen || ''}
    </div>`;
  }

  // ---------- schermen ----------
  function scrStart() {
    const u = user();
    const locs = D.locaties.map(l => {
      const bs = D.boten.filter(b => b.locatie === l.id && actief(b));
      const ja = bs.filter(b => status(b.id).s === 'ja').length, nee = bs.filter(b => status(b.id).s === 'nee').length;
      return `<a class="loc" href="#/locatie/${l.id}"><div><b>${esc(l.naam)}</b><div class="meta">${bs.length} items in de vloot</div></div>
        <div class="nums"><span class="n ok">${ja}</span><span class="n nee">${nee}</span></div></a>`;
    }).join('');
    const loc = D.locaties.length === 1 ? D.locaties[0].id : gekozenLoc();
    const perType = {};
    D.boten.filter(b => actief(b) && b.locatie === loc).forEach(b => (perType[b.type] = perType[b.type] || []).push(b));
    const kiezen = Object.keys(perType).sort(typeVolgorde).map(t => `<div class="tgroup"><div class="tl">${esc(t)}</div><div class="chips">${perType[t].map(b => {
      const s = status(b.id).s; return `<a class="bchip s-${s}" href="#/boot/${esc(b.id)}">${esc(b.nummer)}</a>`;
    }).join('')}</div></div>`).join('');
    app.innerHTML = header(cfgNaam(), 'Vinea Zeilscholen') + demoBanner() + `<main>
      <section class="hero"><h1>Hoi${u ? ' ' + esc(u.naam) : ''}!</h1>
      <p>Scan de QR-code op een boot om hem te bekijken of iets te melden. Hieronder kun je ook zelf een boot kiezen.</p>
      <div class="meta">Het is nu: <b>${esc(nuWeek())}</b></div></section>
      ${D.locaties.length > 1 ? `<h2>Locatie</h2>${locKeuze(loc, l => '#/?loc=' + l)}` : ''}
      ${!loc ? '<p class="leeg">Kies hierboven je locatie. Je telefoon onthoudt de keuze.</p>' : `
      ${kader() ? `<a class="loc" href="#/locatie/${loc}" style="margin-top:12px"><div><b>Overzicht ${esc(locNaam(loc))}</b><div class="meta">Aantallen per type, bestellijst en wat er nog bekeken moet worden</div></div><div class="nums">${(() => { const bs = D.boten.filter(b => b.locatie === loc && actief(b)); return `<span class="n ok">${bs.filter(b => status(b.id).s === 'ja').length}</span><span class="n nee">${bs.filter(b => status(b.id).s === 'nee').length}</span>`; })()}</div></a>` : ''}
      <h2>Algemeen materiaal</h2>${matBlok(loc)}
      <h2>Boten · kies een boot</h2><div class="legenda"><span><i class="sq s-ja"></i>Inzetbaar</span><span><i class="sq s-nee"></i>Niet inzetbaar</span><span><i class="sq s-onbekend"></i>Nog niet bekend</span></div>${kiezen}`}
      ${beheer() ? '' : `<p class="meta" style="margin-top:28px;text-align:center"><a href="#/ik">Andere rol of hogere toegangscode? Tik hier of rechtsboven op je naam.</a></p>`}
    </main>` + nav('start');
  }
  const cfgNaam = () => (window.APP_CONFIG && APP_CONFIG.NAAM) || 'Materiaaloverzicht';

  function scrLocatie(lid) {
    kiesLoc(lid);
    const bs = D.boten.filter(b => b.locatie === lid && actief(b));
    const types = {};
    bs.forEach(b => (types[b.type] = types[b.type] || []).push(b));
    let tot = { n: 0, ja: 0, nee: 0, onb: 0, nc: 0 };
    const rows = Object.keys(types).sort(typeVolgorde).map(t => {
      const L = types[t]; const c = { n: L.length, ja: 0, nee: 0, onb: 0, nc: 0 };
      L.forEach(b => { const s = status(b.id).s; c[s === 'ja' ? 'ja' : s === 'nee' ? 'nee' : 'onb']++; if (!gecontroleerd(b.id)) c.nc++; });
      Object.keys(tot).forEach(k => tot[k] += c[k === 'n' ? 'n' : k]);
      const chips = L.map(b => `<a class="bchip s-${status(b.id).s}${gecontroleerd(b.id) ? '' : ' nc'}" href="#/boot/${esc(b.id)}">${esc(b.nummer)}</a>`).join('');
      return `<details class="trow"><summary><span class="tn">${esc(t)}</span><span class="tc">${c.n}</span><span class="tc"><i class="g">${c.ja}</i></span><span class="tc">${c.nee ? `<i class="r">${c.nee}</i>` : '–'}</span><span class="tc">${c.nc || '–'}</span></summary><div class="chips pad">${chips}</div></details>`;
    }).join('');
    const alle = bs.flatMap(b => openGebreken(b.id));
    const nietInz = bs.filter(b => status(b.id).s === 'nee');
    const onderdeel = alle.filter(g => g.staat === 'onderdeel');
    const tijdelijk = alle.filter(g => g.staat === 'tijdelijk');
    const nwk = nuWeek();
    const dezeWeek = D.meldingen.filter(m => { const b = boot(m.bootId); return b && b.locatie === lid && wk(m) === nwk; });
    const cnt = (t) => dezeWeek.filter(m => m.type === t).length;
    const regel = (g) => { const b = boot(g.m.bootId); return `<a class="li" href="#/boot/${esc(b.id)}"><b>${esc(bootNaam(b))}</b> · ${esc(g.m.onderdeel)}<span class="meta"> · sinds ${esc(wk(g.m))}${g.klus.besteld ? ' · besteld' : ''}</span></a>`; };
    app.innerHTML = header('Overzicht ' + locNaam(lid), nwk) + demoBanner() + `<main>
      ${D.locaties.length > 1 ? locKeuze(lid, l => '#/locatie/' + l) : ''}
      <div class="stats"><div><b>${tot.ja}</b><span>inzetbaar</span></div><div><b class="r">${tot.nee}</b><span>niet inzetbaar</span></div><div><b>${tot.n - tot.nc}/${tot.n}</b><span>deze week gecontroleerd</span></div></div>
      <h2>Per boottype</h2>
      <div class="ttable"><div class="thead"><span class="tn">Type</span><span class="tc">Totaal</span><span class="tc">Inzetbaar</span><span class="tc">Niet</span><span class="tc">Nog niet gecontroleerd</span></div>${rows}</div>
      <p class="meta">Tik op een boottype om de boten te zien. Een gestippelde rand betekent: deze week nog niet gecontroleerd.</p>
      <h2>Niet inzetbaar <small>wat is er nodig</small></h2>
      ${nietInz.length ? nietInz.map(b => { const g = openGebreken(b.id); return `<a class="li" href="#/boot/${esc(b.id)}"><b>${esc(bootNaam(b))}</b> · ${g.length ? g.map(x => esc(x.m.onderdeel) + ' (' + STAAT[x.staat].toLowerCase() + ')').join(', ') : 'zie bootpagina'}</a>`; }).join('') : '<p class="leeg">Alle boten zijn inzetbaar.</p>'}
      <h2>Onderdeel nodig <small>bestellijst</small></h2>
      ${onderdeel.length ? onderdeel.map(regel).join('') : '<p class="leeg">Niets te bestellen.</p>'}
      <h2>Tijdelijk opgelost <small>nog echt maken</small></h2>
      ${tijdelijk.length ? tijdelijk.map(regel).join('') : '<p class="leeg">Geen tijdelijke oplossingen.</p>'}
      <h2>Deze week</h2>
      <p>${cnt('schade')} schademeldingen · ${cnt('reparatie')} reparaties · ${cnt('controle')} controles</p>
      <h2>Algemeen materiaal</h2>${matBlok(lid)}
    </main>` + nav('over');
  }

  function scrBoot(id) {
    const b = boot(id);
    if (!b) { app.innerHTML = header('Niet gevonden', '', '#/') + `<main><p>Deze QR-code hoort niet bij een bekende boot (${esc(id)}).</p></main>`; return; }
    kiesLoc(b.locatie);
    const st = status(id), og = openGebreken(id);
    const ms = meldingenVan(id).slice().reverse();
    const perWeek = [];
    ms.forEach(m => { const w = wk(m); let g = perWeek.find(x => x.w === w); if (!g) perWeek.push(g = { w, ms: [] }); g.ms.push(m); });
    perWeek.sort((a, b) => weekKey(a.w) < weekKey(b.w) ? 1 : -1);
    const ref = {}; D.meldingen.forEach(m => ref[m.id] = m);
    const ev = (m) => {
      let t, cls;
      if (m.type === 'schade') { t = (SOORTEN[m.soort] || 'Schade') + ' · ' + m.onderdeel; cls = 'dmg'; }
      else if (m.type === 'reparatie') { const r = (m.refs || []).map(x => ref[x] && ref[x].onderdeel).filter(Boolean); t = (OPLOSSING[m.oplossing] || 'Reparatie') + ' · ' + (r.join(', ') || m.onderdeel || 'los'); cls = m.oplossing === 'definitief' ? 'fix' : 'tmp'; }
      else if (m.type === 'controle') { t = m.soort === 'bootcontrole' ? 'Bootcontrole' : 'Controle: alles in orde'; cls = m.soort === 'bootcontrole' && /niet in orde/i.test(m.beschrijving || '') ? 'tmp' : 'ok'; }
      else if (m.type === 'verplaatsing') { t = 'Verplaatst van ' + locNaam(m.soort) + ' naar ' + locNaam(m.actie); cls = 'verpl'; }
      else { const r = (m.refs || []).map(x => ref[x] && ref[x].onderdeel).filter(Boolean); t = ({ besteld: 'Onderdeel besteld', opgepakt: 'Klus opgepakt', teruggegeven: 'Klus teruggegeven' }[m.actie] || 'Klus') + ' · ' + r.join(', '); cls = 'klus'; }
      return `<div class="ev ${cls}${m._wacht ? ' wacht' : ''}"><b>${esc(t)}</b>${m.beschrijving ? `<div>${esc(m.beschrijving)}</div>` : ''}${m.foto ? `<img class="thumb" src="${esc(m.foto)}" alt="Foto" data-zoom>` : ''}
        <div class="meta">${wie(m)} · ${wk(m) !== weekLabel(m.datum) ? 'ingevoerd ' : ''}${dag(m.datum)} ${tijd(m.datum)}${m.inzetbaar ? ' · inzetbaar: ' + m.inzetbaar : ''}${m._wacht ? ' · wordt nog verstuurd' : ''}</div></div>`;
    };
    app.innerHTML = header(bootNaam(b), locNaam(b.locatie) + ' · ' + b.sectie, kader() ? '#/locatie/' + b.locatie : '#/') + demoBanner() + `<main>
      <section class="status s-${st.s}">${badge(st)}
        <div class="meta">${st.m ? 'Oordeel van ' + wie(st.m) + ' · ' + dag(st.m.datum) + ' · ' + wk(st.m) : 'Er is nog geen melding voor deze boot.'}</div>
        <div class="meta">${gecontroleerd(id) ? '✓ Deze week bekeken' : '○ Deze week nog niet bekeken'}</div></section>
      <div class="actions">
        <a class="btn" href="#/boot/${esc(id)}/schade">+ Schademelding</a>
        <a class="btn dark" href="#/boot/${esc(id)}/reparatie">✓ Reparatiemelding</a>
        <a class="btn ghost" href="#/boot/${esc(id)}/controle">Bootcontrole</a>
        ${klus() ? `<a class="btn ghost" href="#/verplaatsen?boot=${encodeURIComponent(id)}">⇄ Verplaatsen naar andere locatie</a>` : ''}
      </div>
      <h2>Open meldingen <small>${og.length}</small></h2>
      ${og.length ? og.map(g => gebrekKaart(g)).join('') : '<p class="leeg">Geen openstaande meldingen.</p>'}
      <h2>Geschiedenis</h2>
      ${perWeek.length ? perWeek.map(g => `<div class="wk">${esc(g.w)}</div>${g.ms.map(ev).join('')}`).join('') : '<p class="leeg">Nog niets gemeld.</p>'}
    </main>` + nav('');
  }

  // ---------- formulieren ----------
  function vraagInzetbaar(def) {
    return `<fieldset class="ask"><legend>Is de boot nu inzetbaar?</legend><div class="seg">
      <label><input type="radio" name="inzetbaar" value="ja" ${def === 'ja' ? 'checked' : ''} required><span>Ja</span></label>
      <label class="neeopt"><input type="radio" name="inzetbaar" value="nee" ${def === 'nee' ? 'checked' : ''}><span>Nee</span></label></div></fieldset>`;
  }
  const fotoVeld = () => `<label class="fld">Foto (optioneel)<input type="file" name="foto" accept="image/*"><div class="fprev"></div></label>`;
  function onderdeelVeld(b) {
    const lijst = (D.onderdelen[b.type] || []).slice();
    return `<label class="fld">Onderdeel<select name="onderdeel" required><option value="">Kies een onderdeel…</option>${lijst.map(o => `<option>${esc(o)}</option>`).join('')}<option value="__anders">Anders: zelf invullen…</option></select></label>
      <label class="fld anders hidden">Welk onderdeel?<input name="onderdeel_anders" placeholder="Bijvoorbeeld: klemmetje voorlandvast"></label>`;
  }

  function eisGebruiker(next) {
    if (user()) return true;
    location.hash = '#/ik?terug=' + encodeURIComponent(next || location.hash);
    return false;
  }

  function scrForm(id, soort, q) {
    if (!eisGebruiker()) return;
    const b = boot(id); if (!b) return scrBoot(id);
    const u = user(), og = openGebreken(id);
    let body = '';
    if (soort === 'schade') {
      body = `<fieldset><legend>Wat is er aan de hand?</legend><div class="seg">${Object.keys(SOORTEN).map((k, i) => `<label><input type="radio" name="soort" value="${k}" ${i === 1 ? 'checked' : ''}><span>${SOORTEN[k]}</span></label>`).join('')}</div></fieldset>
        ${onderdeelVeld(b)}
        <label class="fld">Beschrijving<textarea name="beschrijving" rows="4" required placeholder="Wat is er precies mis? Tip: tik op de microfoon van je toetsenbord om in te spreken."></textarea></label>
        ${fotoVeld()}${vraagInzetbaar('')}`;
    } else if (soort === 'reparatie') {
      const pre = (q.get('ref') || '').split(',');
      body = `<fieldset><legend>Welke melding los je op?</legend>${og.length ? og.map(g => `<label class="opt"><input type="checkbox" name="refs" value="${esc(g.m.id)}" ${pre.includes(g.m.id) ? 'checked' : ''}><span><b>${esc(g.m.onderdeel)}</b> · ${esc(g.m.beschrijving)}<br><small>${STAAT[g.staat]} · ${wie(g.m)} · ${esc(wk(g.m))}</small></span></label>`).join('') : '<p class="leeg">Er staan geen meldingen open.</p>'}
        <label class="opt"><input type="checkbox" name="los" value="1" ${og.length ? '' : 'checked'}><span>Iets anders gerepareerd dat niet gemeld was</span></label></fieldset>
        <div class="losdeel ${og.length ? 'hidden' : ''}">${onderdeelVeld(b)}</div>
        <fieldset><legend>Hoe is het opgelost?</legend><div class="seg col">${Object.keys(OPLOSSING).map((k, i) => `<label><input type="radio" name="oplossing" value="${k}" ${i === 0 ? 'checked' : ''}><span>${OPLOSSING[k]}</span></label>`).join('')}</div></fieldset>
        <label class="fld">Wat heb je gedaan?<textarea name="beschrijving" rows="3" required placeholder="Bijvoorbeeld: nieuwe joystick uit de werkplaats gemonteerd."></textarea></label>
        ${fotoVeld()}${vraagInzetbaar('')}`;
    } else {
      body = `<p>Je bevestigt dat je de boot hebt nagelopen en geen nieuwe gebreken hebt gevonden.</p>
        ${og.length ? `<div class="meta">Nog open op deze boot:</div>${og.map(g => `<div class="mini c-${g.staat}">${esc(g.m.onderdeel)} · ${STAAT[g.staat]}</div>`).join('')}` : ''}
        <label class="fld">Opmerking (optioneel)<input name="beschrijving" placeholder="Bijvoorbeeld: tape zit nog goed"></label>
        ${vraagInzetbaar('ja')}`;
    }
    const titel = { schade: 'Schademelding', reparatie: 'Reparatiemelding', controle: 'Controle' }[soort];
    app.innerHTML = header(titel, bootNaam(b), '#/boot/' + id) + `<main><form class="form" novalidate>${body}
      <label class="fld">Week<select name="week">${weekOpties().map(w => `<option ${w === nuWeek() ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select><small class="meta" style="font-weight:400">Te laat? Kies de week waarin het gebeurde.</small></label>
      <div class="by">Melding door <b>${esc(u.naam)}</b> (${esc(u.rol)}) · <a href="#/ik?terug=${encodeURIComponent(location.hash)}">wijzig</a></div>
      <div class="err hidden"></div>
      <button class="btn" type="submit">Opslaan</button></form></main>`;
    const f = $('form');
    bindOnderdeel(f);
    const los = $('[name=los]', f);
    if (los) los.addEventListener('change', () => $('.losdeel', f).classList.toggle('hidden', !los.checked));
    bindFoto(f);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(f), err = $('.err', f);
      const fout = (t) => { err.textContent = t; err.classList.remove('hidden'); err.scrollIntoView({ block: 'center' }); };
      const m = { bootId: id, week: fd.get('week') || nuWeek(), type: soort, naam: u.naam, rol: u.rol, beschrijving: (fd.get('beschrijving') || '').trim(), inzetbaar: fd.get('inzetbaar') || '', refs: [], soort: '', onderdeel: '', oplossing: '', actie: '', foto: f._foto || '' };
      if (!m.inzetbaar) return fout('Geef aan of de boot nu inzetbaar is.');
      if (soort === 'schade') {
        m.soort = fd.get('soort'); m.onderdeel = leesOnderdeel(fd);
        if (!m.onderdeel) return fout('Kies het onderdeel, of vul het zelf in.');
        if (!m.beschrijving) return fout('Beschrijf kort wat er mis is.');
      }
      if (soort === 'reparatie') {
        m.refs = fd.getAll('refs'); m.oplossing = fd.get('oplossing');
        if (fd.get('los')) { m.onderdeel = leesOnderdeel(fd); if (!m.onderdeel) return fout('Kies welk onderdeel je hebt gerepareerd.'); }
        if (!m.refs.length && !fd.get('los')) return fout('Kies welke melding je oplost, of vink "iets anders gerepareerd" aan.');
        if (!m.beschrijving) return fout('Beschrijf kort wat je hebt gedaan.');
      }
      const btn = $('button[type=submit]', f); btn.disabled = true; btn.textContent = 'Bezig met opslaan…';
      const r = await Api.addMelding(m);
      await herlaad();
      toast(r.wachtrij ? 'Bewaard. Wordt verstuurd zodra je bereik hebt.' : 'Melding opgeslagen');
      location.hash = '#/boot/' + id;
    });
  }
  // ---------- bootcontrole met checklist ----------
  const KAT = ['Drijvers', 'Trampoline', 'Roerbladen', 'Joystick', 'Want / stagen', 'Voorstag', 'Grootzeil', 'Grootschoot', 'Fokkenschoot', 'Trapeze'];
  const ZB = ['Romp', 'Lensdop', 'Roer', 'Zwaard', 'Want / stagen', 'Grootzeil', 'Grootschoot', 'Fokkenschoot', 'Hangbanden'];
  const MOTOR = ['Starter / trekkoord', 'Dodemansknop', 'Schakelbak', 'Koelwater', 'Schroef', 'Brandstofleiding'];
  const CHECKLIST = {
    'Optimist': ['Drijfzakken', 'Romp', 'Roer', 'Zwaard', 'Schoot'],
    'Open Bic': ['Romp', 'Roer', 'Zwaard', 'Mast', 'Schoot'],
    'Laser Pico': ['Romp', 'Lensdop', 'Roer', 'Zwaard', 'Mast', 'Grootschoot'],
    'Topaz Uno': ZB, 'Topaz Tres': ZB, 'RS Feva': ZB, 'Laser Vago': ZB, 'Bahia': ZB,
    'Valk': ['Romp', 'Lensdop', 'Roer', 'Zwaard', 'Want / stagen', 'Grootzeil', 'Val', 'Grootschoot', 'Fokkenschoot', 'Anker'],
    'Topaz 16': KAT, 'Topaz 14': KAT, 'Dart 16': KAT,
    'Hobie T1': ['Drijvers', 'Trampoline', 'Roerbladen', 'Joystick', 'Crossbar', 'Want / stagen', 'Grootzeil', 'Grootschoot'],
    'Hobie Catsy': ['Drijvers', 'Trampoline', 'Roerbladen', 'Joystick', 'Want / stagen', 'Grootzeil', 'Grootschoot'],
    'Surfset': ['Plank', 'Mastvoet', 'Vin', 'Uphaul', 'Zeil'],
    'Motorboot': ['Romp', 'Lek', 'Stuur', 'Brandstoftank', 'Anker', 'Peddel', 'Landvast'],
    'Buitenboordmotor': MOTOR
  };
  function checklist(type) {
    if (CHECKLIST[type]) return CHECKLIST[type];
    if (/^Motor /.test(type)) return MOTOR;
    return (D.onderdelen[type] || []).slice(0, 8);
  }
  let smNr = 0;
  function smBlok(b, punt, verwijderbaar) {
    const n = ++smNr, lijst = (D.onderdelen[b.type] || []).slice();
    if (punt && !lijst.includes(punt)) lijst.unshift(punt);
    const opts = (punt ? '' : '<option value="">Kies een onderdeel…</option>') + lijst.map(o => `<option ${o === punt ? 'selected' : ''}>${esc(o)}</option>`).join('') + '<option value="__anders">Anders: zelf invullen…</option>';
    return `<div class="sm" data-n="${n}">
      <div class="sm-kop"><b>Schademelding</b>${verwijderbaar ? '<button type="button" class="linkbtn sm-weg">Verwijderen</button>' : ''}</div>
      <div class="seg">${Object.keys(SOORTEN).map((k, i) => `<label><input type="radio" name="soort-${n}" value="${k}" ${i === 1 ? 'checked' : ''}><span>${SOORTEN[k]}</span></label>`).join('')}</div>
      <label class="fld">Onderdeel<select class="sm-ond">${opts}</select></label>
      <label class="fld hidden sm-and">Welk onderdeel?<input class="sm-andin" placeholder="Bijvoorbeeld: klemmetje voorlandvast"></label>
      <label class="fld">Wat is er mis?<textarea class="sm-besch" rows="3" placeholder="Beschrijf het zo precies mogelijk. Tip: inspreken kan met de microfoon van je toetsenbord."></textarea></label>
      <label class="fld">Foto (optioneel)<input type="file" accept="image/*" class="sm-foto"><div class="fprev"></div></label></div>`;
  }
  function bindSm(el) {
    const sel = $('.sm-ond', el); sel.addEventListener('change', () => $('.sm-and', el).classList.toggle('hidden', sel.value !== '__anders'));
    const inp = $('.sm-foto', el);
    inp.addEventListener('change', async () => {
      const file = inp.files[0]; if (!file) return;
      const prev = $('.fprev', el); prev.textContent = 'Foto verkleinen…';
      el._foto = await verklein(file, 1000, 0.6);
      prev.innerHTML = `<img src="${el._foto}" alt="Voorbeeld"><small>${Math.round(el._foto.length * 0.75 / 1024)} kB</small>`;
    });
  }
  function scrControle(id) {
    if (!eisGebruiker()) return;
    const b = boot(id); if (!b) return scrBoot(id);
    const u = user(), og = openGebreken(id), punten = checklist(b.type);
    app.innerHTML = header('Bootcontrole', bootNaam(b), '#/boot/' + id) + `<main><form class="form" novalidate>
      <p>Loop de boot langs. <b>Vink alleen aan wat níét in orde is.</b> Per aangevinkt punt maak je één of meer schademeldingen.</p>
      ${og.length ? `<fieldset><legend>Al gemeld · kijk of het nog zo is</legend>${og.map(g => `<div class="algemeld c-${g.staat}"><div><b>${esc(g.m.onderdeel)}</b> · ${esc(g.m.beschrijving)}<br><small>${STAAT[g.staat]} · ${wie(g.m)} · ${esc(wk(g.m))}</small></div>
        <div class="seg"><label><input type="radio" name="g-${esc(g.m.id)}" value="nog" checked><span>Nog steeds zo</span></label><label><input type="radio" name="g-${esc(g.m.id)}" value="opgelost"><span>Opgelost</span></label></div></div>`).join('')}</fieldset>` : ''}
      <fieldset><legend>Checklist ${esc(b.type)}</legend>
      ${punten.map((p, i) => `<div class="cpunt" data-p="${esc(p)}"><label class="opt"><input type="checkbox" class="cchk"><span><b>${esc(p)}</b> <small class="cnok hidden">niet in orde</small></span></label>
        <div class="sms"></div><button type="button" class="linkbtn smplus hidden">+ Nog een schademelding bij ${esc(p)}</button></div>`).join('')}
      <div id="extra"></div>
      <button type="button" class="btn ghost" id="anders">+ Ander onderdeel niet in orde</button></fieldset>
      ${vraagInzetbaar('ja')}
      <label class="fld">Week<select name="week">${weekOpties().map(w => `<option ${w === nuWeek() ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select></label>
      <div class="by">Controle door <b>${esc(u.naam)}</b> (${esc(u.rol)}) · <a href="#/ik?terug=${encodeURIComponent(location.hash)}">wijzig</a></div>
      <div class="err hidden"></div>
      <button class="btn" type="submit" id="opslaan">Alles in orde, opslaan</button></form></main>`;
    const f = $('form'), btn = $('#opslaan');
    let inzetGekozen = false;
    $$('[name=inzetbaar]', f).forEach(r => r.addEventListener('change', () => { inzetGekozen = true; }));
    const bijwerken = () => {
      const aantal = $$('.sm', f).length, opg = $$('.algemeld input[value=opgelost]:checked', f).length;
      btn.textContent = aantal ? `Opslaan (${aantal} schademelding${aantal > 1 ? 'en' : ''})` : opg ? 'Opslaan' : 'Alles in orde, opslaan';
      if (!inzetGekozen) { const ja = $('[name=inzetbaar][value=ja]', f); ja.checked = !aantal; if (aantal) $$('[name=inzetbaar]', f).forEach(r => r.checked = false); }
    };
    const voegToe = (doel, punt, weg) => {
      doel.insertAdjacentHTML('beforeend', smBlok(b, punt, weg));
      const el = doel.lastElementChild; bindSm(el);
      const w = $('.sm-weg', el); if (w) w.addEventListener('click', () => { el.remove(); bijwerken(); });
      bijwerken(); return el;
    };
    $$('.cpunt', f).forEach(c => {
      const chk = $('.cchk', c), sms = $('.sms', c), plus = $('.smplus', c);
      chk.addEventListener('change', () => {
        $('.cnok', c).classList.toggle('hidden', !chk.checked); plus.classList.toggle('hidden', !chk.checked); c.classList.toggle('nok', chk.checked);
        if (chk.checked) { if (!sms.children.length) { const el = voegToe(sms, c.dataset.p, false); $('.sm-besch', el).focus(); } }
        else { sms.innerHTML = ''; bijwerken(); }
      });
      plus.addEventListener('click', () => { const el = voegToe(sms, c.dataset.p, true); $('.sm-besch', el).focus(); });
    });
    $('#anders').addEventListener('click', () => { const el = voegToe($('#extra'), '', true); el.classList.add('extra'); $('.sm-ond', el).focus(); });
    $$('.algemeld input', f).forEach(r => r.addEventListener('change', bijwerken));
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(f), err = $('.err', f);
      const fout = (t, el) => { err.textContent = t; err.classList.remove('hidden'); (el || err).scrollIntoView({ block: 'center' }); };
      const inzetbaar = fd.get('inzetbaar') || '', week = fd.get('week') || nuWeek();
      const basis = { bootId: id, week, naam: u.naam, rol: u.rol, inzetbaar, refs: [], soort: '', onderdeel: '', oplossing: '', actie: '', foto: '' };
      const schades = [];
      for (const el of $$('.sm', f)) {
        let ond = $('.sm-ond', el).value; if (ond === '__anders') ond = $('.sm-andin', el).value.trim();
        const besch = $('.sm-besch', el).value.trim();
        if (!ond) return fout('Kies bij elke schademelding het onderdeel.', el);
        if (!besch) return fout('Beschrijf bij elke schademelding wat er mis is (' + ond + ').', el);
        schades.push(Object.assign({}, basis, { type: 'schade', soort: $('input[type=radio]:checked', el).value, onderdeel: ond, beschrijving: besch, foto: el._foto || '' }));
      }
      if (!inzetbaar) return fout('Geef aan of de boot nu inzetbaar is.', $('.ask', f));
      const opgelost = og.filter(g => fd.get('g-' + g.m.id) === 'opgelost');
      const reps = opgelost.map(g => Object.assign({}, basis, { type: 'reparatie', refs: [g.m.id], oplossing: 'definitief', beschrijving: 'Bij de bootcontrole bleek dit in orde.' }));
      const tel = {}; schades.forEach(m => { tel[m.onderdeel] = (tel[m.onderdeel] || 0) + 1; });
      const nok = Object.keys(tel).map(k => tel[k] > 1 ? k + ' (' + tel[k] + '×)' : k);
      const samenvatting = (nok.length ? 'Niet in orde: ' + nok.join(', ') : 'Alles in orde') + (opgelost.length ? '. Opgelost: ' + opgelost.map(g => g.m.onderdeel).join(', ') : '');
      const controle = Object.assign({}, basis, { type: 'controle', soort: 'bootcontrole', beschrijving: samenvatting });
      const lijst = reps.concat(schades, [controle]), t0 = Date.now();
      lijst.forEach((m, i) => { m.id = 'm-' + (t0 + i).toString(36) + '-' + Math.random().toString(36).slice(2, 7); m.datum = new Date(t0 + i).toISOString(); });
      btn.disabled = true; btn.textContent = schades.some(m => m.foto) ? 'Opslaan en foto\'s versturen…' : 'Bezig met opslaan…';
      let r = await Api.addMeldingen(lijst), wacht = false;
      if (!r.ok && /verbinding/i.test(r.fout || '')) { for (const m of lijst) { const x = await Api.addMelding(m); if (x.wachtrij) wacht = true; } r = { ok: true }; }
      if (!r.ok) { btn.disabled = false; bijwerken(); return fout(r.fout || 'Opslaan lukte niet. Probeer het opnieuw.'); }
      await herlaad();
      toast(wacht ? 'Bewaard. Wordt verstuurd zodra je bereik hebt.' : schades.length ? 'Bootcontrole en ' + schades.length + ' schademelding' + (schades.length > 1 ? 'en' : '') + ' opgeslagen' : 'Bootcontrole opgeslagen');
      location.hash = '#/boot/' + id;
    });
  }

  function bindOnderdeel(f) {
    $$('select[name=onderdeel]', f).forEach(s => s.addEventListener('change', () => $('.anders', f).classList.toggle('hidden', s.value !== '__anders')));
  }
  function leesOnderdeel(fd) { const v = fd.get('onderdeel'); return v === '__anders' ? (fd.get('onderdeel_anders') || '').trim() : (v || ''); }
  function bindFoto(f) {
    const inp = $('input[type=file]', f); if (!inp) return;
    inp.addEventListener('change', async () => {
      const file = inp.files[0]; if (!file) return;
      const prev = $('.fprev', f); prev.textContent = 'Foto verkleinen…';
      f._foto = await verklein(file, 1000, 0.6);
      prev.innerHTML = `<img src="${f._foto}" alt="Voorbeeld"><small>${Math.round(f._foto.length * 0.75 / 1024)} kB</small>`;
    });
  }
  function verklein(file, max, q) {
    return new Promise((res) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        res(c.toDataURL('image/jpeg', q));
      };
      img.onerror = () => res('');
      img.src = url;
    });
  }

  function scrIk(q) {
    const u = user() || { naam: '', rol: '' };
    const terug = q.get('terug') || '#/';
    const niv = NIVNAAM[niveau()];
    app.innerHTML = header('Wie ben je?', '', user() && niveau() ? terug : '') + `<main>
      ${user() ? `<div class="ingelogd">Ingelogd als <b>${esc(u.naam)}</b> (${esc(u.rol)})<br><span class="meta">Toegang: ${niv}</span></div>` : (niveau() ? `<div class="ingelogd"><span class="meta">Toegang op deze telefoon: ${niv}</span></div>` : '')}
      <form class="form">
      <p>Vul één keer je naam en rol in. Je telefoon onthoudt dit, en het komt bij elke melding te staan zodat anderen weten wie ze kunnen bellen.</p>
      <label class="fld">Naam<input name="naam" value="${esc(u.naam)}" required autocomplete="given-name" placeholder="Voornaam en eventueel achternaam"></label>
      <fieldset><legend>Rol <small class="meta" style="font-weight:400">(meerdere mogelijk)</small></legend><div class="seg wrap">${ROLLEN.map(r => `<label><input type="checkbox" name="rol" value="${r}" ${(u.rol || '').split(', ').includes(r) ? 'checked' : ''}><span>${r}</span></label>`).join('')}</div>
        <p class="meta" style="margin:8px 0 0">Na "Verder" vraagt de site de code die bij je rol hoort: instructeur de instructeurscode, schipper en zeilcoach de kadercode, HI en kluscommissie de kluscode, beheerder de beheercode.</p></fieldset>
      <div class="meta">Week: <b>${esc(nuWeek())}</b> (gaat automatisch)</div>
      <div class="err hidden"></div>
      <button class="btn" type="submit">Verder</button></form>
      ${user() || niveau() ? `<div class="actions" style="margin-top:22px">
        ${user() ? '<button class="btn ghost" id="wissel">Andere gebruiker</button>' : ''}
        <button class="btn ghost" id="uitlog" style="color:var(--r);border-color:var(--r)">Uitloggen</button>
        <p class="meta">"Andere gebruiker" wist alleen naam en rollen. "Uitloggen" wist ook de toegangscode op deze telefoon. Meldingen blijven altijd bewaard.</p></div>` : ''}
    </main>`;
    const ws = $('#wissel'); if (ws) ws.addEventListener('click', () => { clearUser(); toast('Vul de nieuwe gebruiker in'); scrIk(q); });
    const ul = $('#uitlog'); if (ul) ul.addEventListener('click', () => { clearUser(); try { localStorage.removeItem('vm_beheer'); localStorage.removeItem('vm_toegang'); } catch (e) { } Api.wisCache(); D = null; toast('Je bent uitgelogd'); location.hash = '#/'; route(); });
    $('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target), naam = (fd.get('naam') || '').trim();
      let rollen = fd.getAll('rol');
      if (!naam || !rollen.length) { const er = $('.err'); er.textContent = 'Vul je naam in en kies minstens één rol.'; er.classList.remove('hidden'); return; }
      const nodig = rolNiveau(rollen);
      if (nodig > niveau()) {
        const hoog = rollen.filter(x => (ROL_NIVEAU[x] || 1) > niveau());
        const r = await codeVraag(nodig, hoog.length ? hoog : rollen);
        if (r === null) return;
        if (r.alleenInstructeur) {
          rollen = rollen.filter(x => (ROL_NIVEAU[x] || 1) <= niveau());
          if (!rollen.length) rollen = ['Instructeur'];
          toast('Opgeslagen als ' + rollen.join(', '));
        } else toast('Toegang: ' + NIVNAAM[r.niveau]);
      }
      setUser({ naam, rol: rollen.join(', ') });
      if (!D) { try { await herlaad(); } catch (err) { if (err.toegang) { geenToegang(); return; } } }
      if (location.hash === terug) route(); else location.hash = terug;
    });
  }

  function scrKlussen(q) {
    const loc = q.get('loc') || '', filt = q.get('f') || 'alle';
    let lijst = D.boten.filter(b => actief(b) && (!loc || b.locatie === loc)).flatMap(b => openGebreken(b.id));
    const nietInz = (g) => status(g.m.bootId).s === 'nee';
    const mijnNaam = (m) => !!user() && m.naam.trim().toLowerCase() === user().naam.trim().toLowerCase();
    const F = { alle: () => true, nee: nietInz, onderdeel: g => g.staat === 'onderdeel', tijdelijk: g => g.staat === 'tijdelijk', vrij: g => !g.klus.opgepakt, mijn: g => !!(g.klus.opgepakt && mijnNaam(g.klus.opgepakt)), per: () => true };
    lijst = lijst.filter(F[filt] || F.alle);
    lijst.sort((a, b) => (nietInz(b) - nietInz(a)) || (a.m.datum < b.m.datum ? -1 : 1));
    const fl = (k, t) => `<a class="fchip ${filt === k ? 'on' : ''}" href="#/klussen?f=${k}${loc ? '&loc=' + loc : ''}">${t}</a>`;
    const u = user();
    app.innerHTML = header('Klussenlijst', 'Voor de kluscommissie') + demoBanner() + `<main>
      <p>Alle openstaande gebreken, met de boten die niet inzetbaar zijn bovenaan. Pak een klus op, meld dat een onderdeel besteld is of meld de reparatie.</p>
      <a class="btn ghost" href="#/verplaatsen${loc ? '?van=' + loc : ''}" style="margin-bottom:12px">⇄ Boten verplaatsen (bijv. naar de winterstalling)</a>
      <div class="filters">${fl('alle', 'Alles')}${fl('nee', 'Boot niet inzetbaar')}${fl('onderdeel', 'Onderdeel nodig')}${fl('tijdelijk', 'Tijdelijk opgelost')}${fl('vrij', 'Nog niet opgepakt')}</div>
      <div class="filters">${fl('mijn', '👤 Mijn klussen')}${fl('per', '👥 Per klusser')}</div>
      ${D.locaties.length > 1 ? `<div class="filters">${['', ...D.locaties.map(l => l.id)].map(l => `<a class="fchip ${loc === l ? 'on' : ''}" href="#/klussen?f=${filt}${l ? '&loc=' + l : ''}">${l ? esc(locNaam(l)) : 'Alle locaties'}</a>`).join('')}</div>` : ''}
      <div class="meta">${lijst.length} klussen${filt === 'mijn' ? ' op naam van ' + esc(u ? u.naam : '?') : ''}</div>
      ${filt === 'per' ? perKlusser(lijst) : lijst.map(kaart).join('') || '<p class="leeg">Geen klussen met dit filter.</p>'}
    </main>` + nav('klus');
    function perKlusser(L) {
      const groep = {};
      L.forEach(g => { const k = g.klus.opgepakt ? g.klus.opgepakt.naam : ''; (groep[k] = groep[k] || []).push(g); });
      const namen = Object.keys(groep).filter(Boolean).sort();
      if (groep['']) namen.push('');
      return namen.map(n => `<h2>${n ? esc(n) : 'Nog niet opgepakt'} <small>${groep[n].length}</small></h2>${groep[n].map(kaart).join('')}`).join('') || '<p class="leeg">Geen klussen.</p>';
    }
    function kaart(g) { return gebrekKaart(g, {
        toonBoot: true, knoppen: `<div class="kb">${nietInz(g) ? '<span class="pill p-nee">Boot niet inzetbaar</span>' : ''}
          ${g.klus.opgepakt ? '' : `<button class="sbtn" data-actie="opgepakt" data-ref="${esc(g.m.id)}" data-boot="${esc(g.m.bootId)}">🔧 Ik pak dit op</button>`}
          ${g.klus.besteld ? '' : `<button class="sbtn" data-actie="besteld" data-ref="${esc(g.m.id)}" data-boot="${esc(g.m.bootId)}">📦 Onderdeel besteld</button>`}
          ${g.klus.opgepakt && mijnNaam(g.klus.opgepakt) ? `<button class="sbtn" data-actie="teruggegeven" data-ref="${esc(g.m.id)}" data-boot="${esc(g.m.bootId)}">↩ Klus teruggeven</button>` : ''}
          <a class="sbtn" href="#/boot/${esc(g.m.bootId)}/reparatie?ref=${esc(g.m.id)}">✓ Gerepareerd</a></div>`
      }); }
    $$('[data-actie]').forEach(bt => bt.addEventListener('click', async () => {
      if (!eisGebruiker()) return;
      const actie = bt.dataset.actie;
      const T = { besteld: ['Onderdeel besteld', 'Wat is er besteld, en wanneer wordt het geleverd? (optioneel)'], opgepakt: ['Klus oppakken', 'Opmerking (optioneel), bijvoorbeeld wanneer je het doet'], teruggegeven: ['Klus teruggeven', 'Waarom geef je hem terug, en wat is er al gedaan? (optioneel)'] }[actie];
      const notitie = await vraag(T[0], T[1]);
      if (notitie === null) return;
      bt.disabled = true;
      const uu = user();
      const res = await Api.addMelding({ bootId: bt.dataset.boot, week: nuWeek(), type: 'klus', actie, refs: [bt.dataset.ref], naam: uu.naam, rol: uu.rol, beschrijving: notitie.trim(), inzetbaar: '', soort: '', onderdeel: '', oplossing: '', foto: '' }, code());
      if (!res.ok) { if (res.code === 'toegang') return geenToegang(); toast(res.fout || 'Opslaan mislukt'); bt.disabled = false; return; }
      await herlaad(); toast({ besteld: 'Gemarkeerd als besteld', opgepakt: 'Klus staat op jouw naam', teruggegeven: 'Klus teruggegeven' }[actie]); route();
    }));
  }

  // ---------- algemeen materiaal ----------
  const MAT_SOORT = { telling: 'Geteld', uit: 'Uit gebruik', terug: 'Terug in gebruik', erbij: 'Aangeschaft', verplaatst: 'Verplaatst' };
  const art = (id) => D.materiaal.artikelen.find(a => a.id === id) || { id, categorie: '', maat: id };
  const artNaam = (id) => { const a = art(id); return a.categorie ? a.categorie + ' · ' + a.maat : id; };
  function voorraad() {
    const v = {}, tel = {};
    const zet = (l, a, n) => { (v[l] = v[l] || {})[a] = n; };
    const get = (l, a) => (v[l] && v[l][a]) || 0;
    D.materiaal.log.slice().sort((x, y) => x.datum < y.datum ? -1 : 1).forEach(r => {
      if (r.soort === 'telling') { zet(r.locatie, r.artikel, r.aantal); if (!tel[r.locatie] || tel[r.locatie].datum < r.datum) tel[r.locatie] = r; }
      else if (r.soort === 'uit') zet(r.locatie, r.artikel, Math.max(0, get(r.locatie, r.artikel) - r.aantal));
      else if (r.soort === 'terug' || r.soort === 'erbij') zet(r.locatie, r.artikel, get(r.locatie, r.artikel) + r.aantal);
      else if (r.soort === 'verplaatst') { zet(r.locatie, r.artikel, Math.max(0, get(r.locatie, r.artikel) - r.aantal)); zet(r.naar, r.artikel, get(r.naar, r.artikel) + r.aantal); }
    });
    return { get, tel };
  }
  const minimum = (l, a) => { const m = D.materiaal.minimum.find(x => x.locatie === l && x.artikel === a); return m ? m.minimum : 0; };
  const perCat = () => { const c = {}; D.materiaal.artikelen.forEach(a => (c[a.categorie] = c[a.categorie] || []).push(a)); return c; };

  const MAT_ICOON = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 8 12 4l8.5 4-8.5 4-8.5-4Z"/><path d="M3.5 12 12 16l8.5-4"/><path d="M3.5 16 12 20l8.5-4"/></svg>';
  function matBlok(loc) {
    if (D.materiaal.ontbreekt || !D.materiaal.artikelen.length) return '';
    const V = voorraad(), t = V.tel[loc], cats = perCat();
    const items = Object.keys(cats).map(c => {
      const tot = cats[c].reduce((s, a) => s + V.get(loc, a.id), 0);
      const laag = cats[c].some(a => minimum(loc, a.id) && V.get(loc, a.id) < minimum(loc, a.id));
      return `<span class="mb-i${laag ? ' laag' : ''}"><b>${t || tot ? tot : '–'}</b>${esc(c)}</span>`;
    }).join('');
    return `<a class="matblok" href="#/materiaal?loc=${loc}"><div class="mb-kop">${MAT_ICOON}<b>Algemeen materiaal</b><span class="pijl">›</span></div>
      <div class="mb-items">${items}</div><div class="meta">${t ? 'Laatst geteld: ' + dag(t.datum) + ' door ' + esc(t.naam) : 'Nog niet geteld'}</div></a>`;
  }

  function scrMateriaal(q) {
    const loc = q.get('loc') && D.locaties.some(l => l.id === q.get('loc')) ? q.get('loc') : (gekozenLoc() || D.locaties[0].id);
    kiesLoc(loc);
    if (D.materiaal.ontbreekt) { app.innerHTML = header('Algemeen materiaal', locNaam(loc), '#/') + '<main><p class="leeg">Algemeen materiaal is nog niet beschikbaar. Het script in de sheet moet eerst worden bijgewerkt.</p></main>' + nav('mat'); return; }
    const V = voorraad(), t = V.tel[loc], cats = perCat();
    const log = D.materiaal.log.filter(r => r.locatie === loc || r.naar === loc).sort((x, y) => x.datum < y.datum ? 1 : -1).slice(0, 25);
    const tabel = Object.keys(cats).map(c => `<div class="matcat"><div class="tl">${esc(c)}</div>${cats[c].map(a => {
      const n = V.get(loc, a.id), min = minimum(loc, a.id), laag = min && n < min;
      return `<div class="matrij${laag ? ' laag' : ''}"><span>${esc(a.maat)}</span><b>${t || n ? n : '–'}</b>${min ? `<small>min. ${min}</small>` : '<small></small>'}</div>`;
    }).join('')}</div>`).join('');
    const alle = kader() ? `<h2>Alle locaties</h2><div class="scrollx"><table class="mattab"><tr><th></th>${D.locaties.map(l => `<th>${esc(l.naam)}</th>`).join('')}<th>Totaal</th></tr>
      ${D.materiaal.artikelen.map(a => { let tot = 0; const cells = D.locaties.map(l => { const n = V.get(l.id, a.id); tot += n; const laag = minimum(l.id, a.id) && n < minimum(l.id, a.id); return `<td class="${laag ? 'laag' : ''}">${n || '–'}</td>`; }).join(''); return `<tr><td>${esc(artNaam(a.id))}</td>${cells}<td><b>${tot}</b></td></tr>`; }).join('')}</table></div>` : '';
    const regel = (r) => `<div class="ev mat-${r.soort}"><b>${MAT_SOORT[r.soort] || r.soort}${r.soort === 'telling' ? '' : ' · ' + r.aantal + '×'} ${esc(artNaam(r.artikel))}${r.soort === 'telling' ? ': ' + r.aantal : ''}${r.soort === 'verplaatst' ? ' · ' + esc(locNaam(r.locatie)) + ' → ' + esc(locNaam(r.naar)) : ''}</b>${r.opmerking ? `<div>${esc(r.opmerking)}</div>` : ''}<div class="meta">${wie(r)} · ${dag(r.datum)} · ${esc(r.week || weekLabel(r.datum))}</div></div>`;
    // tellingen samenvatten: één regel per telmoment
    const samen = []; log.forEach(r => { const p = samen[samen.length - 1]; if (r.soort === 'telling' && p && p.soort === 'telling' && p.datum === r.datum && p.naam === r.naam) p.n++; else samen.push(Object.assign({ n: 1 }, r)); });
    app.innerHTML = header('Algemeen materiaal', locNaam(loc), '#/') + demoBanner() + `<main>
      ${locKeuze(loc, l => '#/materiaal?loc=' + l)}
      <p class="meta" style="margin-top:10px">${t ? 'Laatst geteld: ' + dag(t.datum) + ' door ' + wie(t) : 'Hier is nog niet geteld. Begin het seizoen met een telling.'}</p>
      <div class="actions">
        <a class="btn" href="#/materiaal/uit?loc=${loc}">− Uit gebruik melden (kapot of kwijt)</a>
        <a class="btn ghost" href="#/materiaal/terug?loc=${loc}">+ Terug in gebruik (gemaakt of gevonden)</a>
        ${kader() ? `<div class="drie"><a class="sbtn" href="#/materiaal/tellen?loc=${loc}">Tellen</a><a class="sbtn" href="#/materiaal/verplaatsen?loc=${loc}">⇄ Verplaatsen</a><a class="sbtn" href="#/materiaal/erbij?loc=${loc}">＋ Aangeschaft</a></div>` : ''}
      </div>
      <h2>Aantallen ${esc(locNaam(loc))}</h2>${tabel}
      ${alle}
      <h2>Logboek</h2>${samen.map(r => r.soort === 'telling' && r.n > 1 ? `<div class="ev mat-telling"><b>Telling: ${r.n} artikelen geteld</b>${r.opmerking ? `<div>${esc(r.opmerking)}</div>` : ''}<div class="meta">${wie(r)} · ${dag(r.datum)} · ${esc(r.week || weekLabel(r.datum))}</div></div>` : regel(r)).join('') || '<p class="leeg">Nog niets vastgelegd.</p>'}
    </main>` + nav('mat');
  }

  function scrMatForm(soort, q) {
    if (!eisGebruiker()) return;
    const loc = q.get('loc') || gekozenLoc() || D.locaties[0].id, V = voorraad(), cats = perCat(), u = user();
    const titel = { uit: 'Uit gebruik melden', terug: 'Terug in gebruik', erbij: 'Aangeschaft', tellen: 'Tellen', verplaatsen: 'Materiaal verplaatsen' }[soort];
    if (!titel) return scrMateriaal(q);
    const kies = `<label class="fld">Artikel<select name="artikel" required><option value="">Kies…</option>${Object.keys(cats).map(c => `<optgroup label="${esc(c)}">${cats[c].map(a => `<option value="${esc(a.id)}">${esc(c)} · ${esc(a.maat)} (nu ${V.get(loc, a.id)})</option>`).join('')}</optgroup>`).join('')}</select></label>
      <label class="fld">Aantal<input name="aantal" type="number" min="1" max="999" value="1" inputmode="numeric" required></label>`;
    const lijst = (vul) => Object.keys(cats).map(c => `<div class="matcat"><div class="tl">${esc(c)}</div>${cats[c].map(a => `<label class="matin"><span>${esc(a.maat)}${vul ? '' : ` <small class="meta">(nu ${V.get(loc, a.id)})</small>`}</span><input type="number" min="0" max="9999" inputmode="numeric" name="n_${esc(a.id)}" value="${vul && V.tel[loc] ? V.get(loc, a.id) : ''}" placeholder="0"></label>`).join('')}</div>`).join('');
    let body = '';
    if (soort === 'uit') body = kies + `<fieldset><legend>Waarom?</legend><div class="seg">${['Kapot', 'Kwijt', 'Anders'].map((r, i) => `<label><input type="radio" name="reden" value="${r}" ${i === 0 ? 'checked' : ''}><span>${r}</span></label>`).join('')}</div></fieldset>
      <label class="fld">Toelichting (optioneel)<input name="opmerking" placeholder="Bijvoorbeeld: rits stuk, scheur in de mouw"></label>`;
    if (soort === 'terug') body = kies + `<label class="fld">Toelichting (optioneel)<input name="opmerking" placeholder="Bijvoorbeeld: gerepareerd, teruggevonden"></label>`;
    if (soort === 'erbij') body = kies + `<label class="fld">Toelichting (optioneel)<input name="opmerking" placeholder="Bijvoorbeeld: nieuw besteld via kantoor"></label>`;
    if (soort === 'tellen') body = `<p>Tel alles wat op ${esc(locNaam(loc))} ligt en vul per artikel het aantal in. Lege velden tellen als 0. ${V.tel[loc] ? 'De huidige aantallen staan al ingevuld.' : ''}</p>${lijst(true)}<label class="fld">Opmerking (optioneel)<input name="opmerking" value="${/^(4|5|6)$/.test(String(new Date().getMonth())) ? 'Telling begin seizoen' : ''}" placeholder="Bijvoorbeeld: telling begin seizoen"></label>`;
    if (soort === 'verplaatsen') body = `<p>Vul in hoeveel er van ${esc(locNaam(loc))} naar een andere locatie gaat.</p>
      <fieldset><legend>Naar</legend><div class="seg col">${D.locaties.filter(l => l.id !== loc).map((l, i) => `<label><input type="radio" name="naar" value="${l.id}" ${i === 0 ? 'checked' : ''}><span>${esc(l.naam)}</span></label>`).join('')}</div></fieldset>
      ${lijst(false)}<label class="fld">Opmerking (optioneel)<input name="opmerking" placeholder="Bijvoorbeeld: drukke week op De Steven"></label>`;
    app.innerHTML = header(titel, 'Algemeen materiaal · ' + locNaam(loc), '#/materiaal?loc=' + loc) + `<main><form class="form" novalidate>${body}
      <div class="by">Door <b>${esc(u.naam)}</b> (${esc(u.rol)}) · ${esc(nuWeek())}</div><div class="err hidden"></div>
      <button class="btn" type="submit">Opslaan</button></form></main>` + nav('mat');
    const f = $('form');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(f), err = $('.err', f), fout = (x) => { err.textContent = x; err.classList.remove('hidden'); };
      const basis = { locatie: loc, naam: u.naam, rol: u.rol, week: nuWeek(), naar: '' };
      let regels = [];
      if (['uit', 'terug', 'erbij'].includes(soort)) {
        const a = fd.get('artikel'), n = parseInt(fd.get('aantal'), 10);
        if (!a) return fout('Kies een artikel.'); if (!(n > 0)) return fout('Vul een aantal in.');
        let opm = (fd.get('opmerking') || '').trim();
        if (soort === 'uit') opm = fd.get('reden') + (opm ? ': ' + opm : '');
        regels = [Object.assign({}, basis, { soort, artikel: a, aantal: n, opmerking: opm })];
      } else {
        const opm = (fd.get('opmerking') || '').trim();
        D.materiaal.artikelen.forEach(a => {
          const n = parseInt(fd.get('n_' + a.id), 10) || 0;
          if (soort === 'tellen') regels.push(Object.assign({}, basis, { soort: 'telling', artikel: a.id, aantal: n, opmerking: opm }));
          else if (n > 0) regels.push(Object.assign({}, basis, { soort: 'verplaatst', artikel: a.id, aantal: n, naar: fd.get('naar'), opmerking: opm }));
        });
        if (soort === 'verplaatsen' && !regels.length) return fout('Vul bij minstens één artikel een aantal in.');
        if (soort === 'verplaatsen') { const te = regels.filter(r => r.aantal > V.get(loc, r.artikel)); if (te.length && !(await vraag('Meer dan er ligt?', '', 'Bij ' + te.map(r => artNaam(r.artikel)).join(', ') + ' verplaats je meer dan er volgens de telling op ' + locNaam(loc) + ' ligt. Toch doorgaan?'))) return; }
        if (soort === 'tellen' && !(await vraag('Telling opslaan', '', 'De aantallen van ' + locNaam(loc) + ' worden vervangen door deze telling.'))) return;
      }
      const btn = $('button[type=submit]', f); btn.disabled = true; btn.textContent = 'Bezig…';
      const r = await Api.addMateriaal(regels, code());
      if (!r.ok) { if (r.code === 'toegang') return geenToegang(); fout(r.fout || 'Opslaan is mislukt.'); btn.disabled = false; btn.textContent = 'Opslaan'; return; }
      await herlaad(); toast({ uit: 'Uit gebruik gezet', terug: 'Terug in gebruik', erbij: 'Toegevoegd', tellen: 'Telling opgeslagen', verplaatsen: 'Verplaatst naar ' + locNaam(fd.get('naar')) }[soort]);
      location.hash = '#/materiaal?loc=' + loc;
    });
  }

  function scrVerplaatsen(q) {
    if (!eisGebruiker()) return;
    const eenBoot = q.get('boot') ? boot(q.get('boot')) : null;
    const van = eenBoot ? eenBoot.locatie : (q.get('van') || gekozenLoc() || D.locaties[0].id);
    const bs = eenBoot ? [eenBoot] : D.boten.filter(b => actief(b) && b.locatie === van);
    const types = {}; bs.forEach(b => (types[b.type] = types[b.type] || []).push(b));
    app.innerHTML = header('Boten verplaatsen', eenBoot ? bootNaam(eenBoot) : 'Vanaf ' + locNaam(van), eenBoot ? '#/boot/' + eenBoot.id : '#/beheer') + `<main><form class="form">
      ${eenBoot ? `<p>Deze boot ligt nu op <b>${esc(locNaam(van))}</b>.</p>` : `<p>Kies de locatie waar de boten nu liggen, vink aan welke boten verhuizen en kies waar ze heen gaan. De QR-stickers blijven gewoon geldig.</p>
      <fieldset><legend>Van</legend>${locKeuze(van, l => '#/verplaatsen?van=' + l)}</fieldset>
      <fieldset><legend>Welke boten? <small class="meta" style="font-weight:400">(${bs.length} op deze locatie)</small></legend>
        <label class="opt"><input type="checkbox" id="alles"><span><b>Alles van ${esc(locNaam(van))}</b></span></label>
        ${Object.keys(types).sort(typeVolgorde).map(t => `<div class="vgroep"><label class="opt vt"><input type="checkbox" class="typecb" data-type="${esc(t)}"><span><b>${esc(t)}</b> <small>(${types[t].length})</small></span></label>
          <div class="chips pad">${types[t].map(b => `<label class="vchip"><input type="checkbox" name="boot" value="${esc(b.id)}" data-type="${esc(t)}"><span>${esc(b.nummer)}</span></label>`).join('')}</div></div>`).join('') || '<p class="leeg">Geen boten op deze locatie.</p>'}
      </fieldset>`}
      ${eenBoot ? `<input type="hidden" name="boot" value="${esc(eenBoot.id)}">` : ''}
      <fieldset><legend>Naar</legend><div class="seg col">${D.locaties.filter(l => l.id !== van).map((l, i) => `<label><input type="radio" name="naar" value="${l.id}" ${i === 0 ? 'checked' : ''}><span>${esc(l.naam)}</span></label>`).join('')}</div></fieldset>
      <label class="fld">Week<select name="week">${weekOpties().map(w => `<option ${w === nuWeek() ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select></label>
      <label class="fld">Opmerking (optioneel)<input name="beschrijving" placeholder="Bijvoorbeeld: winterstalling, of extra boten voor een drukke week"></label>
      <div class="err hidden"></div>
      <button class="btn" type="submit">Verplaatsen</button></form></main>` + nav('beheer');
    const f = $('form'), alles = $('#alles');
    if (alles) alles.addEventListener('change', () => $$('input[name=boot], .typecb', f).forEach(c => c.checked = alles.checked));
    $$('.typecb', f).forEach(tc => tc.addEventListener('change', () => $$(`input[name=boot][data-type="${CSS.escape(tc.dataset.type)}"]`, f).forEach(c => c.checked = tc.checked)));
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(f), ids = fd.getAll('boot'), naar = fd.get('naar'), err = $('.err', f), u = user();
      if (!ids.length) { err.textContent = 'Vink minstens één boot aan.'; err.classList.remove('hidden'); return; }
      if (!naar) { err.textContent = 'Kies waar de boten heen gaan.'; err.classList.remove('hidden'); return; }
      if (ids.length > 1 && !(await vraag('Boten verplaatsen', '', ids.length + ' boten gaan van ' + locNaam(van) + ' naar ' + locNaam(naar) + '.'))) return;
      const btn = $('button[type=submit]', f); btn.disabled = true; btn.textContent = 'Bezig…';
      const lijst = ids.map(id => ({ bootId: id, week: fd.get('week') || nuWeek(), type: 'verplaatsing', soort: van, actie: naar, naam: u.naam, rol: u.rol, beschrijving: (fd.get('beschrijving') || '').trim(), inzetbaar: '', onderdeel: '', oplossing: '', refs: [], foto: '' }));
      const r = await Api.addMeldingen(lijst, code());
      if (!r.ok) { if (r.code === 'toegang') return geenToegang(); err.textContent = r.fout || 'Verplaatsen is mislukt.'; err.classList.remove('hidden'); btn.disabled = false; btn.textContent = 'Verplaatsen'; return; }
      await herlaad(); kiesLoc(naar);
      toast(ids.length === 1 ? 'Verplaatst naar ' + locNaam(naar) : ids.length + ' boten verplaatst naar ' + locNaam(naar));
      location.hash = ids.length === 1 ? '#/boot/' + ids[0] : '#/';
    });
  }

  function scrBeheer(q) {
    const loc = q.get('loc') || (D.locaties[0] || {}).id, type = q.get('type') || '';
    const base = location.origin + location.pathname.replace(/index\.html$/, '');
    const bs = D.boten.filter(b => actief(b) && b.locatie === loc && (!type || b.type === type));
    const types = [...new Set(D.boten.filter(b => b.locatie === loc).map(b => b.type))];
    app.innerHTML = header('Beheer', 'QR-codes en instellingen') + demoBanner() + `<main class="beheer">
      <section class="noprint">
        <h2>Boten verplaatsen</h2>
        <p>Verhuis een of meer boten naar een andere locatie, bijvoorbeeld naar de winterstalling of naar De Steven voor een drukke week.</p>
        <a class="btn" href="#/verplaatsen?van=${loc}">⇄ Boten verplaatsen</a>
        <h2>QR-code voor de opslag</h2>
        <p>Hang deze code in de opslag van het algemene materiaal. Wie hem scant, komt direct bij het materiaal van deze locatie.</p>
        <div class="stickers"><div class="stk"><div class="qr" data-url="${esc(base + '?m=' + encodeURIComponent(loc))}"></div><b>Algemeen materiaal</b><small>${esc(locNaam(loc))} · scan om te melden</small></div></div>
        <h2>QR-stickers printen</h2>
        <p>Elke QR-code verwijst naar <span class="mono">${esc(base)}?b=…</span> met het nummer van de boot. Een nieuwe boot voeg je toe in de Google Sheet (tabblad "Boten"). Daarna staat hij hier en kun je zijn sticker printen.</p>
        <div class="filters">${D.locaties.map(l => `<a class="fchip ${loc === l.id ? 'on' : ''}" href="#/beheer?loc=${l.id}">${esc(l.naam)}</a>`).join('')}</div>
        <div class="filters"><a class="fchip ${!type ? 'on' : ''}" href="#/beheer?loc=${loc}">Alle types</a>${types.map(t => `<a class="fchip ${type === t ? 'on' : ''}" href="#/beheer?loc=${loc}&type=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</div>
        <button class="btn" onclick="window.print()">Print ${bs.length} stickers</button>
      </section>
      <div class="stickers">${bs.map(b => `<div class="stk"><div class="qr" data-url="${esc(base + '?b=' + encodeURIComponent(b.id))}"></div><b>${esc(bootNaam(b))}</b><small>${esc(locNaam(b.locatie))} · scan om te melden</small></div>`).join('')}</div>
      <section class="noprint">
        <h2>Gegevens</h2>
        ${Api.LIVE ? `<p>De app is gekoppeld aan de Google Sheet. Boten, onderdelen en weken pas je daar aan.</p>
        <h2>Proefmeldingen voor een test</h2>
        <p>Zet de voorbeeldmeldingen uit de demo (verzonnen namen) in de sheet, zodat testers een gevulde site zien. Bestaande meldingen blijven staan. Twee keer klikken geeft geen dubbele meldingen. Na de test verberg je ze in de sheet: zet een x in de kolom "verborgen" bij de meldingen waarvan de id begint met "demo-".</p>
        <button class="btn ghost" id="seed">Proefmeldingen toevoegen</button><p class="meta" id="seedst"></p>` :
        `<p>Dit is de demo. Wil je opnieuw beginnen met de voorbeeldmeldingen?</p><button class="btn ghost" id="reset">Demo herstellen</button>`}
        <p class="meta">${D.boten.length} items · ${D.meldingen.length} meldingen · ${D.weken.length} weken in het rooster</p>
      </section>
    </main>` + nav('beheer');
    $$('.qr').forEach(el => {
      if (!window.qrcode) { el.textContent = 'QR'; return; }
      const qr = qrcode(0, 'M'); qr.addData(el.dataset.url); qr.make();
      el.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    });
    const sd = $('#seed'); if (sd) sd.addEventListener('click', async () => {
      const lijst = (window.DEMO_DATA.meldingen || []).filter(m => !D.meldingen.some(x => x.id === m.id) && D.boten.some(b => b.id === m.bootId));
      if (!lijst.length) { toast('De proefmeldingen staan er al'); return; }
      if (!(await vraag('Proefmeldingen toevoegen', '', lijst.length + ' voorbeeldmeldingen worden in de sheet gezet. Dit duurt ongeveer ' + Math.ceil(lijst.length * 1.5 / 60) + ' minuut. Houd deze pagina open.'))) return;
      sd.disabled = true; const st = $('#seedst'); let ok = 0, wacht = 0;
      for (const m of lijst) {
        const r = await Api.addMelding(Object.assign({}, m, { week: weekLabel(m.datum), refs: (m.refs || []).slice() }));
        if (r.wachtrij) wacht++; else ok++;
        st.textContent = 'Bezig: ' + (ok + wacht) + ' van ' + lijst.length;
      }
      st.textContent = ok + ' proefmeldingen toegevoegd' + (wacht ? ', ' + wacht + ' worden later verstuurd' : '') + '.';
      await herlaad(); toast('Proefmeldingen toegevoegd');
    });
    const r = $('#reset'); if (r) r.addEventListener('click', async () => { if (!(await vraag('Demo herstellen', '', 'Alle meldingen die je in de demo hebt gemaakt worden gewist.'))) return; Api.resetDemo(); await herlaad(); toast('Demo hersteld'); route(); });
  }

  // ---------- algemeen ----------
  function vraag(titel, placeholder, tekst) {
    return new Promise((res) => {
      const o = document.createElement('div'); o.className = 'modal';
      o.innerHTML = `<form class="mbox"><b>${esc(titel)}</b>${tekst ? `<p>${esc(tekst)}</p>` : ''}${placeholder ? `<textarea rows="3" placeholder="${esc(placeholder)}"></textarea>` : ''}
        <div class="mrow"><button type="button" class="btn ghost" data-x>Annuleren</button><button class="btn" type="submit">${placeholder ? 'Opslaan' : 'Doorgaan'}</button></div></form>`;
      document.body.appendChild(o);
      const ta = $('textarea', o); if (ta) ta.focus();
      $('[data-x]', o).onclick = () => { o.remove(); res(null); };
      $('form', o).onsubmit = (e) => { e.preventDefault(); const v = ta ? ta.value : 'ok'; o.remove(); res(v || (ta ? '' : 'ok')); };
    });
  }
  function toast(t) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = t; document.body.appendChild(el); setTimeout(() => el.remove(), 2600); }
  async function herlaad() {
    D = await Api.getAll();
    D.materiaal = D.materiaal || { artikelen: [], minimum: [], log: [], ontbreekt: true };
    // Huidige locatie = laatste verplaatsing; anders de locatie uit de sheet. Het boot-ID (en de QR-code) blijft altijd hetzelfde.
    const laatste = {};
    D.meldingen.filter(m => m.type === 'verplaatsing').sort((a, b) => a.datum < b.datum ? -1 : 1).forEach(m => laatste[m.bootId] = m);
    D.boten.forEach(b => { b.thuis = b.thuis || b.locatie; const v = laatste[b.id]; b.locatie = v && D.locaties.some(l => l.id === v.actie) ? v.actie : b.thuis; });
  }

  function route() {
    const h = location.hash.slice(1) || '/';
    const [p, qs] = h.split('?'); const q = new URLSearchParams(qs || '');
    const seg = p.split('/').filter(Boolean);
    window.scrollTo(0, 0);
    if (seg[0] === 'ik') return scrIk(q);
    if (niveau() < 1 || !D) return scrWelkom(seg[0] === 'welkom' ? q.get('terug') : (seg[0] === 'toegang' ? q.get('terug') : '#' + h));
    if (!seg.length) { if (q.get('loc')) kiesLoc(q.get('loc')); return scrStart(); }
    if (seg[0] === 'locatie' && !kader()) { location.hash = '#/toegang?terug=' + encodeURIComponent('#' + h); return; }
    if (seg[0] === 'locatie') return scrLocatie(seg[1]);
    if (seg[0] === 'boot' && seg[2] === 'controle') return scrControle(decodeURIComponent(seg[1]));
    if (seg[0] === 'boot' && seg[2]) return scrForm(decodeURIComponent(seg[1]), seg[2], q);
    if (seg[0] === 'boot') return scrBoot(decodeURIComponent(seg[1]));
    if (seg[0] === 'ik') return scrIk(q);
    if (seg[0] === 'toegang') return scrCode(q);
    if ((seg[0] === 'klussen' && !klus()) || (seg[0] === 'beheer' && !beheer())) { location.hash = '#/toegang?terug=' + encodeURIComponent('#' + h); return; }
    if (seg[0] === 'materiaal' && seg[1] && ['tellen', 'verplaatsen', 'erbij'].includes(seg[1]) && !kader()) { location.hash = '#/toegang?terug=' + encodeURIComponent('#' + h); return; }
    if (seg[0] === 'materiaal' && seg[1]) return scrMatForm(seg[1], q);
    if (seg[0] === 'materiaal') return scrMateriaal(q);
    if (seg[0] === 'verplaatsen' && !klus()) { location.hash = '#/toegang?terug=' + encodeURIComponent('#' + h); return; }
    if (seg[0] === 'verplaatsen') return scrVerplaatsen(q);
    if (seg[0] === 'klussen') return scrKlussen(q);
    if (seg[0] === 'beheer') return scrBeheer(q);
    scrStart();
  }

  document.addEventListener('click', (e) => {
    const z = e.target.closest('[data-zoom]');
    if (z) { const o = document.createElement('div'); o.className = 'zoom'; o.innerHTML = `<img src="${z.src}" alt="">`; o.onclick = () => o.remove(); document.body.appendChild(o); }
  });

  (async function start() {
    app.innerHTML = '<div class="laden">Laden…</div>';
    // Opgeslagen code opnieuw laten controleren (codes kunnen per seizoen veranderen)
    const t = toegang();
    if (t && t.code) {
      try { const n = await codeNiveau(t.code); if (n) bewaarToegang(t.code, n); else localStorage.removeItem('vm_toegang'); } catch (e) { }
    } else { try { localStorage.removeItem('vm_toegang'); } catch (e) { } }
    if (niveau() >= 1) {
      try { await herlaad(); }
      catch (e) {
        if (e.toegang) { try { localStorage.removeItem('vm_toegang'); } catch (x) { } D = null; }
        else { app.innerHTML = '<main><p class="err">De gegevens konden niet worden geladen. Controleer je verbinding en probeer het opnieuw.</p></main>'; return; }
      }
    }
    const mq = new URLSearchParams(location.search).get('m');
    if (mq) { history.replaceState(null, '', location.pathname + '#/materiaal?loc=' + encodeURIComponent(mq)); }
    const b = new URLSearchParams(location.search).get('b');
    if (b) { history.replaceState(null, '', location.pathname + '#/boot/' + encodeURIComponent(b)); }
    window.addEventListener('hashchange', route);
    route();
  })();
})();
