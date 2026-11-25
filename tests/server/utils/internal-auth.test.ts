import { describe, expect, it } from 'vitest'
import { getInternalApiKey, verifyInternalKey } from '../../../server/utils/internal-auth'
import { createTestEvent } from '../../helpers/test-event'

async function expectStatus(promise: Promise<unknown>, statusCode: number) {
  try {
    await promise
    throw new Error(`期望 HTTP ${statusCode}`)
  } catch (error) {
    const err = error as { statusCode?: number }
    expect(err.statusCode).toBe(statusCode)
  }
}

describe('verifyInternalKey（Phase 2：Header 优先）', () => {
  const key = getInternalApiKey()

  it('X-Internal-Key 通过', async () => {
    const { event } = createTestEvent({ headers: { 'x-internal-key': key } })
    await expect(verifyInternalKey(event)).resolves.toBeUndefined()
  })

  it('Authorization: Bearer 通过', async () => {
    const { event } = createTestEvent({ headers: { authorization: `Bearer ${key}` } })
    await expect(verifyInternalKey(event)).resolves.toBeUndefined()
  })

  it('Header 优先于 query：错误 Header + 正确 query 仍拒绝', async () => {
    const { event } = createTestEvent({
      query: { internalKey: key },
      headers: { 'x-internal-key': 'wrong-key' },
    })
    await expectStatus(verifyInternalKey(event), 403)
  })

  it('兼容旧调用：GET query / POST body', async () => {
    const getEvent = createTestEvent({ query: { internalKey: key } }).event
    await expect(verifyInternalKey(getEvent)).resolves.toBeUndefined()

    const postEvent = createTestEvent({ body: { internalKey: key } }).event
    await expect(verifyInternalKey(postEvent)).resolves.toBeUndefined()
  })

  it('缺失或错误密钥返回 403', async () => {
    await expectStatus(verifyInternalKey(createTestEvent({}).event), 403)
    await expectStatus(
      verifyInternalKey(createTestEvent({ headers: { 'x-internal-key': 'nope' } }).event),
      403,
    )
  })
})
