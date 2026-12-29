# Builds the app into one image. The database is separate. See DEPLOY.md.
FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/web/prisma apps/web/prisma
RUN npm ci
COPY apps/web apps/web
RUN npm run build && npm prune --omit=dev

FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/* \
  && mkdir /backups && chown node /backups
ENV NODE_ENV=production BACKUP_DIR=/backups
COPY --from=build --chown=node /app ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --start-period=60s CMD node -e "fetch('http://localhost:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
WORKDIR /app/apps/web
# Updates the tables, then starts.
CMD ["sh", "-c", "npm run migrate && exec npm run start"]
