import { describe, it, expect, vi, afterEach } from 'vitest'
import { logger, logAudit, sanitizeLogValue } from '../../../server/utils/logger'

afterEach(() => {
  vi.restoreAllMocks()
  delete process.env.LOG_LEVEL
})

describe('sanitizeLogValue', () => {
  it('redacts sensitive keys recursively', () => {
    expect(
      sanitizeLogValue({
        username: 'alice',
        token: 'secret-token',
        nested: { password: 'p', apiKey: 'k', cookie: 'c' },
        list: [{ authorization: 'Bearer x' }],
      }),
    ).toEqual({
      username: 'alice',
      token: '[REDACTED]',
      nested: { password: '[REDACTED]', apiKey: '[REDACTED]', cookie: '[REDACTED]' },
      list: [{ authorization: '[REDACTED]' }],
    })
  })

  it('truncates long strings and deep objects', () => {
    const long = 'x'.repeat(600)
    const sanitized = sanitizeLogValue({ long }) as { long: string }
    expect(sanitized.long.endsWith('…')).toBe(true)
    expect(sanitized.long.length).toBeLessThan(600)

    const deep = { a: { b: { c: { d: { e: 'too deep' } } } } }
    expect(sanitizeLogValue(deep)).toEqual({
      a: { b: { c: { d: { e: '[Truncated]' } } } },
    })
  })
})

describe('logger', () => {
  it('writes JSON lines and redacts secrets', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    logger.info('login', { userId: 'u1', token: 'abc' })

    expect(logSpy).toHaveBeenCalledTimes(1)
    const entry = JSON.parse(logSpy.mock.calls[0]![0] as string)
    expect(entry.level).toBe('info')
    expect(entry.event).toBe('login')
    expect(entry.userId).toBe('u1')
    expect(entry.token).toBe('[REDACTED]')
    expect(typeof entry.time).toBe('string')
  })

  it('respects LOG_LEVEL', () => {
    process.env.LOG_LEVEL = 'error'
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    logger.info('hidden')
    logger.error('shown', { ok: true })

    expect(logSpy).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalledTimes(1)
    expect(JSON.parse(errorSpy.mock.calls[0]![0] as string).event).toBe('shown')
  })

  it('emits audit events through the same pipeline', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    logAudit('auth.logout', { userId: 'u1' })
    const entry = JSON.parse(logSpy.mock.calls[0]![0] as string)
    expect(entry.event).toBe('audit')
    expect(entry.action).toBe('auth.logout')
    expect(entry.userId).toBe('u1')
  })
})
