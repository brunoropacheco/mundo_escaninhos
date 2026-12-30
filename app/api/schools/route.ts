import { NextResponse } from 'next/server';
import { extractSafeErrorCode, logger } from '@/lib/logger';
import { requireApiManagerSession } from '@/modules/auth/guard';
import { getActiveSchoolUnits } from '@/modules/schools/queries';

export const dynamic = 'force-dynamic';

export async function GET() {
  const startedAt = Date.now();
  const guard = await requireApiManagerSession();
  if (!guard.ok) {
    return guard.response;
  }

  try {
    const units = await getActiveSchoolUnits();
    logger.info({
      action: 'api.schools.list',
      durationMs: Date.now() - startedAt,
      counts: { activeSchoolUnits: units.length },
    });

    return NextResponse.json(
      {
        ok: true,
        data: { units },
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'private, no-cache',
        },
      }
    );
  } catch (error) {
    logger.error({
      action: 'api.schools.list.error',
      durationMs: Date.now() - startedAt,
      errorCode: extractSafeErrorCode(error, 'SCHOOLS_QUERY_FAILED'),
    });

    return NextResponse.json(
      {
        ok: false,
        code: 'INTERNAL_ERROR',
        message: 'Não foi possível carregar as unidades escolares.',
      },
      { status: 500 }
    );
  }
}
