import { auth, sheets, type sheets_v4 } from '@googleapis/sheets';
import { parseGoogleSheetsEnv, type GoogleServiceAccountCredentials } from '@/lib/env';

/**
 * Escopo estritamente somente leitura do Google Sheets (INV-4, AD-3).
 * Jamais adicionar escopos de escrita.
 */
export const GOOGLE_SHEETS_READONLY_SCOPE =
  'https://www.googleapis.com/auth/spreadsheets.readonly' as const;

export const DEFAULT_GOOGLE_SHEETS_TIMEOUT_MS = 15_000;

export interface ReadGoogleSheetResult {
  sheetTitle: string;
  rows: string[][];
}

export interface ReadonlySheetsApi {
  spreadsheets: {
    get: (
      params: sheets_v4.Params$Resource$Spreadsheets$Get,
      options?: { timeout?: number; signal?: AbortSignal }
    ) => Promise<{
      data: {
        sheets?: Array<{
          properties?: { title?: string | null } | null;
        }> | null;
      };
    }>;
    values: {
      get: (
        params: sheets_v4.Params$Resource$Spreadsheets$Values$Get,
        options?: { timeout?: number; signal?: AbortSignal }
      ) => Promise<{
        data: {
          values?: unknown[][] | null;
        };
      }>;
    };
  };
}

export interface ReadGoogleSheetOptions {
  env?: Record<string, string | undefined>;
  timeoutMs?: number;
  createSheetsApi?: (
    credentials: GoogleServiceAccountCredentials,
    scopes: readonly string[]
  ) => ReadonlySheetsApi;
}

export class GoogleSheetsClientError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'GoogleSheetsClientError';
    this.code = code;
  }
}

function normalizeTabTitle(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Seleciona a aba de respostas do Google Forms na planilha:
 * 1. Usa `preferredTabName` (GOOGLE_SHEETS_TAB_NAME) se definido;
 * 2. Prioriza abas cujo título normalizado comece por "respostas ao formulario" ou "form responses";
 * 3. Cai para a primeira aba caso o usuário tenha renomeado/removido a aba inicial.
 */
export function selectFormResponsesSheetTitle(
  sheetTitles: readonly string[],
  preferredTabName?: string
): string {
  const cleanTitles = sheetTitles.filter((title) => title.trim().length > 0);
  if (cleanTitles.length === 0) {
    throw new GoogleSheetsClientError(
      'SHEETS_EMPTY_WORKBOOK',
      'A planilha não possui abas legíveis.'
    );
  }

  const trimmedPreferred = preferredTabName?.trim();
  if (trimmedPreferred) {
    const exactMatch = cleanTitles.find((title) => title === trimmedPreferred);
    if (exactMatch) {
      return exactMatch;
    }

    const normalizedPreferred = normalizeTabTitle(trimmedPreferred);
    const normalizedMatch = cleanTitles.find(
      (title) => normalizeTabTitle(title) === normalizedPreferred
    );
    if (normalizedMatch) {
      return normalizedMatch;
    }

    throw new GoogleSheetsClientError(
      'SHEETS_TAB_NOT_FOUND',
      'Aba configurada para sincronização não foi encontrada na planilha.'
    );
  }

  const responsesTab = cleanTitles.find((title) => {
    const normalized = normalizeTabTitle(title);
    return (
      normalized.startsWith('respostas ao formulario') ||
      normalized.startsWith('form responses')
    );
  });

  return responsesTab ?? cleanTitles[0];
}

export function formatSheetRange(sheetTitle: string): string {
  return `'${sheetTitle.replace(/'/g, "''")}'`;
}

function createDefaultReadonlySheetsApi(
  credentials: GoogleServiceAccountCredentials,
  scopes: readonly string[]
): ReadonlySheetsApi {
  const googleAuth = new auth.GoogleAuth({
    credentials: {
      client_email: credentials.client_email,
      private_key: credentials.private_key,
    },
    scopes: [...scopes],
  });

  return sheets({
    version: 'v4',
    auth: googleAuth,
  }) as unknown as ReadonlySheetsApi;
}

const TIMEOUT_ERROR_CODES = new Set([
  'ETIMEDOUT',
  'ECONNABORTED',
  'UND_ERR_CONNECT_TIMEOUT',
  'ABORT_ERR',
]);

function isTimeoutOrAbortError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const candidate = error as {
    name?: unknown;
    code?: unknown;
    message?: unknown;
    cause?: { name?: unknown; code?: unknown; message?: unknown };
  };
  if (
    candidate.name === 'AbortError' ||
    candidate.cause?.name === 'AbortError' ||
    (typeof candidate.code === 'string' && TIMEOUT_ERROR_CODES.has(candidate.code)) ||
    (typeof candidate.cause?.code === 'string' && TIMEOUT_ERROR_CODES.has(candidate.cause.code))
  ) {
    return true;
  }
  return (
    (typeof candidate.message === 'string' &&
      /timeout|timed out|aborted/i.test(candidate.message)) ||
    (typeof candidate.cause?.message === 'string' &&
      /timeout|timed out|aborted/i.test(candidate.cause.message))
  );
}

/**
 * Lê todas as linhas formatadas da aba de respostas do Google Forms (INV-4).
 * Utiliza exclusivamente `spreadsheets.readonly` e não expõe operações de escrita.
 */
export async function readGoogleSheetRows(
  options: ReadGoogleSheetOptions = {}
): Promise<ReadGoogleSheetResult> {
  let sheetsEnv;
  try {
    sheetsEnv = parseGoogleSheetsEnv(options.env);
  } catch {
    throw new GoogleSheetsClientError(
      'SHEETS_CONFIG_INVALID',
      'Credenciais ou ID da planilha do Google Sheets ausentes ou inválidos.'
    );
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_GOOGLE_SHEETS_TIMEOUT_MS;
  const deadline = Date.now() + timeoutMs;
  const createApi = options.createSheetsApi ?? createDefaultReadonlySheetsApi;

  const controller = new AbortController();
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(() => {
      controller.abort();
      reject(
        new GoogleSheetsClientError(
          'SHEETS_TIMEOUT',
          'Tempo esgotado ao consultar a planilha do Google Sheets.'
        )
      );
    }, timeoutMs);
  });

  const remainingTimeoutMs = () => Math.max(1, deadline - Date.now());

  try {
    const api = createApi(sheetsEnv.credentials, [GOOGLE_SHEETS_READONLY_SCOPE]);

    const readOperation = async (): Promise<ReadGoogleSheetResult> => {
      const metadataResponse = await api.spreadsheets.get(
        {
          spreadsheetId: sheetsEnv.spreadsheetId,
          fields: 'sheets.properties.title',
        },
        {
          timeout: remainingTimeoutMs(),
          signal: controller.signal,
        }
      );

      const titles = (metadataResponse.data.sheets ?? [])
        .map((sheet) => sheet.properties?.title)
        .filter((title): title is string => typeof title === 'string' && title.trim().length > 0);

      const sheetTitle = selectFormResponsesSheetTitle(titles, sheetsEnv.tabName);

      const valuesResponse = await api.spreadsheets.values.get(
        {
          spreadsheetId: sheetsEnv.spreadsheetId,
          range: formatSheetRange(sheetTitle),
          valueRenderOption: 'FORMATTED_VALUE',
          dateTimeRenderOption: 'FORMATTED_STRING',
        },
        {
          timeout: remainingTimeoutMs(),
          signal: controller.signal,
        }
      );

      const rawRows = valuesResponse.data.values ?? [];
      const rows = rawRows.map((row) =>
        Array.isArray(row) ? row.map((cell) => (cell == null ? '' : String(cell))) : []
      );

      return {
        sheetTitle,
        rows,
      };
    };

    const operationPromise = readOperation();
    operationPromise.catch(() => {});

    return await Promise.race([operationPromise, timeoutPromise]);
  } catch (error) {
    if (error instanceof GoogleSheetsClientError) {
      throw error;
    }
    if (isTimeoutOrAbortError(error)) {
      throw new GoogleSheetsClientError(
        'SHEETS_TIMEOUT',
        'Tempo esgotado ao consultar a planilha do Google Sheets.'
      );
    }
    throw new GoogleSheetsClientError(
      'SHEETS_API_ERROR',
      'Falha ao ler os dados da planilha do Google Sheets.'
    );
  } finally {
    if (timeoutHandle) {
      clearTimeout(timeoutHandle);
    }
  }
}
