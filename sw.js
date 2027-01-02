// Made by Tools/pack-web.js. Joins the pieces of the big files and keeps everything on the device.
const store = 'mds-37b9ad34abc7', packed = {"Build/Web.data.gz":{"pieces":["Build/Web.data-30aeab6fc4-00.bin","Build/Web.data-30aeab6fc4-01.bin","Build/Web.data-30aeab6fc4-02.bin","Build/Web.data-30aeab6fc4-03.bin","Build/Web.data-30aeab6fc4-04.bin","Build/Web.data-30aeab6fc4-05.bin","Build/Web.data-30aeab6fc4-06.bin","Build/Web.data-30aeab6fc4-07.bin","Build/Web.data-30aeab6fc4-08.bin","Build/Web.data-30aeab6fc4-09.bin","Build/Web.data-30aeab6fc4-10.bin","Build/Web.data-30aeab6fc4-11.bin","Build/Web.data-30aeab6fc4-12.bin","Build/Web.data-30aeab6fc4-13.bin","Build/Web.data-30aeab6fc4-14.bin","Build/Web.data-30aeab6fc4-15.bin","Build/Web.data-30aeab6fc4-16.bin","Build/Web.data-30aeab6fc4-17.bin","Build/Web.data-30aeab6fc4-18.bin","Build/Web.data-30aeab6fc4-19.bin","Build/Web.data-30aeab6fc4-20.bin","Build/Web.data-30aeab6fc4-21.bin","Build/Web.data-30aeab6fc4-22.bin"],"sizes":[9437184,9437184,9437184,9437184,9437184,9437184,9437184,9437184,9437184,9437184,9437184,9437184,9437184,9437184,9437184,9437184,9437184,9437184,9437184,9437184,9437184,9437184,6591527],"size":303302080,"type":"application/octet-stream"},"Build/Web.framework.js.gz":{"pieces":["Build/Web.framework.js-ec0ba84af1-00.bin"],"sizes":[78037],"size":341521,"type":"application/javascript"},"Build/Web.wasm.gz":{"pieces":["Build/Web.wasm-e59a2d76ff-00.bin","Build/Web.wasm-e59a2d76ff-01.bin"],"sizes":[9437184,1627444],"size":42276438,"type":"application/wasm"}}, plain = ["./","index.html","app.webmanifest","icon-180.png","icon-512.png","Build/Web.loader.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(store).then(c => c.addAll(plain.map(p => new Request(p, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  // Pieces that did not change stay; everything else of older versions goes.
  const now = await caches.open(store), wanted = new Set(Object.values(packed).flatMap(p => p.pieces).map(p => new URL(p, self.registration.scope).href));
  let older = false;
  for (const n of await caches.keys()) {
    if (!n.startsWith('mds-') || n === store) continue;
    older = true;
    const old = await caches.open(n);
    for (const q of await old.keys()) if (wanted.has(q.url)) await now.put(q, await old.match(q));
    await caches.delete(n);
  }
  await self.clients.claim();
  // A page of the version before is still open and has just begun to load: it starts again with the new version.
  if (older) for (const w of await self.clients.matchAll({ type: 'window' })) w.navigate(w.url).catch(() => { });
})()));

async function get(url) {
  const c = await caches.open(store), had = await c.match(url);
  if (had) return had;
  const r = await fetch(url);
  if (!r.ok) throw new Error('missing file ' + url + ' (' + r.status + ')');
  const copy = r.clone();
  // A full device must not stop the game: it then loads from the network next time.
  c.put(url, copy).catch(() => { });
  return r;
}

function joined(p, e) {
  let i = 0, reader = null, over;
  e.waitUntil(new Promise(r => over = r));
  const pieces = new ReadableStream({
    async pull(out) {
      for (;;) {
        if (!reader) {
          if (i === p.pieces.length) { out.close(); over(); return; }
          try { reader = (await get(new URL(p.pieces[i++], self.registration.scope).href)).body.getReader(); }
          catch (e) { over(); throw e; }
        }
        const { done, value } = await reader.read();
        if (!done) { out.enqueue(value); return; }
        reader = null;
      }
    },
    cancel() { over(); if (reader) reader.cancel(); }
  });
  return new Response(pieces.pipeThrough(new DecompressionStream('gzip')), { headers: { 'Content-Type': p.type, 'Content-Length': String(p.size) } });
}

self.addEventListener('fetch', e => {
  const here = self.registration.scope, url = e.request.url.split('?')[0].split('#')[0];
  if (e.request.method !== 'GET' || !url.startsWith(here)) return;
  const name = url.slice(here.length);
  if (packed[name]) { e.respondWith(joined(packed[name], e)); return; }
  if (name === '' || plain.includes(name)) e.respondWith(caches.open(store).then(c => c.match(name === '' ? './' : name)).then(r => r || fetch(e.request)));
});
