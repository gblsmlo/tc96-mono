import type { DayPickerLocale } from '@daypicker/react'
import type { Icon as PhosphorIcon } from '@phosphor-icons/react'
import { BellIcon, ClockIcon, RepeatIcon } from '@phosphor-icons/react'
import type { PropertyCalendarProps } from '../../shared/property-calendar-popover'
import type { PropertyOption } from '../../shared/property-catalog'
import type { SchedulePropertyLabels } from '../../shared/property-labels'
import type { ScheduleTimeControl } from './schedule-time-section'
import type { ScheduleValue } from './schedule-value'

export type ScheduleSection = 'time' | 'repeat' | 'reminders'

export type ScheduleFooterLayout = 'rows' | 'drill-in'

export const scheduleSections: readonly ScheduleSection[] = ['time', 'repeat', 'reminders']

export const scheduleSectionIcons: Readonly<Record<ScheduleSection, PhosphorIcon>> = {
  reminders: BellIcon,
  repeat: RepeatIcon,
  time: ClockIcon,
}

export function scheduleSectionLabel(labels: SchedulePropertyLabels, section: ScheduleSection): string {
  if (section === 'time') return labels.time
  if (section === 'repeat') return labels.repeat
  return labels.reminders
}

export interface ScheduleEditorProps {
  labels: SchedulePropertyLabels
  locale: string
  onChange: (value: ScheduleValue) => void
  recurrenceOptions: readonly PropertyOption[]
  reminderOptions: readonly PropertyOption[]
  timeControl: ScheduleTimeControl
  value: ScheduleValue
  calendarLocale?: DayPickerLocale
  calendarProps?: PropertyCalendarProps
}

export interface ScheduleFooterProps extends ScheduleEditorProps {
  active: ScheduleSection | null
  enabled: Readonly<Record<ScheduleSection, boolean>>
  onSelect: (section: ScheduleSection) => void
}
