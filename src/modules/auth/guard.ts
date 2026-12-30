import type { Session } from 'next-auth';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import { isAuthorizedManagerEmail, normalizeEmail } from './allowlist';
import { auth } from './auth';

export interface ManagerSession {
  email: string;
  name: string | null;
}

export interface ActionUnauthorizedResult {
  ok: false;
  code: 'UNAUTHORIZED';
  message: string;
}

export const UNAUTHORIZED_MESSAGE = 'Entre novamente para continuar.';

/**
 * Valida uma sessão Auth.js contra a allowlist atual (fail-closed).
 */
export function validateSession(
  session: Session | null | undefined,
  rawAllowlist: string | undefined = process.env.AUTHORIZED_MANAGER_EMAILS
): ManagerSession | null {
  const email = session?.user?.email;
  if (!email || !isAuthorizedManagerEmail(email, rawAllowlist)) {
    return null;
  }

  return {
    email: normalizeEmail(email),
    name: typeof session.user?.name === 'string' ? session.user.name : null,
  };
}

export async function getValidatedManagerSession(): Promise<ManagerSession | null> {
  const session = await auth();
  return validateSession(session);
}

/**
 * Guarda de servidor para Server Components / páginas autenticadas (INV-2).
 * Redireciona (307) para /login?reason=expired quando sem sessão válida.
 */
export async function requireManagerSession(): Promise<ManagerSession> {
  const session = await getValidatedManagerSession();
  if (!session) {
    logger.warn({
      action: 'auth.guard.page_unauthorized',
      errorCode: 'UNAUTHORIZED',
    });
    redirect('/login?reason=expired');
  }
  return session;
}

/**
 * Guarda de servidor para Route Handlers autenticados (INV-2).
 * Retorna 401 sem PII quando sem sessão válida.
 */
export async function requireApiManagerSession(): Promise<
  { ok: true; session: ManagerSession } | { ok: false; response: NextResponse }
> {
  const session = await getValidatedManagerSession();
  if (!session) {
    logger.warn({
      action: 'auth.guard.api_unauthorized',
      errorCode: 'UNAUTHORIZED',
    });
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          code: 'UNAUTHORIZED',
          message: UNAUTHORIZED_MESSAGE,
        },
        {
          status: 401,
          headers: {
            'Cache-Control': 'no-store',
          },
        }
      ),
    };
  }
  return { ok: true, session };
}

/**
 * Guarda de servidor para Server Actions autenticadas (INV-2).
 */
export async function requireActionManagerSession(): Promise<
  { ok: true; session: ManagerSession } | ActionUnauthorizedResult
> {
  const session = await getValidatedManagerSession();
  if (!session) {
    logger.warn({
      action: 'auth.guard.action_unauthorized',
      errorCode: 'UNAUTHORIZED',
    });
    return {
      ok: false,
      code: 'UNAUTHORIZED',
      message: UNAUTHORIZED_MESSAGE,
    };
  }
  return { ok: true, session };
}
