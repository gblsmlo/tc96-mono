import { Radio, RadioGroup } from '@tc96/ui/radio-group'

export interface PreferenceOption<T extends string> {
  label: string
  value: T
}

/** One preference with a handful of values, as a labelled radio group: every option is visible and one click away. */
export function PreferenceChoice<T extends string>({
  ariaLabel,
  items,
  onValueChange,
  value,
}: Readonly<{
  ariaLabel: string
  items: readonly PreferenceOption<T>[]
  onValueChange: (value: T) => void
  value: T
}>) {
  return (
    <RadioGroup
      aria-label={ariaLabel}
      className="flex-row flex-wrap gap-4"
      onValueChange={(next) => onValueChange(next as T)}
      value={value}
    >
      {items.map((item) => (
        <label className="flex items-center gap-2 text-sm" key={item.value}>
          <Radio aria-label={item.label} value={item.value} />
          <span aria-hidden>{item.label}</span>
        </label>
      ))}
    </RadioGroup>
  )
}
