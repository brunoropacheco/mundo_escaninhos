'use server';

import { signIn } from '@/modules/auth/auth';

export async function signInWithGoogleAction() {
  await signIn('google', { redirectTo: '/alunos' });
}

export async function switchGoogleAccountAction() {
  await signIn('google', { redirectTo: '/alunos' }, { prompt: 'select_account' });
}
