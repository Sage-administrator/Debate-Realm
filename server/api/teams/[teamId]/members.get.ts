import { prisma } from '../../../lib/prisma'
import { assertTeamExists, requireTeamReader, canSeeUserContact } from '../../../utils/team-auth'

export default defineEventHandler(async (event) => {
  try {
    const id = getRouterParam(event, 'teamId')!
    const currentUser = await requireTeamReader(event, prisma, id)
    await assertTeamExists(prisma, id)

    const members = await prisma.teamMember.findMany({
      where: { teamId: id },
      include: {
        user: true,
        assignedMatches: {
          include: { match: true },
        },
      },
    })

    return members.map((m) => ({
      id: m.id,
      userId: m.userId,
      username: m.user.username,
      nickname: m.user.nickname,
      // 邮箱属于敏感字段：仅本人或 system_admin 可见
      email: canSeeUserContact(currentUser, m.userId) ? m.user.email : null,
      avatar: m.user.avatar,
      role: m.user.role,
      assignedMatches: m.assignedMatches.map((am) => ({
        matchId: am.matchId,
        matchRound: am.match.round,
      })),
      createdAt: m.createdAt,
    }))
  } catch (error) {
    const err = error as { statusCode?: number }
    if (err.statusCode) throw error
    console.error('Get team members error:', error)
    throw createError({ statusCode: 500, message: '获取团队成员失败' })
  }
})
