CREATE TABLE IF NOT EXISTS "school_units" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" text NOT NULL,
  "institution_name" text NOT NULL,
  "unit_name" text NOT NULL,
  "status" text NOT NULL,
  "reference_annual_price_cents" integer NOT NULL,
  "display_order" integer NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "school_units_status_chk" CHECK ("status" IN ('active', 'pending_setup')),
  CONSTRAINT "school_units_price_positive_chk" CHECK ("reference_annual_price_cents" > 0),
  CONSTRAINT "school_units_display_order_chk" CHECK ("display_order" >= 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "school_units_slug_uidx" ON "school_units" ("slug");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "school_units_institution_unit_uidx" ON "school_units" ("institution_name", "unit_name");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sectors" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_unit_id" uuid NOT NULL REFERENCES "school_units"("id") ON DELETE RESTRICT,
  "name" text NOT NULL,
  "display_order" integer NOT NULL,
  "locker_number_start" integer NOT NULL,
  "locker_number_end" integer NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "sectors_display_order_chk" CHECK ("display_order" >= 1),
  CONSTRAINT "sectors_start_chk" CHECK ("locker_number_start" >= 1),
  CONSTRAINT "sectors_range_chk" CHECK ("locker_number_end" >= "locker_number_start")
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "sectors_unit_name_uidx" ON "sectors" ("school_unit_id", "name");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "sectors_unit_order_uidx" ON "sectors" ("school_unit_id", "display_order");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION "prevent_overlapping_sector_ranges"()
RETURNS trigger AS $$
BEGIN
  PERFORM 1
  FROM "school_units"
  WHERE "id" = NEW."school_unit_id"
  FOR UPDATE;

  IF EXISTS (
    SELECT 1
    FROM "sectors" s
    WHERE s."school_unit_id" = NEW."school_unit_id"
      AND s."id" <> NEW."id"
      AND NEW."locker_number_start" <= s."locker_number_end"
      AND NEW."locker_number_end" >= s."locker_number_start"
  ) THEN
    RAISE EXCEPTION 'Overlapping locker number range for school_unit_id %', NEW."school_unit_id"
      USING ERRCODE = '23P01';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "trg_sectors_no_overlap" ON "sectors";
--> statement-breakpoint
CREATE TRIGGER "trg_sectors_no_overlap"
BEFORE INSERT OR UPDATE ON "sectors"
FOR EACH ROW
EXECUTE FUNCTION "prevent_overlapping_sector_ranges"();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "locker_blocks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_unit_id" uuid NOT NULL REFERENCES "school_units"("id") ON DELETE RESTRICT,
  "sector_id" uuid NOT NULL REFERENCES "sectors"("id") ON DELETE RESTRICT,
  "block_number" integer NOT NULL,
  "display_order" integer NOT NULL,
  "rows" integer NOT NULL,
  "cols" integer NOT NULL,
  "locker_number_start" integer NOT NULL,
  "locker_number_end" integer NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "locker_blocks_block_number_chk" CHECK ("block_number" >= 1),
  CONSTRAINT "locker_blocks_display_order_chk" CHECK ("display_order" >= 1),
  CONSTRAINT "locker_blocks_rows_chk" CHECK ("rows" >= 1),
  CONSTRAINT "locker_blocks_cols_chk" CHECK ("cols" >= 1),
  CONSTRAINT "locker_blocks_start_chk" CHECK ("locker_number_start" >= 1),
  CONSTRAINT "locker_blocks_capacity_chk" CHECK ("locker_number_end" >= "locker_number_start" AND ("locker_number_end" - "locker_number_start" + 1) <= ("rows" * "cols"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "locker_blocks_unit_block_number_uidx" ON "locker_blocks" ("school_unit_id", "block_number");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "locker_blocks_sector_order_uidx" ON "locker_blocks" ("sector_id", "display_order");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "lockers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "school_unit_id" uuid NOT NULL REFERENCES "school_units"("id") ON DELETE RESTRICT,
  "sector_id" uuid NOT NULL REFERENCES "sectors"("id") ON DELETE RESTRICT,
  "locker_block_id" uuid NOT NULL REFERENCES "locker_blocks"("id") ON DELETE RESTRICT,
  "locker_number" integer NOT NULL,
  "row_index" integer NOT NULL,
  "col_index" integer NOT NULL,
  "padlock_pin" text,
  "in_maintenance" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "lockers_number_chk" CHECK ("locker_number" >= 1),
  CONSTRAINT "lockers_row_index_chk" CHECK ("row_index" >= 0),
  CONSTRAINT "lockers_col_index_chk" CHECK ("col_index" >= 0),
  CONSTRAINT "lockers_padlock_pin_chk" CHECK ("padlock_pin" IS NULL OR "padlock_pin" ~ '^[0-9]{4}$')
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "lockers_unit_number_uidx" ON "lockers" ("school_unit_id", "locker_number");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "lockers_block_position_uidx" ON "lockers" ("locker_block_id", "row_index", "col_index");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "lockers_sector_idx" ON "lockers" ("sector_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "students" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "cycle_year" integer DEFAULT 2027 NOT NULL,
  "school_unit_id" uuid NOT NULL REFERENCES "school_units"("id") ON DELETE RESTRICT,
  "desired_sector_id" uuid REFERENCES "sectors"("id") ON DELETE SET NULL,
  "source_row_key" text NOT NULL,
  "submitted_at" timestamp with time zone,
  "raw_institution_name" text,
  "raw_unit_name" text,
  "desired_sector_name" text,
  "full_name" text NOT NULL,
  "height_label" text NOT NULL,
  "grade" text NOT NULL,
  "shift" text NOT NULL,
  "guardian_name" text NOT NULL,
  "guardian_phone" text NOT NULL,
  "guardian_whatsapp_option" text,
  "guardian_whatsapp_other" text,
  "guardian_whatsapp" text,
  "student_whatsapp_option" text,
  "student_whatsapp_number" text,
  "student_whatsapp" text,
  "payment_method" text NOT NULL,
  "terms_accepted" boolean DEFAULT false NOT NULL,
  "payment_status" text DEFAULT 'pending' NOT NULL,
  "paid_at" timestamp with time zone,
  "last_synced_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "students_cycle_year_chk" CHECK ("cycle_year" >= 2026),
  CONSTRAINT "students_payment_status_chk" CHECK ("payment_status" IN ('pending', 'paid'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "students_cycle_source_row_uidx" ON "students" ("cycle_year", "source_row_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "students_unit_cycle_idx" ON "students" ("school_unit_id", "cycle_year");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "allocations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "cycle_year" integer DEFAULT 2027 NOT NULL,
  "school_unit_id" uuid NOT NULL REFERENCES "school_units"("id") ON DELETE RESTRICT,
  "student_id" uuid NOT NULL REFERENCES "students"("id") ON DELETE RESTRICT,
  "locker_id" uuid NOT NULL REFERENCES "lockers"("id") ON DELETE RESTRICT,
  "status" text DEFAULT 'active' NOT NULL,
  "allocated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "released_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "allocations_cycle_year_chk" CHECK ("cycle_year" >= 2026),
  CONSTRAINT "allocations_status_chk" CHECK ("status" IN ('active', 'swapped', 'released'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "allocations_active_locker_uidx" ON "allocations" ("locker_id") WHERE "status" = 'active';
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "allocations_active_student_uidx" ON "allocations" ("student_id") WHERE "status" = 'active';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "allocations_unit_cycle_status_idx" ON "allocations" ("school_unit_id", "cycle_year", "status");
