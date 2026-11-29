# ==============================================================================
# PulseFleet - Condense Custom Transform image
#
# Build context: REPOSITORY ROOT (required by the Condense deployment workflow).
# This image builds ONLY the `condense/custom-transform` npm workspace, using the
# repository's root package.json + package-lock.json (lockfileVersion 3,
# npm workspaces) so dependency versions stay pinned.
#
# Runtime: Node.js 20 (NOT Python).
#
# Build:
#   docker build -t pulsefleet-condense-transform .
#
# Run (local Kafka pipeline):
#   docker run --env-file condense/custom-transform/.env pulsefleet-condense-transform
# ==============================================================================

# --- Build stage --------------------------------------------------------------
FROM node:20-alpine AS build
WORKDIR /app

# Root workspace manifests drive the lockfile-pinned install.
COPY package.json package-lock.json ./

# Only the transform workspace's package.json is needed for the scoped install.
COPY condense/custom-transform/package.json ./condense/custom-transform/package.json

# Install ONLY the transform workspace (+ its deps), pinned by the root lockfile.
# --include-workspace-root=false prevents pulling unrelated root deps.
RUN npm ci \
    --workspace=condense/custom-transform \
    --include-workspace-root=false \
    --no-audit --no-fund

# TypeScript sources + compiler config for the transform workspace only.
COPY condense/custom-transform/tsconfig.json ./condense/custom-transform/tsconfig.json
COPY condense/custom-transform/src ./condense/custom-transform/src

# Compile TypeScript -> dist/ (emits index.js, localKafkaRunner.js, transformer.js).
RUN npm --workspace=condense/custom-transform run build

# Prune dev dependencies from the installed tree for the runtime copy.
# Verified to exit 0 (no error suppression needed) with this workspace layout.
RUN npm prune --omit=dev \
    --workspace=condense/custom-transform \
    --include-workspace-root=false --no-audit --no-fund

# --- Runtime stage ------------------------------------------------------------
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

# Production node_modules for the transform workspace.
# NOTE: npm workspaces hoist dependencies to the ROOT node_modules, so there is
# no condense/custom-transform/node_modules to copy. Copying the root tree is
# what actually makes `kafkajs`/`dotenv` resolvable at runtime.
COPY --from=build /app/node_modules ./node_modules

# Transform manifest + compiled output.
COPY --from=build /app/condense/custom-transform/package.json ./condense/custom-transform/package.json
COPY --from=build /app/condense/custom-transform/dist ./condense/custom-transform/dist

# Run as non-root.
USER node

# Runtime entrypoint = the Kafka consumer/producer pipeline runner.
# (Matches the workspace `start` script: node dist/localKafkaRunner.js.)
# The STDIN handler (dist/index.js) remains available via `start:handler`,
# but is NOT assumed to be a native Condense runtime contract.
WORKDIR /app/condense/custom-transform
CMD ["node", "dist/localKafkaRunner.js"]
