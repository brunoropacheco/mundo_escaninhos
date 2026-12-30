import { signInWithGoogleAction, switchGoogleAccountAction } from './actions';

export const dynamic = 'force-dynamic';

interface LoginPageProps {
  searchParams: Promise<{
    error?: string | string[];
    reason?: string | string[];
  }>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const errorParam = firstParam(params.error);
  const reasonParam = firstParam(params.reason);
  const isAccessDenied = errorParam === 'AccessDenied';
  const isOtherAuthError = Boolean(errorParam && !isAccessDenied);
  const isExpired = reasonParam === 'expired';

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--surface-base)] px-[14px] py-8">
      <div className="w-full max-w-[420px] rounded-[16px] border border-[var(--border-strong)] bg-[var(--surface-raised)] p-6">
        <div className="mb-5">
          <p className="text-[13px] font-bold uppercase tracking-[0.04em] text-[var(--brand-primary)]">
            Acesso restrito · Ciclo 2027
          </p>
          <h1 className="mt-1 text-[22px] font-extrabold leading-[1.2] text-[var(--ink-primary)]">
            Mundo dos Escaninhos
          </h1>
          <p className="mt-2 text-[15px] text-[var(--ink-secondary)]">
            Entre com a conta Google autorizada da gerência para acessar as unidades escolares.
          </p>
        </div>

        {isAccessDenied ? (
          <div
            role="alert"
            className="mb-4 rounded-[8px] border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5 text-[14px] font-semibold text-[var(--danger-ink)]"
          >
            Esta conta Google não tem permissão
          </div>
        ) : null}

        {isExpired && !isAccessDenied && !isOtherAuthError ? (
          <div
            role="status"
            className="mb-4 rounded-[8px] border border-[var(--locker-maintenance-border)] bg-[var(--locker-maintenance-bg)] p-3.5 text-[14px] font-semibold text-[var(--locker-maintenance-ink)]"
          >
            Entre novamente para continuar
          </div>
        ) : null}

        {isOtherAuthError ? (
          <div
            role="alert"
            className="mb-4 rounded-[8px] border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5 text-[14px] font-semibold text-[var(--danger-ink)]"
          >
            Não foi possível concluir o login com o Google. Tente novamente.
          </div>
        ) : null}

        {isAccessDenied ? (
          <form action={switchGoogleAccountAction}>
            <button
              type="submit"
              className="flex min-h-[48px] w-full items-center justify-center rounded-[8px] bg-[var(--brand-primary)] px-4 text-[15px] font-bold text-[var(--ink-on-brand)] transition-colors hover:bg-[var(--brand-hover)]"
            >
              Trocar conta
            </button>
          </form>
        ) : (
          <form action={signInWithGoogleAction}>
            <button
              type="submit"
              className="flex min-h-[48px] w-full items-center justify-center rounded-[8px] bg-[var(--brand-primary)] px-4 text-[15px] font-bold text-[var(--ink-on-brand)] transition-colors hover:bg-[var(--brand-hover)]"
            >
              Entrar com Google
            </button>
          </form>
        )}

        <p className="mt-4 text-[13px] text-[var(--ink-secondary)]">
          Ambiente protegido conforme a LGPD. Apenas contas autorizadas pela administração podem
          acessar os dados dos alunos.
        </p>
      </div>
    </main>
  );
}
