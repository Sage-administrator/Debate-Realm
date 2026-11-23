// Phase 0 测试基线：为集成测试准备「干净」的 SQLite 模板库。
//
// 为什么需要它：
// - 集成测试必须使用独立临时数据库，不得读写 prisma/dev.db；
// - 项目当前没有 prisma/migrations（Phase 1 才建立基线），因此用
//   `prisma db push` 把 schema 推到临时文件，作为每个测试文件的模板。
//
// 该文件只在测试启动时运行一次；每个测试文件在 tests/setup/test-db.ts 中
// 复制一份模板，得到互不干扰的数据库文件。
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = fileURLToPath(new URL('../..', import.meta.url))
const templateDir = join(tmpdir(), 'debate-timer-v3-vitest')
const templateDb = join(templateDir, 'template.db')
const prismaCli = join(projectRoot, 'node_modules', 'prisma', 'build', 'index.js')

/** 把 Windows 反斜杠路径转成 libsql 能识别的 file: URL */
function toFileUrl(filePath: string): string {
  return `file:${filePath.replace(/\\/g, '/')}`
}

export function getTemplateDbPath(): string {
  return templateDb
}

/** 清理历次运行残留的每文件数据库副本（模板本身保留） */
function cleanupRunDatabases() {
  if (!existsSync(templateDir)) return
  for (const name of readdirSync(templateDir)) {
    if (!name.startsWith('run-')) continue
    try {
      rmSync(join(templateDir, name), { force: true })
    } catch {
      // Windows 上测试 worker 可能仍持有文件句柄；下次运行开始时再清理即可。
    }
  }
}

export default function setup() {
  if (!existsSync(prismaCli)) {
    throw new Error(
      `[tests] 未找到 Prisma CLI：${prismaCli}\n请先执行 npm ci（或 npm install）后再运行测试。`,
    )
  }

  mkdirSync(dirname(templateDb), { recursive: true })
  cleanupRunDatabases()
  rmSync(templateDb, { force: true })

  execFileSync(
    process.execPath,
    [
      prismaCli,
      'db',
      'push',
      '--schema',
      join(projectRoot, 'prisma', 'schema.prisma'),
      '--url',
      toFileUrl(templateDb),
    ],
    {
      cwd: projectRoot,
      stdio: 'pipe',
      env: { ...process.env, CHECKPOINT_DISABLE: '1' },
    },
  )

  if (!existsSync(templateDb)) {
    throw new Error(`[tests] 模板数据库创建失败：${templateDb}`)
  }

  return () => {
    // 每个测试文件的数据库副本由 globalSetup 清理；模板库保留供下次运行复用。
    cleanupRunDatabases()
  }
}
