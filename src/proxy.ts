import type { Session } from 'next-auth';
import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/modules/auth/auth';
import { UNAUTHORIZED_MESSAGE, validateSession } from '@/modules/auth/guard';

const PUBLIC_EXACT_PATHS = new Set(['/api/health', '/manifest.webmanifest', '/sw.js']);
const PUBLIC_PREFIX_PATHS = ['/api/auth/', '/icons/', '/_next/'];

export function isPublicPath(pathname: string): boolean {
  if (PUBLIC_EXACT_PATHS.has(pathname) || pathname === '/api/auth') {
    return true;
  }
  return PUBLIC_PREFIX_PATHS.some((prefix) => pathname.startsWith(prefix));
}

export function evaluateProxyRequest(
  request: Pick<NextRequest, 'nextUrl'>,
  session: Session | null | undefined,
  rawAllowlist?: string
): NextResponse {
  const { pathname, searchParams } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const validSession = validateSession(session, rawAllowlist);

  if (pathname === '/login' || pathname === '/login/') {
    const hasError = Boolean(searchParams.get('error'));
    if (validSession && !hasError) {
      return NextResponse.redirect(new URL('/alunos', request.nextUrl), { status: 307 });
    }
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/')) {
    if (!validSession) {
      return NextResponse.json(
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
      );
    }
    return NextResponse.next();
  }

  if (!validSession) {
    const loginUrl = new URL('/login?reason=expired', request.nextUrl);
    return NextResponse.redirect(loginUrl, { status: 307 });
  }

  if (pathname === '/') {
    return NextResponse.redirect(new URL('/alunos', request.nextUrl), { status: 307 });
  }

  return NextResponse.next();
}

export const proxy = auth((req) => {
  return evaluateProxyRequest(req, req.auth);
});

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/).*)'],
};
