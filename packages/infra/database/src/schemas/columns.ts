import { timestamp } from 'drizzle-orm/pg-core'

// Shared by every table; not exported from the index, since it is no table.
export const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
}
