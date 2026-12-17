/** The web's page that accepts or rejects an invitation, where the api's invitation email links. */
export const ACCEPT_INVITATION_PATH = '/accept-invitation'

/** The query parameter the sign-in and sign-up pages read to come back to an invitation. */
export const INVITATION_PARAM = 'invitation'

/** An invitation id as Better Auth's serial ids are: digits only, so it never carries a path or another host. */
const INVITATION_ID = /^\d{1,18}$/

/** The invitation id in `name` of a query string (`window.location.search`), or `null` when it is missing or not one. */
export function readInvitationId(search: string, name: string): string | null {
  const id = new URLSearchParams(search).get(name)
  return id && INVITATION_ID.test(id) ? id : null
}

/** The accept page of invitation `id`, as a path. */
export const acceptInvitationPath = (id: string) => `${ACCEPT_INVITATION_PATH}?id=${id}`

/**
 * The absolute URL of the accept page of invitation `id` on `origin` (the web's own, `window.location.origin`): the
 * `callbackURL` of a sign-up through an invitation, which Better Auth checks against its trusted origins, and where a
 * sign-in through one goes.
 */
export const acceptInvitationUrl = (origin: string, id: string) => new URL(acceptInvitationPath(id), origin).href

/** `path` (`/sign-in`, `/sign-up`) carrying invitation `id`, or `path` alone when there is none. */
export const withInvitation = (path: string, id: string | null | undefined) =>
  id ? `${path}?${INVITATION_PARAM}=${id}` : path
