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

/**
 * The confirmation before an entry is cancelled (AC-30). A cancelled entry is never removed, so the text says it
 * stays on the agenda; the confirm button hands over to `onConfirm` and the dialog closes either way.
 */
export function AgendaCancelDialog({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => Promise<void>
}) {
  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancelar este compromisso?</AlertDialogTitle>
          <AlertDialogDescription>
            O compromisso continua na agenda, marcado como cancelado, com a data do cancelamento.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" />}>Manter compromisso</AlertDialogClose>
          <AlertDialogClose onClick={() => void onConfirm()} render={<Button variant="destructive" />}>
            Confirmar cancelamento
          </AlertDialogClose>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  )
}
