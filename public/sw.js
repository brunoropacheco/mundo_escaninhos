/* Service Worker — Mundo dos Escaninhos (AD-7 + LGPD)
 * Network-first apenas para GETs autenticados de leitura.
 * Nunca armazena /api/auth/*, /login, /api/health, respostas 206, Cache-Control: no-store nem mutações.
 * Limpa o cache autenticado ao receber 401 ou redirecionamento para /login.
 */

const CACHE_NAME = 'mundo-escaninhos-readonly-v1';

const EXCLUDED_PREFIXES = ['/api/auth', '/login', '/api/health', '/_next/webpack-hmr'];

function isCacheableGetRequest(request) {
  if (request.method !== 'GET') {
    return false;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return false;
  }

  return !EXCLUDED_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));
}

function hasNoStoreDirective(response) {
  const cacheControl = response.headers ? response.headers.get('cache-control') : null;
  return typeof cacheControl === 'string' && cacheControl.toLowerCase().includes('no-store');
}

function isLoginRedirect(response) {
  if (!response.url) {
    return false;
  }
  try {
    const finalUrl = new URL(response.url);
    return (
      finalUrl.origin === self.location.origin &&
      (finalUrl.pathname === '/login' || finalUrl.pathname === '/login/')
    );
  } catch {
    return false;
  }
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CLEAR_CACHES') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!isCacheableGetRequest(request)) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        const redirectedToLogin = isLoginRedirect(response);
        if (response.status === 401 || redirectedToLogin) {
          event.waitUntil(caches.delete(CACHE_NAME).catch(() => {}));
          return response;
        }

        const shouldCache =
          response.ok &&
          response.status !== 206 &&
          response.type === 'basic' &&
          !hasNoStoreDirective(response);

        if (shouldCache) {
          const copy = response.clone();
          event.waitUntil(
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy))
              .catch(() => {})
          );
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) {
          return cached;
        }
        return new Response('Sem conexão com a internet.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      })
  );
});
