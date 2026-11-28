/**
 * Phase 3 回归测试：GET /api/matches/[id] 对软删除比赛返回 404。
 */
import { describe, it, expect } from 'vitest'
import { prisma } from '../../../server/lib/prisma'
import { createMatch, createTeam, createTournament, createUser } from '../../fixtures/db'
import { createTestEvent } from '../../helpers/test-event'
import matchDetailHandler from '../../../server/api/matches/[id].get'
import restoreHandler from '../../../server/api/matches/[id]/restore.post'

async function expectHttpStatus(promise: Promise<unknown>, statusCode: number) {
  try {
    await promise
    throw new Error(`期望 HTTP ${statusCode}，但请求成功返回`)
  } catch (error) {
    const err = error as { statusCode?: number }
    expect(err.statusCode).toBe(statusCode)
  }
}

describe('Phase 3: 比赛详情软删除过滤', () => {
  it('正常比赛可读取，软删除后返回 404', async () => {
    const admin = await createUser(prisma, { username: 'match-detail-admin' })
    const team = await createTeam(prisma, admin.id, { name: '比赛详情团队' })
    const tournament = await createTournament(prisma, team.id, {
      name: '比赛详情赛事',
      isPublic: true,
    })
    const match = await createMatch(prisma, tournament.id, {
      round: '第1轮',
      orderNum: 1,
      teamA: '详情甲队',
      teamB: '详情乙队',
    })

    const user = {
      userId: admin.id,
      username: admin.username,
      role: admin.role,
      mode: admin.mode,
      teamId: team.id,
      tokenVersion: admin.tokenVersion,
      sessionId: 'phase3-match-detail-session',
    }

    const detail = (await matchDetailHandler(
      createTestEvent({ params: { id: match.id }, user }).event,
    )) as { id: string; teamA: string; teamB: string }

    expect(detail.id).toBe(match.id)
    expect(detail.teamA).toBe('详情甲队')
    expect(detail.teamB).toBe('详情乙队')

    await prisma.match.update({
      where: { id: match.id },
      data: { deletedAt: new Date(), deletedBy: admin.id, deleteReason: 'Phase 3 详情软删除' },
    })

    await expectHttpStatus(
      matchDetailHandler(createTestEvent({ params: { id: match.id }, user }).event),
      404,
    )

    // 恢复后重新可见，且软删除字段被清空
    const restoreResult = (await restoreHandler(
      createTestEvent({
        params: { id: match.id },
        user,
        body: { currentVersion: match.version },
      }).event,
    )) as { code: number; data: { match: { deletedAt: null; version: number } } }

    expect(restoreResult.code).toBe(0)
    expect(restoreResult.data.match.deletedAt).toBeNull()
    expect(restoreResult.data.match.version).toBe(match.version + 1)

    const restored = await prisma.match.findUniqueOrThrow({ where: { id: match.id } })
    expect(restored.deletedAt).toBeNull()
    expect(restored.deletedBy).toBeNull()
    expect(restored.deleteReason).toBeNull()

    const detailAfterRestore = (await matchDetailHandler(
      createTestEvent({ params: { id: match.id }, user }).event,
    )) as { id: string }
    expect(detailAfterRestore.id).toBe(match.id)
  })
})
