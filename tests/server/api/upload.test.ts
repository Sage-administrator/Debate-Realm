/**
 * Phase 2：上传接口加固回归测试。
 * - 匿名上传 → 401
 * - SVG / HTML 改名为图片 → 400
 * - 合法 PNG → 201 且文件名由服务端生成
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import uploadHandler from '../../../server/api/upload.post'
import { createTestEvent } from '../../helpers/test-event'

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('test-png-payload'),
])

const uploadDir = mkdtempSync(join(tmpdir(), 'debate-upload-test-'))
const originalUploadDir = process.env.UPLOAD_DIR

function authedUser() {
  return {
    userId: 'upload-test-user',
    username: 'upload-tester',
    role: 'admin',
    mode: 'team',
    teamId: 'team-upload',
    tokenVersion: 0,
    sessionId: 'session-upload',
  }
}

async function expectHttpStatus(promise: Promise<unknown>, statusCode: number) {
  try {
    await promise
    throw new Error(`期望 HTTP ${statusCode}，但请求成功返回`)
  } catch (error) {
    const err = error as { statusCode?: number; message?: string }
    expect(err.statusCode).toBe(statusCode)
  }
}

function formWith(content: Buffer, name: string, type: string, folder?: string) {
  const formData = new FormData()
  formData.append('file', new File([content], name, { type }))
  if (folder) formData.append('folder', folder)
  return formData
}

beforeAll(() => {
  process.env.UPLOAD_DIR = uploadDir
})

afterAll(() => {
  if (originalUploadDir === undefined) delete process.env.UPLOAD_DIR
  else process.env.UPLOAD_DIR = originalUploadDir
  rmSync(uploadDir, { recursive: true, force: true })
})

describe('POST /api/upload（Phase 2 加固）', () => {
  it('匿名上传返回 401', async () => {
    const { event } = createTestEvent({
      formData: formWith(PNG, 'a.png', 'image/png'),
    })
    await expectHttpStatus(uploadHandler(event), 401)
  })

  it('拒绝 SVG，即使客户端声明为图片', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')
    const { event } = createTestEvent({
      formData: formWith(svg, 'evil.svg', 'image/svg+xml'),
      user: authedUser(),
    })
    await expectHttpStatus(uploadHandler(event), 400)
  })

  it('拒绝把 HTML 改名为 .png 上传', async () => {
    const html = Buffer.from('<!DOCTYPE html><html><body>x</body></html>')
    const { event } = createTestEvent({
      formData: formWith(html, 'evil.png', 'image/png'),
      user: authedUser(),
    })
    await expectHttpStatus(uploadHandler(event), 400)
  })

  it('接受合法 PNG，文件名与扩展名由服务端生成', async () => {
    const { event } = createTestEvent({
      formData: formWith(PNG, '任意 用户 名称.svg', 'image/png'),
      user: authedUser(),
    })
    const result = (await uploadHandler(event)) as {
      success: boolean
      data: { path: string; fileName: string; type: string }
    }

    expect(result.success).toBe(true)
    expect(result.data.type).toBe('image/png')
    expect(result.data.path).toMatch(/^\/uploads\/images\/[0-9a-f-]{36}\.png$/)
    expect(result.data.fileName).toMatch(/^[0-9a-f-]{36}\.png$/)
    expect(result.data.fileName).not.toContain('svg')
    expect(existsSync(join(uploadDir, 'images', result.data.fileName))).toBe(true)
  })

  it('接受合法 MP3 音频', async () => {
    const mp3 = Buffer.concat([Buffer.from('ID3'), Buffer.from([0x04, 0x00, 0x00, 0x00])])
    const { event } = createTestEvent({
      formData: formWith(mp3, 'clip.mp3', 'audio/mpeg'),
      user: authedUser(),
    })
    const result = (await uploadHandler(event)) as {
      success: boolean
      data: { path: string; type: string }
    }

    expect(result.success).toBe(true)
    expect(result.data.type).toBe('audio/mpeg')
    expect(result.data.path).toMatch(/^\/uploads\/audio\/[0-9a-f-]{36}\.mp3$/)
  })

  it('Content-Length 超限时在读取 multipart 前直接拒绝（413）', async () => {
    const { event } = createTestEvent({
      formData: formWith(PNG, 'a.png', 'image/png'),
      headers: { 'content-length': String(1024 * 1024 * 1024) },
      user: authedUser(),
    })
    await expectHttpStatus(uploadHandler(event), 413)
  })

  it('非 multipart 请求体返回 400 而不是 500', async () => {
    const { event } = createTestEvent({
      body: { hello: 'world' },
      user: authedUser(),
    })
    await expectHttpStatus(uploadHandler(event), 400)
  })

  it('拒绝目录与文件类型不匹配（图片放入 audio 目录）', async () => {
    const { event } = createTestEvent({
      formData: formWith(PNG, 'a.png', 'image/png', 'audio'),
      user: authedUser(),
    })
    await expectHttpStatus(uploadHandler(event), 400)
  })
})
