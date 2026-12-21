'use client'

import { Button } from '@tc96/ui/button'
import type { ReactNode } from 'react'
import { StateSurface } from '../../surfaces/state/composition/state-surface/state-surface'
import type { CollectionTexts } from '../types/definition'

export interface CollectionErrorProps {
  texts: CollectionTexts
  onRetry: () => void
}

export function CollectionError({ onRetry, texts }: Readonly<CollectionErrorProps>): ReactNode {
  return (
    <StateSurface
      actions={
        <Button onClick={onRetry} size="sm" variant="outline">
          {texts.retry}
        </Button>
      }
      description={texts.errorDescription}
      kind="error"
      title={texts.errorTitle}
    />
  )
}
