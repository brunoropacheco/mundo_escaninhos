import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { seedCatalog2027 } from '@/db/seed';
import { getActiveSchoolUnits } from '@/modules/schools/queries';
import { createTestPostgres, type TestPostgresContext } from './helpers/postgres-test-db';

describe('Consulta canônica de unidades ativas (E01-REQ-06, AD-4)', () => {
  let ctx: TestPostgresContext;

  beforeEach(async () => {
    ctx = await createTestPostgres();
    await ctx.migrate();
    await seedCatalog2027(ctx.db);
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('retorna exclusivamente as 6 unidades active (13000-22000 centavos) e omite Unidade Buritis', async () => {
    const units = await getActiveSchoolUnits(ctx.db);

    expect(units).toHaveLength(6);
    expect(units.every((u) => u.status === 'active')).toBe(true);

    // Unidade Buritis (pending_setup) jamais é exposta
    expect(units.some((u) => u.unitName.includes('Buritis'))).toBe(false);

    // Padronizações Unidade Única e Setor Único preservadas
    const santoAntonio = units.find((u) => u.institutionName === 'Colégio Santo Antônio');
    expect(santoAntonio).toBeDefined();
    expect(santoAntonio?.unitName).toBe('Unidade Única');
    expect(santoAntonio?.referenceAnnualPriceCents).toBe(16000);
    expect(santoAntonio?.totalLockers).toBe(208);

    const sesiEsnasp = units.find((u) => u.unitName === 'Unidade São Paulo / ESNASP');
    expect(sesiEsnasp).toBeDefined();
    expect(sesiEsnasp?.referenceAnnualPriceCents).toBe(13000);
    expect(sesiEsnasp?.sectors).toHaveLength(1);
    expect(sesiEsnasp?.sectors[0]?.name).toBe('Setor Único');

    const belvedere = units.find((u) => u.unitName === 'Unidade Nova Lima Belvedere');
    expect(belvedere?.referenceAnnualPriceCents).toBe(22000);

    // Faixa de preços de referência e soma física de escaninhos
    for (const unit of units) {
      expect(unit.referenceAnnualPriceCents).toBeGreaterThanOrEqual(13000);
      expect(unit.referenceAnnualPriceCents).toBeLessThanOrEqual(22000);
    }
    const totalActiveLockers = units.reduce((sum, u) => sum + u.totalLockers, 0);
    expect(totalActiveLockers).toBe(656);
  });
});
