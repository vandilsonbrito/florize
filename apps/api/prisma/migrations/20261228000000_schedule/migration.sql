-- CreateTable
CREATE TABLE "schedule_windows" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "weekday" SMALLINT NOT NULL,
    "starts_at" TIME(0) NOT NULL,
    "ends_at" TIME(0) NOT NULL,
    "capacity_units" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "schedule_windows_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "capacity_slots" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "window_id" UUID NOT NULL,
    "slot_date" DATE NOT NULL,
    "starts_at" TIME(0) NOT NULL,
    "ends_at" TIME(0) NOT NULL,
    "capacity_units" INTEGER NOT NULL,
    "reserved_units" INTEGER NOT NULL DEFAULT 0,
    "is_blocked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "capacity_slots_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "schedule_closures" (
    "tenant_id" UUID NOT NULL,
    "closed_date" DATE NOT NULL,
    "reason" TEXT,

    CONSTRAINT "schedule_closures_pkey" PRIMARY KEY ("tenant_id","closed_date")
);

-- CreateIndex
CREATE UNIQUE INDEX "schedule_windows_time_key" ON "schedule_windows"("tenant_id", "weekday", "starts_at", "ends_at");

-- CreateIndex
CREATE INDEX "capacity_slots_date_idx" ON "capacity_slots"("tenant_id", "slot_date");

-- CreateIndex
CREATE UNIQUE INDEX "capacity_slots_window_date_key" ON "capacity_slots"("tenant_id", "window_id", "slot_date");

-- AddForeignKey
ALTER TABLE "schedule_windows" ADD CONSTRAINT "schedule_windows_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capacity_slots" ADD CONSTRAINT "capacity_slots_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capacity_slots" ADD CONSTRAINT "capacity_slots_tenant_id_window_id_fkey" FOREIGN KEY ("tenant_id", "window_id") REFERENCES "schedule_windows"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_closures" ADD CONSTRAINT "schedule_closures_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- From here on, what the Prisma schema cannot describe.
-- It lets an exclusion constraint compare ids and numbers along with intervals. It is part of
-- PostgreSQL and trusted, so the owner of the database may create it.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- The date 2000-01-01 only turns a time of day into a point of an interval. The end is left out,
-- so two times that touch do not overlap.
ALTER TABLE schedule_windows
  ADD CONSTRAINT schedule_windows_weekday_ck CHECK (weekday BETWEEN 0 AND 6),
  ADD CONSTRAINT schedule_windows_time_ck CHECK (ends_at > starts_at),
  ADD CONSTRAINT schedule_windows_capacity_ck CHECK (capacity_units BETWEEN 1 AND 99),
  ADD CONSTRAINT schedule_windows_no_overlap
    EXCLUDE USING gist (
      tenant_id WITH =,
      weekday WITH =,
      tsrange(DATE '2000-01-01' + starts_at, DATE '2000-01-01' + ends_at) WITH &&
    ) WHERE (is_active);
ALTER TABLE capacity_slots
  ADD CONSTRAINT capacity_slots_time_ck CHECK (ends_at > starts_at),
  ADD CONSTRAINT capacity_slots_capacity_ck CHECK (capacity_units BETWEEN 1 AND 99),
  ADD CONSTRAINT capacity_slots_reserved_ck
    CHECK (reserved_units >= 0 AND reserved_units <= capacity_units),
  ADD CONSTRAINT capacity_slots_no_overlap
    EXCLUDE USING gist (
      tenant_id WITH =,
      tsrange(slot_date + starts_at, slot_date + ends_at) WITH &&
    );
ALTER TABLE schedule_closures
  ADD CONSTRAINT schedule_closures_reason_ck CHECK (char_length(reason) BETWEEN 1 AND 100);
ALTER TABLE tenants
  ADD CONSTRAINT tenants_min_lead_hours_ck CHECK (min_lead_hours IN (2, 4, 24));

ALTER TABLE schedule_windows ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedule_windows FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON schedule_windows
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE capacity_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE capacity_slots FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON capacity_slots
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE schedule_closures ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedule_closures FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON schedule_closures
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- A time of the week is turned off, never deleted, and its day and hours never change: the
-- records of the dates point to it. A record of a date is never deleted either.
GRANT SELECT, INSERT ON schedule_windows TO florize_app;
GRANT UPDATE (capacity_units, is_active) ON schedule_windows TO florize_app;
GRANT SELECT, INSERT ON capacity_slots TO florize_app;
GRANT UPDATE (capacity_units, reserved_units, is_blocked) ON capacity_slots TO florize_app;
GRANT SELECT, INSERT, DELETE ON schedule_closures TO florize_app;
GRANT UPDATE (min_lead_hours) ON tenants TO florize_app;
