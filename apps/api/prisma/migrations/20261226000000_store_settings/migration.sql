-- AlterTable
ALTER TABLE "tenants" ADD COLUMN "pickup_address" TEXT;

-- From here on, what the Prisma schema cannot describe.
-- The list of time zones has no CHECK: it would be one more copy of it.
ALTER TABLE tenants
  ADD CONSTRAINT tenants_phone_ck CHECK (phone ~ '^[0-9]{10,11}$'),
  ADD CONSTRAINT tenants_pickup_address_ck CHECK (char_length(pickup_address) BETWEEN 1 AND 200),
  ADD CONSTRAINT tenants_max_advance_days_ck CHECK (max_advance_days BETWEEN 1 AND 365),
  -- The delivery areas live in another table, so only the rest of the publication rule fits here.
  ADD CONSTRAINT tenants_published_ck CHECK (
    NOT is_published
    OR (phone IS NOT NULL AND (NOT is_pickup_enabled OR pickup_address IS NOT NULL)));

-- `min_lead_hours` and `is_pickup_enabled` are left out: other screens change them.
GRANT UPDATE (name, slug, phone, pickup_address, timezone, max_advance_days, is_published)
  ON tenants TO florize_app;
