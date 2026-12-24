# Built from the root of the repository, where the lockfile is.
FROM node:24.24-bookworm-slim AS build
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Installs the pnpm version set in package.json.
RUN corepack enable && corepack install
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter @florize/web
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
