import { prisma } from '../../lib/prisma'
import { getUserFromEventWithSession } from '../../utils/auth'
import { canReadTeam, canSeeUserContact } from '../../utils/team-auth'

export default defineEventHandler(async (event) => {
  try {
    const id = getRouterParam(event, 'teamId')!
    const user = await getUserFromEventWithSession(event, prisma)

    // 先取团队再判定权限：匿名返回 401，跨团队统一 403（不泄露团队是否存在）
    if (!canReadTeam(user, id)) {
      throw createError({ statusCode: 403, message: '无权限查看此团队' })
    }

    const team = await prisma.team.findUnique({
      where: { id },
      include: {
        members: {
          include: { user: true },
        },
        tournaments: {
          select: { id: true, name: true, status: true },
        },
        _count: {
          select: { users: true },
        },
      },
    })

    if (!team) {
      throw createError({ statusCode: 404, message: '团队不存在' })
    }

    return {
      id: team.id,
      name: team.name,
      mode: team.mode,
      botConfig: {
        botAppId: team.botAppId,
        botChannelId: team.botChannelId,
      },
      members: team.members.map((m) => ({
        id: m.id,
        userId: m.userId,
        username: m.user.username,
        nickname: m.user.nickname,
        // 邮箱属于敏感字段：仅本人或 system_admin 可见
        email: canSeeUserContact(user, m.userId) ? m.user.email : null,
        avatar: m.user.avatar,
        role: m.user.role,
      })),
      memberCount: team._count.users,
      tournaments: team.tournaments,
      createdAt: team.createdAt,
    }
  } catch (error) {
    const err = error as { statusCode?: number }
    if (err.statusCode) throw error
    console.error('Get team error:', error)
    throw createError({ statusCode: 500, message: '获取团队详情失败' })
  }
})
