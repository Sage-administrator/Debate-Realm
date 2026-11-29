// Phase 1 离线 artifact 验证：不依赖 CI，验证「构建产物可搬运、可独立启动」。
//
// 流程：
//   1. BUILD_IN_PLACE=true 构建（可用 ARTIFACT_SKIP_BUILD=1 复用现有产物）；
//   2. 执行 fix-nitro-output.mjs（补 @libsql 原生模块）；
//   3. 把产物打包成 tar.gz，再解压到系统临时目录（模拟 artifact 下载）；
//   4. 在全新临时 SQLite 上 migrate deploy + seed；
//   5. 以解压目录为 cwd 启动 server/index.mjs，断言：
//        GET  /                              → 200
//        GET  /api/tournaments/public.list   → 200
//        POST /api/auth/login（seed 管理员） → 200 且返回 token
//
// 用法：
//   npm run smoke:artifact
//
// 可选环境变量：
//   ARTIFACT_PORT          监听端口（默认 3200）
//   ARTIFACT_TIMEOUT_MS    服务就绪超时（默认 120000）
//   ARTIFACT_SKIP_BUILD    =1 时跳过构建，复用现有产物
//   ARTIFACT_KEEP          =1 时保留临时目录（便于排查）
//
// 退出码：0 = 全部通过；1 = 构建/打包/迁移/启动/断言失败。
// 所有子进程与临时目录在退出前清理，不残留后台服务。
import { spawn, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveOutputDir } from './lib/resolve-output-dir.js'

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const port = Number(process.env.ARTIFACT_PORT || 3200)
const host = '127.0.0.1'
const baseUrl = `http://${host}:${port}`
const timeoutMs = Number(process.env.ARTIFACT_TIMEOUT_MS || 120000)
const skipBuild = ['1', 'true'].includes(process.env.ARTIFACT_SKIP_BUILD || '')
const keepTemp = ['1', 'true'].includes(process.env.ARTIFACT_KEEP || '')

const adminUsername = 'artifact-admin'
const adminPassword = 'artifact-check-password'
const jwtSecret = 'artifact-check-jwt-secret-at-least-32-chars'
const internalApiKey = 'artifact-check-internal-key'

const tempDir = join(tmpdir(), `debate-timer-artifact-${process.pid}-${Date.now()}`)
const archivePath = join(tempDir, 'artifact.tar.gz')
const unpackedDir = join(tempDir, 'unpacked')
const dbPath = join(tempDir, 'artifact.db')
const dbUrl = `file:${dbPath.replace(/\\/g, '/')}`

function log(message) {
  console.log(`[artifact] ${message}`)
}

function fail(message) {
  console.error(`[artifact] ✗ ${message}`)
  process.exitCode = 1
}

function runSync(command, args, options) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options })
  if (result.error) throw result.error
  if (result.status !== 0) {
    if (result.stderr?.length) {
      process.stderr.write(result.stderr)
    }
    throw new Error(`${command} ${args.join(' ')} 失败（exit ${result.status}）`)
  }
  return result
}

function buildProject(buildEnv) {
  log('构建（NODE_ENV=production, BUILD_IN_PLACE=true）...')
  // 直接调用 Nuxt CLI，避免 Windows 下 npm.cmd + shell 的参数转义告警
  const nuxtBin = join(projectRoot, 'node_modules', 'nuxt', 'bin', 'nuxt.mjs')
  if (!existsSync(nuxtBin)) {
    throw new Error(`未找到 Nuxt CLI：${nuxtBin}，请先执行 npm ci`)
  }
  runSync(process.execPath, [nuxtBin, 'build'], {
    cwd: projectRoot,
    env: buildEnv,
    timeout: 900000,
  })
}

function resolveArtifactDir(buildEnv) {
  if (skipBuild) {
    const inPlace = join(projectRoot, '.build', 'output')
    if (existsSync(join(inPlace, 'server', 'index.mjs'))) {
      buildEnv.BUILD_IN_PLACE = 'true'
      return inPlace
    }
  }

  let outputDir = resolveOutputDir({ root: projectRoot, env: buildEnv })
  if (!outputDir) {
    // ARTIFACT_SKIP_BUILD=1 且产物在 .build 时，按构建脚本的默认位置再探一次
    buildEnv.BUILD_IN_PLACE = 'true'
    outputDir = resolveOutputDir({ root: projectRoot, env: buildEnv })
  }
  if (!outputDir) {
    throw new Error(
      '未找到构建产物 server/index.mjs，请先执行 `npm run build`（或去掉 ARTIFACT_SKIP_BUILD）',
    )
  }
  return outputDir
}

function packAndExtract(outputDir) {
  mkdirSync(unpackedDir, { recursive: true })
  log(`打包产物：${outputDir} → ${archivePath}`)
  const tar = spawnSync('tar', ['-czf', archivePath, '-C', outputDir, '.'], {
    stdio: 'pipe',
    env: process.env,
  })
  const tarAvailable = !tar.error && tar.status === 0
  if (tarAvailable) {
    log('解包到独立目录（模拟 artifact 下载）...')
    runSync('tar', ['-xzf', archivePath, '-C', unpackedDir], { stdio: 'pipe' })
  } else {
    log('⚠️ 系统 tar 不可用，退回目录复制（仍验证跨目录可运行）')
    cpSync(outputDir, unpackedDir, { recursive: true })
  }
  const entry = join(unpackedDir, 'server', 'index.mjs')
  if (!existsSync(entry)) {
    throw new Error(`解包后缺少入口文件：${entry}`)
  }
}

function prepareDatabase() {
  const prismaCli = join(projectRoot, 'node_modules', 'prisma', 'build', 'index.js')
  if (!existsSync(prismaCli)) {
    throw new Error(`未找到 Prisma CLI：${prismaCli}`)
  }
  const dbEnv = { ...process.env, DATABASE_URL: dbUrl, CHECKPOINT_DISABLE: '1' }
  log('在全新临时数据库上执行 migrate deploy...')
  runSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: projectRoot,
    env: dbEnv,
    stdio: 'pipe',
  })
  log('写入管理员账号（seed）...')
  runSync(process.execPath, [prismaCli, 'db', 'seed'], {
    cwd: projectRoot,
    env: {
      ...dbEnv,
      NODE_ENV: 'production',
      ADMIN_USERNAME: adminUsername,
      ADMIN_PASSWORD: adminPassword,
    },
    stdio: 'pipe',
  })
}

function sleep(ms) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms))
}

async function request(path, init) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  const started = Date.now()
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      signal: controller.signal,
      redirect: 'manual',
    })
    return { status: response.status, duration: Date.now() - started, body: response }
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
  mkdirSync(tempDir, { recursive: true })

  const buildEnv = { ...process.env, NODE_ENV: 'production' }
  if (!skipBuild) {
    buildEnv.BUILD_IN_PLACE = 'true'
    buildProject(buildEnv)
  } else {
    log('ARTIFACT_SKIP_BUILD=1，跳过构建')
  }

  const outputDir = resolveArtifactDir(buildEnv)
  log(`构建输出目录：${outputDir}`)

  log('补齐 Nitro 产物（原生模块 / Windows 路径）...')
  runSync(process.execPath, [join(projectRoot, 'scripts', 'fix-nitro-output.mjs')], {
    cwd: projectRoot,
    env: buildEnv,
    stdio: 'pipe',
  })

  packAndExtract(outputDir)
  prepareDatabase()

  const childEnv = {
    ...process.env,
    PORT: String(port),
    NITRO_PORT: String(port),
    HOST: host,
    NITRO_HOST: host,
    NODE_ENV: 'production',
    DATABASE_URL: dbUrl,
    JWT_SECRET: jwtSecret,
    INTERNAL_API_KEY: internalApiKey,
    BOT_AUTO_RESTART: 'false',
  }
  // 独立运行时不依赖构建机的目录配置
  delete childEnv.NITRO_OUTPUT_DIR
  delete childEnv.BUILD_IN_PLACE

  log('以解压目录为 cwd 启动产物...')
  const child = spawn(process.execPath, [join(unpackedDir, 'server', 'index.mjs')], {
    cwd: unpackedDir,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: childEnv,
  })

  child.stdout.on('data', (chunk) => process.stdout.write(`[server] ${chunk}`))
  child.stderr.on('data', (chunk) => process.stderr.write(`[server] ${chunk}`))

  let exited = false
  let shuttingDown = false
  child.on('exit', (code, signal) => {
    exited = true
    if (!shuttingDown && code !== 0) {
      console.error(`[artifact] 服务进程提前退出：code=${code} signal=${signal}`)
    }
  })

  const cleanup = () =>
    new Promise((resolveStop) => {
      shuttingDown = true
      if (exited) {
        resolveStop()
        return
      }
      child.once('exit', () => resolveStop())
      child.kill('SIGTERM')
      setTimeout(() => {
        if (!exited) child.kill('SIGKILL')
      }, 3000).unref()
      setTimeout(resolveStop, 5000).unref()
    })

  try {
    const ready = await waitForServer(Date.now() + timeoutMs)
    if (!ready) {
      fail(`服务在 ${timeoutMs}ms 内未就绪（${baseUrl}）`)
      return
    }

    const checks = []
    const home = await request('/')
    checks.push({ label: '首页 SSR', path: '/', status: home.status, ok: home.status === 200 })

    const readonlyApi = await request('/api/tournaments/public.list')
    checks.push({
      label: '只读 API',
      path: '/api/tournaments/public.list',
      status: readonlyApi.status,
      ok: readonlyApi.status === 200,
    })

    const login = await request('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: adminUsername, password: adminPassword }),
    })
    let loginBody = null
    try {
      loginBody = await login.body.json()
    } catch {
      loginBody = null
    }
    const loginOk =
      login.status === 200 && Boolean(loginBody?.token) && loginBody?.needConfirm === false
    checks.push({
      label: 'seed 管理员登录',
      path: '/api/auth/login',
      status: login.status,
      ok: loginOk,
    })

    // ── HTTP E2E：团队 → 赛事 → 赛程 → 录分 → 积分榜 ──
    if (loginOk && typeof loginBody?.token === 'string') {
      const authHeaders = {
        authorization: `Bearer ${loginBody.token}`,
        'content-type': 'application/json',
      }
      const team = await request('/api/teams', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          name: 'E2E 测试团队',
          mode: 'team',
          adminUsername: 'e2e-team-admin',
          adminPassword: 'e2e-team-password',
        }),
      })
      const teamBody = await team.body.json().catch(() => null)
      checks.push({
        label: 'E2E 创建团队',
        path: '/api/teams',
        status: team.status,
        ok: team.status === 201 && Boolean(teamBody?.id),
      })

      if (teamBody?.id) {
        const tournament = await request(`/api/teams/${teamBody.id}/tournaments`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            name: 'E2E 测试赛事',
            format: 'single_elimination',
            teams: ['E2E 甲队', 'E2E 乙队'],
          }),
        })
        const tournamentBody = await tournament.body.json().catch(() => null)
        checks.push({
          label: 'E2E 创建赛事',
          path: `/api/teams/${teamBody.id}/tournaments`,
          status: tournament.status,
          ok:
            (tournament.status === 200 || tournament.status === 201) && Boolean(tournamentBody?.id),
        })

        if (tournamentBody?.id) {
          const generate = await request(`/api/tournaments/${tournamentBody.id}/matches/generate`, {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({
              format: 'single_elimination',
              teams: [
                { name: 'E2E 甲队', seed: 1 },
                { name: 'E2E 乙队', seed: 2 },
              ],
              seedMethod: 'rating',
              clearExisting: true,
            }),
          })
          const generateBody = await generate.body.json().catch(() => null)
          checks.push({
            label: 'E2E 生成赛程',
            path: `/api/tournaments/${tournamentBody.id}/matches/generate`,
            status: generate.status,
            ok: generate.status === 200 && Number(generateBody?.data?.totalMatches) > 0,
          })

          const matches = await request(`/api/tournaments/${tournamentBody.id}/matches`, {
            headers: authHeaders,
          })
          const matchesBody = await matches.body.json().catch(() => null)
          const firstMatch = Array.isArray(matchesBody)
            ? matchesBody.find((match) => match?.status !== 'finished')
            : null
          checks.push({
            label: 'E2E 读取赛程',
            path: `/api/tournaments/${tournamentBody.id}/matches`,
            status: matches.status,
            ok: matches.status === 200 && Boolean(firstMatch?.id),
          })

          if (firstMatch?.id) {
            const result = await request(`/api/matches/${firstMatch.id}/result`, {
              method: 'POST',
              headers: authHeaders,
              body: JSON.stringify({
                winner: 'A',
                scoreA: 3,
                scoreB: 1,
                bestDebaterA: 'E2E 辩手',
              }),
            })
            checks.push({
              label: 'E2E 录入赛果',
              path: `/api/matches/${firstMatch.id}/result`,
              status: result.status,
              ok: result.status === 200,
            })
          }

          const standings = await request(`/api/tournaments/${tournamentBody.id}/standings`, {
            headers: authHeaders,
          })
          const standingsBody = await standings.body.json().catch(() => null)
          checks.push({
            label: 'E2E 查询积分榜',
            path: `/api/tournaments/${tournamentBody.id}/standings`,
            status: standings.status,
            ok:
              standings.status === 200 &&
              Array.isArray(standingsBody?.data?.standings) &&
              standingsBody.data.standings.length >= 2,
          })
        }
      }
    }

    let failed = 0
    const failedLabels = []
    for (const check of checks) {
      log(`${check.ok ? '✓' : '✗'} ${check.label} ${check.path} → HTTP ${check.status}`)
      if (!check.ok) {
        failed++
        failedLabels.push(check.label)
      }
    }
    if (failed > 0) fail(`${failed}/${checks.length} 项检查未通过：${failedLabels.join('、')}`)
    else log('全部通过')
  } finally {
    await cleanup()
  }
}

main()
  .catch((error) => {
    fail(error instanceof Error ? error.message : String(error))
  })
  .finally(() => {
    if (keepTemp) {
      log(`ARTIFACT_KEEP=1，保留临时目录：${tempDir}`)
      return
    }
    try {
      rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    } catch {
      // Windows 上子进程可能仍持有数据库句柄；失败不覆盖主结果
      log(`⚠️ 临时目录清理失败，可手动删除：${tempDir}`)
    }
  })
