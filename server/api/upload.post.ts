// 文件上传 API 端点（Phase 2 加固）
// 功能：
// - 接收上传的图片/音频文件
// - 通过文件魔数识别真实类型，拒绝 SVG/HTML 等可执行内容
// - 文件名由服务端生成，不保留用户提供的扩展名
// - 将文件保存到 UPLOAD_DIR（默认 public/uploads）
// 权限：需要登录才能上传文件

import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { getHeader } from 'h3'
import { prisma } from '../lib/prisma'
import { getUserFromEventWithSession } from '../utils/auth'
import { logAudit } from '../utils/logger'
import {
  detectUploadType,
  isDeclaredTypeCompatible,
  maxUploadBytes,
  resolveUploadFolder,
} from '../utils/upload'

const UPLOAD_URL_PREFIX = '/uploads'

/** 上传根目录：默认 <cwd>/public/uploads，可通过 UPLOAD_DIR 覆盖（需由静态服务映射到 /uploads） */
function resolveUploadBaseDir(): string {
  const configured = process.env.UPLOAD_DIR?.trim()
  return configured ? path.resolve(configured) : path.join(process.cwd(), 'public', 'uploads')
}

export default defineEventHandler(async (event) => {
  try {
    // 鉴权：必须登录且会话有效才能上传文件
    const authPayload = await getUserFromEventWithSession(event, prisma)

    // 在读取 multipart 之前先按 Content-Length 拦截超大请求，
    // 避免先把整个请求体缓冲进内存/临时文件再拒绝（10MB 文件 + 1MB multipart 余量）。
    const maxSize = maxUploadBytes()
    const declaredLength = Number(getHeader(event, 'content-length') || 0)
    if (Number.isFinite(declaredLength) && declaredLength > maxSize + 1024 * 1024) {
      throw createError({ statusCode: 413, message: '文件大小超过限制（最大10MB）' })
    }

    const formData = await readFormData(event)
    const file = formData.get('file')
    const folder = formData.get('folder')

    if (!file || typeof file === 'string') {
      throw createError({ statusCode: 400, message: '未找到上传的文件' })
    }

    if (file.size > maxSize) {
      throw createError({ statusCode: 400, message: '文件大小超过限制（最大10MB）' })
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    if (buffer.byteLength === 0) {
      throw createError({ statusCode: 400, message: '不能上传空文件' })
    }
    // 不信任客户端声明的 size，二次校验真实字节数
    if (buffer.byteLength > maxSize) {
      throw createError({ statusCode: 400, message: '文件大小超过限制（最大10MB）' })
    }

    const detected = detectUploadType(buffer)
    if (!detected) {
      throw createError({
        statusCode: 400,
        message: '不支持的文件类型（仅支持 PNG/JPEG/GIF/WEBP 图片与 MP3/WAV/OGG/WEBM 音频）',
      })
    }
    if (!isDeclaredTypeCompatible(file.type || '', detected)) {
      throw createError({ statusCode: 400, message: '文件类型与内容不匹配，已拒绝上传' })
    }

    const targetFolder = resolveUploadFolder(
      typeof folder === 'string' ? folder : null,
      detected.kind,
    )
    if (!targetFolder) {
      throw createError({ statusCode: 400, message: '上传目录无效或与文件类型不匹配' })
    }

    const uploadBaseDir = resolveUploadBaseDir()
    const targetDir = path.join(uploadBaseDir, targetFolder)
    await fs.mkdir(targetDir, { recursive: true })

    // 文件名完全由服务端生成：UUID + 识别出的扩展名
    const fileName = `${randomUUID()}${detected.ext}`
    const filePath = path.join(targetDir, fileName)
    await fs.writeFile(filePath, buffer, { flag: 'wx' })

    logAudit('upload.created', {
      userId: authPayload.userId,
      path: `${UPLOAD_URL_PREFIX}/${targetFolder}/${fileName}`,
      size: buffer.byteLength,
      type: detected.mime,
    })

    return {
      success: true,
      data: {
        path: `${UPLOAD_URL_PREFIX}/${targetFolder}/${fileName}`,
        fileName,
        originalName: file.name || null,
        size: buffer.byteLength,
        type: detected.mime,
      },
    }
  } catch (error) {
    const err = error as { statusCode?: number; message?: string; statusMessage?: string }
    // multipart 解析失败属于客户端请求错误，不应返回 500
    const isParseError =
      !err.statusCode && (error instanceof TypeError || error instanceof SyntaxError)
    const statusCode = err.statusCode || (isParseError ? 400 : 500)
    if (statusCode >= 500) {
      console.error('[Upload API] 文件上传失败:', error)
    }
    throw createError({
      statusCode,
      message: isParseError
        ? '上传请求格式无效'
        : err.message || err.statusMessage || '文件上传失败',
    })
  }
})
