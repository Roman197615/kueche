// Offline-Fähigkeit: App-Dateien zwischenspeichern.
// Bei jeder neuen Version die Nummer erhöhen.
const CACHE = 'unsere-kueche-v7';
// Firebase-Bibliothek: eigener Speicher, bleibt über App-Versionen hinweg. Version wie FB_V in js/store.js.
const FB_CACHE = 'unsere-kueche-firebase-10.14.1';
const FB_DATEIEN = ['app', 'firestore', 'auth'].map((n) => `https://www.gstatic.com/firebasejs/10.14.1/firebase-${n}.js`);
const DATEIEN = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/config.js', 'js/store.js', 'js/parser.js', 'js/ui.js', 'js/voice.js', 'js/ai.js', 'js/shopping.js', 'js/suggest.js',
  'js/data/lebensmittel.js', 'js/data/beispielrezepte.js',
  'js/views/start.js', 'js/views/rezepte.js', 'js/views/rezept.js', 'js/views/rezept-form.js', 'js/views/woche.js',
  'js/views/einkauf.js', 'js/views/vorrat.js', 'js/views/import.js', 'js/views/rezeptbuch.js', 'js/views/einordnen.js', 'js/neues.js', 'js/planliste.js', 'js/planaktion.js', 'js/pdf.js', 'js/views/einstellungen.js', 'js/views/login.js', 'js/views/eingabe.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(Promise.all([
    caches.open(CACHE).then((c) => c.addAll(DATEIEN)),
    // Gleich mitladen, damit der allererste Start ohne Internet klappt; geht es gerade nicht, holt es fetch unten nach
    caches.open(FB_CACHE).then((c) => c.addAll(FB_DATEIEN)).catch(() => {}),
  ]).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // Nur alte Speicher dieser App löschen: unter derselben Adresse liegen auch andere Apps
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('unsere-kueche-') && k !== CACHE && k !== FB_CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Firebase-Bibliothek (feste Version) → einmal laden, dann aus dem Speicher
  if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    e.respondWith(caches.match(req).then((r) => r || fetch(req).then((res) => {
      if (res.ok) { const kopie = res.clone(); caches.open(FB_CACHE).then((c) => c.put(req, kopie)); }
      return res;
    })));
    return;
  }
  if (url.origin !== location.origin) return;
  // Eigene Dateien: zuerst aus dem Netz (immer aktuell), offline aus dem Speicher
  e.respondWith(fetch(req).then((res) => {
    if (res.ok) { const kopie = res.clone(); caches.open(CACHE).then((c) => c.put(req, kopie)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
