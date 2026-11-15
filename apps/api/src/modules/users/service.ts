/**
 * The users service, in the role Elysia gives `service.ts`: the logic, apart from the controller.
 * Here the logic already exists in the users package as plain `(db, input)` functions that know no
 * Elysia, so the service re-exports them instead of wrapping them. A use case only this api has
 * (one that combines two packages, say) is written here, in the same `(db, input)` shape.
 */
export { createUser, getSessionUser, getUserById, listUsers, removeMember, updateUser } from '@tc96/users'
