import { describe, expect, test } from 'bun:test'

import {
  StorageConfigurationError,
  StorageKeyError,
  createOptionalStorageClient,
  createStorageClient,
  userObjectKey,
} from '../src'

const config = {
  accountId: 'account-1',
  accessKeyId: 'key-1',
  bucket: 'tc96-dev',
  secretAccessKey: 'secret-1',
}

const fakeS3 = (calls: string[]) => () => ({
  delete: async (key: string) => {
    calls.push(`delete ${key}`)
  },
  presign: () => 'https://example.test/presigned',
  write: async (key: string, body: Uint8Array, options: { type: string }) => {
    calls.push(`write ${key} ${body.byteLength} ${options.type}`)
  },
})

describe('userObjectKey', () => {
  test('prefixes the key with the user', () => {
    expect(userObjectKey('7', 'documents', 'abc')).toBe('usr/7/documents/abc')
  })

  test('rejects traversal, embedded slash and empty segments', () => {
    expect(() => userObjectKey('7', '..')).toThrow(StorageKeyError)
    expect(() => userObjectKey('7', 'a/b')).toThrow(StorageKeyError)
    expect(() => userObjectKey('7', '')).toThrow(StorageKeyError)
    expect(() => userObjectKey('7')).toThrow(StorageKeyError)
    expect(() => userObjectKey('../8', 'x')).toThrow(StorageKeyError)
  })
})

describe('createStorageClient', () => {
  test('names every missing credential', () => {
    expect(() => createStorageClient({})).toThrow(StorageConfigurationError)
    expect(() => createStorageClient({ accountId: 'account-1' })).toThrow(
      'Missing: accessKeyId, secretAccessKey, bucket',
    )
  })

  test('signs upload and download on the account endpoint without network', () => {
    const client = createStorageClient(config)
    const key = userObjectKey('7', 'documents', 'abc')

    const upload = client.presignUploadUrl(key, { contentType: 'application/pdf' })
    const download = client.presignDownloadUrl(key)

    expect(upload).toStartWith('https://account-1.r2.cloudflarestorage.com/tc96-dev/usr/7/documents/abc?')
    expect(upload).toContain('X-Amz-Signature=')
    expect(download).toContain('X-Amz-Expires=300')
  })

  test('caps the expiry at one hour', () => {
    const client = createStorageClient(config)
    expect(client.presignDownloadUrl('usr/7/documents/abc', { expiresInSeconds: 86_400 })).toContain(
      'X-Amz-Expires=3600',
    )
  })

  test('refuses keys outside the canonical prefix', async () => {
    const client = createStorageClient(config)
    expect(() => client.presignDownloadUrl('loose.pdf')).toThrow(StorageKeyError)
    await expect(client.deleteObject('other/thing.pdf')).rejects.toThrow(StorageKeyError)
  })

  test('delegates writes and deletes to the S3 client', async () => {
    const calls: string[] = []
    const client = createStorageClient(config, fakeS3(calls))
    await client.putObject('usr/7/documents/abc', new Uint8Array(3), { contentType: 'application/pdf' })
    await client.deleteObject('usr/7/documents/abc')
    expect(calls).toEqual(['write usr/7/documents/abc 3 application/pdf', 'delete usr/7/documents/abc'])
  })
})

describe('createOptionalStorageClient', () => {
  test('answers null when the config is incomplete', () => {
    expect(createOptionalStorageClient({ accountId: 'account-1' })).toBeNull()
    expect(createOptionalStorageClient(config)?.bucket).toBe('tc96-dev')
  })
})
