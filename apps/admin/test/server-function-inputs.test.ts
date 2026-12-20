import { describe, expect, test } from 'bun:test'
import { sessionInput } from '../src/features/auth/functions/auth.functions'
import { invitationInput } from '../src/features/organization/functions/organization.functions'
import { updateUserInput } from '../src/features/users/functions/users.functions'

const issueOf = (result: { success: boolean; error?: { issues: Array<{ code: string; path: PropertyKey[] }> } }) => {
  const [issue] = result.error?.issues ?? []
  return { code: issue?.code, path: issue?.path }
}

describe('updateUserInput', () => {
  test('refuses an email next to the name, instead of dropping it', () => {
    const result = updateUserInput.safeParse({ id: 1, name: 'Ana Lima', email: 'other@example.com' })
    expect(issueOf(result)).toEqual({ code: 'unrecognized_keys', path: [] })
  })

  test("takes the users contract's name rule: trimmed, at least 2 characters", () => {
    expect(updateUserInput.parse({ id: 1, name: '  Ana Lima  ' })).toEqual({ id: 1, name: 'Ana Lima' })
    expect(issueOf(updateUserInput.safeParse({ id: 1, name: ' A ' }))).toEqual({ code: 'too_small', path: ['name'] })
  })
})

describe('the other server-function inputs', () => {
  test.each([
    ['invitationInput', invitationInput, { email: 'ana@example.com', role: 'member', organizationId: '7' }],
    ['sessionInput', sessionInput, { returnTo: '/users', extra: true }],
  ] as const)('%s refuses an unknown key', (_name, schema, input) => {
    expect(issueOf(schema.safeParse(input))).toEqual({ code: 'unrecognized_keys', path: [] })
  })
})
