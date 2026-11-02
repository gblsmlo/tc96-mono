import { createContext, useContext } from 'react'

/**
 * Where a removal says "that document is already gone". A removal answered 404 refetches the list, which drops the row
 * and unmounts the action that asked, so a message kept in the action would vanish with it. The group owns this line
 * and provides the setter; an action rendered outside a group has none and shows its own message.
 */
export type RemovalNotice = (message: string | null) => void

const RemovalNoticeContext = createContext<RemovalNotice | null>(null)

export const RemovalNoticeProvider = RemovalNoticeContext.Provider

export const useRemovalNotice = () => useContext(RemovalNoticeContext)
