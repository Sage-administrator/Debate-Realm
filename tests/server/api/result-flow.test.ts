/**
 * Phase 0 回归测试：赛果录入 → 积分榜 → 晋级。
 *
 * 覆盖当前正确行为（Phase 3 才修的软删除污染缺口不在本套件断言范围内）：
 * - 录入赛果写入 finished，并按胜/负重算积分榜；
 * - 淘汰赛胜者自动填入下一轮空位；
 * - 已删除比赛被积分榜统计排除；
 * - 已 finished 的比赛不能重复录入；已删除比赛不能录入。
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
import {
  generateRoundRobin,
  generateSingleElimination,
} from '../../../server/utils/bracket-generator'
import resultHandler from '../../../server/api/matches/[id]/result.post'
import standingsHandler from '../../../server/api/tournaments/[id]/standings.get'

const TEAM_NAMES = ['冠军队', '亚军队', '季军队', '殿军队']

interface ResultResponse {
  code: number
  data: {
    status: string
    version: number
    advanced: { advanced: boolean; targetMatchId?: string; promotedTeam?: string }
  }
}

interface StandingsResponse {
  success: boolean
  data: {
    standings: Array<{
      name: string
      points: number
      wins: number
      losses: number
      draws: number
      scoreFor: number
      scoreAgainst: number
      played: number
    }>
    matchStats: {
      total: number
      finished: number
      ongoing: number
      pending: number
      progress: number
    }
  }
}

async function expectHttpStatus(promise: Promise<unknown>, statusCode: number) {
  try {
    await promise
    throw new Error(`期望 HTTP ${statusCode}，但请求成功返回`)
  } catch (error) {
    const err = error as { statusCode?: number }
    expect(err.statusCode).toBe(statusCode)
  }
}

describe('result flow: 录入赛果 → 积分榜 → 晋级', () => {
  it('单败淘汰赛：赛果入库、积分重算、胜者晋级、软删除比赛不计入统计', async () => {
    // ── 1. 最小赛事 fixture ──
    const admin = await createUser(prisma, { username: 'result-flow-admin' })
    const team = await createTeam(prisma, admin.id, { name: '赛果测试团队' })
    const tournament = await createTournament(prisma, team.id, {
      name: '赛果测试赛事',
      format: 'single_elimination',
      isPublic: true,
    })
    await createTournamentTeams(prisma, tournament.id, TEAM_NAMES)

    // 用真实生成器产出的对阵落库，避免测试自造与生产不一致的结构
    const generated = generateSingleElimination(
      TEAM_NAMES.map((name, index) => ({ name, seed: index + 1 })),
    )
    const inserted = []
    for (const item of generated) {
      inserted.push(
        await createMatch(prisma, tournament.id, {
          round: item.round,
          orderNum: item.orderNum,
          teamA: item.teamA,
          teamB: item.teamB,
          isBye: item.isBye ?? false,
        }),
      )
    }

    const firstRound = inserted
      .filter((m) => m.round === '第1轮')
      .sort((a, b) => a.orderNum - b.orderNum)
    const finalMatch = inserted.find((m) => m.round === '决赛')
    expect(firstRound).toHaveLength(2)
    expect(finalMatch).toBeDefined()

    const target = firstRound[0]!
    const winnerName = target.teamA!

    // ── 2. 录入赛果（管理员已通过 auth 中间件，直接注入 context.user） ──
    const userPayload = {
      userId: admin.id,
      username: admin.username,
      role: admin.role,
      mode: admin.mode,
      teamId: team.id,
      tokenVersion: admin.tokenVersion,
      sessionId: 'phase0-result-flow-session',
    }

    const resultEvent = createTestEvent({
      params: { id: target.id },
      user: userPayload,
      body: { winner: 'A', scoreA: 3, scoreB: 1, judge: '评委甲' },
    })
    const result = (await resultHandler(resultEvent.event)) as ResultResponse

    expect(result.code).toBe(0)
    expect(result.data.status).toBe('finished')
    expect(result.data.version).toBe(target.version + 1)
    expect(result.data.advanced.advanced).toBe(true)
    expect(result.data.advanced.targetMatchId).toBe(finalMatch!.id)

    // ── 3. 胜者已填入决赛空位（晋级溯源） ──
    const finalAfter = await prisma.match.findUniqueOrThrow({ where: { id: finalMatch!.id } })
    expect([finalAfter.teamA, finalAfter.teamB]).toContain(winnerName)
    expect(finalAfter.promotedFromA === target.id || finalAfter.promotedFromB === target.id).toBe(
      true,
    )

    // ── 4. 积分榜：胜者 3 分，败者 0 分 ──
    const standings = (await standingsHandler(
      createTestEvent({ params: { id: tournament.id } }).event,
    )) as StandingsResponse

    expect(standings.success).toBe(true)
    const winnerStanding = standings.data.standings.find((s) => s.name === winnerName)
    const loserName = target.teamA === winnerName ? target.teamB! : target.teamA!
    const loserStanding = standings.data.standings.find((s) => s.name === loserName)

    expect(winnerStanding).toMatchObject({
      points: 3,
      wins: 1,
      losses: 0,
      scoreFor: 3,
      scoreAgainst: 1,
      played: 1,
    })
    expect(loserStanding).toMatchObject({
      points: 0,
      wins: 0,
      losses: 1,
      scoreFor: 1,
      scoreAgainst: 3,
      played: 1,
    })
    expect(standings.data.matchStats).toMatchObject({
      total: inserted.length,
      finished: 1,
      ongoing: 0,
      pending: inserted.length - 1,
    })

    // ── 5. 软删除的已完赛比赛不污染比赛统计与积分榜 ──
    await createMatch(prisma, tournament.id, {
      round: '第1轮',
      orderNum: 99,
      teamA: '冠军队',
      teamB: '殿军队',
      status: 'finished',
      winner: '冠军队',
      scoreA: 99,
      scoreB: 0,
      deletedAt: new Date(),
      deletedBy: admin.id,
      deleteReason: 'Phase 0 软删除过滤回归',
    })

    const standingsAfterDelete = (await standingsHandler(
      createTestEvent({ params: { id: tournament.id } }).event,
    )) as StandingsResponse

    expect(standingsAfterDelete.data.matchStats.total).toBe(inserted.length)
    expect(standingsAfterDelete.data.matchStats.finished).toBe(1)
    const winnerAfterDelete = standingsAfterDelete.data.standings.find((s) => s.name === winnerName)
    expect(winnerAfterDelete).toMatchObject({ points: 3, wins: 1, scoreFor: 3, scoreAgainst: 1 })

    // ── 6. 重复录入同一场比赛必须被拒绝 ──
    await expectHttpStatus(
      resultHandler(
        createTestEvent({
          params: { id: target.id },
          user: userPayload,
          body: { winner: 'A', scoreA: 5, scoreB: 0 },
        }).event,
      ),
      400,
    )

    // ── 7. 已软删除比赛不能录入赛果（不能"复活"幽灵比赛） ──
    const deletedMatch = await createMatch(prisma, tournament.id, {
      round: '第1轮',
      orderNum: 100,
      teamA: '亚军队',
      teamB: '季军队',
      deletedAt: new Date(),
      deletedBy: admin.id,
    })
    await expectHttpStatus(
      resultHandler(
        createTestEvent({
          params: { id: deletedMatch.id },
          user: userPayload,
          body: { winner: 'A', scoreA: 1, scoreB: 0 },
        }).event,
      ),
      404,
    )
  })
})

describe('result flow: 循环赛', () => {
  it('录入循环赛赛果不会把胜者填入其他轮次（不误走淘汰赛晋级）', async () => {
    const admin = await createUser(prisma, { username: 'round-robin-admin' })
    const team = await createTeam(prisma, admin.id, { name: '循环赛测试团队' })
    const tournament = await createTournament(prisma, team.id, {
      name: '循环赛测试赛事',
      format: 'round_robin',
      isPublic: true,
    })
    const teamNames = ['循环甲队', '循环乙队', '循环丙队', '循环丁队']
    await createTournamentTeams(prisma, tournament.id, teamNames)

    const generated = generateRoundRobin(
      teamNames.map((name, index) => ({ name, seed: index + 1 })),
    )
    const inserted = []
    for (const item of generated) {
      inserted.push(
        await createMatch(prisma, tournament.id, {
          round: item.round,
          orderNum: item.orderNum,
          teamA: item.teamA,
          teamB: item.teamB,
        }),
      )
    }

    // 记录全部轮次的初始队位，用于验证录入后不会发生跨轮次写入
    const before = inserted.map((m) => ({
      id: m.id,
      round: m.round,
      orderNum: m.orderNum,
      teamA: m.teamA,
      teamB: m.teamB,
    }))

    const target = inserted.find((m) => m.round === '第1轮')!
    const userPayload = {
      userId: admin.id,
      username: admin.username,
      role: admin.role,
      mode: admin.mode,
      teamId: team.id,
      tokenVersion: admin.tokenVersion,
      sessionId: 'phase0-round-robin-session',
    }

    const result = (await resultHandler(
      createTestEvent({
        params: { id: target.id },
        user: userPayload,
        body: { winner: 'A', scoreA: 2, scoreB: 1 },
      }).event,
    )) as ResultResponse

    expect(result.data.status).toBe('finished')
    // 循环赛没有淘汰赛语义，不得报告晋级成功
    expect(result.data.advanced.advanced).toBe(false)

    const after = await prisma.match.findMany({
      where: { tournamentId: tournament.id },
      orderBy: [{ round: 'asc' }, { orderNum: 'asc' }],
    })
    const afterById = new Map(after.map((m) => [m.id, m]))

    for (const snapshot of before) {
      if (snapshot.id === target.id) continue
      const current = afterById.get(snapshot.id)!
      expect({ teamA: current.teamA, teamB: current.teamB }).toEqual({
        teamA: snapshot.teamA,
        teamB: snapshot.teamB,
      })
      expect(current.status).toBe('pending')
    }

    // 被录入的比赛只允许更新赛果，不得改变自身队位
    const finished = afterById.get(target.id)!
    expect(finished.status).toBe('finished')
    expect([finished.teamA, finished.teamB]).toEqual([target.teamA, target.teamB])
  })
})
