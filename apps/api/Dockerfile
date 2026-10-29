# Built from the repository root: docker build -f apps/api/Dockerfile .
FROM oven/bun:1.3.14-alpine AS build
WORKDIR /srv/tc96
COPY . .
RUN bun install --frozen-lockfile --production --filter @tc96/api
WORKDIR /srv/tc96/apps/api
RUN bun run build

# The bundle carries its dependencies. Migrations run before, from the @tc96/database image.
FROM oven/bun:1.3.14-alpine
# Not /app: Bun SQL treats /<database name> as a Unix socket when that path exists.
WORKDIR /srv/tc96/api
COPY --from=build /srv/tc96/apps/api/dist dist
ENV PORT=3000
EXPOSE 3000
USER bun
CMD ["bun", "dist/index.js"]
