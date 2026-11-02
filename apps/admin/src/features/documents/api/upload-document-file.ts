import type { DocumentResponse } from '@tc96/documents/contract'
import { ApiProblemError } from '../../core'
import type { DocumentTarget } from '../lib/target'
import type { DocumentsApi } from './documents-api'

type UploadDeps = Pick<DocumentsApi, 'reserve' | 'put' | 'confirm'>

const PUT_FAILED = { type: 'urn:tc96:problem:storage-failed', title: 'Upload to storage failed', status: 502 } as const

/**
 * Reserve, PUT the bytes straight to the signed URL, then confirm (ADR-0003 Decision). The document is available only
 * after the confirm answers, so a refused reserve, a failed PUT or a refused confirm each throw the api's problem and
 * leave nothing available: a PUT that fails never reaches the confirm (AC-33). A PUT the browser could not send or
 * the bucket refused is the client's own 502 `storage-failed`.
 */
export async function uploadDocumentFile(
  file: File,
  target: DocumentTarget,
  deps: UploadDeps,
): Promise<DocumentResponse> {
  // The signed URL fixes the content type, so the PUT must send the one the reserve declared.
  const contentType = file.type || 'application/octet-stream'
  const reserved = await deps.reserve({ kind: 'file', target, name: file.name, sizeBytes: file.size, contentType })
  const put = await deps.put(reserved.uploadUrl, file, contentType).catch(() => null)
  if (!put?.ok) throw new ApiProblemError(PUT_FAILED)
  return deps.confirm(reserved.id)
}
