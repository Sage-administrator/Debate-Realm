// 生产启动入口：定位 Nitro 产物并拉起 server/index.mjs。
//
// 输出目录由 scripts/lib/resolve-output-dir.js 统一解析，禁止写死 os.tmpdir()：
//   NITRO_OUTPUT_DIR → BUILD_IN_PLACE=.build/output → Windows 临时目录 → 项目 .output
// 该顺序与构建阶段完全一致，避免「构建到临时目录、启动却读到旧 .output」。
//
// 找不到入口时输出可操作提示并以非 0 退出，避免静默失败。
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveOutputDir, resolveServerEntry } from './scripts/lib/resolve-output-dir.js'

const projectRoot = dirname(fileURLToPath(import.meta.url))
const port = process.env.PORT || process.env.NITRO_PORT || '3000'
const entry = resolveServerEntry({ root: projectRoot })

if (!entry || !existsSync(entry)) {
  console.error('[start] 未找到 Nitro 构建产物 server/index.mjs。')
  console.error(
    `[start] 已解析的输出目录: ${resolveOutputDir({ root: projectRoot }) ?? '(未命中)'}`,
  )
  console.error('[start] 请先执行 `npm run build`，或显式设置 NITRO_OUTPUT_DIR 指向产物目录。')
  console.error('[start] Windows 本地默认产物位于系统临时目录；CI 请设置 BUILD_IN_PLACE=true。')
  process.exit(1)
}

const child = spawn(process.execPath, [entry], {
  cwd: projectRoot,
  stdio: 'inherit',
  env: { ...process.env, PORT: String(port), NITRO_PORT: String(port) },
})

child.on('error', (error) => {
  console.error('[start] 启动失败:', error instanceof Error ? error.message : String(error))
  process.exit(1)
})

child.on('exit', (code, signal) => {
  if (signal) {
    console.error(`[start] 服务被信号 ${signal} 终止`)
    process.exit(1)
  }
  process.exit(code ?? 0)
})
