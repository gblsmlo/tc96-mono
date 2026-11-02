import { useMutation, useQuery } from '@tanstack/react-query'
import type { DocumentResponse } from '@tc96/documents/contract'
import { Badge } from '@tc96/ui/badge'
import { Button } from '@tc96/ui/button'
import { Input } from '@tc96/ui/input'
import { type ChangeEvent, type ReactNode, useId, useState } from 'react'
import { problemMessage, toProblem } from '../../core'
import { documentQueries } from '../api/document-queries'
import { useDocumentsApi } from '../api/documents-api'
import { RemovalNoticeProvider } from '../api/removal-notice'
import { useUploadFile } from '../api/use-document-mutations'
import {
  DOCUMENT_OPEN_ERROR_MESSAGE,
  DOCUMENT_STATUS_LABELS,
  DOCUMENTS_EMPTY_MESSAGE,
  DOCUMENTS_LOAD_ERROR_MESSAGE,
  documentMessages,
} from '../config/messages'
import type { DocumentTarget } from '../lib/target'
import { LinkForm } from './link-form'

type DocumentsRecordGroupProps = {
  /** The task or agenda entry the documents hang on. */
  target: DocumentTarget
  /** The per-row action slot: L4j puts the remove action here, for the uploader. */
  rowAction?: (document: DocumentResponse) => ReactNode
}

function DocumentRow({ document, action }: { document: DocumentResponse; action?: ReactNode }) {
  const api = useDocumentsApi()
  const open = useMutation({
    mutationFn: async () => {
      const { url } = await api.download(document.id)
      window.open(url, '_blank', 'noopener')
    },
  })
  const available = document.status === 'available'

  return (
    <li className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        {document.kind === 'link' && document.url ? (
          <a
            className="truncate text-sm underline underline-offset-2"
            href={document.url}
            rel="noopener noreferrer"
            target="_blank"
          >
            {document.name}
          </a>
        ) : (
          <span className="truncate text-sm">{document.name}</span>
        )}
        {available ? null : <Badge variant="secondary">{DOCUMENT_STATUS_LABELS.pending}</Badge>}
      </div>
      <div className="flex items-center gap-2">
        {available && document.kind === 'file' ? (
          <Button
            aria-label={`Baixar ${document.name}`}
            disabled={open.isPending}
            onClick={() => open.mutate()}
            size="xs"
            variant="ghost"
          >
            Baixar
          </Button>
        ) : null}
        {action}
      </div>
      {open.isError ? (
        <p className="w-full text-destructive-foreground text-sm" role="alert">
          {open.error && toProblem(open.error).status === 503
            ? problemMessage(toProblem(open.error), documentMessages)
            : DOCUMENT_OPEN_ERROR_MESSAGE}
        </p>
      ) : null}
    </li>
  )
}

/**
 * The documents group of a task or an agenda entry: files and links, the available ones with a download or an open
 * action. A member uploads a file (reserve, PUT, confirm: available only after the confirm, AC-33) or attaches a
 * link, which works with files off (AC-35). Every refusal shows as pt-BR text, never the api's title; with storage
 * off the group says so and lists nothing new (AC-34). The read is a plain query with its own loading and failure
 * lines, so the group never blocks the page it sits in.
 */
export function DocumentsRecordGroup({ target, rowAction }: DocumentsRecordGroupProps) {
  const api = useDocumentsApi()
  const titleId = useId()
  const { data, isPending, isError, refetch } = useQuery(documentQueries.list(target, api))
  const upload = useUploadFile(target)
  const [removalNotice, setRemovalNotice] = useState<string | null>(null)

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    try {
      await upload.mutateAsync(file)
    } catch {
      // Shown from `upload.error` below.
    }
    input.value = ''
  }

  const uploadMessage = upload.error ? problemMessage(toProblem(upload.error), documentMessages) : null
  const documents = data ?? []

  return (
    <RemovalNoticeProvider value={setRemovalNotice}>
      <section aria-labelledby={titleId} className="flex flex-col gap-3">
        <h2 className="font-medium text-base" id={titleId}>
          Documentos
        </h2>

        {isPending ? (
          <p className="text-muted-foreground text-sm" role="status">
            Carregando documentos...
          </p>
        ) : isError ? (
          <div className="flex items-center gap-2">
            <p className="text-destructive-foreground text-sm" role="alert">
              {DOCUMENTS_LOAD_ERROR_MESSAGE}
            </p>
            <Button onClick={() => refetch()} size="xs" variant="outline">
              Tentar de novo
            </Button>
          </div>
        ) : documents.length === 0 ? (
          <p className="text-muted-foreground text-sm">{DOCUMENTS_EMPTY_MESSAGE}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {documents.map((document) => (
              <DocumentRow action={rowAction?.(document)} document={document} key={document.id} />
            ))}
          </ul>
        )}

        {removalNotice ? (
          <p className="text-destructive-foreground text-sm" role="alert">
            {removalNotice}
          </p>
        ) : null}

        <div className="flex flex-col gap-1">
          <Input aria-label="Enviar arquivo" disabled={upload.isPending} onChange={onFile} type="file" />
          {upload.isPending ? (
            <p className="text-muted-foreground text-sm" role="status">
              Enviando arquivo...
            </p>
          ) : null}
          {uploadMessage ? (
            <p className="text-destructive-foreground text-sm" role="alert">
              {uploadMessage}
            </p>
          ) : null}
        </div>

        <LinkForm target={target} />
      </section>
    </RemovalNoticeProvider>
  )
}
