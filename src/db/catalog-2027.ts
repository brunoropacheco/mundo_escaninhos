import type { SchoolUnitStatus } from './schema';

export interface SectorBlockSpec {
  rows: number;
  cols: number;
  count?: number;
}

export interface SectorCatalogSpec {
  name: string;
  displayOrder: number;
  lockerNumberStart: number;
  lockerNumberEnd: number;
  blocks: SectorBlockSpec[];
}

export interface SchoolUnitCatalogSpec {
  slug: string;
  institutionName: string;
  unitName: string;
  status: SchoolUnitStatus;
  referenceAnnualPriceCents: number;
  displayOrder: number;
  sectors: SectorCatalogSpec[];
}

function blocksOf4x4(quantity: number): SectorBlockSpec[] {
  return Array.from({ length: quantity }, () => ({ rows: 4, cols: 4 }));
}

/**
 * Catálogo oficial 2027 (PRD v1.5.0):
 * - 7 unidades escolares (6 active = 656 escaninhos + 1 pending_setup = Unidade Buritis)
 * - 14 setores
 * - 41 blocos 4x4 (schema também suporta grades menores como 2x4 = 8 posições)
 * - 656 escaninhos físicos
 */
export const CATALOG_2027: readonly SchoolUnitCatalogSpec[] = [
  {
    slug: 'colegio-santo-antonio-unidade-unica',
    institutionName: 'Colégio Santo Antônio',
    unitName: 'Unidade Única',
    status: 'active',
    referenceAnnualPriceCents: 16000,
    displayOrder: 1,
    sectors: [
      {
        name: 'Acima da Prefeitura',
        displayOrder: 1,
        lockerNumberStart: 1,
        lockerNumberEnd: 64,
        blocks: blocksOf4x4(4),
      },
      {
        name: 'Saída da Rua Alagoas',
        displayOrder: 2,
        lockerNumberStart: 65,
        lockerNumberEnd: 208,
        blocks: blocksOf4x4(9),
      },
    ],
  },
  {
    slug: 'colegio-batista-mineiro-unidade-floresta',
    institutionName: 'Colégio Batista Mineiro',
    unitName: 'Unidade Floresta',
    status: 'active',
    referenceAnnualPriceCents: 15000,
    displayOrder: 2,
    sectors: [
      {
        name: '2º piso',
        displayOrder: 1,
        lockerNumberStart: 1,
        lockerNumberEnd: 48,
        blocks: blocksOf4x4(3),
      },
      {
        name: '1º piso',
        displayOrder: 2,
        lockerNumberStart: 49,
        lockerNumberEnd: 96,
        blocks: blocksOf4x4(3),
      },
      {
        name: 'Prédio 2',
        displayOrder: 3,
        lockerNumberStart: 97,
        lockerNumberEnd: 112,
        blocks: blocksOf4x4(1),
      },
      {
        name: 'Prédio 3',
        displayOrder: 4,
        lockerNumberStart: 113,
        lockerNumberEnd: 128,
        blocks: blocksOf4x4(1),
      },
    ],
  },
  {
    slug: 'colegio-batista-mineiro-unidade-castelo',
    institutionName: 'Colégio Batista Mineiro',
    unitName: 'Unidade Castelo',
    status: 'active',
    referenceAnnualPriceCents: 15000,
    displayOrder: 3,
    sectors: [
      {
        name: '1º piso',
        displayOrder: 1,
        lockerNumberStart: 1,
        lockerNumberEnd: 48,
        blocks: blocksOf4x4(3),
      },
      {
        name: '2º piso',
        displayOrder: 2,
        lockerNumberStart: 49,
        lockerNumberEnd: 96,
        blocks: blocksOf4x4(3),
      },
    ],
  },
  {
    slug: 'colegio-batista-mineiro-unidade-buritis',
    institutionName: 'Colégio Batista Mineiro',
    unitName: 'Unidade Buritis',
    status: 'pending_setup',
    referenceAnnualPriceCents: 18000,
    displayOrder: 4,
    sectors: [],
  },
  {
    slug: 'colegio-batista-mineiro-unidade-nova-lima-belvedere',
    institutionName: 'Colégio Batista Mineiro',
    unitName: 'Unidade Nova Lima Belvedere',
    status: 'active',
    referenceAnnualPriceCents: 22000,
    displayOrder: 5,
    sectors: [
      {
        name: '3º andar',
        displayOrder: 1,
        lockerNumberStart: 1,
        lockerNumberEnd: 32,
        blocks: blocksOf4x4(2),
      },
      {
        name: '2º andar - lado esquerdo',
        displayOrder: 2,
        lockerNumberStart: 33,
        lockerNumberEnd: 64,
        blocks: blocksOf4x4(2),
      },
      {
        name: '2º andar - lado direito',
        displayOrder: 3,
        lockerNumberStart: 65,
        lockerNumberEnd: 96,
        blocks: blocksOf4x4(2),
      },
    ],
  },
  {
    slug: 'sesi-unidade-sao-paulo-esnasp',
    institutionName: 'SESI',
    unitName: 'Unidade São Paulo / ESNASP',
    status: 'active',
    referenceAnnualPriceCents: 13000,
    displayOrder: 6,
    sectors: [
      {
        name: 'Setor Único',
        displayOrder: 1,
        lockerNumberStart: 1,
        lockerNumberEnd: 64,
        blocks: blocksOf4x4(4),
      },
    ],
  },
  {
    slug: 'sesi-unidade-sao-joao-batista',
    institutionName: 'SESI',
    unitName: 'Unidade São João Batista',
    status: 'active',
    referenceAnnualPriceCents: 13000,
    displayOrder: 7,
    sectors: [
      {
        name: '1º piso',
        displayOrder: 1,
        lockerNumberStart: 1,
        lockerNumberEnd: 32,
        blocks: blocksOf4x4(2),
      },
      {
        name: '2º piso',
        displayOrder: 2,
        lockerNumberStart: 33,
        lockerNumberEnd: 64,
        blocks: blocksOf4x4(2),
      },
    ],
  },
] as const;
