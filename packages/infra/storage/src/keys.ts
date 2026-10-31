export class StorageKeyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StorageKeyError'
  }
}

const KEY_PREFIX = 'org/'

function assertSegment(name: string, value: string | number): string {
  if (typeof value === 'number' && !Number.isInteger(value)) {
    throw new StorageKeyError(`${name} must be an integer`)
  }
  const segment = String(value)
  if (segment === '' || segment === '.' || segment === '..' || segment.includes('/') || segment.includes('\\')) {
    throw new StorageKeyError(`${name} is not a valid key segment`)
  }
  return segment
}

/** The object key of a document: `org/<organizationId>/<documentId>`. The user's file name never enters it. */
export function documentKey(organizationId: number, documentId: number): string {
  return `${KEY_PREFIX}${assertSegment('organizationId', organizationId)}/${assertSegment('documentId', documentId)}`
}

/** Every client call goes through this: a key outside a workspace prefix is refused before signing or any request. */
export function assertKey(key: string): string {
  if (typeof key !== 'string' || !key.startsWith(KEY_PREFIX)) {
    throw new StorageKeyError(`key must start with ${KEY_PREFIX}`)
  }
  for (const segment of key.split('/')) {
    if (segment === '' || segment === '.' || segment === '..') {
      throw new StorageKeyError('key has an empty or relative segment')
    }
  }
  return key
}
