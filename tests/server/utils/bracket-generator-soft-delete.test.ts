/**
 * Phase 3 回归测试：赛程/晋级/积分相关查询必须过滤软删除比赛。
 *
 * 覆盖：
 * - advanceWinnerToNextRound 不得把胜者填入已软删除的下一轮比赛；
 * - autoPairNextSwissRound 不把软删除比赛当作未完成轮次阻塞，也不填充已删除的下一轮；
 * - autoPromoteFromGroupsToKnockout 的小组积分只统计未删除比赛。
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
import {
  advanceWinnerToNextRound,
  autoPairNextSwissRound,
  autoPromoteFromGroupsToKnockout,
  generateSingleElimination,
} from '../../../server/utils/bracket-generator'

describe('Phase 3: 软删除比赛不参与晋级填充', () => {
  it('下一轮目标比赛已软删除时，不得覆盖该比赛', async () => {
    const admin = await createUser(prisma, { username: 'soft-delete-advance-admin' })
    const team = await createTeam(prisma, admin.id, { name: '软删除晋级团队' })
    const tournament = await createTournament(prisma, team.id, {
      name: '软删除晋级赛事',
      format: 'single_elimination',
      isPublic: true,
    })
    const names = ['晋级甲队', '晋级乙队', '晋级丙队', '晋级丁队']
    await createTournamentTeams(prisma, tournament.id, names)

    const generated = generateSingleElimination(
      names.map((name, index) => ({ name, seed: index + 1 })),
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
    const finalMatch = inserted.find((m) => m.round === '决赛')!
    expect(firstRound).toHaveLength(2)

    await prisma.match.update({
      where: { id: finalMatch.id },
      data: { deletedAt: new Date(), deletedBy: admin.id, deleteReason: 'Phase 3 软删除目标' },
    })

    const source = firstRound[0]!
    const result = await advanceWinnerToNextRound(tournament.id, {
      id: source.id,
      round: source.round,
      orderNum: source.orderNum,
      winner: source.teamA,
      teamA: source.teamA,
      teamB: source.teamB,
    })

    expect(result.advanced).toBe(false)

    const finalAfter = await prisma.match.findUniqueOrThrow({ where: { id: finalMatch.id } })
    expect(finalAfter.teamA).toBeNull()
    expect(finalAfter.teamB).toBeNull()
    expect(finalAfter.promotedFromA).toBeNull()
    expect(finalAfter.promotedFromB).toBeNull()
  })

  it('瑞士制：软删除的未完成比赛不阻塞整轮配对', async () => {
    const admin = await createUser(prisma, { username: 'soft-delete-swiss-admin' })
    const team = await createTeam(prisma, admin.id, { name: '软删除瑞士团队' })
    const tournament = await createTournament(prisma, team.id, {
      name: '软删除瑞士赛事',
      format: 'swiss',
      isPublic: true,
    })

    await createMatch(prisma, tournament.id, {
      round: '第1轮',
      orderNum: 1,
      teamA: '瑞士甲队',
      teamB: '瑞士乙队',
      status: 'finished',
      winner: '瑞士甲队',
      scoreA: 3,
      scoreB: 1,
    })
    await createMatch(prisma, tournament.id, {
      round: '第1轮',
      orderNum: 2,
      teamA: '瑞士丙队',
      teamB: '瑞士丁队',
      deletedAt: new Date(),
      deletedBy: admin.id,
      deleteReason: 'Phase 3 软删除未完成比赛',
    })

    const result = await autoPairNextSwissRound(tournament.id)

    // 若软删除比赛仍被统计，会返回「尚未全部结束」；
    // 过滤后应推进到下一轮查询，只是下一轮尚未预生成。
    expect(result.paired).toBe(0)
    expect(result.info).toContain('未预生成')
    expect(result.info).not.toContain('尚未全部结束')
  })

  it('瑞士制：已软删除的下一轮比赛不会被填充', async () => {
    const admin = await createUser(prisma, { username: 'soft-delete-swiss-next-admin' })
    const team = await createTeam(prisma, admin.id, { name: '软删除瑞士下一轮团队' })
    const tournament = await createTournament(prisma, team.id, {
      name: '软删除瑞士下一轮赛事',
      format: 'swiss',
      isPublic: true,
    })

    await createMatch(prisma, tournament.id, {
      round: '第1轮',
      orderNum: 1,
      teamA: '下一轮甲队',
      teamB: '下一轮乙队',
      status: 'finished',
      winner: '下一轮甲队',
      scoreA: 2,
      scoreB: 0,
    })
    const deletedNextRound = await createMatch(prisma, tournament.id, {
      round: '第2轮',
      orderNum: 1,
      deletedAt: new Date(),
      deletedBy: admin.id,
      deleteReason: 'Phase 3 软删除下一轮',
    })

    const result = await autoPairNextSwissRound(tournament.id)

    expect(result.paired).toBe(0)
    expect(result.info).toContain('未预生成')
    const after = await prisma.match.findUniqueOrThrow({ where: { id: deletedNextRound.id } })
    expect(after.teamA).toBeNull()
    expect(after.teamB).toBeNull()
  })

  it('小组+淘汰赛：软删除的小组赛不计入积分与晋级名单', async () => {
    const admin = await createUser(prisma, { username: 'soft-delete-group-admin' })
    const team = await createTeam(prisma, admin.id, { name: '软删除小组团队' })
    const tournament = await createTournament(prisma, team.id, {
      name: '软删除小组赛事',
      format: 'group_knockout',
      isPublic: true,
    })

    // 有效比赛：G1 胜
    await createMatch(prisma, tournament.id, {
      round: 'A组-第1轮',
      orderNum: 1,
      teamA: '小组甲队',
      teamB: '小组乙队',
      status: 'finished',
      winner: '小组甲队',
      scoreA: 5,
      scoreB: 1,
    })
    // 已删除比赛：若参与统计，乙队会以巨大净胜分反超
    await createMatch(prisma, tournament.id, {
      round: 'A组-第1轮',
      orderNum: 2,
      teamA: '小组甲队',
      teamB: '小组乙队',
      status: 'finished',
      winner: '小组乙队',
      scoreA: 0,
      scoreB: 99,
      deletedAt: new Date(),
      deletedBy: admin.id,
      deleteReason: 'Phase 3 软删除小组赛',
    })
    const knockout = await createMatch(prisma, tournament.id, {
      round: '淘汰赛-第1轮',
      orderNum: 1,
      teamA: null,
      teamB: null,
    })

    const result = await autoPromoteFromGroupsToKnockout(tournament.id, 1)

    expect(result.promoted).toEqual(['小组甲队'])
    const knockoutAfter = await prisma.match.findUniqueOrThrow({ where: { id: knockout.id } })
    expect(knockoutAfter.teamA).toBe('小组甲队')
    expect(knockoutAfter.teamB).toBeNull()
  })
})
