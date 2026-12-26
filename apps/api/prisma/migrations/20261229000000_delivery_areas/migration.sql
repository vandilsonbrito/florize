-- CreateTable
CREATE TABLE "delivery_zones" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "name" TEXT NOT NULL,
    "cep_start" INTEGER NOT NULL,
    "cep_end" INTEGER NOT NULL,
    "fee_cents" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "delivery_zones_pkey" PRIMARY KEY ("tenant_id","id")
);

-- AddForeignKey
ALTER TABLE "delivery_zones" ADD CONSTRAINT "delivery_zones_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- From here on, what the Prisma schema cannot describe.
-- `btree_gist`, which the exclusion constraint needs, comes with the schedule.
-- A CEP is a number here; both ends of a range belong to it.
ALTER TABLE delivery_zones
  ADD CONSTRAINT delivery_zones_name_ck CHECK (char_length(name) BETWEEN 1 AND 60),
  ADD CONSTRAINT delivery_zones_range_ck
    CHECK (cep_start >= 0 AND cep_end <= 99999999 AND cep_start <= cep_end),
  ADD CONSTRAINT delivery_zones_fee_ck CHECK (fee_cents BETWEEN 0 AND 99999),
  ADD CONSTRAINT delivery_zones_no_overlap
    EXCLUDE USING gist (
      tenant_id WITH =,
      int4range(cep_start, cep_end, '[]') WITH &&
    ) WHERE (is_active);

ALTER TABLE delivery_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_zones FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON delivery_zones
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- An area is turned off, never deleted.
GRANT SELECT, INSERT ON delivery_zones TO florize_app;
GRANT UPDATE (name, cep_start, cep_end, fee_cents, is_active) ON delivery_zones TO florize_app;
GRANT UPDATE (is_pickup_enabled) ON tenants TO florize_app;
