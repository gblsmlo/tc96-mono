'use client'

import { Skeleton } from '@tc96/ui/skeleton'
import type { ReactElement } from 'react'

const loadingRowKeys = ['loading-0', 'loading-1', 'loading-2'] as const

export function ViewSettingsLoadingRows(): ReactElement {
  return (
    <>
      {loadingRowKeys.map((key) => (
        <div aria-hidden="true" className="flex min-h-8 items-center ps-2 pe-2.5 sm:min-h-7" key={key}>
          <Skeleton className="h-3.5 w-full" />
        </div>
      ))}
    </>
  )
}
