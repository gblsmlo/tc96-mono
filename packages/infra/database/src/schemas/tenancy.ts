import { type BuildExtraConfigColumns, sql } from 'drizzle-orm'
import {
  index,
  integer,
  type PgColumnBuilderBase,
  pgPolicy,
  pgTable,
  type PgTableExtraConfigValue,
} from 'drizzle-orm/pg-core'
import { organizations } from './auth'

export const APP_ROLE = 'tc96_app'
export const ORGANIZATION_SETTING = 'app.organization_id'

// current_setting(..., true) answers '' (not NULL) after the transaction that set it ends.
const currentOrganization = sql.raw(`nullif(current_setting('${ORGANIZATION_SETTING}', true), '')::integer`)

const tenantColumns = {
  organizationId: integer()
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' }),
}

/**
 * A table owned by one organization: adds `organizationId` (not null, FK cascade, indexed) and the
 * RLS policy that matches it to the `app.organization_id` setting of the transaction. drizzle-kit
 * emits ENABLE but not FORCE: each tenant table also needs a custom migration with
 * `ALTER TABLE "<name>" FORCE ROW LEVEL SECURITY;` (see the package README).
 */
export function tenantTable<TName extends string, TColumns extends Record<string, PgColumnBuilderBase>>(
  name: TName,
  columns: TColumns,
  extraConfig?: (
    self: BuildExtraConfigColumns<TName, TColumns & typeof tenantColumns, 'pg'>,
  ) => PgTableExtraConfigValue[],
) {
  return pgTable(name, { ...columns, ...tenantColumns }, (table) => [
    index(`${name}_organization_id_idx`).on(table.organizationId),
    pgPolicy(`${name}_tenant_isolation`, {
      for: 'all',
      using: sql`${table.organizationId} = ${currentOrganization}`,
      withCheck: sql`${table.organizationId} = ${currentOrganization}`,
    }),
    ...(extraConfig?.(table) ?? []),
  ])
}
