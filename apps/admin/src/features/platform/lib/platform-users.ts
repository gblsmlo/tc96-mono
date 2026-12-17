/** A user as the platform admin sees it: of any organization, or of none, with the platform role and the ban. */
export type PlatformUser = { id: string; name: string; email: string; role: string; banned: boolean }

/** The platform screen: every user, oldest first, and the id of the platform admin looking, who never bans themself. */
export type PlatformUsersView = { users: PlatformUser[]; selfId: string | null }

/** Better Auth refuses the screen to whoever is not a platform admin: a state, never an error. */
export type PlatformRefused = { refused: true }

export const isPlatformRefused = (value: unknown): value is PlatformRefused =>
  typeof value === 'object' && value !== null && 'refused' in value && value.refused === true

/** What a ban or an unban answers: done, refused by the platform role (403), or refused for a reason Better Auth names. */
export type PlatformWrite = { ok: true } | { ok: false; forbidden: boolean; code?: string }
