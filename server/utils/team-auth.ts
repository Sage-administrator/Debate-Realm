import type { H3Event } from 'h3'
import { createError } from 'h3'
import type { JWTPayload } from './auth'
import { getUserFromEventWithSession } from './auth'
import type { PrismaClient } from '../lib/generated/client'

/**
 * 团队级权限判定。
 * 规则与 tournament-auth 保持一致：
 *   1) system_admin → 可见任意团队
 *   2) admin / subaccount / debater → 仅可见 JWT 中 teamId 对应的团队
 *   3) individual / 未登录 → 拒绝
 */
export function canReadTeam(user: JWTPayload | null, teamId: string): boolean {
  if (!user) return false
  if (user.role === 'system_admin') return true
  return !!user.teamId && user.teamId === teamId
}

/**
 * 敏感联系信息（邮箱等）可见性：仅本人或 system_admin。
 * 管理员查看团队时同样只能看到自己的邮箱，避免批量导出成员联系方式。
 */
export function canSeeUserContact(user: JWTPayload | null, targetUserId: string): boolean {
  if (!user) return false
  return user.role === 'system_admin' || user.userId === targetUserId
}

/**
 * 断言当前登录用户可读取指定团队；不通过时抛出 401/403。
 * 使用 getUserFromEventWithSession，确保被踢下线的旧令牌不能继续访问。
 */
export async function requireTeamReader(
  event: H3Event,
  prisma: PrismaClient,
  teamId: string,
): Promise<JWTPayload> {
  const user = await getUserFromEventWithSession(event, prisma)
  if (!canReadTeam(user, teamId)) {
    throw createError({ statusCode: 403, message: '无权限查看此团队' })
  }
  return user
}

/**
 * 断言团队存在（system_admin 读取不存在的 teamId 时返回 404，而不是空列表）。
 */
export async function assertTeamExists(prisma: PrismaClient, teamId: string): Promise<void> {
  const team = await prisma.team.findUnique({ where: { id: teamId }, select: { id: true } })
  if (!team) {
    throw createError({ statusCode: 404, message: '团队不存在' })
  }
}
