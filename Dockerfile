# The production image (ADR 0010): one Node process, in which Koa serves the client's build, the api under /api and
# the MCP server under /mcp. The CI builds it for amd64 and arm64. To build it on this machine:
#
#   docker build --build-arg APP_VERSION=local -t menu:local .
#
# The JavaScript is built once, on the CPU of the machine that runs the build (BUILDPLATFORM), because it is the same
# for every CPU. The last stage, the one per platform, only copies, so a build for both platforms emulates nothing.

# The official Node image in the Debian slim variant (ADR 0009), pinned by the digest of its multi-platform index.
ARG NODE_IMAGE=node:26.15.0-trixie-slim@sha256:d1bc497dd8ceb2b022365a924f667bca16d1cfe64079911ede70f426a8346818

FROM --platform=$BUILDPLATFORM ${NODE_IMAGE} AS build
# Every RUN stops at the first command that fails, one inside a pipe included.
SHELL ["/bin/bash", "-o", "errexit", "-o", "nounset", "-o", "pipefail", "-c"]
WORKDIR /src
# `npm ci` runs `prepare`, which would install the git hooks: there is no git here.
ENV HUSKY=0
# The manifests first, so the install comes from the cache until a dependency changes.
COPY package.json package-lock.json .npmrc ./
COPY dto/package.json dto/
COPY api/package.json api/
COPY client/package.json client/
RUN npm ci --no-audit --no-fund
COPY . .
# The page says which release it is, and the app starts again when the api answers from another one (ADR 0023). The build
# stops here when the page has no place for it.
ARG APP_VERSION
RUN sed -i "s|<meta name=\"release\" content=\"dev\" />|<meta name=\"release\" content=\"${APP_VERSION}\" />|" client/src/index.html \
  && grep --quiet "<meta name=\"release\" content=\"${APP_VERSION}\" />" client/src/index.html \
  && npm run build
# The api's production dependencies alone, for the last stage. They are installed for the CPU of this stage and copied
# to every platform, so none may be a native addon: a `.node` file stops the build here. The day one is needed, this
# install moves to a stage that runs on the target platform. No install script runs: they build native addons, there
# must be none, and the root's `prepare` needs husky, a dev dependency.
RUN npm ci --omit=dev --workspace=api --ignore-scripts --no-audit --no-fund \
  && native="$(find node_modules -name '*.node' -print)" \
  && if [[ -n "${native}" ]]; then echo "Native addons among the production dependencies: ${native}" >&2; exit 1; fi

FROM ${NODE_IMAGE}
# The commit the image is built from, which GET /api/health and the header of every answer say. It has no default:
# without it the build has already stopped, above.
ARG APP_VERSION
# The MCP server's token is read from the file where compose mounts the secret `menu_mcp_token` (compose.yaml): a secret
# goes in a file, never in a variable, which `docker inspect` shows to whoever can reach Docker.
ENV NODE_ENV=production \
  PORT=3000 \
  LOG_LEVEL=info \
  APP_VERSION=${APP_VERSION} \
  MENU_CLIENT_DIR=/app/client \
  MENU_MCP_TOKEN_FILE=/run/secrets/menu_mcp_token
WORKDIR /app
COPY --from=build /src/node_modules node_modules
COPY --from=build /src/dto/package.json dto/
COPY --from=build /src/dto/dist dto/dist
COPY --from=build /src/api/package.json api/
COPY --from=build /src/api/dist api/dist
COPY --from=build /src/client/dist/browser client
# The files belong to root and the process runs as `node`, so it cannot change them; the compose file also makes the
# filesystem read-only.
USER node
EXPOSE 3000
# Healthy when GET /api/health answers 2xx, which it does only when the api and its database are up; a redirect counts
# as not healthy.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "--eval", "fetch(`http://127.0.0.1:${process.env.PORT}/api/health`, { redirect: 'manual' }).then(response => process.exit(response.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "--enable-source-maps", "api/dist/server.js"]
