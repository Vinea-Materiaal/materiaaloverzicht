// Lokale testserver: serveert de site en draait het echte Code.gs in de nagebootste Apps Script-omgeving.
// Gebruik: node server.js <poort> <map met site> <Code.gs> [vertraging in ms]
const http = require('http'), fs = require('fs'), path = require('path');
const { maak } = require('./gas.js');
const [, , poort, site, code, traag] = process.argv;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
let g = code && code !== '-' ? maak(code) : null, vertraging = +(traag || 0), kapot = false, log = [];
const CODES = { instructeurscode: 'test-1', kadercode: 'test-2', kluscode: 'test-3', beheercode: 'test-4' };
const begin = () => { g.run('installeer'); g.ss.getSheetByName('Instellingen').d.forEach(r => { if (CODES[r[0]]) r[1] = CODES[r[0]]; }); };
if (g) begin();
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const cors = { 'Access-Control-Allow-Origin': '*' };
  if (u.pathname === '/exec') {
    let body = '';
    req.on('data', d => body += d);
    req.on('end', () => setTimeout(() => {
      if (kapot) { req.socket.destroy(); return; }
      let uit;
      try { uit = req.method === 'POST' ? g.post(body) : g.get(Object.fromEntries(u.searchParams)); } catch (e) { uit = { fout: 'emulator: ' + e.stack }; }
      log.push({ m: req.method, q: req.method === 'POST' ? JSON.parse(body).actie : u.searchParams.get('actie') || 'alles', ok: uit.ok, fout: uit.fout, bytes: JSON.stringify(uit).length, t: Date.now() });
      res.writeHead(200, Object.assign({ 'Content-Type': 'application/json' }, cors)); res.end(JSON.stringify(uit));
    }, vertraging));
    return;
  }
  // Bediening voor de tests
  if (u.pathname === '/_test') {
    let body = ''; req.on('data', d => body += d);
    req.on('end', () => {
      const b = body ? JSON.parse(body) : {}; let uit = {};
      if ('vertraging' in b) vertraging = b.vertraging;
      if ('kapot' in b) kapot = b.kapot;
      if ('slotVast' in b) g.opties.slotVast = b.slotVast;
      if (b.opnieuw) { g = maak(code); begin(); log = []; }
      if (b.run) uit.run = g.run(b.run, ...(b.args || []));
      if (b.tab) uit.tab = g.tab(b.tab);
      if (b.zet) { const sh = g.ss.getSheetByName(b.zet.tab); sh.d = b.zet.rijen.map(r => r.slice()); }
      if (b.instelling) { const sh = g.ss.getSheetByName('Instellingen'); sh.d.forEach(r => { if (r[0] === b.instelling[0]) r[1] = b.instelling[1]; }); }
      if (b.log) { uit.log = log; }
      if (b.wislog) log = [];
      if (b.bestanden) uit.bestanden = g.stat.bestanden.map(x => ({ id: x.id, map: x.map, naam: x.naam, grootte: x.grootte }));
      res.writeHead(200, Object.assign({ 'Content-Type': 'application/json' }, cors)); res.end(JSON.stringify(uit));
    });
    return;
  }
  let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(site, path.normalize(p));
  if (!f.startsWith(path.resolve(site)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  let inhoud = fs.readFileSync(f);
  if (f.endsWith('config.js') && g) inhoud = String(inhoud).replace(/API_URL:\s*'[^']*'/, "API_URL: 'http://localhost:" + poort + "/exec'");
  if (f.endsWith('config.js') && !g) inhoud = String(inhoud).replace(/API_URL:\s*'[^']*'/, "API_URL: ''");
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(inhoud);
});
srv.listen(+poort, () => console.log('klaar op ' + poort));
