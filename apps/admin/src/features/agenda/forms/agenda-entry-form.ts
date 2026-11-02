import { createAgendaInput } from '@tc96/agenda/contract/query'
import { z } from 'zod'
import { fromLocalInput, toLocalInput } from '../config/calendar'

/** What the form holds: strings and a flag, as the inputs give them. The contract's rules decide what is valid. */
export type AgendaFormValues = {
  title: string
  startsAt: string
  endsAt: string
  isAllDay: boolean
  description: string
  location: string
}

const capture = z.object({
  title: z.string(),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
  isAllDay: z.boolean(),
  description: z.string(),
  location: z.string(),
})

/**
 * The form's schema: the captured strings become the write input (an empty optional field is `null`, which clears it
 * on a change and is accepted on a create), and the contract's `createAgendaInput` validates it, so the title, the
 * lengths and "the end is not before the start" are the contract's rules, written once (ADR-0006). A change sends the
 * same full set of fields, which `updateAgendaInput` accepts.
 */
export const agendaFormSchema = capture
  .transform((values): z.input<typeof createAgendaInput> => ({
    title: values.title,
    startsAt: fromLocalInput(values.startsAt),
    endsAt: fromLocalInput(values.endsAt),
    isAllDay: values.isAllDay,
    description: values.description.trim() || null,
    location: values.location.trim() || null,
  }))
  .pipe(createAgendaInput)

export type AgendaFormInput = z.output<typeof agendaFormSchema>

/** The values of an entry that is being edited. */
export const agendaFormValuesOf = (entry: {
  title: string
  startsAt: Date
  endsAt: Date
  isAllDay: boolean
  description: string | null
  location: string | null
}): AgendaFormValues => ({
  title: entry.title,
  startsAt: toLocalInput(entry.startsAt),
  endsAt: toLocalInput(entry.endsAt),
  isAllDay: entry.isAllDay,
  description: entry.description ?? '',
  location: entry.location ?? '',
})

/** The values of a new entry: the next full hour, for one hour, in the agenda's zone. */
export function emptyAgendaFormValues(now: Date): AgendaFormValues {
  const start = new Date(Math.ceil(now.getTime() / 3_600_000) * 3_600_000)
  return {
    title: '',
    startsAt: toLocalInput(start),
    endsAt: toLocalInput(new Date(start.getTime() + 3_600_000)),
    isAllDay: false,
    description: '',
    location: '',
  }
}
