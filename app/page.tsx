import { redirect } from 'next/navigation';
import { requireManagerSession } from '@/modules/auth/guard';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  await requireManagerSession();
  redirect('/alunos');
}
