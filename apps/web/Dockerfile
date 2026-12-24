# Built from the root of the repository, where the lockfile is.
# The scripts change often and do not affect the installation: without them, its layers stay cached.
FROM node:24.24-bookworm-slim AS manifest
COPY package.json /repo/
RUN npm --prefix /repo pkg delete scripts

FROM node:24.24-bookworm-slim AS build
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1 \
  pnpm_config_store_dir=/pnpm/store pnpm_config_cache_dir=/pnpm/cache
WORKDIR /repo
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
COPY --from=manifest /repo/package.json ./
# Installs the pnpm version set in package.json.
RUN corepack enable && corepack install
COPY apps/web/package.json apps/web/
# What pnpm downloads stays out of the layers and is shared by every installation, the one of the api included.
RUN --mount=type=cache,id=florize-pnpm,target=/pnpm \
  pnpm install --frozen-lockfile --filter @florize/web
COPY tsconfig.base.json ./
COPY apps/web apps/web
RUN pnpm --filter @florize/web build

FROM node:24.24-bookworm-slim AS runtime
# The server listens only on the name of the container unless HOSTNAME says otherwise.
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /repo
COPY --from=build /repo/apps/web/.next/standalone ./
# The standalone output leaves out the files that the browser asks for.
COPY --from=build /repo/apps/web/.next/static apps/web/.next/static
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
