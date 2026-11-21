export interface OutputResolverOptions {
  /** 项目根目录，默认 process.cwd() */
  root?: string
  /** 环境变量表，默认 process.env */
  env?: Record<string, string | undefined>
  /** 平台标识，默认 process.platform */
  platform?: NodeJS.Platform
  /** 存在性判断，默认 fs.existsSync（仅供测试注入） */
  exists?: (path: string) => boolean
}

export const ENTRY_RELATIVE_PATH: string

export function resolveBuildOutputDir(options?: OutputResolverOptions): string

export function resolveOutputDir(options?: OutputResolverOptions): string | null

export function resolveServerEntry(options?: OutputResolverOptions): string | null
