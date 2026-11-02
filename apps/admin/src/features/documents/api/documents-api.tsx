import type { DocumentResponse, DownloadResponse, ReservedDocumentResponse } from '@tc96/documents/contract'
import type { CreateLinkInput, ReserveFileInput } from '@tc96/documents/contract/query'
import { createContext, type ReactNode, useContext } from 'react'
import { unwrap } from '../../core'
import type { DocumentTarget } from '../lib/target'
import {
  attachLinkFn,
  confirmDocumentFn,
  downloadDocumentFn,
  listDocumentsFn,
  removeDocumentFn,
  reserveFileFn,
} from './server-functions'

/**
 * Everything the documents group asks of the server and of the bucket. A read answers `null` for a target the api
 * hides (404); a write throws an `ApiProblemError` carrying the api's problem. `put` is the browser's own request to
 * the signed URL, never a server function: a server function cannot carry a `File`, and the bytes must not pass
 * through the admin or the api (ADR-0003 Decision). The default is the server functions; a test hands in its own.
 */
export type DocumentsApi = {
  list: (target: DocumentTarget) => Promise<DocumentResponse[] | null>
  attachLink: (input: CreateLinkInput) => Promise<DocumentResponse>
  reserve: (input: ReserveFileInput) => Promise<ReservedDocumentResponse>
  put: (url: string, file: File, contentType: string) => Promise<Response>
  confirm: (id: number) => Promise<DocumentResponse>
  download: (id: number) => Promise<DownloadResponse>
  /** Removes a document its uploader attached: the api answers 204, so a refusal is all it throws. */
  remove: (id: number) => Promise<void>
}

export const serverDocumentsApi: DocumentsApi = {
  list: async (target) => unwrap(await listDocumentsFn({ data: { recordType: target.type, recordId: target.id } })),
  attachLink: async (input) => unwrap(await attachLinkFn({ data: input })) as DocumentResponse,
  // A file's reserve answers the reserved shape; the api's answer type is the union with the link's.
  reserve: async (input) => unwrap(await reserveFileFn({ data: input })) as ReservedDocumentResponse,
  // The signed URL signs the content type, so the PUT sends the same one the reserve declared.
  put: (url, file, contentType) => fetch(url, { method: 'PUT', body: file, headers: { 'content-type': contentType } }),
  confirm: async (id) => unwrap(await confirmDocumentFn({ data: { id } })),
  download: async (id) => unwrap(await downloadDocumentFn({ data: { id } })),
  remove: async (id) => {
    unwrap(await removeDocumentFn({ data: { id } }))
  },
}

const DocumentsApiContext = createContext<DocumentsApi>(serverDocumentsApi)

/** Gives the documents group below it another api than the server functions (a test's, a story's). */
export function DocumentsApiProvider({ api, children }: { api: DocumentsApi; children: ReactNode }) {
  return <DocumentsApiContext.Provider value={api}>{children}</DocumentsApiContext.Provider>
}

export const useDocumentsApi = () => useContext(DocumentsApiContext)
