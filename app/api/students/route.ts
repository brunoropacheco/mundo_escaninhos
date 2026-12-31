import { type NextRequest, NextResponse } from 'next/server';
import { extractSafeErrorCode, logger } from '@/lib/logger';
import { requireApiManagerSession } from '@/modules/auth/guard';
import { DEFAULT_CYCLE_YEAR } from '@/modules/schools/queries';
import { studentsApiQuerySchema } from '@/modules/students/filters';
import { listActiveUnitStudents } from '@/modules/students/queries';

export const dynamic = 'force-dynamic';

const ALLOWED_QUERY_KEYS = new Set(['unitId', 'unitSlug', 'payment', 'allocation', 'q']);

export async function GET(request: NextRequest) {
  const startedAt = Date.now();
  const guard = await requireApiManagerSession();
  if (!guard.ok) {
    return guard.response;
  }

  const searchParams = request.nextUrl.searchParams;
  const queryKeys = Array.from(new Set(searchParams.keys()));
  const hasUnknownOrDuplicateKey = queryKeys.some(
    (key) => !ALLOWED_QUERY_KEYS.has(key) || searchParams.getAll(key).length > 1
  );

  if (hasUnknownOrDuplicateKey) {
    logger.warn({
      action: 'api.students.list.invalid_query',
      durationMs: Date.now() - startedAt,
      errorCode: 'INVALID_QUERY',
    });

    return NextResponse.json(
      {
        ok: false,
        code: 'INVALID_QUERY',
        message: 'Parâmetros de busca inválidos.',
      },
      {
        status: 400,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  const rawInput = {
    unitId: searchParams.has('unitId') ? (searchParams.get('unitId') ?? '') : undefined,
    unitSlug: searchParams.has('unitSlug') ? (searchParams.get('unitSlug') ?? '') : undefined,
    payment: searchParams.has('payment') ? (searchParams.get('payment') ?? '') : undefined,
    allocation: searchParams.has('allocation') ? (searchParams.get('allocation') ?? '') : undefined,
    q: searchParams.has('q') ? (searchParams.get('q') ?? '') : undefined,
  };

  const parsed = studentsApiQuerySchema.safeParse(rawInput);
  if (!parsed.success) {
    logger.warn({
      action: 'api.students.list.invalid_query',
      durationMs: Date.now() - startedAt,
      errorCode: 'INVALID_QUERY',
    });

    return NextResponse.json(
      {
        ok: false,
        code: 'INVALID_QUERY',
        message: 'Parâmetros de busca inválidos.',
      },
      {
        status: 400,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  const { unitId, unitSlug, payment, allocation, q } = parsed.data;

  try {
    const students = await listActiveUnitStudents(undefined, {
      cycleYear: DEFAULT_CYCLE_YEAR,
      unitId,
      unitSlug,
      payment,
      allocation,
      search: q,
    });

    logger.info({
      action: 'api.students.list',
      durationMs: Date.now() - startedAt,
      entityIds: unitId ? { schoolUnitId: unitId } : undefined,
      counts: {
        students: students.length,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        data: {
          cycleYear: DEFAULT_CYCLE_YEAR,
          students,
          filters: {
            payment,
            allocation,
            search: q,
          },
        },
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (error) {
    logger.error({
      action: 'api.students.list.error',
      durationMs: Date.now() - startedAt,
      errorCode: extractSafeErrorCode(error, 'STUDENTS_QUERY_FAILED'),
    });

    return NextResponse.json(
      {
        ok: false,
        code: 'INTERNAL_ERROR',
        message: 'Não foi possível carregar os alunos.',
      },
      {
        status: 500,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }
}
