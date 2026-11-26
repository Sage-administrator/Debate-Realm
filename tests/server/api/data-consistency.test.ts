/**
 * Phase 3 回归测试：Web 赛果与 Bot 评分两条路径口径一致。
 *
 * 覆盖：
 * - Web result.post 与 Bot submitScore 都写入 finished；
 * - 两条路径产生的积分榜排名一致；
 * - standings 正确统计 in_progress，且排除软删除比赛及其评分。
 */
import { describe, it, expect } from 'vitest'
import { prisma } from '../../../server/lib/prisma'
import {
  createMatch,
  createTeam,
  createTournament,
  createTournamentTeams,
  createUser,
} from '../../fixtures/db'
import { createTestEvent } from '../../helpers/test-event'
import resultHandler from '../../../server/api/matches/[id]/result.post'
import standingsHandler from '../../../server/api/tournaments/[id]/standings.get'
import { submitScore } from '../../../server/lib/bot-scoring'

interface StandingsResponse {
  success: boolean
  data: {
    standings: Array<{
      name: string
      points: number
      wins: number
      losses: number
      draws: number
    }>
    matchStats: {
      total: number
      finished: number
      ongoing: number
      pending: number
    }
    bestDebaters: Array<{ name: string; count: number }>
    judgeRankings: Array<{ name: string; count: number }>
  }
}

describe('Phase 3: Web / Bot 赛果口径一致', () => {
  it('Web 赛果与 Bot 评分都写入 finished，并进入同一积分榜', async () => {
    const admin = await createUser(prisma, { username: 'consistency-admin' })
    const team = await createTeam(prisma, admin.id, { name: '口径一致团队' })
    const tournament = await createTournament(prisma, team.id, {
      name: '口径一致赛事',
      format: 'round_robin',
      isPublic: true,
    })
    await createTournamentTeams(prisma, tournament.id, [
      '一致甲队',
      '一致乙队',
      '一致丙队',
      '一致丁队',
    ])

    const webMatch = await createMatch(prisma, tournament.id, {
      round: '第1轮',
      orderNum: 1,
      teamA: '一致甲队',
      teamB: '一致乙队',
    })
    const botMatch = await createMatch(prisma, tournament.id, {
      round: '第2轮',
      orderNum: 1,
      teamA: '一致丙队',
      teamB: '一致丁队',
    })
    await createMatch(prisma, tournament.id, {
      round: '第3轮',
      orderNum: 1,
      teamA: '一致甲队',
      teamB: '一致丙队',
      status: 'in_progress',
    })
    // 软删除的完赛比赛：不得进入统计、积分榜或最佳辩手/评委榜
    const deletedMatch = await createMatch(prisma, tournament.id, {
      round: '第4轮',
      orderNum: 1,
      teamA: '一致乙队',
      teamB: '一致丁队',
      status: 'finished',
      winner: '一致乙队',
      scoreA: 99,
      scoreB: 0,
      deletedAt: new Date(),
      deletedBy: admin.id,
      deleteReason: 'Phase 3 口径一致软删除',
    })
    await prisma.matchScore.create({
      data: {
        matchId: deletedMatch.id,
        tournamentId: tournament.id,
        judgeName: '幽灵评委',
        dimensions: JSON.stringify([{ name: '整体表现', score: 10 }]),
        scoreTeamA: 99,
        scoreTeamB: 0,
        winner: 'teamA',
        bestDebaterA: '幽灵辩手',
      },
    })

    const user = {
      userId: admin.id,
      username: admin.username,
      role: admin.role,
      mode: admin.mode,
      teamId: team.id,
      tokenVersion: admin.tokenVersion,
      sessionId: 'phase3-consistency-session',
    }

    // Web 路径
    const webResult = (await resultHandler(
      createTestEvent({
        params: { id: webMatch.id },
        user,
        body: { winner: 'A', scoreA: 3, scoreB: 1, judge: '线下评委' },
      }).event,
    )) as { data: { status: string } }
    expect(webResult.data.status).toBe('finished')

    // Bot 路径
    const botResult = await submitScore(prisma, {
      matchId: botMatch.id,
      tournamentId: tournament.id,
      judgeName: 'Bot 评委',
      dimensions: [{ name: '整体表现', score: 5 }],
      scoreTeamA: 3,
      scoreTeamB: 2,
      winner: 'teamA',
    })
    expect(botResult.success).toBe(true)

    const [webAfter, botAfter] = await Promise.all([
      prisma.match.findUniqueOrThrow({ where: { id: webMatch.id } }),
      prisma.match.findUniqueOrThrow({ where: { id: botMatch.id } }),
    ])
    expect(webAfter.status).toBe('finished')
    expect(botAfter.status).toBe('finished')

    const standings = (await standingsHandler(
      createTestEvent({ params: { id: tournament.id } }).event,
    )) as StandingsResponse

    expect(standings.success).toBe(true)
    expect(standings.data.matchStats).toMatchObject({
      total: 3,
      finished: 2,
      ongoing: 1,
      pending: 0,
    })

    const pointsByName = new Map(standings.data.standings.map((s) => [s.name, s.points]))
    expect(pointsByName.get('一致甲队')).toBe(3)
    expect(pointsByName.get('一致丙队')).toBe(3)
    expect(pointsByName.get('一致乙队')).toBe(0)
    expect(pointsByName.get('一致丁队')).toBe(0)

    expect(standings.data.bestDebaters.map((b) => b.name)).not.toContain('幽灵辩手')
    expect(standings.data.judgeRankings.map((j) => j.name)).not.toContain('幽灵评委')
  })
})
