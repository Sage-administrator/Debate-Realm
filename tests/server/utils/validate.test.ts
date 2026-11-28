/**
 * Phase 4：请求参数校验工具契约测试。
 *
 * 锁定 validateBody / validateQuery 的行为：
 * - 合法 payload 返回 Schema 解析后的数据；
 * - 非法 payload 统一 400，并在 data.issues 中给出字段路径；
 * - 空请求体按 {} 处理，由 Schema 决定是否通过。
 */
import { describe, it, expect } from 'vitest'
import { z } from 'zod'
import { validateBody, validateQuery } from '../../../server/utils/validate'
import { createTestEvent } from '../../helpers/test-event'

interface HttpError extends Error {
  statusCode?: number
  data?: { issues?: Array<{ path: string; message: string; code: string }> }
}

async function expectHttpError(promise: Promise<unknown>): Promise<HttpError> {
  try {
    await promise
    throw new Error('期望校验失败，但请求成功返回')
  } catch (error) {
    return error as HttpError
  }
}

const LoginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(6),
})

describe('validateBody', () => {
  it('合法 payload 返回类型安全的数据', async () => {
    const { event } = createTestEvent({ body: { username: 'alice', password: 'secret123' } })

    const body = await validateBody(event, LoginSchema)

    expect(body).toEqual({ username: 'alice', password: 'secret123' })
  })

  it('非法 payload 返回 400，并给出字段级错误', async () => {
    const { event } = createTestEvent({ body: { username: '', password: '123' } })

    const error = await expectHttpError(validateBody(event, LoginSchema))

    expect(error.statusCode).toBe(400)
    expect(error.message).toContain('username')
    expect(error.message).toContain('password')
    expect(error.data?.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'username' }),
        expect.objectContaining({ path: 'password' }),
      ]),
    )
  })

  it('空请求体按 {} 处理，缺失字段返回 400', async () => {
    const { event } = createTestEvent({ body: {} })

    const error = await expectHttpError(validateBody(event, LoginSchema))

    expect(error.statusCode).toBe(400)
    expect(error.data?.issues?.map((issue) => issue.path)).toEqual(['username', 'password'])
  })

  it('全可选 Schema 允许空请求体（删除接口可不带 body）', async () => {
    const { event } = createTestEvent({ body: {} })
    const optionalSchema = z.object({ currentVersion: z.number().int().optional() }).partial()

    const body = await validateBody(event, optionalSchema)

    expect(body).toEqual({})
  })

  it('嵌套字段错误路径使用点号拼接', async () => {
    const { event } = createTestEvent({ body: { members: [{ name: '' }] } })
    const schema = z.object({ members: z.array(z.object({ name: z.string().min(1) })) })

    const error = await expectHttpError(validateBody(event, schema))

    expect(error.data?.issues?.[0]?.path).toBe('members.0.name')
  })
})

describe('validateQuery', () => {
  const QuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    keyword: z.string().optional(),
  })

  it('合法查询参数返回 coerce 后的数据', () => {
    const { event } = createTestEvent({ query: { page: '2', keyword: 'debate' } })

    expect(validateQuery(event, QuerySchema)).toEqual({ page: 2, keyword: 'debate' })
  })

  it('非法查询参数返回 400 与字段路径', () => {
    const { event } = createTestEvent({ query: { page: '0' } })

    expect(() => validateQuery(event, QuerySchema)).toThrow()

    try {
      validateQuery(event, QuerySchema)
    } catch (error) {
      const err = error as HttpError
      expect(err.statusCode).toBe(400)
      expect(err.data?.issues?.[0]?.path).toBe('page')
    }
  })
})
