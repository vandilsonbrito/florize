-- CreateTable
CREATE TABLE "orders" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "slot_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "units" INTEGER NOT NULL,
    "holds_capacity" BOOLEAN NOT NULL,
    "idempotency_key" UUID NOT NULL,
    "request_hash" BYTEA NOT NULL,
    "fulfillment_type" TEXT NOT NULL,
    "items_total_cents" INTEGER NOT NULL,
    "delivery_fee_cents" INTEGER NOT NULL,
    "total_cents" INTEGER NOT NULL,
    "buyer_name" TEXT NOT NULL,
    "buyer_email" TEXT NOT NULL,
    "buyer_phone" TEXT NOT NULL,
    "recipient_name" TEXT NOT NULL,
    "recipient_phone" TEXT,
    "is_buyer_recipient" BOOLEAN NOT NULL,
    "delivery_cep" INTEGER,
    "delivery_street" TEXT,
    "delivery_number" TEXT,
    "delivery_complement" TEXT,
    "delivery_neighborhood" TEXT,
    "delivery_city" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reservation_ends_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "order_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "product_name" TEXT NOT NULL,
    "unit_price_cents" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "message" TEXT,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "order_status_history" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "order_id" UUID NOT NULL,
    "from_status" TEXT,
    "to_status" TEXT NOT NULL,
    "actor_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_status_history_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "order_counters" (
    "tenant_id" UUID NOT NULL,
    "last_code" INTEGER NOT NULL,

    CONSTRAINT "order_counters_pkey" PRIMARY KEY ("tenant_id")
);

-- CreateTable
CREATE TABLE "order_links" (
    "token_hash" BYTEA NOT NULL,
    "tenant_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,

    CONSTRAINT "order_links_pkey" PRIMARY KEY ("token_hash")
);

-- CreateIndex
CREATE INDEX "orders_slot_idx" ON "orders"("tenant_id", "slot_id");

-- CreateIndex
CREATE UNIQUE INDEX "orders_code_key" ON "orders"("tenant_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "orders_idempotency_key" ON "orders"("tenant_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "order_items_order_idx" ON "order_items"("tenant_id", "order_id");

-- CreateIndex
CREATE INDEX "order_status_history_order_idx" ON "order_status_history"("tenant_id", "order_id", "created_at");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_tenant_id_slot_id_fkey" FOREIGN KEY ("tenant_id", "slot_id") REFERENCES "capacity_slots"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_tenant_id_product_id_fkey" FOREIGN KEY ("tenant_id", "product_id") REFERENCES "products"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_counters" ADD CONSTRAINT "order_counters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_links" ADD CONSTRAINT "order_links_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_links" ADD CONSTRAINT "order_links_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- From here on, what the Prisma schema cannot describe.
ALTER TABLE orders
  ADD CONSTRAINT orders_status_ck CHECK (status IN (
    'pending_payment', 'confirmed', 'in_preparation', 'ready',
    'out_for_delivery', 'completed', 'expired', 'cancelled')),
  ADD CONSTRAINT orders_units_ck CHECK (units > 0),
  ADD CONSTRAINT orders_total_ck CHECK (
    items_total_cents > 0 AND delivery_fee_cents >= 0
    AND total_cents = items_total_cents + delivery_fee_cents),
  ADD CONSTRAINT orders_fulfillment_ck CHECK (
    (fulfillment_type = 'pickup' AND delivery_fee_cents = 0
      AND num_nonnulls(delivery_cep, delivery_street, delivery_number, delivery_complement,
                       delivery_neighborhood, delivery_city) = 0)
    OR (fulfillment_type = 'delivery'
      AND num_nulls(delivery_cep, delivery_street, delivery_number,
                    delivery_neighborhood, delivery_city) = 0)),
  -- An expired order holds no places. A cancelled one may keep them, after preparation started.
  ADD CONSTRAINT orders_capacity_ck CHECK (
    CASE status
      WHEN 'expired' THEN NOT holds_capacity
      WHEN 'cancelled' THEN true
      ELSE holds_capacity
    END),
  ADD CONSTRAINT orders_request_hash_ck CHECK (octet_length(request_hash) = 32);
ALTER TABLE order_items
  ADD CONSTRAINT order_items_quantity_ck CHECK (quantity > 0),
  ADD CONSTRAINT order_items_price_ck CHECK (unit_price_cents > 0);
ALTER TABLE order_links
  ADD CONSTRAINT order_links_token_hash_ck CHECK (octet_length(token_hash) = 32);

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON orders
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON order_items
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_status_history FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON order_status_history
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE order_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_counters FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON order_counters
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- An order is never deleted. What was bought and the history are never changed.
-- `order_links` has no row-level security: a link is read before the store is known.
GRANT SELECT, INSERT ON orders, order_items, order_status_history, order_counters, order_links
  TO florize_app;
GRANT UPDATE (status, holds_capacity, reservation_ends_at) ON orders TO florize_app;
GRANT UPDATE (last_code) ON order_counters TO florize_app;
