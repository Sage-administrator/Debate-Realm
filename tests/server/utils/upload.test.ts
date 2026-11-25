import { describe, expect, it } from 'vitest'
import {
  detectUploadType,
  isDeclaredTypeCompatible,
  resolveUploadFolder,
} from '../../../server/utils/upload'

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('payload'),
])
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
const GIF = Buffer.from('GIF89a----')
const WEBP = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0, 0, 0, 0]),
  Buffer.from('WEBPVP8 '),
])
const MP3_ID3 = Buffer.concat([Buffer.from('ID3'), Buffer.from([0x04, 0x00, 0x00])])
const MP3_FRAME = Buffer.from([0xff, 0xfb, 0x90, 0x64])
const WAV = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WAVEfmt ')])
const OGG = Buffer.from('OggS----')
const WEBM = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01, 0x02])

const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')
const HTML = Buffer.from('<!DOCTYPE html><html><body>not an image</body></html>')

describe('detectUploadType', () => {
  it('识别常见图片类型', () => {
    expect(detectUploadType(PNG)).toMatchObject({ mime: 'image/png', ext: '.png', kind: 'image' })
    expect(detectUploadType(JPEG)).toMatchObject({
      mime: 'image/jpeg',
      ext: '.jpg',
      kind: 'image',
    })
    expect(detectUploadType(GIF)).toMatchObject({ mime: 'image/gif', kind: 'image' })
    expect(detectUploadType(WEBP)).toMatchObject({ mime: 'image/webp', kind: 'image' })
  })

  it('识别常见音频类型', () => {
    expect(detectUploadType(MP3_ID3)).toMatchObject({ mime: 'audio/mpeg', ext: '.mp3' })
    expect(detectUploadType(MP3_FRAME)).toMatchObject({ mime: 'audio/mpeg', ext: '.mp3' })
    expect(detectUploadType(WAV)).toMatchObject({ mime: 'audio/wav', ext: '.wav' })
    expect(detectUploadType(OGG)).toMatchObject({ mime: 'audio/ogg', ext: '.ogg' })
    expect(detectUploadType(WEBM)).toMatchObject({ mime: 'audio/webm', ext: '.webm' })
  })

  it('拒绝 SVG / HTML / 空文件', () => {
    expect(detectUploadType(SVG)).toBeNull()
    expect(detectUploadType(HTML)).toBeNull()
    expect(detectUploadType(Buffer.alloc(0))).toBeNull()
  })
})

describe('isDeclaredTypeCompatible', () => {
  const png = detectUploadType(PNG)!
  const jpeg = detectUploadType(JPEG)!
  const mp3 = detectUploadType(MP3_ID3)!
  const wav = detectUploadType(WAV)!

  it('接受等价的 MIME 别名', () => {
    expect(isDeclaredTypeCompatible('image/png', png)).toBe(true)
    expect(isDeclaredTypeCompatible('image/jpg', jpeg)).toBe(true)
    expect(isDeclaredTypeCompatible('audio/mp3', mp3)).toBe(true)
    expect(isDeclaredTypeCompatible('audio/x-wav', wav)).toBe(true)
  })

  it('拒绝把 HTML/SVG 声明成图片', () => {
    expect(isDeclaredTypeCompatible('image/png', png)).toBe(true)
    // 声明类型与真实图片类型不一致
    expect(isDeclaredTypeCompatible('image/svg+xml', png)).toBe(false)
    expect(isDeclaredTypeCompatible('text/html', png)).toBe(false)
    expect(isDeclaredTypeCompatible('image/png', mp3)).toBe(false)
  })
})

describe('resolveUploadFolder', () => {
  it('按类型选择默认目录', () => {
    expect(resolveUploadFolder(null, 'image')).toBe('images')
    expect(resolveUploadFolder(null, 'audio')).toBe('audio')
  })

  it('拒绝目录与内容类型不匹配', () => {
    expect(resolveUploadFolder('audio', 'image')).toBeNull()
    expect(resolveUploadFolder('images', 'audio')).toBeNull()
    expect(resolveUploadFolder('logos', 'audio')).toBeNull()
  })

  it('接受合法目录', () => {
    expect(resolveUploadFolder('logos', 'image')).toBe('logos')
    expect(resolveUploadFolder('audio', 'audio')).toBe('audio')
  })
})
