/**
 * Phase 0 回归测试：登录 → 确认登录 → 旧设备被踢下线。
 *
 * 以当前线上行为为准（不包含 Phase 2 才修复的「注销不失效」缺陷）。
 * 使用独立临时 SQLite（tests/setup/test-db.ts），不接触 prisma/dev.db。
 */
import { describe, it, expect } from 'vitest'
import { prisma } from '../../../server/lib/prisma'
import { createUser, TEST_PASSWORD } from '../../fixtures/db'
import { createTestEvent } from '../../helpers/test-event'
import {
  getUserFromEventWithSession,
  KICKED_MESSAGE,
  requireRole,
} from '../../../server/utils/auth'
import loginHandler from '../../../server/api/auth/login.post'
import confirmLoginHandler from '../../../server/api/auth/confirm-login.post'
import logoutHandler from '../../../server/api/auth/logout.post'

interface LoginResponse {
  token: string
  sessionId: string
  needConfirm: boolean
  tokenVersion?: number
  user: { id: string; username: string }
}

async function expectHttpStatus(promise: Promise<unknown>, statusCode: number) {
  try {
    await promise
    throw new Error(`期望 HTTP ${statusCode}，但请求成功返回`)
  } catch (error) {
    const err = error as { statusCode?: number; message?: string }
    expect(err.statusCode).toBe(statusCode)
  }
}

describe('auth: 登录 / 确认登录 / 踢下线', () => {
  it('用户名或密码错误返回 401，且不创建会话', async () => {
    const user = await createUser(prisma, { username: 'auth-wrong-password' })

    await expectHttpStatus(
      loginHandler(
        createTestEvent({
          body: { username: user.username, password: 'wrong-password' },
        }).event,
      ),
      401,
    )

    const sessions = await prisma.userLoginSession.findMany({ where: { userId: user.id } })
    expect(sessions).toHaveLength(0)
  })

  it('首次登录返回 token 与 session，并写入 HttpOnly=false 的 auth_token Cookie', async () => {
    const user = await createUser(prisma, { username: 'auth-first-login' })

    const { event, getResponseHeader } = createTestEvent({
      body: { username: user.username, password: TEST_PASSWORD },
      headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0.0.0' },
    })

    const result = (await loginHandler(event)) as LoginResponse

    expect(result.needConfirm).toBe(false)
    expect(result.token).toBeTruthy()
    expect(result.sessionId).toBeTruthy()
    expect(result.user.id).toBe(user.id)
    expect(getResponseHeader('set-cookie')).toContain('auth_token=')

    const session = await prisma.userLoginSession.findUnique({
      where: { id: result.sessionId },
    })
    expect(session?.isActive).toBe(true)
    expect(session?.deviceInfo).toBe('Chrome on Windows')
  })

  it('已有活跃会话时再次登录返回 needConfirm，而不是直接签发 token', async () => {
    const user = await createUser(prisma, { username: 'auth-need-confirm' })
    const first = (await loginHandler(
      createTestEvent({
        body: { username: user.username, password: TEST_PASSWORD },
        headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0.0.0' },
      }).event,
    )) as LoginResponse

    const second = (await loginHandler(
      createTestEvent({
        body: { username: user.username, password: TEST_PASSWORD },
        headers: { 'user-agent': 'Mozilla/5.0 (Macintosh) Firefox/121.0' },
      }).event,
    )) as LoginResponse

    expect(second.needConfirm).toBe(true)
    expect(second.token).toBeUndefined()
    expect(second).toMatchObject({
      userId: user.id,
      tokenVersion: 0,
    })

    const activeSessions = await prisma.userLoginSession.findMany({
      where: { userId: user.id, isActive: true },
    })
    expect(activeSessions).toHaveLength(1)
    expect(activeSessions[0]!.id).toBe(first.sessionId)
  })

  it('确认登录后旧 token 被踢下线，新 token 可通过服务端会话校验', async () => {
    const user = await createUser(prisma, { username: 'auth-confirm-kick' })

    const first = (await loginHandler(
      createTestEvent({
        body: { username: user.username, password: TEST_PASSWORD },
        headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0.0.0' },
      }).event,
    )) as LoginResponse

    const confirmed = (await confirmLoginHandler(
      createTestEvent({
        body: { username: user.username, password: TEST_PASSWORD },
        headers: { 'user-agent': 'Mozilla/5.0 (Macintosh) Safari/605.1.15' },
      }).event,
    )) as LoginResponse

    expect(confirmed.tokenVersion).toBe(1)
    expect(confirmed.sessionId).not.toBe(first.sessionId)

    // 旧 token 必须被拒绝，并返回标准踢下线文案
    const oldEvent = createTestEvent({
      headers: { authorization: `Bearer ${first.token}` },
    }).event
    try {
      await getUserFromEventWithSession(oldEvent, prisma)
      throw new Error('旧 token 不应通过会话校验')
    } catch (error) {
      const err = error as { statusCode?: number; message?: string }
      expect(err.statusCode).toBe(401)
      expect(err.message).toBe(KICKED_MESSAGE)
    }

    // 新 token 正常通过
    const newEvent = createTestEvent({
      headers: { authorization: `Bearer ${confirmed.token}` },
    }).event
    const payload = await getUserFromEventWithSession(newEvent, prisma)
    expect(payload.userId).toBe(user.id)
    expect(payload.tokenVersion).toBe(1)

    // 会话台账：仅新会话处于活跃状态
    const sessions = await prisma.userLoginSession.findMany({
      where: { userId: user.id },
      orderBy: { loggedInAt: 'asc' },
    })
    expect(sessions).toHaveLength(2)
    expect(sessions.filter((s) => s.isActive)).toHaveLength(1)
    expect(sessions.find((s) => s.isActive)?.id).toBe(confirmed.sessionId)
  })

  it('确认登录时密码错误返回 401，且不递增 tokenVersion', async () => {
    const user = await createUser(prisma, { username: 'auth-confirm-wrong' })

    await expectHttpStatus(
      confirmLoginHandler(
        createTestEvent({
          body: { username: user.username, password: 'wrong-password' },
        }).event,
      ),
      401,
    )

    const fresh = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
    expect(fresh.tokenVersion).toBe(0)
  })
})

describe('auth: 注销会话生命周期', () => {
  it('注销后旧 token 立即失效、会话标记为已注销，再次登录不再需要确认', async () => {
    const user = await createUser(prisma, { username: 'auth-logout' })

    const loggedIn = (await loginHandler(
      createTestEvent({
        body: { username: user.username, password: TEST_PASSWORD },
        headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0.0.0' },
      }).event,
    )) as LoginResponse

    const { event, getResponseHeader } = createTestEvent({
      body: {},
      headers: { authorization: `Bearer ${loggedIn.token}` },
    })
    const result = (await logoutHandler(event)) as { success: boolean }

    expect(result.success).toBe(true)
    expect(getResponseHeader('set-cookie')).toContain('auth_token=')
    // 清除 Cookie 必须使用 Max-Age=0/过期时间
    expect(getResponseHeader('set-cookie')).toMatch(/auth_token=;.*Max-Age=0/i)

    // 旧 token 因 tokenVersion 递增而失效
    await expectHttpStatus(
      getUserFromEventWithSession(
        createTestEvent({ headers: { authorization: `Bearer ${loggedIn.token}` } }).event,
        prisma,
      ),
      401,
    )
    // 角色守卫同样必须拒绝已注销令牌（避免管理员接口继续可用）
    await expectHttpStatus(
      requireRole(
        createTestEvent({ headers: { authorization: `Bearer ${loggedIn.token}` } }).event,
        'admin',
      ),
      401,
    )

    const session = await prisma.userLoginSession.findUniqueOrThrow({
      where: { id: loggedIn.sessionId },
    })
    expect(session.isActive).toBe(false)
    expect(session.loggedOutAt).toBeTruthy()

    // 再次登录：没有活跃会话，不应再弹“其他设备在线”
    const again = (await loginHandler(
      createTestEvent({
        body: { username: user.username, password: TEST_PASSWORD },
      }).event,
    )) as LoginResponse
    expect(again.needConfirm).toBe(false)
    expect(again.token).toBeTruthy()
    expect(again.token).not.toBe(loggedIn.token)
  })

  it('登录时清理 tokenVersion 落后的残留活跃会话，避免 needConfirm 误报', async () => {
    const user = await createUser(prisma, { username: 'auth-stale-session' })

    // 模拟历史遗留：会话仍为活跃，但 tokenVersion 落后于用户当前版本
    const stale = await prisma.userLoginSession.create({
      data: {
        userId: user.id,
        tokenVersion: 0,
        deviceInfo: '旧设备',
        isActive: true,
      },
    })
    await prisma.user.update({ where: { id: user.id }, data: { tokenVersion: 3 } })

    const result = (await loginHandler(
      createTestEvent({
        body: { username: user.username, password: TEST_PASSWORD },
      }).event,
    )) as LoginResponse

    expect(result.needConfirm).toBe(false)
    expect(result.token).toBeTruthy()

    const cleaned = await prisma.userLoginSession.findUniqueOrThrow({ where: { id: stale.id } })
    expect(cleaned.isActive).toBe(false)
    expect(cleaned.loggedOutAt).toBeTruthy()
  })

  it('连续失败达到阈值后返回 429，即使之后输入正确密码也被暂时拒绝', async () => {
    const user = await createUser(prisma, { username: 'auth-rate-limit' })

    for (let attempt = 0; attempt < 10; attempt += 1) {
      await expectHttpStatus(
        loginHandler(
          createTestEvent({
            body: { username: user.username, password: 'wrong-password' },
          }).event,
        ),
        401,
      )
    }

    const denied = createTestEvent({
      body: { username: user.username, password: 'wrong-password' },
    })
    await expectHttpStatus(loginHandler(denied.event), 429)
    expect(denied.getResponseHeader('retry-after')).toBeTruthy()

    await expectHttpStatus(
      loginHandler(
        createTestEvent({
          body: { username: user.username, password: TEST_PASSWORD },
        }).event,
      ),
      429,
    )
  })

  it('未登录或令牌失效时注销仍返回成功并清除 Cookie（幂等）', async () => {
    const { event, getResponseHeader } = createTestEvent({ body: {} })
    const result = (await logoutHandler(event)) as { success: boolean }

    expect(result.success).toBe(true)
    expect(getResponseHeader('set-cookie')).toContain('auth_token=')
  })
})
