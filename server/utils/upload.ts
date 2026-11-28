// 上传文件校验工具（Phase 2）
//
// 目标：不信任客户端提供的 MIME 与文件名。
// - 通过文件魔数（magic number）识别真实类型；
// - 只允许图片（PNG/JPEG/GIF/WEBP）与音频（MP3/WAV/OGG/WEBM）；
// - 明确拒绝 SVG / HTML 等可执行内容；
// - 存储文件名完全由服务端生成，扩展名来自识别结果。

export type UploadKind = 'image' | 'audio'

export interface DetectedUploadType {
  mime: string
  ext: string
  kind: UploadKind
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024 // 10MB

function startsWith(buffer: Buffer, bytes: number[]): boolean {
  if (buffer.length < bytes.length) return false
  return bytes.every((byte, index) => buffer[index] === byte)
}

function asciiAt(buffer: Buffer, offset: number, text: string): boolean {
  if (buffer.length < offset + text.length) return false
  return text === buffer.subarray(offset, offset + text.length).toString('ascii')
}

/**
 * 根据文件头识别真实类型。无法识别时返回 null（调用方必须拒绝）。
 */
export function detectUploadType(buffer: Buffer): DetectedUploadType | null {
  if (buffer.length === 0) return null

  // 图片
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: 'image/png', ext: '.png', kind: 'image' }
  }
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) {
    return { mime: 'image/jpeg', ext: '.jpg', kind: 'image' }
  }
  if (asciiAt(buffer, 0, 'GIF87a') || asciiAt(buffer, 0, 'GIF89a')) {
    return { mime: 'image/gif', ext: '.gif', kind: 'image' }
  }
  if (asciiAt(buffer, 0, 'RIFF') && asciiAt(buffer, 8, 'WEBP')) {
    return { mime: 'image/webp', ext: '.webp', kind: 'image' }
  }

  // 音频
  if (asciiAt(buffer, 0, 'ID3') || (buffer[0] === 0xff && (buffer[1]! & 0xe0) === 0xe0)) {
    return { mime: 'audio/mpeg', ext: '.mp3', kind: 'audio' }
  }
  if (asciiAt(buffer, 0, 'RIFF') && asciiAt(buffer, 8, 'WAVE')) {
    return { mime: 'audio/wav', ext: '.wav', kind: 'audio' }
  }
  if (asciiAt(buffer, 0, 'OggS')) {
    return { mime: 'audio/ogg', ext: '.ogg', kind: 'audio' }
  }
  if (startsWith(buffer, [0x1a, 0x45, 0xdf, 0xa3])) {
    return { mime: 'audio/webm', ext: '.webm', kind: 'audio' }
  }

  return null
}

/** 客户端声明的 MIME 是否与识别结果兼容（防止把 HTML 改名成 .png 上传） */
export function isDeclaredTypeCompatible(
  declaredMime: string,
  detected: DetectedUploadType,
): boolean {
  const normalized = declaredMime.trim().toLowerCase()
  switch (detected.kind) {
    case 'image':
      return (
        normalized === detected.mime ||
        (detected.mime === 'image/jpeg' && normalized === 'image/jpg')
      )
    case 'audio':
      if (detected.mime === 'audio/mpeg') {
        return normalized === 'audio/mpeg' || normalized === 'audio/mp3'
      }
      if (detected.mime === 'audio/wav') {
        return normalized === 'audio/wav' || normalized === 'audio/x-wav'
      }
      return normalized === detected.mime
    default:
      return false
  }
}

export type UploadFolder = 'images' | 'logos' | 'audio'

/** 校验并归一化上传子目录；目录与真实类型不一致时返回 null */
export function resolveUploadFolder(
  folder: string | null | undefined,
  kind: UploadKind,
): UploadFolder | null {
  if (folder === 'images' || folder === 'logos') {
    return kind === 'image' ? folder : null
  }
  if (folder === 'audio') {
    return kind === 'audio' ? folder : null
  }
  if (folder) return null
  return kind === 'image' ? 'images' : 'audio'
}

export function maxUploadBytes(): number {
  return MAX_UPLOAD_BYTES
}
