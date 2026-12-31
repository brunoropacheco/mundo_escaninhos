import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { redirectMock, listActiveUnitStudentsMock } = vi.hoisted(() => ({
  redirectMock: vi.fn((destination: string) => {
    throw new Error(`NEXT_REDIRECT:${destination}`);
  }),
  listActiveUnitStudentsMock: vi.fn(),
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

vi.mock('@/modules/students/queries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/students/queries')>();
  return {
    ...actual,
    listActiveUnitStudents: listActiveUnitStudentsMock,
  };
});

import { auth } from '@/modules/auth/auth';
import { evaluateProxyRequest } from '@/proxy';
import AlunosPage from '@app/(app)/alunos/page';
import { GET as studentsGet } from '@app/api/students/route';

describe('Guarda fail-closed e validação de GET /api/students e /alunos (E02-REQ-02, E02-REQ-05, INV-1, INV-2)', () => {
  const originalAllowlist = process.env.AUTHORIZED_MANAGER_EMAILS;

  afterEach(() => {
    process.env.AUTHORIZED_MANAGER_EMAILS = originalAllowlist;
    vi.clearAllMocks();
  });

  it('bloqueia GET /api/students e /alunos sem sessão ou fora da allowlist sem consultar students no banco (INV-1, INV-2)', async () => {
    process.env.AUTHORIZED_MANAGER_EMAILS = 'gerente@escola.com';
    vi.mocked(auth).mockResolvedValue(null as never);

    const apiRes = await studentsGet(
      new NextRequest('https://app.mundoescaninhos.com/api/students')
    );
    expect(apiRes.status).toBe(401);
    expect(apiRes.headers.get('cache-control')).toBe('no-store');
    expect(await apiRes.json()).toEqual({
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Entre novamente para continuar.',
    });

    // Proxy também retorna 401 com Cache-Control: no-store para /api/students e 307 para /alunos
    const proxyApiRes = evaluateProxyRequest(
      new NextRequest('https://app.mundoescaninhos.com/api/students'),
      null,
      'gerente@escola.com'
    );
    expect(proxyApiRes.status).toBe(401);
    expect(proxyApiRes.headers.get('cache-control')).toBe('no-store');

    const proxyPageRes = evaluateProxyRequest(
      new NextRequest('https://app.mundoescaninhos.com/alunos'),
      null,
      'gerente@escola.com'
    );
    expect(proxyPageRes.status).toBe(307);
    expect(proxyPageRes.headers.get('location')).toBe(
      'https://app.mundoescaninhos.com/login?reason=expired'
    );

    await expect(AlunosPage()).rejects.toThrow('NEXT_REDIRECT:/login?reason=expired');
    expect(listActiveUnitStudentsMock).not.toHaveBeenCalled();

    // Sessão de conta fora da allowlist também é bloqueada
    vi.mocked(auth).mockResolvedValue({
      user: { email: 'intruso@gmail.com', name: 'Intruso' },
      expires: new Date(Date.now() + 60_000).toISOString(),
    } as never);

    const forbiddenApiRes = await studentsGet(
      new NextRequest('https://app.mundoescaninhos.com/api/students')
    );
    expect(forbiddenApiRes.status).toBe(401);
    expect(forbiddenApiRes.headers.get('cache-control')).toBe('no-store');

    await expect(AlunosPage()).rejects.toThrow('NEXT_REDIRECT:/login?reason=expired');
    expect(listActiveUnitStudentsMock).not.toHaveBeenCalled();
  });

  it('retorna 400 sem PII para parâmetros de query inválidos em GET /api/students (E02-REQ-02)', async () => {
    process.env.AUTHORIZED_MANAGER_EMAILS = 'gerente@escola.com';
    vi.mocked(auth).mockResolvedValue({
      user: { email: 'gerente@escola.com', name: 'Daniela' },
      expires: new Date(Date.now() + 60_000).toISOString(),
    } as never);

    const invalidUrls = [
      'https://app.mundoescaninhos.com/api/students?payment=invalido',
      'https://app.mundoescaninhos.com/api/students?allocation=qualquer',
      'https://app.mundoescaninhos.com/api/students?unitId=nao-e-uuid',
      'https://app.mundoescaninhos.com/api/students?unitSlug=SLUG%20INVALIDO!',
      'https://app.mundoescaninhos.com/api/students?desconhecido=1',
      'https://app.mundoescaninhos.com/api/students?payment=paid&payment=pending',
      `https://app.mundoescaninhos.com/api/students?q=${'a'.repeat(121)}`,
    ];

    for (const url of invalidUrls) {
      const res = await studentsGet(new NextRequest(url));
      expect(res.status).toBe(400);
      expect(res.headers.get('cache-control')).toBe('no-store');
      const body = await res.json();
      expect(body).toEqual({
        ok: false,
        code: 'INVALID_QUERY',
        message: 'Parâmetros de busca inválidos.',
      });
    }

    expect(listActiveUnitStudentsMock).not.toHaveBeenCalled();
  });

  it('retorna 200 com Cache-Control no-store e filtros encaminhados em GET /api/students autenticado e sanitiza erro 500', async () => {
    process.env.AUTHORIZED_MANAGER_EMAILS = 'gerente@escola.com';
    vi.mocked(auth).mockResolvedValue({
      user: { email: 'gerente@escola.com', name: 'Daniela' },
      expires: new Date(Date.now() + 60_000).toISOString(),
    } as never);

    const mockStudents = [
      {
        id: 'st-1',
        cycleYear: 2027,
        schoolUnitId: '11111111-1111-4111-8111-111111111111',
        schoolUnitSlug: 'colegio-santo-antonio-unidade-unica',
        institutionName: 'Colégio Santo Antônio',
        unitName: 'Unidade Única',
        referenceAnnualPriceCents: 16000,
        fullName: 'João Pedro',
        grade: '7º Ano',
        shift: 'Manhã',
        guardianName: 'Carla Silva',
        desiredSectorId: null,
        desiredSectorName: 'Acima da Prefeitura',
        heightLabel: '1,55',
        paymentStatus: 'paid' as const,
        paidAt: '2027-01-10T12:00:00.000Z',
        allocatedLockerId: null,
        allocatedLockerNumber: null,
        possibleDuplicate: true,
        submittedAt: '2027-01-09T12:00:00.000Z',
      },
    ];
    listActiveUnitStudentsMock.mockResolvedValueOnce(mockStudents);

    const okRes = await studentsGet(
      new NextRequest(
        'https://app.mundoescaninhos.com/api/students?unitSlug=colegio-santo-antonio-unidade-unica&payment=paid&allocation=unallocated&q=joao'
      )
    );

    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('cache-control')).toBe('no-store');
    expect(listActiveUnitStudentsMock).toHaveBeenCalledWith(undefined, {
      cycleYear: 2027,
      unitId: undefined,
      unitSlug: 'colegio-santo-antonio-unidade-unica',
      payment: 'paid',
      allocation: 'unallocated',
      search: 'joao',
    });
    expect(await okRes.json()).toEqual({
      ok: true,
      data: {
        cycleYear: 2027,
        students: mockStudents,
        filters: {
          payment: 'paid',
          allocation: 'unallocated',
          search: 'joao',
        },
      },
    });

    // Erro interno sanitizado sem vazar string de conexão/PII
    listActiveUnitStudentsMock.mockRejectedValueOnce(
      Object.assign(new Error('failed postgres://user:pass@host/db'), { code: '08006' })
    );

    const errRes = await studentsGet(
      new NextRequest('https://app.mundoescaninhos.com/api/students')
    );
    expect(errRes.status).toBe(500);
    expect(errRes.headers.get('cache-control')).toBe('no-store');
    const errText = await errRes.text();
    expect(errText).not.toContain('postgres://');
    expect(JSON.parse(errText)).toEqual({
      ok: false,
      code: 'INTERNAL_ERROR',
      message: 'Não foi possível carregar os alunos.',
    });
  });

  it('renderiza AlunosPage Server Component autenticado passando initialStudents e initialFilters de searchParams', async () => {
    process.env.AUTHORIZED_MANAGER_EMAILS = 'gerente@escola.com';
    vi.mocked(auth).mockResolvedValueOnce({
      user: { email: 'gerente@escola.com', name: 'Daniela' },
      expires: new Date(Date.now() + 60_000).toISOString(),
    } as never);
    listActiveUnitStudentsMock.mockResolvedValueOnce([]);

    const element = await AlunosPage({
      searchParams: Promise.resolve({
        payment: 'paid',
        allocation: 'unallocated',
        q: 'joao',
      }),
    });

    expect(listActiveUnitStudentsMock).toHaveBeenCalledTimes(1);
    expect(element.props).toEqual({
      initialStudents: [],
      initialFilters: {
        payment: 'paid',
        allocation: 'unallocated',
        search: 'joao',
      },
    });
  });
});
