# Migration image, built from the root: docker build -f packages/infra/database/Dockerfile .
# Runs once per deploy, before the api, and exits.
FROM oven/bun:1.3.14-alpine
WORKDIR /srv/tc96
COPY . .
# Not --production: drizzle-kit and postgres.js are dev dependencies, kept out of the apps' installs.
RUN bun install --frozen-lockfile --filter @tc96/database
WORKDIR /srv/tc96/packages/infra/database
USER bun
CMD ["bun", "run", "db:migrate"]
