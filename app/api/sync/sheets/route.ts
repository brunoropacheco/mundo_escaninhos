import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { requireApiManagerSession } from '@/modules/auth/guard';
import { syncStudentsFromGoogleSheets } from '@/modules/sheets-sync/service';

export const dynamic = 'force-dynamic';

function mapSyncErrorStatus(code: string): number {
  switch (code) {
    case 'INCOMPATIBLE_HEADERS':
      return 422;
    case 'SHEETS_CONFIG_INVALID':
      return 503;
    case 'SHEETS_TIMEOUT':
      return 504;
    case 'SHEETS_API_ERROR':
    case 'SHEETS_TAB_NOT_FOUND':
    case 'SHEETS_EMPTY_WORKBOOK':
    case 'SHEETS_READ_FAILED':
      return 502;
    default:
      return 500;
  }
}

export async function POST() {
  const guard = await requireApiManagerSession();
  if (!guard.ok) {
    return guard.response;
  }

  const result = await syncStudentsFromGoogleSheets();

  if (!result.ok) {
    return NextResponse.json(result, {
      status: mapSyncErrorStatus(result.code),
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
