// Prisma CLI 配置（Prisma 7）。
//
// - 迁移目录固定为 prisma/migrations，生产使用 `prisma migrate deploy`
// - datasource.url 读取 DATABASE_URL，未设置时回退本地开发库
// - seed 通过 tsx 执行 TypeScript 脚本，支持 ADMIN_USERNAME / ADMIN_PASSWORD
import 'dotenv/config'
import { defineConfig } from 'prisma/config'

const databaseUrl = process.env.DATABASE_URL?.trim() || 'file:./prisma/dev.db'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx server/db/seed.ts',
  },
  datasource: {
    url: databaseUrl,
  },
})
