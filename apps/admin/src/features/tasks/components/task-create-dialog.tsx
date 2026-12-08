import { useMutation } from '@tanstack/react-query'
import { createTaskBody } from '@tc96/tasks/contract'
import { RecordDialog } from '@tc96/ui/patterns/record-dialog/composition/record-dialog/record-dialog'
import { RecordDialogCreateMore } from '@tc96/ui/patterns/record-dialog/composition/record-dialog/record-dialog-create-more'
import { RecordDialogHeadline } from '@tc96/ui/patterns/record-dialog/composition/record-dialog/record-dialog-headline'
import { RecordDialogRowShell } from '@tc96/ui/patterns/record-dialog/composition/record-dialog/record-dialog-shells'
import { useState } from 'react'
import { useWorkspace } from '../../../layouts/workspace-layout'
import { isForbidden } from '../../core'
import { tasksMutations } from '../lib/tasks-mutations'
import { tasksVocabulary } from '../vocabulary'

type TaskCreateDialogProps = { open: boolean; onOpenChange: (open: boolean) => void }

/**
 * Creates a task in the active organization, in the `RecordDialog` of `@tc96/ui`: the title as the headline and the
 * "Criar mais" switch, which keeps the dialog open for the next one. The contract's `createTaskBody` validates on
 * submit, the same rule the api applies, and its message shows above the footer. A created task posts a notice and
 * invalidates the tasks reads, so the list shows it.
 */
export function TaskCreateDialog({ open, onOpenChange }: TaskCreateDialogProps) {
  const create = useMutation(tasksMutations.create)
  const notify = useWorkspace((state) => state.notify)
  const [title, setTitle] = useState('')
  const [createMore, setCreateMore] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const { dialog } = tasksVocabulary

  const reset = () => {
    setTitle('')
    setFailure(null)
  }

  const submit = async () => {
    setFailure(null)
    const parsed = createTaskBody.safeParse({ title })
    if (!parsed.success) {
      setFailure(parsed.error.issues[0]?.message ?? dialog.failed)
      return false
    }
    try {
      const result = await create.mutateAsync(parsed.data)
      if (isForbidden(result)) {
        setFailure(tasksVocabulary.forbidden)
        return false
      }
    } catch {
      setFailure(dialog.failed)
      return false
    }
    notify(dialog.done)
    if (createMore) reset()
    return true
  }

  return (
    <RecordDialog
      cancelLabel={dialog.cancel}
      errorMessage={failure}
      footerStart={
        <RecordDialogCreateMore checked={createMore} label={dialog.createMore} onCheckedChange={setCreateMore} />
      }
      keepOpenOnSuccess={createMore}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (!next) reset()
      }}
      onSubmit={submit}
      open={open}
      submitDisabled={title.trim() === ''}
      submitLabel={dialog.submit}
      submitOnModEnter
      submittingLabel={dialog.submitting}
      title={dialog.title}
    >
      <RecordDialogRowShell
        headline={
          <RecordDialogHeadline
            onTitleChange={setTitle}
            title={title}
            titleLabel={dialog.titleLabel}
            titlePlaceholder={dialog.titlePlaceholder}
          />
        }
      />
    </RecordDialog>
  )
}
