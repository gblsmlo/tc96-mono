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
 * The confirmation before a member is archived (AC-17). An archived member is never removed: the text says the
 * records stay and the access ends, and that the member can be restored (AC-18).
 */
export function MemberArchiveDialog({
  name,
  open,
  onOpenChange,
  onConfirm,
}: {
  name: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => Promise<void>
}) {
  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle>Arquivar {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            O acesso ao workspace termina, mas os registros continuam com o nome da pessoa. Você pode restaurar o acesso
            depois.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" />}>Manter membro</AlertDialogClose>
          <AlertDialogClose onClick={() => void onConfirm()} render={<Button variant="destructive" />}>
            Confirmar arquivamento
          </AlertDialogClose>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  )
}
