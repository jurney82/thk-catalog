/* 태광베어링 카탈로그 앱: ?v= 가 붙은 자료와 페이지 그림만 저장해 다시 열 때 빠르게. 화면(html)과 PDF는 저장하지 않음 */
const C = 'tk-cat-1:' + self.registration.scope;
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range')) return;
  if (!(/\.js$/.test(u.pathname) && u.searchParams.has('v'))) return;
  e.respondWith((async () => {
    const c = await caches.open(C), hit = await c.match(r); if (hit) return hit;
    const p = await fetch(r);
    if (p.ok) { const q = p.clone(); e.waitUntil((async () => { for (const k of await c.keys()) if (new URL(k.url).pathname === u.pathname) await c.delete(k); await c.put(r, q); })().catch(() => {})); }
    return p;
  })());
});
