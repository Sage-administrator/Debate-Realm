// 视觉回归专用服务器：全新临时数据库 + migrate + seed，然后启动构建产物。
// 仅用于 Playwright webServer，不参与生产部署。
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const dataDir = join(projectRoot, '.data')
const dbPath = join(dataDir, 'visual-e2e.db')
const dbUrl = `file:${dbPath.replace(/\\/g, '/')}`
const prismaCli = join(projectRoot, 'node_modules', 'prisma', 'build', 'index.js')

if (!existsSync(prismaCli)) {
  console.error('[visual] 未找到 Prisma CLI，请先 npm install')
  process.exit(1)
}

mkdirSync(dataDir, { recursive: true })
for (const suffix of ['', '-journal', '-wal', '-shm']) {
  rmSync(`${dbPath}${suffix}`, { force: true })
}

const env = {
  ...process.env,
  DATABASE_URL: dbUrl,
  CHECKPOINT_DISABLE: '1',
  ADMIN_USERNAME: 'system-admin',
  ADMIN_PASSWORD: 'visual-admin-password',
  JWT_SECRET: 'visual-e2e-jwt-secret-at-least-32-chars',
  INTERNAL_API_KEY: 'visual-e2e-internal-key',
}

function run(label, args) {
  const result = spawnSync(process.execPath, args, {
    cwd: projectRoot,
    env,
    stdio: 'inherit',
  })
  if (result.status !== 0) {
    console.error(`[visual] ${label} 失败（exit ${result.status}）`)
    process.exit(result.status || 1)
  }
}

run('migrate deploy', [prismaCli, 'migrate', 'deploy'])
run('seed', [prismaCli, 'db', 'seed'])

const child = spawn(process.execPath, [join(projectRoot, 'start.mjs')], {
  cwd: projectRoot,
  env: {
    ...env,
    PORT: process.env.PORT || '3300',
    NITRO_PORT: process.env.NITRO_PORT || '3300',
    NODE_ENV: 'production',
    LOG_REQUESTS: '0',
    BOT_AUTO_RESTART: 'false',
  },
  stdio: 'inherit',
})

const shutdown = () => {
  child.kill('SIGTERM')
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)

child.on('exit', (code) => process.exit(code ?? 0))
