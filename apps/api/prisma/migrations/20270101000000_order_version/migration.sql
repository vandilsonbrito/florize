-- AlterTable
ALTER TABLE "orders" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;


-- From here on, what the Prisma schema cannot describe.
ALTER TABLE orders ADD CONSTRAINT orders_version_ck CHECK (version > 0);

-- So that a change made from an old screen is refused.
GRANT UPDATE (version) ON orders TO florize_app;
