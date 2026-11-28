import { prisma } from '../../lib/prisma'
import { getUserFromEventWithSession } from '../../utils/auth'
import { canReadTournament } from '../../utils/tournament-auth'

export default defineEventHandler(async (event) => {
  try {
    const id = getRouterParam(event, 'id')!
    const user = await getUserFromEventWithSession(event, prisma)

    // 软删除比赛对外表现为不存在，避免泄露已删除数据
    const match = await prisma.match.findFirst({
      where: { id, deletedAt: null },
      include: {
        tournament: true,
        standaloneMatch: true,
        timer: true,
        assignedMembers: { include: { member: { include: { user: true } } } },
      },
    })

    if (!match) throw createError({ statusCode: 404, message: '场次不存在' })

    // 访问范围：system_admin / 赛事所属团队成员 / 独立赛事所有者 / 本场分配人员
    const isSystemAdmin = user.role === 'system_admin'
    const canReadByTournament = !!match.tournament && canReadTournament(user, match.tournament)
    const canReadByStandalone =
      !!match.standaloneMatch && match.standaloneMatch.userId === user.userId
    const isAssigned = match.assignedMembers.some((am) => am.member.userId === user.userId)

    if (!isSystemAdmin && !canReadByTournament && !canReadByStandalone && !isAssigned) {
      throw createError({ statusCode: 403, message: '无权限查看此场次' })
    }

    return {
      id: match.id,
      round: match.round,
      orderNum: match.orderNum,
      teamA: match.teamA,
      teamB: match.teamB,
      winner: match.winner,
      scoreA: match.scoreA,
      scoreB: match.scoreB,
      status: match.status,
      scheduledAt: match.scheduledAt,
      tournament: match.tournament
        ? { id: match.tournament.id, name: match.tournament.name }
        : null,
      standaloneMatch: match.standaloneMatch
        ? { id: match.standaloneMatch.id, name: match.standaloneMatch.name }
        : null,
      timer: match.timer,
      assignedUsers: match.assignedMembers.map((am) => ({
        userId: am.member.user.id,
        username: am.member.user.username,
      })),
    }
  } catch (error) {
    const err = error as { statusCode?: number }
    if (err.statusCode) throw error
    console.error('Get match error:', error)
    throw createError({ statusCode: 500, message: '获取场次详情失败' })
  }
})
