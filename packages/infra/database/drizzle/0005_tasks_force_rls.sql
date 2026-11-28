-- tasks is a tenant table: drizzle-kit writes ENABLE, never FORCE (see the package README, "Tabela de tenant").
ALTER TABLE "tasks" FORCE ROW LEVEL SECURITY;
