import { afterEach, describe, expect, it } from 'vitest'
import {
  checkRateLimit,
  consumeRateLimit,
  enforceIpRateLimit,
  getRateLimitBucketCount,
  recordRateLimitFailure,
  resetAllRateLimits,
  resetRateLimit,
} from '../../../server/utils/rate-limit'
import { createTestEvent } from '../../helpers/test-event'

const rule = { limit: 2, windowMs: 1000 }

afterEach(() => {
  resetAllRateLimits()
})

describe('rate-limit', () => {
  it('固定窗口内超过阈值后拒绝', () => {
    const now = 1_000
    expect(consumeRateLimit('s', 'k', rule, now).allowed).toBe(true)
    expect(consumeRateLimit('s', 'k', rule, now + 1).allowed).toBe(true)
    const denied = consumeRateLimit('s', 'k', rule, now + 2)
    expect(denied.allowed).toBe(false)
    expect(denied.retryAfterSeconds).toBeGreaterThan(0)
  })

  it('窗口过期后重新放行', () => {
    const now = 1_000
    consumeRateLimit('s', 'k', rule, now)
    consumeRateLimit('s', 'k', rule, now)
    expect(consumeRateLimit('s', 'k', rule, now + 1001).allowed).toBe(true)
  })

  it('失败计数可独立于成功请求，并支持清零', () => {
    recordRateLimitFailure('login', 'ip|u', rule, 0)
    recordRateLimitFailure('login', 'ip|u', rule, 0)
    expect(checkRateLimit('login', 'ip|u', rule, 0).allowed).toBe(false)
    resetRateLimit('login', 'ip|u')
    expect(checkRateLimit('login', 'ip|u', rule, 0).allowed).toBe(true)
  })

  it('不同 scope / key 互不影响', () => {
    consumeRateLimit('a', 'k', rule, 0)
    consumeRateLimit('a', 'k', rule, 0)
    expect(consumeRateLimit('a', 'k', rule, 0).allowed).toBe(false)
    expect(consumeRateLimit('b', 'k', rule, 0).allowed).toBe(true)
    expect(consumeRateLimit('a', 'other', rule, 0).allowed).toBe(true)
  })

  it('失败计数路径同样受桶上限保护（防止随机用户名撑爆内存）', () => {
    // 超过 MAX_BUCKETS 后必须淘汰旧桶，而不是无限增长
    for (let i = 0; i < 10_050; i += 1) {
      recordRateLimitFailure('cap', `user-${i}`, rule, 0)
    }
    expect(getRateLimitBucketCount()).toBeLessThanOrEqual(10_000)
  })

  it('enforceIpRateLimit 超限时抛 429 并带 Retry-After', () => {
    const { event, getResponseHeader } = createTestEvent({})
    enforceIpRateLimit(event, 'scope-429', { limit: 1, windowMs: 60_000 })
    try {
      enforceIpRateLimit(event, 'scope-429', { limit: 1, windowMs: 60_000 })
      throw new Error('应当抛出 429')
    } catch (error) {
      const err = error as { statusCode?: number }
      expect(err.statusCode).toBe(429)
    }
    expect(getResponseHeader('retry-after')).toBeTruthy()
  })
})
