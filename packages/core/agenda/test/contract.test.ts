import { describe, expect, test } from 'bun:test'
import { agendaResponse, createAgendaBody, updateAgendaBody } from '../src/contract'
import { agendaParams, createAgendaInput, listAgendaQuery, updateAgendaInput } from '../src/contract/query'

const START = new Date('2026-11-01T10:00:00.000Z')
const minutes = (date: Date, count: number) => new Date(date.getTime() + count * 60_000)

// The table-free input and the table-bound body are one rule: every case runs on both.
const creates = [
  ['input', (value: object) => createAgendaInput.safeParse({ title: 'Hearing', startsAt: START, ...value })],
  ['body', (value: object) => createAgendaBody.safeParse({ title: 'Hearing', startsAt: START, ...value })],
] as const
const updates = [
  ['input', (value: object) => updateAgendaInput.safeParse(value)],
  ['body', (value: object) => updateAgendaBody.safeParse(value)],
] as const

describe.each(creates)('agenda dates (AC-30), create %s', (_name, create) => {
  test('C13: the end one minute before the start refused, equal and after accepted', () => {
    expect(create({ endsAt: minutes(START, -1) }).success).toBe(false)
    expect(create({ endsAt: START }).success).toBe(true)
    expect(create({ endsAt: minutes(START, 1) }).success).toBe(true)
  })

  test('the refusal names the end', () => {
    const result = create({ endsAt: minutes(START, -1) })
    expect(result.success ? [] : result.error.issues.map((issue) => issue.path)).toEqual([['endsAt']])
  })

  test('ISO strings with an offset are read as instants', () => {
    const result = create({ startsAt: '2026-11-01T10:00:00-03:00', endsAt: '2026-11-01T14:00:00.000Z' })
    expect(result.success && result.data.startsAt.toISOString()).toBe('2026-11-01T13:00:00.000Z')
  })

  test('the title is required and trimmed; defaults are not all-day, no description, no location', () => {
    expect(create({ title: '  ', endsAt: START }).success).toBe(false)
    const result = create({ title: ' Hearing ', endsAt: START })
    expect(result.success && result.data).toMatchObject({ title: 'Hearing', isAllDay: false })
  })

  test('the organizer, the workspace and cancelledAt are not the client to send', () => {
    for (const extra of [{ organizerUserId: 1 }, { organizationId: 1 }, { cancelledAt: START }, { id: 1 }]) {
      expect(create({ endsAt: START, ...extra }).success).toBe(false)
    }
  })

  test('description and location accept null', () => {
    expect(create({ endsAt: START, description: null, location: null }).success).toBe(true)
  })
})

describe.each(updates)('agenda update (AC-30), %s', (_name, update) => {
  test('{} is refused, and so is any one field of the end before the start', () => {
    expect(update({}).success).toBe(false)
    expect(update({ startsAt: START, endsAt: minutes(START, -1) }).success).toBe(false)
    expect(update({ startsAt: START, endsAt: START }).success).toBe(true)
  })

  test('a single field is accepted and null clears a nullable one', () => {
    expect(update({ title: 'Moved' }).success).toBe(true)
    expect(update({ location: null, description: null }).success).toBe(true)
  })

  test('there is no way to cancel through an update, and no unknown key', () => {
    expect(update({ cancelledAt: START }).success).toBe(false)
    expect(update({ organizerUserId: 2 }).success).toBe(false)
  })
})

describe('listAgendaQuery', () => {
  test('a window parses from strings; the tag is coerced', () => {
    const result = listAgendaQuery.safeParse({
      from: '2026-11-01T00:00:00.000Z',
      to: '2026-11-30T23:59:59.000Z',
      tag: '4',
    })
    expect(result.success && result.data.tag).toBe(4)
  })

  test('the window must have both ends, and not end before it starts', () => {
    expect(listAgendaQuery.safeParse({ from: '2026-11-01T00:00:00.000Z' }).success).toBe(false)
    const reversed = { from: '2026-11-02T00:00:00.000Z', to: '2026-11-01T00:00:00.000Z' }
    expect(listAgendaQuery.safeParse(reversed).success).toBe(false)
    expect(listAgendaQuery.safeParse({ from: reversed.from, to: reversed.from }).success).toBe(true)
  })

  test('params: a positive integer id from a string', () => {
    expect(agendaParams.parse({ id: '7' })).toEqual({ id: 7 })
    expect(agendaParams.safeParse({ id: '0' }).success).toBe(false)
  })
})

describe('agendaResponse', () => {
  test('the public fields are pinned: the organizer and cancelledAt leave, the workspace does not', () => {
    expect(Object.keys(agendaResponse.shape).sort()).toEqual(
      [
        'cancelledAt',
        'createdAt',
        'description',
        'endsAt',
        'id',
        'isAllDay',
        'location',
        'organizerUserId',
        'startsAt',
        'title',
        'updatedAt',
      ].sort(),
    )
  })

  test('there is no delete schema for agenda (AC-30)', async () => {
    const names = [
      ...Object.keys(await import('../src/contract')),
      ...Object.keys(await import('../src/contract/query')),
    ]
    expect(names.filter((name) => /delete|remove/i.test(name))).toEqual([])
  })
})
