// Gegevenslaag. Twee standen met dezelfde functies:
//  - test: proefgegevens; wat je meldt blijft op dit apparaat
//  - live: de Google Sheet, via het Apps Script (API_URL in config.js)
//
// Snelheid: het scherm wacht nooit op het script. Gegevens komen eerst van de telefoon zelf en worden daarna ververst.
// Meldingen gaan eerst in een wachtrij op de telefoon en worden op de achtergrond verstuurd, ook zonder bereik.
window.Api = (function () {
  'use strict';
  const cfg = window.APP_CONFIG || {}, L = window.Logica, LIVE = !!cfg.API_URL, P = cfg.PREFIX || 'vm_';
  const K = { cache: P + 'cache_v6', toegang: P + 'toegang', rij: P + 'wachtrij_v6', demo: P + 'demo_v7' };
  const lees = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const schrijf = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const wis = (k) => { try { localStorage.removeItem(k); } catch (e) { } };
  const code = () => (lees(K.toegang) || {}).code || '';
  const uid = (v) => v + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);

  // ---------- wachtrij: IndexedDB (ruimte voor foto's), met localStorage als reserve ----------
  let rij = [], dbP = null;
  function db() {
    if (dbP) return dbP;
    dbP = new Promise((res) => {
      let r; try { r = indexedDB.open(P + 'db', 1); } catch (e) { return res(null); }
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => res(null); setTimeout(() => res(null), 1500);
    });
    return dbP;
  }
  async function bewaar(k, v) {
    const d = await db();
    if (d) try { await new Promise((ok, nee) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = ok; t.onerror = t.onabort = nee; }); return true; } catch (e) { }
    return schrijf(k, v);
  }
  async function haalOp(k) {
    const d = await db();
    if (d) try { const v = await new Promise((ok, nee) => { const r = d.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => ok(r.result); r.onerror = nee; }); if (v !== undefined) return v; } catch (e) { }
    return lees(k);
  }
  const klaar = (async () => {
    rij = (await haalOp(K.rij)) || [];
    // Eenmalig: wat de vorige versie van de site nog op deze telefoon had staan (gekozen locatie en onverzonden meldingen)
    if (LIVE) try {
      const l = localStorage.getItem(P + 'loc'); if (l && /^[A-Z]+$/.test(l)) schrijf(P + 'loc', l);
      const q = lees('vm_queue_v1'); if (Array.isArray(q) && q.length) { rij.push({ qid: uid('q'), t: Date.now(), body: { actie: 'meldingen', meldingen: q.map(m => { const o = Object.assign({}, m); delete o._code; delete o._wacht; return o; }) } }); await bewaar(K.rij, rij); }
      ['vm_queue_v1', 'vm_live_cache_v1', 'vm_demo_meldingen_v1', 'vm_demo_materiaal_v1', 'vm_beheer'].forEach(wis);
    } catch (e) { }
  })();

  // ---------- status voor de kopbalk ----------
  const luisteraars = []; let bezig = false, offline = false;
  const stand = () => ({ wacht: rij.filter(e => !e.probleem).length, probleem: rij.filter(e => e.probleem), bezig, offline });
  const meld = () => luisteraars.forEach(f => f(stand()));
  const opStand = (f) => luisteraars.push(f);

  // ---------- script ----------
  async function post(body, extra) {
    if (!LIVE) return demoPost(body);
    const tekst = JSON.stringify(Object.assign({ code: code() }, body));
    const c = new AbortController(), t = setTimeout(() => c.abort(), 45000);
    try {
      const r = await fetch(cfg.API_URL, Object.assign({ method: 'POST', body: tekst, signal: c.signal, keepalive: tekst.length < 60000 }, extra));
      return await r.json();
    } finally { clearTimeout(t); }
  }

  let basis = null;          // laatst bekende gegevens van het script, zonder de wachtrij
  // Kopie van alles wat pasToe en indexeer aanpassen; de meldingen zelf worden niet gekopieerd (dat zijn er veel)
  function kopie(d) {
    const o = {}; Object.keys(d.onderdelen).forEach(t => { o[t] = d.onderdelen[t].slice(); });
    return Object.assign({}, d, { boten: d.boten.map(b => Object.assign({}, b)), meldingen: d.meldingen.slice(), types: d.types.slice(), onderdelen: o, materiaal: { artikelen: d.materiaal.artikelen.slice(), minimum: d.materiaal.minimum, log: d.materiaal.log.slice() } });
  }
  // Gegevens voor de schermen: de basis plus alles wat nog verstuurd moet worden
  function gegevens() {
    if (!basis) return null;
    const D = kopie(basis);
    rij.forEach(e => L.pasToe(D, e.body, true));
    D.offline = offline;
    return L.indexeer(D);
  }
  async function uitCache() {
    await klaar;
    if (basis) return gegevens();
    if (!LIVE) return null;
    const c = await haalOp(K.cache);
    if (!c || c.code !== code() || !c.data || c.data.versie !== 6) return null;
    basis = c.data; return gegevens();
  }
  // Haalt de nieuwste gegevens op. Gooit { toegang: true } als de code niet (meer) klopt.
  let laatst = 0;
  async function ververs() {
    await klaar;
    const c = code(), voor = rij.length;
    let d;
    try { d = await post({ actie: 'alles' }); offline = false; }
    catch (e) { offline = true; meld(); throw e; }
    if (d.code === 'toegang') { basis = null; wisCache(); const e = new Error('toegang'); e.toegang = true; throw e; }
    if (d.fout) throw new Error(d.fout);
    if (d.versie !== 6) { const e = new Error('Het script in de Google Sheet is nog niet bijgewerkt naar versie 6.'); e.uitleg = true; throw e; }
    // Is er tijdens het ophalen iets verstuurd, dan kan dit antwoord nét te oud zijn: nog een keer ophalen
    if (rij.length < voor && !ververs.dubbel) { ververs.dubbel = true; try { return await ververs(); } finally { ververs.dubbel = false; } }
    basis = d; laatst = Date.now(); if (LIVE) bewaar(K.cache, { code: c, data: d });
    meld();
    return gegevens();
  }
  const ouder = (sec) => Date.now() - laatst > sec * 1000;

  // ---------- versturen ----------
  // Zet een wijziging in de wachtrij en is meteen klaar; het versturen gaat op de achtergrond.
  async function stuur(body) {
    await klaar;
    const nu = new Date().toISOString();
    (body.meldingen || []).forEach(m => { m.id = m.id || uid('m'); m.datum = m.datum || nu; });
    (body.regels || []).forEach(r => { r.id = r.id || uid('a'); r.datum = r.datum || nu; });
    const e = { qid: uid('q'), t: Date.now(), body };
    rij.push(e);
    await bewaar(K.rij, rij);
    meld(); verstuur();
    return e.qid;
  }
  // Haalt iets terug dat nog niet verstuurd is. true = gelukt, false = al onderweg of verstuurd
  async function trekTerug(qid) {
    const i = rij.findIndex(e => e.qid === qid);
    if (i < 0 || rij[i].onderweg) return false;
    rij.splice(i, 1); await bewaar(K.rij, rij); meld(); return true;
  }
  let klok = null;
  function straks(ms) { clearTimeout(klok); klok = setTimeout(verstuur, ms); }
  async function verstuur() {
    await klaar;
    if (bezig) return;
    bezig = true; meld();
    let mis = false, iets = false;
    while (true) {
      const e = rij.find(x => !x.probleem); if (!e) break;
      let r;
      e.onderweg = true;
      try { r = await post(e.body); offline = false; } catch (err) { e.onderweg = false; mis = true; offline = true; break; }
      e.onderweg = false;
      if (r.ok) {
        if (r.fotos && e.body.meldingen) e.body.meldingen.forEach(m => { if (r.fotos[m.id]) m.foto = r.fotos[m.id]; });
        if (basis) L.pasToe(basis, e.body);
        rij = rij.filter(x => x !== e); iets = true;
      } else if (r.code === 'toegang') { e.probleem = 'code'; e.fout = r.fout; }
      else if (r.tijdelijk && (e.pogingen = (e.pogingen || 0) + 1) < 8) { mis = true; break; }
      else { e.probleem = 'fout'; e.fout = r.fout || 'Onbekende fout'; }
      await bewaar(K.rij, rij);
      meld();
    }
    bezig = false;
    if (mis) straks(12000);
    meld();
    if (iets) naVersturen.forEach(f => f());
  }
  const naVersturen = [];
  async function opnieuw(qid) { rij.forEach(e => { if (!qid || e.qid === qid) { delete e.probleem; delete e.fout; e.pogingen = 0; } }); await bewaar(K.rij, rij); verstuur(); }
  async function weggooien(qid) { rij = rij.filter(e => e.qid !== qid); await bewaar(K.rij, rij); meld(); }
  window.addEventListener('online', () => verstuur());
  document.addEventListener('visibilitychange', () => { if (!document.hidden && rij.length) verstuur(); });

  // ---------- toegangscode ----------
  // Geeft het niveau (0 = klopt niet). Gooit bij geen verbinding.
  async function controleer(c) {
    if (!LIVE) return ({ 1: 1, 2: 2, 3: 3, 4: 4 })[String(c).trim()] || 0;
    const r = await post({ actie: 'check', code: c });
    return typeof r.niveau === 'number' ? r.niveau : 0;
  }
  function wisCache() { wis(K.cache); db().then(d => { if (d) try { d.transaction('kv', 'readwrite').objectStore('kv').delete(K.cache); } catch (e) { } }); basis = null; }

  // ---------- testversie: speelt het script na op dit apparaat ----------
  async function demoPost(body) {
    if (cfg.VERTRAGING) await new Promise(r => setTimeout(r, cfg.VERTRAGING));
    if (window.__geenBereik) throw new Error('geen bereik');
    if (body.actie === 'alles') {
      const D = window.DEMO_DATA(new Date());
      ((await haalOp(K.demo)) || []).forEach(w => L.pasToe(D, w));
      return D;
    }
    const w = JSON.parse(JSON.stringify(body)); delete w.code;
    const lijst = (await haalOp(K.demo)) || []; lijst.push(w); await bewaar(K.demo, lijst);
    return { ok: true };
  }
  async function herstelDemo() { await bewaar(K.demo, []); rij = []; await bewaar(K.rij, rij); basis = null; meld(); }

  return { LIVE, P, K, lees, schrijf, wis, uid, code, stand, opStand, naVersturen, uitCache, gegevens, ververs, ouder, stuur, trekTerug, verstuur, opnieuw, weggooien, controleer, wisCache, herstelDemo, post, klaar };
})();
