import { revalidatePath } from 'next/cache';
import { type NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import { requireApiManagerSession } from '@/modules/auth/guard';
import {
  updateStudentPaymentBodySchema,
  updateStudentPaymentSchema,
  updateStudentPaymentStatus,
} from '@/modules/students/payment';

export const dynamic = 'force-dynamic';

interface PaymentRouteContext {
  params: Promise<{ studentId: string }>;
}

function mapPaymentErrorStatus(code: string): number {
  switch (code) {
    case 'INVALID_INPUT':
      return 400;
    case 'UNAUTHORIZED':
      return 401;
    case 'NOT_FOUND':
      return 404;
    case 'ALLOCATION_ACTIVE_B1':
      return 409;
    default:
      return 500;
  }
}

export async function PATCH(request: NextRequest, context: PaymentRouteContext) {
  const startedAt = Date.now();
  const guard = await requireApiManagerSession();
  if (!guard.ok) {
    return guard.response;
  }

  const { studentId } = await context.params;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    logger.warn({
      action: 'api.students.payment.invalid_json',
      durationMs: Date.now() - startedAt,
      errorCode: 'INVALID_INPUT',
    });
    return NextResponse.json(
      {
        ok: false,
        code: 'INVALID_INPUT',
        message: 'Dados de pagamento inválidos.',
      },
      {
        status: 400,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  const parsedBody = updateStudentPaymentBodySchema.safeParse(rawBody);
  const parsedInput = parsedBody.success
    ? updateStudentPaymentSchema.safeParse({
        studentId,
        paymentStatus: parsedBody.data.paymentStatus,
      })
    : null;

  if (!parsedBody.success || !parsedInput?.success) {
    logger.warn({
      action: 'api.students.payment.invalid_input',
      durationMs: Date.now() - startedAt,
      errorCode: 'INVALID_INPUT',
    });
    return NextResponse.json(
      {
        ok: false,
        code: 'INVALID_INPUT',
        message: 'Dados de pagamento inválidos.',
      },
      {
        status: 400,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  const result = await updateStudentPaymentStatus(parsedInput.data);

  if (!result.ok) {
    return NextResponse.json(result, {
      status: mapPaymentErrorStatus(result.code),
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  }

  revalidatePath('/(app)', 'layout');

  return NextResponse.json(result, {
    status: 200,
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}
