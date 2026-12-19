// Caché para jugar sin conexión (versión PWA). Cambia VERSION al publicar archivos nuevos.
const VERSION = 'nocturno-v4';
const FILES = ['./', './index.html', './manifest.json', './icons/icon-192.png', './icons/icon-512.png',
  './js/game.js', './js/models.js', './js/levels.js', './js/textures.js', './js/audio.js', './js/net.js', './js/camino.js', './js/glb.js',
  './lib/three.module.min.js', './lib/addons/utils/BufferGeometryUtils.js',
  './lib/addons/postprocessing/EffectComposer.js', './lib/addons/postprocessing/RenderPass.js', './lib/addons/postprocessing/UnrealBloomPass.js',
  './lib/addons/postprocessing/ShaderPass.js', './lib/addons/postprocessing/OutputPass.js', './lib/addons/postprocessing/Pass.js', './lib/addons/postprocessing/MaskPass.js',
  './lib/addons/shaders/CopyShader.js', './lib/addons/shaders/LuminosityHighPassShader.js', './lib/addons/shaders/OutputShader.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).pathname.endsWith('/ws')) return;
  e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
