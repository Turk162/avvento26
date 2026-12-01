/* La pagina si prende prima dalla rete: la copia salvata serve solo senza connessione o se la rete è lenta.
   I file con l'impronta nel nome non cambiano mai. Audio e immagini cifrati li salva app.js. */
const CACHE = 'avvento26-app';
const IMMUTABILE = /\/(app|stile)\.[0-9a-f]{10}\.(js|css)$/;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  if (u.pathname.includes('/contenuti/') || u.pathname.endsWith('/versione.json')) return;
  if (e.request.mode === 'navigate') e.respondWith(pagina(e));
  else if (IMMUTABILE.test(u.pathname)) e.respondWith(primaCopia(e.request));
  else e.respondWith(primaRete(e.request));
});

function pagina(e) {
  const indice = self.registration.scope;
  const rete = fetch(indice, { cache: 'no-cache' });
  e.waitUntil(rete.then(r => (r.ok ? salvaPagina(indice, r.clone()) : null)).catch(() => {}));
  return (async () => {
    const copia = await (await caches.open(CACHE)).match(indice);
    if (!copia) return rete;
    try {
      const r = await Promise.race([rete, new Promise(ok => setTimeout(ok, 4000, null))]);
      if (r && r.ok) return r;
    } catch (errore) { /* senza rete */ }
    return copia;
  })();
}

// Salva prima script e stile, poi la pagina: offline non può restare una pagina senza i suoi file.
async function salvaPagina(indice, risposta) {
  const cache = await caches.open(CACHE);
  const testo = await risposta.clone().text();
  const file = [...new Set(testo.match(/(?:app|stile)\.[0-9a-f]{10}\.(?:js|css)/g) || [])].map(f => new URL(f, indice).href);
  for (const f of file) if (!(await cache.match(f))) await cache.add(f);
  await cache.put(indice, risposta);
  for (const r of await cache.keys()) if (IMMUTABILE.test(new URL(r.url).pathname) && !file.includes(r.url)) await cache.delete(r);
}

async function primaCopia(richiesta) {
  const cache = await caches.open(CACHE);
  const copia = await cache.match(richiesta);
  if (copia) return copia;
  const r = await fetch(richiesta);
  if (r.ok) await cache.put(richiesta, r.clone());
  return r;
}

async function primaRete(richiesta) {
  const cache = await caches.open(CACHE);
  try {
    const r = await fetch(richiesta, { cache: 'no-cache' });
    if (r.ok) await cache.put(richiesta, r.clone());
    return r;
  } catch (errore) {
    return (await cache.match(richiesta)) || Response.error();
  }
}
