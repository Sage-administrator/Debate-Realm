// Phase 0：每个测试文件使用独立的临时 SQLite 文件（由 tests/setup/global-setup.ts 生成的模板复制而来）。
//
// 必须在任何 server/** 模块被 import 之前执行 —— vitest 的 setupFiles 正好满足这一点：
// server/lib/prisma.ts 在模块加载时读取 process.env.DATABASE_URL 并创建 libsql 连接。
import { copyFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'

const templateDb = join(tmpdir(), 'debate-timer-v3-vitest', 'template.db')

if (!existsSync(templateDb)) {
  throw new Error(
    `[tests] 未找到测试模板数据库：${templateDb}\n` +
      '请确认 vitest.config.ts 的 globalSetup 已执行，或先运行一次 npm run test。',
  )
}

const testDb = join(dirname(templateDb), `run-${process.pid}-${randomUUID()}.db`)
copyFileSync(templateDb, testDb)

// server/lib/prisma.ts：DATABASE_URL 优先，未设置时回退到 prisma/dev.db。
// 这里覆盖为当前测试文件的独立副本，确保永不读写 prisma/dev.db。
process.env.DATABASE_URL = `file:${testDb.replace(/\\/g, '/')}`
