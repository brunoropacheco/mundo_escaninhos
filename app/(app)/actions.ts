'use server';

import { signOut } from '@/modules/auth/auth';

export async function signOutManagerAction() {
  await signOut({ redirectTo: '/login' });
}
