-- Additive migration; existing parties retain the historical 20 member capacity.
BEGIN;
ALTER TABLE "parties" ADD COLUMN IF NOT EXISTS "icon" TEXT NOT NULL DEFAULT 'Swords';
ALTER TABLE "parties" ADD COLUMN IF NOT EXISTS "color" TEXT NOT NULL DEFAULT '#EF6464';
ALTER TABLE "parties" ADD COLUMN IF NOT EXISTS "description" TEXT NOT NULL DEFAULT '';
ALTER TABLE "parties" ADD COLUMN IF NOT EXISTS "capacity" INTEGER NOT NULL DEFAULT 20;
UPDATE "parties" SET "icon" = 'Shield', "color" = '#4BB98B' WHERE "isDefense" = true AND "icon" = 'Swords' AND "color" = '#EF6464';
COMMIT;
