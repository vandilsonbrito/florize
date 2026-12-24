#!/usr/bin/env bash
# Runs once, as the superuser, when the PostgreSQL data directory is created.
# The roles live here and not in a migration because they have passwords.
set -euo pipefail

: "${POSTGRES_DB:?is required}"
: "${FLORIZE_MIGRATOR_PASSWORD:?is required}"
: "${FLORIZE_APP_PASSWORD:?is required}"

# \getenv keeps the passwords out of the process arguments.
psql --set ON_ERROR_STOP=1 --username "${POSTGRES_USER:-postgres}" --dbname "$POSTGRES_DB" <<'SQL'
\getenv database POSTGRES_DB
\getenv migrator_password FLORIZE_MIGRATOR_PASSWORD
\getenv app_password FLORIZE_APP_PASSWORD

CREATE ROLE florize_migrator LOGIN PASSWORD :'migrator_password'
  NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION;
CREATE ROLE florize_app LOGIN PASSWORD :'app_password'
  NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION;

ALTER DATABASE :"database" OWNER TO florize_migrator;
SQL
