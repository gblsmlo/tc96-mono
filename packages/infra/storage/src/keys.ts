export class StorageKeyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StorageKeyError'
  }
}

const KEY_PREFIX = 'org/'

/** Where every object of every workspace lives. */
export const WORKSPACES_PREFIX = KEY_PREFIX
// Ids are serial, so they start at 1: `org/0/1` names no workspace.
const KEY_SHAPE = /^org\/[1-9][0-9]*\/[1-9][0-9]*$/

// A key is accepted only when `documentKey` would build it back: no leading zeros, so `org/03/9` is not a key.
function canonical(key: string): boolean {
  if (!KEY_SHAPE.test(key)) return false
  const [, organization, document] = key.split('/')
  return `${KEY_PREFIX}${Number(organization)}/${Number(document)}` === key
}

function assertSegment(name: string, value: string | number): string {
  const segment = String(value)
  if (!/^[0-9]+$/.test(segment)) {
    throw new StorageKeyError(`${name} must be a non-negative integer`)
  }
  return segment
}

/** The object key of a document: `org/<organizationId>/<documentId>`. The user's file name never enters it. */
export function documentKey(organizationId: number, documentId: number): string {
  return `${KEY_PREFIX}${assertSegment('organizationId', organizationId)}/${assertSegment('documentId', documentId)}`
}

/** Every client call goes through this: a key outside a workspace prefix is refused before signing or any request. */
export function assertKey(key: string): string {
  if (typeof key !== 'string' || !canonical(key)) {
    throw new StorageKeyError(`key must match ${KEY_PREFIX}<organizationId>/<documentId>`)
  }
  return key
}

/** Whether a key is one `documentKey` could have built. */
export const isDocumentKey = (key: string): boolean => typeof key === 'string' && canonical(key)

/** The workspace and the document a key names, or `null` for a key that is not a document's. */
export function parseDocumentKey(key: string): { organizationId: number; documentId: number } | null {
  if (!isDocumentKey(key)) return null
  const [, organization, document] = key.split('/')
  const organizationId = Number(organization)
  const documentId = Number(document)
  return Number.isSafeInteger(organizationId) && Number.isSafeInteger(documentId)
    ? { organizationId, documentId }
    : null
}
