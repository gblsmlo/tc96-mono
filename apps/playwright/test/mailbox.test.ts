import { afterAll, expect, test } from 'bun:test'
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { lastMessage, readMailbox, resetMailbox } from '../src/mailbox'

const scratch = mkdtempSync(join(tmpdir(), 'tc96-e2e-mailbox-'))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

const line = (message: object) => `${JSON.stringify(message)}\n`

test('reads the outbox lines the api log mailer appends, and picks the newest of a kind for an email', () => {
  const file = join(scratch, 'nested', 'outbox.jsonl')
  expect(readMailbox(file)).toEqual([])

  resetMailbox(file)
  appendFileSync(file, line({ kind: 'verification', to: 'a@example.com', url: 'http://x/verify?token=1', token: '1' }))
  appendFileSync(
    file,
    line({
      kind: 'invitation',
      to: 'a@example.com',
      url: 'http://localhost:3200/accept-invitation?id=4',
      invitationId: '4',
      organizationId: '2',
      role: 'admin',
    }),
  )
  appendFileSync(file, line({ kind: 'verification', to: 'a@example.com', url: 'http://x/verify?token=2', token: '2' }))
  const messages = readMailbox(file)

  expect(messages).toHaveLength(3)
  expect(lastMessage(messages, 'verification', 'a@example.com')?.token).toBe('2')
  expect(lastMessage(messages, 'invitation', 'a@example.com')?.invitationId).toBe('4')
  expect(lastMessage(messages, 'reset', 'a@example.com')).toBeUndefined()
  expect(lastMessage(messages, 'verification', 'b@example.com')).toBeUndefined()

  resetMailbox(file)
  expect(readMailbox(file)).toEqual([])
})

test('refuses a line that is not an outbox message', () => {
  const file = join(scratch, 'bad.jsonl')
  resetMailbox(file)
  appendFileSync(file, line({ kind: 'verification', to: 'a@example.com' }))
  expect(() => readMailbox(file)).toThrow()
})
