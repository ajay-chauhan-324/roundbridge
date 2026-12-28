# syntax=docker/dockerfile:1

# ---- dependencies (including dev tools for build and tests) ----
FROM node:26-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---- compile TypeScript ----
FROM deps AS build
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---- test image: `docker compose --profile test run --rm server-tests` ----
FROM build AS test
ENV NODE_ENV=test
CMD ["npm", "test"]

# ---- runtime image ----
FROM node:26-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/dist ./dist
# Resumes and photos are stored on local disk under /app/uploads (mount a volume there).
RUN mkdir -p uploads && chown -R node:node uploads
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/api/v1/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
# Run node directly (not through npm) so SIGTERM reaches the server's graceful shutdown.
CMD ["node", "dist/server.js"]
