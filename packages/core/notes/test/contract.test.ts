import { describe, expect, test } from 'bun:test'
import { richTextSchema } from '@tc96/shared'
import { createNoteBody, noteResponse, updateNoteBody } from '../src/contract'
import { createNoteInput, listNotesQuery, noteParams, updateNoteInput } from '../src/contract/query'

// A heading, a paragraph with bold and italic marks, and a bulleted list.
const body = [
  { type: 'h1', children: [{ text: 'Meeting' }] },
  { type: 'p', children: [{ text: 'plain ' }, { text: 'bold', bold: true }, { text: 'italic', italic: true }] },
  {
    type: 'ul',
    children: [
      { type: 'li', children: [{ type: 'lic', children: [{ text: 'one' }] }] },
      { type: 'li', children: [{ type: 'lic', children: [{ text: 'two' }] }] },
    ],
  },
]

describe('rich text (AC-31)', () => {
  test('C14: a heading, bold and italic marks and a bulleted list are accepted, and round-trip unchanged', () => {
    const result = richTextSchema.safeParse(body)
    expect(result.success).toBe(true)
    expect(result.data).toEqual(body)
    expect(JSON.parse(JSON.stringify(result.data))).toEqual(body)
  })

  test('C14: a non-array, a node without children and a text leaf without text are refused', () => {
    expect(richTextSchema.safeParse({ type: 'p', children: [] }).success).toBe(false)
    expect(richTextSchema.safeParse('text').success).toBe(false)
    expect(richTextSchema.safeParse([{ type: 'p' }]).success).toBe(false)
    expect(richTextSchema.safeParse([{ type: 'p', children: [{ bold: true }] }]).success).toBe(false)
  })

  test('the note body of the door keeps every node and mark through the parse', () => {
    expect(createNoteBody.parse({ title: 'T', body }).body).toEqual(body)
    expect(updateNoteBody.parse({ body }).body).toEqual(body)
  })

  test('the door refuses a body that is not rich text; the table-free input only needs a list of nodes', () => {
    expect(createNoteBody.safeParse({ title: 'T', body: [{ type: 'p' }] }).success).toBe(false)
    expect(createNoteBody.safeParse({ title: 'T', body: 'x' }).success).toBe(false)
    expect(createNoteInput.safeParse({ title: 'T', body: 'x' }).success).toBe(false)
  })
})

describe.each([
  ['input', createNoteInput, updateNoteInput],
  ['body', createNoteBody, updateNoteBody],
] as const)('note writes, %s', (_name, create, update) => {
  test('create needs a title and a body; the title is trimmed', () => {
    expect(create.safeParse({ title: 'T' }).success).toBe(false)
    expect(create.safeParse({ body }).success).toBe(false)
    expect(create.safeParse({ title: '   ', body }).success).toBe(false)
    expect(create.parse({ title: ' T ', body }).title).toBe('T')
  })

  test('the author and the workspace are not the client to send', () => {
    for (const extra of [{ ownerUserId: 1 }, { organizationId: 1 }, { id: 1 }]) {
      expect(create.safeParse({ title: 'T', body, ...extra }).success).toBe(false)
    }
  })

  test('update refuses {} and accepts one field', () => {
    expect(update.safeParse({}).success).toBe(false)
    expect(update.safeParse({ title: 'T2' }).success).toBe(true)
    expect(update.safeParse({ body }).success).toBe(true)
    expect(update.safeParse({ ownerUserId: 2 }).success).toBe(false)
  })
})

describe('query and params', () => {
  test('limit and offset default and are coerced and bounded', () => {
    expect(listNotesQuery.parse({})).toEqual({ limit: 25, offset: 0 })
    expect(listNotesQuery.parse({ limit: '10', offset: '5' })).toEqual({ limit: 10, offset: 5 })
    expect(listNotesQuery.safeParse({ limit: '0' }).success).toBe(false)
    expect(listNotesQuery.safeParse({ limit: '101' }).success).toBe(false)
    expect(listNotesQuery.safeParse({ offset: '-1' }).success).toBe(false)
  })

  test('params: a positive integer id from a string', () => {
    expect(noteParams.parse({ id: '3' })).toEqual({ id: 3 })
    expect(noteParams.safeParse({ id: 'x' }).success).toBe(false)
  })
})

describe('noteResponse', () => {
  test('the public fields are pinned: the author leaves, the workspace does not', () => {
    expect(Object.keys(noteResponse.shape).sort()).toEqual(
      ['body', 'createdAt', 'id', 'ownerUserId', 'title', 'updatedAt'].sort(),
    )
  })
})
