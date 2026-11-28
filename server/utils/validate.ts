/**
 * server/utils/validate.ts — 请求参数校验工具
 *
 * 使用共享 Zod Schema 对 API 请求体/查询参数做运行时校验，
 * 确保前后端使用同一份类型定义。
 *
 * 用法：
 *   const body = await validateBody(event, SubmitResultRequest)
 *   // body 现在是类型安全的 SubmitResultRequest
 *
 * 校验失败统一返回 400，并在 `data.issues` 中给出字段级错误，
 * 供前端定位具体字段；`message` 仍保留可读的摘要，兼容既有调用方。
 */
import { getQuery, readBody, type H3Event } from 'h3'
import type { ZodType } from 'zod'

export interface ValidationIssue {
  /** 字段路径，如 `members.0.name`；根级错误为空字符串 */
  path: string
  message: string
  code: string
}

export interface ValidationErrorData {
  issues: ValidationIssue[]
}

function toIssues(error: {
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string; code: string }>
}): ValidationIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.map((segment) => String(segment)).join('.'),
    message: issue.message,
    code: issue.code,
  }))
}

function formatIssues(issues: ValidationIssue[]): string {
  return issues.map((issue) => `${issue.path || '(root)'}: ${issue.message}`).join('; ')
}

function throwValidationError(prefix: string, issues: ValidationIssue[]): never {
  throw createError({
    statusCode: 400,
    // 前端多数提示读取 data.statusMessage；保留中文摘要，避免退化为英文 "Bad Request"
    statusMessage: prefix,
    message: `${prefix}: ${formatIssues(issues)}`,
    data: { issues } satisfies ValidationErrorData,
  })
}

/**
 * 校验 JSON 请求体。
 *
 * 空请求体按 `{}` 处理：需要字段的 Schema 会返回字段级错误，
 * 全可选的 Schema（如删除接口的可选版本号）可以正常通过。
 */
export async function validateBody<T>(event: H3Event, schema: ZodType<T>): Promise<T> {
  const raw = (await readBody(event)) ?? {}
  const result = schema.safeParse(raw)
  if (!result.success) {
    throwValidationError('请求参数校验失败', toIssues(result.error))
  }
  return result.data
}

/** 校验查询参数（query 值均为字符串，Schema 内需使用 coerce）。 */
export function validateQuery<T>(event: H3Event, schema: ZodType<T>): T {
  const result = schema.safeParse(getQuery(event))
  if (!result.success) {
    throwValidationError('查询参数校验失败', toIssues(result.error))
  }
  return result.data
}
