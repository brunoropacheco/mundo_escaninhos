import { describe, expect, it, vi } from 'vitest';
import {
  formatSheetRange,
  GOOGLE_SHEETS_READONLY_SCOPE,
  GoogleSheetsClientError,
  readGoogleSheetRows,
  selectFormResponsesSheetTitle,
  type ReadonlySheetsApi,
} from '@/integrations/google-sheets/client';
import { parseGoogleSheetsEnv } from '@/lib/env';
import { resolveDesiredSector, resolveSchoolUnitAlias } from '@/modules/sheets-sync/aliases';
import { OFFICIAL_FORM_2027_HEADERS, parseHeaderRow } from '@/modules/sheets-sync/headers';
import {
  buildSourceRowKey,
  isBlankSheetRow,
  normalizeHeightLabel,
  normalizePhoneDigits,
  parseFormTimestampSp,
  parseTermsAccepted,
  resolveGuardianWhatsapp,
  resolveStudentWhatsapp,
} from '@/modules/sheets-sync/normalizers';

describe('Env Google Sheets e cliente somente leitura (E01-REQ-10, INV-4)', () => {
  const validServiceAccountJson = JSON.stringify({
    client_email: 'leitor-escaninhos@projeto-teste.iam.gserviceaccount.com',
    private_key: '-----BEGIN PRIVATE KEY-----\\nABC123\\n-----END PRIVATE KEY-----\\n',
  });

  it('valida env do Google Sheets com Zod, normaliza \\n na private_key e aceita GOOGLE_SHEETS_TAB_NAME opcional', () => {
    const parsed = parseGoogleSheetsEnv({
      GOOGLE_SHEETS_SPREADSHEET_ID: '  1AbCdEfGhIjKlMnOpQrStUvWxYz  ',
      GOOGLE_SERVICE_ACCOUNT_JSON: validServiceAccountJson,
      GOOGLE_SHEETS_TAB_NAME: '  Respostas ao formulário 1  ',
    });

    expect(parsed.spreadsheetId).toBe('1AbCdEfGhIjKlMnOpQrStUvWxYz');
    expect(parsed.credentials.client_email).toBe(
      'leitor-escaninhos@projeto-teste.iam.gserviceaccount.com'
    );
    expect(parsed.credentials.private_key).toBe(
      '-----BEGIN PRIVATE KEY-----\nABC123\n-----END PRIVATE KEY-----\n'
    );
    expect(parsed.tabName).toBe('Respostas ao formulário 1');

    const withoutTab = parseGoogleSheetsEnv({
      GOOGLE_SHEETS_SPREADSHEET_ID: 'sheet-id-123',
      GOOGLE_SERVICE_ACCOUNT_JSON: validServiceAccountJson,
      GOOGLE_SHEETS_TAB_NAME: '   ',
    });
    expect(withoutTab.tabName).toBeUndefined();

    expect(() =>
      parseGoogleSheetsEnv({
        GOOGLE_SHEETS_SPREADSHEET_ID: '',
        GOOGLE_SERVICE_ACCOUNT_JSON: validServiceAccountJson,
      })
    ).toThrow();

    expect(() =>
      parseGoogleSheetsEnv({
        GOOGLE_SHEETS_SPREADSHEET_ID: 'sheet-id-123',
        GOOGLE_SERVICE_ACCOUNT_JSON: '{invalid-json',
      })
    ).toThrow(/JSON válido/i);

    expect(() =>
      parseGoogleSheetsEnv({
        GOOGLE_SHEETS_SPREADSHEET_ID: 'sheet-id-123',
        GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({ client_email: 'not-email', private_key: '' }),
      })
    ).toThrow();

    // private_key sem marcadores PEM deve ser rejeitada antecipadamente (SHEETS_CONFIG_INVALID)
    expect(() =>
      parseGoogleSheetsEnv({
        GOOGLE_SHEETS_SPREADSHEET_ID: 'sheet-id-123',
        GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({
          client_email: 'leitor@projeto.iam.gserviceaccount.com',
          private_key: 'not-a-valid-pem-key',
        }),
      })
    ).toThrow(/PEM/i);
  });

  it('seleciona automaticamente a aba de respostas do Forms e respeita GOOGLE_SHEETS_TAB_NAME', () => {
    expect(
      selectFormResponsesSheetTitle(['Página1', 'Respostas ao formulário 1'])
    ).toBe('Respostas ao formulário 1');

    expect(selectFormResponsesSheetTitle(['Sheet1', 'Form Responses 1'])).toBe('Form Responses 1');

    expect(selectFormResponsesSheetTitle(['Cadastros 2027', 'Arquivo'])).toBe('Cadastros 2027');

    expect(
      selectFormResponsesSheetTitle(
        ['Página1', 'Respostas ao formulário 1', 'Respostas 2027 Oficial'],
        'Respostas 2027 Oficial'
      )
    ).toBe('Respostas 2027 Oficial');

    expect(() =>
      selectFormResponsesSheetTitle(['Página1', 'Respostas ao formulário 1'], 'Aba Inexistente')
    ).toThrow(GoogleSheetsClientError);

    expect(() => selectFormResponsesSheetTitle([])).toThrow(GoogleSheetsClientError);
    expect(formatSheetRange("Respostas '2027'")).toBe("'Respostas ''2027'''");
  });

  it('lê linhas exclusivamente com escopo spreadsheets.readonly e FORMATTED_VALUE, tratando timeout e config inválida', async () => {
    const capturedScopes: string[][] = [];
    const getValuesMock = vi.fn().mockResolvedValue({
      data: {
        values: [
          ['Carimbo de data/hora', 'Colégio'],
          ['15/01/2027 09:14:22', 'Colégio Santo Antônio'],
        ],
      },
    });
    const getMetadataMock = vi.fn().mockResolvedValue({
      data: {
        sheets: [
          { properties: { title: 'Página1' } },
          { properties: { title: 'Respostas ao formulário 1' } },
        ],
      },
    });

    const result = await readGoogleSheetRows({
      env: {
        GOOGLE_SHEETS_SPREADSHEET_ID: 'spreadsheet-2027',
        GOOGLE_SERVICE_ACCOUNT_JSON: validServiceAccountJson,
      },
      createSheetsApi: (_creds, scopes): ReadonlySheetsApi => {
        capturedScopes.push([...scopes]);
        return {
          spreadsheets: {
            get: getMetadataMock,
            values: {
              get: getValuesMock,
            },
          },
        };
      },
    });

    expect(capturedScopes).toEqual([[GOOGLE_SHEETS_READONLY_SCOPE]]);
    expect(GOOGLE_SHEETS_READONLY_SCOPE).toBe(
      'https://www.googleapis.com/auth/spreadsheets.readonly'
    );
    expect(getValuesMock).toHaveBeenCalledWith(
      expect.objectContaining({
        spreadsheetId: 'spreadsheet-2027',
        range: "'Respostas ao formulário 1'",
        valueRenderOption: 'FORMATTED_VALUE',
        dateTimeRenderOption: 'FORMATTED_STRING',
      }),
      expect.objectContaining({ timeout: expect.any(Number) })
    );
    expect(result).toEqual({
      sheetTitle: 'Respostas ao formulário 1',
      rows: [
        ['Carimbo de data/hora', 'Colégio'],
        ['15/01/2027 09:14:22', 'Colégio Santo Antônio'],
      ],
    });

    // Timeout seguro com rejeição assíncrona após abort (não gera unhandledRejection)
    const unhandledErrors: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandledErrors.push(reason);
    process.on('unhandledRejection', onUnhandled);
    try {
      await expect(
        readGoogleSheetRows({
          env: {
            GOOGLE_SHEETS_SPREADSHEET_ID: 'spreadsheet-2027',
            GOOGLE_SERVICE_ACCOUNT_JSON: validServiceAccountJson,
          },
          timeoutMs: 25,
          createSheetsApi: (): ReadonlySheetsApi => ({
            spreadsheets: {
              get: (_params, opts) =>
                new Promise((_resolve, reject) => {
                  opts?.signal?.addEventListener('abort', () => {
                    setTimeout(() => reject(new Error('aborted after race')), 5);
                  });
                }),
              values: { get: vi.fn() },
            },
          }),
        })
      ).rejects.toMatchObject({ code: 'SHEETS_TIMEOUT' });

      await new Promise((resolve) => setTimeout(resolve, 25));
      expect(unhandledErrors).toHaveLength(0);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }

    // error.cause.code ETIMEDOUT / UND_ERR_CONNECT_TIMEOUT -> SHEETS_TIMEOUT
    for (const causeCode of ['ETIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT']) {
      await expect(
        readGoogleSheetRows({
          env: {
            GOOGLE_SHEETS_SPREADSHEET_ID: 'spreadsheet-2027',
            GOOGLE_SERVICE_ACCOUNT_JSON: validServiceAccountJson,
          },
          createSheetsApi: (): ReadonlySheetsApi => ({
            spreadsheets: {
              get: () =>
                Promise.reject(
                  Object.assign(new Error('fetch failed'), { cause: { code: causeCode } })
                ),
              values: { get: vi.fn() },
            },
          }),
        })
      ).rejects.toMatchObject({ code: 'SHEETS_TIMEOUT' });
    }

    // Erro genérico da API ou na factory -> SHEETS_API_ERROR sem vazar detalhes brutos
    let apiErr: unknown;
    try {
      await readGoogleSheetRows({
        env: {
          GOOGLE_SHEETS_SPREADSHEET_ID: 'spreadsheet-2027',
          GOOGLE_SERVICE_ACCOUNT_JSON: validServiceAccountJson,
        },
        createSheetsApi: () => {
          throw new Error('raw-secret-token-leak');
        },
      });
    } catch (error) {
      apiErr = error;
    }
    expect(apiErr).toBeInstanceOf(GoogleSheetsClientError);
    expect((apiErr as GoogleSheetsClientError).code).toBe('SHEETS_API_ERROR');
    expect((apiErr as GoogleSheetsClientError).message).not.toContain('raw-secret-token-leak');

    // Credenciais ausentes ou PEM inválido -> SHEETS_CONFIG_INVALID sem expor segredo
    await expect(
      readGoogleSheetRows({
        env: {},
      })
    ).rejects.toMatchObject({ code: 'SHEETS_CONFIG_INVALID' });

    await expect(
      readGoogleSheetRows({
        env: {
          GOOGLE_SHEETS_SPREADSHEET_ID: 'spreadsheet-2027',
          GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({
            client_email: 'leitor@projeto.iam.gserviceaccount.com',
            private_key: 'arbitrary-non-pem',
          }),
        },
      })
    ).rejects.toMatchObject({ code: 'SHEETS_CONFIG_INVALID' });
  });
});

describe('Cabeçalhos 2027, normalizadores e aliases das 7 unidades (E01-REQ-11, E01-REQ-14)', () => {
  it('valida as 21 colunas oficiais de gerar-formulario-2027.gs e rejeita cabeçalhos ausentes, renomeados ou duplicados', () => {
    expect(OFFICIAL_FORM_2027_HEADERS).toHaveLength(21);

    const valid = parseHeaderRow(OFFICIAL_FORM_2027_HEADERS);
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.columnIndex.timestamp).toBe(0);
      expect(valid.columnIndex.institution).toBe(1);
      expect(valid.columnIndex.termsAccepted).toBe(20);
    }

    // Aceita cabeçalho Timestamp (en-US) e colunas reordenadas
    const reordered = [...OFFICIAL_FORM_2027_HEADERS];
    reordered[0] = 'Timestamp';
    const reversed = [...reordered].reverse();
    const reorderedResult = parseHeaderRow(reversed);
    expect(reorderedResult.ok).toBe(true);
    if (reorderedResult.ok) {
      expect(reorderedResult.columnIndex.timestamp).toBe(20);
      expect(reorderedResult.columnIndex.termsAccepted).toBe(0);
    }

    // Rejeita cabeçalho obrigatório renomeado/ausente
    const renamed = [...OFFICIAL_FORM_2027_HEADERS];
    renamed[1] = 'Escola';
    const renamedResult = parseHeaderRow(renamed);
    expect(renamedResult.ok).toBe(false);
    if (!renamedResult.ok) {
      expect(renamedResult.missingHeaders).toEqual(['institution']);
    }

    // Rejeita cabeçalho duplicado
    const duplicated = [...OFFICIAL_FORM_2027_HEADERS, 'Colégio'];
    const duplicatedResult = parseHeaderRow(duplicated);
    expect(duplicatedResult.ok).toBe(false);
    if (!duplicatedResult.ok) {
      expect(duplicatedResult.duplicateHeaders).toEqual(['institution']);
    }
  });

  it('normaliza timestamp em America/Sao_Paulo, telefones (>= 11), WhatsApp, altura m,cc, termo e source_row_key', () => {
    // 15/01/2027 09:14:22 em America/Sao_Paulo (UTC-3) => 12:14:22Z
    const parsedTs = parseFormTimestampSp('15/01/2027 09:14:22');
    expect(parsedTs?.toISOString()).toBe('2027-01-15T12:14:22.000Z');
    expect(parseFormTimestampSp('15/01/2027 02:15:00 PM')?.toISOString()).toBe(
      '2027-01-15T17:15:00.000Z'
    );
    expect(parseFormTimestampSp('15/01/2027 12:30:00 AM')?.toISOString()).toBe(
      '2027-01-15T03:30:00.000Z'
    );
    expect(parseFormTimestampSp('30/02/2027 10:00:00')).toBeNull();
    expect(parseFormTimestampSp('2027-02-30T10:00:00Z')).toBeNull();
    expect(parseFormTimestampSp('')).toBeNull();

    expect(normalizePhoneDigits('(31) 99999-9999')).toBe('31999999999');
    expect(normalizePhoneDigits('+55 (31) 97178-9900')).toBe('5531971789900');
    expect(normalizePhoneDigits('31 3333-4444')).toBeNull(); // 10 dígitos (< 11)
    expect(normalizePhoneDigits('3199999111131999992222')).toBeNull(); // > 15 dígitos

    expect(
      resolveGuardianWhatsapp(
        '31999991111',
        'Mesmo número do celular do responsável',
        ''
      )
    ).toBe('31999991111');
    expect(
      resolveGuardianWhatsapp(
        '31999991111',
        'Outro número (informar abaixo)',
        '(31) 98888-2222'
      )
    ).toBe('31988882222');

    expect(
      resolveStudentWhatsapp(
        '31988882222',
        '31999991111',
        'Mesmo número do responsável',
        ''
      )
    ).toBe('31988882222');
    expect(
      resolveStudentWhatsapp(
        '31988882222',
        '31999991111',
        'Possui WhatsApp próprio (informar abaixo)',
        '(31) 97777-3333'
      )
    ).toBe('31977773333');

    expect(normalizeHeightLabel('1,55')).toBe('1,55');
    expect(normalizeHeightLabel('1.62m')).toBe('1,62');
    expect(normalizeHeightLabel('1,5')).toBe('1,50');
    expect(normalizeHeightLabel('148')).toBe('1,48');
    expect(normalizeHeightLabel('155cm')).toBe('1,55');
    expect(normalizeHeightLabel('95cm')).toBe('0,95');
    expect(normalizeHeightLabel('')).toBeNull();

    expect(
      parseTermsAccepted(
        'Estou ciente das normas para instalação do escaninho e autorizo que seja concedido ao meu(minha) filho(a) informado(a) acima a utilização do escaninho escolar.'
      )
    ).toBe(true);
    expect(parseTermsAccepted('Não autorizo')).toBe(false);
    expect(parseTermsAccepted('Nao estou ciente')).toBe(false);
    expect(parseTermsAccepted('')).toBe(false);

    expect(buildSourceRowKey(2027, ' 15/01/2027\u00A0  09:14:22 ', 2)).toBe(
      '2027:15/01/2027 09:14:22:row-2'
    );
    expect(isBlankSheetRow(['', '  ', '\u00A0'])).toBe(true);
    expect(isBlankSheetRow(['', 'Colégio Santo Antônio'])).toBe(false);
  });

  it('resolve aliases das 7 unidades (incluindo Unidade Única, Buritis e SESI ESNASP) e setores conhecidos/desconhecidos', () => {
    // 1. Santo Antônio com as 2 colunas de Unidade vazias
    const csa = resolveSchoolUnitAlias({
      rawInstitution: 'Colégio Santo Antônio',
      rawUnitBatista: '',
      rawUnitSesi: '',
    });
    expect(csa).toEqual({
      schoolUnitSlug: 'colegio-santo-antonio-unidade-unica',
      institutionKey: 'santo-antonio',
      rawUnitName: 'Unidade Única',
      sectorColumnKey: 'sectorSantoAntonio',
    });

    // 2. Batista Floresta
    expect(
      resolveSchoolUnitAlias({
        rawInstitution: 'Colégio Batista Mineiro',
        rawUnitBatista: 'Unidade Floresta',
        rawUnitSesi: '',
      })?.schoolUnitSlug
    ).toBe('colegio-batista-mineiro-unidade-floresta');

    // 3. Batista Castelo
    expect(
      resolveSchoolUnitAlias({
        rawInstitution: 'Colégio Batista Mineiro',
        rawUnitBatista: 'Unidade Castelo',
        rawUnitSesi: '',
      })?.schoolUnitSlug
    ).toBe('colegio-batista-mineiro-unidade-castelo');

    // 4. Batista Buritis (pending_setup)
    const buritis = resolveSchoolUnitAlias({
      rawInstitution: 'Colégio Batista Mineiro',
      rawUnitBatista: 'Unidade Buritis',
      rawUnitSesi: '',
    });
    expect(buritis).toEqual({
      schoolUnitSlug: 'colegio-batista-mineiro-unidade-buritis',
      institutionKey: 'batista',
      rawUnitName: 'Unidade Buritis',
      sectorColumnKey: null,
    });

    // 5. Batista Nova Lima Belvedere (com variações de barra e hífen)
    expect(
      resolveSchoolUnitAlias({
        rawInstitution: 'Batista Mineiro',
        rawUnitBatista: 'Nova Lima/Belvedere',
        rawUnitSesi: '',
      })?.schoolUnitSlug
    ).toBe('colegio-batista-mineiro-unidade-nova-lima-belvedere');
    expect(
      resolveSchoolUnitAlias({
        rawInstitution: 'Colégio Batista Mineiro',
        rawUnitBatista: 'Unidade Nova Lima - Belvedere',
        rawUnitSesi: '',
      })?.schoolUnitSlug
    ).toBe('colegio-batista-mineiro-unidade-nova-lima-belvedere');

    // 6. SESI ESNASP (incluindo variação sem espaço em torno da barra)
    expect(
      resolveSchoolUnitAlias({
        rawInstitution: 'SESI',
        rawUnitBatista: '',
        rawUnitSesi: 'Unidade São Paulo/ESNASP',
      })
    ).toEqual({
      schoolUnitSlug: 'sesi-unidade-sao-paulo-esnasp',
      institutionKey: 'sesi',
      rawUnitName: 'Unidade São Paulo/ESNASP',
      sectorColumnKey: null,
    });

    // 7. SESI São João Batista
    expect(
      resolveSchoolUnitAlias({
        rawInstitution: 'SESI',
        rawUnitBatista: '',
        rawUnitSesi: 'Unidade São João Batista',
      })?.schoolUnitSlug
    ).toBe('sesi-unidade-sao-joao-batista');

    // Combinações inválidas ou contraditórias retornam null
    expect(
      resolveSchoolUnitAlias({
        rawInstitution: 'Colégio Santo Antônio',
        rawUnitBatista: 'Unidade Única',
        rawUnitSesi: 'Unidade São João Batista',
      })
    ).toBeNull();
    expect(
      resolveSchoolUnitAlias({
        rawInstitution: 'Colégio Desconhecido',
        rawUnitBatista: '',
        rawUnitSesi: '',
      })
    ).toBeNull();
    expect(
      resolveSchoolUnitAlias({
        rawInstitution: 'Colégio Batista Mineiro',
        rawUnitBatista: 'Unidade Savassi',
        rawUnitSesi: '',
      })
    ).toBeNull();
    expect(
      resolveSchoolUnitAlias({
        rawInstitution: 'SESI',
        rawUnitBatista: '',
        rawUnitSesi: '',
      })
    ).toBeNull();

    // Setores: ESNASP (Setor Único automático), Buritis (null), setor conhecido com variação ordinal e setor desconhecido
    expect(
      resolveDesiredSector('', [{ id: 'sec-esnasp', name: 'Setor Único' }])
    ).toEqual({
      desiredSectorId: 'sec-esnasp',
      desiredSectorName: 'Setor Único',
    });

    expect(resolveDesiredSector('', [])).toEqual({
      desiredSectorId: null,
      desiredSectorName: null,
    });

    expect(
      resolveDesiredSector('1° piso', [
        { id: 'sec-1', name: '1º piso' },
        { id: 'sec-2', name: '2º piso' },
      ])
    ).toEqual({
      desiredSectorId: 'sec-1',
      desiredSectorName: '1º piso',
    });

    expect(
      resolveDesiredSector('Prédio 9', [{ id: 'sec-p2', name: 'Prédio 2' }])
    ).toEqual({
      desiredSectorId: null,
      desiredSectorName: 'Prédio 9',
    });
  });
});
