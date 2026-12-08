import type { Task } from '@tc96/tasks/contract'
import { RecordGroupDetails3 } from '@tc96/ui/blocks/record-group/details/record-group-details-3'
import { createStatusOptions } from '@tc96/ui/lib/vocabulary'
import { SelectProperty } from '@tc96/ui/patterns/properties/display/select/select-property'
import { RecordGroup } from '@tc96/ui/patterns/record-group/composition/record-group/record-group'
import { RecordGroupRow } from '@tc96/ui/patterns/record-group/composition/record-group-row/record-group-row'
import { RecordPreviewBody } from '@tc96/ui/patterns/record-preview/composition/record-preview-body/record-preview-body'
import { RecordPreviewFrame } from '@tc96/ui/patterns/record-preview/composition/record-preview-frame/record-preview-frame'
import { tasksVocabulary } from '../vocabulary'

type TaskPreviewProps = {
  task: Task | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onCompletedChange: (completed: boolean) => void
  onExpand: () => void
}

const { preview } = tasksVocabulary
const statusOptions = createStatusOptions(['todo', 'done'], preview.statuses)

/**
 * The quick view of a task, in the `RecordPreviewFrame` of `@tc96/ui` on the right of the list: the title, a
 * Propriedades group whose Status marks the task done or open, and the Registro group (`RecordGroupDetails3`) with the
 * id, the creation and the last update. Expand opens the task's own screen. A task the page no longer holds shows the
 * frame's not-found state.
 */
export function TaskPreview({ task, open, onOpenChange, onCompletedChange, onExpand }: TaskPreviewProps) {
  return (
    <RecordPreviewFrame
      closeLabel={preview.close}
      expand={{ label: preview.expand, onClick: onExpand }}
      fallbackTitle={preview.fallbackTitle}
      hasRecord={task !== null}
      onOpenChange={onOpenChange}
      open={open}
      status="ready"
      statusLabels={preview.state}
      title={task?.title}
    >
      {task ? (
        <RecordPreviewBody>
          <RecordGroup title={preview.properties}>
            <RecordGroupRow label={preview.status}>
              <SelectProperty
                ariaLabel={preview.status}
                onValueChange={(status) => {
                  if (status) onCompletedChange(status === 'done')
                }}
                options={statusOptions}
                value={task.completed ? 'done' : 'todo'}
              />
            </RecordGroupRow>
          </RecordGroup>
          <RecordGroupDetails3
            createdAt={new Date(task.createdAt).toISOString()}
            labels={preview.register}
            locale="pt-BR"
            recordId={String(task.id)}
            updatedAt={new Date(task.updatedAt).toISOString()}
          />
        </RecordPreviewBody>
      ) : null}
    </RecordPreviewFrame>
  )
}
