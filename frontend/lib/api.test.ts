import { describe, expect, it } from 'vitest'
import { isRateLimited } from './api'

describe('isRateLimited', () => {
  it('is true for an HTTP 429 response', () => {
    expect(isRateLimited({ isAxiosError: true, response: { status: 429 } })).toBe(true)
  })

  it('is false for other HTTP errors', () => {
    expect(isRateLimited({ isAxiosError: true, response: { status: 500 } })).toBe(false)
  })

  it('is false when there was no response (network error, cold start)', () => {
    expect(isRateLimited({ isAxiosError: true })).toBe(false)
  })

  it('is false for errors that are not axios errors', () => {
    expect(isRateLimited(new Error('boom'))).toBe(false)
  })
})
