import { describe, expect, test } from 'bun:test'
import { ACTIVITY_ACTIONS, activityEventResponse } from '../src/contract'

const event = {
  id: 1,
  at: new Date(),
  action: 'document_attached',
  actor: { id: 2, name: 'Ada' },
  changes: [{ field: 'status', from: 'open', to: 'completed' }],
  documentName: 'Minutes.pdf',
}

describe('activity contract', () => {
  test('the actions include the two a document writes on its target', () => {
    expect(ACTIVITY_ACTIONS).toContain('document_attached')
    expect(ACTIVITY_ACTIONS).toContain('document_removed')
  })

  test('an event with an actor, changes and a document name parses', () => {
    expect(activityEventResponse.parse(event)).toEqual(event)
  })

  test('the system has no actor, and a change carries any value', () => {
    expect(activityEventResponse.safeParse({ ...event, actor: null, documentName: null, changes: [] }).success).toBe(
      true,
    )
    expect(
      activityEventResponse.safeParse({ ...event, changes: [{ field: 'tags', from: null, to: [1, 2] }] }).success,
    ).toBe(true)
  })

  test('a change needs a field', () => {
    expect(activityEventResponse.safeParse({ ...event, changes: [{ from: 1, to: 2 }] }).success).toBe(false)
  })

  test('the public fields are pinned: the workspace and the subject do not leave', () => {
    expect(Object.keys(activityEventResponse.shape).sort()).toEqual(
      ['action', 'actor', 'at', 'changes', 'documentName', 'id'].sort(),
    )
  })
})
