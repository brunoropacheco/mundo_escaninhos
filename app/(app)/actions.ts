'use server';

import { revalidatePath } from 'next/cache';
import { signOut } from '@/modules/auth/auth';
import { requireActionManagerSession } from '@/modules/auth/guard';
import {
  syncStudentsFromGoogleSheets,
  type SyncSheetsResult,
} from '@/modules/sheets-sync/service';
import {
  updateStudentPaymentStatus,
  type UpdateStudentPaymentInput,
  type UpdateStudentPaymentResult,
} from '@/modules/students/payment';
import {
  generateUnitSchoolReport,
  type UnitCoverageMetrics,
} from '@/modules/students/report';

export type SchoolReportCoverageActionResult =
  | {
      ok: true;
      data: {
        schoolUnitId: string;
        coverage: UnitCoverageMetrics;
      };
    }
  | {
      ok: false;
      code: 'UNAUTHORIZED' | 'INVALID_QUERY' | 'NOT_FOUND' | 'INTERNAL_ERROR';
      message: string;
    };

export async function signOutManagerAction() {
  await signOut({ redirectTo: '/login' });
}

export async function syncGoogleSheetsAction(): Promise<SyncSheetsResult> {
  const guard = await requireActionManagerSession();
  if (!guard.ok) {
    return guard;
  }

  const result = await syncStudentsFromGoogleSheets();
  if (result.ok) {
    revalidatePath('/(app)', 'layout');
  }
  return result;
}

export async function updateStudentPaymentAction(
  input: UpdateStudentPaymentInput
): Promise<UpdateStudentPaymentResult> {
  const guard = await requireActionManagerSession();
  if (!guard.ok) {
    return guard;
  }

  const result = await updateStudentPaymentStatus(input);
  if (result.ok) {
    revalidatePath('/(app)', 'layout');
  }
  return result;
}

export async function recordSchoolReportCoverageAction(input: {
  unitId?: string;
  unitSlug?: string;
}): Promise<SchoolReportCoverageActionResult> {
  const guard = await requireActionManagerSession();
  if (!guard.ok) {
    return guard;
  }

  const result = await generateUnitSchoolReport(input);
  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    data: {
      schoolUnitId: result.data.unit.id,
      coverage: result.data.coverage,
    },
  };
}
