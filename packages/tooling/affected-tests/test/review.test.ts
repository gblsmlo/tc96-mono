import { describe, expect, test } from 'bun:test'
import { parseReviewConfig, type ReviewConfig, routeReview } from '../src'

const CONFIG: ReviewConfig = {
  labels: {
    'review:code': { prompt: 'code.md', model: 'claude-sonnet-5-5', maxTurns: 30 },
    'review:backend': {
      prompt: 'backend.md',
      model: 'claude-sonnet-5-5',
      maxTurns: 30,
      paths: ['apps/api/**', 'packages/core/**'],
    },
    'review:security': { prompt: 'security.md', model: 'claude-opus-5-5', maxTurns: 60 },
  },
}

const route = (label: string, files: string[]) => routeReview({ label, files, repository: 'acme/app', pr: 12 }, CONFIG)

describe('routeReview', () => {
  test('a review without paths runs for any change, with its model and turn budget', () => {
    expect(route('review:security', ['README.md'])).toEqual({
      run: true,
      prompt:
        'REPO: acme/app. PR NUMBER: 12. Read .github/agent-review/prompts/common.md, then .github/agent-review/prompts/security.md, and review this pull request as they say.',
      model: 'claude-opus-5-5',
      maxTurns: 60,
    })
  })

  test('a review with paths runs when one changed file matches', () => {
    expect(route('review:backend', ['README.md', 'packages/core/tasks/src/rules.ts'])).toMatchObject({
      run: true,
      model: 'claude-sonnet-5-5',
    })
  })

  test('a review with paths is skipped, with the reason, when no changed file matches', () => {
    expect(route('review:backend', ['apps/admin/src/app.tsx'])).toEqual({
      run: false,
      reason: 'review:backend skipped: no changed file matches apps/api/**, packages/core/**',
    })
  })

  test('a label the config does not list starts nothing', () => {
    for (const label of ['review:deep', 'e2e', 'bug'])
      expect(route(label, ['apps/api/src/app.ts'])).toEqual({
        run: false,
        reason: `${label} is not a review label of this repository`,
      })
  })

  test('a label that only shares a prefix with a listed one starts nothing', () => {
    expect(route('review:code-extra', ['apps/api/src/app.ts']).run).toBe(false)
  })
})

describe('parseReviewConfig', () => {
  test('accepts the reviews, keeping paths only where given', () => {
    expect(parseReviewConfig(CONFIG)).toEqual(CONFIG)
  })

  test('refuses a config without labels', () => {
    expect(parseReviewConfig({})).toBe('the config needs a "labels" object')
    expect(parseReviewConfig({ labels: [] })).toBe('"labels" must map a label to its review')
  })

  test('refuses a label outside the review: namespace', () => {
    for (const label of ['bug', 'review:', 'review:Deep', 'Review:code'])
      expect(parseReviewConfig({ labels: { [label]: CONFIG.labels['review:code'] } })).toBe(
        `"${label}" is not a review label: review:<lowercase name>`,
      )
  })

  test('refuses a prompt that is not a bare markdown file name', () => {
    for (const prompt of ['../secrets.md', 'prompts/code.md', 'code.txt', 7])
      expect(
        parseReviewConfig({ labels: { 'review:code': { prompt, model: 'claude-sonnet-5-5', maxTurns: 30 } } }),
      ).toBe('"review:code" needs "prompt": a file name in .github/agent-review/prompts')
  })

  test('refuses a model that is not a Claude id', () => {
    for (const model of ['gpt-5', 'claude sonnet', ''])
      expect(parseReviewConfig({ labels: { 'review:code': { prompt: 'code.md', model, maxTurns: 30 } } })).toBe(
        '"review:code" needs "model": a Claude model id',
      )
  })

  test('refuses a turn budget out of range', () => {
    for (const maxTurns of [0, 201, 2.5, '30'])
      expect(
        parseReviewConfig({ labels: { 'review:code': { prompt: 'code.md', model: 'claude-sonnet-5-5', maxTurns } } }),
      ).toBe('"review:code" needs "maxTurns": a whole number from 1 to 200')
  })

  test('refuses empty or non-text paths', () => {
    for (const paths of [[], [1], 'apps/**'])
      expect(
        parseReviewConfig({
          labels: { 'review:code': { prompt: 'code.md', model: 'claude-sonnet-5-5', maxTurns: 30, paths } },
        }),
      ).toBe('"review:code" "paths" must be a non-empty list of globs')
  })
})
