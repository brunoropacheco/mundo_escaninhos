import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as schema from '@/db/schema';
import { seedCatalog2027 } from '@/db/seed';
import {
  buildStudentsQueryString,
  computeDuplicateStudentIds,
  filterStudents,
  normalizeStudentName,
  parseStudentFilterParams,
} from '@/modules/students/filters';
import {
  getActiveUnitsKpis,
  listActiveUnitStudents,
  type StudentsQueryableDb,
} from '@/modules/students/queries';
import { createTestPostgres, eq, type TestPostgresContext } from './helpers/postgres-test-db';

describe('Helpers puros de alunos (src/modules/students/filters.ts)', () => {
  it('normaliza acentos, maiúsculas e espaços duplicados para busca e duplicidades', () => {
    expect(normalizeStudentName('  João   Pedro  ')).toBe('joao pedro');
    expect(normalizeStudentName('Joao\u00A0Pedro')).toBe('joao pedro');
    expect(normalizeStudentName('ÁGATA  CONCEIÇÃO')).toBe('agata conceicao');
    expect(normalizeStudentName(null)).toBe('');
  });

  it('detecta homônimos normalizados apenas dentro da mesma unidade', () => {
    const duplicateIds = computeDuplicateStudentIds([
      { id: '1', schoolUnitId: 'unit-a', fullName: 'João Pedro' },
      { id: '2', schoolUnitId: 'unit-a', fullName: 'Joao  Pedro' },
      { id: '3', schoolUnitId: 'unit-b', fullName: 'João Pedro' },
      { id: '4', schoolUnitId: 'unit-a', fullName: 'Mariana Costa' },
    ]);

    expect(Array.from(duplicateIds).sort()).toEqual(['1', '2']);
    expect(duplicateIds.has('3')).toBe(false);
    expect(duplicateIds.has('4')).toBe(false);
  });

  it('combina filtros de pagamento, alocação e busca sem acentos', () => {
    const sample = [
      { id: '1', fullName: 'João Pedro Silva', paymentStatus: 'paid' as const, allocatedLockerNumber: null },
      { id: '2', fullName: 'João Lucas', paymentStatus: 'paid' as const, allocatedLockerNumber: 42 },
      { id: '3', fullName: 'Joao Henrique', paymentStatus: 'pending' as const, allocatedLockerNumber: null },
      { id: '4', fullName: 'Mariana Costa', paymentStatus: 'paid' as const, allocatedLockerNumber: null },
    ];

    expect(
      filterStudents(sample, { payment: 'paid', allocation: 'unallocated', search: 'joao' }).map(
        (s) => s.id
      )
    ).toEqual(['1']);

    expect(
      filterStudents(sample, { payment: 'paid', allocation: 'allocated', search: 'JOÃO' }).map(
        (s) => s.id
      )
    ).toEqual(['2']);

    expect(
      filterStudents(sample, { payment: 'pending', allocation: 'all', search: '' }).map((s) => s.id)
    ).toEqual(['3']);
  });

  it('interpreta e serializa query params com fallback seguro', () => {
    expect(
      parseStudentFilterParams({
        payment: 'paid',
        allocation: 'unallocated',
        q: '  joao  ',
      })
    ).toEqual({
      payment: 'paid',
      allocation: 'unallocated',
      search: 'joao',
    });

    expect(
      parseStudentFilterParams({
        payment: 'invalido',
        allocation: ['allocated', 'outro'],
        q: undefined,
      })
    ).toEqual({
      payment: 'all',
      allocation: 'allocated',
      search: '',
    });

    expect(
      buildStudentsQueryString({ payment: 'paid', allocation: 'unallocated', search: '' })
    ).toBe('payment=paid&allocation=unallocated');
    expect(buildStudentsQueryString({ payment: 'all', allocation: 'all', search: '  ' })).toBe('');
  });
});

describe('Queries SQL de KPIs e listagem de alunos em PostgreSQL/PGlite (E02-REQ-01..03, AD-4)', () => {
  let ctx: TestPostgresContext;

  beforeEach(async () => {
    ctx = await createTestPostgres();
    await ctx.migrate();
    await seedCatalog2027(ctx.db);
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
        guardianName: 'Responsável Teste',
        guardianPhone: '31999998888',
        guardianWhatsapp: '31999998888',
        studentWhatsapp: '31988887777',
        paymentMethod: 'PIX',
        termsAccepted: true,
        paymentStatus: 'pending',
        ...overrides,
      })
      .returning();

    return inserted;
  }

  it('calcula KPIs reais (livres descontando ocupados e manutenção, pagos sem armário, pendentes) e isola Unidade Buritis (E02-REQ-01)', async () => {
    const allUnits = await ctx.db.select().from(schema.schoolUnits);
    const esnasp = allUnits.find((u) => u.slug === 'sesi-unidade-sao-paulo-esnasp')!;
    const sjb = allUnits.find((u) => u.slug === 'sesi-unidade-sao-joao-batista')!;
    const buritis = allUnits.find((u) => u.slug === 'colegio-batista-mineiro-unidade-buritis')!;

    expect(esnasp).toBeDefined();
    expect(sjb).toBeDefined();
    expect(buritis).toBeDefined();

    // Carrega escaninhos de ESNASP (64 no total)
    const esnaspLockers = await ctx.db
      .select()
      .from(schema.lockers)
      .where(eq(schema.lockers.schoolUnitId, esnasp.id));
    expect(esnaspLockers).toHaveLength(64);

    // 1 escaninho em manutenção em ESNASP
    await ctx.db
      .update(schema.lockers)
      .set({ inMaintenance: true })
      .where(eq(schema.lockers.id, esnaspLockers[0].id));

    // 2 alunos pagos alocados (active), 3 pagos sem armário (incluindo 1 com alocação anterior 'released'), 4 pendentes
    const allocated1 = await insertStudent({
      schoolUnitId: esnasp.id,
      sourceRowKey: '2027:r1',
      fullName: 'Aluno Alocado 1',
      paymentStatus: 'paid',
    });
    const allocated2 = await insertStudent({
      schoolUnitId: esnasp.id,
      sourceRowKey: '2027:r2',
      fullName: 'Aluno Alocado 2',
      paymentStatus: 'paid',
    });
    const paidUnallocated1 = await insertStudent({
      schoolUnitId: esnasp.id,
      sourceRowKey: '2027:r3',
      fullName: 'Pago Fila 1',
      paymentStatus: 'paid',
    });
    await insertStudent({
      schoolUnitId: esnasp.id,
      sourceRowKey: '2027:r4',
      fullName: 'Pago Fila 2',
      paymentStatus: 'paid',
    });
    await insertStudent({
      schoolUnitId: esnasp.id,
      sourceRowKey: '2027:r5',
      fullName: 'Pago Fila 3',
      paymentStatus: 'paid',
    });
    for (let i = 1; i <= 4; i += 1) {
      await insertStudent({
        schoolUnitId: esnasp.id,
        sourceRowKey: `2027:p${i}`,
        fullName: `Pendente ${i}`,
        paymentStatus: 'pending',
      });
    }

    // 2 alocações ativas + 1 liberada (não deve reduzir livres nem tirar o aluno da fila)
    await ctx.db.insert(schema.allocations).values([
      {
        cycleYear: 2027,
        schoolUnitId: esnasp.id,
        studentId: allocated1.id,
        lockerId: esnaspLockers[1].id,
        status: 'active',
      },
      {
        cycleYear: 2027,
        schoolUnitId: esnasp.id,
        studentId: allocated2.id,
        lockerId: esnaspLockers[2].id,
        status: 'active',
      },
      {
        cycleYear: 2027,
        schoolUnitId: esnasp.id,
        studentId: paidUnallocated1.id,
        lockerId: esnaspLockers[3].id,
        status: 'released',
      },
    ]);

    // Aluno em Unidade Buritis (pending_setup) jamais deve entrar em KPIs
    await insertStudent({
      schoolUnitId: buritis.id,
      sourceRowKey: '2027:buritis-1',
      fullName: 'Aluno Buritis Secreto',
      paymentStatus: 'pending',
    });

    // 2 escaninhos em manutenção em SJB (sem alunos/alocações => 64 - 2 = 62, 0, 0)
    const sjbLockers = await ctx.db
      .select()
      .from(schema.lockers)
      .where(eq(schema.lockers.schoolUnitId, sjb.id));
    await ctx.db
      .update(schema.lockers)
      .set({ inMaintenance: true })
      .where(eq(schema.lockers.id, sjbLockers[0].id));
    await ctx.db
      .update(schema.lockers)
      .set({ inMaintenance: true })
      .where(eq(schema.lockers.id, sjbLockers[1].id));

    // Executa dentro de transação para garantir compatibilidade sequencial (sem Promise.all em tx)
    const kpis = await ctx.db.transaction(async (tx) =>
      getActiveUnitsKpis(tx as unknown as StudentsQueryableDb, 2027)
    );

    expect(Object.keys(kpis)).toHaveLength(6);
    expect(kpis[buritis.id]).toBeUndefined();

    expect(kpis[esnasp.id]).toEqual({
      schoolUnitId: esnasp.id,
      freeLockersCount: 61,
      paidUnallocatedCount: 3,
      pendingPaymentCount: 4,
    });

    expect(kpis[sjb.id]).toEqual({
      schoolUnitId: sjb.id,
      freeLockersCount: 62,
      paidUnallocatedCount: 0,
      pendingPaymentCount: 0,
    });
  });

  it('filtra combinadamente, casa busca sem acentos, preserva possibleDuplicate sob filtro e nunca expõe telefones nem Buritis (E02-REQ-02, E02-REQ-03)', async () => {
    const allUnits = await ctx.db.select().from(schema.schoolUnits);
    const csa = allUnits.find((u) => u.slug === 'colegio-santo-antonio-unidade-unica')!;
    const floresta = allUnits.find((u) => u.slug === 'colegio-batista-mineiro-unidade-floresta')!;
    const buritis = allUnits.find((u) => u.slug === 'colegio-batista-mineiro-unidade-buritis')!;

    const csaLockers = await ctx.db
      .select()
      .from(schema.lockers)
      .where(eq(schema.lockers.schoolUnitId, csa.id));
    const locker42 = csaLockers.find((l) => l.lockerNumber === 42)!;
    expect(locker42).toBeDefined();

    // Dois homônimos normalizados na mesma unidade (CSA): um Pago sem armário, outro Pendente
    const joaoPaid = await insertStudent({
      schoolUnitId: csa.id,
      sourceRowKey: '2027:csa-1',
      fullName: 'João Pedro',
      desiredSectorName: 'Acima da Prefeitura',
      heightLabel: '1,62',
      paymentStatus: 'paid',
    });
    const joaoPending = await insertStudent({
      schoolUnitId: csa.id,
      sourceRowKey: '2027:csa-2',
      fullName: 'Joao  Pedro',
      desiredSectorName: null,
      heightLabel: '1,58',
      paymentStatus: 'pending',
    });

    // Aluno alocado no Armário 42 em CSA
    const sofiaAllocated = await insertStudent({
      schoolUnitId: csa.id,
      sourceRowKey: '2027:csa-3',
      fullName: 'Sofia Almeida',
      desiredSectorName: 'Saída da Rua Alagoas',
      heightLabel: '1,50',
      paymentStatus: 'paid',
    });
    await ctx.db.insert(schema.allocations).values({
      cycleYear: 2027,
      schoolUnitId: csa.id,
      studentId: sofiaAllocated.id,
      lockerId: locker42.id,
      status: 'active',
    });

    // Homônimo em OUTRA unidade ativa (Floresta) não deve ser marcado como duplicidade
    const joaoOutraUnidade = await insertStudent({
      schoolUnitId: floresta.id,
      sourceRowKey: '2027:flo-1',
      fullName: 'João Pedro',
      desiredSectorName: '2º piso',
      heightLabel: '1,60',
      paymentStatus: 'paid',
    });

    // Aluno em Unidade Buritis (pending_setup) jamais deve aparecer
    await insertStudent({
      schoolUnitId: buritis.id,
      sourceRowKey: '2027:bur-1',
      fullName: 'João Pedro',
      paymentStatus: 'paid',
    });

    const allActive = await listActiveUnitStudents(ctx.db as unknown as StudentsQueryableDb);
    expect(allActive).toHaveLength(4);
    expect(allActive.some((s) => s.schoolUnitId === buritis.id)).toBe(false);
    expect(allActive.some((s) => s.unitName.includes('Buritis'))).toBe(false);

    // Nenhum telefone/WhatsApp exposto no DTO
    for (const student of allActive) {
      expect('guardianPhone' in student).toBe(false);
      expect('guardianWhatsapp' in student).toBe(false);
      expect('studentWhatsapp' in student).toBe(false);
      expect('sourceRowKey' in student).toBe(false);
    }

    // Verifica duplicidade por unidade
    const byId = new Map(allActive.map((s) => [s.id, s]));
    expect(byId.get(joaoPaid.id)?.possibleDuplicate).toBe(true);
    expect(byId.get(joaoPending.id)?.possibleDuplicate).toBe(true);
    expect(byId.get(joaoPending.id)?.desiredSectorName).toBeNull();
    expect(byId.get(sofiaAllocated.id)?.possibleDuplicate).toBe(false);
    expect(byId.get(sofiaAllocated.id)?.allocatedLockerNumber).toBe(42);
    expect(byId.get(joaoOutraUnidade.id)?.possibleDuplicate).toBe(false);

    // Filtro combinado payment=paid + allocation=unallocated + busca sem acentos "joao" na CSA
    // Mesmo retornando apenas 1 dos 2 homônimos, possibleDuplicate permanece true!
    const filtered = await listActiveUnitStudents(ctx.db as unknown as StudentsQueryableDb, {
      unitSlug: csa.slug,
      payment: 'paid',
      allocation: 'unallocated',
      search: 'joao',
    });
    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.id).toBe(joaoPaid.id);
    expect(filtered[0]?.possibleDuplicate).toBe(true);
    expect(filtered[0]?.allocatedLockerNumber).toBeNull();

    // Passar explicitamente id ou slug da Unidade Buritis retorna lista vazia
    const byBuritisId = await listActiveUnitStudents(ctx.db as unknown as StudentsQueryableDb, {
      unitId: buritis.id,
    });
    expect(byBuritisId).toEqual([]);

    const byBuritisSlug = await listActiveUnitStudents(ctx.db as unknown as StudentsQueryableDb, {
      unitSlug: buritis.slug,
    });
    expect(byBuritisSlug).toEqual([]);
  });
});
