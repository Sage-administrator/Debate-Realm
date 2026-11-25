import { describe, expect, it } from 'vitest'
import { join, resolve } from 'node:path'
import os from 'node:os'
import {
  resolveBuildOutputDir,
  resolveOutputDir,
  resolveServerEntry,
} from '../../scripts/lib/resolve-output-dir.js'

const root = resolve('/srv/debate-timer')

/** 构造一个“仅这些目录存在 server/index.mjs”的存在性判断 */
function existsIn(dirs: string[]) {
  const entries = new Set(dirs.map((dir) => join(dir, 'server', 'index.mjs')))
  return (path: string) => entries.has(path)
}

describe('resolveBuildOutputDir', () => {
  it('显式 NITRO_OUTPUT_DIR 优先，并相对项目根目录解析', () => {
    expect(
      resolveBuildOutputDir({
        root,
        env: { NITRO_OUTPUT_DIR: 'custom-output', BUILD_IN_PLACE: 'true' },
        platform: 'linux',
      }),
    ).toBe(join(root, 'custom-output'))
  })

  it('BUILD_IN_PLACE=true 时写入项目内 .build/output', () => {
    expect(
      resolveBuildOutputDir({
        root,
        env: { BUILD_IN_PLACE: 'true' },
        platform: 'linux',
      }),
    ).toBe(join(root, '.build', 'output'))
  })

  it('Windows 本地未显式指定时回退临时目录（兼容 WorkBuddy）', () => {
    expect(resolveBuildOutputDir({ root, env: {}, platform: 'win32' })).toBe(
      join(os.tmpdir(), 'debate-timer-build', 'output'),
    )
  })

  it('Linux/CI 未显式指定时使用标准 .output', () => {
    expect(resolveBuildOutputDir({ root, env: {}, platform: 'linux' })).toBe(join(root, '.output'))
  })
})

describe('resolveOutputDir', () => {
  it('显式目录存在时直接命中', () => {
    const explicit = join(root, 'dist')
    expect(
      resolveOutputDir({
        root,
        env: { NITRO_OUTPUT_DIR: 'dist' },
        platform: 'linux',
        exists: existsIn([explicit]),
      }),
    ).toBe(explicit)
  })

  it('显式目录缺少入口时返回 null，不静默回退', () => {
    expect(
      resolveOutputDir({
        root,
        env: { NITRO_OUTPUT_DIR: 'typo-output' },
        platform: 'linux',
        exists: existsIn([join(root, '.output')]),
      }),
    ).toBeNull()
  })

  it('BUILD_IN_PLACE 产物优先于项目 .output', () => {
    const buildDir = join(root, '.build', 'output')
    expect(
      resolveOutputDir({
        root,
        env: { BUILD_IN_PLACE: 'true' },
        platform: 'linux',
        exists: existsIn([buildDir, join(root, '.output')]),
      }),
    ).toBe(buildDir)
  })

  it('BUILD_IN_PLACE 产物缺失时回退项目 .output', () => {
    expect(
      resolveOutputDir({
        root,
        env: { BUILD_IN_PLACE: 'true' },
        platform: 'linux',
        exists: existsIn([join(root, '.output')]),
      }),
    ).toBe(join(root, '.output'))
  })

  it('Windows 本地回退临时目录产物', () => {
    const tempDir = join(os.tmpdir(), 'debate-timer-build', 'output')
    expect(
      resolveOutputDir({
        root,
        env: {},
        platform: 'win32',
        exists: existsIn([tempDir]),
      }),
    ).toBe(tempDir)
  })

  it('Windows 本地临时目录产物优先于残留 .output（与构建顺序一致）', () => {
    const tempDir = join(os.tmpdir(), 'debate-timer-build', 'output')
    expect(
      resolveOutputDir({
        root,
        env: {},
        platform: 'win32',
        exists: existsIn([tempDir, join(root, '.output')]),
      }),
    ).toBe(tempDir)
  })

  it('Linux 不回退临时目录', () => {
    const tempDir = join(os.tmpdir(), 'debate-timer-build', 'output')
    expect(
      resolveOutputDir({
        root,
        env: {},
        platform: 'linux',
        exists: existsIn([tempDir]),
      }),
    ).toBeNull()
  })
})

describe('resolveServerEntry', () => {
  it('返回输出目录下的 server/index.mjs', () => {
    expect(
      resolveServerEntry({
        root,
        env: {},
        platform: 'linux',
        exists: existsIn([join(root, '.output')]),
      }),
    ).toBe(join(root, '.output', 'server', 'index.mjs'))
  })

  it('目录未命中时返回 null', () => {
    expect(
      resolveServerEntry({
        root,
        env: {},
        platform: 'linux',
        exists: () => false,
      }),
    ).toBeNull()
  })
})
