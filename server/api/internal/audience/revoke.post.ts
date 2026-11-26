// ════════════════════════════════════════════════════
// POST /api/internal/audience/revoke — 撤销观众临时发言
// 由计时程序或管理员调用
// 请求体：{ teamId, guildId, channelId, userId, username, internalKey }
// ════════════════════════════════════════════════════
import { prisma } from '../../../lib/prisma'
import { getBotInstance } from '../../../lib/bot-ws'
import { revokeAudienceSpeak } from '../../../lib/bot-permissions'
import { verifyInternalKey } from '../../../utils/internal-auth'
import { InternalAudienceRevokeRequest } from '../../../../shared/schemas/internal'

export default defineEventHandler(async (event) => {
  try {
    await verifyInternalKey(event)
    const { teamId, guildId, channelId, userId, username } = await validateBody(
      event,
      InternalAudienceRevokeRequest,
    )

    // 获取 Bot 实例
    const botInstance = getBotInstance(teamId)
    if (!botInstance || !botInstance.config) {
      throw createError({ statusCode: 400, message: 'Bot 未启动，请先连接 Bot' })
    }

    // 撤销临时发言
    const result = await revokeAudienceSpeak(
      prisma,
      botInstance.config,
      teamId,
      guildId,
      channelId,
      userId,
      username,
      'timer_system',
    )

    if (!result.success) {
      throw createError({ statusCode: 400, message: result.message })
    }

    return {
      success: true,
      message: result.message,
    }
  } catch (error: unknown) {
    if ((error as { statusCode?: number }).statusCode) throw error
    console.error('[Internal Audience Revoke] 撤销失败:', error)
    throw createError({ statusCode: 500, message: '撤销观众临时发言失败' })
  }
})
