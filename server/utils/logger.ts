/**
 * 结构化日志工具（Phase 5 可观测性）
 *
 * - 统一 JSON 行格式，便于日志采集
 * - 自动脱敏 token / password / secret / authorization / cookie / key
 * - 通过 LOG_LEVEL 控制级别（debug / info / warn / error，默认 info）
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
}

const SENSITIVE_KEY = /token|password|secret|authorization|cookie|api[-_]?key/i
const MAX_DEPTH = 4
const MAX_STRING = 500

function currentLevel(): LogLevel {
  const raw = (process.env.LOG_LEVEL || 'info').toLowerCase()
  if (raw === 'debug' || raw === 'warn' || raw === 'error') return raw
  return 'info'
}

/** 递归脱敏并限制日志体积，避免把令牌/密钥写进日志。 */
export function sanitizeLogValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) return '[Truncated]'
  if (typeof value === 'string') {
    return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeLogValue(item, depth + 1))
  }
  if (value && typeof value === 'object') {
    const result: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      result[key] = SENSITIVE_KEY.test(key) ? '[REDACTED]' : sanitizeLogValue(item, depth + 1)
    }
    return result
  }
  return value
}

export function logEvent(
  level: LogLevel,
  event: string,
  context: Record<string, unknown> = {},
): void {
  if (LEVEL_WEIGHT[level] < LEVEL_WEIGHT[currentLevel()]) return

  const entry = {
    time: new Date().toISOString(),
    level,
    event,
    ...(sanitizeLogValue(context) as Record<string, unknown>),
  }
  const line = JSON.stringify(entry)
  if (level === 'error') console.error(line)
  else if (level === 'warn') console.warn(line)
  else console.log(line)
}

export const logger = {
  debug: (event: string, context?: Record<string, unknown>) => logEvent('debug', event, context),
  info: (event: string, context?: Record<string, unknown>) => logEvent('info', event, context),
  warn: (event: string, context?: Record<string, unknown>) => logEvent('warn', event, context),
  error: (event: string, context?: Record<string, unknown>) => logEvent('error', event, context),
}

/** 审计事件：关键写操作统一走 event=audit + action。 */
export function logAudit(action: string, context: Record<string, unknown> = {}): void {
  logEvent('info', 'audit', { action, ...context })
}
