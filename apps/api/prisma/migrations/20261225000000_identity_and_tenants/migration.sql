-- CreateTable
CREATE TABLE "tenants" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
    "phone" TEXT,
    "is_pickup_enabled" BOOLEAN NOT NULL DEFAULT true,
    "min_lead_hours" INTEGER NOT NULL DEFAULT 2,
    "max_advance_days" INTEGER NOT NULL DEFAULT 30,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "memberships" (
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "memberships_pkey" PRIMARY KEY ("tenant_id","user_id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "token_hash" BYTEA NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "last_used_at" TIMESTAMPTZ(3) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_slug_key" ON "tenants"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_idx" ON "sessions"("user_id");

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- From here on, what the Prisma schema cannot describe.
ALTER TABLE tenants
  ADD CONSTRAINT tenants_name_ck CHECK (char_length(name) BETWEEN 1 AND 80),
  ADD CONSTRAINT tenants_slug_ck CHECK (slug ~ '^[a-z0-9-]{3,50}$');
ALTER TABLE users
  ADD CONSTRAINT users_name_ck CHECK (char_length(name) BETWEEN 1 AND 80),
  ADD CONSTRAINT users_email_ck CHECK (char_length(email) <= 254 AND email = lower(btrim(email)));
ALTER TABLE memberships ADD CONSTRAINT memberships_role_ck CHECK (role IN ('owner', 'staff'));
ALTER TABLE sessions ADD CONSTRAINT sessions_token_hash_ck CHECK (octet_length(token_hash) = 32);

-- An account takes part in one store at a time. A revoked membership does not count.
CREATE UNIQUE INDEX memberships_one_active_idx ON memberships (user_id) WHERE revoked_at IS NULL;

-- Only what the application does today. None of these tables has row-level security: they are read
-- before the store is known.
GRANT SELECT, INSERT ON tenants, users, memberships TO florize_app;
GRANT SELECT, INSERT, DELETE ON sessions TO florize_app;
GRANT UPDATE (last_used_at) ON sessions TO florize_app;
-- `FOR SHARE`, used by the sign in, requires UPDATE on at least one column.
GRANT UPDATE (password_hash) ON users TO florize_app;
