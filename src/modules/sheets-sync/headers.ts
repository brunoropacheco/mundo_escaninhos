import { normalizeMatchText } from './normalizers';

export type SheetColumnKey =
  | 'timestamp'
  | 'institution'
  | 'sectorSantoAntonio'
  | 'unitBatista'
  | 'sectorBatistaFloresta'
  | 'sectorBatistaCastelo'
  | 'sectorBatistaBelvedere'
  | 'unitSesi'
  | 'sectorSesiSjb'
  | 'studentName'
  | 'studentHeight'
  | 'grade'
  | 'shift'
  | 'guardianName'
  | 'guardianPhone'
  | 'guardianWhatsappOption'
  | 'guardianWhatsappOther'
  | 'studentWhatsappOption'
  | 'studentWhatsappNumber'
  | 'paymentMethod'
  | 'termsAccepted';

export interface SheetHeaderSpec {
  key: SheetColumnKey;
  canonicalTitle: string;
  acceptedAliases: readonly string[];
}

/**
 * Contrato oficial das 21 colunas geradas por `scripts/google-forms/gerar-formulario-2027.gs`.
 */
export const FORM_2027_HEADER_SPECS: readonly SheetHeaderSpec[] = [
  {
    key: 'timestamp',
    canonicalTitle: 'Carimbo de data/hora',
    acceptedAliases: ['Carimbo de data/hora', 'Timestamp'],
  },
  {
    key: 'institution',
    canonicalTitle: 'Colégio',
    acceptedAliases: ['Colégio'],
  },
  {
    key: 'sectorSantoAntonio',
    canonicalTitle: 'Setor desejado (Colégio Santo Antônio)',
    acceptedAliases: ['Setor desejado (Colégio Santo Antônio)'],
  },
  {
    key: 'unitBatista',
    canonicalTitle: 'Unidade (Colégio Batista Mineiro)',
    acceptedAliases: ['Unidade (Colégio Batista Mineiro)'],
  },
  {
    key: 'sectorBatistaFloresta',
    canonicalTitle: 'Setor desejado (Batista - Unidade Floresta)',
    acceptedAliases: ['Setor desejado (Batista - Unidade Floresta)'],
  },
  {
    key: 'sectorBatistaCastelo',
    canonicalTitle: 'Setor desejado (Batista - Unidade Castelo)',
    acceptedAliases: ['Setor desejado (Batista - Unidade Castelo)'],
  },
  {
    key: 'sectorBatistaBelvedere',
    canonicalTitle: 'Setor desejado (Batista - Unidade Nova Lima Belvedere)',
    acceptedAliases: ['Setor desejado (Batista - Unidade Nova Lima Belvedere)'],
  },
  {
    key: 'unitSesi',
    canonicalTitle: 'Unidade (SESI)',
    acceptedAliases: ['Unidade (SESI)'],
  },
  {
    key: 'sectorSesiSjb',
    canonicalTitle: 'Setor desejado (SESI - Unidade São João Batista)',
    acceptedAliases: ['Setor desejado (SESI - Unidade São João Batista)'],
  },
  {
    key: 'studentName',
    canonicalTitle: 'Nome do Aluno',
    acceptedAliases: ['Nome do Aluno'],
  },
  {
    key: 'studentHeight',
    canonicalTitle: 'Altura do Aluno',
    acceptedAliases: ['Altura do Aluno'],
  },
  {
    key: 'grade',
    canonicalTitle: 'Série',
    acceptedAliases: ['Série'],
  },
  {
    key: 'shift',
    canonicalTitle: 'Turno',
    acceptedAliases: ['Turno'],
  },
  {
    key: 'guardianName',
    canonicalTitle: 'Nome do Responsável',
    acceptedAliases: ['Nome do Responsável'],
  },
  {
    key: 'guardianPhone',
    canonicalTitle: 'Celular do Responsável',
    acceptedAliases: ['Celular do Responsável'],
  },
  {
    key: 'guardianWhatsappOption',
    canonicalTitle: 'WhatsApp do Responsável',
    acceptedAliases: ['WhatsApp do Responsável'],
  },
  {
    key: 'guardianWhatsappOther',
    canonicalTitle: 'Outro WhatsApp do Responsável',
    acceptedAliases: ['Outro WhatsApp do Responsável'],
  },
  {
    key: 'studentWhatsappOption',
    canonicalTitle: 'WhatsApp do Aluno',
    acceptedAliases: ['WhatsApp do Aluno'],
  },
  {
    key: 'studentWhatsappNumber',
    canonicalTitle: 'Número do WhatsApp do Aluno',
    acceptedAliases: ['Número do WhatsApp do Aluno'],
  },
  {
    key: 'paymentMethod',
    canonicalTitle: 'Forma de Pagamento',
    acceptedAliases: ['Forma de Pagamento'],
  },
  {
    key: 'termsAccepted',
    canonicalTitle: 'Termo de Ciência e Autorização',
    acceptedAliases: ['Termo de Ciência e Autorização'],
  },
] as const;

export const OFFICIAL_FORM_2027_HEADERS: readonly string[] = FORM_2027_HEADER_SPECS.map(
  (spec) => spec.canonicalTitle
);

export type HeaderColumnMap = Record<SheetColumnKey, number>;

export type HeaderValidationResult =
  | {
      ok: true;
      columnIndex: HeaderColumnMap;
    }
  | {
      ok: false;
      missingHeaders: SheetColumnKey[];
      duplicateHeaders: SheetColumnKey[];
    };

const NORMALIZED_ALIAS_TO_KEY = new Map<string, SheetColumnKey>();
for (const spec of FORM_2027_HEADER_SPECS) {
  for (const alias of spec.acceptedAliases) {
    NORMALIZED_ALIAS_TO_KEY.set(normalizeMatchText(alias), spec.key);
  }
}

/**
 * Valida a linha de cabeçalhos contra as 21 colunas oficiais de 2027 antes de qualquer escrita no banco (E01-REQ-14).
 */
export function parseHeaderRow(headerRow: readonly string[]): HeaderValidationResult {
  const found = new Map<SheetColumnKey, number>();
  const duplicates = new Set<SheetColumnKey>();

  headerRow.forEach((rawHeader, index) => {
    const normalized = normalizeMatchText(rawHeader);
    if (!normalized) {
      return;
    }
    const key = NORMALIZED_ALIAS_TO_KEY.get(normalized);
    if (!key) {
      return;
    }
    if (found.has(key)) {
      duplicates.add(key);
      return;
    }
    found.set(key, index);
  });

  const missingHeaders: SheetColumnKey[] = [];
  for (const spec of FORM_2027_HEADER_SPECS) {
    if (!found.has(spec.key)) {
      missingHeaders.push(spec.key);
    }
  }

  const duplicateHeaders = Array.from(duplicates);
  if (missingHeaders.length > 0 || duplicateHeaders.length > 0) {
    return {
      ok: false,
      missingHeaders,
      duplicateHeaders,
    };
  }

  const columnIndex = Object.fromEntries(found.entries()) as HeaderColumnMap;
  return {
    ok: true,
    columnIndex,
  };
}
