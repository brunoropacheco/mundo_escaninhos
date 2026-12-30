export type LogLevel = 'info' | 'warn' | 'error';

export type SafeEntityIdValue = string | number | null;

export interface LogEventInput {
  action: string;
  entityIds?: Record<string, unknown>;
  durationMs?: number;
  counts?: Record<string, unknown>;
  errorCode?: string;
  [extra: string]: unknown;
}

export interface LogInput extends LogEventInput {
  level?: LogLevel;
}

export interface StructuredLogEntry {
  ts: string;
  level: LogLevel;
  action: string;
  entityIds?: Record<string, SafeEntityIdValue>;
  durationMs?: number;
  counts?: Record<string, number>;
  errorCode?: string;
}

const FORBIDDEN_ENTITY_KEY_PATTERN =
  /email|mail|phone|celular|whatsapp|tel|full_?name|name|nome|pin|padlock|password|senha|secret|token|cookie|auth|guardian|responsavel|raw|row|sheet|address|cpf|rg/i;

const FORBIDDEN_COUNT_KEY_PATTERN =
  /email|mail|phone|celular|whatsapp|tel|full_?name|name|nome|pin|padlock|password|senha|secret|token|cookie|auth|guardian|responsavel|address|cpf|rg/i;

const UUID_VALUE_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMBEDDED_UUID_PATTERN =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const EMBEDDED_EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const EMBEDDED_PHONE_PATTERN =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,3}\)\s*\d{4,5}[\s.-]?\d{4}|\b\d{2,3}[\s.-]\d{4,5}[\s.-]\d{4}\b|\b\d{10,15}\b)/g;
const EMBEDDED_PIN_PATTERN = /(?<!\d)\d{4}(?!\d)/g;

function sanitizeStringValue(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || UUID_VALUE_PATTERN.test(trimmed)) {
    return trimmed;
  }

  const protectedUuids: string[] = [];
  let sanitized = trimmed.replace(EMBEDDED_UUID_PATTERN, (match) => {
    const token = `__UUID_PLACEHOLDER_${protectedUuids.length}__`;
    protectedUuids.push(match);
    return token;
  });

  sanitized = sanitized
    .replace(EMBEDDED_EMAIL_PATTERN, '[REDACTED]')
    .replace(EMBEDDED_PHONE_PATTERN, '[REDACTED]')
    .replace(EMBEDDED_PIN_PATTERN, '[REDACTED]');

  protectedUuids.forEach((uuid, index) => {
    sanitized = sanitized.replace(`__UUID_PLACEHOLDER_${index}__`, uuid);
  });

  return sanitized;
}

function isUnsafeNumericEntityId(value: number): boolean {
  if (!Number.isInteger(value)) {
    return false;
  }
  const abs = Math.abs(value);
  const isFourDigitPin = abs >= 1000 && abs <= 9999;
  const isPhoneLengthNumber = abs >= 10_000_000 && abs <= 999_999_999_999_999;
  return isFourDigitPin || isPhoneLengthNumber;
}

function sanitizeEntityIds(
  entityIds: Record<string, unknown> | undefined
): Record<string, SafeEntityIdValue> | undefined {
  if (!entityIds || typeof entityIds !== 'object') {
    return undefined;
  }

  const clean: Record<string, SafeEntityIdValue> = {};
  for (const [key, rawValue] of Object.entries(entityIds)) {
    if (FORBIDDEN_ENTITY_KEY_PATTERN.test(key)) {
      continue;
    }

    if (rawValue === null) {
      clean[key] = null;
      continue;
    }

    if (typeof rawValue === 'number' && Number.isFinite(rawValue)) {
      clean[key] = isUnsafeNumericEntityId(rawValue) ? '[REDACTED]' : rawValue;
      continue;
    }

    if (typeof rawValue === 'string') {
      clean[key] = sanitizeStringValue(rawValue);
    }
  }

  return Object.keys(clean).length > 0 ? clean : undefined;
}

function sanitizeCounts(
  counts: Record<string, unknown> | undefined
): Record<string, number> | undefined {
  if (!counts || typeof counts !== 'object') {
    return undefined;
  }

  const clean: Record<string, number> = {};
  for (const [key, rawValue] of Object.entries(counts)) {
    if (FORBIDDEN_COUNT_KEY_PATTERN.test(key)) {
      continue;
    }
    if (typeof rawValue === 'number' && Number.isFinite(rawValue)) {
      clean[key] = rawValue;
    }
  }

  return Object.keys(clean).length > 0 ? clean : undefined;
}

export function extractSafeErrorCode(error: unknown, fallback: string): string {
  if (error && typeof error === 'object') {
    const candidate = error as {
      code?: unknown;
      cause?: { code?: unknown };
      name?: unknown;
    };
    if (typeof candidate.code === 'string' && candidate.code.trim()) {
      return sanitizeStringValue(candidate.code);
    }
    if (typeof candidate.cause?.code === 'string' && candidate.cause.code.trim()) {
      return sanitizeStringValue(candidate.cause.code);
    }
    if (typeof candidate.name === 'string' && candidate.name.trim()) {
      return sanitizeStringValue(candidate.name);
    }
  }
  return fallback;
}

export function sanitizeLogPayload(
  input: LogInput,
  now: Date = new Date()
): StructuredLogEntry {
  const entry: StructuredLogEntry = {
    ts: now.toISOString(),
    level: input.level ?? 'info',
    action: input.action,
  };

  const safeEntityIds = sanitizeEntityIds(input.entityIds);
  if (safeEntityIds) {
    entry.entityIds = safeEntityIds;
  }

  if (typeof input.durationMs === 'number' && Number.isFinite(input.durationMs)) {
    entry.durationMs = Math.max(0, Math.round(input.durationMs));
  }

  const safeCounts = sanitizeCounts(input.counts);
  if (safeCounts) {
    entry.counts = safeCounts;
  }

  if (typeof input.errorCode === 'string' && input.errorCode.trim().length > 0) {
    const sanitizedCode = sanitizeStringValue(input.errorCode);
    entry.errorCode = sanitizedCode === '[REDACTED]' ? 'REDACTED' : sanitizedCode;
  }

  return entry;
}

export type LogSink = (line: string, entry: StructuredLogEntry) => void;

const defaultSink: LogSink = (line, entry) => {
  if (entry.level === 'error') {
    console.error(line);
  } else if (entry.level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
};

export function createLogger(sink: LogSink = defaultSink) {
  function emit(level: LogLevel, input: LogEventInput): StructuredLogEntry {
    const entry = sanitizeLogPayload({ ...input, level });
    const serialized = JSON.stringify(entry);
    sink(serialized, entry);
    return entry;
  }

  return {
    info: (input: LogEventInput) => emit('info', input),
    warn: (input: LogEventInput) => emit('warn', input),
    error: (input: LogEventInput) => emit('error', input),
  };
}

export const logger = createLogger();
