-- CreateTable
CREATE TABLE "outbox_messages" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "tenant_id" UUID,
    "type" TEXT NOT NULL,
    "record_id" UUID NOT NULL,
    "correlation_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "available_at" TIMESTAMPTZ(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(3),
    "processed_at" TIMESTAMPTZ(3),
    "dead_at" TIMESTAMPTZ(3),

    CONSTRAINT "outbox_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invitations" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "invited_by" UUID NOT NULL,
    "token_hash" BYTEA NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "accepted_at" TIMESTAMPTZ(3),
    "cancelled_at" TIMESTAMPTZ(3),
    "replaced_at" TIMESTAMPTZ(3),

    CONSTRAINT "invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" BYTEA NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "invitations_token_hash_key" ON "invitations"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_user_id_key" ON "password_reset_tokens"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- From here on, what the Prisma schema cannot describe.
-- A record of processing: no foreign key, and only ids, so no personal data fits.
ALTER TABLE outbox_messages
  ADD CONSTRAINT outbox_messages_type_ck CHECK (type ~ '^[a-z_]+\.[a-z_]+$'),
  ADD CONSTRAINT outbox_messages_correlation_id_ck CHECK (correlation_id ~ '^[A-Za-z0-9-]{1,64}$'),
  ADD CONSTRAINT outbox_messages_one_end_ck CHECK (processed_at IS NULL OR dead_at IS NULL);
CREATE INDEX outbox_messages_ready_idx ON outbox_messages (available_at)
  WHERE processed_at IS NULL AND dead_at IS NULL;

ALTER TABLE invitations
  ADD CONSTRAINT invitations_email_ck CHECK (char_length(email) <= 254 AND email = lower(btrim(email))),
  ADD CONSTRAINT invitations_token_hash_ck CHECK (octet_length(token_hash) = 32),
  ADD CONSTRAINT invitations_expiry_ck CHECK (expires_at > created_at),
  ADD CONSTRAINT invitations_one_end_ck CHECK (num_nonnulls(accepted_at, cancelled_at, replaced_at) <= 1);
-- An expired invitation is still open here: inviting again marks it as replaced.
CREATE UNIQUE INDEX invitations_one_open_idx ON invitations (tenant_id, email)
  WHERE accepted_at IS NULL AND cancelled_at IS NULL AND replaced_at IS NULL;

ALTER TABLE password_reset_tokens
  ADD CONSTRAINT password_reset_tokens_token_hash_ck CHECK (octet_length(token_hash) = 32);

-- None of these tables has row-level security: they are read before the store is known.
GRANT SELECT, INSERT ON outbox_messages, invitations TO florize_app;
GRANT UPDATE (attempts, available_at, locked_until, processed_at, dead_at) ON outbox_messages TO florize_app;
GRANT UPDATE (accepted_at, cancelled_at, replaced_at) ON invitations TO florize_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON password_reset_tokens TO florize_app;
GRANT UPDATE (revoked_at) ON memberships TO florize_app;
