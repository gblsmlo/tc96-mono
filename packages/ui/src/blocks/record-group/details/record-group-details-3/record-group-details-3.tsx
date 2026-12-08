import { enVocabularyLabels } from '@tc96/ui/lib/vocabulary'

;('use client')

import { formatDate, parseIsoDate } from '@tc96/ui/helpers/date'
import { DateProperty } from '@tc96/ui/patterns/properties/display/date/date-property'
import { PersonProperty, type PersonPropertyOption } from '@tc96/ui/patterns/properties/display/person/person-property'
import { TextProperty } from '@tc96/ui/patterns/properties/display/text/text-property'
import { RecordGroup } from '@tc96/ui/patterns/record-group/composition/record-group/record-group'
import { RecordGroupRow } from '@tc96/ui/patterns/record-group/composition/record-group-row/record-group-row'
import { recordGroupWithoutValueIcon } from '../../shared/classes'
import { defaultRecordGroupBlockLabels } from '../../shared/labels'
import { recordGroupShell } from '../../shared/record-group-shell'
import type { RecordGroupBlockLabels, RecordGroupBlockProps } from '../../shared/types'

export interface RecordGroupDetails3Labels extends RecordGroupBlockLabels {
  author: string
  copy: string
  createdAt: string
  id: string
  updatedAt: string
}

export interface RecordGroupDetails3Props extends RecordGroupBlockProps {
  /** Author of the record; the row is hidden when omitted. */
  author?: PersonPropertyOption
  /** ISO creation timestamp; the row is hidden when omitted. */
  createdAt?: string
  /** Overrides for the default English labels. */
  labels?: Partial<RecordGroupDetails3Labels>
  /** Locale of the timestamps. */
  locale?: string
  /** Id of the record, shown with a copy button. */
  recordId: string
  /** Time zone of the timestamps; defaults to the viewer zone. */
  timeZone?: string
  /** ISO update timestamp; the row is hidden when omitted. */
  updatedAt?: string
}

export const defaultRecordGroupDetails3Labels: RecordGroupDetails3Labels = {
  ...defaultRecordGroupBlockLabels,
  author: 'Author',
  copy: 'Copy',
  createdAt: enVocabularyLabels.property.createdAt,
  empty: 'No register yet',
  id: 'ID',
  loading: 'Loading register',
  title: 'Register',
  updatedAt: 'Updated',
}

function TimestampRow({
  label,
  locale,
  timeZone,
  value,
}: Readonly<{
  label: string
  locale: string
  timeZone?: string
  value: string
}>) {
  const date = parseIsoDate(value)

  return (
    <RecordGroupRow label={label}>
      <DateProperty
        ariaLabel={label}
        className={recordGroupWithoutValueIcon}
        displayLabel={date ? formatDate(date, 'dateTimeLong', { locale, timeZone }) : undefined}
        locale={locale}
        readOnly
        timeZone={timeZone}
        value={value}
        variant="plain"
      />
    </RecordGroupRow>
  )
}

/** The register of a record, read only, in a `RecordGroup` with no count: the ID with a copy button, the creation and update timestamps and the author, as `RecordGroupRow` rows. Timestamps come as ISO strings and are formatted here; a missing one hides its row. */
export function RecordGroupDetails3({
  author,
  createdAt,
  labels: labelsProp,
  locale = 'en-US',
  recordId,
  timeZone,
  updatedAt,
  ...props
}: Readonly<RecordGroupDetails3Props>) {
  const labels = { ...defaultRecordGroupDetails3Labels, ...labelsProp }

  return (
    <RecordGroup {...recordGroupShell(props, labels, 1, { count: false })}>
      <RecordGroupRow label={labels.id}>
        <TextProperty ariaLabel={labels.id} copyable labels={{ copy: labels.copy }} value={recordId} variant="plain" />
      </RecordGroupRow>
      {createdAt ? (
        <TimestampRow label={labels.createdAt} locale={locale} timeZone={timeZone} value={createdAt} />
      ) : null}
      {updatedAt ? (
        <TimestampRow label={labels.updatedAt} locale={locale} timeZone={timeZone} value={updatedAt} />
      ) : null}
      {author ? (
        <RecordGroupRow label={labels.author}>
          <PersonProperty ariaLabel={labels.author} options={[author]} readOnly value={author.value} variant="plain" />
        </RecordGroupRow>
      ) : null}
    </RecordGroup>
  )
}
