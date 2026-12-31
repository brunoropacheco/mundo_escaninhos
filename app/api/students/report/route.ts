import { type NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import { requireApiManagerSession } from '@/modules/auth/guard';
import {
  generateUnitSchoolReport,
  schoolReportQuerySchema,
} from '@/modules/students/report';

export const dynamic = 'force-dynamic';

const ALLOWED_QUERY_KEYS = new Set(['unitId', 'unitSlug', 'format']);

function mapReportErrorStatus(code: string): number {
  switch (code) {
    case 'INVALID_QUERY':
      return 400;
    case 'UNAUTHORIZED':
      return 401;
    case 'NOT_FOUND':
      return 404;
    default:
      return 500;
  }
}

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
      action: 'api.students.report.invalid_query',
      durationMs: Date.now() - startedAt,
      errorCode: 'INVALID_QUERY',
    });
    return NextResponse.json(
      {
        ok: false,
        code: 'INVALID_QUERY',
        message: 'Parâmetros inválidos para a lista escolar.',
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
    format: searchParams.has('format') ? (searchParams.get('format') ?? '') : undefined,
  };

  const parsed = schoolReportQuerySchema.safeParse(rawInput);
  if (!parsed.success) {
    logger.warn({
      action: 'api.students.report.invalid_query',
      durationMs: Date.now() - startedAt,
      errorCode: 'INVALID_QUERY',
    });
    return NextResponse.json(
      {
        ok: false,
        code: 'INVALID_QUERY',
        message: 'Parâmetros inválidos para a lista escolar.',
      },
      {
        status: 400,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  const { unitId, unitSlug, format } = parsed.data;
  const result = await generateUnitSchoolReport({ unitId, unitSlug, format });

  if (!result.ok) {
    return NextResponse.json(result, {
      status: mapReportErrorStatus(result.code),
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  }

  if (format === 'csv') {
    return new NextResponse(result.data.csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${result.data.filename}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    });
  }

  return NextResponse.json(result, {
    status: 200,
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}
