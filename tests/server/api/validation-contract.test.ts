/**
 * Phase 4：核心写接口运行时校验契约 + 公开 API 字段白名单。
 *
 * 目标：
 * - 合法 payload 能进入业务逻辑；
 * - 非法 payload 统一 400，并在 data.issues 中给出字段路径；
 * - 公开接口响应不包含 botSecret / 密码等敏感字段。
 */
import { describe, it, expect } from 'vitest'
import { prisma } from '../../../server/lib/prisma'
import {
  createUser,
  createTeam,
  createTournament,
  createMatch,
  TEST_PASSWORD,
} from '../../fixtures/db'
import { createTestEvent } from '../../helpers/test-event'
import loginHandler from '../../../server/api/auth/login.post'
import membersHandler from '../../../server/api/teams/[teamId]/members.post'
import createMatchHandler from '../../../server/api/tournaments/[id]/matches.post'
import updateMatchHandler from '../../../server/api/matches/[id].put'
import resultHandler from '../../../server/api/matches/[id]/result.post'
import registerHandler from '../../../server/api/tournaments/[id]/register.post'
import castVoteHandler from '../../../server/api/tournaments/[id]/topic-votes/[voteId]/cast.post'
import scoresHandler from '../../../server/api/tournaments/[id]/scores.post'
import publicDetailHandler from '../../../server/api/tournaments/[id]/public.get'
import publicListHandler from '../../../server/api/tournaments/public.list.get'

interface HttpError extends Error {
  statusCode?: number
  data?: { issues?: Array<{ path: string; message: string; code: string }> }
}

async function expectHttpError(promise: Promise<unknown>, statusCode: number): Promise<HttpError> {
  try {
    await promise
    throw new Error(`期望 HTTP ${statusCode}，但请求成功返回`)
  } catch (error) {
    const err = error as HttpError
    expect(err.statusCode).toBe(statusCode)
    return err
  }
}

function issuePaths(error: HttpError): string[] {
  return (error.data?.issues ?? []).map((issue) => issue.path)
}

function authUser(overrides: Record<string, unknown> = {}) {
  return {
    userId: 'test-user',
    username: 'tester',
    role: 'system_admin',
    mode: 'team',
    teamId: 'test-team',
    tokenVersion: 0,
    sessionId: 'test-session',
    ...overrides,
  }
}

async function teamWithTournament() {
  const admin = await createUser(prisma, { role: 'system_admin', mode: 'team' })
  const team = await createTeam(prisma, admin.id)
  const tournament = await createTournament(prisma, team.id)
  return { admin, team, tournament }
}

describe('Phase 4: 核心写接口校验契约', () => {
  it('登录：非法 payload 返回 400 与字段路径；合法 payload 可登录', async () => {
    const invalid = await expectHttpError(
      loginHandler(createTestEvent({ body: { username: '', password: '' } }).event),
      400,
    )
    expect(issuePaths(invalid)).toEqual(['username', 'password'])

    const user = await createUser(prisma, { username: 'contract-login' })
    const result = (await loginHandler(
      createTestEvent({ body: { username: user.username, password: TEST_PASSWORD } }).event,
    )) as { needConfirm: boolean; token?: string }
    expect(result.needConfirm).toBe(false)
    expect(result.token).toBeTruthy()
  })

  it('团队成员：密码不足 6 位返回 400；合法 payload 创建成功', async () => {
    const { team } = await teamWithTournament()

    const invalid = await expectHttpError(
      membersHandler(
        createTestEvent({
          params: { teamId: team.id },
          body: { username: 'member-short', password: '123' },
          user: authUser({ teamId: team.id }),
        }).event,
      ),
      400,
    )
    expect(issuePaths(invalid)).toEqual(['password'])

    const { event } = createTestEvent({
      params: { teamId: team.id },
      body: { username: 'member-valid', password: TEST_PASSWORD },
      user: authUser({ teamId: team.id }),
    })
    const created = (await membersHandler(event)) as { id: string; username: string }
    expect(created.username).toBe('member-valid')
    expect(await prisma.user.findUnique({ where: { id: created.id } })).toBeTruthy()
  })

  it('创建比赛：orderNum 类型错误返回 400；合法 payload 创建成功', async () => {
    const { tournament } = await teamWithTournament()

    const invalid = await expectHttpError(
      createMatchHandler(
        createTestEvent({
          params: { id: tournament.id },
          body: { round: 'R1', orderNum: '1' },
          user: authUser(),
        }).event,
      ),
      400,
    )
    expect(issuePaths(invalid)).toEqual(['orderNum'])

    const { event } = createTestEvent({
      params: { id: tournament.id },
      body: { round: 'R1', orderNum: 1, teamA: 'A', teamB: 'B' },
      user: authUser(),
    })
    const result = (await createMatchHandler(event)) as { data: { id: string } }
    expect(result.data.id).toBeTruthy()
  })

  it('更新比赛：非法状态返回 400，不会写入数据库', async () => {
    const { tournament } = await teamWithTournament()
    const match = await createMatch(prisma, tournament.id, { round: 'R1', orderNum: 1 })

    const invalid = await expectHttpError(
      updateMatchHandler(
        createTestEvent({
          params: { id: match.id },
          body: { status: 'ongoing' },
          user: authUser(),
        }).event,
      ),
      400,
    )
    expect(issuePaths(invalid)).toEqual(['status'])
    expect((await prisma.match.findUnique({ where: { id: match.id } }))?.status).toBe('pending')
  })

  it('录入赛果：非法 winner 返回 400；合法 payload 写入 finished', async () => {
    const { tournament } = await teamWithTournament()
    const match = await createMatch(prisma, tournament.id, {
      round: 'R1',
      orderNum: 1,
      teamA: 'A',
      teamB: 'B',
    })

    const invalid = await expectHttpError(
      resultHandler(
        createTestEvent({
          params: { id: match.id },
          body: { winner: 'X', scoreA: 1, scoreB: 0 },
          user: authUser(),
        }).event,
      ),
      400,
    )
    expect(issuePaths(invalid)).toEqual(['winner'])

    const { event } = createTestEvent({
      params: { id: match.id },
      body: { winner: 'A', scoreA: 3, scoreB: 1 },
      user: authUser(),
    })
    await resultHandler(event)

    const updated = await prisma.match.findUnique({ where: { id: match.id } })
    expect(updated?.status).toBe('finished')
    expect(updated?.winner).toBe('A')
  })

  it('报名：缺少 members 返回 400；合法 payload 创建报名记录', async () => {
    const { tournament } = await teamWithTournament()
    await prisma.tournament.update({
      where: { id: tournament.id },
      data: { registrationOpen: true, isPublic: true },
    })

    const invalid = await expectHttpError(
      registerHandler(
        createTestEvent({
          params: { id: tournament.id },
          body: { type: 'individual', submitterName: '张三', contactPhone: '13800000000' },
        }).event,
      ),
      400,
    )
    expect(issuePaths(invalid)).toEqual(['members'])

    const { event } = createTestEvent({
      params: { id: tournament.id },
      body: {
        type: 'individual',
        submitterName: '张三',
        contactPhone: '13800000000',
        members: [{ name: '张三' }],
      },
    })
    await registerHandler(event)

    const registrations = await prisma.registration.findMany({
      where: { tournamentId: tournament.id },
    })
    expect(registrations).toHaveLength(1)
  })

  it('投票提交：空 topicIndices 返回 400 与字段路径', async () => {
    const { tournament } = await teamWithTournament()
    const vote = await prisma.topicVote.create({
      data: {
        tournamentId: tournament.id,
        title: '契约测试投票',
        topics: JSON.stringify(['辩题一', '辩题二']),
        status: 'open',
        showResults: true,
      },
    })

    const invalid = await expectHttpError(
      castVoteHandler(
        createTestEvent({
          params: { id: tournament.id, voteId: vote.id },
          body: { topicIndices: [] },
        }).event,
      ),
      400,
    )
    expect(issuePaths(invalid)).toEqual(['topicIndices'])
  })

  it('评委评分：缺少 dimensions 返回 400；合法 payload 提交成功', async () => {
    const { tournament } = await teamWithTournament()
    const match = await createMatch(prisma, tournament.id, {
      round: 'R1',
      orderNum: 1,
      teamA: 'A',
      teamB: 'B',
    })

    const invalid = await expectHttpError(
      scoresHandler(
        createTestEvent({
          params: { id: tournament.id },
          body: {
            matchId: match.id,
            judgeName: '评委A',
            scoreTeamA: 2,
            scoreTeamB: 1,
            winner: 'teamA',
          },
          user: authUser(),
        }).event,
      ),
      400,
    )
    expect(issuePaths(invalid)).toEqual(['dimensions'])

    const { event } = createTestEvent({
      params: { id: tournament.id },
      body: {
        matchId: match.id,
        judgeName: '评委A',
        dimensions: [
          { name: '论点', score: 2 },
          { name: '表达', score: 1 },
        ],
        scoreTeamA: 2,
        scoreTeamB: 1,
        winner: 'teamA',
      },
      user: authUser(),
    })
    const result = (await scoresHandler(event)) as { success: boolean }
    expect(result.success).toBe(true)
  })
})

describe('Phase 4: 公开 API 响应字段白名单', () => {
  const forbiddenKeys = ['botAppSecret', 'password', 'passwordHash', 'tokenVersion', 'adminId']

  function collectKeys(value: unknown, keys = new Set<string>()): Set<string> {
    if (Array.isArray(value)) {
      for (const item of value) collectKeys(item, keys)
    } else if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        keys.add(key)
        collectKeys(child, keys)
      }
    }
    return keys
  }

  it('公开赛事详情只返回白名单字段', async () => {
    const { tournament } = await teamWithTournament()

    const result = (await publicDetailHandler(
      createTestEvent({ params: { id: tournament.id } }).event,
    )) as { success: boolean; data: Record<string, unknown> }

    expect(result.success).toBe(true)
    expect(Object.keys(result.data).sort()).toEqual(
      [
        'id',
        'name',
        'description',
        'format',
        'status',
        'scheduledAt',
        'venue',
        'organizer',
        'organizerId',
        'registrationOpen',
        'registrationDeadline',
        'registrationType',
        'teamSize',
        'registrationInfo',
        'fields',
        'teams',
        'judges',
        'stats',
        'createdAt',
      ].sort(),
    )
  })

  it('公开赛事详情与列表均不包含敏感字段', async () => {
    const { tournament } = await teamWithTournament()

    const detail = (await publicDetailHandler(
      createTestEvent({ params: { id: tournament.id } }).event,
    )) as unknown
    const list = (await publicListHandler(createTestEvent().event)) as unknown

    const keys = collectKeys([detail, list])
    for (const forbidden of forbiddenKeys) {
      expect(keys.has(forbidden)).toBe(false)
    }
  })
})
