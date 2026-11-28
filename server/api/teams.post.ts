import { prisma } from '../lib/prisma'
import { hashPassword } from '../lib/jwt'
import { requireRole } from '../utils/auth'
import { CreateTeamRequest } from '../../shared/schemas/team'

export default defineEventHandler(async (event) => {
  try {
    await requireRole(event, 'system_admin')

    const { name, mode, adminUsername, adminPassword, botAppId, botAppSecret, botChannelId } =
      await validateBody(event, CreateTeamRequest)

    // 基础字段格式由共享 Schema 校验

    const existingAdmin = await prisma.user.findUnique({
      where: { username: adminUsername },
    })

    if (existingAdmin) {
      throw createError({ statusCode: 400, message: '管理员用户名已存在' })
    }

    // 创建管理员用户（teamId 先留空）
    const hashedPassword = await hashPassword(adminPassword)
    const adminUser = await prisma.user.create({
      data: {
        username: adminUsername,
        password: hashedPassword,
        role: 'admin',
        mode,
        teamId: null as any,
      },
    })

    // 创建团队
    const team = await prisma.team.create({
      data: {
        name,
        adminId: adminUser.id,
        mode,
        botAppId: botAppId || null,
        botAppSecret: botAppSecret || null,
        botChannelId: botChannelId || null,
      },
    })

    // 回填管理员的 teamId
    await prisma.user.update({
      where: { id: adminUser.id },
      data: { teamId: team.id },
    })

    // 创建管理员的 TeamMember 记录（计入团队成员数）
    await prisma.teamMember.create({
      data: { teamId: team.id, userId: adminUser.id },
    })

    setResponseStatus(event, 201)
    return {
      id: team.id,
      name: team.name,
      mode: team.mode,
      adminId: team.adminId,
      botConfig: {
        botAppId: team.botAppId,
        botChannelId: team.botChannelId,
      },
      createdAt: team.createdAt,
    }
  } catch (error: any) {
    if (error.statusCode) throw error
    console.error('Create team error:', error)
    throw createError({ statusCode: 500, message: '创建团队失败' })
  }
})
