/**
 * 赛程页纯逻辑（Phase 5：从 schedule.vue 提纯，行为保持不变）
 *
 * 只包含分组、视图模式、赛程估算、CSV 导出/解析、赛制展示等无副作用函数。
 */

export interface ScheduleMatch {
  id: string
  round?: string | number | null
  orderNum?: number | null
  teamA?: string | null
  teamB?: string | null
  scoreA?: number | null
  scoreB?: number | null
  winner?: string | null
  status?: string | null
  scheduledAt?: string | null
  deletedAt?: string | null
  version?: number
  topic?: string | null
  affirmativeSide?: string | null
  bestDebaterA?: string | null
  bestDebaterB?: string | null
  judge?: string | null
}

export interface ScheduleFormatOption {
  value:
    | 'single_elimination'
    | 'double_elimination'
    | 'round_robin'
    | 'page_playoff'
    | 'swiss'
    | 'group_knockout'
  name: string
  icon: string
  desc: string
  minTeams: number
  recommend: string
}

export const TOURNAMENT_FORMATS: ScheduleFormatOption[] = [
  {
    value: 'single_elimination',
    name: '单败淘汰赛',
    icon: 'i-lucide-trophy',
    desc: '胜者晋级，败者淘汰，经典对阵树结构',
    minTeams: 2,
    recommend: '8/16 支队伍（2 的幂）',
  },
  {
    value: 'double_elimination',
    name: '双败淘汰赛',
    icon: 'i-lucide-swords',
    desc: '胜者组 + 败者组，队伍需失败两次才被淘汰',
    minTeams: 4,
    recommend: '8/16 支队伍',
  },
  {
    value: 'round_robin',
    name: '循环赛',
    icon: 'i-lucide-repeat',
    desc: '每队与其他所有队伍各赛一场，按积分排名',
    minTeams: 3,
    recommend: '4-12 支队伍',
  },
  {
    value: 'page_playoff',
    name: '佩寄制',
    icon: 'i-lucide-git-merge',
    desc: '4 队 5 场：R1→R2/R3→R4，双败机制的简化版',
    minTeams: 4,
    recommend: '恰好 4 支队伍',
  },
  {
    value: 'swiss',
    name: '瑞士制',
    icon: 'i-lucide-shuffle',
    desc: '每轮按积分配对，强弱渐分，无需淘汰',
    minTeams: 4,
    recommend: '6-20 支队伍',
  },
  {
    value: 'group_knockout',
    name: '小组+淘汰赛',
    icon: 'i-lucide-users',
    desc: '先分组循环赛，每组前 N 名进入单败淘汰赛',
    minTeams: 4,
    recommend: '8-32 支队伍',
  },
]

/** 统一提取名称列表（兼容字符串数组和对象数组）。 */
export function extractNameList(arr: unknown[] | null | undefined): string[] {
  if (!Array.isArray(arr) || arr.length === 0) return []
  if (typeof arr[0] === 'string') return arr as string[]
  const first = arr[0] as { name?: unknown } | null | undefined
  if (first?.name) {
    return arr.map((item) => String((item as { name?: unknown }).name ?? ''))
  }
  return []
}

/** 按轮次分组：轮次字典序升序，组内按场次号升序。 */
export function groupScheduleMatchesByRound(
  matches: readonly ScheduleMatch[],
): Array<[string, ScheduleMatch[]]> {
  const map = new Map<string, ScheduleMatch[]>()
  const sorted = [...matches].sort((a, b) => {
    if (a.round !== b.round) return String(a.round).localeCompare(String(b.round))
    return (a.orderNum || 0) - (b.orderNum || 0)
  })
  for (const match of sorted) {
    const roundKey = String(match.round)
    if (!map.has(roundKey)) map.set(roundKey, [])
    map.get(roundKey)!.push(match)
  }
  return Array.from(map.entries())
}

/** 根据赛制决定默认视图：淘汰类 → 对阵图，其余 → 列表。 */
export function getScheduleViewMode(format: string | null | undefined): 'bracket' | 'list' {
  const normalized = format?.toLowerCase() || ''
  if (
    normalized.includes('knockout') ||
    normalized.includes('elimination') ||
    normalized.includes('single') ||
    normalized.includes('double')
  ) {
    return 'bracket'
  }
  return 'list'
}

/**
 * 给 BracketView 用的数据：round 转 number，并在小组+淘汰赛下只保留淘汰赛部分。
 */
export function toBracketMatches(
  matches: readonly ScheduleMatch[],
  format: string | null | undefined,
): Array<ScheduleMatch & { round: number }> {
  const normalized = format?.toLowerCase() || ''
  return matches
    .filter((match) => {
      if (normalized.includes('group') && normalized.includes('knockout')) {
        const roundStr = String(match.round)
        const isGroupMatch = /^[A-H]组/.test(roundStr) || roundStr.includes('小组')
        if (isGroupMatch) return false
        return roundStr.includes('淘汰赛') || /^\d+$/.test(roundStr)
      }
      return true
    })
    .map((match) => {
      const roundStr = String(match.round)
      const digitMatch = roundStr.match(/\d+/)
      const roundNum = digitMatch ? parseInt(digitMatch[0]!) : 1
      return { ...match, round: roundNum }
    })
}

/** 预估比赛数（用于生成弹窗预览）。 */
export function estimateScheduleMatches(
  format: string,
  teamCount: number,
  groupSize = 4,
  promotePerGroup = 2,
): string {
  if (teamCount < 2) return '0'
  switch (format) {
    case 'single_elimination': {
      const bracketSize = 1 << Math.ceil(Math.log2(teamCount))
      return `${bracketSize - 1} 场`
    }
    case 'double_elimination':
      return `${Math.max(0, (teamCount - 1) * 2)} 场（胜者 + 败者组）`
    case 'round_robin': {
      const matches = Math.floor((teamCount * (teamCount - 1)) / 2)
      return `${matches} 场（单循环） / ${matches * 2} 场（双循环）`
    }
    case 'page_playoff':
      return '5 场（R1 ×2, R2, R3, R4 决赛）'
    case 'swiss': {
      const total = Math.ceil(Math.log2(teamCount))
      return `${total} 轮，每 ${Math.floor(teamCount / 2)} 场`
    }
    case 'group_knockout': {
      const groups = Math.ceil(teamCount / groupSize)
      const groupMatches = groups * Math.floor((groupSize * (groupSize - 1)) / 2)
      const knockoutTeams = Math.max(2, groups * promotePerGroup)
      const knockoutMatches = knockoutTeams - 1
      return `${groupMatches} 场（小组赛） + ${knockoutMatches} 场（淘汰赛）`
    }
    default:
      return '0'
  }
}

/** 赛制展示文案（页面头部）。 */
export function getScheduleFormatDisplay(
  format: string | null | undefined,
  matchCount: number,
): { text: string; style: string } {
  if (!format) {
    if (matchCount > 0)
      return { text: '自定义赛制（手动添加）', style: 'text-amber-600 font-medium' }
    return { text: '未设置赛制（点击"自动生成赛程"选择）', style: 'text-amber-600 font-medium' }
  }
  const matched = TOURNAMENT_FORMATS.find((item) => item.value === format)
  if (matched) return { text: matched.name, style: 'text-primary font-medium' }
  return { text: format, style: 'text-primary font-medium' }
}

/** 比赛状态文案。 */
export function getScheduleMatchStatusLabel(status: string | null | undefined): string {
  if (status === 'finished') return '已完赛'
  if (status === 'running') return '进行中'
  return '待开始'
}

/** 比赛状态标签配色（保持原 class 字符串）。 */
export function getScheduleMatchStatusClass(status: string | null | undefined): string {
  if (status === 'finished') return 'bg-green-500/15 text-green-600 dark:text-green-400'
  if (status === 'running') return 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
  return 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)]'
}

export interface ScheduleCsvResult {
  content: string
  fileName: string
  count: number
}

/**
 * 导出赛程 CSV（BOM + 转义），保持原表头/列顺序。
 * 传入 date 便于测试；默认取当前日期。
 */
export function buildScheduleCsv(
  matches: readonly ScheduleMatch[],
  tournamentName: string | null | undefined,
  date = new Date(),
): ScheduleCsvResult {
  const header = ['轮次', '场次', '队伍A', '队伍B', '比分A', '比分B', '胜者', '状态', '开始时间']
  const statusMap: Record<string, string> = {
    pending: '未开始',
    finished: '已完赛',
    canceled: '已取消',
  }
  const rows = [...matches]
    .sort((a, b) => {
      if (String(a.round) !== String(b.round)) return String(a.round).localeCompare(String(b.round))
      return (a.orderNum || 0) - (b.orderNum || 0)
    })
    .map((match) => [
      String(match.round ?? ''),
      String(match.orderNum ?? ''),
      match.teamA ?? '',
      match.teamB ?? '',
      match.scoreA ?? '',
      match.scoreB ?? '',
      match.winner ?? '',
      statusMap[match.status as string] ?? match.status ?? '',
      match.scheduledAt ?? '',
    ])

  const escape = (value: unknown) => {
    const text = String(value ?? '')
    if (text.includes(',') || text.includes('"') || text.includes('\n')) {
      return '"' + text.replace(/"/g, '""') + '"'
    }
    return text
  }
  const csvLines = [header.map(escape).join(','), ...rows.map((row) => row.map(escape).join(','))]
  const safeName = (tournamentName || '赛程').replace(/[\\/:*?"<>|]/g, '_')
  return {
    content: '\uFEFF' + csvLines.join('\n'),
    fileName: `${safeName}_${date.toISOString().slice(0, 10)}.csv`,
    count: matches.length,
  }
}

/** 简单 CSV 行解析：支持逗号分隔、引号包裹、引号内逗号。 */
export function parseCsvLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false
  for (let index = 0; index < line.length; index++) {
    const char = line[index]
    if (char === '"') {
      if (inQuotes && line[index + 1] === '"') {
        current += '"'
        index++
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current)
      current = ''
    } else {
      current += char
    }
  }
  result.push(current)
  return result
}

export interface TopicPoolEntry {
  pro: string
  con: string
}

export interface ScheduleTopicCsvParseResult {
  rows: TopicPoolEntry[]
  skipped: number
  isEmpty: boolean
}

/** 解析抽签辩题库 CSV：自动跳过标题行，跳过空行/缺列行。 */
export function parseTopicPoolCsv(text: string): ScheduleTopicCsvParseResult {
  const lines = text.split(/\r?\n/).filter((line) => line.trim())
  if (lines.length === 0) return { rows: [], skipped: 0, isEmpty: true }

  let startIndex = 0
  const firstLine = lines[0]!.toLowerCase()
  if (
    firstLine.includes('正方') ||
    firstLine.includes('pro') ||
    firstLine.includes('affirmative') ||
    firstLine.includes('正方辩题')
  ) {
    startIndex = 1
  }

  const rows: TopicPoolEntry[] = []
  let skipped = 0
  for (let index = startIndex; index < lines.length; index++) {
    const parts = parseCsvLine(lines[index]!)
    if (parts.length < 2) continue
    const pro = parts[0]!.trim()
    const con = parts[1]!.trim()
    if (!pro || !con) {
      skipped++
      continue
    }
    rows.push({ pro, con })
  }
  return { rows, skipped, isEmpty: false }
}

/** 解析赛事上已保存的辩题库（兼容旧字符串数组格式）。 */
export function parseTopicPool(topicPool: unknown): TopicPoolEntry[] {
  if (!topicPool) return []
  try {
    const parsed = typeof topicPool === 'string' ? JSON.parse(topicPool) : topicPool
    if (!Array.isArray(parsed)) return []
    if (parsed.length > 0 && typeof parsed[0] === 'string') {
      return parsed.map((item: string) => ({ pro: item, con: item }))
    }
    return parsed as TopicPoolEntry[]
  } catch {
    return []
  }
}

/** 读取 API 错误的 data.statusMessage（可选择回退到 message）。 */
export function resolveScheduleErrorMessage(
  error: unknown,
  fallback: string,
  includeMessage = false,
): string {
  const candidate =
    typeof error === 'object' && error !== null ? (error as Record<string, unknown>) : {}
  const data =
    typeof candidate.data === 'object' && candidate.data !== null
      ? (candidate.data as Record<string, unknown>)
      : {}
  const statusMessage = data.statusMessage
  if (typeof statusMessage === 'string' && statusMessage) return statusMessage
  if (includeMessage && typeof candidate.message === 'string' && candidate.message) {
    return candidate.message
  }
  return fallback
}
