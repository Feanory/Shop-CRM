# Build context: repo root (docker build -f apps/api/Dockerfile .)
FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/mcp/package.json apps/mcp/
COPY packages/shared/package.json packages/shared/
# Prisma schema/config are needed by the `prisma generate` postinstall.
COPY apps/api/prisma apps/api/prisma
COPY apps/api/prisma.config.ts apps/api/
RUN npm ci
COPY tsconfig.base.json ./
# The API imports @crm/shared at runtime too (system-notes), so the final stage also copies packages/shared.
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build -w api && npm prune --omit=dev

FROM node:26-slim
ENV NODE_ENV=production PORT=3000
WORKDIR /app
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/package.json ./
COPY --from=build /app/apps/api/package.json apps/api/
COPY --from=build /app/apps/api/node_modules apps/api/node_modules
# node_modules/@crm/shared is a link to this folder; without it the runtime import cannot resolve.
COPY --from=build /app/packages/shared packages/shared
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/api/prisma apps/api/prisma
COPY --from=build /app/apps/api/prisma.config.ts apps/api/
WORKDIR /app/apps/api
EXPOSE 3000
# The image ships read-only app files; run as the unprivileged user from the node image.
USER node
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && node dist/main.js"]
