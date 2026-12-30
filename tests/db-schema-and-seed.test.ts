import { and, eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as schema from '@/db/schema';
import { seedCatalog2027 } from '@/db/seed';
import {
  createTestPostgres,
  getColumnNames,
  type TestPostgresContext,
} from './helpers/postgres-test-db';

const { getDbMock, migrateMock } = vi.hoisted(() => ({
  getDbMock: vi.fn(),
  migrateMock: vi.fn(),
}));

vi.mock('@/db/index', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/db/index')>();
  return {
    ...actual,
    getDb: getDbMock,
  };
});

vi.mock('drizzle-orm/node-postgres/migrator', () => ({
  migrate: migrateMock,
}));

import { runDbDeploy } from '@/db/deploy';

describe('Schema PostgreSQL, seed idempotente, constraints e INV-10 (E01-REQ-04, E01-REQ-05)', () => {
  let ctx: TestPostgresContext;

  beforeEach(async () => {
    vi.clearAllMocks();
    ctx = await createTestPostgres();
    await ctx.migrate();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('executa migrate + seed 2x de forma idempotente gerando exatamente 7 unidades, 14 setores, 41 blocos e 656 escaninhos (E01-REQ-04, OKR-1)', async () => {
    const first = await seedCatalog2027(ctx.db);
    await ctx.migrate();
    const second = await seedCatalog2027(ctx.db);

    for (const summary of [first, second]) {
      expect(summary).toEqual({
        schoolUnits: 7,
        activeSchoolUnits: 6,
        pendingSetupSchoolUnits: 1,
        sectors: 14,
        lockerBlocks: 41,
        lockers: 656,
      });
    }

    // AD-5: lockers não possui coluna `occupied`
    const lockerColumns = await getColumnNames(ctx.db, 'lockers');
    expect(lockerColumns).not.toContain('occupied');
    expect(lockerColumns).toContain('padlock_pin');
    expect(lockerColumns).toContain('in_maintenance');
  });

  it('executa runDbDeploy() 2x garantindo ordem migrate-antes-de-seed e contagens idempotentes', async () => {
    const freshCtx = await createTestPostgres();
    try {
      const events: string[] = [];
      getDbMock.mockReturnValue(freshCtx.db);
      migrateMock.mockImplementation(async () => {
        events.push('migrate');
        await freshCtx.migrate();
      });

      const first = await runDbDeploy();
      events.push('after-first-deploy');
      const second = await runDbDeploy();
      events.push('after-second-deploy');

      expect(events).toEqual([
        'migrate',
        'after-first-deploy',
        'migrate',
        'after-second-deploy',
      ]);
      expect(migrateMock).toHaveBeenCalledTimes(2);
      expect(first).toEqual({
        schoolUnits: 7,
        activeSchoolUnits: 6,
        pendingSetupSchoolUnits: 1,
        sectors: 14,
        lockerBlocks: 41,
        lockers: 656,
      });
      expect(second).toEqual(first);
    } finally {
      await freshCtx.cleanup();
    }
  });

  it('rejeita duplicidade de escaninho na unidade, sobreposição de setor (INSERT e UPDATE), PIN inválido, dupla alocação ativa e aceita bloco 2x4 (E01-REQ-05, OKR-3)', async () => {
    await seedCatalog2027(ctx.db);

    const [belvedere] = await ctx.db
      .select()
      .from(schema.schoolUnits)
      .where(eq(schema.schoolUnits.slug, 'colegio-batista-mineiro-unidade-nova-lima-belvedere'));

    // 1. Aceita bloco 2x4 (expansão futura de 8 posições, AD-4)
    const [expansionSector] = await ctx.db
      .insert(schema.sectors)
      .values({
        schoolUnitId: belvedere.id,
        name: 'Expansão Térreo',
        displayOrder: 4,
        lockerNumberStart: 97,
        lockerNumberEnd: 104,
      })
      .returning();

    const [block2x4] = await ctx.db
      .insert(schema.lockerBlocks)
      .values({
        schoolUnitId: belvedere.id,
        sectorId: expansionSector.id,
        blockNumber: 7,
        displayOrder: 1,
        rows: 2,
        cols: 4,
        lockerNumberStart: 97,
        lockerNumberEnd: 104,
      })
      .returning();

    expect(block2x4.rows).toBe(2);
    expect(block2x4.cols).toBe(4);

    // 2. Rejeita (school_unit_id, locker_number) duplicado sem colidir em (lockerBlockId, rowIndex, colIndex)
    let dupLockerError: unknown;
    try {
      await ctx.db.insert(schema.lockers).values({
        schoolUnitId: belvedere.id,
        sectorId: expansionSector.id,
        lockerBlockId: block2x4.id,
        lockerNumber: 1,
        rowIndex: 0,
        colIndex: 0,
      });
    } catch (error) {
      dupLockerError = error;
    }
    expect(dupLockerError).toBeDefined();
    const dupLockerCause = (
      dupLockerError as { cause?: { code?: string; constraint?: string; message?: string } }
    )?.cause;
    expect(dupLockerCause?.code).toBe('23505');
    expect(dupLockerCause?.constraint ?? dupLockerCause?.message).toContain(
      'lockers_unit_number_uidx'
    );

    // 3. Rejeita setor com faixa sobreposta na mesma unidade em INSERT (trigger PL/pgSQL)
    let overlapInsertError: unknown;
    try {
      await ctx.db.insert(schema.sectors).values({
        schoolUnitId: belvedere.id,
        name: 'Setor Sobreposto',
        displayOrder: 99,
        lockerNumberStart: 30,
        lockerNumberEnd: 40,
      });
    } catch (error) {
      overlapInsertError = error;
    }
    expect(overlapInsertError).toBeDefined();
    const overlapInsertCause = (
      overlapInsertError as { cause?: { message?: string; code?: string } }
    )?.cause;
    expect(overlapInsertCause?.code).toBe('23P01');
    expect(overlapInsertCause?.message).toMatch(/Overlapping locker number range/i);

    // 4. Rejeita setor com faixa sobreposta em UPDATE (trigger PL/pgSQL)
    let overlapUpdateError: unknown;
    try {
      await ctx.db
        .update(schema.sectors)
        .set({ lockerNumberStart: 60 })
        .where(eq(schema.sectors.id, expansionSector.id));
    } catch (error) {
      overlapUpdateError = error;
    }
    expect(overlapUpdateError).toBeDefined();
    const overlapUpdateCause = (
      overlapUpdateError as { cause?: { message?: string; code?: string } }
    )?.cause;
    expect(overlapUpdateCause?.code).toBe('23P01');
    expect(overlapUpdateCause?.message).toMatch(/Overlapping locker number range/i);

    // Rejeita bloco 2x4 com mais armários do que rows * cols (9 > 8)
    await expect(
      ctx.db.insert(schema.lockerBlocks).values({
        schoolUnitId: belvedere.id,
        sectorId: expansionSector.id,
        blockNumber: 8,
        displayOrder: 2,
        rows: 2,
        cols: 4,
        lockerNumberStart: 105,
        lockerNumberEnd: 113,
      })
    ).rejects.toThrow();

    // 5. Rejeita padlock_pin inválido (CHECK 23514)
    const [locker1, locker2] = await ctx.db
      .select()
      .from(schema.lockers)
      .where(eq(schema.lockers.schoolUnitId, belvedere.id))
      .limit(2);

    for (const badPin of ['123', 'abcd', '12345']) {
      let pinError: unknown;
      try {
        await ctx.db
          .update(schema.lockers)
          .set({ padlockPin: badPin })
          .where(eq(schema.lockers.id, locker1.id));
      } catch (error) {
        pinError = error;
      }
      expect(pinError).toBeDefined();
      expect((pinError as { cause?: { code?: string } })?.cause?.code).toBe('23514');
    }

    // 6. Rejeita 2 alocações ativas no mesmo locker_id e no mesmo student_id (INV-6, INV-7)
    const [studentA, studentB] = await ctx.db
      .insert(schema.students)
      .values([
        {
          cycleYear: 2027,
          schoolUnitId: belvedere.id,
          sourceRowKey: 'row-2027-001',
          fullName: 'Aluno Teste A',
          heightLabel: '1,55',
          grade: '7º ano',
          shift: 'Manhã',
          guardianName: 'Responsável A',
          guardianPhone: '31999990001',
          paymentMethod: 'Pix',
          termsAccepted: true,
          paymentStatus: 'paid',
        },
        {
          cycleYear: 2027,
          schoolUnitId: belvedere.id,
          sourceRowKey: 'row-2027-002',
          fullName: 'Aluno Teste B',
          heightLabel: '1,62',
          grade: '8º ano',
          shift: 'Manhã',
          guardianName: 'Responsável B',
          guardianPhone: '31999990002',
          paymentMethod: 'Pix',
          termsAccepted: true,
          paymentStatus: 'paid',
        },
      ])
      .returning();

    await ctx.db.insert(schema.allocations).values({
      cycleYear: 2027,
      schoolUnitId: belvedere.id,
      studentId: studentA.id,
      lockerId: locker1.id,
      status: 'active',
    });

    // Mesmo locker_id ativo para studentB -> rejeitado
    await expect(
      ctx.db.insert(schema.allocations).values({
        cycleYear: 2027,
        schoolUnitId: belvedere.id,
        studentId: studentB.id,
        lockerId: locker1.id,
        status: 'active',
      })
    ).rejects.toThrow();

    // Mesmo student_id ativo em locker2 -> rejeitado
    await expect(
      ctx.db.insert(schema.allocations).values({
        cycleYear: 2027,
        schoolUnitId: belvedere.id,
        studentId: studentA.id,
        lockerId: locker2.id,
        status: 'active',
      })
    ).rejects.toThrow();

    // Permite registro histórico (released) no mesmo armário após liberar
    await ctx.db
      .update(schema.allocations)
      .set({ status: 'released', releasedAt: new Date() })
      .where(eq(schema.allocations.lockerId, locker1.id));

    const [newActive] = await ctx.db
      .insert(schema.allocations)
      .values({
        cycleYear: 2027,
        schoolUnitId: belvedere.id,
        studentId: studentB.id,
        lockerId: locker1.id,
        status: 'active',
      })
      .returning();

    expect(newActive.status).toBe('active');
  });

  it('preserva padlock_pin e in_maintenance ao limpar students e allocations de 2027 e re-executar seed (INV-10)', async () => {
    await seedCatalog2027(ctx.db);

    const [santoAntonio] = await ctx.db
      .select()
      .from(schema.schoolUnits)
      .where(eq(schema.schoolUnits.slug, 'colegio-santo-antonio-unidade-unica'));

    const [locker1] = await ctx.db
      .select()
      .from(schema.lockers)
      .where(
        and(
          eq(schema.lockers.schoolUnitId, santoAntonio.id),
          eq(schema.lockers.lockerNumber, 1)
        )
      );

    const [locker2] = await ctx.db
      .select()
      .from(schema.lockers)
      .where(
        and(
          eq(schema.lockers.schoolUnitId, santoAntonio.id),
          eq(schema.lockers.lockerNumber, 2)
        )
      );

    await ctx.db
      .update(schema.lockers)
      .set({ padlockPin: '4829' })
      .where(eq(schema.lockers.id, locker1.id));

    await ctx.db
      .update(schema.lockers)
      .set({ padlockPin: '7314', inMaintenance: true })
      .where(eq(schema.lockers.id, locker2.id));

    const [student] = await ctx.db
      .insert(schema.students)
      .values({
        cycleYear: 2027,
        schoolUnitId: santoAntonio.id,
        sourceRowKey: 'csa-2027-001',
        fullName: 'Maria Teste',
        heightLabel: '1,60',
        grade: '9º ano',
        shift: 'Manhã',
        guardianName: 'Responsável Maria',
        guardianPhone: '31999990003',
        paymentMethod: 'Pix',
        termsAccepted: true,
        paymentStatus: 'paid',
      })
      .returning();

    await ctx.db.insert(schema.allocations).values({
      cycleYear: 2027,
      schoolUnitId: santoAntonio.id,
      studentId: student.id,
      lockerId: locker1.id,
      status: 'active',
    });

    // Virada anual: limpa allocations e students do ciclo 2027
    await ctx.db.delete(schema.allocations).where(eq(schema.allocations.cycleYear, 2027));
    await ctx.db.delete(schema.students).where(eq(schema.students.cycleYear, 2027));

    // Re-executa seed (ex.: novo deploy)
    await seedCatalog2027(ctx.db);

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
});
