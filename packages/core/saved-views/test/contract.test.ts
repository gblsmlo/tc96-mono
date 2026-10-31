import { describe, expect, test } from 'bun:test'
import { createSavedViewBody, renameSavedViewBody, savedViewResponse } from '../src/contract'
import {
  createSavedViewInput,
  listSavedViewsQuery,
  readConfiguration,
  renameSavedViewInput,
  savedViewParams,
  type SavedViewConfiguration,
} from '../src/contract/query'

const configuration: SavedViewConfiguration = {
  filters: { status: 'pending' },
  sort: { field: 'dueAt', direction: 'asc' },
  layout: 'list',
}
const fallback = { filters: {}, sort: null, layout: 'list' }

describe('readConfiguration (AC-43)', () => {
  test('C19: known keys are kept', () => {
    expect(readConfiguration(configuration)).toEqual(configuration)
    expect(readConfiguration({ filters: { tagIds: [1, 2], overdue: true }, sort: null, layout: 'board' })).toEqual({
      filters: { tagIds: [1, 2], overdue: true },
      sort: null,
      layout: 'board',
    })
  })

  test('C19: an unknown filter key is dropped, and so is an unknown top-level key', () => {
    const read = readConfiguration({ ...configuration, filters: { status: 'pending', secret: 'x' }, extra: 1 })
    expect(read).toEqual(configuration)
    expect(read).not.toHaveProperty('extra')
  })

  test('C19: a non-object gives the default', () => {
    for (const raw of [null, undefined, 'x', 7, [], [configuration], true]) {
      expect(readConfiguration(raw)).toEqual(fallback)
    }
  })

  test('a malformed part falls back alone, the rest is kept', () => {
    expect(readConfiguration({ ...configuration, sort: { field: 'dueAt', direction: 'up' } }).sort).toBeNull()
    expect(readConfiguration({ ...configuration, layout: 3 }).layout).toBe('list')
    expect(readConfiguration({ ...configuration, filters: 'x' }).filters).toEqual({})
    expect(readConfiguration({ ...configuration, layout: 3 }).filters).toEqual(configuration.filters)
  })

  test('it is pure: the input is not changed and the answer does not alias it', () => {
    const raw = { filters: { status: 'pending', secret: 1 }, sort: null, layout: 'list' }
    const before = structuredClone(raw)
    const read = readConfiguration(raw)
    expect(raw).toEqual(before)
    expect(read.filters).not.toBe(raw.filters)
  })
})

describe.each([
  ['input', createSavedViewInput, renameSavedViewInput],
  ['body', createSavedViewBody, renameSavedViewBody],
] as const)('saved view writes, %s', (_name, create, rename) => {
  const valid = { name: ' Open tasks ', collection: 'task', configuration }

  test('create trims the name and keeps the configuration', () => {
    const parsed = create.parse(valid)
    expect(parsed.name).toBe('Open tasks')
    expect(parsed.configuration).toEqual(configuration)
  })

  test('a collection that is not a record type is refused', () => {
    expect(create.safeParse({ ...valid, collection: 'nothing' }).success).toBe(false)
    expect(create.safeParse({ ...valid, collection: 'agenda_entry' }).success).toBe(true)
    expect(create.safeParse({ ...valid, collection: 'note' }).success).toBe(true)
  })

  test('an unknown filter, an empty name and a malformed configuration are refused', () => {
    expect(create.safeParse({ ...valid, configuration: { ...configuration, filters: { secret: 1 } } }).success).toBe(
      false,
    )
    expect(create.safeParse({ ...valid, name: '  ' }).success).toBe(false)
    expect(create.safeParse({ ...valid, configuration: 'x' }).success).toBe(false)
    expect(create.safeParse({ ...valid, configuration: { ...configuration, layout: '' } }).success).toBe(false)
  })

  test('the owner and the workspace are not the client to send', () => {
    for (const extra of [{ ownerUserId: 1 }, { organizationId: 1 }, { id: 1 }]) {
      expect(create.safeParse({ ...valid, ...extra }).success).toBe(false)
    }
  })

  test('rename takes a name and nothing else', () => {
    expect(rename.parse({ name: ' New ' }).name).toBe('New')
    expect(rename.safeParse({}).success).toBe(false)
    expect(rename.safeParse({ name: 'New', collection: 'note' }).success).toBe(false)
  })
})

describe('saved view query, params and response', () => {
  test('the list takes one collection', () => {
    expect(listSavedViewsQuery.parse({ collection: 'note' })).toEqual({ collection: 'note' })
    expect(listSavedViewsQuery.safeParse({}).success).toBe(false)
    expect(listSavedViewsQuery.safeParse({ collection: 'nothing' }).success).toBe(false)
  })

  test('the id is coerced from the path and must be positive', () => {
    expect(savedViewParams.parse({ id: '4' }).id).toBe(4)
    expect(savedViewParams.safeParse({ id: '-1' }).success).toBe(false)
  })

  test('the response carries id, name, collection and configuration, never the owner', () => {
    expect(Object.keys(savedViewResponse.shape).sort()).toEqual(['collection', 'configuration', 'id', 'name'])
  })
})
