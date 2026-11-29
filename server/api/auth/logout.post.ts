// POST /api/auth/logout — 注销当前设备：失效当前会话与令牌，并清除认证 Cookie
//
// 设计说明：
// - 单设备登录策略下，注销即让本机令牌失效，因此递增 tokenVersion；
//   这样即使旧 JWT 被复制，也无法再通过 getUserFromEventWithSession 的会话校验。
// - 注销是幂等操作：令牌已失效/未登录时仍清除 Cookie 并返回成功，避免客户端卡在“已登录”状态。
import { setCookie, type H3Event } from 'h3'
import { prisma } from '../../lib/prisma'
import { TOKEN_COOKIE, USER_COOKIE, getUserFromEventWithSession } from '../../utils/auth'
import { logAudit, logger } from '../../utils/logger'

function clearAuthCookies(event: H3Event, isProduction: boolean) {
  const options = {
    maxAge: 0,
    path: '/',
    httpOnly: false,
    secure: isProduction,
    sameSite: 'lax' as const,
  }
  setCookie(event, TOKEN_COOKIE, '', options)
  setCookie(event, USER_COOKIE, '', options)
}

export default defineEventHandler(async (event) => {
  const isProduction = process.env.NODE_ENV === 'production'

  try {
    const payload = await getUserFromEventWithSession(event, prisma)
    const now = new Date()

    await prisma.$transaction([
      // 使当前用户的所有旧 JWT 立即失效（单设备策略下等价于注销当前设备）
      prisma.user.update({
        where: { id: payload.userId },
        data: { tokenVersion: { increment: 1 } },
      }),
      // 将会话台账标记为已注销；sessionId 缺失时退化为清理该用户全部活跃会话
      prisma.userLoginSession.updateMany({
        where: { userId: payload.userId, isActive: true, id: payload.sessionId },
        data: { isActive: false, loggedOutAt: now },
      }),
    ])
    logAudit('auth.logout', { userId: payload.userId, sessionId: payload.sessionId })
  } catch (error) {
    const statusCode = (error as { statusCode?: number }).statusCode
    if (statusCode !== 401) {
      logger.error('auth.logout_failed', {
        error: error instanceof Error ? error.message : String(error),
      })
      throw createError({ statusCode: 500, message: '注销失败' })
    }
    // 令牌已失效：继续清理 Cookie，保证幂等
  }

  clearAuthCookies(event, isProduction)

  return { success: true, message: '已退出登录' }
})
