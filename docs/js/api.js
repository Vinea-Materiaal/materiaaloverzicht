// Gegevenslaag. Twee modi met dezelfde functies:
//  - demo: voorbeeldgegevens + meldingen in localStorage van dit apparaat
//  - live: Google Apps Script-webapp (API_URL) die leest uit en schrijft naar de Google Sheet
window.Api = (function () {
  const cfg = window.APP_CONFIG || {};
  const LIVE = !!cfg.API_URL;
  const KEY = 'vm_demo_meldingen_v1';
  const KEY_MAT = 'vm_demo_materiaal_v1';
  const CACHE = 'vm_live_cache_v1';
  const QUEUE = 'vm_queue_v1';

  // De toegangscode op dit apparaat gaat mee met elke vraag aan het script
  function code() { try { return (JSON.parse(localStorage.getItem('vm_toegang')) || {}).code || ''; } catch (e) { return ''; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }

  async function getAll() {
    if (!LIVE) {
      const base = window.DEMO_DATA;
      let m = load(KEY);
      if (!m) { m = base.meldingen; store(KEY, m); }
      const mat = base.materiaal || { artikelen: [], minimum: [], log: [] };
      return { locaties: base.locaties, boten: base.boten, onderdelen: base.onderdelen, weken: base.weken, meldingen: m.concat(pending()),
        materiaal: { artikelen: mat.artikelen, minimum: mat.minimum, log: mat.log.concat(load(KEY_MAT) || []) } };
    }
    try {
      const r = await fetch(cfg.API_URL + '?actie=alles&code=' + encodeURIComponent(code()), { cache: 'no-store' });
      const data = await r.json();
      if (data.code === 'toegang') { try { localStorage.removeItem(CACHE); } catch (e) { } const e = new Error('toegang'); e.toegang = true; throw e; }
      if (data.fout) throw new Error(data.fout);
      store(CACHE, data);
      flushQueue();
      data.meldingen = data.meldingen.concat(pending());
      return data;
    } catch (e) {
      if (e.toegang) throw e;
      const c = load(CACHE);
      if (c) { c.offline = true; c.meldingen = c.meldingen.concat(pending()); return c; }
      throw e;
    }
  }

  function pending() { return (load(QUEUE) || []).map(m => Object.assign({}, m, { _wacht: true })); }

  // Netwerkfout = gooit; door de server geweigerd = { ok: false, fout }
  async function post(body) {
    if (!body.code) body.code = code();
    const r = await fetch(cfg.API_URL, { method: 'POST', body: JSON.stringify(body) });
    return r.json();
  }
  async function send(m) {
    const data = await post({ actie: 'melding', melding: m, code: m._code || code() });
    if (!data.ok) { const e = new Error(data.fout || 'Opslaan mislukt'); e.geweigerd = true; e.data = data; throw e; }
    return data;
  }

  let flushing = false;
  async function flushQueue() {
    if (!LIVE || flushing) return;
    const q = load(QUEUE) || [];
    if (!q.length) return;
    flushing = true;
    const rest = [];
    for (const m of q) { try { await send(m); } catch (e) { if (!e.geweigerd) rest.push(m); } }
    store(QUEUE, rest);
    flushing = false;
  }
  window.addEventListener('online', flushQueue);

  async function addMelding(m, code) {
    if (code) m._code = code;
    m.id = m.id || ('m-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7));
    m.datum = m.datum || new Date().toISOString();
    if (!LIVE) {
      const all = load(KEY) || window.DEMO_DATA.meldingen.slice();
      all.push(m); store(KEY, all);
      return { ok: true };
    }
    try { await send(m); return { ok: true }; }
    catch (e) {
      if (e.geweigerd) return Object.assign({ ok: false }, e.data);
      // Geen bereik: bewaren en later versturen
      const q = load(QUEUE) || []; q.push(m); store(QUEUE, q);
      return { ok: true, wachtrij: true };
    }
  }

  async function addMeldingen(lijst, code) {
    lijst.forEach(m => { m.id = m.id || ('m-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7)); m.datum = m.datum || new Date().toISOString(); });
    if (!LIVE) { const all = load(KEY) || window.DEMO_DATA.meldingen.slice(); store(KEY, all.concat(lijst)); return { ok: true }; }
    try { return await post({ actie: 'meldingen', meldingen: lijst, code: code || '' }); }
    catch (e) { return { ok: false, fout: 'Geen verbinding. Probeer het opnieuw als je bereik hebt.' }; }
  }

  async function addMateriaal(regels, code) {
    regels.forEach(r => { r.id = r.id || ('a-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7)); r.datum = r.datum || new Date().toISOString(); });
    if (!LIVE) { store(KEY_MAT, (load(KEY_MAT) || []).concat(regels)); return { ok: true }; }
    try { return await post({ actie: 'materiaal', regels, code: code || '' }); }
    catch (e) { return { ok: false, fout: 'Geen verbinding. Probeer het opnieuw als je bereik hebt.' }; }
  }

  // Toegangscode laten controleren door het script. null = script kent dit nog niet (oude versie).
  // Demo (zonder script): vaste oefencodes. In de live versie controleert alleen het script.
  const DEMO_CODES = { demo1: 1, demo2: 2, demo3: 3, demo4: 4 };
  async function check(c) {
    if (!LIVE) return DEMO_CODES[String(c).trim().toLowerCase()] || 0;
    const r = await fetch(cfg.API_URL + '?actie=check&code=' + encodeURIComponent(c), { cache: 'no-store' });
    const d = await r.json();
    return typeof d.niveau === 'number' ? d.niveau : null;
  }

  function resetDemo() { localStorage.removeItem(KEY); localStorage.removeItem(KEY_MAT); }
  function wisCache() { try { localStorage.removeItem(CACHE); } catch (e) { } }

  return { LIVE, wisCache, getAll, addMelding, addMeldingen, addMateriaal, check, resetDemo, flushQueue };
})();
