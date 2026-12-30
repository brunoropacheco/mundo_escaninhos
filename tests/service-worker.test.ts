import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

interface MockFetchEvent {
  request: Request;
  responsePromise?: Promise<Response>;
  waitUntilPromises: Array<Promise<unknown>>;
  respondWith: (promise: Promise<Response> | Response) => void;
  waitUntil: (promise: Promise<unknown>) => void;
}

function loadServiceWorker(fetchMock: ReturnType<typeof vi.fn>) {
  const store = new Map<string, Map<string, Response>>();

  const cachesMock = {
    open: vi.fn(async (name: string) => {
      if (!store.has(name)) {
        store.set(name, new Map());
      }
      const bucket = store.get(name)!;
      return {
        put: vi.fn(async (req: Request, res: Response) => {
          bucket.set(req.url, res);
        }),
        match: vi.fn(async (req: Request) => bucket.get(req.url)),
      };
    }),
    match: vi.fn(async (req: Request) => {
      for (const bucket of store.values()) {
        const hit = bucket.get(req.url);
        if (hit) return hit;
      }
      return undefined;
    }),
    keys: vi.fn(async () => Array.from(store.keys())),
    delete: vi.fn(async (name: string) => store.delete(name)),
  };

  const listeners = new Map<string, Array<(event: unknown) => void>>();
  const selfObj = {
    location: { origin: 'https://escaninhos.example.com' },
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn(async () => {}) },
    addEventListener: vi.fn((type: string, handler: (event: unknown) => void) => {
      const list = listeners.get(type) ?? [];
      list.push(handler);
      listeners.set(type, list);
    }),
  };

  const swCode = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
  const context = vm.createContext({
    self: selfObj,
    caches: cachesMock,
    fetch: fetchMock,
    URL,
    Response,
    Request,
    Headers,
  });

  vm.runInContext(swCode, context);

  function dispatchFetch(request: Request): MockFetchEvent {
    const event: MockFetchEvent = {
      request,
      waitUntilPromises: [],
      respondWith(p) {
        this.responsePromise = Promise.resolve(p);
      },
      waitUntil(p) {
        this.waitUntilPromises.push(Promise.resolve(p));
      },
    };
    for (const handler of listeners.get('fetch') ?? []) {
      handler(event);
    }
    return event;
  }

  function dispatchMessage(data: unknown): Array<Promise<unknown>> {
    const waitUntilPromises: Array<Promise<unknown>> = [];
    const event = {
      data,
      waitUntil(p: Promise<unknown>) {
        waitUntilPromises.push(Promise.resolve(p));
      },
    };
    for (const handler of listeners.get('message') ?? []) {
      handler(event);
    }
    return waitUntilPromises;
  }

  return { store, cachesMock, dispatchFetch, dispatchMessage };
}

function makeBasicResponse(
  body: string,
  init: { status?: number; url?: string; cacheControl?: string; type?: ResponseType } = {}
): Response {
  const headers = new Headers();
  if (init.cacheControl) {
    headers.set('cache-control', init.cacheControl);
  }
  const res = new Response(body, { status: init.status ?? 200, headers });
  Object.defineProperty(res, 'type', { value: init.type ?? 'basic' });
  if (init.url) {
    Object.defineProperty(res, 'url', { value: init.url });
  }
  return res;
}

describe('Service Worker somente leitura (public/sw.js — AD-7 + LGPD)', () => {
  it('não intercepta mutações (POST), /api/auth/*, /login, /api/health nem origens externas', () => {
    const fetchMock = vi.fn();
    const { dispatchFetch } = loadServiceWorker(fetchMock);

    const skipped = [
      new Request('https://escaninhos.example.com/api/schools', { method: 'POST' }),
      new Request('https://escaninhos.example.com/api/auth/signin', { method: 'GET' }),
      new Request('https://escaninhos.example.com/login', { method: 'GET' }),
      new Request('https://escaninhos.example.com/api/health', { method: 'GET' }),
      new Request('https://other-origin.example.com/alunos', { method: 'GET' }),
    ];

    for (const req of skipped) {
      const event = dispatchFetch(req);
      expect(event.responsePromise).toBeUndefined();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('armazena GET autenticado via waitUntil, serve do cache offline e retorna 503 em cache miss', async () => {
    const fetchMock = vi.fn();
    const { dispatchFetch } = loadServiceWorker(fetchMock);

    const alunosReq = new Request('https://escaninhos.example.com/alunos', { method: 'GET' });
    fetchMock.mockResolvedValueOnce(
      makeBasicResponse('<html>alunos</html>', {
        status: 200,
        url: 'https://escaninhos.example.com/alunos',
        cacheControl: 'private, no-cache',
      })
    );

    const onlineEvent = dispatchFetch(alunosReq);
    const onlineRes = await onlineEvent.responsePromise!;
    await Promise.all(onlineEvent.waitUntilPromises);
    expect(onlineRes.status).toBe(200);
    expect(onlineEvent.waitUntilPromises.length).toBeGreaterThan(0);

    // Offline com hit no cache
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const offlineHitEvent = dispatchFetch(alunosReq);
    const offlineHitRes = await offlineHitEvent.responsePromise!;
    expect(offlineHitRes.status).toBe(200);
    expect(await offlineHitRes.text()).toBe('<html>alunos</html>');

    // Offline com miss no cache -> 503
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const missReq = new Request('https://escaninhos.example.com/senhas', { method: 'GET' });
    const offlineMissEvent = dispatchFetch(missReq);
    const offlineMissRes = await offlineMissEvent.responsePromise!;
    expect(offlineMissRes.status).toBe(503);
  });

  it('não armazena respostas 206 ou Cache-Control: no-store', async () => {
    const fetchMock = vi.fn();
    const { store, dispatchFetch } = loadServiceWorker(fetchMock);

    fetchMock.mockResolvedValueOnce(
      makeBasicResponse('partial', {
        status: 206,
        url: 'https://escaninhos.example.com/alunos',
      })
    );
    const partialEvent = dispatchFetch(
      new Request('https://escaninhos.example.com/alunos', { method: 'GET' })
    );
    await partialEvent.responsePromise!;
    await Promise.all(partialEvent.waitUntilPromises);
    expect(store.size).toBe(0);

    fetchMock.mockResolvedValueOnce(
      makeBasicResponse('no-store-data', {
        status: 200,
        url: 'https://escaninhos.example.com/api/schools',
        cacheControl: 'private, no-store',
      })
    );
    const noStoreEvent = dispatchFetch(
      new Request('https://escaninhos.example.com/api/schools', { method: 'GET' })
    );
    await noStoreEvent.responsePromise!;
    await Promise.all(noStoreEvent.waitUntilPromises);
    expect(store.size).toBe(0);
  });

  it('limpa o cache autenticado ao receber 401, redirecionamento para /login ou mensagem CLEAR_CACHES', async () => {
    const fetchMock = vi.fn();
    const { store, cachesMock, dispatchFetch, dispatchMessage } = loadServiceWorker(fetchMock);

    const alunosReq = new Request('https://escaninhos.example.com/alunos', { method: 'GET' });

    // Popula cache inicialmente
    fetchMock.mockResolvedValueOnce(
      makeBasicResponse('<html>ok</html>', {
        status: 200,
        url: 'https://escaninhos.example.com/alunos',
      })
    );
    const first = dispatchFetch(alunosReq);
    await first.responsePromise!;
    await Promise.all(first.waitUntilPromises);
    expect(store.get('mundo-escaninhos-readonly-v1')?.size).toBe(1);

    // 401 limpa cache autenticado via waitUntil
    fetchMock.mockResolvedValueOnce(
      makeBasicResponse('unauthorized', {
        status: 401,
        url: 'https://escaninhos.example.com/api/schools',
      })
    );
    const unauthEvent = dispatchFetch(
      new Request('https://escaninhos.example.com/api/schools', { method: 'GET' })
    );
    await unauthEvent.responsePromise!;
    await Promise.all(unauthEvent.waitUntilPromises);
    expect(cachesMock.delete).toHaveBeenCalledWith('mundo-escaninhos-readonly-v1');
    expect(store.size).toBe(0);

    // Popula novamente e testa redirect para /login
    fetchMock.mockResolvedValueOnce(
      makeBasicResponse('<html>ok</html>', {
        status: 200,
        url: 'https://escaninhos.example.com/alunos',
      })
    );
    const second = dispatchFetch(alunosReq);
    await second.responsePromise!;
    await Promise.all(second.waitUntilPromises);
    expect(store.size).toBe(1);

    fetchMock.mockResolvedValueOnce(
      makeBasicResponse('<html>login</html>', {
        status: 200,
        url: 'https://escaninhos.example.com/login?reason=expired',
      })
    );
    const loginRedirectEvent = dispatchFetch(alunosReq);
    await loginRedirectEvent.responsePromise!;
    await Promise.all(loginRedirectEvent.waitUntilPromises);
    expect(store.size).toBe(0);

    // Popula novamente e testa CLEAR_CACHES
    fetchMock.mockResolvedValueOnce(
      makeBasicResponse('<html>ok</html>', {
        status: 200,
        url: 'https://escaninhos.example.com/alunos',
      })
    );
    const third = dispatchFetch(alunosReq);
    await third.responsePromise!;
    await Promise.all(third.waitUntilPromises);
    expect(store.size).toBe(1);

    const clearPromises = dispatchMessage({ type: 'CLEAR_CACHES' });
    await Promise.all(clearPromises);
    expect(store.size).toBe(0);
  });
});
