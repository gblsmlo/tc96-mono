import { describe, expect, test } from 'bun:test'
import {
  createLinkBody,
  documentBody,
  documentResponse,
  reservedDocumentResponse,
  reserveFileBody,
} from '../src/contract'
import {
  createLinkInput,
  DOCUMENT_QUOTA_BYTES,
  documentParams,
  listDocumentsQuery,
  reserveFileInput,
} from '../src/contract/query'

const target = { type: 'note', id: 3 } as const
const file = { kind: 'file', target, name: 'Minutes.pdf', sizeBytes: 1024, contentType: 'application/pdf' } as const
const link = { kind: 'link', target, name: 'Spec', url: 'https://example.com/a' } as const

describe.each([
  ['file input', reserveFileInput, file],
  ['file body', reserveFileBody, file],
] as const)('C15: the declared size of a %s (AC-36)', (_name, schema, valid) => {
  test('the quota is accepted, one byte more is refused, a negative is refused', () => {
    expect(DOCUMENT_QUOTA_BYTES).toBe(5 * 1024 ** 3)
    expect(schema.safeParse({ ...valid, sizeBytes: 5 * 1024 ** 3 }).success).toBe(true)
    expect(schema.safeParse({ ...valid, sizeBytes: 5 * 1024 ** 3 + 1 }).success).toBe(false)
    expect(schema.safeParse({ ...valid, sizeBytes: -1 }).success).toBe(false)
  })

  test('zero is accepted; a fraction and a string are refused', () => {
    expect(schema.safeParse({ ...valid, sizeBytes: 0 }).success).toBe(true)
    expect(schema.safeParse({ ...valid, sizeBytes: 1.5 }).success).toBe(false)
    expect(schema.safeParse({ ...valid, sizeBytes: '10' }).success).toBe(false)
  })
})

describe.each([
  ['link input', createLinkInput],
  ['link body', createLinkBody],
] as const)('C16: the url of a %s (AC-35)', (_name, schema) => {
  test('http and https are accepted', () => {
    expect(schema.safeParse(link).success).toBe(true)
    expect(schema.safeParse({ ...link, url: 'http://example.com' }).success).toBe(true)
  })

  test('javascript:, ftp:, an empty string and a bare word are refused', () => {
    for (const url of ['javascript:alert(1)', 'ftp://x', '', 'example', 'data:text/html,x']) {
      expect(schema.safeParse({ ...link, url }).success, url).toBe(false)
    }
  })
})

describe.each([
  ['input', createLinkInput, reserveFileInput],
  ['body', createLinkBody, reserveFileBody],
] as const)('document writes, %s', (_name, createLink, reserveFile) => {
  test('the name is trimmed and required', () => {
    expect(createLink.parse({ ...link, name: ' Spec ' }).name).toBe('Spec')
    expect(reserveFile.safeParse({ ...file, name: '  ' }).success).toBe(false)
  })

  test('the target is a record reference', () => {
    expect(createLink.safeParse({ ...link, target: { type: 'nothing', id: 1 } }).success).toBe(false)
    expect(createLink.safeParse({ ...link, target: { type: 'note', id: 0 } }).success).toBe(false)
    expect(createLink.safeParse({ kind: 'link', name: 'x', url: link.url }).success).toBe(false)
  })

  test('the workspace, the creator, the status and the confirm time are not for the client to send', () => {
    for (const extra of [
      { organizationId: 1 },
      { createdByUserId: 1 },
      { status: 'available' },
      { confirmedAt: null },
    ]) {
      expect(createLink.safeParse({ ...link, ...extra }).success).toBe(false)
      expect(reserveFile.safeParse({ ...file, ...extra }).success).toBe(false)
    }
  })

  test('a link takes no size and a file takes no url', () => {
    expect(createLink.safeParse({ ...link, sizeBytes: 1 }).success).toBe(false)
    expect(reserveFile.safeParse({ ...file, url: link.url }).success).toBe(false)
  })
})

describe('documentBody', () => {
  test('is the union of the two doors, told apart by kind', () => {
    expect(documentBody.safeParse(link).success).toBe(true)
    expect(documentBody.safeParse(file).success).toBe(true)
    expect(documentBody.safeParse({ ...file, kind: 'folder' }).success).toBe(false)
    expect(documentBody.safeParse({ ...link, kind: 'file' }).success).toBe(false)
  })
})

describe('query and params', () => {
  test('params: a positive integer id from a string', () => {
    expect(documentParams.parse({ id: '3' })).toEqual({ id: 3 })
    expect(documentParams.safeParse({ id: 'x' }).success).toBe(false)
  })

  test('the list names a record by type and id', () => {
    expect(listDocumentsQuery.parse({ recordType: 'note', recordId: '4' })).toEqual({ recordType: 'note', recordId: 4 })
    expect(listDocumentsQuery.safeParse({ recordType: 'nothing', recordId: '4' }).success).toBe(false)
    expect(listDocumentsQuery.safeParse({ recordType: 'note' }).success).toBe(false)
  })
})

describe('responses', () => {
  test('the public fields are pinned: the workspace and the target column do not leave', () => {
    expect(Object.keys(documentResponse.shape).sort()).toEqual(
      [
        'confirmedAt',
        'contentType',
        'createdAt',
        'createdBy',
        'id',
        'kind',
        'name',
        'sizeBytes',
        'status',
        'target',
        'url',
      ].sort(),
    )
    expect(Object.keys(reservedDocumentResponse.shape)).toContain('uploadUrl')
  })

  test('a pending file has no confirm time and a link has no size', () => {
    const base = { id: 1, name: 'x', createdAt: new Date(), target, createdBy: { id: 2, name: 'Ada' } }
    expect(
      documentResponse.safeParse({
        ...base,
        kind: 'file',
        status: 'pending',
        url: null,
        sizeBytes: 10,
        contentType: 'text/plain',
        confirmedAt: null,
      }).success,
    ).toBe(true)
    expect(
      documentResponse.safeParse({
        ...base,
        kind: 'link',
        status: 'available',
        url: link.url,
        sizeBytes: null,
        contentType: null,
        confirmedAt: new Date(),
      }).success,
    ).toBe(true)
  })
})
