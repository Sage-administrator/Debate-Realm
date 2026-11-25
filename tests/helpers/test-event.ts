// Phase 0：构造最小 H3Event，供集成测试直接调用 server/api handler。
//
// 只模拟 handler 实际用到的字段（context.params / context.user / node.req.headers /
// 请求体流 / node.res 响应头）。h3 的 readBody / setCookie 均基于这些真实字段工作，
// 因此测试路径与生产路径一致，不需要 mock h3 本身。
import { Readable } from 'node:stream'
import type { H3Event } from 'h3'

export interface TestEventOptions {
  params?: Record<string, string>
  query?: Record<string, string>
  headers?: Record<string, string>
  /** 请求体：存在时按 application/json 序列化 */
  body?: unknown
  /** multipart/form-data 请求体（用于上传接口测试） */
  formData?: FormData
  /** 直接注入 event.context.user（模拟 auth 中间件已认证） */
  user?: Record<string, unknown>
}

export interface TestEvent {
  event: H3Event
  /** 读取响应头（键为小写） */
  getResponseHeader(name: string): string | undefined
}

export function createTestEvent(options: TestEventOptions = {}): TestEvent {
  const headers: Record<string, string> = {}
  for (const [key, value] of Object.entries(options.headers ?? {})) {
    headers[key.toLowerCase()] = value
  }

  const webRequest = options.formData
    ? new Request('http://localhost/', { method: 'POST', body: options.formData })
    : undefined

  const hasBody = options.body !== undefined
  const rawBody = hasBody ? Buffer.from(JSON.stringify(options.body)) : undefined
  if (hasBody && !headers['content-type']) {
    headers['content-type'] = 'application/json'
  }
  if (rawBody) {
    headers['content-length'] = String(rawBody.byteLength)
  }

  const req = Readable.from(hasBody && rawBody ? [rawBody] : [])
  Object.assign(req, {
    headers,
    method: hasBody ? 'POST' : 'GET',
    url: '/',
  })

  const resHeaders = new Map<string, string>()
  const res = {
    statusCode: 200,
    headersSent: false,
    getHeader(name: string) {
      return resHeaders.get(name.toLowerCase())
    },
    setHeader(name: string, value: string) {
      resHeaders.set(name.toLowerCase(), value)
      return res
    },
    removeHeader(name: string) {
      resHeaders.delete(name.toLowerCase())
    },
    appendHeader(name: string, value: string) {
      const key = name.toLowerCase()
      const existing = resHeaders.get(key)
      resHeaders.set(key, existing ? `${existing}, ${value}` : value)
      return res
    },
  }

  const query = options.query ? `?${new URLSearchParams(options.query).toString()}` : ''

  const event = {
    path: `/${query}`,
    // h3 v1 的 isMethod() 直接读取 event.method（而不是 node.req.method），两者都要设置
    method: hasBody || webRequest ? 'POST' : 'GET',
    context: {
      params: options.params ?? {},
      ...(options.user ? { user: options.user } : {}),
    },
    // h3 v1.15 优先读取 _requestBody，避免在测试里依赖真实网络流
    ...(rawBody ? { _requestBody: rawBody } : {}),
    // readFormData 通过 event.web.request 读取标准 Web Request
    ...(webRequest ? { web: { request: webRequest }, headers: webRequest.headers } : {}),
    node: { req, res },
  } as unknown as H3Event

  return {
    event,
    getResponseHeader(name: string) {
      return resHeaders.get(name.toLowerCase())
    },
  }
}
