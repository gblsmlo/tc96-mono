import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { z } from 'zod'

/**
 * The outbox of the api's development log mailer during a run (AUTH-03): `web-servers.ts` passes it to the api as
 * `MAIL_OUTBOX_FILE`, and the mailer appends one JSON line per message it would have sent. Gitignored (`.mail/`).
 * The api never writes it in production: there the log mailer is not even built.
 */
export const MAIL_OUTBOX_FILE = join(import.meta.dirname, '..', '.mail', 'outbox.jsonl')

/** One line of the outbox: `OutboxMessage` of `apps/api/src/utils/mail/log-mailer.ts`, read back. */
const outboxMessage = z.discriminatedUnion('kind', [
  z.object({ kind: z.enum(['verification', 'reset']), to: z.string(), url: z.url(), token: z.string() }),
  z.object({
    kind: z.literal('invitation'),
    to: z.string(),
    url: z.url(),
    invitationId: z.string(),
    organizationId: z.string(),
    role: z.string(),
  }),
])

export type OutboxMessage = z.infer<typeof outboxMessage>

/** Empties the outbox (the global setup does it once per run, as it recreates the database). */
export const resetMailbox = (file = MAIL_OUTBOX_FILE) => {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, '')
}

/** Every message of the outbox, oldest first; `[]` when the file does not exist yet. */
export const readMailbox = (file = MAIL_OUTBOX_FILE): OutboxMessage[] =>
  existsSync(file)
    ? readFileSync(file, 'utf8')
        .split('\n')
        .filter((line) => line.trim() !== '')
        .map((line) => outboxMessage.parse(JSON.parse(line)))
    : []

/** The newest message of `kind` sent to `to`, or `undefined`. */
export const lastMessage = <K extends OutboxMessage['kind']>(
  messages: readonly OutboxMessage[],
  kind: K,
  to: string,
): (OutboxMessage & { kind: K }) | undefined =>
  messages.findLast((message): message is OutboxMessage & { kind: K } => message.kind === kind && message.to === to)
