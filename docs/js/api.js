// Gegevenslaag. Twee modi met dezelfde functies:
//  - demo: voorbeeldgegevens + meldingen in localStorage van dit apparaat
//  - live: Google Apps Script-webapp (API_URL) die leest uit en schrijft naar de Google Sheet
window.Api = (function () {
  const cfg = window.APP_CONFIG || {};
  const LIVE = !!cfg.API_URL;
  const KEY = 'vm_demo_meldingen_v1';
  const CACHE = 'vm_live_cache_v1';
  const QUEUE = 'vm_queue_v1';

  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }

  async function getAll() {
    if (!LIVE) {
      const base = window.DEMO_DATA;
      let m = load(KEY);
      if (!m) { m = base.meldingen; store(KEY, m); }
      return { locaties: base.locaties, boten: base.boten, onderdelen: base.onderdelen, weken: base.weken, meldingen: m.concat(pending()) };
    }
    try {
      const r = await fetch(cfg.API_URL + '?actie=alles', { cache: 'no-store' });
      const data = await r.json();
      if (data.fout) throw new Error(data.fout);
      store(CACHE, data);
      flushQueue();
      data.meldingen = data.meldingen.concat(pending());
      return data;
    } catch (e) {
      const c = load(CACHE);
      if (c) { c.offline = true; c.meldingen = c.meldingen.concat(pending()); return c; }
      throw e;
    }
  }

  function pending() { return (load(QUEUE) || []).map(m => Object.assign({}, m, { _wacht: true })); }

  async function send(m) {
    const r = await fetch(cfg.API_URL, { method: 'POST', body: JSON.stringify({ actie: 'melding', melding: m }) });
    const data = await r.json();
    if (!data.ok) throw new Error(data.fout || 'Opslaan mislukt');
    return data;
  }

  let flushing = false;
  async function flushQueue() {
    if (!LIVE || flushing) return;
    const q = load(QUEUE) || [];
    if (!q.length) return;
    flushing = true;
    const rest = [];
    for (const m of q) { try { await send(m); } catch (e) { rest.push(m); } }
    store(QUEUE, rest);
    flushing = false;
  }
  window.addEventListener('online', flushQueue);

  async function addMelding(m) {
    m.id = m.id || ('m-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7));
    m.datum = m.datum || new Date().toISOString();
    if (!LIVE) {
      const all = load(KEY) || window.DEMO_DATA.meldingen.slice();
      all.push(m); store(KEY, all);
      return { ok: true };
    }
    try { await send(m); return { ok: true }; }
    catch (e) {
      // Geen bereik: bewaren en later versturen
      const q = load(QUEUE) || []; q.push(m); store(QUEUE, q);
      return { ok: true, wachtrij: true };
    }
  }

  function resetDemo() { localStorage.removeItem(KEY); }

  return { LIVE, getAll, addMelding, resetDemo, flushQueue };
})();
