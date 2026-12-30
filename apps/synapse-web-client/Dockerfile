# syntax=docker/dockerfile:1
# Production image for the React Router server. The build context is the repository root, because the app
# builds its workspace dependencies first:
#   docker build -f apps/synapse-web-client/Dockerfile --build-arg VITE_MODE=staging .
# Dockerfile.dockerignore (next to this file) is the ignore file BuildKit uses for that context.

ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-slim AS build
# production | staging | development: picks the app's .env.<mode> file (the Synapse stack the build talks to)
ARG VITE_MODE=production
# Java runs the OpenAPI generator that the synapse-client build generates its sources with
RUN apt-get update \
  && apt-get install --yes --no-install-recommends openjdk-17-jre-headless \
  && rm -rf /var/lib/apt/lists/*
ENV PNPM_HOME=/pnpm \
  PATH=/pnpm:$PATH \
  HUSKY=0 \
  NX_DAEMON=false \
  NX_NO_CLOUD=true \
  NODE_OPTIONS=--max-old-space-size=6144
# The pnpm version comes from the root package.json packageManager field
RUN corepack enable
WORKDIR /repo

# Downloads packages from the lockfile alone, so this layer is reused until the lockfile changes
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm fetch --frozen-lockfile

COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm install --frozen-lockfile --offline
# The same command CI uses for the other apps; Nx builds the workspace dependencies first
RUN pnpm nx run synapse-web-client:build --mode=${VITE_MODE}
# Production dependencies only, with the workspace packages (synapse-react-client, …) copied in rather than linked
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
  pnpm --filter synapse-web-client deploy --prod --config.inject-workspace-packages=true /deploy

FROM node:${NODE_VERSION}-slim AS runtime
ENV NODE_ENV=production \
  PORT=3000
WORKDIR /app
# Owned by root and run as the image's unprivileged node user, so the process can't rewrite its own code
COPY --from=build /deploy/package.json ./package.json
COPY --from=build /deploy/node_modules ./node_modules
COPY --from=build /repo/apps/synapse-web-client/server.js ./server.js
COPY --from=build /repo/apps/synapse-web-client/server ./server
COPY --from=build /repo/apps/synapse-web-client/build ./build
# Fails the image build when the server or its bundle imports a package the production install left out
RUN node --input-type=module -e "await import('./server/createApp.js'); await import('./build/server/index.js')"
USER node
EXPOSE 3000
# The slim image has no curl
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "require('node:http').get({ host: '127.0.0.1', port: process.env.PORT, path: '/healthz' }, response => process.exit(response.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"]
CMD ["node", "server.js"]
