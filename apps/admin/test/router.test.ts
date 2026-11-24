import { describe, expect, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import { getRouter } from '../src/router'

describe('getRouter', () => {
  test('gives each router its own QueryClient in the route context, so two requests never share a cache', () => {
    const first = getRouter().options.context.queryClient
    const second = getRouter().options.context.queryClient
    expect(first).toBeInstanceOf(QueryClient)
    expect(second).toBeInstanceOf(QueryClient)
    expect(first).not.toBe(second)
  })
})
