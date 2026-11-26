import { prisma } from '../../lib/prisma'
import { getUserFromEventWithSession } from '../../utils/auth'
import { UpdateTeamRequest } from '../../../shared/schemas/team'

export default defineEventHandler(async (event) => {
  try {
    // 修复：使用 getUserFromEventWithSession 校验 tokenVersion
    const currentUser = await getUserFromEventWithSession(event, prisma)
    const id = getRouterParam(event, 'teamId')!
    const { name, botAppId, botAppSecret, botChannelId } = await validateBody(
      event,
      UpdateTeamRequest,
    )

    const team = await prisma.team.findUnique({ where: { id } })

    if (!team) {
      throw createError({ statusCode: 404, message: '团队不存在' })
    }

    // 检查权限
    if (currentUser.role !== 'system_admin' && team.adminId !== currentUser.userId) {
      throw createError({ statusCode: 403, message: '权限不足' })
    }

    const updatedTeam = await prisma.team.update({
      where: { id },
      data: {
        name: name ?? team.name,
        botAppId: botAppId !== undefined ? botAppId : team.botAppId,
        botAppSecret: botAppSecret !== undefined ? botAppSecret : team.botAppSecret,
        botChannelId: botChannelId !== undefined ? botChannelId : team.botChannelId,
      },
    })

    return {
      id: updatedTeam.id,
      name: updatedTeam.name,
      mode: updatedTeam.mode,
      botConfig: {
        botAppId: updatedTeam.botAppId,
        botChannelId: updatedTeam.botChannelId,
      },
      createdAt: updatedTeam.createdAt,
    }
  } catch (error: any) {
    if (error.statusCode) throw error
    console.error('Update team error:', error)
    throw createError({ statusCode: 500, message: '更新团队信息失败' })
  }
})
