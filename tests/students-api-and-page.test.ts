import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const {
  redirectMock,
  revalidatePathMock,
  listActiveUnitStudentsMock,
  updateStudentPaymentStatusMock,
  generateUnitSchoolReportMock,
} = vi.hoisted(() => ({
  redirectMock: vi.fn((destination: string) => {
    throw new Error(`NEXT_REDIRECT:${destination}`);
  }),
  revalidatePathMock: vi.fn(),
  listActiveUnitStudentsMock: vi.fn(),
  updateStudentPaymentStatusMock: vi.fn(),
  generateUnitSchoolReportMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  redirect: redirectMock,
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

vi.mock('@/modules/students/queries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/students/queries')>();
  return {
    ...actual,
    listActiveUnitStudents: listActiveUnitStudentsMock,
  };
});

vi.mock('@/modules/students/payment', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/students/payment')>();
  return {
    ...actual,
    updateStudentPaymentStatus: updateStudentPaymentStatusMock,
  };
});

vi.mock('@/modules/students/report', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/students/report')>();
  return {
    ...actual,
    generateUnitSchoolReport: generateUnitSchoolReportMock,
  };
});

import { auth } from '@/modules/auth/auth';
import { evaluateProxyRequest } from '@/proxy';
import {
  recordSchoolReportCoverageAction,
  updateStudentPaymentAction,
} from '@app/(app)/actions';
import AlunosPage from '@app/(app)/alunos/page';
import { PATCH as studentPaymentPatch } from '@app/api/students/[studentId]/payment/route';
import { GET as studentsReportGet } from '@app/api/students/report/route';
import { GET as studentsGet } from '@app/api/students/route';

const STUDENT_UUID = '22222222-2222-4222-8222-222222222222';
const UNIT_UUID = '11111111-1111-4111-8111-111111111111';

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
        schoolUnitId: UNIT_UUID,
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
        whatsapp: {
          guardianUrl: 'https://wa.me/5531999991111',
          studentUrl: null,
          hasDistinctStudent: false,
          primaryUrl: 'https://wa.me/5531999991111',
        },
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

  it('renderiza AlunosPage Server Component autenticado passando initialStudents, initialFilters e Server Actions', async () => {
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
      onUpdatePayment: updateStudentPaymentAction,
      onOpenSchoolReport: recordSchoolReportCoverageAction,
    });
  });
});

describe('Server Actions e APIs de pagamento (B1) e Lista Escolar (E02-REQ-06, E02-REQ-07, E02-REQ-09, INV-1, INV-2)', () => {
  const originalAllowlist = process.env.AUTHORIZED_MANAGER_EMAILS;

  afterEach(() => {
    process.env.AUTHORIZED_MANAGER_EMAILS = originalAllowlist;
    vi.clearAllMocks();
  });

  it('bloqueia updateStudentPaymentAction, recordSchoolReportCoverageAction, PATCH /api/students/[id]/payment e GET /api/students/report sem sessão válida (401/UNAUTHORIZED)', async () => {
    process.env.AUTHORIZED_MANAGER_EMAILS = 'gerente@escola.com';
    vi.mocked(auth).mockResolvedValue(null as never);

    const payActionRes = await updateStudentPaymentAction({
      studentId: STUDENT_UUID,
      paymentStatus: 'paid',
    });
    expect(payActionRes).toEqual({
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Entre novamente para continuar.',
    });

    const reportActionRes = await recordSchoolReportCoverageAction({ unitId: UNIT_UUID });
    expect(reportActionRes).toEqual({
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Entre novamente para continuar.',
    });

    const patchRes = await studentPaymentPatch(
      new NextRequest(`https://app.mundoescaninhos.com/api/students/${STUDENT_UUID}/payment`, {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus: 'paid' }),
      }),
      { params: Promise.resolve({ studentId: STUDENT_UUID }) }
    );
    expect(patchRes.status).toBe(401);
    expect(patchRes.headers.get('cache-control')).toBe('no-store');

    const reportRes = await studentsReportGet(
      new NextRequest(`https://app.mundoescaninhos.com/api/students/report?unitId=${UNIT_UUID}`)
    );
    expect(reportRes.status).toBe(401);
    expect(reportRes.headers.get('cache-control')).toBe('no-store');

    // Proxy também protege as 2 novas rotas API com 401 + Cache-Control: no-store
    const proxyPaymentRes = evaluateProxyRequest(
      new NextRequest(`https://app.mundoescaninhos.com/api/students/${STUDENT_UUID}/payment`),
      null,
      'gerente@escola.com'
    );
    expect(proxyPaymentRes.status).toBe(401);
    expect(proxyPaymentRes.headers.get('cache-control')).toBe('no-store');

    const proxyReportRes = evaluateProxyRequest(
      new NextRequest(`https://app.mundoescaninhos.com/api/students/report?unitId=${UNIT_UUID}`),
      null,
      'gerente@escola.com'
    );
    expect(proxyReportRes.status).toBe(401);
    expect(proxyReportRes.headers.get('cache-control')).toBe('no-store');

    expect(updateStudentPaymentStatusMock).not.toHaveBeenCalled();
    expect(generateUnitSchoolReportMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('valida PATCH /api/students/[studentId]/payment (400, 404, 409 B1, 500 e 200) e revalidatePath na Action/API (E02-REQ-06, E02-REQ-07)', async () => {
    process.env.AUTHORIZED_MANAGER_EMAILS = 'gerente@escola.com';
    vi.mocked(auth).mockResolvedValue({
      user: { email: 'gerente@escola.com', name: 'Daniela' },
      expires: new Date(Date.now() + 60_000).toISOString(),
    } as never);

    // 400 JSON inválido
    const badJsonRes = await studentPaymentPatch(
      new NextRequest(`https://app.mundoescaninhos.com/api/students/${STUDENT_UUID}/payment`, {
        method: 'PATCH',
        body: '{invalido',
      }),
      { params: Promise.resolve({ studentId: STUDENT_UUID }) }
    );
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.headers.get('cache-control')).toBe('no-store');

    // 400 UUID inválido, paymentStatus inválido e chave extra (.strict())
    const badUuidRes = await studentPaymentPatch(
      new NextRequest('https://app.mundoescaninhos.com/api/students/nao-uuid/payment', {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus: 'paid' }),
      }),
      { params: Promise.resolve({ studentId: 'nao-uuid' }) }
    );
    expect(badUuidRes.status).toBe(400);
    expect(badUuidRes.headers.get('cache-control')).toBe('no-store');

    const badStatusRes = await studentPaymentPatch(
      new NextRequest(`https://app.mundoescaninhos.com/api/students/${STUDENT_UUID}/payment`, {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus: 'cancelado' }),
      }),
      { params: Promise.resolve({ studentId: STUDENT_UUID }) }
    );
    expect(badStatusRes.status).toBe(400);

    const extraKeyRes = await studentPaymentPatch(
      new NextRequest(`https://app.mundoescaninhos.com/api/students/${STUDENT_UUID}/payment`, {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus: 'paid', extra: true }),
      }),
      { params: Promise.resolve({ studentId: STUDENT_UUID }) }
    );
    expect(extraKeyRes.status).toBe(400);
    expect(updateStudentPaymentStatusMock).not.toHaveBeenCalled();

    // 409 Guarda B1
    updateStudentPaymentStatusMock.mockResolvedValueOnce({
      ok: false,
      code: 'ALLOCATION_ACTIVE_B1',
      lockerNumber: 42,
      message: 'Libere o armário 42 antes de remover o pagamento.',
    });
    const b1Res = await studentPaymentPatch(
      new NextRequest(`https://app.mundoescaninhos.com/api/students/${STUDENT_UUID}/payment`, {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus: 'pending' }),
      }),
      { params: Promise.resolve({ studentId: STUDENT_UUID }) }
    );
    expect(b1Res.status).toBe(409);
    expect(b1Res.headers.get('cache-control')).toBe('no-store');
    expect(updateStudentPaymentStatusMock).toHaveBeenLastCalledWith({
      studentId: STUDENT_UUID,
      paymentStatus: 'pending',
    });
    expect(await b1Res.json()).toEqual({
      ok: false,
      code: 'ALLOCATION_ACTIVE_B1',
      lockerNumber: 42,
      message: 'Libere o armário 42 antes de remover o pagamento.',
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();

    // 404 inexistente / pending_setup
    updateStudentPaymentStatusMock.mockResolvedValueOnce({
      ok: false,
      code: 'NOT_FOUND',
      message: 'Aluno não encontrado nesta unidade.',
    });
    const notFoundRes = await studentPaymentPatch(
      new NextRequest(`https://app.mundoescaninhos.com/api/students/${STUDENT_UUID}/payment`, {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus: 'paid' }),
      }),
      { params: Promise.resolve({ studentId: STUDENT_UUID }) }
    );
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.headers.get('cache-control')).toBe('no-store');

    // 500 INTERNAL_ERROR
    updateStudentPaymentStatusMock.mockResolvedValueOnce({
      ok: false,
      code: 'INTERNAL_ERROR',
      message: 'Não foi possível salvar o pagamento. Tente novamente.',
    });
    const err500Res = await studentPaymentPatch(
      new NextRequest(`https://app.mundoescaninhos.com/api/students/${STUDENT_UUID}/payment`, {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus: 'paid' }),
      }),
      { params: Promise.resolve({ studentId: STUDENT_UUID }) }
    );
    expect(err500Res.status).toBe(500);
    expect(err500Res.headers.get('cache-control')).toBe('no-store');
    expect(revalidatePathMock).not.toHaveBeenCalled();

    // 200 sucesso na API + revalidatePath
    const successPayload = {
      ok: true as const,
      data: {
        studentId: STUDENT_UUID,
        schoolUnitId: UNIT_UUID,
        paymentStatus: 'paid' as const,
        paidAt: '2027-01-12T15:00:00.000Z',
        unitKpis: {
          schoolUnitId: UNIT_UUID,
          freeLockersCount: 200,
          paidUnallocatedCount: 4,
          pendingPaymentCount: 2,
        },
      },
    };
    updateStudentPaymentStatusMock.mockResolvedValueOnce(successPayload);
    const okRes = await studentPaymentPatch(
      new NextRequest(`https://app.mundoescaninhos.com/api/students/${STUDENT_UUID}/payment`, {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus: 'paid' }),
      }),
      { params: Promise.resolve({ studentId: STUDENT_UUID }) }
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('cache-control')).toBe('no-store');
    expect(updateStudentPaymentStatusMock).toHaveBeenLastCalledWith({
      studentId: STUDENT_UUID,
      paymentStatus: 'paid',
    });
    expect(await okRes.json()).toEqual(successPayload);
    expect(revalidatePathMock).toHaveBeenCalledWith('/(app)', 'layout');

    // Server Action propaga erro sem chamar revalidatePath e revalida apenas em sucesso
    revalidatePathMock.mockClear();
    updateStudentPaymentStatusMock.mockResolvedValueOnce({
      ok: false,
      code: 'ALLOCATION_ACTIVE_B1',
      lockerNumber: 42,
      message: 'Libere o armário 42 antes de remover o pagamento.',
    });
    const actionErrRes = await updateStudentPaymentAction({
      studentId: STUDENT_UUID,
      paymentStatus: 'pending',
    });
    expect(actionErrRes).toEqual({
      ok: false,
      code: 'ALLOCATION_ACTIVE_B1',
      lockerNumber: 42,
      message: 'Libere o armário 42 antes de remover o pagamento.',
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();

    updateStudentPaymentStatusMock.mockResolvedValueOnce(successPayload);
    const actionRes = await updateStudentPaymentAction({
      studentId: STUDENT_UUID,
      paymentStatus: 'paid',
    });
    expect(actionRes).toEqual(successPayload);
    expect(updateStudentPaymentStatusMock).toHaveBeenLastCalledWith({
      studentId: STUDENT_UUID,
      paymentStatus: 'paid',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/(app)', 'layout');
  });

  it('valida GET /api/students/report (400, 404 pending_setup, 500, 200 JSON e 200 CSV) e recordSchoolReportCoverageAction (E02-REQ-09)', async () => {
    process.env.AUTHORIZED_MANAGER_EMAILS = 'gerente@escola.com';
    vi.mocked(auth).mockResolvedValue({
      user: { email: 'gerente@escola.com', name: 'Daniela' },
      expires: new Date(Date.now() + 60_000).toISOString(),
    } as never);

    // 400 sem unitId/unitSlug, chave desconhecida, query duplicada ou format inválido
    const invalidReportUrls = [
      'https://app.mundoescaninhos.com/api/students/report',
      `https://app.mundoescaninhos.com/api/students/report?unitId=${UNIT_UUID}&extra=1`,
      `https://app.mundoescaninhos.com/api/students/report?unitId=${UNIT_UUID}&unitId=${UNIT_UUID}`,
      `https://app.mundoescaninhos.com/api/students/report?unitId=${UNIT_UUID}&format=xlsx`,
    ];
    for (const url of invalidReportUrls) {
      const badRes = await studentsReportGet(new NextRequest(url));
      expect(badRes.status).toBe(400);
      expect(badRes.headers.get('cache-control')).toBe('no-store');
    }
    expect(generateUnitSchoolReportMock).not.toHaveBeenCalled();

    // 404 pending_setup (Buritis)
    generateUnitSchoolReportMock.mockResolvedValueOnce({
      ok: false,
      code: 'NOT_FOUND',
      message: 'Unidade escolar não encontrada.',
    });
    const buritisRes = await studentsReportGet(
      new NextRequest(
        'https://app.mundoescaninhos.com/api/students/report?unitSlug=colegio-batista-mineiro-unidade-buritis'
      )
    );
    expect(buritisRes.status).toBe(404);
    expect(buritisRes.headers.get('cache-control')).toBe('no-store');
    expect(generateUnitSchoolReportMock).toHaveBeenLastCalledWith({
      unitId: undefined,
      unitSlug: 'colegio-batista-mineiro-unidade-buritis',
      format: 'json',
    });

    // 500 INTERNAL_ERROR
    generateUnitSchoolReportMock.mockResolvedValueOnce({
      ok: false,
      code: 'INTERNAL_ERROR',
      message: 'Não foi possível gerar a lista escolar.',
    });
    const report500Res = await studentsReportGet(
      new NextRequest(
        `https://app.mundoescaninhos.com/api/students/report?unitId=${UNIT_UUID}`
      )
    );
    expect(report500Res.status).toBe(500);
    expect(report500Res.headers.get('cache-control')).toBe('no-store');

    const mockReport = {
      ok: true as const,
      data: {
        cycleYear: 2027,
        unit: {
          id: UNIT_UUID,
          slug: 'colegio-santo-antonio-unidade-unica',
          institutionName: 'Colégio Santo Antônio',
          unitName: 'Unidade Única',
        },
        rows: [
          { fullName: 'Sofia Almeida', grade: '8º Ano', shift: 'Manhã', lockerNumber: 42 },
        ],
        plainText:
          'Colégio Santo Antônio — Unidade Única (2027)\nNome | Série | Turno | Nº do Escaninho\nSofia Almeida | 8º Ano | Manhã | 42',
        csvContent: '\uFEFFNome;Série;Turno;Nº do Escaninho\r\nSofia Almeida;8º Ano;Manhã;42',
        filename: 'lista-escaninhos-colegio-santo-antonio-unidade-unica-2027.csv',
        coverage: {
          allocatedCount: 1,
          paidCount: 2,
          coveragePct: 50,
        },
      },
    };

    // 200 JSON
    generateUnitSchoolReportMock.mockResolvedValueOnce(mockReport);
    const jsonRes = await studentsReportGet(
      new NextRequest(
        `https://app.mundoescaninhos.com/api/students/report?unitId=${UNIT_UUID}`
      )
    );
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.headers.get('cache-control')).toBe('no-store');
    expect(generateUnitSchoolReportMock).toHaveBeenLastCalledWith({
      unitId: UNIT_UUID,
      unitSlug: undefined,
      format: 'json',
    });
    expect(await jsonRes.json()).toEqual(mockReport);

    // 200 CSV com UTF-8 BOM, Content-Disposition e X-Content-Type-Options: nosniff
    generateUnitSchoolReportMock.mockResolvedValueOnce(mockReport);
    const csvRes = await studentsReportGet(
      new NextRequest(
        `https://app.mundoescaninhos.com/api/students/report?unitId=${UNIT_UUID}&format=csv`
      )
    );
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get('cache-control')).toBe('no-store');
    expect(csvRes.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    expect(csvRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(csvRes.headers.get('content-disposition')).toBe(
      'attachment; filename="lista-escaninhos-colegio-santo-antonio-unidade-unica-2027.csv"'
    );
    const csvBytes = new Uint8Array(await csvRes.arrayBuffer());
    expect(Array.from(csvBytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder('utf-8', { ignoreBOM: true }).decode(csvBytes)).toBe(
      mockReport.data.csvContent
    );

    // Server Action de cobertura retorna apenas métricas sem PII e propaga erros
    generateUnitSchoolReportMock.mockResolvedValueOnce(mockReport);
    const coverageActionRes = await recordSchoolReportCoverageAction({ unitId: UNIT_UUID });
    expect(generateUnitSchoolReportMock).toHaveBeenLastCalledWith({ unitId: UNIT_UUID });
    expect(coverageActionRes).toEqual({
      ok: true,
      data: {
        schoolUnitId: UNIT_UUID,
        coverage: {
          allocatedCount: 1,
          paidCount: 2,
          coveragePct: 50,
        },
      },
    });

    generateUnitSchoolReportMock.mockResolvedValueOnce({
      ok: false,
      code: 'NOT_FOUND',
      message: 'Unidade escolar não encontrada.',
    });
    const coverageErrRes = await recordSchoolReportCoverageAction({ unitId: UNIT_UUID });
    expect(coverageErrRes).toEqual({
      ok: false,
      code: 'NOT_FOUND',
      message: 'Unidade escolar não encontrada.',
    });
  });
});
