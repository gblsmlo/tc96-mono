import { describe, expect, test } from 'bun:test'
import { activityEventResponse } from '../src'

// What leaves the package is decided by activityEventResponse, never by the row. A new column of the table fails
// @tc96/database's test/contracts.test.ts until someone decides whether it is public.

describe('what an activity event shows', () => {
  test('activityEventResponse lists exactly the columns decided to be public', () => {
    expect(Object.keys(activityEventResponse.shape).sort()).toEqual([
      'action',
      'actor',
      'actorType',
      'changes',
      'entityId',
      'entityType',
      'id',
      'occurredAt',
    ])
  })
})
