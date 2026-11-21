// Phase 0：集成测试的最小数据库 fixture。
//
// 每个测试文件都运行在独立的临时 SQLite 副本上（见 tests/setup/test-db.ts），
// 因此这里只负责构造最小对象，不做跨文件清理。
import type { PrismaClient } from '../../server/lib/generated/client'
import { hashPassword } from '../../server/lib/jwt'

/** 测试账号统一密码（仅用于临时测试库，不得用于任何真实环境） */
export const TEST_PASSWORD = 'phase0-test-password'

let cachedPasswordHash: string | null = null

async function passwordHash(): Promise<string> {
  cachedPasswordHash ??= await hashPassword(TEST_PASSWORD)
  return cachedPasswordHash
}

let sequence = 0
function unique(prefix: string): string {
  sequence += 1
  return `${prefix}-${process.pid}-${sequence}`
}

export interface CreateUserOptions {
  username?: string
  nickname?: string
  email?: string
  role?: string
  mode?: string
  teamId?: string | null
  tokenVersion?: number
}

/** 创建测试用户（默认角色 admin / 团队模式） */
export async function createUser(prisma: PrismaClient, options: CreateUserOptions = {}) {
  return prisma.user.create({
    data: {
      username: options.username ?? unique('user'),
      password: await passwordHash(),
      nickname: options.nickname ?? '测试用户',
      email: options.email ?? null,
      role: options.role ?? 'admin',
      mode: options.mode ?? 'team',
      teamId: options.teamId ?? null,
      tokenVersion: options.tokenVersion ?? 0,
    },
  })
}

export interface CreateTeamOptions {
  name?: string
  mode?: string
}

/** 创建测试团队，adminId 必须指向已存在的用户 */
export async function createTeam(
  prisma: PrismaClient,
  adminId: string,
  options: CreateTeamOptions = {},
) {
  return prisma.team.create({
    data: {
      name: options.name ?? unique('测试团队'),
      adminId,
      mode: options.mode ?? 'team',
    },
  })
}

export interface CreateTournamentOptions {
  name?: string
  format?: string
  status?: string
  isPublic?: boolean
}

/** 创建测试赛事（默认公开的单败淘汰赛） */
export async function createTournament(
  prisma: PrismaClient,
  teamId: string,
  options: CreateTournamentOptions = {},
) {
  return prisma.tournament.create({
    data: {
      teamId,
      name: options.name ?? unique('测试赛事'),
      format: options.format ?? 'single_elimination',
      status: options.status ?? 'pending',
      isPublic: options.isPublic ?? true,
    },
  })
}

/** 批量创建赛事参赛队伍，返回按传入顺序排列的记录 */
export async function createTournamentTeams(
  prisma: PrismaClient,
  tournamentId: string,
  names: string[],
) {
  const teams = []
  for (const [index, name] of names.entries()) {
    teams.push(
      await prisma.tournamentTeam.create({
        data: { tournamentId, name, seed: index + 1 },
      }),
    )
  }
  return teams
}

export interface CreateMatchOptions {
  round: string
  orderNum: number
  teamA?: string | null
  teamB?: string | null
  status?: string
  winner?: string | null
  scoreA?: number
  scoreB?: number
  isBye?: boolean
  deletedAt?: Date | null
  deletedBy?: string | null
  deleteReason?: string | null
}

/** 创建测试比赛 */
export async function createMatch(
  prisma: PrismaClient,
  tournamentId: string,
  options: CreateMatchOptions,
) {
  return prisma.match.create({
    data: {
      tournamentId,
      round: options.round,
      orderNum: options.orderNum,
      teamA: options.teamA ?? null,
      teamB: options.teamB ?? null,
      status: options.status ?? 'pending',
      winner: options.winner ?? null,
      scoreA: options.scoreA ?? 0,
      scoreB: options.scoreB ?? 0,
      isBye: options.isBye ?? false,
      deletedAt: options.deletedAt ?? null,
      deletedBy: options.deletedBy ?? null,
      deleteReason: options.deleteReason ?? null,
    },
  })
}
