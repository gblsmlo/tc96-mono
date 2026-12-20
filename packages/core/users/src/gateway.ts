import type { CreateUserBody, ListUsersQuery, User } from './contract'

// The ports of the users domain: what it needs from storage, in its own words. `@tc96/database/stores`
// implements them (`createUserStore`), and only the api's composition root hands a store to the use-cases.
//
// `users` is identity across tenants: one row per person, many organizations each. Every method an organization's
// operator reaches takes the `organizationId` of the session and answers only about members of it: a user of another
// organization is `undefined`, as one that does not exist, so its existence never leaks.

/** The active organization of the session, as a number. */
export type OrganizationScope = { organizationId: number }

/** One membership of an organization, as the rules read it. Better Auth may store a role comma-separated. */
export type Membership = { userId: number; role: string }

export interface UsersGateway {
  /** Runs `work` all or nothing; the locks `work` takes hold until it returns. */
  transaction<T>(work: (tx: UsersTransaction) => Promise<T>): Promise<T>
  /** One page of the members of the organization, in id order, and how many there are. */
  listMembers(input: OrganizationScope & ListUsersQuery): Promise<{ items: User[]; total: number }>
  /** One member of the organization, or `undefined` for an unknown id and for a user who is not a member. */
  findMember(input: OrganizationScope & { id: number }): Promise<User | undefined>
  /** The signed-in user's own row, with no organization scope. Never with an id that came from a request. */
  findSessionUser(id: number): Promise<User | undefined>
  /** The name of each user of `ids` that exists, with no organization scope; an unknown id is left out. */
  findNames(ids: readonly number[]): Promise<{ id: number; name: string }[]>
}

/** What a use-case may do inside `UsersGateway.transaction`. */
export interface UsersTransaction {
  /** Writes the user, or `undefined` when the email is taken, by anyone in any organization: then nothing is written. */
  insertUser(user: CreateUserBody): Promise<User | undefined>
  insertMembership(input: OrganizationScope & { userId: number; role: string }): Promise<void>
  /**
   * Reads and locks the memberships of the organization (all of them, or those of `userIds`), in one order every caller
   * shares, so two transactions never wait on each other in a cycle.
   */
  lockMemberships(organizationId: number, userIds?: readonly number[]): Promise<Membership[]>
  /** Renames a member, or `undefined` for a user who is not a member. `name: undefined` writes nothing and throws. */
  renameMember(input: OrganizationScope & { id: number; name: string | undefined }): Promise<User | undefined>
  /** Removes the membership only: the user, its accounts, sessions and other memberships stay. */
  deleteMembership(input: OrganizationScope & { userId: number }): Promise<void>
}
