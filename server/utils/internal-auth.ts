// ════════════════════════════════════════════════════
// 内部 API 认证工具
// 供计时程序、Bot 后台等内部模块调用，使用 INTERNAL_API_KEY 验证
//
// Phase 2：优先从 Header 读取（X-Internal-Key / Authorization: Bearer），
// 保留 query/body 作为过渡兼容，后续版本再废弃。
// ════════════════════════════════════════════════════

import { timingSafeEqual } from 'node:crypto'
import { getHeader, readBody, type H3Event } from 'h3'
import { requireEnvVar } from './common'

// ponytail: 使用 requireEnvVar 统一处理环境变量校验
const effectiveKey = requireEnvVar(
  'INTERNAL_API_KEY',
  'debate-timer-dev-internal-key',
  '请在 .env 文件或系统环境变量中配置：INTERNAL_API_KEY=<随机字符串>',
)

function safeEqual(actual: string, expected: string): boolean {
  const actualBuffer = Buffer.from(actual)
  const expectedBuffer = Buffer.from(expected)
  if (actualBuffer.length !== expectedBuffer.length) return false
  return timingSafeEqual(actualBuffer, expectedBuffer)
}

/**
 * 从请求中提取内部 API Key。
 * 优先级：X-Internal-Key Header → Authorization: Bearer → query/body（兼容旧调用）。
 */
async function extractInternalKey(event: H3Event): Promise<string | undefined> {
  const headerKey = getHeader(event, 'x-internal-key')
  if (headerKey) return headerKey

  const authHeader = getHeader(event, 'authorization')
  if (authHeader?.startsWith('Bearer ')) return authHeader.substring(7)

  if (event.method === 'GET') {
    const query = getQuery(event)
    return query.internalKey as string | undefined
  }

  const body = await readBody<{ internalKey?: string }>(event)
  return body?.internalKey
}

/**
 * 验证内部 API 密钥；验证失败时抛出 403 错误。
 */
export async function verifyInternalKey(event: H3Event): Promise<void> {
  const internalKey = await extractInternalKey(event)
  if (!internalKey || !safeEqual(internalKey, effectiveKey)) {
    throw createError({ statusCode: 403, message: '内部 API 密钥无效' })
  }
}

/**
 * 获取当前有效的内部 API 密钥（供需要直接比对的场景）
 */
export function getInternalApiKey(): string {
  return effectiveKey
}
