import type { NoteResponse } from '@tc96/notes/contract'

type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

/** One node of a note's rich text: an element with `children`, or a text leaf, with whatever marks the editor set. */
export type NoteNode = { [key: string]: Json }

/**
 * A note as the admin holds it. It is the contract's `NoteResponse` with its body typed as plain JSON: the
 * contract's recursive rich-text type is too deep for the server-function boundary to prove serializable, but the
 * body is JSON by construction (the api sent it as JSON and validated it against the rich-text schema).
 */
export type NoteRecord = Omit<NoteResponse, 'body'> & { body: NoteNode[] }
