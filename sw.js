// Deixa o app abrir sem internet: usa a rede quando dá e a última cópia quando não dá.
importScripts('extrato.js');
const CACHE = 'cada-centavo-v11';
const ARQUIVOS = ['./', 'index.html', 'armazenamento.js', 'extrato.js', 'sync.js', 'manifest.webmanifest', 'icone-180.png', 'icone-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cada-centavo-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Recebe o que foi compartilhado com o app (extrato ou texto). Fica no aparelho: o POST nunca sai para a rede.
async function recebe(req) {
  const f = await req.formData(), l = [], texto = f.get('texto') || '';
  for (const a of f.getAll('arquivos')) if (typeof a !== 'string') l.push(extrato.texto(await a.arrayBuffer()));
  await (await caches.open('recebido')).put('recebido', new Response(JSON.stringify({ arquivos: l, texto })));
  return Response.redirect(new URL('./?recebido', self.registration.scope), 303);
}
self.addEventListener('fetch', e => {
  if (e.request.method === 'POST' && new URL(e.request.url).pathname === new URL('receber', self.registration.scope).pathname) return e.respondWith(recebe(e.request));
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
