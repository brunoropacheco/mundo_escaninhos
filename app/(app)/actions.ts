'use server';

import { revalidatePath } from 'next/cache';
import { signOut } from '@/modules/auth/auth';
import { requireActionManagerSession } from '@/modules/auth/guard';
import {
  syncStudentsFromGoogleSheets,
  type SyncSheetsResult,
} from '@/modules/sheets-sync/service';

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
