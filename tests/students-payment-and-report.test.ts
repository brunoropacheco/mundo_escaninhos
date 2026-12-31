import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as schema from '@/db/schema';
import { seedCatalog2027 } from '@/db/seed';
import { createLogger, type StructuredLogEntry } from '@/lib/logger';
import { updateStudentPaymentStatus } from '@/modules/students/payment';
import {
  listActiveUnitStudents,
  type StudentsQueryableDb,
} from '@/modules/students/queries';
import {
  buildSchoolReportFilename,
  buildSchoolReportRows,
  computeUnitCoverage,
  formatSchoolReportCsv,
  formatSchoolReportPlainText,
  generateUnitSchoolReport,
} from '@/modules/students/report';
import {
  buildStudentWhatsappLinks,
  buildWaMeUrl,
  normalizeWaMePhone,
} from '@/modules/students/whatsapp';
import { createTestPostgres, eq, type TestPostgresContext } from './helpers/postgres-test-db';

describe('Helpers puros de WhatsApp wa.me (E02-REQ-08)', () => {
  it('normaliza 11 dígitos com DDI 55, trata tronco 0, saída 00, + explícito e rejeita ausentes/zero à esquerda', () => {
    expect(normalizeWaMePhone('31999991111')).toBe('5531999991111');
    expect(normalizeWaMePhone('(31) 99999-1111')).toBe('5531999991111');
    expect(normalizeWaMePhone('031999991111')).toBe('5531999991111');
    expect(normalizeWaMePhone('5531999991111')).toBe('5531999991111');
    expect(normalizeWaMePhone('+55 (31) 99999-1111')).toBe('5531999991111');
    expect(normalizeWaMePhone('005531999991111')).toBe('5531999991111');
    expect(normalizeWaMePhone('+1 415 555 0123')).toBe('14155550123');
    expect(normalizeWaMePhone('141555501234')).toBe('141555501234');
    expect(normalizeWaMePhone('+1 (415) 555-01234')).toBe('141555501234');

    expect(normalizeWaMePhone(null)).toBeNull();
    expect(normalizeWaMePhone(undefined)).toBeNull();
    expect(normalizeWaMePhone('')).toBeNull();
    expect(normalizeWaMePhone('3199991111')).toBeNull(); // 10 dígitos
    expect(normalizeWaMePhone('1234567890123456')).toBeNull(); // 16 dígitos
    expect(normalizeWaMePhone('00000000000')).toBeNull();
    expect(normalizeWaMePhone('00000000001')).toBeNull();

    expect(buildWaMeUrl('31999991111')).toBe('https://wa.me/5531999991111');
    expect(buildWaMeUrl('031999991111')).toBe('https://wa.me/5531999991111');
    expect(buildWaMeUrl('+1 415 555 0123')).toBe('https://wa.me/14155550123');
    expect(buildWaMeUrl('141555501234')).toBe('https://wa.me/141555501234');
    expect(buildWaMeUrl('invalido')).toBeNull();
  });

  it('deriva links do responsável e aluno detectando número distinto ou equivalente com/sem DDI 55', () => {
    expect(
      buildStudentWhatsappLinks({
        guardianPhone: '31999991111',
        guardianWhatsapp: '31999991111',
        studentWhatsapp: '5531999991111',
      })
    ).toEqual({
      guardianUrl: 'https://wa.me/5531999991111',
      studentUrl: 'https://wa.me/5531999991111',
      hasDistinctStudent: false,
      primaryUrl: 'https://wa.me/5531999991111',
    });

    expect(
      buildStudentWhatsappLinks({
        guardianPhone: '31999991111',
        guardianWhatsapp: '31999991111',
        studentWhatsapp: '31988882222',
      })
    ).toEqual({
      guardianUrl: 'https://wa.me/5531999991111',
      studentUrl: 'https://wa.me/5531988882222',
      hasDistinctStudent: true,
      primaryUrl: 'https://wa.me/5531999991111',
    });

    // Fallback para guardianPhone quando guardianWhatsapp está ausente
    expect(
      buildStudentWhatsappLinks({
        guardianPhone: '141555501234',
        guardianWhatsapp: null,
        studentWhatsapp: null,
      })
    ).toEqual({
      guardianUrl: 'https://wa.me/141555501234',
      studentUrl: null,
      hasDistinctStudent: false,
      primaryUrl: 'https://wa.me/141555501234',
    });

    // Ambos ausentes/inválidos -> primaryUrl = null
    expect(
      buildStudentWhatsappLinks({
        guardianPhone: '123',
        guardianWhatsapp: '',
        studentWhatsapp: null,
      })
    ).toEqual({
      guardianUrl: null,
      studentUrl: null,
      hasDistinctStudent: false,
      primaryUrl: null,
    });
  });
});

describe('Helpers puros da Lista Escolar e CSV seguro (E02-REQ-09, OKR-1)', () => {
  it('monta linhas ordenadas em pt-BR, texto plano e CSV UTF-8 BOM com ; e proteção anti-fórmula', () => {
    const rows = buildSchoolReportRows([
      { fullName: 'Sofia Almeida', grade: '8º Ano', shift: 'Manhã', allocatedLockerNumber: 42 },
      { fullName: 'Sem Armário', grade: '7º Ano', shift: 'Tarde', allocatedLockerNumber: null },
      { fullName: 'Ágata Souza', grade: '6º Ano', shift: 'Tarde', allocatedLockerNumber: 7 },
    ]);

    expect(rows).toEqual([
      { fullName: 'Ágata Souza', grade: '6º Ano', shift: 'Tarde', lockerNumber: 7 },
      { fullName: 'Sofia Almeida', grade: '8º Ano', shift: 'Manhã', lockerNumber: 42 },
    ]);

    const plainText = formatSchoolReportPlainText(
      { institutionName: 'Colégio Santo Antônio', unitName: 'Unidade Única' },
      rows,
      2027
    );
    expect(plainText).toContain('Colégio Santo Antônio — Unidade Única (2027)');
    expect(plainText).toContain('Nome | Série | Turno | Nº do Escaninho');
    expect(plainText).toContain('Ágata Souza | 6º Ano | Tarde | 7');
    expect(plainText).toContain('Sofia Almeida | 8º Ano | Manhã | 42');
    expect(
      formatSchoolReportPlainText(
        { institutionName: 'Colégio Santo Antônio', unitName: 'Unidade Única' },
        []
      )
    ).toBe('');

    const csv = formatSchoolReportCsv([
      { fullName: '=SUM(A1)', grade: '+CMD', shift: '-Tarde', lockerNumber: 1 },
      { fullName: '@IMPORT;"teste"', grade: '\t6º Ano', shift: '\rManhã', lockerNumber: 2 },
      { fullName: ' =SUM(A1)', grade: '\n=CMD', shift: 'Manhã', lockerNumber: 3 },
    ]);

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain("'=SUM(A1);'+CMD;'-Tarde;1");
    expect(csv).toContain('"\'@IMPORT;""teste""";\'\t6º Ano;"\'\rManhã";2');
    expect(csv).toContain("'\u0020=SUM(A1);\"'\n=CMD\";Manhã;3");

    // Limpeza de quebras de linha e | em texto plano
    const sanitizedPlain = formatSchoolReportPlainText(
      { institutionName: 'Colégio\nTeste', unitName: 'Unidade | Sul' },
      [{ fullName: 'Maria\nClara', grade: '7º | A', shift: 'Manhã\r\nIntegral', lockerNumber: 5 }],
      2027
    );
    expect(sanitizedPlain.split('\n')).toEqual([
      'Colégio Teste — Unidade / Sul (2027)',
      'Nome | Série | Turno | Nº do Escaninho',
      'Maria Clara | 7º / A | Manhã Integral | 5',
    ]);

    expect(buildSchoolReportFilename('colegio-santo-antonio-unidade-unica', 2027)).toBe(
      'lista-escaninhos-colegio-santo-antonio-unidade-unica-2027.csv'
    );
    expect(computeUnitCoverage(2, 4)).toEqual({
      allocatedCount: 2,
      paidCount: 4,
      coveragePct: 50,
    });
    expect(computeUnitCoverage(0, 0)).toEqual({
      allocatedCount: 0,
      paidCount: 0,
      coveragePct: 0,
    });
    // Clamp coveragePct em [0, 100] mesmo em cenário anômalo allocated > paid
    expect(computeUnitCoverage(5, 3)).toEqual({
      allocatedCount: 5,
      paidCount: 3,
      coveragePct: 100,
    });
  });
});

describe('Pagamento transacional, guarda B1, WhatsApp no DTO e Lista Escolar contra PostgreSQL/PGlite (E02-REQ-06..10)', () => {
  let ctx: TestPostgresContext;
  let capturedLogs: Array<{ line: string; entry: StructuredLogEntry }>;
  let testLogger: ReturnType<typeof createLogger>;

  beforeEach(async () => {
    ctx = await createTestPostgres();
    await ctx.migrate();
    await seedCatalog2027(ctx.db);
    capturedLogs = [];
    testLogger = createLogger((line, entry) => {
      capturedLogs.push({ line, entry });
    });
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  async function insertStudent(
    overrides: Partial<typeof schema.students.$inferInsert> & {
      schoolUnitId: string;
      sourceRowKey: string;
      fullName: string;
    }
  ) {
    const [inserted] = await ctx.db
      .insert(schema.students)
      .values({
        cycleYear: 2027,
        heightLabel: '1,55',
        grade: '7º Ano',
        shift: 'Manhã',
        guardianName: 'Carla Silva',
        guardianPhone: '31999991111',
        guardianWhatsapp: '31999991111',
        studentWhatsapp: '31988882222',
        paymentMethod: 'PIX',
        termsAccepted: true,
        paymentStatus: 'pending',
        ...overrides,
      })
      .returning();

    return inserted;
  }

  it('projeta whatsapp no DTO sem expor colunas cruas de telefone (E02-REQ-08, INV-2)', async () => {
    const allUnits = await ctx.db.select().from(schema.schoolUnits);
    const csa = allUnits.find((u) => u.slug === 'colegio-santo-antonio-unidade-unica')!;

    await insertStudent({
      schoolUnitId: csa.id,
      sourceRowKey: '2027:wa-1',
      fullName: 'João Pedro',
      guardianPhone: '31999991111',
      guardianWhatsapp: '31999991111',
      studentWhatsapp: '31988882222',
    });

    const list = await listActiveUnitStudents(ctx.db as unknown as StudentsQueryableDb, {
      unitId: csa.id,
    });

    expect(list).toHaveLength(1);
    expect(list[0]?.whatsapp).toEqual({
      guardianUrl: 'https://wa.me/5531999991111',
      studentUrl: 'https://wa.me/5531988882222',
      hasDistinctStudent: true,
      primaryUrl: 'https://wa.me/5531999991111',
    });
    expect('guardianPhone' in list[0]!).toBe(false);
    expect('guardianWhatsapp' in list[0]!).toBe(false);
    expect('studentWhatsapp' in list[0]!).toBe(false);
    expect('sourceRowKey' in list[0]!).toBe(false);
  });

  it('confirma e reverte pagamento sem armário (incluindo alocação released), atualiza KPIs e loga durationMs sem PII (E02-REQ-06, OKR-2, INV-2)', async () => {
    const allUnits = await ctx.db.select().from(schema.schoolUnits);
    const esnasp = allUnits.find((u) => u.slug === 'sesi-unidade-sao-paulo-esnasp')!;
    const esnaspLockers = await ctx.db
      .select()
      .from(schema.lockers)
      .where(eq(schema.lockers.schoolUnitId, esnasp.id));

    const student = await insertStudent({
      schoolUnitId: esnasp.id,
      sourceRowKey: '2027:pay-1',
      fullName: 'Lucas Ferreira',
      guardianName: 'Ana Ferreira',
      guardianPhone: '31999991111',
      paymentStatus: 'pending',
    });

    // Alocação histórica 'released' não deve bloquear reversão futura
    await ctx.db.insert(schema.allocations).values({
      cycleYear: 2027,
      schoolUnitId: esnasp.id,
      studentId: student.id,
      lockerId: esnaspLockers[0].id,
      status: 'released',
    });

    const paidNow = new Date('2027-01-12T15:30:00.000Z');
    const markPaidRes = await updateStudentPaymentStatus(
      { studentId: student.id, paymentStatus: 'paid' },
      { db: ctx.db as unknown as StudentsQueryableDb, now: paidNow, log: testLogger }
    );

    expect(markPaidRes).toEqual({
      ok: true,
      data: {
        studentId: student.id,
        schoolUnitId: esnasp.id,
        paymentStatus: 'paid',
        paidAt: '2027-01-12T15:30:00.000Z',
        unitKpis: {
          schoolUnitId: esnasp.id,
          freeLockersCount: 64,
          paidUnallocatedCount: 1,
          pendingPaymentCount: 0,
        },
      },
    });

    const [persistedPaid] = await ctx.db
      .select()
      .from(schema.students)
      .where(eq(schema.students.id, student.id));
    expect(persistedPaid.paymentStatus).toBe('paid');
    expect(persistedPaid.paidAt?.toISOString()).toBe('2027-01-12T15:30:00.000Z');

    // Idempotência paid -> paid preserva o paid_at original
    const laterNow = new Date('2027-01-15T20:00:00.000Z');
    const idempotentPaidRes = await updateStudentPaymentStatus(
      { studentId: student.id, paymentStatus: 'paid' },
      { db: ctx.db as unknown as StudentsQueryableDb, now: laterNow, log: testLogger }
    );
    expect(idempotentPaidRes.ok).toBe(true);
    if (idempotentPaidRes.ok) {
      expect(idempotentPaidRes.data.paidAt).toBe('2027-01-12T15:30:00.000Z');
    }

    // Reversão paid -> pending sem alocação ativa grava paid_at = null e atualiza KPIs
    const revertRes = await updateStudentPaymentStatus(
      { studentId: student.id, paymentStatus: 'pending' },
      { db: ctx.db as unknown as StudentsQueryableDb, log: testLogger }
    );

    expect(revertRes).toEqual({
      ok: true,
      data: {
        studentId: student.id,
        schoolUnitId: esnasp.id,
        paymentStatus: 'pending',
        paidAt: null,
        unitKpis: {
          schoolUnitId: esnasp.id,
          freeLockersCount: 64,
          paidUnallocatedCount: 0,
          pendingPaymentCount: 1,
        },
      },
    });

    const [persistedPending] = await ctx.db
      .select()
      .from(schema.students)
      .where(eq(schema.students.id, student.id));
    expect(persistedPending.paymentStatus).toBe('pending');
    expect(persistedPending.paidAt).toBeNull();

    // Verifica logs estruturados com durationMs e zero PII
    expect(capturedLogs).toHaveLength(3);
    expect(capturedLogs[0]?.entry.action).toBe('students.payment.marked_paid');
    expect(typeof capturedLogs[0]?.entry.durationMs).toBe('number');
    expect(capturedLogs[2]?.entry.action).toBe('students.payment.marked_pending');
    const allLogText = capturedLogs.map((l) => l.line).join('\n');
    expect(allLogText).not.toContain('Lucas Ferreira');
    expect(allLogText).not.toContain('Ana Ferreira');
    expect(allLogText).not.toContain('31999991111');
  });

  it('bloqueia reversão paid -> pending com alocação ativa (Guarda B1), preserva banco e emite log warn sem PII (E02-REQ-07, AD-5)', async () => {
    const allUnits = await ctx.db.select().from(schema.schoolUnits);
    const csa = allUnits.find((u) => u.slug === 'colegio-santo-antonio-unidade-unica')!;
    const csaLockers = await ctx.db
      .select()
      .from(schema.lockers)
      .where(eq(schema.lockers.schoolUnitId, csa.id));
    const locker42 = csaLockers.find((l) => l.lockerNumber === 42)!;

    const paidAt = new Date('2027-01-10T10:00:00.000Z');
    const sofia = await insertStudent({
      schoolUnitId: csa.id,
      sourceRowKey: '2027:b1-1',
      fullName: 'Sofia Almeida',
      guardianName: 'Marcos Almeida',
      guardianPhone: '31977776666',
      paymentStatus: 'paid',
      paidAt,
    });

    await ctx.db.insert(schema.allocations).values({
      cycleYear: 2027,
      schoolUnitId: csa.id,
      studentId: sofia.id,
      lockerId: locker42.id,
      status: 'active',
    });

    const b1Res = await updateStudentPaymentStatus(
      { studentId: sofia.id, paymentStatus: 'pending' },
      { db: ctx.db as unknown as StudentsQueryableDb, log: testLogger }
    );

    expect(b1Res).toEqual({
      ok: false,
      code: 'ALLOCATION_ACTIVE_B1',
      lockerNumber: 42,
      message: 'Libere o armário 42 antes de remover o pagamento.',
    });

    // payment_status e paid_at permanecem intactos no banco
    const [afterRow] = await ctx.db
      .select()
      .from(schema.students)
      .where(eq(schema.students.id, sofia.id));
    expect(afterRow.paymentStatus).toBe('paid');
    expect(afterRow.paidAt?.toISOString()).toBe('2027-01-10T10:00:00.000Z');

    // Log warn com IDs internos, durationMs e zero PII
    expect(capturedLogs).toHaveLength(1);
    expect(capturedLogs[0]?.entry.level).toBe('warn');
    expect(capturedLogs[0]?.entry.action).toBe('students.payment.blocked_b1');
    expect(capturedLogs[0]?.entry.errorCode).toBe('ALLOCATION_ACTIVE_B1');
    expect(typeof capturedLogs[0]?.entry.durationMs).toBe('number');
    expect(capturedLogs[0]?.entry.entityIds?.studentId).toBe(sofia.id);
    expect(capturedLogs[0]?.entry.entityIds?.lockerNumber).toBe(42);
    expect(capturedLogs[0]?.line).not.toContain('Sofia Almeida');
    expect(capturedLogs[0]?.line).not.toContain('Marcos Almeida');
    expect(capturedLogs[0]?.line).not.toContain('31977776666');
  });

  it('rejeita aluno inexistente, aluno de Unidade Buritis (pending_setup) e input inválido (E02-REQ-06)', async () => {
    const allUnits = await ctx.db.select().from(schema.schoolUnits);
    const buritis = allUnits.find((u) => u.slug === 'colegio-batista-mineiro-unidade-buritis')!;

    const buritisStudent = await insertStudent({
      schoolUnitId: buritis.id,
      sourceRowKey: '2027:buritis-pay',
      fullName: 'Aluno Buritis',
      paymentStatus: 'pending',
    });

    const buritisRes = await updateStudentPaymentStatus(
      { studentId: buritisStudent.id, paymentStatus: 'paid' },
      { db: ctx.db as unknown as StudentsQueryableDb, log: testLogger }
    );
    expect(buritisRes).toEqual({
      ok: false,
      code: 'NOT_FOUND',
      message: 'Aluno não encontrado nesta unidade.',
    });

    // Banco de Buritis não foi mutado
    const [buritisAfter] = await ctx.db
      .select()
      .from(schema.students)
      .where(eq(schema.students.id, buritisStudent.id));
    expect(buritisAfter.paymentStatus).toBe('pending');

    const missingRes = await updateStudentPaymentStatus(
      { studentId: '11111111-1111-4111-8111-111111111111', paymentStatus: 'paid' },
      { db: ctx.db as unknown as StudentsQueryableDb, log: testLogger }
    );
    expect(missingRes.ok).toBe(false);
    if (!missingRes.ok) {
      expect(missingRes.code).toBe('NOT_FOUND');
    }

    const invalidRes = await updateStudentPaymentStatus(
      { studentId: 'nao-e-uuid', paymentStatus: 'invalido' },
      { db: ctx.db as unknown as StudentsQueryableDb, log: testLogger }
    );
    expect(invalidRes.ok).toBe(false);
    if (!invalidRes.ok) {
      expect(invalidRes.code).toBe('INVALID_INPUT');
    }
  });

  it('gera Lista Escolar para unidade ativa (com 2 alocados e com 0 alocados), loga cobertura OKR-1 sem PII e rejeita Buritis (E02-REQ-09, OKR-1)', async () => {
    const allUnits = await ctx.db.select().from(schema.schoolUnits);
    const csa = allUnits.find((u) => u.slug === 'colegio-santo-antonio-unidade-unica')!;
    const esnasp = allUnits.find((u) => u.slug === 'sesi-unidade-sao-paulo-esnasp')!;
    const buritis = allUnits.find((u) => u.slug === 'colegio-batista-mineiro-unidade-buritis')!;

    const csaLockers = await ctx.db
      .select()
      .from(schema.lockers)
      .where(eq(schema.lockers.schoolUnitId, csa.id));
    const locker10 = csaLockers.find((l) => l.lockerNumber === 10)!;
    const locker11 = csaLockers.find((l) => l.lockerNumber === 11)!;
    const locker12 = csaLockers.find((l) => l.lockerNumber === 12)!;
    const locker42 = csaLockers.find((l) => l.lockerNumber === 42)!;

    const st1 = await insertStudent({
      schoolUnitId: csa.id,
      sourceRowKey: '2027:rep-1',
      fullName: 'Sofia Almeida',
      grade: '8º Ano',
      shift: 'Manhã',
      paymentStatus: 'paid',
    });
    const st2 = await insertStudent({
      schoolUnitId: csa.id,
      sourceRowKey: '2027:rep-2',
      fullName: 'Bruno Costa',
      grade: '6º Ano',
      shift: 'Tarde',
      paymentStatus: 'paid',
    });
    const st3 = await insertStudent({
      schoolUnitId: csa.id,
      sourceRowKey: '2027:rep-3',
      fullName: 'Pago Sem Armário',
      paymentStatus: 'paid',
    });
    await insertStudent({
      schoolUnitId: csa.id,
      sourceRowKey: '2027:rep-4',
      fullName: 'Pendente Sem Armário',
      paymentStatus: 'pending',
    });

    // Inclui alocações históricas 'swapped' e 'released' para garantir ausência de duplicação em rows/coverage
    await ctx.db.insert(schema.allocations).values([
      {
        cycleYear: 2027,
        schoolUnitId: csa.id,
        studentId: st1.id,
        lockerId: locker11.id,
        status: 'swapped',
      },
      {
        cycleYear: 2027,
        schoolUnitId: csa.id,
        studentId: st1.id,
        lockerId: locker42.id,
        status: 'active',
      },
      {
        cycleYear: 2027,
        schoolUnitId: csa.id,
        studentId: st2.id,
        lockerId: locker10.id,
        status: 'active',
      },
      {
        cycleYear: 2027,
        schoolUnitId: csa.id,
        studentId: st3.id,
        lockerId: locker12.id,
        status: 'released',
      },
    ]);

    const csaReport = await generateUnitSchoolReport(
      { unitId: csa.id },
      { db: ctx.db as unknown as StudentsQueryableDb, log: testLogger }
    );

    expect(csaReport.ok).toBe(true);
    if (csaReport.ok) {
      expect(csaReport.data.unit.institutionName).toBe('Colégio Santo Antônio');
      expect(csaReport.data.unit.unitName).toBe('Unidade Única');
      expect(csaReport.data.rows).toEqual([
        { fullName: 'Bruno Costa', grade: '6º Ano', shift: 'Tarde', lockerNumber: 10 },
        { fullName: 'Sofia Almeida', grade: '8º Ano', shift: 'Manhã', lockerNumber: 42 },
      ]);
      expect(csaReport.data.coverage).toEqual({
        allocatedCount: 2,
        paidCount: 3,
        coveragePct: 67,
      });
      expect(csaReport.data.plainText).toContain('Colégio Santo Antônio — Unidade Única (2027)');
      expect(csaReport.data.csvContent.startsWith('\uFEFFNome;Série;Turno;Nº do Escaninho\r\n')).toBe(
        true
      );
      expect(csaReport.data.filename).toBe(
        'lista-escaninhos-colegio-santo-antonio-unidade-unica-2027.csv'
      );
    }

    // Log de cobertura OKR-1 sem PII
    const reportLog = capturedLogs.find((l) => l.entry.action === 'students.report.generated');
    expect(reportLog).toBeDefined();
    expect(reportLog?.entry.entityIds?.schoolUnitId).toBe(csa.id);
    expect(reportLog?.entry.counts).toEqual({
      allocatedCount: 2,
      paidCount: 3,
      coveragePct: 67,
    });
    expect(reportLog?.line).not.toContain('Sofia Almeida');
    expect(reportLog?.line).not.toContain('Bruno Costa');

    // Unidade ativa sem alocados
    const emptyReport = await generateUnitSchoolReport(
      { unitSlug: esnasp.slug },
      { db: ctx.db as unknown as StudentsQueryableDb, log: testLogger }
    );
    expect(emptyReport.ok).toBe(true);
    if (emptyReport.ok) {
      expect(emptyReport.data.rows).toEqual([]);
      expect(emptyReport.data.plainText).toBe('');
      expect(emptyReport.data.coverage).toEqual({
        allocatedCount: 0,
        paidCount: 0,
        coveragePct: 0,
      });
    }

    // Unidade Buritis (pending_setup) retorna NOT_FOUND
    const buritisReport = await generateUnitSchoolReport(
      { unitId: buritis.id },
      { db: ctx.db as unknown as StudentsQueryableDb, log: testLogger }
    );
    expect(buritisReport).toEqual({
      ok: false,
      code: 'NOT_FOUND',
      message: 'Unidade escolar não encontrada.',
    });
  });
});
