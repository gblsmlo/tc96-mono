import { createContext, useContext } from 'react'

export const RecordGroupLoadingContext = createContext(false)

export function useRecordGroupLoading(): boolean {
  return useContext(RecordGroupLoadingContext)
}
