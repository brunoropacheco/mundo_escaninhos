import { describe, expect, it } from 'vitest';
import { parseDatabaseEnv, parseServerEnv } from '@/lib/env';
import { formatDateTimeSp, formatPriceRefBrl, formatTimeSp } from '@/lib/format';
import { createLogger, extractSafeErrorCode, sanitizeLogPayload } from '@/lib/logger';

describe('Logger estruturado anti-PII, env Zod e formatadores (E01-REQ-09, INV-2)', () => {
  it('descarta PII e padlockPin, redata padrões embutidos/numéricos e preserva counts legítimos (E01-REQ-09)', () => {
    const emitted: string[] = [];
    const testLogger = createLogger((line) => emitted.push(line));

    testLogger.info({
      action: 'student.sync.row',
      email: 'mae@exemplo.com',
      phone: '(31) 99999-8888',
      fullName: 'João Pedro Silva',
      padlockPin: '4829',
      guardianName: 'Carla Silva',
      rawRow: ['Colégio Santo Antônio', 'João Pedro'],
      entityIds: {
        schoolUnitId: '11111111-1111-1111-1111-111111111111',
        lockerId: '22222222-2222-2222-2222-222222222222',
        lockerNumber: 42,
        email: 'vazamento@exemplo.com',
        padlockPin: '4829',
        refCode: '4829',
        refNumericCode: 4829,
        refNumericContact: 31999998888,
        refContact: 'contato oculto@exemplo.com informado',
        refNumber: 'tel (31) 97178-9900 cadastrado',
        refEmbeddedCode: 'cadeado 7314 liberado',
      },
      durationMs: 42.7,
      counts: {
        imported: 12,
        rowsImported: 12,
        unmatchedCount: 1,
        phone: 31999998888,
      },
      errorCode: 'PARTIAL_MATCH',
    });

    expect(emitted).toHaveLength(1);
    const rawJson = emitted[0];
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;

    expect(Object.keys(parsed).sort()).toEqual([
      'action',
      'counts',
      'durationMs',
      'entityIds',
      'errorCode',
      'level',
      'ts',
    ]);

    expect(parsed.action).toBe('student.sync.row');
    expect(parsed.level).toBe('info');
    expect(parsed.durationMs).toBe(43);
    expect(parsed.counts).toEqual({ imported: 12, rowsImported: 12, unmatchedCount: 1 });
    expect(parsed.errorCode).toBe('PARTIAL_MATCH');
    expect(parsed.entityIds).toEqual({
      schoolUnitId: '11111111-1111-1111-1111-111111111111',
      lockerId: '22222222-2222-2222-2222-222222222222',
      lockerNumber: 42,
      refCode: '[REDACTED]',
      refNumericCode: '[REDACTED]',
      refNumericContact: '[REDACTED]',
      refContact: 'contato [REDACTED] informado',
      refNumber: 'tel [REDACTED] cadastrado',
      refEmbeddedCode: 'cadeado [REDACTED] liberado',
    });

    // Garante que nenhuma PII ou PIN apareça em qualquer lugar do JSON serializado
    expect(rawJson).not.toContain('mae@exemplo.com');
    expect(rawJson).not.toContain('vazamento@exemplo.com');
    expect(rawJson).not.toContain('oculto@exemplo.com');
    expect(rawJson).not.toContain('99999-8888');
    expect(rawJson).not.toContain('97178-9900');
    expect(rawJson).not.toContain('31999998888');
    expect(rawJson).not.toContain('João Pedro');
    expect(rawJson).not.toContain('Carla Silva');
    expect(rawJson).not.toContain('4829');
    expect(rawJson).not.toContain('7314');
  });

  it('redata errorCode se contiver e-mail, telefone ou PIN isolado ou embutido e extrai códigos PG seguros', () => {
    const emailEntry = sanitizeLogPayload({
      action: 'auth.error',
      errorCode: 'usuario@dominio.com',
    });
    expect(emailEntry.errorCode).toBe('REDACTED');

    const embeddedEntry = sanitizeLogPayload({
      action: 'auth.error',
      errorCode: 'ERR_user_a@b.com_pin_4829',
    });
    expect(embeddedEntry.errorCode).not.toContain('a@b.com');
    expect(embeddedEntry.errorCode).not.toContain('4829');

    expect(extractSafeErrorCode({ code: '23505' }, 'FALLBACK')).toBe('23505');
    expect(extractSafeErrorCode({ cause: { code: '23P01' }, name: 'DrizzleQueryError' }, 'FALLBACK')).toBe(
      '23P01'
    );
    expect(extractSafeErrorCode(new TypeError('boom'), 'FALLBACK')).toBe('TypeError');
    expect(extractSafeErrorCode(null, 'FALLBACK')).toBe('FALLBACK');
  });

  it('formata valores de referência em BRL e datas em America/Sao_Paulo', () => {
    expect(formatPriceRefBrl(13000)).toBe('R$ 130,00');
    expect(formatPriceRefBrl(15000)).toBe('R$ 150,00');
    expect(formatPriceRefBrl(16000)).toBe('R$ 160,00');
    expect(formatPriceRefBrl(18000)).toBe('R$ 180,00');
    expect(formatPriceRefBrl(22000)).toBe('R$ 220,00');
    expect(() => formatPriceRefBrl(150.5)).toThrow(RangeError);
    expect(() => formatPriceRefBrl(-100)).toThrow(RangeError);

    // 2027-01-15T12:14:00Z => 09:14 em America/Sao_Paulo (UTC-3)
    const utcDate = new Date('2027-01-15T12:14:00.000Z');
    expect(formatTimeSp(utcDate)).toBe('09:14');
    expect(formatDateTimeSp(utcDate)).toBe('15/01/2027 09:14');
  });

  it('valida variáveis de ambiente com Zod', () => {
    expect(() => parseDatabaseEnv({ DATABASE_URL: '' })).toThrow();
    expect(() => parseDatabaseEnv({ DATABASE_URL: 'mysql://localhost/db' })).toThrow();
    expect(
      parseDatabaseEnv({ DATABASE_URL: 'postgresql://user:pass@localhost:5432/escaninhos' })
    ).toEqual({
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/escaninhos',
    });

    const parsed = parseServerEnv({
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/escaninhos',
      AUTH_SECRET: 'super-secret-value',
      AUTH_URL: 'https://escaninhos.up.railway.app',
      AUTH_TRUST_HOST: 'true',
      AUTH_GOOGLE_ID: 'client-id',
      AUTH_GOOGLE_SECRET: 'client-secret',
      AUTHORIZED_MANAGER_EMAILS: 'gerente@escola.com',
    });
    expect(parsed.AUTH_TRUST_HOST).toBe(true);
    expect(parsed.AUTHORIZED_MANAGER_EMAILS).toBe('gerente@escola.com');
  });
});
