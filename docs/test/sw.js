// Zorgt dat de site meteen opent, ook zonder bereik op de steiger.
// Bij elke nieuwe versie van de site: pas VERSIE hieronder aan én het getal achter ?v= in index.html (doet versie.sh).
const VERSIE = 53;
const NAAM = 'materiaal-' + self.registration.scope + '-' + VERSIE, V = '?v=' + VERSIE;
const BESTANDEN = ['./', 'css/app.css' + V, 'js/iconen.js' + V, 'js/config.js' + V, 'js/logica.js' + V, 'js/demo-lijsten.js' + V, 'js/demo-data.js' + V, 'js/api.js' + V, 'js/app.js' + V, 'js/qrcode.js' + V, 'fonts/kop.woff2', 'fonts/figtree.woff2', 'img/vinea-logo.svg', 'img/vinea-logo-wit.svg', 'img/icoon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(NAAM).then(c => c.addAll(BESTANDEN.map(b => new Request(b, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  const voor = 'materiaal-' + self.registration.scope + '-';
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(voor) && k !== NAAM).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  const rest = u.href.slice(self.registration.scope.length);
  if (e.request.mode === 'navigate') {
    if (rest.split(/[?#]/)[0] !== '' && rest.split(/[?#]/)[0] !== 'index.html') return;   // andere mappen (zoals /test/) niet overnemen
    e.respondWith(caches.open(NAAM).then(c => c.match('./')).then(r => r || fetch(e.request)));
    return;
  }
  e.respondWith(caches.open(NAAM).then(c => c.match(e.request)).then(r => r || fetch(e.request)));
});
