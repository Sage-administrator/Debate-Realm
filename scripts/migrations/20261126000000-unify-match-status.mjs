// Phase 3 数据迁移：比赛完成状态统一为 finished
//
// 背景：历史代码曾写入 status='completed'（Bot 评分路径），而 Web 赛果、积分榜、
// 赛程晋级均已使用 status='finished'。本脚本把历史 completed 记录统一为 finished。
//
// 特性：
// - 默认 dry-run，只统计受影响行数，不写库；
// - 显式 --apply 才执行 UPDATE，并在执行前自动备份 SQLite 文件；
// - 可重复执行：第二次运行受影响行数为 0；
// - 执行后校验不存在 status='completed'。
//
// 用法：
//   node scripts/migrations/20261126000000-unify-match-status.mjs --dry-run
//   node scripts/migrations/20261126000000-unify-match-status.mjs --apply
//   DATABASE_URL="file:./prisma/dev.db" node scripts/migrations/20261126000000-unify-match-status.mjs --apply
//
// 退出码：0 = 成功；1 = 参数/数据库/校验失败。
import { copyFileSync, existsSync } from 'node:fs'
import { isAbsolute, resolve } from 'node:path'
import { createClient } from '@libsql/client'

const MIGRATION_VERSION = '20261126000000-unify-match-status'
const VALID_STATUSES = ['pending', 'in_progress', 'finished']

function readDatabaseUrl() {
  const envUrl = process.env.DATABASE_URL?.trim()
  return envUrl || 'file:./prisma/dev.db'
}

function parseArgs(argv) {
  const apply = argv.includes('--apply')
  const dryRun = argv.includes('--dry-run') || !apply
  if (apply && argv.includes('--dry-run')) {
    throw new Error('--apply 与 --dry-run 不能同时使用')
  }
  return { dryRun }
}

/** file: URL → 本地文件路径（非本地 SQLite 返回 null） */
function filePathFromUrl(url) {
  if (!url.startsWith('file:')) return null
  let raw = url.slice('file:'.length)
  if (raw.startsWith('//')) raw = raw.slice(2)
  if (/^\/[A-Za-z]:/.test(raw)) raw = raw.slice(1) // file:///C:/... → C:/...
  return isAbsolute(raw) ? raw : resolve(process.cwd(), raw)
}

async function readStatusCounts(client) {
  const result = await client.execute(
    'SELECT status, COUNT(*) AS count FROM Match GROUP BY status ORDER BY status',
  )
  return result.rows.map((row) => ({ status: String(row.status), count: Number(row.count) }))
}

function formatCounts(rows) {
  if (rows.length === 0) return '（无比赛记录）'
  return rows.map((row) => `${row.status}=${row.count}`).join(', ')
}

async function main() {
  const { dryRun } = parseArgs(process.argv.slice(2))
  const databaseUrl = readDatabaseUrl()
  const dbFile = filePathFromUrl(databaseUrl)

  console.log(`[${MIGRATION_VERSION}] database=${databaseUrl}`)
  console.log(`[${MIGRATION_VERSION}] mode=${dryRun ? 'dry-run' : 'apply'}`)

  const client = createClient({ url: databaseUrl })

  try {
    const before = await readStatusCounts(client)
    const affected = before.find((row) => row.status === 'completed')?.count ?? 0

    console.log(`[${MIGRATION_VERSION}] 迁移前状态计数：${formatCounts(before)}`)
    console.log(`[${MIGRATION_VERSION}] 待迁移 completed 行数：${affected}`)

    const unknown = before.filter(
      (row) => row.status !== 'completed' && !VALID_STATUSES.includes(row.status),
    )
    if (unknown.length > 0) {
      console.warn(
        `[${MIGRATION_VERSION}] ⚠ 发现非标准状态：${formatCounts(unknown)}（本脚本不会修改这些记录）`,
      )
    }

    if (dryRun) {
      console.log(`[${MIGRATION_VERSION}] dry-run 结束，未写入数据库`)
      return
    }

    if (affected === 0) {
      console.log(`[${MIGRATION_VERSION}] 无需迁移，脚本可安全重复执行`)
      return
    }

    if (dbFile && existsSync(dbFile)) {
      const backup = `${dbFile}.bak-${Date.now()}`
      copyFileSync(dbFile, backup)
      console.log(`[${MIGRATION_VERSION}] 已备份数据库：${backup}`)
    } else if (dbFile) {
      console.warn(`[${MIGRATION_VERSION}] ⚠ 未找到数据库文件，跳过自动备份：${dbFile}`)
    } else {
      console.warn(`[${MIGRATION_VERSION}] ⚠ 非本地 SQLite 数据库，请自行确认备份后再执行`)
    }

    const updateResult = await client.execute(
      "UPDATE Match SET status = 'finished' WHERE status = 'completed'",
    )
    console.log(`[${MIGRATION_VERSION}] 已更新行数：${Number(updateResult.rowsAffected ?? 0)}`)

    const after = await readStatusCounts(client)
    console.log(`[${MIGRATION_VERSION}] 迁移后状态计数：${formatCounts(after)}`)

    const remaining = after.find((row) => row.status === 'completed')?.count ?? 0
    if (remaining !== 0) {
      throw new Error(`迁移后仍存在 ${remaining} 条 completed 记录`)
    }
    console.log(`[${MIGRATION_VERSION}] ✓ 校验通过：completed 记录已清零`)
  } finally {
    client.close()
  }
}

main().catch((error) => {
  console.error(
    `[${MIGRATION_VERSION}] ✗ 迁移失败：${error instanceof Error ? error.message : error}`,
  )
  process.exitCode = 1
})
