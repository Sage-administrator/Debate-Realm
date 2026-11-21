// 构建输出目录的唯一解析入口。
//
// 构建（nuxt.config.ts）、构建后修复（fix-nitro-output.mjs）、启动（start.mjs）
// 与生产冒烟（smoke-prod.mjs）必须共用本模块，避免三条路径对产物位置判断不一致。
//
// 构建输出优先级：
//   1. NITRO_OUTPUT_DIR（显式环境变量，可为相对项目根目录的路径）
//   2. BUILD_IN_PLACE=true → <root>/.build/output
//   3. Windows 本地兼容 → <os.tmpdir()>/debate-timer-build/output
//   4. 其他平台 → <root>/.output
//
// 运行时输出优先级：
//   1. NITRO_OUTPUT_DIR
//   2. BUILD_IN_PLACE=true → <root>/.build/output
//   3. <root>/.output
//   4. Windows 本地兼容临时目录（仅当产物存在时回退）

import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import os from 'node:os'

const TEMP_BUILD_DIR = 'debate-timer-build'
const ENTRY_RELATIVE_PATH = join('server', 'index.mjs')

function isTruthy(value) {
  return value === 'true' || value === '1'
}

function explicitOutputDir(root, env) {
  const raw = env.NITRO_OUTPUT_DIR?.trim()
  if (!raw) return null
  return resolve(root, raw)
}

function tempOutputDir() {
  return join(os.tmpdir(), TEMP_BUILD_DIR, 'output')
}

function hasServerEntry(dir, exists) {
  return exists(join(dir, ENTRY_RELATIVE_PATH))
}

/**
 * 解析构建阶段应写入的输出目录。
 * @param {{ root?: string, env?: Record<string, string | undefined>, platform?: NodeJS.Platform }} [options]
 * @returns {string}
 */
export function resolveBuildOutputDir(options = {}) {
  const root = options.root ?? process.cwd()
  const env = options.env ?? process.env
  const platform = options.platform ?? process.platform

  const explicit = explicitOutputDir(root, env)
  if (explicit) return explicit

  if (isTruthy(env.BUILD_IN_PLACE)) {
    return join(root, '.build', 'output')
  }

  // Windows 本地历史行为：产物写到临时目录，规避 WorkBuddy 的批量删除拦截。
  // Linux/CI/Docker 使用标准 .output，避免运行时依赖 /tmp。
  if (platform === 'win32') return tempOutputDir()

  return join(root, '.output')
}

/**
 * 解析启动/修复/冒烟阶段应读取的输出目录。
 * @param {{ root?: string, env?: Record<string, string | undefined>, platform?: NodeJS.Platform, exists?: (path: string) => boolean }} [options]
 * @returns {string | null}
 */
export function resolveOutputDir(options = {}) {
  const root = options.root ?? process.cwd()
  const env = options.env ?? process.env
  const platform = options.platform ?? process.platform
  const exists = options.exists ?? existsSync

  const explicit = explicitOutputDir(root, env)
  if (explicit) {
    return hasServerEntry(explicit, exists) ? explicit : null
  }

  const candidates = []
  if (isTruthy(env.BUILD_IN_PLACE)) {
    candidates.push(join(root, '.build', 'output'))
  }
  candidates.push(join(root, '.output'))
  if (platform === 'win32') {
    candidates.push(tempOutputDir())
  }

  for (const dir of candidates) {
    if (hasServerEntry(dir, exists)) return dir
  }
  return null
}

/**
 * 构建产物入口文件路径；目录未命中时返回 null。
 * @param {{ root?: string, env?: Record<string, string | undefined>, platform?: NodeJS.Platform, exists?: (path: string) => boolean }} [options]
 * @returns {string | null}
 */
export function resolveServerEntry(options = {}) {
  const outputDir = resolveOutputDir(options)
  return outputDir ? join(outputDir, ENTRY_RELATIVE_PATH) : null
}

export { ENTRY_RELATIVE_PATH }
