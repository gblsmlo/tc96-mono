import { useNavigate } from '@tanstack/react-router'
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
import { problemMessage, toProblem } from '../../core'
import { type DeleteNote, useDeleteNote } from '../api/notes-mutations'
import { deleteNoteMessages } from '../config/messages'

type NoteDeleteActionProps = {
  id: number
  slug: string
  /** A 403 hands over to the page, which shows the permission surface (AC-48). */
  onDenied: () => void
  /** Replaceable in a test; the default is the server function. */
  remove?: DeleteNote
}

/**
 * The "Excluir nota" action, offered to the note's author only. It asks for confirmation, and after the delete the
 * user is on the notes list (AC-62). A refusal shows as pt-BR text and the note stays; a 403 is the permission
 * surface (the api stays the authority).
 */
export function NoteDeleteAction({ id, slug, onDenied, remove }: NoteDeleteActionProps) {
  const [confirming, setConfirming] = useState(false)
  const navigate = useNavigate()
  const deleteNote = useDeleteNote(id, remove)

  const confirm = () =>
    deleteNote.mutate(undefined, {
      onSuccess: () => navigate({ to: '/$slug/notes', params: { slug } }),
      onError: (error) => {
        if (toProblem(error).status === 403) onDenied()
      },
    })

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        disabled={deleteNote.isPending}
        onClick={() => setConfirming(true)}
        type="button"
        variant="destructive-outline"
      >
        Excluir nota
      </Button>
      {deleteNote.error && toProblem(deleteNote.error).status !== 403 ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {problemMessage(toProblem(deleteNote.error), deleteNoteMessages)}
        </p>
      ) : null}
      <AlertDialog onOpenChange={setConfirming} open={confirming}>
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir esta nota?</AlertDialogTitle>
            <AlertDialogDescription>A nota deixa de existir e não dá para desfazer.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="outline" />}>Manter nota</AlertDialogClose>
            <AlertDialogClose onClick={confirm} render={<Button variant="destructive" />}>
              Confirmar exclusão
            </AlertDialogClose>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </div>
  )
}
