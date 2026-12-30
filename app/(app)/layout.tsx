import { AppShell } from '@/components/app-shell';
import { requireManagerSession } from '@/modules/auth/guard';
import { getActiveSchoolUnits } from '@/modules/schools/queries';
import { signOutManagerAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function AuthenticatedAppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireManagerSession();
  const units = await getActiveSchoolUnits();

  return (
    <AppShell units={units} onSignOut={signOutManagerAction}>
      {children}
    </AppShell>
  );
}
