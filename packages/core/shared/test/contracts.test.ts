import { describe, expect, test } from 'bun:test'
import * as schema from '@tc96/database/schemas'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// Invariants over the contract of every core package, now and later (I03, I46, I47): each package that keeps
// a `src/contract/` is found by listing `packages/core`, so a new one is held to them with no edit here,
// except where a decision is needed: a fixture for a new write input, the pgEnum of a new vocabulary.

type Module = Record<string, unknown>
type Zod = { safeParse(input: unknown): { success: boolean; data?: unknown } }

const coreRoot = join(import.meta.dir, '..', '..')
const packages = readdirSync(coreRoot).filter((name) => existsSync(join(coreRoot, name, 'src', 'contract')))

const load = async (pkg: string, file: string): Promise<Module | undefined> => {
  const path = join(coreRoot, pkg, 'src', 'contract', file)
  return existsSync(path) ? ((await import(path)) as Module) : undefined
}

const isSchema = (value: unknown): value is Zod =>
  typeof value === 'object' && value !== null && 'safeParse' in value && typeof value.safeParse === 'function'

// The keys of an object schema, `undefined` for any other kind (a pipe, a union).
const keysOf = (value: unknown): string[] | undefined => {
  const shape = (value as { shape?: Record<string, unknown> }).shape
  return shape ? Object.keys(shape).sort() : undefined
}

const contracts = await Promise.all(
  packages.map(async (pkg) => ({ pkg, index: await load(pkg, 'index.ts'), query: await load(pkg, 'query.ts') })),
)

describe('I03: no request schema carries a workspace key', () => {
  const requestName = /(Body|Query|Params|Input)$/
  const forbidden = ['organizationId', 'organization_id', 'slug']
  // A slug that names a workspace to create, not one that selects a workspace.
  const namesAWorkspace = ['createWorkspaceInput', 'createWorkspaceBody']

  test('there is a contract to check', () => {
    expect(packages).toContain('users')
    expect(packages).toContain('workspaces')
  })

  for (const { pkg, index, query } of contracts) {
    test(`@tc96/${pkg}`, () => {
      const offenders: string[] = []
      for (const [name, value] of Object.entries({ ...index, ...query })) {
        if (!requestName.test(name) || !isSchema(value)) continue
        for (const key of keysOf(value) ?? []) {
          if (forbidden.includes(key) && !(key === 'slug' && namesAWorkspace.includes(name))) {
            offenders.push(`${name}.${key}`)
          }
        }
      }
      expect(offenders).toEqual([])
    })
  }
})

describe('I46: a write input and its door schema are one rule', () => {
  // A valid and an invalid body for each write input. A new input without a row fails, so the author decides.
  const fixtures: Record<string, { valid: unknown[]; invalid: unknown[] }> = {
    createUserInput: {
      valid: [{ name: ' Ada Lovelace ', email: ' ADA@Example.com ' }],
      invalid: [
        {},
        { name: 'A', email: 'ada@example.com' },
        { name: 'Ada', email: 'not-an-email' },
        { name: 'Ada', email: 'ada@example.com', id: 7 },
      ],
    },
    updateUserInput: {
      valid: [{ name: 'Ada King' }, { email: 'ada@example.com' }],
      invalid: [{}, { name: 'A' }, { email: 'nope' }, { id: 1 }],
    },
    createWorkspaceInput: {
      valid: [{ name: ' Studio ', slug: 'studio-1' }],
      invalid: [
        {},
        { name: 'S', slug: 'studio' },
        { name: 'Studio', slug: 'Studio' },
        { name: 'Studio', slug: 'admin' },
        { name: 'Studio', slug: 'studio', organizationId: 1 },
      ],
    },
    renameWorkspaceInput: {
      valid: [{ name: 'Studio' }],
      invalid: [{}, { name: 'S' }, { name: 'Studio', slug: 'other' }],
    },
    memberRoleInput: {
      valid: [{ role: 'admin' }, { role: 'owner' }],
      invalid: [{}, { role: 'root' }, { role: 'admin', userId: 1 }],
    },
    createTaskInput: {
      valid: [
        { title: ' Call the client ' },
        { title: 'Review', taskType: 'meeting', priority: 'high', startAt: '2026-11-01T10:00:00Z' },
      ],
      invalid: [
        {},
        { title: '' },
        { title: 'T', taskType: 'hearing' },
        { title: 'T', status: 'done' },
        { title: 'T', visibility: 'private' },
        { title: 'T', recurrenceFrequency: 'daily', recurrenceInterval: 1 },
        { title: 'T', organizationId: 1 },
      ],
    },
    updateTaskInput: {
      valid: [{ title: 'New title' }, { priority: null }, { status: 'completed' }],
      invalid: [{}, { title: '' }, { priority: 'critical' }, { id: 1 }],
    },
    checklistItemInput: {
      valid: [{ title: ' Send the draft ' }],
      invalid: [{}, { title: '' }, { title: 'Item', taskId: 1 }],
    },
    checklistItemPatchInput: {
      valid: [{ title: 'Renamed' }, { completed: true }],
      invalid: [{}, { title: '' }, { completed: 'yes' }, { taskId: 1 }],
    },
    createAgendaInput: {
      valid: [
        { title: ' Hearing ', startsAt: '2026-11-01T10:00:00Z', endsAt: '2026-11-01T10:00:00Z' },
        { title: 'Day off', startsAt: '2026-11-01T00:00:00Z', endsAt: '2026-11-02T00:00:00Z', isAllDay: true },
      ],
      invalid: [
        {},
        { title: 'E', startsAt: '2026-11-01T10:00:00Z' },
        { title: 'E', startsAt: '2026-11-01T10:00:00Z', endsAt: '2026-11-01T09:59:00Z' },
        { title: 'E', startsAt: '2026-11-01T10:00:00Z', endsAt: '2026-11-01T11:00:00Z', organizerUserId: 1 },
        { title: 'E', startsAt: '2026-11-01T10:00:00Z', endsAt: '2026-11-01T11:00:00Z', cancelledAt: null },
      ],
    },
    updateAgendaInput: {
      valid: [{ title: 'Moved' }, { location: null }],
      invalid: [{}, { title: '' }, { cancelledAt: '2026-11-01T10:00:00Z' }, { organizerUserId: 1 }],
    },
    createNoteInput: {
      valid: [{ title: ' Minutes ', body: [{ type: 'p', children: [{ text: 'Hello', bold: true }] }] }],
      invalid: [
        {},
        { title: 'Minutes' },
        { title: '', body: [] },
        { title: 'Minutes', body: 'text' },
        { title: 'Minutes', body: [], ownerUserId: 1 },
      ],
    },
    updateNoteInput: {
      valid: [{ title: 'Renamed' }, { body: [{ type: 'p', children: [{ text: 'x' }] }] }],
      invalid: [{}, { title: '' }, { body: 'text' }, { ownerUserId: 1 }],
    },
    createLinkInput: {
      valid: [
        { kind: 'link', target: { type: 'note', id: 3 }, name: ' Spec ', url: 'https://example.com/a' },
        { kind: 'link', target: { type: 'task', id: 1 }, name: 'Site', url: 'http://example.com' },
      ],
      invalid: [
        {},
        { kind: 'link', target: { type: 'note', id: 3 }, name: 'Spec', url: 'javascript:alert(1)' },
        { kind: 'link', target: { type: 'note', id: 3 }, name: 'Spec', url: 'ftp://x' },
        { kind: 'link', target: { type: 'nothing', id: 3 }, name: 'Spec', url: 'https://example.com' },
        { kind: 'link', target: { type: 'note', id: 3 }, name: 'Spec', url: 'https://example.com', status: 'pending' },
      ],
    },
    createTagInput: {
      valid: [{ name: ' Alta   prioridade ', color: 'red' }],
      invalid: [
        {},
        { name: 'Urgent' },
        { name: '  ', color: 'red' },
        { name: 'Urgent', color: 'magenta' },
        { name: 'Urgent', color: 'red', normalizedName: 'urgent' },
      ],
    },
    updateTagInput: {
      valid: [{ name: 'Urgent' }, { color: 'blue' }],
      invalid: [{}, { name: '' }, { color: 'magenta' }, { archivedAt: null }],
    },
    recordTagsInput: {
      valid: [{ tagIds: [] }, { tagIds: [1, 2, 3] }],
      invalid: [{}, { tagIds: [1, 1] }, { tagIds: [0] }, { tagIds: Array.from({ length: 21 }, (_, i) => i + 1) }],
    },
    createRecordLinkInput: {
      valid: [{ from: { type: 'task', id: 1 }, to: { type: 'agenda_entry', id: 2 } }],
      invalid: [
        {},
        { from: { type: 'task', id: 1 } },
        { from: { type: 'task', id: 1 }, to: { type: 'task', id: 1 } },
        { from: { type: 'task', id: 1 }, to: { type: 'nothing', id: 2 } },
        { from: { type: 'task', id: 1 }, to: { type: 'note', id: 2 }, organizationId: 1 },
      ],
    },
    createSavedViewInput: {
      valid: [
        {
          name: ' Open tasks ',
          collection: 'task',
          configuration: { filters: { status: 'pending' }, sort: { field: 'dueAt', direction: 'asc' }, layout: 'list' },
        },
      ],
      invalid: [
        {},
        { name: 'V', collection: 'nothing', configuration: { filters: {}, sort: null, layout: 'list' } },
        { name: 'V', collection: 'task', configuration: { filters: { secret: 1 }, sort: null, layout: 'list' } },
        { name: 'V', collection: 'task', configuration: 'x' },
        { name: 'V', collection: 'task', configuration: { filters: {}, sort: null, layout: 'list' }, ownerUserId: 1 },
      ],
    },
    renameSavedViewInput: {
      valid: [{ name: 'Renamed' }],
      invalid: [{}, { name: ' ' }, { name: 'Renamed', collection: 'note' }],
    },
    reserveFileInput: {
      valid: [
        {
          kind: 'file',
          target: { type: 'note', id: 3 },
          name: ' a.pdf ',
          sizeBytes: 0,
          contentType: 'application/pdf',
        },
        {
          kind: 'file',
          target: { type: 'note', id: 3 },
          name: 'b',
          sizeBytes: 5 * 1024 ** 3,
          contentType: 'text/plain',
        },
      ],
      invalid: [
        {},
        { kind: 'file', target: { type: 'note', id: 3 }, name: 'b', sizeBytes: 5 * 1024 ** 3 + 1, contentType: 'x/y' },
        { kind: 'file', target: { type: 'note', id: 3 }, name: 'b', sizeBytes: -1, contentType: 'x/y' },
        { kind: 'file', target: { type: 'note', id: 3 }, name: 'b', sizeBytes: 1 },
        {
          kind: 'file',
          target: { type: 'note', id: 3 },
          name: 'b',
          sizeBytes: 1,
          contentType: 'x/y',
          createdByUserId: 1,
        },
      ],
    },
  }

  for (const { pkg, index, query } of contracts) {
    const inputs = Object.entries(query ?? {}).filter(([name, value]) => name.endsWith('Input') && isSchema(value))
    test.each(inputs.map(([name]) => name))(`@tc96/${pkg}: %s`, (name) => {
      const input = (query as Module)[name] as Zod
      const bodyName = name.replace(/Input$/, 'Body')
      // An alias (`userWriteInput` is `createUserInput`) is judged under the name that has a body.
      const alias = inputs.find(([other, value]) => other !== name && value === input)
      const door = (index as Module)[bodyName]
      if (!door && alias && (index as Module)[alias[0].replace(/Input$/, 'Body')]) return
      expect(door, `${pkg}: ${name} needs a table-bound ${bodyName} in the contract`).toBeDefined()
      expect(keysOf(door), `${name} and ${bodyName} key sets`).toEqual(keysOf(input) as string[])

      const fixture = fixtures[name]
      expect(fixture, `add a valid and an invalid fixture for ${name}`).toBeDefined()
      expect(fixture?.valid.length).toBeGreaterThan(0)
      expect(fixture?.invalid.length).toBeGreaterThan(0)
      for (const body of [...(fixture?.valid ?? []), ...(fixture?.invalid ?? [])]) {
        const fromInput = input.safeParse(body)
        const fromDoor = (door as Zod).safeParse(body)
        expect(fromDoor.success, JSON.stringify(body)).toBe(fromInput.success)
        if (fromInput.success) expect(fromDoor.data).toEqual(fromInput.data)
      }
      for (const body of fixture?.valid ?? []) expect(input.safeParse(body).success).toBe(true)
      for (const body of fixture?.invalid ?? []) expect(input.safeParse(body).success).toBe(false)
    })
  }
})

const records = await load('records', 'record.ts')

describe('I71: every id a request carries is bounded to the int4 range', () => {
  const named = (pkg: string, name: string): Zod => {
    const found = (
      { ...contracts.find((c) => c.pkg === pkg)?.index, ...contracts.find((c) => c.pkg === pkg)?.query } as Module
    )[name]
    if (!isSchema(found)) throw new Error(`${pkg}: ${name} is not a schema`)
    return found
  }
  const window = { from: '2026-11-01T10:00:00Z', to: '2026-11-02T10:00:00Z' }
  const view = (id: number | string) => ({
    name: 'V',
    collection: 'task',
    configuration: { filters: { tagIds: [id] }, sort: null, layout: 'list' },
  })
  const file = (id: number | string) => ({
    kind: 'file',
    target: { type: 'note', id },
    name: 'a',
    sizeBytes: 1,
    contentType: 'x/y',
  })

  // One row per schema that carries an id: the schema, and a request with the id put where it goes.
  const rows: [string, Zod, (id: number | string) => unknown][] = [
    ['tasks: taskParams', named('tasks', 'taskParams'), (id) => ({ id })],
    ['tasks: checklistItemParams id', named('tasks', 'checklistItemParams'), (id) => ({ id, itemId: 1 })],
    ['tasks: checklistItemParams itemId', named('tasks', 'checklistItemParams'), (id) => ({ id: 1, itemId: id })],
    ['tasks: listTasksQuery tag', named('tasks', 'listTasksQuery'), (id) => ({ tag: id })],
    [
      'tasks: createTaskInput assigneeUserId',
      named('tasks', 'createTaskInput'),
      (id) => ({ title: 'T', assigneeUserId: id }),
    ],
    ['tasks: updateTaskInput assigneeUserId', named('tasks', 'updateTaskInput'), (id) => ({ assigneeUserId: id })],
    ['agenda: agendaParams', named('agenda', 'agendaParams'), (id) => ({ id })],
    ['agenda: listAgendaQuery tag', named('agenda', 'listAgendaQuery'), (id) => ({ ...window, tag: id })],
    ['notes: noteParams', named('notes', 'noteParams'), (id) => ({ id })],
    ['links: recordLinkParams', named('links', 'recordLinkParams'), (id) => ({ id })],
    [
      'links: createRecordLinkInput from',
      named('links', 'createRecordLinkInput'),
      (id) => ({ from: { type: 'task', id }, to: { type: 'agenda_entry', id: 2 } }),
    ],
    [
      'links: createRecordLinkInput to',
      named('links', 'createRecordLinkInput'),
      (id) => ({ from: { type: 'task', id: 7 }, to: { type: 'agenda_entry', id } }),
    ],
    ['saved-views: savedViewParams', named('saved-views', 'savedViewParams'), (id) => ({ id })],
    ['saved-views: createSavedViewInput filters.tagIds', named('saved-views', 'createSavedViewInput'), view],
    ['tags: tagParams', named('tags', 'tagParams'), (id) => ({ id })],
    ['tags: recordTagsInput tagIds', named('tags', 'recordTagsInput'), (id) => ({ tagIds: [id] })],
    ['users: userIdParams', named('users', 'userIdParams'), (id) => ({ id })],
    ['workspaces: memberParams', named('workspaces', 'memberParams'), (id) => ({ id })],
    ['documents: documentParams', named('documents', 'documentParams'), (id) => ({ id })],
    [
      'documents: listDocumentsQuery recordId',
      named('documents', 'listDocumentsQuery'),
      (id) => ({ recordType: 'task', recordId: id }),
    ],
    ['documents: reserveFileInput target.id', named('documents', 'reserveFileInput'), file],
    [
      'documents: createLinkInput target.id',
      named('documents', 'createLinkInput'),
      (id) => ({ kind: 'link', target: { type: 'note', id }, name: 'a', url: 'https://example.com' }),
    ],
    ['records: recordRef (table-free)', named('records', 'recordRef'), (id) => ({ type: 'task', id })],
    ['records: recordRef (table-bound)', (records as Module).recordRef as Zod, (id) => ({ type: 'task', id })],
    ['records: recordRefParams', (records as Module).recordRefParams as Zod, (id) => ({ type: 'task', id })],
  ]

  test('there is a row for every package that reads an id', () => {
    expect(rows.length).toBeGreaterThan(20)
    for (const [, schemaOfRow] of rows) expect(isSchema(schemaOfRow)).toBe(true)
  })

  // In a body an id is a number; in a path or a query it is the string the request carried.
  const asRequest = (name: string, id: number) => (/Params|Query|\bquery\b/.test(name) ? String(id) : id)

  for (const [name, input, build] of rows) {
    test(name, () => {
      const accepted = [1, 2147483647]
      const refused = [2147483648, 0, 1.5]
      for (const id of accepted) expect(input.safeParse(build(asRequest(name, id))).success, `${id}`).toBe(true)
      for (const id of refused) expect(input.safeParse(build(asRequest(name, id))).success, `${id}`).toBe(false)
    })
  }

  // A path or query id is canonical decimal digits: `Number()` alone reads these as ids, so two spellings of one id
  // (or an exponent, hex or signed one) would reach the repository.
  test('every path and query id refuses a non-canonical spelling, and accepts the canonical one', () => {
    const asString = rows.filter(([name]) => /Params|Query|\bquery\b/.test(name))
    expect(asString.length).toBeGreaterThan(10)
    for (const [name, input, build] of asString) {
      for (const spelling of ['01', '1e3', '0x10', '+1', '-1', ' 1', '1 ', '1.0', '0', '', '١']) {
        expect(input.safeParse(build(spelling)).success, `${name}: "${spelling}"`).toBe(false)
      }
      expect(input.safeParse(build('10')).success, `${name}: "10"`).toBe(true)
    }
  })
})

describe('I47: a vocabulary the database also declares is the same list', () => {
  const pgEnums = (Object.values(schema) as unknown[]).filter(
    (value): value is { enumName: string; enumValues: string[] } =>
      typeof value === 'function' && 'enumValues' in value,
  )
  const enumNamed = (enumName: string) => pgEnums.find((candidate) => candidate.enumName === enumName)?.enumValues

  // Each `as const` list of a query.ts, with the pgEnum that declares it; `null` for a list no enum declares.
  const vocabularies: Record<string, string | null> = {
    workspaceRoles: 'member_role',
    RESERVED_SLUGS: null,
    taskTypes: 'task_type',
    taskStatuses: 'task_status',
    taskPriorities: 'task_priority',
    taskVisibilities: 'task_visibility',
    taskRecurrenceFrequencies: 'task_recurrence_frequency',
    CREATOR_ONLY_FIELDS: null,
    RECORD_TYPES: 'record_type',
    // A subset of the record types, so no enum declares it; `satisfies` pins its members to RECORD_TYPES.
    ACTIVITY_SUBJECT_TYPES: null,
    TAGGABLE_RECORD_TYPES: null,
    // Also a subset of the record types.
    DOCUMENT_TARGET_TYPES: null,
    // A subset of the record types too, pinned the same way.
    LINKABLE_TYPES: null,
    ACTIVITY_ACTIONS: null,
    tagColors: 'tag_color',
    // A subset of the record types too, pinned the same way.
    SAVED_VIEW_COLLECTIONS: null,
    savedViewFilterKeys: null,
    // The task vocabularies a saved view's filters accept (the table-free copy of the tasks lists).
    savedViewStatuses: 'task_status',
    savedViewPriorities: 'task_priority',
    savedViewTaskTypes: 'task_type',
  }

  test('workspaceRoles equals members.role', () => {
    const roles = (schema.members.role as unknown as { enumValues: string[] }).enumValues
    expect(roles).toEqual([...vocabulariesOf('workspaces').workspaceRoles!])
    expect(enumNamed('member_role')).toEqual(roles)
  })

  function vocabulariesOf(pkg: string): Record<string, readonly string[]> {
    const query = contracts.find((contract) => contract.pkg === pkg)?.query ?? {}
    return Object.fromEntries(
      Object.entries(query).filter(
        (entry): entry is [string, readonly string[]] =>
          Array.isArray(entry[1]) && entry[1].every((item) => typeof item === 'string'),
      ),
    )
  }

  for (const { pkg } of contracts) {
    test(`@tc96/${pkg}: every list is classified, and equals its enum`, () => {
      for (const [name, values] of Object.entries(vocabulariesOf(pkg))) {
        expect(Object.keys(vocabularies), `classify ${name}: its pgEnum, or null`).toContain(name)
        const enumName = vocabularies[name]
        if (enumName) expect(enumNamed(enumName), `${name} equals ${enumName}`).toEqual([...values])
      }
    })
  }
})
