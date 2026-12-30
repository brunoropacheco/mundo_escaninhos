import type { SectorRow } from '@/db/schema';
import type { SheetColumnKey } from './headers';
import { cleanCellText, normalizeMatchText, normalizeSectorMatchText } from './normalizers';

export type InstitutionKey = 'santo-antonio' | 'batista' | 'sesi';

export interface ResolvedUnitAlias {
  schoolUnitSlug: string;
  institutionKey: InstitutionKey;
  rawUnitName: string;
  sectorColumnKey: SheetColumnKey | null;
}

const INSTITUTION_ALIASES = new Map<string, InstitutionKey>([
  ['colegio santo antonio', 'santo-antonio'],
  ['santo antonio', 'santo-antonio'],
  ['csa', 'santo-antonio'],
  ['colegio batista mineiro', 'batista'],
  ['batista mineiro', 'batista'],
  ['batista', 'batista'],
  ['cbm', 'batista'],
  ['sesi', 'sesi'],
  ['escola sesi', 'sesi'],
  ['colegio sesi', 'sesi'],
]);

const SANTO_ANTONIO_UNIT_ALIASES = new Set<string>([
  '',
  'unidade unica',
  'unica',
  'santo antonio',
]);

function normalizeUnitAliasKey(value: string): string {
  return normalizeMatchText(value)
    .replace(/\s*\/\s*/g, ' / ')
    .replace(/\s*-\s*/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim();
}

const BATISTA_UNIT_ALIASES = new Map<
  string,
  { slug: string; sectorColumnKey: SheetColumnKey | null }
>([
  [
    'unidade floresta',
    {
      slug: 'colegio-batista-mineiro-unidade-floresta',
      sectorColumnKey: 'sectorBatistaFloresta',
    },
  ],
  [
    'floresta',
    {
      slug: 'colegio-batista-mineiro-unidade-floresta',
      sectorColumnKey: 'sectorBatistaFloresta',
    },
  ],
  [
    'batista floresta',
    {
      slug: 'colegio-batista-mineiro-unidade-floresta',
      sectorColumnKey: 'sectorBatistaFloresta',
    },
  ],
  [
    'batista - unidade floresta',
    {
      slug: 'colegio-batista-mineiro-unidade-floresta',
      sectorColumnKey: 'sectorBatistaFloresta',
    },
  ],
  [
    'unidade castelo',
    {
      slug: 'colegio-batista-mineiro-unidade-castelo',
      sectorColumnKey: 'sectorBatistaCastelo',
    },
  ],
  [
    'castelo',
    {
      slug: 'colegio-batista-mineiro-unidade-castelo',
      sectorColumnKey: 'sectorBatistaCastelo',
    },
  ],
  [
    'batista castelo',
    {
      slug: 'colegio-batista-mineiro-unidade-castelo',
      sectorColumnKey: 'sectorBatistaCastelo',
    },
  ],
  [
    'batista - unidade castelo',
    {
      slug: 'colegio-batista-mineiro-unidade-castelo',
      sectorColumnKey: 'sectorBatistaCastelo',
    },
  ],
  [
    'unidade buritis',
    {
      slug: 'colegio-batista-mineiro-unidade-buritis',
      sectorColumnKey: null,
    },
  ],
  [
    'buritis',
    {
      slug: 'colegio-batista-mineiro-unidade-buritis',
      sectorColumnKey: null,
    },
  ],
  [
    'batista buritis',
    {
      slug: 'colegio-batista-mineiro-unidade-buritis',
      sectorColumnKey: null,
    },
  ],
  [
    'batista - unidade buritis',
    {
      slug: 'colegio-batista-mineiro-unidade-buritis',
      sectorColumnKey: null,
    },
  ],
  [
    'unidade nova lima belvedere',
    {
      slug: 'colegio-batista-mineiro-unidade-nova-lima-belvedere',
      sectorColumnKey: 'sectorBatistaBelvedere',
    },
  ],
  [
    'unidade nova lima / belvedere',
    {
      slug: 'colegio-batista-mineiro-unidade-nova-lima-belvedere',
      sectorColumnKey: 'sectorBatistaBelvedere',
    },
  ],
  [
    'unidade nova lima - belvedere',
    {
      slug: 'colegio-batista-mineiro-unidade-nova-lima-belvedere',
      sectorColumnKey: 'sectorBatistaBelvedere',
    },
  ],
  [
    'nova lima belvedere',
    {
      slug: 'colegio-batista-mineiro-unidade-nova-lima-belvedere',
      sectorColumnKey: 'sectorBatistaBelvedere',
    },
  ],
  [
    'nova lima / belvedere',
    {
      slug: 'colegio-batista-mineiro-unidade-nova-lima-belvedere',
      sectorColumnKey: 'sectorBatistaBelvedere',
    },
  ],
  [
    'nova lima - belvedere',
    {
      slug: 'colegio-batista-mineiro-unidade-nova-lima-belvedere',
      sectorColumnKey: 'sectorBatistaBelvedere',
    },
  ],
  [
    'unidade belvedere',
    {
      slug: 'colegio-batista-mineiro-unidade-nova-lima-belvedere',
      sectorColumnKey: 'sectorBatistaBelvedere',
    },
  ],
  [
    'belvedere',
    {
      slug: 'colegio-batista-mineiro-unidade-nova-lima-belvedere',
      sectorColumnKey: 'sectorBatistaBelvedere',
    },
  ],
  [
    'nova lima',
    {
      slug: 'colegio-batista-mineiro-unidade-nova-lima-belvedere',
      sectorColumnKey: 'sectorBatistaBelvedere',
    },
  ],
]);

const SESI_UNIT_ALIASES = new Map<
  string,
  { slug: string; sectorColumnKey: SheetColumnKey | null }
>([
  [
    'unidade sao paulo / esnasp',
    {
      slug: 'sesi-unidade-sao-paulo-esnasp',
      sectorColumnKey: null,
    },
  ],
  [
    'unidade sao paulo - esnasp',
    {
      slug: 'sesi-unidade-sao-paulo-esnasp',
      sectorColumnKey: null,
    },
  ],
  [
    'sao paulo / esnasp',
    {
      slug: 'sesi-unidade-sao-paulo-esnasp',
      sectorColumnKey: null,
    },
  ],
  [
    'sao paulo - esnasp',
    {
      slug: 'sesi-unidade-sao-paulo-esnasp',
      sectorColumnKey: null,
    },
  ],
  [
    'unidade esnasp',
    {
      slug: 'sesi-unidade-sao-paulo-esnasp',
      sectorColumnKey: null,
    },
  ],
  [
    'esnasp',
    {
      slug: 'sesi-unidade-sao-paulo-esnasp',
      sectorColumnKey: null,
    },
  ],
  [
    'unidade sao paulo',
    {
      slug: 'sesi-unidade-sao-paulo-esnasp',
      sectorColumnKey: null,
    },
  ],
  [
    'sao paulo',
    {
      slug: 'sesi-unidade-sao-paulo-esnasp',
      sectorColumnKey: null,
    },
  ],
  [
    'unidade sao joao batista',
    {
      slug: 'sesi-unidade-sao-joao-batista',
      sectorColumnKey: 'sectorSesiSjb',
    },
  ],
  [
    'sao joao batista',
    {
      slug: 'sesi-unidade-sao-joao-batista',
      sectorColumnKey: 'sectorSesiSjb',
    },
  ],
  [
    'unidade sjb',
    {
      slug: 'sesi-unidade-sao-joao-batista',
      sectorColumnKey: 'sectorSesiSjb',
    },
  ],
  [
    'sjb',
    {
      slug: 'sesi-unidade-sao-joao-batista',
      sectorColumnKey: 'sectorSesiSjb',
    },
  ],
]);

/**
 * Resolve `Colégio + Unidade` das 7 unidades oficiais de 2027 (incluindo Unidade Única e Unidade Buritis).
 * Retorna `null` quando a combinação não é reconhecida (contabilizada em `unmatchedCount`, E01-REQ-13).
 */
export function resolveSchoolUnitAlias(input: {
  rawInstitution: string;
  rawUnitBatista: string;
  rawUnitSesi: string;
}): ResolvedUnitAlias | null {
  const normalizedInstitution = normalizeUnitAliasKey(input.rawInstitution);
  if (!normalizedInstitution) {
    return null;
  }

  const institutionKey = INSTITUTION_ALIASES.get(normalizedInstitution);
  if (!institutionKey) {
    return null;
  }

  if (institutionKey === 'santo-antonio') {
    const batistaText = cleanCellText(input.rawUnitBatista);
    const sesiText = cleanCellText(input.rawUnitSesi);

    if (batistaText && !SANTO_ANTONIO_UNIT_ALIASES.has(normalizeUnitAliasKey(batistaText))) {
      return null;
    }
    if (sesiText && !SANTO_ANTONIO_UNIT_ALIASES.has(normalizeUnitAliasKey(sesiText))) {
      return null;
    }

    const providedUnit = batistaText || sesiText;

    return {
      schoolUnitSlug: 'colegio-santo-antonio-unidade-unica',
      institutionKey: 'santo-antonio',
      rawUnitName: providedUnit || 'Unidade Única',
      sectorColumnKey: 'sectorSantoAntonio',
    };
  }

  if (institutionKey === 'batista') {
    const rawUnit = cleanCellText(input.rawUnitBatista);
    if (!rawUnit) {
      return null;
    }
    const match = BATISTA_UNIT_ALIASES.get(normalizeUnitAliasKey(rawUnit));
    if (!match) {
      return null;
    }
    return {
      schoolUnitSlug: match.slug,
      institutionKey: 'batista',
      rawUnitName: rawUnit,
      sectorColumnKey: match.sectorColumnKey,
    };
  }

  // SESI
  const rawUnit = cleanCellText(input.rawUnitSesi);
  if (!rawUnit) {
    return null;
  }
  const match = SESI_UNIT_ALIASES.get(normalizeUnitAliasKey(rawUnit));
  if (!match) {
    return null;
  }
  return {
    schoolUnitSlug: match.slug,
    institutionKey: 'sesi',
    rawUnitName: rawUnit,
    sectorColumnKey: match.sectorColumnKey,
  };
}

export interface ResolvedSectorResult {
  desiredSectorId: string | null;
  desiredSectorName: string | null;
}

/**
 * Resolve o setor desejado para a unidade escolar:
 * - Se houver texto na coluna de setor da unidade e corresponder a um setor cadastrado -> retorna id + nome oficial.
 * - Se houver texto na coluna de setor da unidade e NÃO corresponder -> grava desiredSectorName textual com desiredSectorId = null (E01-REQ-11).
 * - Se não houver texto e a unidade possuir exatamente 1 setor chamado "Setor Único" (ex.: SESI ESNASP) -> mapeia para Setor Único.
 * - Caso contrário (ex.: Unidade Buritis com 0 setores) -> { desiredSectorId: null, desiredSectorName: null }.
 */
export function resolveDesiredSector(
  rawSectorText: string | null | undefined,
  unitSectors: readonly Pick<SectorRow, 'id' | 'name'>[]
): ResolvedSectorResult {
  const cleanedSector = cleanCellText(rawSectorText);

  if (cleanedSector) {
    const normalizedSector = normalizeSectorMatchText(cleanedSector);
    const matched = unitSectors.find(
      (sector) => normalizeSectorMatchText(sector.name) === normalizedSector
    );
    if (matched) {
      return {
        desiredSectorId: matched.id,
        desiredSectorName: matched.name,
      };
    }

    return {
      desiredSectorId: null,
      desiredSectorName: cleanedSector,
    };
  }

  if (unitSectors.length === 1 && normalizeMatchText(unitSectors[0].name) === 'setor unico') {
    return {
      desiredSectorId: unitSectors[0].id,
      desiredSectorName: unitSectors[0].name,
    };
  }

  return {
    desiredSectorId: null,
    desiredSectorName: null,
  };
}
