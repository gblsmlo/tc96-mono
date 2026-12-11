# Built from the repository root: docker build -f apps/admin/Dockerfile .
FROM oven/bun:1.4.5-alpine
WORKDIR /srv/tc96
COPY . .
RUN bun install --frozen-lockfile --filter @tc96/admin
WORKDIR /srv/tc96/apps/admin
RUN bun run build
ENV PORT=4000
EXPOSE 4000
USER bun
CMD ["bun", ".output/server/index.mjs"]
