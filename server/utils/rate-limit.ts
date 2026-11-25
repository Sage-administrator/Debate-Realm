// 基础内存限流器（Phase 2）
//
// 目的：为登录、公开报名、投票等高风险匿名接口提供最低成本的基础防刷。
// 约束：
// - 单实例内存实现，不适用于多实例部署（Phase 5 再评估共享存储）；
// - 固定窗口计数，足够阻断暴力破解与脚本刷接口；
// - 维度由调用方决定（IP / IP+用户名），不记录任何敏感信息。

import type { H3Event } from 'h3'
import { createError, setResponseHeader } from 'h3'
import { getClientIp } from './common'

export interface RateLimitRule {
  /** 窗口内允许的最大次数 */
  limit: number
  /** 窗口长度（毫秒） */
  windowMs: number
}

interface Bucket {
  count: number
  resetAt: number
}

const buckets = new Map<string, Bucket>()
const MAX_BUCKETS = 10_000

function bucketKey(scope: string, key: string): string {
  return `${scope}:${key}`
}

function pruneExpired(now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key)
  }
}

function peek(scope: string, key: string, rule: RateLimitRule, now = Date.now()) {
  const bucket = buckets.get(bucketKey(scope, key))
  if (!bucket || bucket.resetAt <= now) {
    return { allowed: true, remaining: rule.limit, retryAfterSeconds: 0 }
  }
  const remaining = Math.max(0, rule.limit - bucket.count)
  return {
    allowed: bucket.count < rule.limit,
    remaining,
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  }
}

/**
 * 检查并消耗一次配额。每次调用都会计数（适合“所有请求都要限流”的场景）。
 */
export function consumeRateLimit(
  scope: string,
  key: string,
  rule: RateLimitRule,
  now = Date.now(),
) {
  const existing = buckets.get(bucketKey(scope, key))
  if (!existing || existing.resetAt <= now) {
    if (buckets.size >= MAX_BUCKETS) pruneExpired(now)
    buckets.set(bucketKey(scope, key), { count: 1, resetAt: now + rule.windowMs })
    return { allowed: true, remaining: rule.limit - 1, retryAfterSeconds: 0 }
  }

  if (existing.count >= rule.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    }
  }

  existing.count += 1
  return {
    allowed: true,
    remaining: rule.limit - existing.count,
    retryAfterSeconds: 0,
  }
}

/** 仅查询配额，不计数（适合“失败才计数”的登录场景） */
export function checkRateLimit(scope: string, key: string, rule: RateLimitRule, now = Date.now()) {
  return peek(scope, key, rule, now)
}

/**
 * 登录失败时记录一次失败；成功登录时调用 resetRateLimit 清零，
 * 避免正常用户因多次成功登录被误伤。
 */
export function recordRateLimitFailure(
  scope: string,
  key: string,
  rule: RateLimitRule,
  now = Date.now(),
) {
  const existing = buckets.get(bucketKey(scope, key))
  if (!existing || existing.resetAt <= now) {
    buckets.set(bucketKey(scope, key), { count: 1, resetAt: now + rule.windowMs })
    return
  }
  existing.count += 1
}

export function resetRateLimit(scope: string, key: string): void {
  buckets.delete(bucketKey(scope, key))
}

/** 仅供测试：清空全部计数 */
export function resetAllRateLimits(): void {
  buckets.clear()
}

/**
 * handler 级限流：按客户端 IP 计数，超限抛 429 并带 Retry-After。
 */
export function enforceIpRateLimit(event: H3Event, scope: string, rule: RateLimitRule): void {
  const result = consumeRateLimit(scope, getClientIp(event), rule)
  if (!result.allowed) {
    setResponseHeader(event, 'retry-after', result.retryAfterSeconds)
    throw createError({
      statusCode: 429,
      message: `请求过于频繁，请 ${result.retryAfterSeconds} 秒后再试`,
    })
  }
}
