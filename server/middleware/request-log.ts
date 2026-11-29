import { getRequestURL } from 'h3'
import { logger } from '../utils/logger'

/**
 * HTTP 请求日志（Phase 5 可观测性）
 *
 * - 默认开启；LOG_REQUESTS=0 或 NODE_ENV=test 时关闭，避免测试输出噪音
 * - 只记录 pathname，不记录 query，避免 token 等敏感参数落入日志
 */
export default defineEventHandler((event) => {
  if (process.env.LOG_REQUESTS === '0' || process.env.NODE_ENV === 'test') return

  const start = Date.now()
  const method = event.method
  const path = getRequestURL(event).pathname
  if (path === '/api/bot/ws') return

  event.node.res.on('finish', () => {
    logger.info('http_request', {
      method,
      path,
      status: event.node.res.statusCode,
      durationMs: Date.now() - start,
    })
  })
})
