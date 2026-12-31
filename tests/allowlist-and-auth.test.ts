import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  isAuthorizedManagerEmail,
  normalizeEmail,
  parseAuthorizedManagerEmails,
} from '@/modules/auth/allowlist';

const { redirectMock } = vi.hoisted(() => ({
  redirectMock: vi.fn((destination: string) => {
    throw new Error(`NEXT_REDIRECT:${destination}`);
  }),
}));

vi.mock('next/navigation', () => ({
  redirect: redirectMock,
}));

vi.mock('@/modules/auth/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/auth/auth')>();
  return {
    ...actual,
    auth: vi.fn(),
  };
});

vi.mock('@/modules/schools/queries', () => ({
  getActiveSchoolUnits: vi.fn(),
  getSyncedStudentsOverview: vi.fn(),
}));

vi.mock('@/modules/students/queries', () => ({
  getActiveUnitsKpis: vi.fn(),
}));

import { auth, authConfig, evaluateGoogleSignIn } from '@/modules/auth/auth';
import {
  requireActionManagerSession,
  requireManagerSession,
  validateSession,
} from '@/modules/auth/guard';
import { getActiveSchoolUnits, getSyncedStudentsOverview } from '@/modules/schools/queries';
import { getActiveUnitsKpis } from '@/modules/students/queries';
import { evaluateProxyRequest } from '@/proxy';
import { syncGoogleSheetsAction } from '@app/(app)/actions';
import AuthenticatedAppLayout from '@app/(app)/layout';
import HomePage from '@app/page';
import { GET as healthGet } from '@app/api/health/route';
import { GET as schoolsGet } from '@app/api/schools/route';

describe('Allowlist e autenticação fail-closed (E01-REQ-01..03, INV-1, INV-2)', () => {
  const originalAllowlist = process.env.AUTHORIZED_MANAGER_EMAILS;

  afterEach(() => {
    process.env.AUTHORIZED_MANAGER_EMAILS = originalAllowlist;
    vi.clearAllMocks();
  });

  it('normaliza e valida e-mail presente na allowlist (E01-REQ-01, INV-1)', () => {
    const raw = ' Gerente@Escola.com , segundo@escola.com ';
    expect(normalizeEmail('  GERENTE@ESCOLA.COM ')).toBe('gerente@escola.com');
    expect(Array.from(parseAuthorizedManagerEmails(raw))).toEqual([
      'gerente@escola.com',
      'segundo@escola.com',
    ]);
    expect(isAuthorizedManagerEmail('GERENTE@escola.com', raw)).toBe(true);
    expect(
      evaluateGoogleSignIn({
        provider: 'google',
        email: '  Gerente@Escola.com ',
        emailVerified: true,
        rawAllowlist: raw,
      })
    ).toBe(true);
  });

  it('bloqueia conta fora da allowlist, emailVerified ausente/falso e falha fechado quando env está vazia (E01-REQ-02, INV-1)', () => {
    const raw = 'gerente@escola.com';
    expect(isAuthorizedManagerEmail('intruso@gmail.com', raw)).toBe(false);
    expect(isAuthorizedManagerEmail('gerente@escola.com', '')).toBe(false);
    expect(isAuthorizedManagerEmail('gerente@escola.com', undefined)).toBe(false);
    expect(isAuthorizedManagerEmail(null, raw)).toBe(false);

    expect(
      evaluateGoogleSignIn({
        provider: 'google',
        email: 'intruso@gmail.com',
        emailVerified: true,
        rawAllowlist: raw,
      })
    ).toBe(false);

    expect(
      evaluateGoogleSignIn({
        provider: 'google',
        email: 'gerente@escola.com',
        emailVerified: false,
        rawAllowlist: raw,
      })
    ).toBe(false);

    expect(
      evaluateGoogleSignIn({
        provider: 'google',
        email: 'gerente@escola.com',
        emailVerified: null,
        rawAllowlist: raw,
      })
    ).toBe(false);

    expect(
      evaluateGoogleSignIn({
        provider: 'google',
        email: 'gerente@escola.com',
        emailVerified: undefined,
        rawAllowlist: raw,
      })
    ).toBe(false);

    expect(
      evaluateGoogleSignIn({
        provider: 'credentials',
        email: 'gerente@escola.com',
        emailVerified: true,
        rawAllowlist: raw,
      })
    ).toBe(false);
  });

  it('valida authConfig.callbacks (signIn, jwt, session) com fallback de profile.email e email_verified fail-closed', async () => {
    process.env.AUTHORIZED_MANAGER_EMAILS = 'gerente@escola.com';

    const signInCb = authConfig.callbacks?.signIn;
    const jwtCb = authConfig.callbacks?.jwt;
    const sessionCb = authConfig.callbacks?.session;
    expect(signInCb).toBeDefined();
    expect(jwtCb).toBeDefined();
    expect(sessionCb).toBeDefined();

    // Autoriza com user.email + email_verified === true
    expect(
      await signInCb!({
        user: { id: '1', email: '  Gerente@Escola.com ' },
        account: { provider: 'google', type: 'oauth', providerAccountId: 'g1' },
        profile: { email_verified: true },
      })
    ).toBe(true);

    // Fallback para profile.email quando user.email é só espaços
    expect(
      await signInCb!({
        user: { id: '1', email: '   ' },
        account: { provider: 'google', type: 'oauth', providerAccountId: 'g1' },
        profile: { email: 'gerente@escola.com', email_verified: true },
      })
    ).toBe(true);

    // Rejeita email_verified ausente ou string "false" (fail-closed)
    expect(
      await signInCb!({
        user: { id: '1', email: 'gerente@escola.com' },
        account: { provider: 'google', type: 'oauth', providerAccountId: 'g1' },
        profile: {},
      })
    ).toBe(false);

    expect(
      await signInCb!({
        user: { id: '1', email: 'gerente@escola.com' },
        account: { provider: 'google', type: 'oauth', providerAccountId: 'g1' },
        profile: { email_verified: 'false' as unknown as boolean },
      })
    ).toBe(false);

    // jwt e session normalizam e-mail e preservam nome
    const token = await jwtCb!({
      token: {},
      user: { id: '1', email: '  GERENTE@Escola.com ', name: 'Daniela' },
      account: null,
    });
    expect(token?.email).toBe('gerente@escola.com');
    expect(token?.name).toBe('Daniela');

    const session = await sessionCb!({
      session: {
        sessionToken: 'test-session-token',
        userId: '1',
        user: { id: '1', email: 'OLD@x.com', name: null, emailVerified: null },
        expires: new Date(Date.now() + 60_000).toISOString() as unknown as Date & string,
      },
      token: { email: '  GERENTE@Escola.com ', name: 'Daniela' },
      user: { id: '1', email: 'gerente@escola.com', emailVerified: null },
      newSession: undefined,
      trigger: 'update',
    });
    expect(session.user?.email).toBe('gerente@escola.com');
    expect(session.user?.name).toBe('Daniela');
  });

  it('redireciona páginas protegidas com 307 para /login?reason=expired quando sem sessão (E01-REQ-03, INV-2)', () => {
    const allowlist = 'gerente@escola.com';

    for (const pathname of ['/alunos', '/mapa', '/senhas', '/']) {
      const req = new NextRequest(`https://app.mundoescaninhos.com${pathname}`);
      const res = evaluateProxyRequest(req, null, allowlist);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.mundoescaninhos.com/login?reason=expired'
      );
    }
  });

  it('garante que requireManagerSession, AuthenticatedAppLayout e HomePage redirecionam sem consultar unidades (INV-2)', async () => {
    process.env.AUTHORIZED_MANAGER_EMAILS = 'gerente@escola.com';
    vi.mocked(auth).mockResolvedValue(null as never);

    await expect(requireManagerSession()).rejects.toThrow('NEXT_REDIRECT:/login?reason=expired');
    await expect(
      AuthenticatedAppLayout({ children: null })
    ).rejects.toThrow('NEXT_REDIRECT:/login?reason=expired');
    await expect(HomePage()).rejects.toThrow('NEXT_REDIRECT:/login?reason=expired');

    expect(getActiveSchoolUnits).not.toHaveBeenCalled();
    expect(getSyncedStudentsOverview).not.toHaveBeenCalled();
    expect(getActiveUnitsKpis).not.toHaveBeenCalled();
  });

  it('passa initialSyncedAt, initialStudentCounts, initialUnitKpis e onSync=syncGoogleSheetsAction no AuthenticatedAppLayout autenticado', async () => {
    process.env.AUTHORIZED_MANAGER_EMAILS = 'gerente@escola.com';
    vi.mocked(auth).mockResolvedValueOnce({
      user: { email: 'gerente@escola.com', name: 'Daniela' },
      expires: new Date(Date.now() + 60_000).toISOString(),
    } as never);
    vi.mocked(getActiveSchoolUnits).mockResolvedValueOnce([]);
    vi.mocked(getSyncedStudentsOverview).mockResolvedValueOnce({
      countsByActiveUnitId: { 'unit-1': 5 },
      lastSyncedAt: '2027-01-15T12:14:00.000Z',
    });
    vi.mocked(getActiveUnitsKpis).mockResolvedValueOnce({
      'unit-1': {
        schoolUnitId: 'unit-1',
        freeLockersCount: 61,
        paidUnallocatedCount: 3,
        pendingPaymentCount: 2,
      },
    });

    const element = await AuthenticatedAppLayout({ children: null });
    expect(element.props).toMatchObject({
      units: [],
      initialSyncedAt: '2027-01-15T12:14:00.000Z',
      initialStudentCounts: { 'unit-1': 5 },
      initialUnitKpis: {
        'unit-1': {
          schoolUnitId: 'unit-1',
          freeLockersCount: 61,
          paidUnallocatedCount: 3,
          pendingPaymentCount: 2,
        },
      },
      onSync: syncGoogleSheetsAction,
    });
  });

  it('retorna 401 sem PII em APIs autenticadas quando sem sessão ou e-mail removido da allowlist', async () => {
    const allowlist = 'gerente@escola.com';
    const apiReq = new NextRequest('https://app.mundoescaninhos.com/api/schools');
    const proxyRes = evaluateProxyRequest(apiReq, null, allowlist);
    expect(proxyRes.status).toBe(401);
    const proxyBody = await proxyRes.json();
    expect(proxyBody).toEqual({
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Entre novamente para continuar.',
    });

    const revokedSession = {
      user: { email: 'antiga@escola.com', name: 'Antiga' },
      expires: new Date(Date.now() + 60_000).toISOString(),
    };
    expect(validateSession(revokedSession, allowlist)).toBeNull();
    const revokedRes = evaluateProxyRequest(apiReq, revokedSession, allowlist);
    expect(revokedRes.status).toBe(401);
  });

  it('permite rotas públicas (/login, /login/, /api/auth/*, /api/health) sem sessão e com Cache-Control correto', async () => {
    for (const pathname of ['/login', '/login/', '/api/auth/signin', '/api/health']) {
      const req = new NextRequest(`https://app.mundoescaninhos.com${pathname}`);
      const res = evaluateProxyRequest(req, null, 'gerente@escola.com');
      expect(res.status).toBe(200);
    }

    const healthRes = await healthGet();
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers.get('cache-control')).toBe('no-store');
    const healthJson = await healthRes.json();
    expect(healthJson).toEqual({
      ok: true,
      status: 'ok',
      service: 'mundo-dos-escaninhos',
    });
  });

  it('valida Route Handler /api/schools (401, 200 com Cache-Control, 500 sanitizado) e guarda de Server Action (INV-2)', async () => {
    process.env.AUTHORIZED_MANAGER_EMAILS = 'gerente@escola.com';
    vi.mocked(auth).mockResolvedValueOnce(null as never);

    const unauthorizedRes = await schoolsGet();
    expect(unauthorizedRes.status).toBe(401);
    expect(await unauthorizedRes.json()).toEqual({
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Entre novamente para continuar.',
    });

    vi.mocked(auth).mockResolvedValueOnce(null as never);
    const actionResult = await requireActionManagerSession();
    expect(actionResult).toEqual({
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Entre novamente para continuar.',
    });

    vi.mocked(auth).mockResolvedValueOnce({
      user: { email: 'gerente@escola.com', name: 'Daniela' },
      expires: new Date(Date.now() + 60_000).toISOString(),
    } as never);
    vi.mocked(getActiveSchoolUnits).mockResolvedValueOnce([]);

    const okRes = await schoolsGet();
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('cache-control')).toBe('private, no-cache');
    expect(await okRes.json()).toEqual({
      ok: true,
      data: { units: [] },
    });

    // Erro 500 sanitizado sem vazar stack/PII
    vi.mocked(auth).mockResolvedValueOnce({
      user: { email: 'gerente@escola.com', name: 'Daniela' },
      expires: new Date(Date.now() + 60_000).toISOString(),
    } as never);
    vi.mocked(getActiveSchoolUnits).mockRejectedValueOnce(
      Object.assign(new Error('connection failed to postgres://secret'), { code: '08006' })
    );

    const errRes = await schoolsGet();
    expect(errRes.status).toBe(500);
    const errText = await errRes.text();
    expect(errText).not.toContain('postgres://');
    expect(JSON.parse(errText)).toEqual({
      ok: false,
      code: 'INTERNAL_ERROR',
      message: 'Não foi possível carregar as unidades escolares.',
    });
  });

  it('redireciona sessão válida de / para /alunos e de /login (sem erro) para /alunos', () => {
    const allowlist = 'gerente@escola.com';
    const session = {
      user: { email: 'gerente@escola.com', name: 'Daniela' },
      expires: new Date(Date.now() + 60_000).toISOString(),
    };

    const rootRes = evaluateProxyRequest(
      new NextRequest('https://app.mundoescaninhos.com/'),
      session,
      allowlist
    );
    expect(rootRes.status).toBe(307);
    expect(rootRes.headers.get('location')).toBe('https://app.mundoescaninhos.com/alunos');

    const loginRes = evaluateProxyRequest(
      new NextRequest('https://app.mundoescaninhos.com/login'),
      session,
      allowlist
    );
    expect(loginRes.status).toBe(307);
    expect(loginRes.headers.get('location')).toBe('https://app.mundoescaninhos.com/alunos');
  });
});
