import { CalendarBlankIcon, CalendarIcon, CalendarSlashIcon, SunHorizonIcon, SunIcon } from '@phosphor-icons/react'
import { calendarDateFromDate } from '@tc96/ui/helpers/calendar-date'
import { type DateFormat, formatDate } from '@tc96/ui/helpers/date'
import type { PropertyIcon } from '../../shared/property-catalog'
import type { SchedulePropertyLabels } from '../../shared/property-labels'
import { addLocalDays } from './schedule-value'

export interface SchedulePreset {
  day: Date | null
  hint: string
  icon: PropertyIcon
  label: string
}

const SATURDAY = 6
const MONDAY = 1

function nextWeekday(today: Date, weekday: number): Date {
  return addLocalDays(today, (weekday - today.getDay() + 7) % 7 || 7)
}

function capitalize(text: string, locale: string): string {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)
}

export function buildSchedulePresets(
  today: Date,
  labels: SchedulePropertyLabels,
  locale: string,
): readonly SchedulePreset[] {
  const hint = (format: DateFormat, date: Date) =>
    capitalize(formatDate(calendarDateFromDate(date), format, { locale }).replaceAll('.', ''), locale)

  const tomorrow = addLocalDays(today, 1)
  const weekend = nextWeekday(today, SATURDAY)
  const nextWeek = nextWeekday(today, MONDAY)

  return [
    {
      day: today,
      hint: hint('weekday', today),
      icon: CalendarBlankIcon,
      label: labels.today,
    },
    {
      day: tomorrow,
      hint: hint('weekday', tomorrow),
      icon: SunIcon,
      label: labels.tomorrow,
    },
    {
      day: weekend,
      hint: hint('weekday', weekend),
      icon: SunHorizonIcon,
      label: labels.thisWeekend,
    },
    {
      day: nextWeek,
      hint: hint('weekdayDay', nextWeek),
      icon: CalendarIcon,
      label: labels.nextWeek,
    },
    { day: null, hint: '', icon: CalendarSlashIcon, label: labels.noDate },
  ]
}
