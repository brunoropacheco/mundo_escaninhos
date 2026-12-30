import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { revalidatePathMock, syncServiceMock } = vi.hoisted(() => ({
  revalidatePathMock: vi.fn(),
  syncServiceMock: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
}));

vi.mock('@/modules/auth/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/auth/auth')>();
  return {
    ...actual,
    auth: vi.fn(),
  };
});

vi.mock('@/modules/sheets-sync/service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/sheets-sync/service')>();
  return {
    ...actual,
    syncStudentsFromGoogleSheets: syncServiceMock,
  };
});

import { auth } from '@/modules/auth/auth';
import { SYNC_FAILURE_USER_MESSAGE } from '@/modules/sheets-sync/service';
import { evaluateProxyRequest } from '@/proxy';
import { syncGoogleSheetsAction } from '@app/(app)/actions';
import { POST as syncSheetsPost } from '@app/api/sync/sheets/route';

describe('Guardas de sessão da sincronização (Server Action e POST /api/sync/sheets — E01-REQ-10, INV-1, INV-2)', () => {
  const originalAllowlist = process.env.AUTHORIZED_MANAGER_EMAILS;

  afterEach(() => {
    process.env.AUTHORIZED_MANAGER_EMAILS = originalAllowlist;
    vi.clearAllMocks();
  });

  it('rejeita syncGoogleSheetsAction e POST /api/sync/sheets sem sessão válida sem chamar Google Sheets (INV-1, INV-2)', async () => {
    process.env.AUTHORIZED_MANAGER_EMAILS = 'gerente@escola.com';
    vi.mocked(auth).mockResolvedValue(null as never);

    const actionRes = await syncGoogleSheetsAction();
    expect(actionRes).toEqual({
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Entre novamente para continuar.',
    });

    const apiRes = await syncSheetsPost();
    expect(apiRes.status).toBe(401);
    expect(apiRes.headers.get('cache-control')).toBe('no-store');
    expect(await apiRes.json()).toEqual({
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Entre novamente para continuar.',
    });

    // Proxy também bloqueia /api/sync/sheets com 401 sem PII
    const proxyRes = evaluateProxyRequest(
      new NextRequest('https://app.mundoescaninhos.com/api/sync/sheets', { method: 'POST' }),
      null,
      'gerente@escola.com'
    );
    expect(proxyRes.status).toBe(401);
    expect(await proxyRes.json()).toEqual({
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Entre novamente para continuar.',
    });

    expect(syncServiceMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('bloqueia sessão de conta fora da allowlist mesmo com objeto Session presente', async () => {
    process.env.AUTHORIZED_MANAGER_EMAILS = 'gerente@escola.com';
    vi.mocked(auth).mockResolvedValue({
      user: { email: 'intruso@gmail.com', name: 'Intruso' },
      expires: new Date(Date.now() + 60_000).toISOString(),
    } as never);

    const actionRes = await syncGoogleSheetsAction();
    expect(actionRes).toEqual({
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Entre novamente para continuar.',
    });

    const apiRes = await syncSheetsPost();
    expect(apiRes.status).toBe(401);
    expect(syncServiceMock).not.toHaveBeenCalled();
  });

  it('executa sincronização autenticada na Server Action (revalidando /alunos) e no POST /api/sync/sheets com Cache-Control no-store', async () => {
    process.env.AUTHORIZED_MANAGER_EMAILS = 'gerente@escola.com';
    vi.mocked(auth).mockResolvedValue({
      user: { email: 'gerente@escola.com', name: 'Daniela' },
      expires: new Date(Date.now() + 60_000).toISOString(),
    } as never);

    const mockOk = {
      ok: true as const,
      data: {
        cycleYear: 2027,
        syncedAt: '2027-01-15T12:14:00.000Z',
        totalRowsRead: 5,
        importedCount: 3,
        insertedCount: 3,
        updatedCount: 0,
        unmatchedCount: 2,
        invalidRowCount: 0,
        activeUnitCounts: { 'unit-1': 3 },
      },
    };

    syncServiceMock.mockResolvedValue(mockOk);

    const actionRes = await syncGoogleSheetsAction();
    expect(actionRes).toEqual(mockOk);
    expect(revalidatePathMock).toHaveBeenCalledWith('/(app)', 'layout');

    revalidatePathMock.mockClear();

    const apiRes = await syncSheetsPost();
    expect(apiRes.status).toBe(200);
    expect(apiRes.headers.get('cache-control')).toBe('no-store');
    expect(revalidatePathMock).toHaveBeenCalledWith('/(app)', 'layout');
    expect(await apiRes.json()).toEqual(mockOk);
  });

  it('mapeia erros de cabeçalho incompatível e falhas do Sheets/banco para status HTTP 422/502/503/504/500 sem PII', async () => {
    process.env.AUTHORIZED_MANAGER_EMAILS = 'gerente@escola.com';
    vi.mocked(auth).mockResolvedValue({
      user: { email: 'gerente@escola.com', name: 'Daniela' },
      expires: new Date(Date.now() + 60_000).toISOString(),
    } as never);

    const cases: Array<{ code: string; status: number }> = [
      { code: 'INCOMPATIBLE_HEADERS', status: 422 },
      { code: 'SHEETS_API_ERROR', status: 502 },
      { code: 'SHEETS_READ_FAILED', status: 502 },
      { code: 'SHEETS_CONFIG_INVALID', status: 503 },
      { code: 'SHEETS_TIMEOUT', status: 504 },
      { code: 'SHEETS_SYNC_DB_ERROR', status: 500 },
    ];

    for (const testCase of cases) {
      syncServiceMock.mockResolvedValueOnce({
        ok: false,
        code: testCase.code,
        message: SYNC_FAILURE_USER_MESSAGE,
      });

      const res = await syncSheetsPost();
      expect(res.status).toBe(testCase.status);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(await res.json()).toEqual({
        ok: false,
        code: testCase.code,
        message: SYNC_FAILURE_USER_MESSAGE,
      });
    }
  });
});
