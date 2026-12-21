import type { RecordPropertyDisplayLabels } from '@tc96/ui/patterns/properties/composition/record-property-value/record-property-value'
import { ptBRPropertyLabels } from '@tc96/ui/patterns/properties/core'

export const recordDialogTaskDisplayLabels = {
  date: ptBRPropertyLabels.date,
  people: {
    ...ptBRPropertyLabels.people,
    add: 'Adicionar responsável',
    count: (count: number) => `${count} ${count === 1 ? 'responsável' : 'responsáveis'}`,
  },
  select: ptBRPropertyLabels.select,
  tags: ptBRPropertyLabels.tags,
  text: ptBRPropertyLabels.text,
} satisfies RecordPropertyDisplayLabels

export function resolveRecordDialogTaskDisplayLabels(
  labels?: RecordPropertyDisplayLabels,
): RecordPropertyDisplayLabels {
  const base = recordDialogTaskDisplayLabels
  return {
    date: { ...base.date, ...labels?.date },
    people: { ...base.people, ...labels?.people },
    select: { ...base.select, ...labels?.select },
    tags: { ...base.tags, ...labels?.tags },
    text: { ...base.text, ...labels?.text },
  }
}
