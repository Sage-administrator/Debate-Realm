import bcrypt from 'bcryptjs'
import { prisma } from '../lib/prisma'

// 可重复执行的数据库种子：
// - 创建/更新系统管理员，用户名与密码由 ADMIN_USERNAME / ADMIN_PASSWORD 控制
// - 已存在同名非 system_admin 用户时直接失败，避免静默提权
// - 生产环境（NODE_ENV=production）禁止使用公开默认密码
const DEFAULT_USERNAME = 'system-admin'
const DEFAULT_DEV_PASSWORD = 'admin123'
const BCRYPT_ROUNDS = 10

async function seed() {
  const username = process.env.ADMIN_USERNAME?.trim() || DEFAULT_USERNAME
  const password = process.env.ADMIN_PASSWORD
  const isProduction = process.env.NODE_ENV === 'production'

  if (isProduction && (!password || password.length < 8 || password === DEFAULT_DEV_PASSWORD)) {
    throw new Error('生产环境必须通过 ADMIN_PASSWORD 提供至少 8 位、且不等于默认值的管理员密码。')
  }

  const effectivePassword = password && password.length > 0 ? password : DEFAULT_DEV_PASSWORD
  const existing = await prisma.user.findUnique({ where: { username } })

  if (existing) {
    if (existing.role !== 'system_admin') {
      throw new Error(`用户 ${username} 已存在但不是 system_admin，已中止以免意外提权。`)
    }

    if (password) {
      await prisma.user.update({
        where: { username },
        data: { password: await bcrypt.hash(effectivePassword, BCRYPT_ROUNDS) },
      })
      console.log(`系统管理员 ${username} 已存在，密码已按 ADMIN_PASSWORD 更新`)
    } else {
      console.log(`系统管理员 ${username} 已存在，跳过创建`)
    }
    return
  }

  await prisma.user.create({
    data: {
      username,
      password: await bcrypt.hash(effectivePassword, BCRYPT_ROUNDS),
      role: 'system_admin',
      mode: 'individual',
    },
  })

  console.log(`系统管理员 ${username} 创建成功`)
  if (!password) {
    console.log('  已使用开发默认密码；生产环境请设置 ADMIN_PASSWORD')
  }
}

seed()
  .then(async () => {
    await prisma.$disconnect()
    console.log('数据库初始化完成')
  })
  .catch(async (error: unknown) => {
    await prisma.$disconnect()
    console.error('数据库初始化失败:', error instanceof Error ? error.message : error)
    process.exit(1)
  })
