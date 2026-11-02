import type { DocumentResponse } from '@tc96/documents/contract'
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from '@tc96/ui/alert-dialog'
import { Button } from '@tc96/ui/button'
import { useState } from 'react'
import { PermissionSurface, problemMessage, toProblem } from '../../core'
import { useRemovalNotice } from '../api/removal-notice'
import { useRemoveDocument } from '../api/use-document-mutations'
import { removeDocumentMessages } from '../config/messages'

type RemoveDocumentActionProps = {
  document: DocumentResponse
  /** The signed-in user: only the member who attached a document is offered its removal (AC-63). */
  viewerId: number
}

/**
 * The "Remover" action of a document row, for its uploader only (the api stays the authority: a 403 shows the
 * permission surface, AC-48). It asks for confirmation first. A refusal shows as pt-BR text and the row stays; asking
 * again sends the same `DELETE`, so a 502 that left the document listed can be retried.
 */
export function RemoveDocumentAction({ document, viewerId }: RemoveDocumentActionProps) {
  const [confirming, setConfirming] = useState(false)
  const remove = useRemoveDocument()
  // Inside a group, a 404 is the group's line: the list refetch drops this row, and its message with it.
  const notice = useRemovalNotice()

  if (document.createdBy.id !== viewerId) return null
  if (remove.error && toProblem(remove.error).status === 403) return <PermissionSurface />

  return (
    <>
      <Button
        aria-label={`Remover ${document.name}`}
        disabled={remove.isPending}
        onClick={() => setConfirming(true)}
        size="xs"
        variant="destructive-outline"
      >
        Remover
      </Button>
      {remove.error && !(notice && toProblem(remove.error).status === 404) ? (
        <p className="w-full text-destructive-foreground text-sm" role="alert">
          {problemMessage(toProblem(remove.error), removeDocumentMessages)}
        </p>
      ) : null}
      <AlertDialog onOpenChange={setConfirming} open={confirming}>
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover este documento?</AlertDialogTitle>
            <AlertDialogDescription>
              {`"${document.name}" deixa de estar anexado a este registro. Não dá para desfazer.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="outline" />}>Manter documento</AlertDialogClose>
            <AlertDialogClose onClick={() => remove.mutate(document)} render={<Button variant="destructive" />}>
              Confirmar remoção
            </AlertDialogClose>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </>
  )
}
