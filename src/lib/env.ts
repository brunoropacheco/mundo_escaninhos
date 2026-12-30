import { z } from 'zod';

const databaseEnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .trim()
    .min(1, 'DATABASE_URL é obrigatória')
    .refine(
      (value) => value.startsWith('postgres://') || value.startsWith('postgresql://'),
      'DATABASE_URL deve usar o protocolo postgres:// ou postgresql://'
    ),
});

const serverEnvSchema = databaseEnvSchema.extend({
  AUTH_SECRET: z.string().trim().min(1, 'AUTH_SECRET é obrigatória'),
  AUTH_URL: z.string().trim().url('AUTH_URL deve ser uma URL válida').optional(),
  AUTH_TRUST_HOST: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value !== 'false'),
  AUTH_GOOGLE_ID: z.string().trim().min(1, 'AUTH_GOOGLE_ID é obrigatória'),
  AUTH_GOOGLE_SECRET: z.string().trim().min(1, 'AUTH_GOOGLE_SECRET é obrigatória'),
  AUTHORIZED_MANAGER_EMAILS: z.string().optional().default(''),
  GOOGLE_SHEETS_SPREADSHEET_ID: z.string().optional(),
  GOOGLE_SERVICE_ACCOUNT_JSON: z.string().optional(),
  GOOGLE_SHEETS_TAB_NAME: z.string().optional(),
});

const googleServiceAccountSchema = z.object({
  client_email: z.string().trim().email('client_email da Service Account inválido'),
  private_key: z
    .string()
    .trim()
    .min(1, 'private_key da Service Account é obrigatória')
    .transform((value) => value.replace(/\\n/g, '\n'))
    .refine(
      (value) => value.includes('-----BEGIN') && value.includes('-----END'),
      'private_key da Service Account deve estar em formato PEM válido'
    ),
});

const googleSheetsEnvSchema = z.object({
  GOOGLE_SHEETS_SPREADSHEET_ID: z
    .string()
    .trim()
    .min(1, 'GOOGLE_SHEETS_SPREADSHEET_ID é obrigatória'),
  GOOGLE_SERVICE_ACCOUNT_JSON: z
    .string()
    .trim()
    .min(1, 'GOOGLE_SERVICE_ACCOUNT_JSON é obrigatória'),
  GOOGLE_SHEETS_TAB_NAME: z
    .string()
    .optional()
    .transform((value) => {
      const trimmed = value?.trim();
      return trimmed ? trimmed : undefined;
    }),
});

export type DatabaseEnv = z.infer<typeof databaseEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type GoogleServiceAccountCredentials = z.infer<typeof googleServiceAccountSchema>;

export interface GoogleSheetsEnv {
  spreadsheetId: string;
  credentials: GoogleServiceAccountCredentials;
  tabName?: string;
}

export function parseDatabaseEnv(
  source: Record<string, string | undefined> = process.env
): DatabaseEnv {
  return databaseEnvSchema.parse(source);
}

export function parseServerEnv(
  source: Record<string, string | undefined> = process.env
): ServerEnv {
  return serverEnvSchema.parse(source);
}

export function parseGoogleSheetsEnv(
  source: Record<string, string | undefined> = process.env
): GoogleSheetsEnv {
  const parsedEnv = googleSheetsEnvSchema.parse(source);

  let rawCredentials: unknown;
  try {
    rawCredentials = JSON.parse(parsedEnv.GOOGLE_SERVICE_ACCOUNT_JSON);
  } catch {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON deve ser um JSON válido.');
  }

  const credentials = googleServiceAccountSchema.parse(rawCredentials);

  return {
    spreadsheetId: parsedEnv.GOOGLE_SHEETS_SPREADSHEET_ID,
    credentials,
    tabName: parsedEnv.GOOGLE_SHEETS_TAB_NAME,
  };
}

let cachedServerEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (!cachedServerEnv) {
    cachedServerEnv = parseServerEnv(process.env);
  }
  return cachedServerEnv;
}

export function resetEnvCache(): void {
  cachedServerEnv = null;
}
