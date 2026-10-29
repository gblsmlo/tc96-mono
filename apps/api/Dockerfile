# Built from the repository root: docker build -f apps/api/Dockerfile .
FROM oven/bun:1.3.14-alpine
# Not /app: Bun SQL treats /<database name> as a Unix socket when that path exists.
WORKDIR /srv/tc96
COPY . .
RUN bun install --frozen-lockfile --production --filter @tc96/api
WORKDIR /srv/tc96/apps/api
ENV PORT=3000
EXPOSE 3000
USER bun
# Applies its migrations, then serves.
CMD ["sh", "-c", "bun src/db/migrate.ts && exec bun src/index.ts"]
