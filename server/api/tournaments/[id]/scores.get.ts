// ════════════════════════════════════════════════════
// GET /api/tournaments/[id]/scores — 获取赛事评分详情
// 请求参数：?matchId=xxx（可选，指定比赛）&type=rankings（可选，获取排名）
// ════════════════════════════════════════════════════
import { prisma } from '../../../lib/prisma'
import { requireReadTournament } from '../../../utils/tournament-auth'
import { getMatchScores, getRankings, getTournamentScoreStats } from '../../../lib/bot-scoring'

export default defineEventHandler(async (event) => {
  try {
    const tournamentId = getRouterParam(event, 'id')!
    // 读权限：system_admin / 本团队 admin、subaccount、debater（只读）
    await requireReadTournament(event, prisma, tournamentId)

    const query = getQuery(event)
    const matchId = query.matchId as string
    const type = query.type as string

    // 按类型返回不同数据
    if (type === 'rankings') {
      const rankings = await getRankings(prisma, tournamentId)
      return { success: true, ...rankings }
    }

    if (type === 'stats') {
      const stats = await getTournamentScoreStats(prisma, tournamentId)
      return { success: true, ...stats }
    }

    if (matchId) {
      // 关键：matchId 必须属于当前赛事，避免跨赛事读取评分
      const match = await prisma.match.findFirst({
        where: { id: matchId, tournamentId, deletedAt: null },
        select: { id: true },
      })
      if (!match) {
        throw createError({ statusCode: 404, message: '比赛不存在或不属于该赛事' })
      }
      const scores = await getMatchScores(prisma, matchId)
      return { success: true, matchId, ...scores }
    }

    // 默认返回赛事评分统计
    const stats = await getTournamentScoreStats(prisma, tournamentId)
    return { success: true, ...stats }
  } catch (error: unknown) {
    if ((error as { statusCode?: number }).statusCode) throw error
    console.error('[Scores Get] 查询评分失败:', error)
    throw createError({ statusCode: 500, message: '查询评分失败' })
  }
})
