import { Input } from '@tc96/ui/input'
import { Textarea } from '@tc96/ui/textarea'
import { type UseFormReturn, useWatch } from 'react-hook-form'
import {
  PRIORITY_OPTIONS,
  RECURRENCE_OPTIONS,
  STATUS_OPTIONS,
  TYPE_OPTIONS,
  VISIBILITY_OPTIONS,
} from '../config/vocabulary'
import { reformatDateInput, type TaskFormValues } from '../lib/task-form'
import { CheckboxRow, FieldRow, SelectRow } from './form-controls'

export type AssigneeOption = { userId: number; name: string }

type TaskFieldsProps = {
  form: UseFormReturn<TaskFormValues>
  /** The workspace's active members: the only people a task may be given to (AC-24). */
  assignees: readonly AssigneeOption[]
  /** The stored assignee, kept as a choice when that member was archived since. */
  storedAssigneeId?: number | null
  /** Visibility and assignee are the creator's alone: others see them, and cannot change them (AC-26). */
  creatorFieldsLocked: boolean
}

/**
 * Every field of a task, for the create form and the edit form alike. Recurrence and reminders are stored as typed and
 * nothing more: no occurrence is made and no reminder is sent, and the form says so (AC-23).
 */
export function TaskFields({ form, assignees, storedAssigneeId, creatorFieldsLocked }: TaskFieldsProps) {
  const {
    register,
    setValue,
    getValues,
    control,
    formState: { errors },
  } = form
  const allDay = useWatch({ control, name: 'isAllDay' })
  const frequency = useWatch({ control, name: 'recurrenceFrequency' })
  const message = (field: keyof TaskFormValues) => errors[field]?.message

  const assigneeOptions = assignees.map((member) => ({ value: String(member.userId), label: member.name }))
  const storedIsListed = storedAssigneeId == null || assignees.some((member) => member.userId === storedAssigneeId)
  if (!storedIsListed) assigneeOptions.push({ value: String(storedAssigneeId), label: 'Responsável atual (inativo)' })

  const dateKind = allDay ? 'date' : 'datetime-local'

  return (
    <div className="flex flex-col gap-4">
      <FieldRow error={message('title')} label="Título">
        <Input aria-invalid={Boolean(errors.title)} autoComplete="off" type="text" {...register('title')} />
      </FieldRow>
      <FieldRow error={message('description')} label="Descrição">
        <Textarea aria-invalid={Boolean(errors.description)} rows={3} {...register('description')} />
      </FieldRow>

      <div className="grid gap-4 sm:grid-cols-3">
        <SelectRow error={message('taskType')} label="Tipo" options={TYPE_OPTIONS} {...register('taskType')} />
        <SelectRow error={message('status')} label="Status" options={STATUS_OPTIONS} {...register('status')} />
        <SelectRow
          error={message('priority')}
          label="Prioridade"
          options={PRIORITY_OPTIONS}
          placeholder="Sem prioridade"
          {...register('priority')}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectRow
          description={creatorFieldsLocked ? 'Só quem criou a tarefa muda o responsável.' : undefined}
          disabled={creatorFieldsLocked}
          error={message('assigneeUserId')}
          label="Responsável"
          options={assigneeOptions}
          placeholder="Sem responsável"
          {...register('assigneeUserId')}
        />
        <SelectRow
          description={creatorFieldsLocked ? 'Só quem criou a tarefa muda a visibilidade.' : undefined}
          disabled={creatorFieldsLocked}
          error={message('visibility')}
          label="Visibilidade"
          options={VISIBILITY_OPTIONS}
          {...register('visibility')}
        />
      </div>

      <div className="flex flex-col gap-4">
        <CheckboxRow
          label="Dia inteiro"
          {...register('isAllDay', {
            onChange: (event) => {
              const next = event.target.checked
              setValue('startAt', reformatDateInput(getValues('startAt'), next))
              setValue('endAt', reformatDateInput(getValues('endAt'), next))
            },
          })}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <FieldRow error={message('startAt')} label="Início">
            <Input aria-invalid={Boolean(errors.startAt)} type={dateKind} {...register('startAt')} />
          </FieldRow>
          <FieldRow error={message('endAt')} label="Fim">
            <Input aria-invalid={Boolean(errors.endAt)} type={dateKind} {...register('endAt')} />
          </FieldRow>
          <FieldRow error={message('dueAt')} label="Prazo">
            <Input aria-invalid={Boolean(errors.dueAt)} type="datetime-local" {...register('dueAt')} />
          </FieldRow>
        </div>
      </div>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 font-medium text-sm">Repetição e lembretes</legend>
        <p className="text-muted-foreground text-xs">
          Ficam apenas registrados na tarefa: nenhuma ocorrência é criada e nenhum lembrete é enviado.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectRow
            error={message('recurrenceFrequency')}
            label="Repetição"
            options={RECURRENCE_OPTIONS}
            placeholder="Não repete"
            {...register('recurrenceFrequency')}
          />
          {frequency ? (
            <>
              <FieldRow error={message('recurrenceInterval')} label="Intervalo">
                <Input
                  aria-invalid={Boolean(errors.recurrenceInterval)}
                  inputMode="numeric"
                  type="number"
                  {...register('recurrenceInterval')}
                />
              </FieldRow>
              <FieldRow error={message('recurrenceUntil')} label="Repetir até">
                <Input aria-invalid={Boolean(errors.recurrenceUntil)} type="date" {...register('recurrenceUntil')} />
              </FieldRow>
            </>
          ) : null}
        </div>
        <FieldRow
          description="Minutos antes do início ou do prazo, separados por vírgula."
          error={message('reminders')}
          label="Lembretes"
        >
          <Input
            aria-invalid={Boolean(errors.reminders)}
            autoComplete="off"
            placeholder="15, 60"
            type="text"
            {...register('reminders')}
          />
        </FieldRow>
      </fieldset>
    </div>
  )
}
