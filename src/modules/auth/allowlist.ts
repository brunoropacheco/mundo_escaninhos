export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Faz o parse de AUTHORIZED_MANAGER_EMAILS (lista separada por vírgula).
 * Fail-closed: string vazia ou indefinida retorna conjunto vazio.
 */
export function parseAuthorizedManagerEmails(raw: string | undefined): Set<string> {
  if (!raw) {
    return new Set();
  }

  const emails = raw
    .split(',')
    .map((entry) => normalizeEmail(entry))
    .filter((entry) => entry.length > 0 && entry.includes('@'));

  return new Set(emails);
}

/**
 * INV-1: Apenas contas Google cujo e-mail normalizado consta na allowlist são autorizadas.
 * Fail-closed: ausência de allowlist ou de e-mail sempre retorna false.
 */
export function isAuthorizedManagerEmail(
  email: string | null | undefined,
  rawAllowlist: string | undefined = process.env.AUTHORIZED_MANAGER_EMAILS
): boolean {
  if (!email || typeof email !== 'string') {
    return false;
  }

  const allowed = parseAuthorizedManagerEmails(rawAllowlist);
  if (allowed.size === 0) {
    return false;
  }

  return allowed.has(normalizeEmail(email));
}
