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
});

export type DatabaseEnv = z.infer<typeof databaseEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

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
