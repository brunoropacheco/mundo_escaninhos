import { and, eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as schema from '@/db/schema';
import { seedCatalog2027 } from '@/db/seed';
import { GoogleSheetsClientError } from '@/integrations/google-sheets/client';
import { createLogger } from '@/lib/logger';
import { getActiveSchoolUnits, getSyncedStudentsOverview } from '@/modules/schools/queries';
import { OFFICIAL_FORM_2027_HEADERS } from '@/modules/sheets-sync/headers';
import {
  SYNC_FAILURE_USER_MESSAGE,
  syncStudentsFromGoogleSheets,
} from '@/modules/sheets-sync/service';
import { createTestPostgres, type TestPostgresContext } from './helpers/postgres-test-db';

interface Form2027RowInput {
  timestamp?: string;
  institution?: string;
  sectorSantoAntonio?: string;
  unitBatista?: string;
  sectorBatistaFloresta?: string;
  sectorBatistaCastelo?: string;
  sectorBatistaBelvedere?: string;
  unitSesi?: string;
  sectorSesiSjb?: string;
  studentName?: string;
  studentHeight?: string;
  grade?: string;
  shift?: string;
  guardianName?: string;
  guardianPhone?: string;
  guardianWhatsappOption?: string;
  guardianWhatsappOther?: string;
  studentWhatsappOption?: string;
  studentWhatsappNumber?: string;
  paymentMethod?: string;
  termsAccepted?: string;
}

function makeFormRow(input: Form2027RowInput): string[] {
  return [
    input.timestamp ?? '15/01/2027 09:14:22',
    input.institution ?? 'Colégio Santo Antônio',
    input.sectorSantoAntonio ?? '',
    input.unitBatista ?? '',
    input.sectorBatistaFloresta ?? '',
    input.sectorBatistaCastelo ?? '',
    input.sectorBatistaBelvedere ?? '',
    input.unitSesi ?? '',
    input.sectorSesiSjb ?? '',
    input.studentName ?? 'João Pedro Silva',
    input.studentHeight ?? '1,55',
    input.grade ?? '7º ano A',
    input.shift ?? 'Manhã',
    input.guardianName ?? 'Carla Silva',
    input.guardianPhone ?? '(31) 99999-1111',
    input.guardianWhatsappOption ?? 'Mesmo número do celular do responsável',
    input.guardianWhatsappOther ?? '',
    input.studentWhatsappOption ?? 'Mesmo número do responsável',
    input.studentWhatsappNumber ?? '',
    input.paymentMethod ?? 'Pix',
    input.termsAccepted ??
      'Estou ciente das normas para instalação do escaninho e autorizo que seja concedido ao meu(minha) filho(a) informado(a) acima a utilização do escaninho escolar.',
  ];
}

describe('Sincronização Google Sheets 2027 contra PostgreSQL (E01-REQ-11..15, INV-2, INV-4, INV-10, OKR-1, OKR-3)', () => {
  let ctx: TestPostgresContext;

  beforeEach(async () => {
    ctx = await createTestPostgres();
    await ctx.migrate();
    await seedCatalog2027(ctx.db);
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('mapeia Santo Antônio, Batista Floresta (incl. setor desconhecido), Buritis (pending_setup), SESI ESNASP (Setor Único) e telefones/WhatsApp (E01-REQ-11)', async () => {
    const syncTime = new Date('2027-01-15T12:30:00.000Z');
    const rows: string[][] = [
      [...OFFICIAL_FORM_2027_HEADERS],
      makeFormRow({
        timestamp: '15/01/2027 09:00:00',
        institution: 'Colégio Santo Antônio',
        sectorSantoAntonio: 'Saída da Rua Alagoas',
        studentName: 'João Pedro Silva',
        studentHeight: '1,62',
        guardianName: 'Carla Silva',
        guardianPhone: '(31) 99999-1111',
        guardianWhatsappOption: 'Outro número (informar abaixo)',
        guardianWhatsappOther: '(31) 98888-2222',
        studentWhatsappOption: 'Possui WhatsApp próprio (informar abaixo)',
        studentWhatsappNumber: '(31) 97777-3333',
      }),
      makeFormRow({
        timestamp: '15/01/2027 09:05:00',
        institution: 'Colégio Batista Mineiro',
        unitBatista: 'Unidade Floresta',
        sectorBatistaFloresta: 'Prédio 9', // setor textual desconhecido
        studentName: 'Mariana Costa',
        studentHeight: '1.50m',
        guardianName: 'Roberto Costa',
        guardianPhone: '(31) 99999-4444',
      }),
      makeFormRow({
        timestamp: '15/01/2027 09:10:00',
        institution: 'Colégio Batista Mineiro',
        unitBatista: 'Unidade Buritis',
        studentName: 'Lucas Buritis',
        studentHeight: '1,45',
        guardianName: 'Ana Buritis',
        guardianPhone: '(31) 99999-5555',
      }),
      makeFormRow({
        timestamp: '15/01/2027 09:15:00',
        institution: 'SESI',
        unitSesi: 'Unidade São Paulo / ESNASP',
        studentName: 'Sofia ESNASP',
        studentHeight: '1,58',
        guardianName: 'Marcos ESNASP',
        guardianPhone: '(31) 99999-6666',
      }),
      // Linha em branco deve ser ignorada silenciosamente
      Array.from({ length: 21 }, () => ''),
    ];

    const result = await syncStudentsFromGoogleSheets({
      db: ctx.db,
      now: () => syncTime,
      readSheet: async () => ({
        sheetTitle: 'Respostas ao formulário 1',
        rows,
      }),
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.totalRowsRead).toBe(4);
    expect(result.data.importedCount).toBe(4);
    expect(result.data.insertedCount).toBe(4);
    expect(result.data.updatedCount).toBe(0);
    expect(result.data.unmatchedCount).toBe(0);
    expect(result.data.syncedAt).toBe(syncTime.toISOString());

    const allStudents = await ctx.db.select().from(schema.students);
    expect(allStudents).toHaveLength(4);

    // 1. Santo Antônio
    const joao = allStudents.find((s) => s.fullName === 'João Pedro Silva');
    expect(joao).toBeDefined();
    expect(joao?.rawUnitName).toBe('Unidade Única');
    expect(joao?.desiredSectorName).toBe('Saída da Rua Alagoas');
    expect(joao?.desiredSectorId).toBeTruthy();
    expect(joao?.guardianPhone).toBe('31999991111');
    expect(joao?.guardianWhatsapp).toBe('31988882222');
    expect(joao?.studentWhatsapp).toBe('31977773333');
    expect(joao?.heightLabel).toBe('1,62');
    expect(joao?.termsAccepted).toBe(true);
    expect(joao?.submittedAt?.toISOString()).toBe('2027-01-15T12:00:00.000Z');

    // 2. Batista Floresta com setor desconhecido -> desired_sector_name salvo e desired_sector_id = null
    const mariana = allStudents.find((s) => s.fullName === 'Mariana Costa');
    expect(mariana?.desiredSectorName).toBe('Prédio 9');
    expect(mariana?.desiredSectorId).toBeNull();
    expect(mariana?.heightLabel).toBe('1,50');
    expect(mariana?.guardianWhatsapp).toBe('31999994444');
    expect(mariana?.studentWhatsapp).toBe('31999994444');

    // 3. Buritis (pending_setup) gravado com desired_sector_name = null e oculto na consulta da UI
    const lucas = allStudents.find((s) => s.fullName === 'Lucas Buritis');
    expect(lucas).toBeDefined();
    expect(lucas?.desiredSectorId).toBeNull();
    expect(lucas?.desiredSectorName).toBeNull();

    const activeUnits = await getActiveSchoolUnits(ctx.db);
    expect(activeUnits.some((u) => u.unitName.includes('Buritis'))).toBe(false);
    expect(Object.keys(result.data.activeUnitCounts)).toHaveLength(6);
    expect(result.data.activeUnitCounts[lucas!.schoolUnitId]).toBeUndefined();

    // 4. SESI ESNASP -> Setor Único resolvido automaticamente com ID
    const sofia = allStudents.find((s) => s.fullName === 'Sofia ESNASP');
    expect(sofia?.desiredSectorName).toBe('Setor Único');
    expect(sofia?.desiredSectorId).toBeTruthy();

    const overview = await getSyncedStudentsOverview(ctx.db);
    expect(overview.lastSyncedAt).toBe(syncTime.toISOString());
    expect(overview.countsByActiveUnitId[lucas!.schoolUnitId]).toBeUndefined();
    expect(overview.countsByActiveUnitId[joao!.schoolUnitId]).toBe(1);
    expect(overview.countsByActiveUnitId[sofia!.schoolUnitId]).toBe(1);
  });

  it('re-sincroniza de forma idempotente preservando payment_status=paid, paid_at, allocations, Buritis oculto e camada física INV-10 (E01-REQ-12, OKR-1)', async () => {
    const [csaUnit] = await ctx.db
      .select()
      .from(schema.schoolUnits)
      .where(eq(schema.schoolUnits.slug, 'colegio-santo-antonio-unidade-unica'));

    const [locker1] = await ctx.db
      .select()
      .from(schema.lockers)
      .where(
        and(eq(schema.lockers.schoolUnitId, csaUnit.id), eq(schema.lockers.lockerNumber, 1))
      );

    const [locker2] = await ctx.db
      .select()
      .from(schema.lockers)
      .where(
        and(eq(schema.lockers.schoolUnitId, csaUnit.id), eq(schema.lockers.lockerNumber, 2))
      );

    // Configura PIN e manutenção físicos para validar INV-10
    await ctx.db
      .update(schema.lockers)
      .set({ padlockPin: '4829' })
      .where(eq(schema.lockers.id, locker1.id));
    await ctx.db
      .update(schema.lockers)
      .set({ padlockPin: '7314', inMaintenance: true })
      .where(eq(schema.lockers.id, locker2.id));

    const firstBatchRows: string[][] = [
      [...OFFICIAL_FORM_2027_HEADERS],
      makeFormRow({
        timestamp: '16/01/2027 10:00:00',
        institution: 'Colégio Santo Antônio',
        sectorSantoAntonio: 'Acima da Prefeitura',
        studentName: 'Pedro Henrique',
        studentHeight: '1,60',
        grade: '8º ano B',
      }),
      makeFormRow({
        timestamp: '16/01/2027 10:05:00',
        institution: 'Colégio Batista Mineiro',
        unitBatista: 'Unidade Buritis',
        studentName: 'Clara Buritis',
      }),
    ];

    const firstSync = await syncStudentsFromGoogleSheets({
      db: ctx.db,
      now: () => new Date('2027-01-16T13:10:00.000Z'),
      readSheet: async () => ({ sheetTitle: 'Respostas ao formulário 1', rows: firstBatchRows }),
    });
    expect(firstSync.ok).toBe(true);

    // Marca Pedro como Pago e cria alocação ativa no armário 1
    const [pedroBefore] = await ctx.db
      .select()
      .from(schema.students)
      .where(eq(schema.students.fullName, 'Pedro Henrique'));
    const paidAt = new Date('2027-01-16T14:00:00.000Z');

    await ctx.db
      .update(schema.students)
      .set({ paymentStatus: 'paid', paidAt })
      .where(eq(schema.students.id, pedroBefore.id));

    const [allocationBefore] = await ctx.db
      .insert(schema.allocations)
      .values({
        cycleYear: 2027,
        schoolUnitId: csaUnit.id,
        studentId: pedroBefore.id,
        lockerId: locker1.id,
        status: 'active',
      })
      .returning();

    // Segunda sincronização sobre a mesma planilha (tentando inclusive alterar a unidade de aluno já alocado)
    const secondBatchRows: string[][] = [
      [...OFFICIAL_FORM_2027_HEADERS],
      makeFormRow({
        timestamp: '16/01/2027 10:00:00',
        institution: 'Colégio Batista Mineiro',
        unitBatista: 'Unidade Floresta',
        sectorBatistaFloresta: '2º piso',
        studentName: 'Pedro Henrique',
        studentHeight: '1,63',
        grade: '8º ano C',
      }),
      makeFormRow({
        timestamp: '16/01/2027 10:05:00',
        institution: 'Colégio Batista Mineiro',
        unitBatista: 'Unidade Buritis',
        studentName: 'Clara Buritis',
      }),
    ];

    const secondSync = await syncStudentsFromGoogleSheets({
      db: ctx.db,
      now: () => new Date('2027-01-16T15:00:00.000Z'),
      readSheet: async () => ({ sheetTitle: 'Respostas ao formulário 1', rows: secondBatchRows }),
    });

    expect(secondSync.ok).toBe(true);
    if (!secondSync.ok) return;

    expect(secondSync.data.insertedCount).toBe(0);
    expect(secondSync.data.updatedCount).toBe(2);
    expect(secondSync.data.importedCount).toBe(2);

    // Zero duplicação
    const allStudents = await ctx.db.select().from(schema.students);
    expect(allStudents).toHaveLength(2);

    // Pedro mantém ID, schoolUnitId (protegido por alocação ativa), paymentStatus='paid', paidAt e alocação intacta
    const [pedroAfter] = await ctx.db
      .select()
      .from(schema.students)
      .where(eq(schema.students.id, pedroBefore.id));
    expect(pedroAfter.schoolUnitId).toBe(csaUnit.id);
    expect(pedroAfter.paymentStatus).toBe('paid');
    expect(pedroAfter.paidAt?.toISOString()).toBe(paidAt.toISOString());
    expect(pedroAfter.heightLabel).toBe('1,63');
    expect(pedroAfter.grade).toBe('8º ano C');

    const [allocationAfter] = await ctx.db
      .select()
      .from(schema.allocations)
      .where(eq(schema.allocations.id, allocationBefore.id));
    expect(allocationAfter.status).toBe('active');
    expect(allocationAfter.lockerId).toBe(locker1.id);

    // Buritis persistida no banco e ausente de getActiveSchoolUnits()
    const buritisStudent = allStudents.find((s) => s.fullName === 'Clara Buritis');
    expect(buritisStudent).toBeDefined();
    const activeUnits = await getActiveSchoolUnits(ctx.db);
    expect(activeUnits.some((u) => u.id === buritisStudent!.schoolUnitId)).toBe(false);

    // INV-10: camada física intacta (unidades, setores, blocos, PIN e manutenção)
    const [allUnitsAfter, allSectorsAfter, allBlocksAfter, allLockersAfter] = await Promise.all([
      ctx.db.select().from(schema.schoolUnits),
      ctx.db.select().from(schema.sectors),
      ctx.db.select().from(schema.lockerBlocks),
      ctx.db.select().from(schema.lockers),
    ]);
    expect(allUnitsAfter).toHaveLength(7);
    expect(allSectorsAfter).toHaveLength(14);
    expect(allBlocksAfter).toHaveLength(41);
    expect(allLockersAfter).toHaveLength(656);

    const [locker1After] = await ctx.db
      .select()
      .from(schema.lockers)
      .where(eq(schema.lockers.id, locker1.id));
    const [locker2After] = await ctx.db
      .select()
      .from(schema.lockers)
      .where(eq(schema.lockers.id, locker2.id));
    expect(locker1After.padlockPin).toBe('4829');
    expect(locker1After.inMaintenance).toBe(false);
    expect(locker2After.padlockPin).toBe('7314');
    expect(locker2After.inMaintenance).toBe(true);
  });

  it('importa 3 linhas válidas, reporta unmatchedCount=2 em divergência parcial e registra zero PII nos logs (E01-REQ-13, INV-2)', async () => {
    const logLines: string[] = [];
    const testLogger = createLogger((line) => logLines.push(line));

    const rows: string[][] = [
      [...OFFICIAL_FORM_2027_HEADERS],
      makeFormRow({
        timestamp: '17/01/2027 08:00:00',
        institution: 'Colégio Santo Antônio',
        sectorSantoAntonio: 'Acima da Prefeitura',
        studentName: 'Aluno Válido Um',
        guardianName: 'Mãe Sigilosa Um',
        guardianPhone: '(31) 99111-2233',
      }),
      makeFormRow({
        timestamp: '17/01/2027 08:01:00',
        institution: 'Colégio Batista Mineiro',
        unitBatista: 'Unidade Castelo',
        sectorBatistaCastelo: '1º piso',
        studentName: 'Aluno Válido Dois',
        guardianName: 'Pai Sigiloso Dois',
        guardianPhone: '(31) 99222-3344',
      }),
      makeFormRow({
        timestamp: '17/01/2027 08:02:00',
        institution: 'SESI',
        unitSesi: 'Unidade São João Batista',
        sectorSesiSjb: '2º piso',
        studentName: 'Aluno Válido Três',
        guardianName: 'Mãe Sigilosa Três',
        guardianPhone: '(31) 99333-4455',
      }),
      makeFormRow({
        timestamp: '17/01/2027 08:03:00',
        institution: 'Colégio Inventado XYZ',
        studentName: 'Aluno Divergente Quatro',
        guardianName: 'Responsável Divergente Quatro',
        guardianPhone: '(31) 99444-5566',
      }),
      makeFormRow({
        timestamp: '17/01/2027 08:04:00',
        institution: 'Colégio Batista Mineiro',
        unitBatista: 'Unidade Savassi Inexistente',
        studentName: 'Aluno Divergente Cinco',
        guardianName: 'Responsável Divergente Cinco',
        guardianPhone: '(31) 99555-6677',
      }),
    ];

    const result = await syncStudentsFromGoogleSheets({
      db: ctx.db,
      log: testLogger,
      readSheet: async () => ({ sheetTitle: 'Respostas ao formulário 1', rows }),
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.importedCount).toBe(3);
    expect(result.data.unmatchedCount).toBe(2);

    const saved = await ctx.db.select().from(schema.students);
    expect(saved).toHaveLength(3);

    // Logs contêm apenas contadores e zero PII
    expect(logLines).toHaveLength(1);
    const serialized = logLines[0];
    const parsedLog = JSON.parse(serialized) as {
      level: string;
      action: string;
      counts: Record<string, number>;
    };
    expect(parsedLog.level).toBe('warn');
    expect(parsedLog.action).toBe('sheets_sync.completed');
    expect(parsedLog.counts.importedCount).toBe(3);
    expect(parsedLog.counts.unmatchedCount).toBe(2);

    for (const forbidden of [
      'Aluno Válido',
      'Aluno Divergente',
      'Mãe Sigilosa',
      'Responsável Divergente',
      '99111',
      '99444',
      '99555',
      'Colégio Inventado',
      'Savassi',
    ]) {
      expect(serialized).not.toContain(forbidden);
    }
  });

  it('preserva 100% dos registros anteriores quando cabeçalhos são incompatíveis ou a leitura do Google Sheets falha (E01-REQ-14, INV-4)', async () => {
    const initialSyncTime = new Date('2027-01-18T11:00:00.000Z');
    const validRows: string[][] = [
      [...OFFICIAL_FORM_2027_HEADERS],
      makeFormRow({
        timestamp: '18/01/2027 07:50:00',
        institution: 'Colégio Santo Antônio',
        sectorSantoAntonio: 'Acima da Prefeitura',
        studentName: 'Aluno Preservado',
      }),
    ];

    const seedSync = await syncStudentsFromGoogleSheets({
      db: ctx.db,
      now: () => initialSyncTime,
      readSheet: async () => ({ sheetTitle: 'Respostas ao formulário 1', rows: validRows }),
    });
    expect(seedSync.ok).toBe(true);

    const logLines: string[] = [];
    const testLogger = createLogger((line) => logLines.push(line));

    // Caso 1: cabeçalho obrigatório ausente/renomeado
    const brokenHeaders = [...OFFICIAL_FORM_2027_HEADERS];
    brokenHeaders[9] = 'Aluno (alterado manualmente)';
    const headerFail = await syncStudentsFromGoogleSheets({
      db: ctx.db,
      log: testLogger,
      readSheet: async () => ({
        sheetTitle: 'Respostas ao formulário 1',
        rows: [brokenHeaders, makeFormRow({ studentName: 'Não Deve Entrar' })],
      }),
    });

    expect(headerFail).toEqual({
      ok: false,
      code: 'INCOMPATIBLE_HEADERS',
      message: SYNC_FAILURE_USER_MESSAGE,
    });

    // Caso 2: erro/timeout do Google Sheets API
    const apiFail = await syncStudentsFromGoogleSheets({
      db: ctx.db,
      log: testLogger,
      readSheet: async () => {
        throw new GoogleSheetsClientError('SHEETS_TIMEOUT', 'timeout');
      },
    });

    expect(apiFail).toEqual({
      ok: false,
      code: 'SHEETS_TIMEOUT',
      message: SYNC_FAILURE_USER_MESSAGE,
    });

    // Dados anteriores permanecem intactos
    const studentsAfter = await ctx.db.select().from(schema.students);
    expect(studentsAfter).toHaveLength(1);
    expect(studentsAfter[0].fullName).toBe('Aluno Preservado');
    expect(studentsAfter[0].lastSyncedAt.toISOString()).toBe(initialSyncTime.toISOString());

    // Zero PII nos logs de falha
    for (const line of logLines) {
      expect(line).not.toContain('Não Deve Entrar');
      expect(line).not.toContain('Aluno Preservado');
    }
  });

  it('contabiliza invalidRowCount sem abortar linhas válidas, não vaza timestamp de Buritis-only e faz rollback limpo em SHEETS_SYNC_DB_ERROR', async () => {
    const logLines: string[] = [];
    const testLogger = createLogger((line) => logLines.push(line));

    // 1. Sync somente com Unidade Buritis (pending_setup) não deve vazar lastSyncedAt em getSyncedStudentsOverview
    const buritisOnly = await syncStudentsFromGoogleSheets({
      db: ctx.db,
      now: () => new Date('2027-01-19T12:00:00.000Z'),
      log: testLogger,
      readSheet: async () => ({
        sheetTitle: 'Respostas ao formulário 1',
        rows: [
          [...OFFICIAL_FORM_2027_HEADERS],
          makeFormRow({
            timestamp: '19/01/2027 08:30:00',
            institution: 'Colégio Batista Mineiro',
            unitBatista: 'Unidade Buritis',
            studentName: 'Aluno Buritis Isolado',
          }),
        ],
      }),
    });
    expect(buritisOnly.ok).toBe(true);
    const overviewOnlyBuritis = await getSyncedStudentsOverview(ctx.db);
    expect(overviewOnlyBuritis.lastSyncedAt).toBeNull();
    expect(Object.values(overviewOnlyBuritis.countsByActiveUnitId).every((c) => c === 0)).toBe(
      true
    );

    // 2. Lote parcial com linha válida + linha com telefone inválido / nome vazio -> invalidRowCount = 2 e warn log sem PII
    logLines.length = 0;
    const partialInvalid = await syncStudentsFromGoogleSheets({
      db: ctx.db,
      now: () => new Date('2027-01-19T13:00:00.000Z'),
      log: testLogger,
      readSheet: async () => ({
        sheetTitle: 'Respostas ao formulário 1',
        rows: [
          [...OFFICIAL_FORM_2027_HEADERS],
          makeFormRow({
            timestamp: '19/01/2027 09:00:00',
            institution: 'Colégio Santo Antônio',
            sectorSantoAntonio: 'Acima da Prefeitura',
            studentName: 'Aluno Completo',
            guardianName: 'Responsável Completo',
            guardianPhone: '(31) 99888-7766',
          }),
          makeFormRow({
            timestamp: '19/01/2027 09:01:00',
            institution: 'Colégio Santo Antônio',
            sectorSantoAntonio: 'Acima da Prefeitura',
            studentName: 'Aluno Telefone Curto',
            guardianName: 'Responsável Curto',
            guardianPhone: '31 3333-4444', // < 11 dígitos -> invalid_row
          }),
          makeFormRow({
            timestamp: '19/01/2027 09:02:00',
            institution: 'Colégio Santo Antônio',
            sectorSantoAntonio: 'Acima da Prefeitura',
            studentName: '', // obrigatório ausente -> invalid_row
            guardianName: 'Responsável Sem Aluno',
            guardianPhone: '(31) 99777-6655',
          }),
        ],
      }),
    });

    expect(partialInvalid.ok).toBe(true);
    if (!partialInvalid.ok) return;
    expect(partialInvalid.data.importedCount).toBe(1);
    expect(partialInvalid.data.invalidRowCount).toBe(2);
    expect(partialInvalid.data.unmatchedCount).toBe(0);

    expect(logLines).toHaveLength(1);
    const warnLog = JSON.parse(logLines[0]) as { level: string; counts: Record<string, number> };
    expect(warnLog.level).toBe('warn');
    expect(warnLog.counts.invalidRowCount).toBe(2);
    expect(logLines[0]).not.toContain('Aluno Telefone Curto');
    expect(logLines[0]).not.toContain('Responsável Sem Aluno');
    expect(logLines[0]).not.toContain('99777');

    // 3. Exceção não-GoogleSheetsClientError em readSheet retorna code='SHEETS_READ_FAILED' sem vazar raw error.code
    logLines.length = 0;
    const rawReadFail = await syncStudentsFromGoogleSheets({
      db: ctx.db,
      log: testLogger,
      readSheet: async () => {
        throw Object.assign(new Error('raw upstream failure'), { code: 'ECONNRESET' });
      },
    });
    expect(rawReadFail).toEqual({
      ok: false,
      code: 'SHEETS_READ_FAILED',
      message: SYNC_FAILURE_USER_MESSAGE,
    });
    expect(JSON.parse(logLines[0]).errorCode).toBe('ECONNRESET');

    // 4. Erro de banco durante transação -> rollback completo, retorna SHEETS_SYNC_DB_ERROR e log sem PII
    logLines.length = 0;
    const countBeforeDbErr = (await ctx.db.select().from(schema.students)).length;
    const failingDb = new Proxy(ctx.db, {
      get(target, prop, receiver) {
        if (prop === 'transaction') {
          return async () => {
            throw Object.assign(new Error('connection dropped for Aluno Completo'), {
              code: '08006',
            });
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    });

    const dbFail = await syncStudentsFromGoogleSheets({
      db: failingDb,
      log: testLogger,
      readSheet: async () => ({
        sheetTitle: 'Respostas ao formulário 1',
        rows: [
          [...OFFICIAL_FORM_2027_HEADERS],
          makeFormRow({
            timestamp: '19/01/2027 10:00:00',
            studentName: 'Aluno Que Nao Deve Persistir',
          }),
        ],
      }),
    });

    expect(dbFail).toEqual({
      ok: false,
      code: 'SHEETS_SYNC_DB_ERROR',
      message: SYNC_FAILURE_USER_MESSAGE,
    });
    expect((await ctx.db.select().from(schema.students)).length).toBe(countBeforeDbErr);
    expect(logLines).toHaveLength(1);
    expect(JSON.parse(logLines[0]).errorCode).toBe('08006');
    expect(logLines[0]).not.toContain('Aluno Completo');
    expect(logLines[0]).not.toContain('Aluno Que Nao Deve Persistir');
  });
});
