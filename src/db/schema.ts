import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const SCHOOL_UNIT_STATUSES = ['active', 'pending_setup'] as const;
export type SchoolUnitStatus = (typeof SCHOOL_UNIT_STATUSES)[number];

export const PAYMENT_STATUSES = ['pending', 'paid'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const ALLOCATION_STATUSES = ['active', 'swapped', 'released'] as const;
export type AllocationStatus = (typeof ALLOCATION_STATUSES)[number];

/**
 * Camada física permanente: Unidades Escolares (7 unidades em 2027).
 */
export const schoolUnits = pgTable(
  'school_units',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    institutionName: text('institution_name').notNull(),
    unitName: text('unit_name').notNull(),
    status: text('status').$type<SchoolUnitStatus>().notNull(),
    referenceAnnualPriceCents: integer('reference_annual_price_cents').notNull(),
    displayOrder: integer('display_order').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('school_units_slug_uidx').on(table.slug),
    uniqueIndex('school_units_institution_unit_uidx').on(table.institutionName, table.unitName),
    check('school_units_status_chk', sql`${table.status} IN ('active', 'pending_setup')`),
    check('school_units_price_positive_chk', sql`${table.referenceAnnualPriceCents} > 0`),
    check('school_units_display_order_chk', sql`${table.displayOrder} >= 1`),
  ]
);

/**
 * Camada física permanente: Setores por Unidade Escolar (faixa contínua sem sobreposição via trigger PL/pgSQL).
 */
export const sectors = pgTable(
  'sectors',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    schoolUnitId: uuid('school_unit_id')
      .notNull()
      .references(() => schoolUnits.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    displayOrder: integer('display_order').notNull(),
    lockerNumberStart: integer('locker_number_start').notNull(),
    lockerNumberEnd: integer('locker_number_end').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('sectors_unit_name_uidx').on(table.schoolUnitId, table.name),
    uniqueIndex('sectors_unit_order_uidx').on(table.schoolUnitId, table.displayOrder),
    check('sectors_display_order_chk', sql`${table.displayOrder} >= 1`),
    check('sectors_start_chk', sql`${table.lockerNumberStart} >= 1`),
    check('sectors_range_chk', sql`${table.lockerNumberEnd} >= ${table.lockerNumberStart}`),
  ]
);

/**
 * Camada física permanente: Blocos configuráveis de escaninhos (suporta 4x4 e grades menores como 2x4).
 */
export const lockerBlocks = pgTable(
  'locker_blocks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    schoolUnitId: uuid('school_unit_id')
      .notNull()
      .references(() => schoolUnits.id, { onDelete: 'restrict' }),
    sectorId: uuid('sector_id')
      .notNull()
      .references(() => sectors.id, { onDelete: 'restrict' }),
    blockNumber: integer('block_number').notNull(),
    displayOrder: integer('display_order').notNull(),
    rows: integer('rows').notNull(),
    cols: integer('cols').notNull(),
    lockerNumberStart: integer('locker_number_start').notNull(),
    lockerNumberEnd: integer('locker_number_end').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('locker_blocks_unit_block_number_uidx').on(
      table.schoolUnitId,
      table.blockNumber
    ),
    uniqueIndex('locker_blocks_sector_order_uidx').on(table.sectorId, table.displayOrder),
    check('locker_blocks_block_number_chk', sql`${table.blockNumber} >= 1`),
    check('locker_blocks_display_order_chk', sql`${table.displayOrder} >= 1`),
    check('locker_blocks_rows_chk', sql`${table.rows} >= 1`),
    check('locker_blocks_cols_chk', sql`${table.cols} >= 1`),
    check('locker_blocks_start_chk', sql`${table.lockerNumberStart} >= 1`),
    check(
      'locker_blocks_capacity_chk',
      sql`${table.lockerNumberEnd} >= ${table.lockerNumberStart} AND (${table.lockerNumberEnd} - ${table.lockerNumberStart} + 1) <= (${table.rows} * ${table.cols})`
    ),
  ]
);

/**
 * Camada física permanente: Escaninhos físicos.
 * AD-5: sem coluna `occupied` (estado Ocupado deriva exclusivamente de allocations ativa).
 * INV-10: padlock_pin e in_maintenance preservados entre ciclos anuais.
 */
export const lockers = pgTable(
  'lockers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    schoolUnitId: uuid('school_unit_id')
      .notNull()
      .references(() => schoolUnits.id, { onDelete: 'restrict' }),
    sectorId: uuid('sector_id')
      .notNull()
      .references(() => sectors.id, { onDelete: 'restrict' }),
    lockerBlockId: uuid('locker_block_id')
      .notNull()
      .references(() => lockerBlocks.id, { onDelete: 'restrict' }),
    lockerNumber: integer('locker_number').notNull(),
    rowIndex: integer('row_index').notNull(),
    colIndex: integer('col_index').notNull(),
    padlockPin: text('padlock_pin'),
    inMaintenance: boolean('in_maintenance').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('lockers_unit_number_uidx').on(table.schoolUnitId, table.lockerNumber),
    uniqueIndex('lockers_block_position_uidx').on(
      table.lockerBlockId,
      table.rowIndex,
      table.colIndex
    ),
    index('lockers_sector_idx').on(table.sectorId),
    check('lockers_number_chk', sql`${table.lockerNumber} >= 1`),
    check('lockers_row_index_chk', sql`${table.rowIndex} >= 0`),
    check('lockers_col_index_chk', sql`${table.colIndex} >= 0`),
    check(
      'lockers_padlock_pin_chk',
      sql`${table.padlockPin} IS NULL OR ${table.padlockPin} ~ '^[0-9]{4}$'`
    ),
  ]
);

/**
 * Camada anual (ciclo 2027): Alunos importados do Google Forms (21 colunas oficiais mapeadas).
 * Pode ser limpa na virada anual (LGPD) preservando 100% da camada física (INV-10).
 */
export const students = pgTable(
  'students',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    cycleYear: integer('cycle_year').default(2027).notNull(),
    schoolUnitId: uuid('school_unit_id')
      .notNull()
      .references(() => schoolUnits.id, { onDelete: 'restrict' }),
    desiredSectorId: uuid('desired_sector_id').references(() => sectors.id, {
      onDelete: 'set null',
    }),
    sourceRowKey: text('source_row_key').notNull(),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    rawInstitutionName: text('raw_institution_name'),
    rawUnitName: text('raw_unit_name'),
    desiredSectorName: text('desired_sector_name'),
    fullName: text('full_name').notNull(),
    heightLabel: text('height_label').notNull(),
    grade: text('grade').notNull(),
    shift: text('shift').notNull(),
    guardianName: text('guardian_name').notNull(),
    guardianPhone: text('guardian_phone').notNull(),
    guardianWhatsappOption: text('guardian_whatsapp_option'),
    guardianWhatsappOther: text('guardian_whatsapp_other'),
    guardianWhatsapp: text('guardian_whatsapp'),
    studentWhatsappOption: text('student_whatsapp_option'),
    studentWhatsappNumber: text('student_whatsapp_number'),
    studentWhatsapp: text('student_whatsapp'),
    paymentMethod: text('payment_method').notNull(),
    termsAccepted: boolean('terms_accepted').default(false).notNull(),
    paymentStatus: text('payment_status').$type<PaymentStatus>().default('pending').notNull(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('students_cycle_source_row_uidx').on(table.cycleYear, table.sourceRowKey),
    index('students_unit_cycle_idx').on(table.schoolUnitId, table.cycleYear),
    check('students_cycle_year_chk', sql`${table.cycleYear} >= 2026`),
    check('students_payment_status_chk', sql`${table.paymentStatus} IN ('pending', 'paid')`),
  ]
);

/**
 * Camada anual (ciclo 2027): Alocações entre Aluno pago e Escaninho físico.
 * Índices únicos parciais garantem ocupação única do escaninho (INV-6) e do aluno (INV-7).
 */
export const allocations = pgTable(
  'allocations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    cycleYear: integer('cycle_year').default(2027).notNull(),
    schoolUnitId: uuid('school_unit_id')
      .notNull()
      .references(() => schoolUnits.id, { onDelete: 'restrict' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'restrict' }),
    lockerId: uuid('locker_id')
      .notNull()
      .references(() => lockers.id, { onDelete: 'restrict' }),
    status: text('status').$type<AllocationStatus>().default('active').notNull(),
    allocatedAt: timestamp('allocated_at', { withTimezone: true }).defaultNow().notNull(),
    releasedAt: timestamp('released_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('allocations_active_locker_uidx')
      .on(table.lockerId)
      .where(sql`${table.status} = 'active'`),
    uniqueIndex('allocations_active_student_uidx')
      .on(table.studentId)
      .where(sql`${table.status} = 'active'`),
    index('allocations_unit_cycle_status_idx').on(
      table.schoolUnitId,
      table.cycleYear,
      table.status
    ),
    check('allocations_cycle_year_chk', sql`${table.cycleYear} >= 2026`),
    check('allocations_status_chk', sql`${table.status} IN ('active', 'swapped', 'released')`),
  ]
);

export type SchoolUnitRow = typeof schoolUnits.$inferSelect;
export type SectorRow = typeof sectors.$inferSelect;
export type LockerBlockRow = typeof lockerBlocks.$inferSelect;
export type LockerRow = typeof lockers.$inferSelect;
export type StudentRow = typeof students.$inferSelect;
export type AllocationRow = typeof allocations.$inferSelect;
