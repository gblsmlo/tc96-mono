import { z } from 'zod'

// The table-free surface of `@tc96/shared`: what the admin's browser bundle may import. It imports only zod.

/** The largest id a row holds: ids are Postgres `integer` (int4), and a bigger one would answer 500 at the driver. */
export const MAX_ID = 2147483647

/** An id in a JSON body: a number, an integer from 1 to `MAX_ID`. */
export const idSchema = z.number().int().min(1).max(MAX_ID)

/**
 * An id in a path or a query string, where it arrives as a string: canonical decimal digits only (no leading zero,
 * sign, exponent, hex or space), then the same bounds. `Number()` alone reads `01`, `1e3`, `0x10` and `+1` as ids, and
 * two spellings of one id must not both reach the repository.
 */
export const idParam = z.coerce
  .string()
  .regex(/^[1-9][0-9]*$/)
  .transform(Number)
  .pipe(z.number().int().max(MAX_ID))
