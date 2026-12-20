// Офлайн-оболочка приложения: когда сеть есть — свежие файлы, когда нет — сохранённые.
// Видео и запросы к базе не трогаем (видео на iPhone ломается, если его отдаёт посредник).
// Меняешь файлы сайта — подними номер в CACHE, чтобы телефоны забыли старую версию.
const CACHE = 'agentstvo-1';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/config.js', 'js/cases.js', 'js/rules.js', 'js/api.js', 'js/app.js',
  'img/emblem.png', 'icons/icon-180.png', 'icons/icon-192.png', 'manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || /\.(mp4|webm|mov)$/i.test(u.pathname)) return;
  e.respondWith(
    fetch(e.request)
      .then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
