/**
 * Phase 3 回归测试：Bot 评分路径的状态与软删除口径。
 *
 * 覆盖：
 * - Bot 评分统一写入 finished，并触发积分重算；
 * - 已 finished 的比赛拒绝重复结算；
 * - 已软删除比赛不得评分；
 * - 赛事评分统计排除软删除比赛及其评分。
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
import { getRankings, getTournamentScoreStats, submitScore } from '../../../server/lib/bot-scoring'

describe('Phase 3: Bot 评分状态统一', () => {
  it('评分写入 finished，并按胜方重算积分', async () => {
    const admin = await createUser(prisma, { username: 'bot-scoring-admin' })
    const team = await createTeam(prisma, admin.id, { name: 'Bot 评分团队' })
    const tournament = await createTournament(prisma, team.id, {
      name: 'Bot 评分赛事',
      format: 'round_robin',
      isPublic: true,
    })
    await createTournamentTeams(prisma, tournament.id, ['评分甲队', '评分乙队'])
    const match = await createMatch(prisma, tournament.id, {
      round: '第1轮',
      orderNum: 1,
      teamA: '评分甲队',
      teamB: '评分乙队',
    })

    const result = await submitScore(prisma, {
      matchId: match.id,
      tournamentId: tournament.id,
      judgeName: '评委甲',
      dimensions: [
        { name: '逻辑论证', score: 88 },
        { name: '语言表达', score: 86 },
      ],
      scoreTeamA: 88,
      scoreTeamB: 86,
      winner: 'teamA',
    })

    expect(result.success).toBe(true)

    const after = await prisma.match.findUniqueOrThrow({ where: { id: match.id } })
    expect(after.status).toBe('finished')
    expect(after.winner).toBe('teamA')
    expect(after.scoreA).toBe(88)
    expect(after.scoreB).toBe(86)

    const rankings = await getRankings(prisma, tournament.id)
    const winner = rankings.rankings.find((r) => r.name === '评分甲队')!
    const loser = rankings.rankings.find((r) => r.name === '评分乙队')!
    expect(winner).toMatchObject({ points: 3, wins: 1, losses: 0 })
    expect(loser).toMatchObject({ points: 0, wins: 0, losses: 1 })

    // 已 finished 的比赛不允许再次结算（换评委也不行）
    const duplicate = await submitScore(prisma, {
      matchId: match.id,
      tournamentId: tournament.id,
      judgeName: '评委乙',
      dimensions: [{ name: '整体表现', score: 10 }],
      scoreTeamA: 5,
      scoreTeamB: 5,
      winner: 'draw',
    })
    expect(duplicate.success).toBe(false)
    expect(duplicate.message).toContain('已完成评分')
  })

  it('已软删除比赛不得提交评分', async () => {
    const admin = await createUser(prisma, { username: 'bot-scoring-deleted-admin' })
    const team = await createTeam(prisma, admin.id, { name: 'Bot 评分删除团队' })
    const tournament = await createTournament(prisma, team.id, {
      name: 'Bot 评分删除赛事',
      format: 'round_robin',
      isPublic: true,
    })
    const match = await createMatch(prisma, tournament.id, {
      round: '第1轮',
      orderNum: 1,
      teamA: '删除甲队',
      teamB: '删除乙队',
      deletedAt: new Date(),
      deletedBy: admin.id,
      deleteReason: 'Phase 3 已删除比赛评分',
    })

    const result = await submitScore(prisma, {
      matchId: match.id,
      tournamentId: tournament.id,
      judgeName: '评委甲',
      dimensions: [{ name: '整体表现', score: 10 }],
      scoreTeamA: 5,
      scoreTeamB: 5,
      winner: 'draw',
    })

    expect(result.success).toBe(false)
    expect(result.message).toContain('不存在或已删除')
  })

  it('赛事评分统计排除软删除比赛及其评分', async () => {
    const admin = await createUser(prisma, { username: 'bot-stats-admin' })
    const team = await createTeam(prisma, admin.id, { name: 'Bot 统计团队' })
    const tournament = await createTournament(prisma, team.id, {
      name: 'Bot 统计赛事',
      format: 'round_robin',
      isPublic: true,
    })

    const finished = await createMatch(prisma, tournament.id, {
      round: '第1轮',
      orderNum: 1,
      teamA: '统计甲队',
      teamB: '统计乙队',
      status: 'finished',
      winner: '统计甲队',
      scoreA: 10,
      scoreB: 8,
    })
    await createMatch(prisma, tournament.id, {
      round: '第2轮',
      orderNum: 1,
      teamA: '统计丙队',
      teamB: '统计丁队',
      status: 'pending',
    })
    const deleted = await createMatch(prisma, tournament.id, {
      round: '第3轮',
      orderNum: 1,
      teamA: '统计戊队',
      teamB: '统计己队',
      status: 'finished',
      winner: '统计戊队',
      scoreA: 100,
      scoreB: 0,
      deletedAt: new Date(),
      deletedBy: admin.id,
      deleteReason: 'Phase 3 统计过滤',
    })

    await prisma.matchScore.create({
      data: {
        matchId: finished.id,
        tournamentId: tournament.id,
        judgeName: '有效评委',
        dimensions: JSON.stringify([{ name: '整体表现', score: 10 }]),
        scoreTeamA: 10,
        scoreTeamB: 8,
        winner: 'teamA',
      },
    })
    await prisma.matchScore.create({
      data: {
        matchId: deleted.id,
        tournamentId: tournament.id,
        judgeName: '幽灵评委',
        dimensions: JSON.stringify([{ name: '整体表现', score: 10 }]),
        scoreTeamA: 100,
        scoreTeamB: 0,
        winner: 'teamA',
      },
    })

    const stats = await getTournamentScoreStats(prisma, tournament.id)

    expect(stats).toMatchObject({
      totalMatches: 2,
      scoredMatches: 1,
      unscoredMatches: 1,
      totalJudges: 1,
      averageScoreTeamA: 10,
      averageScoreTeamB: 8,
    })
  })
})
