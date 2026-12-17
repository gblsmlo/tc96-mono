import {
  acceptInvitation,
  getInvitation,
  type InvitationClient,
  type InvitationDetails,
  rejectInvitation,
} from '@tc96/auth-actions'
import { useCallback, useEffect, useState } from 'react'
import type { SignedInSession } from './use-redirect-signed-in'
import { type SessionClient, useSession } from './use-session'

/**
 * Where an invitation page stands: the session or the invitation still loading; no session (the recipient signs in
 * or signs up first); the invitation refused to this session (another email, an email not verified, no longer
 * pending), with its pt-BR message; ready to answer (`answering` while an answer is on its way, `error` when the last
 * one failed); or answered.
 */
export type InvitationState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'unavailable'; message: string; code?: string }
  | { status: 'ready'; invitation: InvitationDetails; answering: boolean; error?: string }
  | { status: 'accepted' | 'rejected'; invitation: InvitationDetails }

type Loaded = { id: string; result: Awaited<ReturnType<typeof getInvitation>> }

/**
 * The invitation `invitationId` for the signed-in recipient, read once the session is known (`client.useSession()`),
 * and the answers to it: `accept()` and `reject()` resolve to whether Better Auth took the answer, so the page decides
 * where to go next. With no session it is `signed-out`, and nothing is read. It never navigates and never throws.
 */
export function useInvitation(client: InvitationClient & SessionClient<SignedInSession>, invitationId: string) {
  const { data: session, isPending } = useSession(client)
  const signedIn = Boolean(session)
  const [loaded, setLoaded] = useState<Loaded>()
  const [answer, setAnswer] = useState<{ answering: boolean; error?: string; outcome?: 'accepted' | 'rejected' }>({
    answering: false,
  })

  useEffect(() => {
    if (!signedIn) return
    // The read of a previous id, or of the first StrictMode run, must not land after this one.
    let current = true
    void getInvitation(client, invitationId).then((result) => {
      if (current) setLoaded({ id: invitationId, result })
    })
    return () => {
      current = false
    }
  }, [client, invitationId, signedIn])

  const respond = useCallback(
    async (outcome: 'accepted' | 'rejected') => {
      setAnswer({ answering: true })
      const result = await (outcome === 'accepted' ? acceptInvitation : rejectInvitation)(client, invitationId)
      setAnswer(result.ok ? { answering: false, outcome } : { answering: false, error: result.message })
      return result.ok
    },
    [client, invitationId],
  )

  const state = ((): InvitationState => {
    if (isPending) return { status: 'loading' }
    if (!signedIn) return { status: 'signed-out' }
    if (!loaded || loaded.id !== invitationId) return { status: 'loading' }
    const { result } = loaded
    if (!result.ok) return { status: 'unavailable', message: result.message, ...(result.code && { code: result.code }) }
    if (answer.outcome) return { status: answer.outcome, invitation: result.invitation }
    return {
      status: 'ready',
      invitation: result.invitation,
      answering: answer.answering,
      ...(answer.error && { error: answer.error }),
    }
  })()

  return { state, accept: () => respond('accepted'), reject: () => respond('rejected') }
}
