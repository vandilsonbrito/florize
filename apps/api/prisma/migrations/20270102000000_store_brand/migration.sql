-- AlterTable
ALTER TABLE "tenants"
  ADD COLUMN "logo_photo_id" UUID,
  ADD COLUMN "brand_color" TEXT NOT NULL DEFAULT 'rose';

-- From here on, what the Prisma schema cannot describe.
ALTER TABLE tenants
  ADD CONSTRAINT tenants_brand_color_ck CHECK (brand_color IN
    ('rose', 'wine', 'terracotta', 'mustard', 'leaf', 'blue', 'lavender', 'graphite'));

GRANT UPDATE (logo_photo_id, brand_color) ON tenants TO florize_app;
