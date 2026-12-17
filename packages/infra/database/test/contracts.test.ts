import { describe, expect, test } from 'bun:test'
import { activityEventResponse, recordActivityInput } from '@tc96/activity/contract'
import { enqueueJobInput, jobRecord } from '@tc96/jobs/contract'
import { createTaskBody, taskResponse } from '@tc96/tasks/contract'
import { createUserBody, userResponse } from '@tc96/users/contract'
import { getTableColumns, type Table } from 'drizzle-orm'
import { activityEvents, jobs, tasks, users } from '../src/schemas'

// The drift test: each domain writes its contract by hand, and the tables live here. This is where the two
// meet. A response key must be a column with the same type and nullability; the columns a response leaves out are
// pinned, so a new column fails here until someone decides whether it is public (add it to the contract) or not (add
// it below); a body key must be a column too.

// A contract field, as far as this test needs it: whether it accepts a value. Structural, so the package declares no
// schema library of its own.
type Shape = Record<string, { safeParse: (value: unknown) => { success: boolean } }>

// One value of each column type, as drizzle reports it: the contract's field must accept it.
const SAMPLE: Record<string, unknown> = { number: 1, string: 'x', boolean: true, date: new Date(0) }

function drift(table: Table, shape: Shape) {
  const columns = getTableColumns(table)
  const problems: string[] = []
  for (const [key, field] of Object.entries(shape)) {
    const column = columns[key]
    if (!column) {
      problems.push(`${key}: not a column`)
      continue
    }
    // An enum column is a string whose values are known: the contract's field must accept the first one.
    const sample = column.enumValues?.[0] ?? SAMPLE[column.dataType]
    if (!field.safeParse(sample).success) problems.push(`${key}: refuses a ${column.dataType}`)
    if (field.safeParse(null).success === column.notNull) {
      problems.push(
        `${key}: ${column.notNull ? 'accepts null on a not-null column' : 'refuses null on a nullable column'}`,
      )
    }
  }
  return problems
}

const leftOut = (table: Table, shape: Shape) =>
  Object.keys(getTableColumns(table))
    .filter((key) => !(key in shape))
    .sort()

describe('the users contract against the users table', () => {
  test('every key of userResponse is a column of the same type and nullability', () => {
    expect(drift(users, userResponse.shape)).toEqual([])
  })

  test('userResponse leaves out only the platform role and the ban: a new column fails here until someone decides', () => {
    // Better Auth's admin plugin owns them, above every organization: an organization's admin never reads them.
    expect(leftOut(users, userResponse.shape)).toEqual(['banExpires', 'banReason', 'banned', 'role'])
  })

  test('every key of createUserBody is a column', () => {
    expect(Object.keys(createUserBody.shape).filter((key) => !(key in getTableColumns(users)))).toEqual([])
  })
})

describe('the tasks contract against the tasks table', () => {
  test('every key of taskResponse is a column of the same type and nullability', () => {
    expect(drift(tasks, taskResponse.shape)).toEqual([])
  })

  test('taskResponse leaves out only the organization: a new column fails here until someone decides', () => {
    expect(leftOut(tasks, taskResponse.shape)).toEqual(['organizationId'])
  })

  test('every key of createTaskBody is a column', () => {
    expect(Object.keys(createTaskBody.shape).filter((key) => !(key in getTableColumns(tasks)))).toEqual([])
  })
})

describe('the jobs contract against the jobs table', () => {
  test('every key of jobRecord is a column of the same type and nullability', () => {
    // `payload` and `result` are jsonb: the contract takes whatever the job's kind puts there.
    const { payload: _payload, result: _result, ...shape } = jobRecord.shape
    expect(drift(jobs, shape)).toEqual([])
  })

  test('jobRecord leaves out no column: a new one fails here until someone decides', () => {
    expect(leftOut(jobs, jobRecord.shape)).toEqual([])
  })

  test('every key of enqueueJobInput is a column', () => {
    expect(Object.keys(enqueueJobInput.shape).filter((key) => !(key in getTableColumns(jobs)))).toEqual([])
  })
})

describe('the activity contract against the activity_events table', () => {
  test('every column key of activityEventResponse has the type and nullability of its column', () => {
    // `actor` is joined from users and `changes` is jsonb; `entityType` is a text column the contract narrows.
    const { actor: _actor, changes: _changes, ...shape } = activityEventResponse.shape
    expect(drift(activityEvents, shape)).toEqual([])
  })

  test('activityEventResponse leaves out only what it joins or decides: a new column fails here', () => {
    expect(leftOut(activityEvents, activityEventResponse.shape)).toEqual(['actorUserId', 'organizationId'])
  })

  test('every key of recordActivityInput is a column, but the actor type that the use-case decides', () => {
    expect(Object.keys(recordActivityInput.shape).filter((key) => !(key in getTableColumns(activityEvents)))).toEqual(
      [],
    )
  })
})

describe('the drift check itself', () => {
  test('reports a key that is no column, a wrong type and a wrong nullability', () => {
    // Fields of the real contract, put on the wrong keys: a string, and a nullable string.
    const text = userResponse.shape.name
    const nullableText = userResponse.shape.image
    expect(drift(users, { nickname: text, id: text, image: text, name: nullableText })).toEqual([
      'nickname: not a column',
      'id: refuses a number',
      'image: refuses null on a nullable column',
      'name: accepts null on a not-null column',
    ])
  })
})
