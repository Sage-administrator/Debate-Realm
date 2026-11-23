// Phase 0 生产冒烟脚本：启动构建产物，请求首页与只读 API，断言 HTTP 200。
//
// 用法：
//   npm run build
//   node scripts/smoke-prod.mjs
//
// 可选环境变量：
//   SMOKE_PORT        监听端口（默认 3100，避免与开发服务器冲突）
//   SMOKE_HOST        监听地址（默认 127.0.0.1）
//   SMOKE_TIMEOUT_MS  总超时（默认 60000）
//   SMOKE_OUTPUT_DIR  显式指定构建输出目录（优先于自动探测）
//
// 退出码：0 = 全部通过；1 = 启动失败 / 断言失败 / 超时。
// 所有子进程在退出前会被终止，不残留后台服务。
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import os from 'node:os'

const projectRoot = fileURLToPath(new URL('..', import.meta.url))
const port = Number(process.env.SMOKE_PORT || process.env.PORT || 3100)
const host = process.env.SMOKE_HOST || '127.0.0.1'
const timeoutMs = Number(process.env.SMOKE_TIMEOUT_MS || 60000)
const baseUrl = `http://${host}:${port}`

/** 与 nuxt.config.ts / fix-nitro-output.mjs 保持一致的输出目录优先级 */
function resolveOutputDir() {
  const prodOutput =
    process.env.BUILD_IN_PLACE === 'true'
      ? join(projectRoot, '.build', 'output')
      : join(os.tmpdir(), 'debate-timer-build', 'output')
  const candidates = [
    process.env.SMOKE_OUTPUT_DIR,
    prodOutput,
    join(projectRoot, '.output'),
  ].filter(Boolean)

  for (const dir of candidates) {
    if (existsSync(join(dir, 'server', 'index.mjs'))) return dir
  }
  return null
}

function fail(message) {
  console.error(`[smoke] ✗ ${message}`)
  process.exitCode = 1
}

function sleep(ms) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms))
}

async function request(path) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  const started = Date.now()
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      signal: controller.signal,
      redirect: 'manual',
    })
    return { status: response.status, duration: Date.now() - started }
  } finally {
    clearTimeout(timer)
  }
}

async function waitForServer(deadline) {
  while (Date.now() < deadline) {
    try {
      const { status } = await request('/')
      if (status > 0) return true
    } catch {
      // 服务尚未就绪，继续轮询
    }
    await sleep(500)
  }
  return false
}

async function main() {
  const outputDir = resolveOutputDir()
  if (!outputDir) {
    fail(
      '未找到构建产物 server/index.mjs。请先执行 `npm run build`，' +
        '或通过 SMOKE_OUTPUT_DIR 指定输出目录。',
    )
    return
  }

  console.log(`[smoke] 构建输出目录: ${outputDir}`)
  console.log(`[smoke] 目标地址: ${baseUrl}`)

  // 与应用启动脚本一致的构建后修复（幂等）
  const fix = spawnSync(process.execPath, [join(projectRoot, 'scripts', 'fix-nitro-output.mjs')], {
    cwd: projectRoot,
    stdio: 'inherit',
    env: process.env,
  })
  if (fix.status !== 0) {
    fail(`fix-nitro-output.mjs 执行失败（exit ${fix.status}）`)
    return
  }

  const child = spawn(process.execPath, [join(outputDir, 'server', 'index.mjs')], {
    cwd: projectRoot,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      PORT: String(port),
      NITRO_PORT: String(port),
      HOST: host,
      NITRO_HOST: host,
      NODE_ENV: 'production',
    },
  })

  child.stdout.on('data', (chunk) => process.stdout.write(`[server] ${chunk}`))
  child.stderr.on('data', (chunk) => process.stderr.write(`[server] ${chunk}`))

  let exited = false
  let shuttingDown = false
  child.on('exit', (code, signal) => {
    exited = true
    if (!shuttingDown && code !== 0) {
      console.error(`[smoke] 服务进程提前退出：code=${code} signal=${signal}`)
    }
  })

  const cleanup = () => {
    shuttingDown = true
    return new Promise((resolveStop) => {
      if (exited) {
        resolveStop()
        return
      }
      child.once('exit', () => resolveStop())
      child.kill('SIGTERM')
      setTimeout(() => {
        if (!exited) child.kill('SIGKILL')
      }, 3000).unref()
      // 兜底：即使进程未响应信号也不无限等待
      setTimeout(resolveStop, 5000).unref()
    })
  }

  try {
    const deadline = Date.now() + timeoutMs
    const ready = await waitForServer(deadline)
    if (!ready) {
      fail(`服务在 ${timeoutMs}ms 内未就绪（${baseUrl}）`)
      return
    }

    const checks = [
      { path: '/', label: '首页 SSR' },
      // Nitro 只剥离末尾的 `.get`，其余点号保留：public.list.get.ts → /api/tournaments/public.list
      { path: '/api/tournaments/public.list', label: '只读 API' },
    ]

    let failed = 0
    for (const check of checks) {
      try {
        const { status, duration } = await request(check.path)
        const ok = status === 200
        console.log(
          `[smoke] ${ok ? '✓' : '✗'} ${check.label} ${check.path} → HTTP ${status} (${duration}ms)`,
        )
        if (!ok) failed++
      } catch (error) {
        console.error(
          `[smoke] ✗ ${check.label} ${check.path} 请求失败：${error instanceof Error ? error.message : String(error)}`,
        )
        failed++
      }
    }

    if (failed > 0) fail(`${failed}/${checks.length} 项检查未通过`)
    else console.log('[smoke] 全部通过')
  } finally {
    await cleanup()
  }
}

main().catch((error) => {
  fail(error instanceof Error ? error.message : String(error))
})
