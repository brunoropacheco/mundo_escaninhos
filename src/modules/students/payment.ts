import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/db';
import * as schema from '@/db/schema';
import { createLogger, extractSafeErrorCode, logger } from '@/lib/logger';
import { DEFAULT_CYCLE_YEAR } from '@/modules/schools/queries';
import {
  getActiveUnitsKpis,
  type StudentsQueryableDb,
  type UnitKpis,
} from './queries';

export const updateStudentPaymentSchema = z
  .object({
    studentId: z.string().uuid(),
    paymentStatus: z.enum(schema.PAYMENT_STATUSES),
  })
  .strict();

export const updateStudentPaymentBodySchema = z
  .object({
    paymentStatus: z.enum(schema.PAYMENT_STATUSES),
  })
  .strict();

export type UpdateStudentPaymentInput = z.infer<typeof updateStudentPaymentSchema>;

export interface UpdateStudentPaymentSuccessData {
  studentId: string;
  schoolUnitId: string;
  paymentStatus: schema.PaymentStatus;
  paidAt: string | null;
  unitKpis: UnitKpis;
}

export type UpdateStudentPaymentResult =
  | {
      ok: true;
      data: UpdateStudentPaymentSuccessData;
    }
  | {
      ok: false;
      code: 'ALLOCATION_ACTIVE_B1';
      message: string;
      lockerNumber: number;
    }
  | {
      ok: false;
      code: 'UNAUTHORIZED' | 'INVALID_INPUT' | 'NOT_FOUND' | 'INTERNAL_ERROR';
      message: string;
    };

export interface UpdateStudentPaymentOptions {
  db?: StudentsQueryableDb;
  cycleYear?: number;
  now?: Date;
  log?: ReturnType<typeof createLogger>;
}

type PaymentTxOutcome =
  | { kind: 'not_found' }
  | {
      kind: 'b1_blocked';
      schoolUnitId: string;
      allocationId: string;
      lockerId: string;
      lockerNumber: number;
    }
  | {
      kind: 'updated';
      data: UpdateStudentPaymentSuccessData;
    };

export function formatB1BlockedMessage(lockerNumber: number): string {
  return `Libere o armário ${lockerNumber} antes de remover o pagamento.`;
}

/**
 * Atualiza `payment_status` e `paid_at` (UTC) de um aluno de unidade escolar ativa dentro de uma
 * transação SQL com bloqueio `FOR UPDATE` e consultas estritamente sequenciais (AD-5, E02-REQ-06, E02-REQ-07).
 *
 * - Bloqueia `paid -> pending` (guarda B1) quando existir alocação ativa no ciclo atual, retornando `ALLOCATION_ACTIVE_B1` + `lockerNumber`.
 * - Rejeita alunos inexistentes ou pertencentes a unidades `pending_setup` (ex.: Unidade Buritis) com `NOT_FOUND`.
 * - Recalcula os KPIs da unidade na mesma transação e registra `durationMs` sem PII (OKR-2, INV-2).
 */
export async function updateStudentPaymentStatus(
  rawInput: unknown,
  options: UpdateStudentPaymentOptions = {}
): Promise<UpdateStudentPaymentResult> {
  const startedAt = Date.now();
  const log = options.log ?? logger;

  const parsed = updateStudentPaymentSchema.safeParse(rawInput);
  if (!parsed.success) {
    log.warn({
      action: 'students.payment.invalid_input',
      durationMs: Date.now() - startedAt,
      errorCode: 'INVALID_INPUT',
    });
    return {
      ok: false,
      code: 'INVALID_INPUT',
      message: 'Dados de pagamento inválidos.',
    };
  }

  const { studentId, paymentStatus } = parsed.data;
  const db = options.db ?? getDb();
  const cycleYear = options.cycleYear ?? DEFAULT_CYCLE_YEAR;
  const now = options.now ?? new Date();

  try {
    const outcome = await db.transaction<PaymentTxOutcome>(async (tx) => {
      const [studentRow] = await tx
        .select({
          id: schema.students.id,
          schoolUnitId: schema.students.schoolUnitId,
          paymentStatus: schema.students.paymentStatus,
          paidAt: schema.students.paidAt,
        })
        .from(schema.students)
        .where(
          and(
            eq(schema.students.id, studentId),
            eq(schema.students.cycleYear, cycleYear)
          )
        )
        .for('update');

      if (!studentRow) {
        return { kind: 'not_found' };
      }

      const [activeUnit] = await tx
        .select({
          id: schema.schoolUnits.id,
        })
        .from(schema.schoolUnits)
        .where(
          and(
            eq(schema.schoolUnits.id, studentRow.schoolUnitId),
            eq(schema.schoolUnits.status, 'active')
          )
        );

      if (!activeUnit) {
        return { kind: 'not_found' };
      }

      if (paymentStatus === 'pending') {
        const [activeAllocation] = await tx
          .select({
            allocationId: schema.allocations.id,
            lockerId: schema.allocations.lockerId,
            lockerNumber: schema.lockers.lockerNumber,
          })
          .from(schema.allocations)
          .innerJoin(schema.lockers, eq(schema.lockers.id, schema.allocations.lockerId))
          .where(
            and(
              eq(schema.allocations.studentId, studentRow.id),
              eq(schema.allocations.cycleYear, cycleYear),
              eq(schema.allocations.status, 'active')
            )
          )
          .limit(1);

        if (activeAllocation) {
          return {
            kind: 'b1_blocked',
            schoolUnitId: studentRow.schoolUnitId,
            allocationId: activeAllocation.allocationId,
            lockerId: activeAllocation.lockerId,
            lockerNumber: activeAllocation.lockerNumber,
          };
        }
      }

      const nextPaidAt =
        paymentStatus === 'paid'
          ? studentRow.paymentStatus === 'paid' && studentRow.paidAt
            ? studentRow.paidAt
            : now
          : null;

      const [updated] = await tx
        .update(schema.students)
        .set({
          paymentStatus,
          paidAt: nextPaidAt,
          updatedAt: now,
        })
        .where(eq(schema.students.id, studentRow.id))
        .returning({
          id: schema.students.id,
          schoolUnitId: schema.students.schoolUnitId,
          paymentStatus: schema.students.paymentStatus,
          paidAt: schema.students.paidAt,
        });

      const allKpis = await getActiveUnitsKpis(tx as unknown as StudentsQueryableDb, cycleYear);
      const unitKpis: UnitKpis = allKpis[updated.schoolUnitId] ?? {
        schoolUnitId: updated.schoolUnitId,
        freeLockersCount: 0,
        paidUnallocatedCount: 0,
        pendingPaymentCount: 0,
      };

      return {
        kind: 'updated',
        data: {
          studentId: updated.id,
          schoolUnitId: updated.schoolUnitId,
          paymentStatus: updated.paymentStatus,
          paidAt: updated.paidAt ? updated.paidAt.toISOString() : null,
          unitKpis,
        },
      };
    });

    const durationMs = Date.now() - startedAt;

    if (outcome.kind === 'not_found') {
      log.warn({
        action: 'students.payment.not_found',
        entityIds: { studentId },
        durationMs,
        errorCode: 'NOT_FOUND',
      });
      return {
        ok: false,
        code: 'NOT_FOUND',
        message: 'Aluno não encontrado nesta unidade.',
      };
    }

    if (outcome.kind === 'b1_blocked') {
      log.warn({
        action: 'students.payment.blocked_b1',
        entityIds: {
          studentId,
          schoolUnitId: outcome.schoolUnitId,
          allocationId: outcome.allocationId,
          lockerId: outcome.lockerId,
          lockerNumber: outcome.lockerNumber,
        },
        durationMs,
        errorCode: 'ALLOCATION_ACTIVE_B1',
      });
      return {
        ok: false,
        code: 'ALLOCATION_ACTIVE_B1',
        lockerNumber: outcome.lockerNumber,
        message: formatB1BlockedMessage(outcome.lockerNumber),
      };
    }

    log.info({
      action:
        outcome.data.paymentStatus === 'paid'
          ? 'students.payment.marked_paid'
          : 'students.payment.marked_pending',
      entityIds: {
        studentId: outcome.data.studentId,
        schoolUnitId: outcome.data.schoolUnitId,
      },
      durationMs,
      counts: {
        freeLockersCount: outcome.data.unitKpis.freeLockersCount,
        paidUnallocatedCount: outcome.data.unitKpis.paidUnallocatedCount,
        pendingPaymentCount: outcome.data.unitKpis.pendingPaymentCount,
      },
    });

    return {
      ok: true,
      data: outcome.data,
    };
  } catch (error) {
    log.error({
      action: 'students.payment.error',
      entityIds: { studentId },
      durationMs: Date.now() - startedAt,
      errorCode: extractSafeErrorCode(error, 'PAYMENT_UPDATE_FAILED'),
    });
    return {
      ok: false,
      code: 'INTERNAL_ERROR',
      message: 'Não foi possível salvar o pagamento. Tente novamente.',
    };
  }
}
