/**
 * Phase 2 安全矩阵测试：验证 teams / matches / scores 敏感接口的访问边界。
 *
 * 矩阵（以 teamA 为资源归属）：
 *   匿名                  → 401
 *   其他团队 admin        → 403
 *   本团队 subaccount     → 只读允许，邮箱字段仅本人可见
 *   本团队 debater        → 只读允许，邮箱字段仅本人可见
 *   本团队 admin          → 允许
 *   system_admin          → 允许，可见全部邮箱
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { PrismaClient, Team, Tournament, User } from '../../../server/lib/generated/client'
import { prisma } from '../../../server/lib/prisma'
import { createMatch, createTeam, createTournament, createUser } from '../../fixtures/db'
import { createTestEvent } from '../../helpers/test-event'
import teamGetHandler from '../../../server/api/teams/[teamId].get'
import teamPutHandler from '../../../server/api/teams/[teamId].put'
import teamMembersGetHandler from '../../../server/api/teams/[teamId]/members.get'
import teamMembersPostHandler from '../../../server/api/teams/[teamId]/members.post'
import teamTournamentsGetHandler from '../../../server/api/teams/[teamId]/tournaments.get'
import matchGetHandler from '../../../server/api/matches/[id].get'
import scoresGetHandler from '../../../server/api/tournaments/[id]/scores.get'

async function expectHttpStatus(promise: Promise<unknown>, statusCode: number) {
  try {
    await promise
    throw new Error(`期望 HTTP ${statusCode}，但请求成功返回`)
  } catch (error) {
    const err = error as { statusCode?: number; message?: string }
    expect(err.statusCode).toBe(statusCode)
  }
}

function payloadOf(user: User) {
  return {
    userId: user.id,
    username: user.username,
    role: user.role,
    mode: user.mode,
    teamId: user.teamId,
    tokenVersion: user.tokenVersion,
    sessionId: `session-${user.id}`,
  }
}

interface TeamMembersResponse {
  members: { userId: string; email: string | null }[]
}

let teamA: Team
let teamB: Team
let ownerA: User
let subA: User
let debaterA: User
let ownerB: User
let systemAdmin: User
let standaloneOwner: User
let tournamentA: Tournament
let tournamentA2: Tournament
let matchA: { id: string }
let matchA2: { id: string }
let standaloneMatch: { id: string }

async function makeAdminOfTeam(prismaClient: PrismaClient, username: string) {
  const user = await createUser(prismaClient, { username, email: `${username}@example.com` })
  const team = await createTeam(prismaClient, user.id)
  await prismaClient.teamMember.create({ data: { teamId: team.id, userId: user.id } })
  const updated = await prismaClient.user.update({
    where: { id: user.id },
    data: { teamId: team.id },
  })
  return { user: updated, team }
}

beforeAll(async () => {
  const a = await makeAdminOfTeam(prisma, 'matrix-owner-a')
  ownerA = a.user
  teamA = a.team

  const b = await makeAdminOfTeam(prisma, 'matrix-owner-b')
  ownerB = b.user
  teamB = b.team

  subA = await createUser(prisma, {
    username: 'matrix-sub-a',
    role: 'subaccount',
    mode: 'team',
    teamId: teamA.id,
    email: 'sub-a@example.com',
  })
  debaterA = await createUser(prisma, {
    username: 'matrix-debater-a',
    role: 'debater',
    mode: 'team',
    teamId: teamA.id,
    email: 'debater-a@example.com',
  })
  await prisma.teamMember.create({ data: { teamId: teamA.id, userId: subA.id } })
  await prisma.teamMember.create({ data: { teamId: teamA.id, userId: debaterA.id } })

  systemAdmin = await createUser(prisma, {
    username: 'matrix-system-admin',
    role: 'system_admin',
    mode: 'individual',
    teamId: null,
    email: 'sys@example.com',
  })
  standaloneOwner = await createUser(prisma, {
    username: 'matrix-standalone-owner',
    role: 'individual',
    mode: 'individual',
    teamId: null,
    email: 'standalone@example.com',
  })

  tournamentA = await createTournament(prisma, teamA.id)
  tournamentA2 = await createTournament(prisma, teamA.id)
  matchA = await createMatch(prisma, tournamentA.id, { round: 'r1', orderNum: 1 })
  matchA2 = await createMatch(prisma, tournamentA2.id, { round: 'r1', orderNum: 1 })

  const standalone = await prisma.standaloneMatch.create({
    data: { userId: standaloneOwner.id, name: '独立赛事' },
  })
  standaloneMatch = await prisma.match.create({
    data: { standaloneMatchId: standalone.id, round: 'r1', orderNum: 1 },
  })
})

describe('GET /api/teams/[teamId]', () => {
  it('匿名返回 401', async () => {
    const { event } = createTestEvent({ params: { teamId: teamA.id } })
    await expectHttpStatus(teamGetHandler(event), 401)
  })

  it('其他团队 admin 返回 403', async () => {
    const { event } = createTestEvent({
      params: { teamId: teamA.id },
      user: payloadOf(ownerB),
    })
    await expectHttpStatus(teamGetHandler(event), 403)
  })

  it('本团队成员只读允许，但仅能看到自己的邮箱', async () => {
    for (const user of [subA, debaterA]) {
      const { event } = createTestEvent({
        params: { teamId: teamA.id },
        user: payloadOf(user),
      })
      const result = (await teamGetHandler(event)) as TeamMembersResponse
      const own = result.members.find((m) => m.userId === user.id)
      const other = result.members.find((m) => m.userId === ownerA.id)
      expect(own?.email).toBe(user.email)
      expect(other?.email).toBeNull()
    }
  })

  it('本团队 admin 允许，但成员邮箱仍按“仅本人”规则裁剪', async () => {
    const { event } = createTestEvent({
      params: { teamId: teamA.id },
      user: payloadOf(ownerA),
    })
    const result = (await teamGetHandler(event)) as TeamMembersResponse
    expect(result.members.find((m) => m.userId === ownerA.id)?.email).toBe(ownerA.email)
    expect(result.members.find((m) => m.userId === subA.id)?.email).toBeNull()
  })

  it('system_admin 允许且可见全部邮箱', async () => {
    const { event } = createTestEvent({
      params: { teamId: teamA.id },
      user: payloadOf(systemAdmin),
    })
    const result = (await teamGetHandler(event)) as TeamMembersResponse
    expect(result.members.find((m) => m.userId === subA.id)?.email).toBe(subA.email)
    expect(result.members.find((m) => m.userId === debaterA.id)?.email).toBe(debaterA.email)
  })
})

describe('GET /api/teams/[teamId]/members', () => {
  it('匿名 401 / 其他团队 403', async () => {
    await expectHttpStatus(
      teamMembersGetHandler(createTestEvent({ params: { teamId: teamA.id } }).event),
      401,
    )
    await expectHttpStatus(
      teamMembersGetHandler(
        createTestEvent({ params: { teamId: teamA.id }, user: payloadOf(ownerB) }).event,
      ),
      403,
    )
  })

  it('本团队 debater 只读允许且邮箱仅本人可见', async () => {
    const { event } = createTestEvent({
      params: { teamId: teamA.id },
      user: payloadOf(debaterA),
    })
    const result = (await teamMembersGetHandler(event)) as TeamMembersResponse
    expect(result.find((m) => m.userId === debaterA.id)?.email).toBe(debaterA.email)
    expect(result.find((m) => m.userId === ownerA.id)?.email).toBeNull()
  })

  it('system_admin 查询不存在的团队返回 404，而不是空列表', async () => {
    await expectHttpStatus(
      teamMembersGetHandler(
        createTestEvent({ params: { teamId: 'missing-team' }, user: payloadOf(systemAdmin) }).event,
      ),
      404,
    )
  })
})

describe('GET /api/teams/[teamId]/tournaments', () => {
  it('匿名 401 / 其他团队 403 / 本团队 debater 200', async () => {
    await expectHttpStatus(
      teamTournamentsGetHandler(createTestEvent({ params: { teamId: teamA.id } }).event),
      401,
    )
    await expectHttpStatus(
      teamTournamentsGetHandler(
        createTestEvent({ params: { teamId: teamA.id }, user: payloadOf(ownerB) }).event,
      ),
      403,
    )
    const { event } = createTestEvent({
      params: { teamId: teamA.id },
      user: payloadOf(debaterA),
    })
    const result = (await teamTournamentsGetHandler(event)) as { id: string }[]
    expect(result.some((t) => t.id === tournamentA.id)).toBe(true)
  })

  it('system_admin 查询不存在的团队返回 404', async () => {
    await expectHttpStatus(
      teamTournamentsGetHandler(
        createTestEvent({ params: { teamId: 'missing-team' }, user: payloadOf(systemAdmin) }).event,
      ),
      404,
    )
  })
})

describe('GET /api/matches/[id]', () => {
  it('匿名 401 / 其他团队 403 / 本团队 debater 200', async () => {
    await expectHttpStatus(
      matchGetHandler(createTestEvent({ params: { id: matchA.id } }).event),
      401,
    )
    await expectHttpStatus(
      matchGetHandler(
        createTestEvent({ params: { id: matchA.id }, user: payloadOf(ownerB) }).event,
      ),
      403,
    )
    const { event } = createTestEvent({
      params: { id: matchA.id },
      user: payloadOf(debaterA),
    })
    const result = (await matchGetHandler(event)) as { id: string }
    expect(result.id).toBe(matchA.id)
  })

  it('独立赛事仅所有者或 system_admin 可读', async () => {
    await expectHttpStatus(
      matchGetHandler(
        createTestEvent({ params: { id: standaloneMatch.id }, user: payloadOf(ownerB) }).event,
      ),
      403,
    )
    const owner = (await matchGetHandler(
      createTestEvent({ params: { id: standaloneMatch.id }, user: payloadOf(standaloneOwner) })
        .event,
    )) as { id: string }
    expect(owner.id).toBe(standaloneMatch.id)

    const admin = (await matchGetHandler(
      createTestEvent({ params: { id: standaloneMatch.id }, user: payloadOf(systemAdmin) }).event,
    )) as { id: string }
    expect(admin.id).toBe(standaloneMatch.id)
  })
})

describe('GET /api/tournaments/[id]/scores', () => {
  it('匿名 401 / 其他团队 403', async () => {
    await expectHttpStatus(
      scoresGetHandler(createTestEvent({ params: { id: tournamentA.id } }).event),
      401,
    )
    await expectHttpStatus(
      scoresGetHandler(
        createTestEvent({ params: { id: tournamentA.id }, user: payloadOf(ownerB) }).event,
      ),
      403,
    )
  })

  it('本团队 debater 只读允许', async () => {
    const { event } = createTestEvent({
      params: { id: tournamentA.id },
      user: payloadOf(debaterA),
    })
    const result = (await scoresGetHandler(event)) as { success: boolean }
    expect(result.success).toBe(true)
  })

  it('matchId 必须属于当前赛事，跨赛事返回 404', async () => {
    const ok = createTestEvent({
      params: { id: tournamentA.id },
      query: { matchId: matchA.id },
      user: payloadOf(debaterA),
    })
    const okResult = (await scoresGetHandler(ok.event)) as { success: boolean; matchId: string }
    expect(okResult.success).toBe(true)
    expect(okResult.matchId).toBe(matchA.id)

    const cross = createTestEvent({
      params: { id: tournamentA.id },
      query: { matchId: matchA2.id },
      user: payloadOf(ownerA),
    })
    await expectHttpStatus(scoresGetHandler(cross.event), 404)
  })
})

describe('Phase 2 矩阵：本团队 subaccount / debater 写操作被拒绝', () => {
  it('subaccount 不能修改团队信息', async () => {
    const { event } = createTestEvent({
      params: { teamId: teamA.id },
      body: { name: '被篡改的团队名' },
      user: payloadOf(subA),
    })
    await expectHttpStatus(teamPutHandler(event), 403)
  })

  it('debater 不能新增团队成员', async () => {
    const { event } = createTestEvent({
      params: { teamId: teamA.id },
      body: { username: 'matrix-illegal-member', password: 'password123' },
      user: payloadOf(debaterA),
    })
    await expectHttpStatus(teamMembersPostHandler(event), 403)
  })

  it('本团队 admin 可以新增成员', async () => {
    const { event } = createTestEvent({
      params: { teamId: teamA.id },
      body: { username: 'matrix-legal-member', password: 'password123' },
      user: payloadOf(ownerA),
    })
    const result = (await teamMembersPostHandler(event)) as { username: string; role: string }
    expect(result.username).toBe('matrix-legal-member')
    expect(result.role).toBe('subaccount')
  })
})

describe('Phase 2 矩阵：teamB 不因持有任意 teamId 获得访问权', () => {
  it('teamB 无法通过 teamId 猜测读取 teamA 的赛事列表', async () => {
    await expectHttpStatus(
      teamTournamentsGetHandler(
        createTestEvent({ params: { teamId: teamA.id }, user: payloadOf(ownerB) }).event,
      ),
      403,
    )
    // 反向确认：ownerB 仍可访问自己的团队
    const own = (await teamTournamentsGetHandler(
      createTestEvent({ params: { teamId: teamB.id }, user: payloadOf(ownerB) }).event,
    )) as unknown[]
    expect(Array.isArray(own)).toBe(true)
  })
})
