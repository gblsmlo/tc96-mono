'use client'

import { Button } from '@tc96/ui/button'
import { Separator } from '@tc96/ui/separator'
import type { ReactElement } from 'react'
import type { AuthCommonLabels, AuthProvider } from './types'

export interface AuthSplitProvidersProps {
  /** Labels of the provider buttons, already resolved with their defaults. */
  labels: Pick<AuthCommonLabels, 'providerContinue' | 'providersGroup' | 'providersSeparator'>
  /** Called with the `id` of the provider button the user chose. */
  onSelect?: (id: string) => void
  /** True while the consumer submits: disables the provider buttons. */
  pending?: boolean
  /**
   * Providers offered as buttons above the form; none renders no buttons and no
   * separator.
   */
  providers?: readonly AuthProvider[]
}

/**
 * Provider buttons of the two-pane auth blocks, stacked, with the separator
 * that introduces the e-mail form. Composed of Button and Separator.
 */
export function AuthSplitProviders({
  labels,
  onSelect,
  pending = false,
  providers,
}: Readonly<AuthSplitProvidersProps>): ReactElement | null {
  if (!providers?.length) return null
  return (
    <div className="flex flex-col gap-4">
      <div aria-hidden="true" className="flex items-center gap-3 text-muted-foreground text-xs">
        <div className="flex-1">
          <Separator />
        </div>
        <span>{labels.providersSeparator}</span>
        <div className="flex-1">
          <Separator />
        </div>
      </div>
      <fieldset className={providers.length > 1 ? 'grid min-w-0 grid-cols-2 gap-2' : 'grid min-w-0 gap-2'}>
        <legend className="sr-only">{labels.providersGroup}</legend>
        {providers.map((provider) => (
          <Button
            aria-label={labels.providerContinue(provider.label)}
            className="w-full"
            disabled={pending}
            key={provider.id}
            onClick={() => {
              if (!pending) onSelect?.(provider.id)
            }}
            type="button"
            variant="secondary"
          >
            {provider.icon}
            {provider.label}
          </Button>
        ))}
      </fieldset>
    </div>
  )
}
