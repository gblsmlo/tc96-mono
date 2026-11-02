import type { CreateLinkInput } from '@tc96/documents/contract/query'

/** The record a document hangs on: `{ type, id }`, the registry's `RecordRef` as the contract's `target` carries it. */
export type DocumentTarget = CreateLinkInput['target']
