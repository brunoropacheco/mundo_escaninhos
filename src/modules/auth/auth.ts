import NextAuth, { type NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';
import { logger } from '@/lib/logger';
import { isAuthorizedManagerEmail, normalizeEmail } from './allowlist';

export interface SignInEvaluationInput {
  provider?: string | null;
  email?: string | null;
  emailVerified?: boolean | null;
  rawAllowlist?: string;
}

export function evaluateGoogleSignIn(input: SignInEvaluationInput): boolean {
  if (input.provider !== 'google') {
    logger.warn({
      action: 'auth.sign_in.denied',
      errorCode: 'UNSUPPORTED_PROVIDER',
    });
    return false;
  }

  if (input.emailVerified !== true) {
    logger.warn({
      action: 'auth.sign_in.denied',
      errorCode: 'EMAIL_NOT_VERIFIED',
    });
    return false;
  }

  const authorized = isAuthorizedManagerEmail(input.email, input.rawAllowlist);
  if (!authorized) {
    logger.warn({
      action: 'auth.sign_in.denied',
      errorCode: 'EMAIL_NOT_ALLOWED',
    });
    return false;
  }

  logger.info({
    action: 'auth.sign_in.allowed',
  });
  return true;
}

export const authConfig: NextAuthConfig = {
  trustHost: process.env.AUTH_TRUST_HOST !== 'false',
  session: {
    strategy: 'jwt',
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID ?? '',
      clientSecret: process.env.AUTH_GOOGLE_SECRET ?? '',
      authorization: {
        params: {
          prompt: 'select_account',
        },
      },
    }),
  ],
  callbacks: {
    signIn({ user, account, profile }) {
      const userEmail = typeof user?.email === 'string' ? user.email.trim() : '';
      const profileEmail = typeof profile?.email === 'string' ? profile.email.trim() : '';
      const candidateEmail = userEmail || profileEmail || null;
      const emailVerified = Boolean(
        profile &&
          typeof profile === 'object' &&
          'email_verified' in profile &&
          (profile as { email_verified?: unknown }).email_verified === true
      );

      return evaluateGoogleSignIn({
        provider: account?.provider ?? null,
        email: candidateEmail,
        emailVerified,
        rawAllowlist: process.env.AUTHORIZED_MANAGER_EMAILS,
      });
    },
    jwt({ token, user }) {
      if (user?.email) {
        token.email = normalizeEmail(user.email);
      }
      if (user?.name) {
        token.name = user.name;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && typeof token.email === 'string') {
        session.user.email = normalizeEmail(token.email);
      }
      if (session.user && typeof token.name === 'string') {
        session.user.name = token.name;
      }
      return session;
    },
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
