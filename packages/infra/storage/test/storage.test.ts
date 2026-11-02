import { describe, expect, test } from 'bun:test'
import { Glob } from 'bun'
import {
  createOptionalStorageClient,
  createStorageClient,
  documentKey,
  parseDocumentKey,
  StorageKeyError,
} from '../src'
import type { S3Like, StorageConfig } from '../src'

const config: StorageConfig = {
  accountId: 'acct123',
  accessKeyId: 'AKIAFAKE',
  secretAccessKey: 'fake-secret',
  bucket: 'tc96-files',
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise
  } catch (error) {
    return error
  }
  throw new Error('expected the promise to reject')
}

const expiresOf = (url: string) => Number(new URL(url).searchParams.get('X-Amz-Expires'))

function fakeFactory(objects: Record<string, number>) {
  return (options: ConstructorParameters<typeof Bun.S3Client>[0] & object): S3Like => {
    const real = new Bun.S3Client(options)
    return {
      presign: (key, o) => real.presign(key, o),
      async stat(key) {
        if (!(key in objects)) throw Object.assign(new Error('missing'), { code: 'NoSuchKey' })
        return { size: objects[key] as number }
      },
      async delete(key) {
        delete objects[key]
      },
      async list({ prefix, startAfter, maxKeys }) {
        const keys = Object.keys(objects)
          .filter((key) => key.startsWith(prefix) && (startAfter === undefined || key > startAfter))
          .sort()
        const page = keys.slice(0, maxKeys)
        return {
          contents: page.map((key) => ({ key, size: objects[key] as number })),
          isTruncated: keys.length > page.length,
        }
      },
    }
  }
}

describe('static (I10)', () => {
  test('src reads no env and imports no @tc96/env or core package', async () => {
    const banned = /process\.env|Bun\.env|import\.meta\.env|@tc96\//
    for await (const path of new Glob('src/**/*.ts').scan({ cwd: `${import.meta.dir}/..`, absolute: true })) {
      expect(await Bun.file(path).text()).not.toMatch(banned)
    }
  })
})

describe('createOptionalStorageClient (I11)', () => {
  test('null for {} and for each config missing one value; a client for a full one', () => {
    expect(createOptionalStorageClient({})).toBeNull()
    for (const missing of Object.keys(config) as (keyof StorageConfig)[]) {
      expect(createOptionalStorageClient({ ...config, [missing]: undefined })).toBeNull()
      expect(createOptionalStorageClient({ ...config, [missing]: '' })).toBeNull()
      expect(createOptionalStorageClient({ ...config, [missing]: ' \t\n' })).toBeNull()
    }
    expect(createOptionalStorageClient(config)).not.toBeNull()
  })
})

describe('keys (I12)', () => {
  test('documentKey builds org/<org>/<doc>', () => {
    expect(documentKey(7, 42)).toBe('org/7/42')
  })

  test('an empty, .. or a/b segment throws StorageKeyError', () => {
    for (const bad of ['', '..', '.', 'a/b']) {
      expect(() => documentKey(bad as unknown as number, 1)).toThrow(StorageKeyError)
      expect(() => documentKey(1, bad as unknown as number)).toThrow(StorageKeyError)
    }
    expect(() => documentKey(1.5, 1)).toThrow(StorageKeyError)
  })

  test('every client call refuses a key not starting with org/', async () => {
    const client = createStorageClient(config, fakeFactory({ 'usr/1/2': 3 }))
    for (const key of [
      'usr/1/2',
      '',
      '../org/1/2',
      'org/../x',
      'org//2',
      'org/1\\..\\2\\5',
      'org/1/2\\3',
      'org/1/2\n',
      'org/1/2\0',
      'org/1\t/2',
      'org/1/2/3',
      'org/a/2',
      'org/1/',
    ]) {
      expect(() => client.presignUpload(key, { contentType: 'text/plain' })).toThrow(StorageKeyError)
      expect(() => client.presignDownload(key)).toThrow(StorageKeyError)
      expect(await rejection(client.stat(key))).toBeInstanceOf(StorageKeyError)
      expect(await rejection(client.deleteObject(key))).toBeInstanceOf(StorageKeyError)
    }
  })
})

describe('expiry (I13)', () => {
  const client = createStorageClient(config)
  const key = documentKey(1, 2)

  test('300 for none, 0 and -1; 3600 for 7200; 600 for 600', () => {
    for (const expiresIn of [undefined, 0, -1]) {
      expect(expiresOf(client.presignUpload(key, { contentType: 'text/plain', expiresIn }))).toBe(300)
      expect(expiresOf(client.presignDownload(key, { expiresIn }))).toBe(300)
    }
    expect(expiresOf(client.presignUpload(key, { contentType: 'text/plain', expiresIn: 7200 }))).toBe(3600)
    expect(expiresOf(client.presignDownload(key, { expiresIn: 7200 }))).toBe(3600)
    expect(expiresOf(client.presignUpload(key, { contentType: 'text/plain', expiresIn: 600 }))).toBe(600)
    expect(expiresOf(client.presignDownload(key, { expiresIn: 600 }))).toBe(600)
  })
})

describe('stat and delete (I48)', () => {
  test('{ size } for an existing key, null for a missing one, deleteObject removes', async () => {
    const objects = { 'org/1/2': 1234 }
    const client = createStorageClient(config, fakeFactory(objects))
    expect(await client.stat('org/1/2')).toEqual({ size: 1234 })
    expect(await client.stat('org/1/3')).toBeNull()
    await client.deleteObject('org/1/2')
    expect(await client.stat('org/1/2')).toBeNull()
  })

  test('an error that is not a missing key propagates', async () => {
    const client = createStorageClient(config, () => ({
      presign: () => '',
      stat: async () => {
        throw Object.assign(new Error('denied'), { code: 'AccessDenied' })
      },
      delete: async () => {},
      list: async () => ({}),
    }))
    expect(await rejection(client.stat('org/1/2'))).toMatchObject({ message: 'denied' })
  })

  test('the real S3Client maps a 404 HEAD to null', async () => {
    const server = Bun.serve({
      port: 0,
      fetch: (req) =>
        new Response(null, { status: req.url.endsWith('/org/1/404') ? 404 : 200, headers: { 'content-length': '5' } }),
    })
    try {
      const client = createStorageClient(
        config,
        (o) => new Bun.S3Client({ ...o, endpoint: `http://localhost:${server.port}` }),
      )
      expect(await client.stat('org/1/404')).toBeNull()
      expect(await client.stat('org/1/5')).toEqual({ size: 5 })
    } finally {
      await server.stop(true)
    }
  })
})

describe('download response headers (I68)', () => {
  const client = createStorageClient(config)

  test('contentType and fileName are forced as response-content-type and an attachment disposition', () => {
    const url = new URL(
      client.presignDownload(documentKey(7, 42), { fileName: 'a "b".pdf', contentType: 'application/octet-stream' }),
    )
    expect(url.searchParams.get('response-content-type')).toBe('application/octet-stream')
    const disposition = url.searchParams.get('response-content-disposition') ?? ''
    expect(disposition.startsWith('attachment;')).toBe(true)
    expect(disposition).toContain('filename="a _b_.pdf"')
    // Both are part of what the signature covers: the URL carries them, so the bucket answers with them.
    expect(url.searchParams.get('X-Amz-Signature')).toBeTruthy()
  })

  test('with no fileName the URL is still an attachment, and with no contentType it forces none', () => {
    const url = new URL(client.presignDownload(documentKey(7, 42)))
    expect(url.searchParams.get('response-content-disposition')).toBe('attachment')
    expect(url.searchParams.has('response-content-type')).toBe(false)
  })
})

describe('presigned URL target (C57)', () => {
  test('points at the account R2 host and the configured bucket, without network', () => {
    const client = createStorageClient(config)
    const url = new URL(client.presignUpload(documentKey(7, 42), { contentType: 'application/pdf' }))
    expect(url.host).toBe('acct123.r2.cloudflarestorage.com')
    expect(url.pathname).toBe('/tc96-files/org/7/42')
    expect(url.searchParams.get('X-Amz-Credential')).toContain('AKIAFAKE')
    const download = new URL(client.presignDownload(documentKey(7, 42), { fileName: 'a "b".pdf' }))
    expect(download.host).toBe('acct123.r2.cloudflarestorage.com')
    expect(download.pathname).toBe('/tc96-files/org/7/42')
    expect(download.searchParams.get('response-content-disposition')).toContain('attachment')
  })
})

describe('listObjects (reconcile)', () => {
  test('lists only workspace keys under org/, in pages, with the cursor of the next page', async () => {
    const objects = { 'org/1/2': 10, 'org/1/3': 20, 'org/2/9': 30, 'org/1/stray.txt': 5, 'other/1/2': 7 }
    const client = createStorageClient(config, fakeFactory(objects))
    // Keys sort as org/1/2, org/1/3, org/1/stray.txt, org/2/9: the stray one is skipped, not an error.
    const first = await client.listObjects({ maxKeys: 2 })
    expect(first).toEqual({
      objects: [
        { key: 'org/1/2', size: 10, lastModified: null },
        { key: 'org/1/3', size: 20, lastModified: null },
      ],
      next: 'org/1/3',
    })
    const second = await client.listObjects({ maxKeys: 2, startAfter: first.next ?? undefined })
    expect(second.objects).toEqual([{ key: 'org/2/9', size: 30, lastModified: null }])
    expect(second.next).toBeNull()
  })

  test('reads LastModified as a Date, and null when it is missing or unreadable', async () => {
    const s3: S3Like = {
      ...fakeFactory({})(config as never),
      list: async () => ({
        contents: [
          { key: 'org/1/1', size: 1, lastModified: '2026-11-01T10:00:00.000Z' },
          { key: 'org/1/2', size: 1, lastModified: 'not a date' },
          { key: 'org/1/3', size: 1 },
        ],
      }),
    }
    const client = createStorageClient(config, () => s3)
    const { objects } = await client.listObjects()
    expect(objects.map((object) => object.lastModified)).toEqual([new Date('2026-11-01T10:00:00.000Z'), null, null])
  })

  test('parseDocumentKey reads the workspace and the document, and refuses a foreign key', () => {
    expect(parseDocumentKey('org/7/42')).toEqual({ organizationId: 7, documentId: 42 })
    for (const bad of ['org/7', 'org/a/1', 'usr/1/2', 'org/1/2/3', '']) expect(parseDocumentKey(bad)).toBeNull()
  })

  test('a key with a leading zero is not canonical', () => {
    for (const bad of ['org/03/9', 'org/3/09', 'org/0/1', 'org/1/0', 'org/00/1']) {
      expect(parseDocumentKey(bad)).toBeNull()
    }
    expect(parseDocumentKey('org/3/9')).toEqual({ organizationId: 3, documentId: 9 })
  })
})
