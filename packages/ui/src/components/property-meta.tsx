import { type PropertyTone, propertyToneClassName } from '@tc96/ui/lib/property-tone'
import type { VocabularyAppearance } from '@tc96/ui/lib/vocabulary'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactElement } from 'react'

export { type PropertyTone, propertyToneClassName }

export type PropertyMeta = VocabularyAppearance

export interface PropertyMetaIconProps {
  /** Classes added after the tone color. */
  className?: string
  /** Icon, tone and weight of the property, taken from the vocabulary. */
  meta: PropertyMeta
}

/** The icon of a property or status, colored by its tone and hidden from assistive technology; pair it with a text label. */
export function PropertyMetaIcon({ className, meta }: Readonly<PropertyMetaIconProps>): ReactElement {
  const { icon: Icon, tone, weight } = meta

  return (
    <Icon
      aria-hidden="true"
      className={cn(propertyToneClassName[tone], className)}
      data-slot="property-meta-icon"
      data-tone={tone}
      weight={weight}
    />
  )
}
