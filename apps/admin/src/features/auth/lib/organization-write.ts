/** What a write on the organization answers: done, refused by the role (403), or refused for a reason Better Auth names. */
export type OrganizationWrite = { ok: true } | { ok: false; forbidden: boolean; code?: string }
