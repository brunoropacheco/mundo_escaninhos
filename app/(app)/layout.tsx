import { AppShell } from '@/components/app-shell';
import { requireManagerSession } from '@/modules/auth/guard';
import { getActiveSchoolUnits, getSyncedStudentsOverview } from '@/modules/schools/queries';
import { getActiveUnitsKpis } from '@/modules/students/queries';
import { signOutManagerAction, syncGoogleSheetsAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function AuthenticatedAppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireManagerSession();
  const [units, syncOverview, unitKpis] = await Promise.all([
    getActiveSchoolUnits(),
    getSyncedStudentsOverview(),
    getActiveUnitsKpis(),
  ]);

  return (
    <AppShell
      units={units}
      initialSyncedAt={syncOverview.lastSyncedAt}
      initialStudentCounts={syncOverview.countsByActiveUnitId}
      initialUnitKpis={unitKpis}
      onSync={syncGoogleSheetsAction}
      onSignOut={signOutManagerAction}
    >
      {children}
    </AppShell>
  );
}
