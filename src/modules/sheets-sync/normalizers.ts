const SP_TIMEZONE = 'America/Sao_Paulo';

const spPartsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: SP_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/**
 * Remove espaços extras e caracteres invisíveis de uma célula de texto.
 */
export function cleanCellText(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  return value.replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Normaliza texto para comparação insensível a acentos, caixa e espaçamento.
 */
export function normalizeMatchText(value: string | null | undefined): string {
  return cleanCellText(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normaliza texto de setor tratando também indicadores ordinais (1º, 1°, 1o).
 */
export function normalizeSectorMatchText(value: string | null | undefined): string {
  return normalizeMatchText(value)
    .replace(/(\d+)\s*[º°o](?=\s|$)/g, '$1o')
    .replace(/(\d+)\s*[ªa](?=\s|$)/g, '$1a')
    .replace(/\s*-\s*/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getTimeZoneOffsetMs(date: Date): number {
  const parts = spPartsFormatter.formatToParts(date);
  const byType = new Map(parts.map((part) => [part.type, part.value]));
  const year = Number(byType.get('year'));
  const month = Number(byType.get('month'));
  const day = Number(byType.get('day'));
  const hour = Number(byType.get('hour'));
  const minute = Number(byType.get('minute'));
  const second = Number(byType.get('second'));
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  return asUtc - date.getTime();
}

function isValidCalendarDateTime(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number
): boolean {
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    return false;
  }

  const check = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

function buildSaoPauloDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number
): Date | null {
  if (!isValidCalendarDateTime(year, month, day, hour, minute, second)) {
    return null;
  }

  // Converte horário local em America/Sao_Paulo para instante UTC exato
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
  const offset1 = getTimeZoneOffsetMs(new Date(utcGuess));
  const adjusted1 = utcGuess - offset1;
  const offset2 = getTimeZoneOffsetMs(new Date(adjusted1));
  return new Date(utcGuess - offset2);
}

/**
 * Converte carimbo de data/hora do Google Forms (pt-BR `DD/MM/YYYY HH:mm[:ss] [AM|PM]` em America/Sao_Paulo
 * ou ISO 8601) para Date UTC.
 */
export function parseFormTimestampSp(raw: string | null | undefined): Date | null {
  const cleaned = cleanCellText(raw);
  if (!cleaned) {
    return null;
  }

  // Formato ISO 8601 com ou sem timezone explícito
  const isoMatch = cleaned.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?(Z|[+-]\d{2}:?\d{2})?$/i
  );
  if (isoMatch) {
    const [, yStr, mStr, dStr, hStr = '0', minStr = '0', sStr = '0', tz] = isoMatch;
    const year = Number(yStr);
    const month = Number(mStr);
    const day = Number(dStr);
    const hour = Number(hStr);
    const minute = Number(minStr);
    const seconds = Number(sStr);

    if (!isValidCalendarDateTime(year, month, day, hour, minute, seconds)) {
      return null;
    }

    if (tz) {
      const parsed = new Date(cleaned);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    return buildSaoPauloDate(year, month, day, hour, minute, seconds);
  }

  // Formato padrão Google Forms BR/EN: DD/MM/YYYY HH:mm[:ss] [AM|PM]
  const brMatch = cleaned.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(AM|PM))?)?$/i
  );
  if (!brMatch) {
    return null;
  }

  const [
    ,
    firstStr,
    secondStr,
    yearStr,
    hourStr = '0',
    minStr = '0',
    secStr = '0',
    meridiemRaw,
  ] = brMatch;
  const firstPart = Number(firstStr);
  const secondPart = Number(secondStr);
  const year = Number(yearStr);
  let hour = Number(hourStr);
  const minute = Number(minStr);
  const seconds = Number(secStr);

  if (meridiemRaw) {
    const meridiem = meridiemRaw.toUpperCase();
    if (hour < 1 || hour > 12) {
      return null;
    }
    if (meridiem === 'AM') {
      hour = hour === 12 ? 0 : hour;
    } else {
      hour = hour === 12 ? 12 : hour + 12;
    }
  }

  // Prioriza DD/MM/YYYY (padrão pt-BR); aceita MM/DD/YYYY apenas se secondPart > 12 e firstPart <= 12
  if (secondPart > 12 && firstPart <= 12) {
    return buildSaoPauloDate(year, firstPart, secondPart, hour, minute, seconds);
  }
  return buildSaoPauloDate(year, secondPart, firstPart, hour, minute, seconds);
}

/**
 * Normaliza telefone mantendo apenas dígitos quando houver entre 11 e 15 números (DDD + celular / E.164).
 */
export function normalizePhoneDigits(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 11 || digits.length > 15) {
    return null;
  }
  return digits;
}

/**
 * Resolve o WhatsApp efetivo do responsável conforme opção marcada no Forms 2027.
 */
export function resolveGuardianWhatsapp(
  guardianPhoneDigits: string | null,
  optionRaw: string | null | undefined,
  otherRaw: string | null | undefined
): string | null {
  const normalizedOption = normalizeMatchText(optionRaw);
  const otherDigits = normalizePhoneDigits(otherRaw);

  if (normalizedOption.includes('outro')) {
    return otherDigits;
  }
  if (normalizedOption.includes('mesmo')) {
    return guardianPhoneDigits;
  }
  return otherDigits ?? guardianPhoneDigits;
}

/**
 * Resolve o WhatsApp efetivo do aluno conforme opção marcada no Forms 2027.
 */
export function resolveStudentWhatsapp(
  guardianWhatsappDigits: string | null,
  guardianPhoneDigits: string | null,
  optionRaw: string | null | undefined,
  numberRaw: string | null | undefined
): string | null {
  const normalizedOption = normalizeMatchText(optionRaw);
  const ownDigits = normalizePhoneDigits(numberRaw);
  const fallbackGuardian = guardianWhatsappDigits ?? guardianPhoneDigits;

  if (normalizedOption.includes('proprio') || normalizedOption.includes('outro')) {
    return ownDigits;
  }
  if (normalizedOption.includes('mesmo') || normalizedOption.includes('responsavel')) {
    return fallbackGuardian;
  }
  return ownDigits ?? fallbackGuardian;
}

/**
 * Normaliza altura do aluno para o formato `m,cc` (ex.: `1,55`).
 */
export function normalizeHeightLabel(raw: string | null | undefined): string | null {
  const cleaned = cleanCellText(raw);
  if (!cleaned) {
    return null;
  }

  // Trata centímetros explícitos (ex.: "155cm", "95 cm") ou 3 dígitos puros ("155") ANTES de remover "m"
  const cmMatch = cleaned.match(/^(\d{2,3})\s*cm$/i) ?? cleaned.match(/^(\d{3})$/);
  if (cmMatch) {
    const cm = Number(cmMatch[1]);
    if (cm >= 50 && cm <= 250) {
      const meters = Math.floor(cm / 100);
      const rest = String(cm % 100).padStart(2, '0');
      return `${meters},${rest}`;
    }
  }

  const withoutUnits = cleaned
    .replace(/\s*(?:metros?|m)\s*$/i, '')
    .trim();

  const commaNormalized = withoutUnits.replace('.', ',');
  if (/^[0-2],[0-9]{2}$/.test(commaNormalized)) {
    return commaNormalized;
  }
  if (/^[0-2],[0-9]$/.test(commaNormalized)) {
    return `${commaNormalized}0`;
  }

  return cleaned;
}

/**
 * Interpreta o checkbox obrigatório "Termo de Ciência e Autorização".
 */
export function parseTermsAccepted(raw: string | null | undefined): boolean {
  const normalized = normalizeMatchText(raw);
  if (!normalized) {
    return false;
  }
  if (/^nao\b/.test(normalized) || normalized === 'false' || normalized === '0') {
    return false;
  }
  return (
    normalized.includes('estou ciente') ||
    normalized.includes('autorizo') ||
    normalized === 'sim' ||
    normalized === 'true' ||
    normalized === 'aceito'
  );
}

/**
 * Gera chave determinística de linha do ciclo anual (Design Notes).
 * Formato: `${cycleYear}:${cleanCellText(timestampCell)}:row-${sheetRowNumber}` (1-indexed, linha 2+).
 */
export function buildSourceRowKey(
  cycleYear: number,
  timestampCell: string,
  sheetRowNumber: number
): string {
  return `${cycleYear}:${cleanCellText(timestampCell)}:row-${sheetRowNumber}`;
}

export function isBlankSheetRow(row: readonly string[]): boolean {
  return row.every((cell) => cleanCellText(cell) === '');
}
