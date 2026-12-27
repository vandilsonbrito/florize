-- CreateTable
CREATE TABLE "payments" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "order_id" UUID NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "checkout_url" TEXT NOT NULL,
    "checkout_expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "provider_checkouts" (
    "provider_checkout_id" TEXT NOT NULL,
    "tenant_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,

    CONSTRAINT "provider_checkouts_pkey" PRIMARY KEY ("provider_checkout_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payments_order_key" ON "payments"("tenant_id", "order_id");

-- CreateIndex
CREATE UNIQUE INDEX "provider_checkouts_order_key" ON "provider_checkouts"("tenant_id", "order_id");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_checkouts" ADD CONSTRAINT "provider_checkouts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_checkouts" ADD CONSTRAINT "provider_checkouts_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- From here on, what the Prisma schema cannot describe.
ALTER TABLE payments
  ADD CONSTRAINT payments_status_ck CHECK (status IN (
    'pending', 'paid', 'expired', 'refund_pending', 'refunded', 'refund_failed')),
  ADD CONSTRAINT payments_amount_ck CHECK (amount_cents > 0);

ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON payments
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- A payment is never deleted.
-- `provider_checkouts` has no row-level security: a notice of the provider comes without the store.
GRANT SELECT, INSERT ON payments, provider_checkouts TO florize_app;
GRANT UPDATE (status) ON payments TO florize_app;
