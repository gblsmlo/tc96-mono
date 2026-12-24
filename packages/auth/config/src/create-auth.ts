import { expo } from '@better-auth/expo'
import { CREATOR_ROLE, DEFAULT_PLATFORM_ROLE, platformRoleSchema } from '@tc96/auth-schemas/access'
import type * as databaseSchema from '@tc96/database/schemas'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { createAuthMiddleware, getSessionFromCtx } from 'better-auth/api'
import { type BetterAuthOptions, betterAuth } from 'better-auth/minimal'
import { admin } from 'better-auth/plugins/admin'
import { getOrgAdapter, organization, type OrganizationOptions } from 'better-auth/plugins/organization'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import { accessControl, accessRoles } from './access-control'
import { activateOrganization } from './active-organization'
import { bodyWithNormalizedEmail } from './email-normalization'
import { dropEarlierResetLinks, RESET_LINK_LIFETIME_SECONDS } from './password-reset'
import { platformAccessControl, platformAccessRoles } from './platform-access-control'
import {
  createMemorySignInAttempts,
  recordSignInFailure,
  refuseSignInOverLimit,
  type SignInAttemptGateway,
} from './sign-in-limit'

/**
 * The nine tables Better Auth reads and writes, typed from `@tc96/database/schemas` by `import type` only (sdk may
 * import infra, and `@tc96/database` imports no `@tc96/auth-*`, so there is no cycle): the schema still comes in as an
 * argument, so the database package never reaches the bundle of this one.
 */
export type AuthTables = Pick<
  typeof databaseSchema,
  | 'users'
  | 'organizations'
  | 'sessions'
  | 'accounts'
  | 'verifications'
  | 'members'
  | 'invitations'
  | 'teams'
  | 'teamMembers'
>

/**
 * Sends the link that verifies an email address: `url` opens Better Auth's `GET /api/auth/verify-email` with the
 * token, which marks the address verified and, here, signs the user in. A plain function the app injects: the family
 * imports no mail provider.
 */
export type VerificationEmailSender = NonNullable<
  NonNullable<BetterAuthOptions['emailVerification']>['sendVerificationEmail']
>

/**
 * Sends the link that resets a password: `url` opens Better Auth's `GET /api/auth/reset-password/:token`, and `token`
 * is what `POST /api/auth/reset-password` takes with the new password. One use, 30 minutes, and only the newest link
 * of a user works.
 */
export type ResetPasswordEmailSender = NonNullable<
  NonNullable<BetterAuthOptions['emailAndPassword']>['sendResetPassword']
>

/**
 * Sends an organization invitation: Better Auth builds no URL for it, so the sender gets the invitation (`id`,
 * `email`, `role`, the `organization` and the `inviter`) and links to the app's own accept page.
 */
export type InvitationEmailSender = NonNullable<OrganizationOptions['sendInvitationEmail']>

const DAY_IN_SECONDS = 60 * 60 * 24

/**
 * The session lasts 30 days from the last time its expiry was set, and a read made 15 days or more after that sets a
 * new 30-day expiry (and a new cookie); a read before then leaves both as they are, so a session in use never lapses
 * and an idle one ends 30 days after its last renewal.
 */
const SESSION_POLICY = { expiresIn: 30 * DAY_IN_SECONDS, updateAge: 15 * DAY_IN_SECONDS }

export type AuthOptions = {
  /** The schema namespace of `@tc96/database/schemas`, as the api passes it: the nine tables of `AuthTables`, under these keys. Other keys are ignored. */
  schema: AuthTables & Record<string, unknown>
  /** At least 32 characters of high entropy: `openssl rand -base64 32`. */
  secret: string
  /** The api's own origin, where `/api/auth/*` is served. */
  baseURL: string
  /** Origins allowed to call `/api/auth/*` with credentials, such as a web app's own origin. */
  trustedOrigins?: string[]
  /**
   * Accepts the requests of a native app, whose scheme is then in `trustedOrigins`: they carry the session cookie and
   * no `Origin`, which Better Auth refuses, and Better Auth's `expo` plugin reads the app's own header instead. Off
   * when unset, for a project without a native app.
   */
  nativeApp?: boolean
  /** Parent domain the session cookie is set on (`example.com`), so every subdomain shares it; host-only when unset. */
  cookieDomain?: string
  /**
   * The request headers that carry the client's IP, in order (`['x-real-ip']`), as Better Auth's
   * `advanced.ipAddress.ipAddressHeaders`: the rate limit keys its buckets by that IP. Name only the header the
   * trusted proxy in front of the api sets, and never set it when the api is reached directly, since a client could
   * then forge it. Unset, Better Auth reads a single-valued `x-forwarded-for`; without an IP, every client shares one
   * bucket per path in production (one script then locks everyone out of sign-up and password reset).
   */
  ipAddressHeaders?: string[]
  /**
   * Turns Better Auth's rate limit on or off (`rateLimit.enabled`). Unset, Better Auth decides from
   * `process.env.NODE_ENV` when it loads (on only for `production`), which a deployment that leaves `NODE_ENV` unset
   * turns off without a word: the app passes its own decision instead.
   */
  rateLimitEnabled?: boolean
  /**
   * Where the failed sign-ins of each email are counted (5 in 15 minutes, then 429 `TOO_MANY_ATTEMPTS`). The limit is
   * always on; unset, the failures live in this process only (`createMemorySignInAttempts`), so an api passes its
   * database store.
   */
  signInAttempts?: SignInAttemptGateway
  /**
   * Sends the email verification link. With it, sign-up sends the link, an unverified email cannot sign in
   * (`requireEmailVerification`), and opening the link signs the user in. Without it, nobody can verify an email.
   */
  sendVerificationEmail?: VerificationEmailSender
  /** Sends the password reset link. With it, `request-password-reset` works; without it, it answers 400. */
  sendResetPassword?: ResetPasswordEmailSender
  /**
   * Sends an organization invitation, as `organization.sendInvitationEmail` (which wins when both are set). An
   * invitation is accepted only by a verified email, so without `sendVerificationEmail` none can be accepted.
   */
  sendInvitationEmail?: InvitationEmailSender
  /**
   * Options of Better Auth's organization plugin, spread over the family's defaults, so any key here wins: the access
   * control of `@tc96/auth-schemas/access` (`ac`, `roles`), `creatorRole: CREATOR_ROLE` (the owner),
   * `allowUserToCreateOrganization: true`, `requireEmailVerificationOnInvitation: true` and the `sendInvitationEmail`
   * above. Teams stay on whatever this says (`teams.enabled`), its other team keys apply: Better Auth's team is a
   * workspace.
   */
  organization?: OrganizationOptions
}

/**
 * The Better Auth instance, built on the consumer's database and schema. Its user is the consumer's `users` row,
 * so an account and a domain user are one identity: `usePlural` points the models at `users`, `sessions`,
 * `accounts`, `verifications`, `organizations`, `members` and `invitations`, and `serial` lets Postgres generate
 * the integer ids.
 *
 * Better Auth answers every id as a string (`session.user.id` is `'1'`); a core function takes it back with
 * `Number()`. `session.activeOrganizationId` is typed string but arrives as a number (the plugin declares no
 * `references` on it, so the adapter skips its id conversion): always go through `Number()`.
 *
 * Authorization: the organization plugin answers from the roles and grants of `@tc96/auth-schemas/access`
 * (`accessControl`, `accessRoles`); whoever creates an organization becomes its owner. A new session activates the
 * user's oldest organization where its role manages something, else its oldest one (`pickActiveMembership`), so a
 * member who signs in again is not left without an active one (`hasPermission` answers from the role in the active
 * organization).
 *
 * Session: 30 days, extended by a read made 15 days or more after the expiry was last set (`SESSION_POLICY`). Better
 * Auth writes the new expiry and answers a new `Set-Cookie`; whoever reads the session for a browser relays that
 * cookie, or the browser keeps the old `Max-Age` and drops a session the database still holds.
 *
 * Workspaces: the organization plugin's teams are on, and a workspace is Better Auth's team. Creating an
 * organization creates a workspace named after it, with the creator in it (`defaultTeam`); creating a workspace takes
 * `team:create` and puts its creator in it; putting a member in a workspace takes `member:update`, and taking one out
 * `member:delete`. A workspace groups members inside its organization: tenant data stays the organization's.
 *
 * Platform: Better Auth's `admin` plugin, on the platform roles and grants of `@tc96/auth-schemas/access`
 * (`platformAccessControl`, `platformAccessRoles`), read from `users.role` (`user` for a new user). Its `admin` lists,
 * reads and bans users of every organization, and lists and revokes sessions; a ban ends the user's sessions and
 * refuses every new one. No role impersonates or changes a platform role, and the sign-up never sets one: the first
 * platform admin is granted by whoever operates the database. An organization's own `admin` role grants nothing here.
 *
 * Email: `" Ana@X.com "` and `ana@x.com` are one account: sign-up, sign-in and a reset request trim the email and lower
 * its case before Better Auth reads it (`bodyWithNormalizedEmail`).
 *
 * Sign-in: after 5 failures (401) of one email within 15 minutes, the next sign-in of that email is refused with 429
 * `TOO_MANY_ATTEMPTS`, whatever its password and IP (`signInAttempts`), beside Better Auth's own limit per IP.
 *
 * Email: the senders are plain functions the app injects. With `sendVerificationEmail`, an email must be
 * verified before it signs in; with `sendResetPassword`, a password can be reset through a link of 30 minutes, of which
 * only the newest works, and the reset revokes the user's sessions and opens none; with `sendInvitationEmail`, an invitation reaches its recipient. Listing, accepting or rejecting an
 * invitation always takes a verified email (`requireEmailVerificationOnInvitation`): the invitation ids are serial,
 * so knowing one proves nothing. Only Better Auth's own verification link marks an email verified: never set the
 * column on a path a visitor reaches (packages/tooling/package-checks/test/no-verified-bypass.test.ts).
 *
 * `db` is any drizzle Postgres database (node-postgres, Bun SQL, PGlite) whatever its schema generic: the adapter
 * reads the tables from `options.schema`, not from the client.
 */
export const createAuth = (db: PgDatabase<PgQueryResultHKT, any>, options: AuthOptions) => {
  const signInAttempts = options.signInAttempts ?? createMemorySignInAttempts()
  const organizationOptions = {
    ac: accessControl,
    roles: accessRoles,
    creatorRole: CREATOR_ROLE,
    allowUserToCreateOrganization: true,
    requireEmailVerificationOnInvitation: true,
    ...(options.sendInvitationEmail && { sendInvitationEmail: options.sendInvitationEmail }),
    ...options.organization,
    // Fixed whatever `options.organization` says: the tables hold teams and no dynamic roles, and Better Auth types the
    // team endpoints only when both flags are literal.
    teams: { ...options.organization?.teams, enabled: true as const },
    dynamicAccessControl: { enabled: false as const },
  } satisfies OrganizationOptions
  return betterAuth({
    secret: options.secret,
    baseURL: options.baseURL,
    trustedOrigins: options.trustedOrigins,
    database: drizzleAdapter(db, { provider: 'pg', schema: options.schema, usePlural: true }),
    session: SESSION_POLICY,
    advanced: {
      database: { generateId: 'serial' },
      ...(options.cookieDomain && { crossSubDomainCookies: { enabled: true, domain: options.cookieDomain } }),
      ...(options.ipAddressHeaders && { ipAddress: { ipAddressHeaders: options.ipAddressHeaders } }),
    },
    ...(options.rateLimitEnabled !== undefined && { rateLimit: { enabled: options.rateLimitEnabled } }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: options.sendVerificationEmail !== undefined,
      // The answer to a taken e-mail is a made-up user; the admin plugin gives a real one its role in a create hook
      // that the made-up one skips, so without this the role alone tells a taken e-mail from a new one.
      customSyntheticUser: ({ coreFields, additionalFields, id }) => ({
        ...coreFields,
        role: DEFAULT_PLATFORM_ROLE,
        ...additionalFields,
        id,
      }),
      ...(options.sendResetPassword && {
        sendResetPassword: options.sendResetPassword,
        resetPasswordTokenExpiresIn: RESET_LINK_LIFETIME_SECONDS,
        revokeSessionsOnPasswordReset: true,
      }),
    },
    ...(options.sendVerificationEmail && {
      emailVerification: {
        sendVerificationEmail: options.sendVerificationEmail,
        sendOnSignUp: true,
        autoSignInAfterVerification: true,
      },
    }),
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        const body = bodyWithNormalizedEmail(ctx.path, ctx.body)
        if (!body) return
        if (ctx.path === '/sign-in/email') await refuseSignInOverLimit(signInAttempts, body.email)
        return { context: { body } }
      }),
      after: createAuthMiddleware(async (ctx) => {
        // Better Auth lists the members of a workspace only to someone in it: its creator joins it, as the creator of
        // an organization joins the workspace Better Auth makes with it.
        if (ctx.path === '/organization/create-team') {
          const team = ctx.context.returned
          if (!team || team instanceof Error || typeof team !== 'object' || !('id' in team)) return
          const session = await getSessionFromCtx(ctx)
          if (!session) return
          await getOrgAdapter(ctx.context, organizationOptions).findOrCreateTeamMember({
            teamId: String(team.id),
            userId: session.user.id,
          })
          return
        }
        if (ctx.path !== '/sign-in/email' || typeof ctx.body?.email !== 'string') return
        await recordSignInFailure(signInAttempts, ctx.body.email, ctx.context.returned)
      }),
    },
    databaseHooks: {
      session: { create: { before: activateOrganization } },
      verification: { create: { before: dropEarlierResetLinks } },
    },
    plugins: [
      organization(organizationOptions),
      admin({
        ac: platformAccessControl,
        roles: platformAccessRoles,
        defaultRole: DEFAULT_PLATFORM_ROLE,
        adminRoles: [platformRoleSchema.enum.admin],
      }),
      ...(options.nativeApp ? [expo()] : []),
    ],
  })
}

export type Auth = ReturnType<typeof createAuth>
export type AuthSession = Auth['$Infer']['Session']
