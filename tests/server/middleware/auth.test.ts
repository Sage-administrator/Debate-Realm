/**
 * Phase 2：全局认证中间件的回归测试。
 *
 * 重点覆盖本次修复的 Cookie 快速路径（event.context.cookies 不存在 → getCookie），
 * 以及 tokenVersion 失效（注销/踢下线）后不注入用户。
 */
import { describe, expect, it } from 'vitest'
import type { H3Event } from 'h3'
import { prisma } from '../../../server/lib/prisma'
import { generateToken, type JWTPayload } from '../../../server/lib/jwt'
import { createUser } from '../../fixtures/db'
import { createTestEvent } from '../../helpers/test-event'
import authMiddleware from '../../../server/middleware/auth'
import type { User } from '../../../server/lib/generated/client'

function payloadOf(user: User): JWTPayload {
  return {
    userId: user.id,
    username: user.username,
    role: user.role,
    mode: user.mode,
    teamId: user.teamId,
    tokenVersion: user.tokenVersion,
    sessionId: `session-${user.id}`,
  }
}

function contextUser(event: H3Event): JWTPayload | undefined {
  return (event.context as { user?: JWTPayload }).user
}

describe('server/middleware/auth', () => {
  it('Cookie 中的 token 可通过鉴权（修复 cookies 快速路径）', async () => {
    const user = await createUser(prisma, { username: 'mw-cookie-ok' })
    const token = generateToken(payloadOf(user))

    const { event } = createTestEvent({ headers: { cookie: `auth_token=${token}` } })
    await authMiddleware(event)

    expect(contextUser(event)?.userId).toBe(user.id)
  })

  it('Authorization: Bearer 可通过鉴权', async () => {
    const user = await createUser(prisma, { username: 'mw-bearer-ok' })
    const token = generateToken(payloadOf(user))

    const { event } = createTestEvent({ headers: { authorization: `Bearer ${token}` } })
    await authMiddleware(event)

    expect(contextUser(event)?.userId).toBe(user.id)
  })

  it('tokenVersion 已失效（注销/被踢）时不注入用户', async () => {
    const user = await createUser(prisma, { username: 'mw-revoked' })
    const token = generateToken(payloadOf(user))

    await prisma.user.update({ where: { id: user.id }, data: { tokenVersion: 1 } })

    const { event } = createTestEvent({ headers: { cookie: `auth_token=${token}` } })
    await authMiddleware(event)

    expect(contextUser(event)).toBeUndefined()
  })

  it('无效 token 不抛错、不注入用户', async () => {
    const { event } = createTestEvent({ headers: { authorization: 'Bearer not-a-jwt' } })
    await authMiddleware(event)
    expect(contextUser(event)).toBeUndefined()
  })

  it('公开路径（登录）直接跳过，不解析 token', async () => {
    const user = await createUser(prisma, { username: 'mw-public' })
    const token = generateToken(payloadOf(user))

    const { event } = createTestEvent({ headers: { cookie: `auth_token=${token}` } })
    event.path = '/api/auth/login'
    event.node.req.url = '/api/auth/login'
    await authMiddleware(event)

    expect(contextUser(event)).toBeUndefined()
  })
})
