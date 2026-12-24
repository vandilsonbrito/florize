# Built from the root of the repository, where the lockfile is.
# The scripts change often and do not affect the installation: without them, its layers stay cached.
FROM node:24.24-bookworm-slim AS manifest
COPY package.json /repo/
RUN npm --prefix /repo pkg delete scripts

FROM node:24.24-bookworm-slim AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
  pnpm_config_store_dir=/pnpm/store pnpm_config_cache_dir=/pnpm/cache
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
COPY --from=manifest /repo/package.json ./
# Installs the pnpm version set in package.json.
RUN corepack enable && corepack install
COPY apps/api/package.json apps/api/

# What pnpm downloads stays out of the layers and is shared by every installation, the one of the web included.
FROM base AS dependencies
RUN --mount=type=cache,id=florize-pnpm,target=/pnpm \
  pnpm install --frozen-lockfile --filter @florize/api

FROM dependencies AS build
COPY tsconfig.base.json ./
COPY apps/api apps/api
RUN pnpm --filter @florize/api build

FROM base AS production-dependencies
# The Prisma CLI and TypeScript are optional peers of the client: without --no-optional they come too.
RUN --mount=type=cache,id=florize-pnpm,target=/pnpm \
  pnpm install --frozen-lockfile --filter @florize/api --prod --no-optional

# Applies the migrations and ends. It needs the Prisma CLI, a development dependency, and starts from
# the installed ones because a copy would take their space twice.
FROM dependencies AS migrate
WORKDIR /repo/apps/api
COPY apps/api/package.json apps/api/prisma.config.ts ./
COPY apps/api/prisma ./prisma
USER node
CMD ["node_modules/.bin/prisma", "migrate", "deploy"]

# The api. The worker is the same image with the command `node dist/worker.js`.
FROM node:24.24-bookworm-slim AS runtime
ENV NODE_ENV=production
# Inside a container, 127.0.0.1 would refuse the web and the published port.
ENV LISTEN_ADDRESS=0.0.0.0
WORKDIR /repo/apps/api
COPY --from=production-dependencies /repo/node_modules /repo/node_modules
COPY --from=production-dependencies /repo/apps/api/node_modules ./node_modules
COPY --from=build /repo/apps/api/dist ./dist
COPY apps/api/package.json ./
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]
