#!/usr/bin/env bash
# Only for the local environment. `prisma migrate dev` rebuilds the schema in a second database, which
# Prisma would create by itself if florize_migrator could create databases. It must not, so the
# database is made here.
set -euo pipefail

psql --set ON_ERROR_STOP=1 --username "${POSTGRES_USER:-postgres}" --dbname "$POSTGRES_DB" \
  --command 'CREATE DATABASE florize_shadow OWNER florize_migrator'
