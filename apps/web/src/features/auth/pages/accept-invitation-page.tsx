import { redirectTo } from '@tc96/auth-actions'
import { type InvitationState, useInvitation } from '@tc96/auth-hooks'
import { Alert, AlertDescription } from '@tc96/ui/alert'
import { Button } from '@tc96/ui/button'
import type { ReactNode } from 'react'
import { vocabulary } from '../../../config/vocabulary'
import { SessionCheck } from '../components/session-check'
import { SignOutButton } from '../components/sign-out-button'
import { useInvitationId } from '../hooks/use-invitation-id'
import { adminHome } from '../lib/admin-home'
import { authClient } from '../lib/auth-client'
import { withInvitation } from '../lib/invitation-links'

const words = vocabulary.auth.invitation

const roleName = (role: string) => (words.roles as Record<string, string>)[role] ?? role

function Frame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-svh place-items-center p-6">
      <div className="flex w-full max-w-sm flex-col gap-4">
        <h1 className="font-semibold text-2xl">{title}</h1>
        {children}
      </div>
    </main>
  )
}

function Message({ title, text, tone }: { title: string; text: string; tone: 'success' | 'error' }) {
  return (
    <Frame title={title}>
      <Alert role={tone === 'error' ? 'alert' : 'status'} variant={tone}>
        <AlertDescription>{text}</AlertDescription>
      </Alert>
    </Frame>
  )
}

/**
 * `/accept-invitation?id=<id>`, where the invitation email links. Without a session it sends the recipient to sign in
 * or to sign up, each coming back here; a sign-up through an invitation joins only that organization, since the
 * recipient lands here before the admin's onboarding. With a session it shows the organization, who invites and the
 * role, and lets the recipient accept (then the admin opens on that organization) or reject. Better Auth answers only
 * to the invited email, verified: anything else shows its reason.
 */
export function AcceptInvitationPage() {
  const invitationId = useInvitationId('id')
  if (invitationId === undefined) return <SessionCheck />
  if (invitationId === null) return <Message text={words.invalid} title={words.title} tone="error" />
  return <InvitationAnswer invitationId={invitationId} />
}

function InvitationAnswer({ invitationId }: { invitationId: string }) {
  const { state, accept, reject } = useInvitation(authClient, invitationId)
  return <InvitationScreen invitationId={invitationId} onAccept={accept} onReject={reject} state={state} />
}

type InvitationScreenProps = {
  invitationId: string
  state: InvitationState
  onAccept: () => Promise<boolean>
  onReject: () => Promise<boolean>
}

function InvitationScreen({ invitationId, state, onAccept, onReject }: InvitationScreenProps) {
  switch (state.status) {
    case 'loading':
      return <SessionCheck />
    case 'signed-out':
      return (
        <Frame title={words.signedOut.title}>
          <p className="text-muted-foreground text-sm">{words.signedOut.description}</p>
          <div className="flex gap-2">
            <Button render={<a href={withInvitation('/sign-in', invitationId)} />}>{words.signedOut.signIn}</Button>
            <Button render={<a href={withInvitation('/sign-up', invitationId)} />} variant="outline">
              {words.signedOut.signUp}
            </Button>
          </div>
        </Frame>
      )
    case 'unavailable':
      return (
        <Frame title={words.title}>
          <Alert role="alert" variant="error">
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
          <SignOutButton />
        </Frame>
      )
    case 'accepted':
      return <Message text={words.accepted} title={state.invitation.organizationName} tone="success" />
    case 'rejected':
      return <Message text={words.rejected} title={state.invitation.organizationName} tone="success" />
    case 'ready': {
      const { invitation, answering, error } = state
      return (
        <Frame title={words.ready.title(invitation.organizationName)}>
          <p className="text-muted-foreground text-sm">
            {words.ready.description(invitation.inviterEmail, roleName(invitation.role))}
          </p>
          {error ? (
            <Alert role="alert" variant="error">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          <div className="flex gap-2">
            <Button
              disabled={answering}
              onClick={() =>
                void onAccept().then((taken) => {
                  if (taken) redirectTo(adminHome)
                })
              }
              type="button"
            >
              {answering ? words.ready.accepting : words.ready.accept}
            </Button>
            <Button disabled={answering} onClick={() => void onReject()} type="button" variant="outline">
              {words.ready.reject}
            </Button>
          </div>
        </Frame>
      )
    }
  }
}
