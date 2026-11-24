const PRESIGN_DEFAULT_SECONDS = 300
const PRESIGN_MAX_SECONDS = 60 * 60
const KEY_SEGMENT_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/

export type StorageConfig = {
  accountId?: string | undefined
  accessKeyId?: string | undefined
  secretAccessKey?: string | undefined
  bucket?: string | undefined
}

export class StorageConfigurationError extends Error {
  constructor(missing: readonly string[]) {
    super(`Cloudflare R2 storage is not configured. Missing: ${missing.join(', ')}`)
    this.name = 'StorageConfigurationError'
  }
}

export class StorageKeyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StorageKeyError'
  }
}

/** `usr/<userId>/<...segments>`; a segment outside the pattern (`..`, `a/b`, empty) throws before any signing. */
export const userObjectKey = (userId: string, ...segments: string[]): string => {
  if (segments.length === 0) throw new StorageKeyError('Object key requires at least one segment.')
  const parts = [userId, ...segments]
  for (const part of parts) {
    if (!KEY_SEGMENT_PATTERN.test(part)) {
      throw new StorageKeyError(`Invalid object key segment: ${JSON.stringify(part)}`)
    }
  }
  return `usr/${parts.join('/')}`
}

export type StorageClient = {
  bucket: string
  deleteObject: (key: string) => Promise<void>
  putObject: (key: string, body: Uint8Array, options: { contentType: string }) => Promise<void>
  presignDownloadUrl: (key: string, options?: { expiresInSeconds?: number }) => string
  presignUploadUrl: (key: string, options?: { contentType?: string; expiresInSeconds?: number }) => string
}

type S3Like = {
  delete: (key: string) => Promise<void>
  write: (key: string, body: Uint8Array, options: { type: string }) => Promise<unknown>
  presign: (key: string, options: { expiresIn: number; method: 'GET' | 'PUT'; type?: string }) => string
}

type S3Input = { accessKeyId: string; bucket: string; endpoint: string; secretAccessKey: string }

const clampExpiry = (seconds: number | undefined): number => {
  if (!seconds || seconds <= 0) return PRESIGN_DEFAULT_SECONDS
  return Math.min(seconds, PRESIGN_MAX_SECONDS)
}

const assertCanonicalKey = (key: string) => {
  if (!key.startsWith('usr/')) throw new StorageKeyError('Object keys must be owner-scoped (usr/<userId>/...).')
}

/** Presigning signs locally; only `putObject` and `deleteObject` reach R2. */
export const createStorageClient = (
  config: StorageConfig,
  createS3: (input: S3Input) => S3Like = (input) => new Bun.S3Client(input),
): StorageClient => {
  const { accountId, accessKeyId, secretAccessKey, bucket } = config
  const missing = Object.entries({ accountId, accessKeyId, secretAccessKey, bucket })
    .filter(([, value]) => !value)
    .map(([name]) => name)
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) throw new StorageConfigurationError(missing)

  const s3 = createS3({
    accessKeyId,
    bucket,
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    secretAccessKey,
  })

  return {
    bucket,
    async deleteObject(key) {
      assertCanonicalKey(key)
      await s3.delete(key)
    },
    async putObject(key, body, options) {
      assertCanonicalKey(key)
      await s3.write(key, body, { type: options.contentType })
    },
    presignDownloadUrl(key, options) {
      assertCanonicalKey(key)
      return s3.presign(key, { expiresIn: clampExpiry(options?.expiresInSeconds), method: 'GET' })
    },
    presignUploadUrl(key, options) {
      assertCanonicalKey(key)
      return s3.presign(key, {
        expiresIn: clampExpiry(options?.expiresInSeconds),
        method: 'PUT',
        ...(options?.contentType ? { type: options.contentType } : {}),
      })
    },
  }
}

/** `null` when any credential is missing, so the api boots without R2 and answers 503 on file routes. */
export const createOptionalStorageClient = (config: StorageConfig): StorageClient | null => {
  try {
    return createStorageClient(config)
  } catch (error) {
    if (error instanceof StorageConfigurationError) return null
    throw error
  }
}
