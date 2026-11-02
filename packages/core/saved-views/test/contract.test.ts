import { describe, expect, test } from 'bun:test'
import { createSavedViewBody, renameSavedViewBody, savedViewResponse } from '../src/contract'
import {
  createSavedViewInput,
  listSavedViewsQuery,
  MAX_FILTER_TAGS,
  MAX_SEARCH_LENGTH,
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
    expect(readConfiguration(configuration, 'task')).toEqual(configuration)
    expect(
      readConfiguration({ filters: { tagIds: [1, 2], overdue: true }, sort: null, layout: 'board' }, 'task'),
    ).toEqual({
      filters: { tagIds: [1, 2], overdue: true },
      sort: null,
      layout: 'board',
    })
  })

  test('C19: an unknown filter key is dropped, and so is an unknown top-level key', () => {
    const read = readConfiguration({ ...configuration, filters: { status: 'pending', secret: 'x' }, extra: 1 }, 'task')
    expect(read).toEqual(configuration)
    expect(read).not.toHaveProperty('extra')
  })

  test('C19: a non-object gives the default', () => {
    for (const raw of [null, undefined, 'x', 7, [], [configuration], true]) {
      expect(readConfiguration(raw, 'task')).toEqual(fallback)
    }
  })

  test('a stored filter value that breaks its key schema is dropped, the valid ones are kept', () => {
    const read = readConfiguration(
      {
        ...configuration,
        filters: {
          status: { $ne: 'pending' },
          priority: 'high',
          tagIds: [1, 'x', -2],
          search: 'x'.repeat(MAX_SEARCH_LENGTH + 1),
          overdue: false,
        },
      },
      'task',
    )
    expect(read.filters).toEqual({ priority: 'high', overdue: false })
    expect(readConfiguration({ ...configuration, filters: { tagIds: [1, 2], search: ' a ' } }, 'task').filters).toEqual(
      {
        tagIds: [1, 2],
        search: 'a',
      },
    )
  })

  test('a malformed part falls back alone, the rest is kept', () => {
    expect(readConfiguration({ ...configuration, sort: { field: 'dueAt', direction: 'up' } }, 'task').sort).toBeNull()
    expect(readConfiguration({ ...configuration, layout: 3 }, 'task').layout).toBe('list')
    expect(readConfiguration({ ...configuration, filters: 'x' }, 'task').filters).toEqual({})
    expect(readConfiguration({ ...configuration, layout: 3 }, 'task').filters).toEqual(configuration.filters)
  })

  test('a sort field outside the collection is dropped on read: raw column, SQL, __proto__, another collection', () => {
    const sorted = (field: unknown, collection: unknown = 'task') =>
      readConfiguration({ ...configuration, sort: { field, direction: 'asc' } }, collection).sort
    for (const field of [
      'organization_id',
      'due_at',
      'title; drop table tasks',
      "x' or 1=1 --",
      '__proto__',
      'constructor',
    ]) {
      expect(sorted(field)).toBeNull()
    }
    expect(sorted('startsAt')).toBeNull()
    expect(sorted('dueAt', 'note')).toBeNull()
    expect(sorted('updatedAt', 'note')).toEqual({ field: 'updatedAt', direction: 'asc' })
    expect(sorted('dueAt', '__proto__')).toBeNull()
    expect(sorted('dueAt', 'document')).toBeNull()
    expect(
      readConfiguration({ ...configuration, sort: JSON.parse('{"field":"__proto__","direction":"asc"}') }, 'task').sort,
    ).toBeNull()
  })

  test('it is pure: the input is not changed and the answer does not alias it', () => {
    const raw = { filters: { status: 'pending', secret: 1 }, sort: null, layout: 'list' }
    const before = structuredClone(raw)
    const read = readConfiguration(raw, 'task')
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
    const unsorted = { ...configuration, sort: null }
    expect(create.safeParse({ ...valid, collection: 'agenda_entry', configuration: unsorted }).success).toBe(true)
    expect(create.safeParse({ ...valid, collection: 'note', configuration: unsorted }).success).toBe(true)
  })

  test('a document is a record type but not a collection', () => {
    expect(create.safeParse({ ...valid, collection: 'document' }).success).toBe(false)
    expect(listSavedViewsQuery.safeParse({ collection: 'document' }).success).toBe(false)
  })

  test('each filter takes only its own kind of value', () => {
    const filtered = (filters: unknown) => create.safeParse({ ...valid, configuration: { ...configuration, filters } })
    const full = { status: 'pending', priority: 'high', taskType: 'call', tagIds: [1, 2], search: 'x', overdue: true }
    expect(filtered(full).success).toBe(true)
    // A foreign-looking id list: not ints, not positive, too many.
    expect(filtered({ tagIds: ['1', '2'] }).success).toBe(false)
    expect(filtered({ tagIds: [{ $ne: 1 }] }).success).toBe(false)
    expect(filtered({ tagIds: [0, -3] }).success).toBe(false)
    expect(filtered({ tagIds: Array.from({ length: MAX_FILTER_TAGS + 1 }, (_, i) => i + 1) }).success).toBe(false)
    // An operator object where a scalar belongs.
    expect(filtered({ status: { $ne: 'pending' } }).success).toBe(false)
    expect(filtered({ search: { contains: 'x' } }).success).toBe(false)
    expect(filtered({ overdue: 'yes' }).success).toBe(false)
    // A value outside the vocabulary, and an oversize string.
    expect(filtered({ status: 'archived' }).success).toBe(false)
    expect(filtered({ priority: 'critical' }).success).toBe(false)
    expect(filtered({ taskType: 'nap' }).success).toBe(false)
    expect(filtered({ search: 'x'.repeat(MAX_SEARCH_LENGTH + 1) }).success).toBe(false)
    expect(filtered({ search: 'x'.repeat(MAX_SEARCH_LENGTH) }).success).toBe(true)
  })

  test('an unknown filter, an empty name and a malformed configuration are refused', () => {
    expect(create.safeParse({ ...valid, configuration: { ...configuration, filters: { secret: 1 } } }).success).toBe(
      false,
    )
    expect(create.safeParse({ ...valid, name: '  ' }).success).toBe(false)
    expect(create.safeParse({ ...valid, configuration: 'x' }).success).toBe(false)
    expect(create.safeParse({ ...valid, configuration: { ...configuration, layout: '' } }).success).toBe(false)
  })

  test("the sort field is one of the collection's own, never a raw column, a fragment or __proto__", () => {
    const sorted = (collection: string, field: unknown) =>
      create.safeParse({ ...valid, collection, configuration: { ...configuration, sort: { field, direction: 'asc' } } })
    expect(sorted('task', 'title').success).toBe(true)
    expect(sorted('task', 'createdAt').success).toBe(true)
    expect(sorted('agenda_entry', 'startsAt').success).toBe(true)
    expect(sorted('note', 'updatedAt').success).toBe(true)
    for (const field of [
      'organization_id',
      'due_at',
      'title; drop table tasks',
      "x' or 1=1 --",
      '__proto__',
      'constructor',
      '',
    ]) {
      expect(sorted('task', field).success).toBe(false)
    }
    // Another collection's field is refused too, and the path names the field.
    expect(sorted('task', 'startsAt').success).toBe(false)
    expect(sorted('note', 'dueAt').success).toBe(false)
    expect(sorted('agenda_entry', 'updatedAt').success).toBe(false)
    const refused = sorted('task', 'organization_id')
    expect(refused.error?.issues.some((issue) => issue.path.join('.') === 'configuration.sort.field')).toBe(true)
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
