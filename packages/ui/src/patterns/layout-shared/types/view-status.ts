import type { ReactNode } from 'react'

export interface CollectionViewLoadingProps {
  loading?: boolean
  loadingCount?: number
  loadingLabel?: string
}

export interface CollectionViewSkeletonProps<TAnatomy> {
  loadingAnatomy?: TAnatomy
}

export interface CollectionViewEmptyProps {
  emptyMessage?: ReactNode
}

export interface CollectionViewStatusProps<TAnatomy>
  extends CollectionViewLoadingProps, CollectionViewSkeletonProps<TAnatomy>, CollectionViewEmptyProps {}

export interface CollectionViewEndReachedProps {
  loadingMore?: boolean
  loadingMoreRowCount?: number
  onEndReached?: () => void
  endReachedThreshold?: number
}
