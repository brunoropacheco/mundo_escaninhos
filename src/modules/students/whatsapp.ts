export interface StudentWhatsappLinks {
  guardianUrl: string | null;
  studentUrl: string | null;
  hasDistinctStudent: boolean;
  primaryUrl: string | null;
}

export interface StudentWhatsappInput {
  guardianWhatsapp?: string | null;
  guardianPhone?: string | null;
  studentWhatsapp?: string | null;
}

/**
 * Normaliza telefone para uso em links `https://wa.me/{digitos}`:
 * - Detecta sinal `+` explícito antes de remover caracteres não numéricos;
 * - Remove prefixo de saída internacional `00` (quando sem `+` e mantendo >= 11 dígitos)
 *   e prefixo de tronco brasileiro `0` antes de 11 dígitos (`031999991111`);
 * - Rejeita números ausentes, iniciados por `0` ou fora de 11–15 dígitos;
 * - Prefixa DDI `55` apenas quando houver 11 dígitos sem `+` explícito;
 * - Preserva 12–15 dígitos (e 11 dígitos com `+` explícito, ex.: `+1 415 555 0123`).
 */
export function normalizeWaMePhone(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  const hasExplicitPlus = trimmed.startsWith('+');
  let digits = trimmed.replace(/\D/g, '');

  if (!hasExplicitPlus && digits.startsWith('00') && digits.length >= 13) {
    digits = digits.slice(2);
  }

  if (!hasExplicitPlus && /^0[1-9]\d{10}$/.test(digits)) {
    digits = digits.slice(1);
  }

  if (digits.length < 11 || digits.length > 15 || digits.startsWith('0')) {
    return null;
  }

  if (digits.length === 11 && !hasExplicitPlus) {
    return `55${digits}`;
  }

  return digits;
}

/**
 * Constrói URL canônica `https://wa.me/{digitos}` ou `null` quando o número é ausente/inválido.
 */
export function buildWaMeUrl(raw: string | null | undefined): string | null {
  const normalized = normalizeWaMePhone(raw);
  return normalized ? `https://wa.me/${normalized}` : null;
}

/**
 * Deriva os links `wa.me` seguros no servidor para o DTO do aluno, evitando expor colunas cruas de telefone (LGPD / INV-2).
 * Quando o WhatsApp do aluno existir e for distinto do WhatsApp do responsável, sinaliza `hasDistinctStudent = true`
 * para abrir o sheet de escolha (Responsável vs. Aluno).
 */
export function buildStudentWhatsappLinks(input: StudentWhatsappInput): StudentWhatsappLinks {
  const guardianPhone =
    normalizeWaMePhone(input.guardianWhatsapp) ?? normalizeWaMePhone(input.guardianPhone);
  const studentPhone = normalizeWaMePhone(input.studentWhatsapp);

  const guardianUrl = guardianPhone ? `https://wa.me/${guardianPhone}` : null;
  const studentUrl = studentPhone ? `https://wa.me/${studentPhone}` : null;
  const hasDistinctStudent = Boolean(
    guardianPhone && studentPhone && guardianPhone !== studentPhone
  );
  const primaryUrl = guardianUrl ?? studentUrl;

  return {
    guardianUrl,
    studentUrl,
    hasDistinctStudent,
    primaryUrl,
  };
}
