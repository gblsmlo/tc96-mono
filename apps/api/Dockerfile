# Built from the repository root: docker build -f apps/api/Dockerfile .
FROM oven/bun:1.4.5-alpine AS build
WORKDIR /srv/tc96
COPY . .
RUN bun install --frozen-lockfile --production --filter @tc96/api
WORKDIR /srv/tc96/apps/api
RUN bun run build

# The bundle carries its dependencies. Migrations run before, from the @tc96/database image.
FROM oven/bun:1.4.5-alpine
# Not /app: Bun SQL treats /<database name> as a Unix socket when that path exists.
WORKDIR /srv/tc96/api
COPY --from=build /srv/tc96/apps/api/dist dist
# Production also for Better Auth, which reads NODE_ENV itself (rate limit, secure cookies); the api's env defaults to
# it anyway, but not every library does.
ENV NODE_ENV=production
ENV PORT=3001
EXPOSE 3001
USER bun
CMD ["bun", "dist/index.js"]
