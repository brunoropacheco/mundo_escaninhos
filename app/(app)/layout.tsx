import { AppShell } from '@/components/app-shell';
import { requireManagerSession } from '@/modules/auth/guard';
import { getActiveSchoolUnits, getSyncedStudentsOverview } from '@/modules/schools/queries';
import { signOutManagerAction, syncGoogleSheetsAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function AuthenticatedAppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireManagerSession();
  const [units, syncOverview] = await Promise.all([
    getActiveSchoolUnits(),
    getSyncedStudentsOverview(),
  ]);

  return (
    <AppShell
      units={units}
      initialSyncedAt={syncOverview.lastSyncedAt}
      initialStudentCounts={syncOverview.countsByActiveUnitId}
      onSync={syncGoogleSheetsAction}
      onSignOut={signOutManagerAction}
    >
      {children}
    </AppShell>
  );
}
