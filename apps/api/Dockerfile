# Built from the root of the repository, where the lockfile is.
FROM node:24.24-bookworm-slim AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Installs the pnpm version set in package.json.
RUN corepack enable && corepack install
COPY apps/api/package.json apps/api/

FROM base AS dependencies
RUN pnpm install --frozen-lockfile --filter @florize/api

FROM dependencies AS build
COPY tsconfig.base.json ./
COPY apps/api apps/api
RUN pnpm --filter @florize/api build

FROM base AS production-dependencies
# The Prisma CLI and TypeScript are optional peers of the client: without --no-optional they come too.
RUN pnpm install --frozen-lockfile --filter @florize/api --prod --no-optional

# Applies the migrations and ends. It needs the Prisma CLI, a development dependency.
FROM node:24.24-bookworm-slim AS migrate
WORKDIR /repo/apps/api
COPY --from=dependencies /repo/node_modules /repo/node_modules
COPY --from=dependencies /repo/apps/api/node_modules ./node_modules
COPY apps/api/package.json apps/api/prisma.config.ts ./
COPY apps/api/prisma ./prisma
USER node
CMD ["node_modules/.bin/prisma", "migrate", "deploy"]

# The api. The worker is the same image with the command `node dist/worker.js`.
FROM node:24.24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /repo/apps/api
COPY --from=production-dependencies /repo/node_modules /repo/node_modules
COPY --from=production-dependencies /repo/apps/api/node_modules ./node_modules
COPY --from=build /repo/apps/api/dist ./dist
COPY apps/api/package.json ./
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]
