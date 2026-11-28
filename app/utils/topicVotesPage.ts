/**
 * 辩题投票页纯逻辑（Phase 5：从 topic-votes.vue 提纯，行为保持不变）
 *
 * 仅放无副作用的类型、常量与函数，便于单元测试；页面只做状态编排与展示。
 */

export interface TopicVoteTopic {
  text?: string | null
  affirmative?: string | null
  negative?: string | null
  sourceTopicId?: string | null
  category?: string | null
}

export interface TopicVoteItem {
  id: string
  title: string
  description?: string | null
  topics: TopicVoteTopic[]
  matchId?: string | null
  allowedVoters?: string | null
  multipleChoice?: boolean
  deadline?: string | null
  showResults?: boolean
  status?: string | null
  totalVotes?: number
}

export interface DebateTopicItem {
  id: string
  affirmative?: string | null
  negative?: string | null
  category?: string | null
  note?: string | null
}

export interface TopicVoteStatsResult {
  index: number
  topic: string
  count: number
  percent: number
  byType: Record<string, number>
}

export interface TopicVoteStatsVoter {
  id: string
  voterType: string
  voterName?: string | null
  topicIndices: number[]
  createdAt: string
}

export interface TopicVoteStatsData {
  title: string
  totalVotes: number
  topics: unknown[]
  results: TopicVoteStatsResult[]
  byType: Record<string, number>
  voters?: TopicVoteStatsVoter[]
}

export interface TopicVoteSummary {
  total: number
  open: number
  closed: number
  draft: number
  totalVotes: number
}

export interface TopicImportRow {
  affirmative: string
  negative: string
  category?: string
  note?: string
}

export interface TopicCsvParseResult {
  rows: TopicImportRow[]
  invalid: number
  totalRows: number
}

export interface TopicImportResult {
  created: number
  skipped: number
  total: number
}

export const DEFAULT_ALLOWED_VOTERS = ['debater', 'judge', 'admin', 'public'] as const

export type TopicVoteStatusColor = 'warning' | 'success' | 'neutral'

export const TOPIC_VOTE_STATUS_META: Record<
  string,
  { label: string; color: TopicVoteStatusColor }
> = {
  draft: { label: '草稿', color: 'neutral' },
  open: { label: '进行中', color: 'success' },
  closed: { label: '已关闭', color: 'warning' },
}

export const TOPIC_VOTER_TYPE_LABELS: Record<string, string> = {
  debater: '辩手',
  judge: '评委',
  admin: '管理员',
  public: '公开',
}

export const TOPIC_VOTER_TYPE_OPTIONS: Array<{ label: string; value: string }> = [
  { label: '参赛辩手', value: 'debater' },
  { label: '评委', value: 'judge' },
  { label: '团队管理员', value: 'admin' },
  { label: '公开投票', value: 'public' },
]

/**
 * 客户端展示文本：优先“正方 / 反方”组合，否则回退到 text。
 */
export function displayTopic(topic: TopicVoteTopic | string | null | undefined): string {
  if (typeof topic === 'string') return topic
  if (!topic) return ''
  const affirmative = (topic.affirmative || '').toString().trim()
  const negative = (topic.negative || '').toString().trim()
  if (affirmative && negative) return `正方：${affirmative} ｜ 反方：${negative}`
  if (affirmative) return `正方：${affirmative}`
  if (negative) return `反方：${negative}`
  return (topic.text || '').toString().trim()
}

/** 解析数据库中以 JSON 字符串存储的投票者类型；异常时回退到全部类型。 */
export function parseVoterTypes(allowedVoters: string | null | undefined): string[] {
  if (!allowedVoters) return [...DEFAULT_ALLOWED_VOTERS]
  try {
    const parsed = JSON.parse(allowedVoters)
    return Array.isArray(parsed) ? parsed : [...DEFAULT_ALLOWED_VOTERS]
  } catch {
    return [...DEFAULT_ALLOWED_VOTERS]
  }
}

/** 截止时间转 datetime-local 需要的 `YYYY-MM-DDTHH:mm`；无值返回空串。 */
export function formatDeadlineForEditor(deadline: string | null | undefined): string {
  return deadline ? new Date(deadline).toISOString().slice(0, 16) : ''
}

/** 中文日期展示（24 小时制）。 */
export function formatVoteDate(deadline: string | null | undefined): string {
  if (!deadline) return '未设置'
  return new Date(deadline).toLocaleString('zh-CN', { hour12: false })
}

/** 公开投票链接；origin 为空时返回站内路径。 */
export function buildVoteLink(
  tournamentId: string,
  voteId: string,
  origin?: string | null,
): string {
  const path = `/tournaments/${tournamentId}/topic-vote?vote=${voteId}`
  return origin ? `${origin}${path}` : path
}

/** 问卷汇总：按状态计数并累加票数。 */
export function summarizeVotes(votes: readonly TopicVoteItem[]): TopicVoteSummary {
  let open = 0
  let closed = 0
  let draft = 0
  let totalVotes = 0
  for (const vote of votes) {
    if (vote.status === 'open') open++
    else if (vote.status === 'closed') closed++
    else if (vote.status === 'draft') draft++
    totalVotes += vote.totalVotes || 0
  }
  return { total: votes.length, open, closed, draft, totalVotes }
}

/** 判断候选辩题是否已在列表中（来源 ID / 正反方组合 / 展示文本任一相同即重复）。 */
export function isDuplicateTopic(
  existing: readonly TopicVoteTopic[],
  candidate: TopicVoteTopic,
): boolean {
  const sourceId = candidate.sourceTopicId
  const affirmative = (candidate.affirmative || '').toString().trim().toLowerCase()
  const negative = (candidate.negative || '').toString().trim().toLowerCase()
  const text = candidate.text || ''
  return existing.some((topic) => {
    if (sourceId && topic.sourceTopicId && topic.sourceTopicId === sourceId) return true
    if (
      affirmative &&
      negative &&
      (topic.affirmative || '').toString().trim().toLowerCase() === affirmative &&
      (topic.negative || '').toString().trim().toLowerCase() === negative
    ) {
      return true
    }
    if (text && topic.text && topic.text === text) return true
    return false
  })
}

/** 把辩题库条目转成投票候选项。 */
export function topicFromLibrary(
  item: DebateTopicItem & { sourceTopicId?: string | null },
): TopicVoteTopic {
  return {
    text: '',
    affirmative: (item.affirmative || '').toString().trim() || null,
    negative: (item.negative || '').toString().trim() || null,
    sourceTopicId: item.id || item.sourceTopicId || null,
    category: item.category || null,
  }
}

/** 把问卷 topics 回填到编辑表单。 */
export function mapVoteTopicsToFormTopics(
  topics: readonly TopicVoteTopic[] | null | undefined,
): TopicVoteTopic[] {
  if (!topics || topics.length === 0) return [{ text: '' }]
  return topics.map((topic) => ({
    text: (topic?.text || '').toString(),
    affirmative: (topic?.affirmative || '').toString() || null,
    negative: (topic?.negative || '').toString() || null,
    sourceTopicId: topic?.sourceTopicId || null,
    category: topic?.category || null,
  }))
}

/**
 * 保存前归一化候选辩题：去空项、去重（按展示文本），保持原顺序。
 */
export function normalizeVoteTopics(
  topics: readonly TopicVoteTopic[] | null | undefined,
): TopicVoteTopic[] {
  const items = (topics || [])
    .map((topic) => ({
      text: (topic?.text || '').toString().trim(),
      affirmative: (topic?.affirmative || '').toString().trim() || null,
      negative: (topic?.negative || '').toString().trim() || null,
      sourceTopicId: topic?.sourceTopicId || null,
      category: topic?.category || null,
    }))
    .filter((topic) => topic.text || (topic.affirmative && topic.negative))

  const seen = new Set<string>()
  const unique: TopicVoteTopic[] = []
  for (const topic of items) {
    const key = displayTopic(topic)
    if (!key || seen.has(key)) continue
    seen.add(key)
    unique.push(topic)
  }
  return unique
}

/**
 * 最小 CSV 解析（支持引号包裹、字段内逗号 / 换行、\r\n 与 \n）。
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  let index = 0
  const length = text.length
  while (index < length) {
    const char = text[index]
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"'
          index += 2
          continue
        }
        inQuotes = false
        index++
        continue
      }
      field += char
      index++
      continue
    }
    if (char === '"') {
      inQuotes = true
      index++
      continue
    }
    if (char === ',') {
      row.push(field)
      field = ''
      index++
      continue
    }
    if (char === '\r') {
      index++
      continue
    }
    if (char === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
      index++
      continue
    }
    field += char
    index++
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((cell) => (cell || '').trim() !== ''))
}

/** 解析辩题库 CSV 文本：自动去 BOM，按表头定位正方/反方/分类/备注。 */
export function parseTopicCsvImport(text: string): TopicCsvParseResult {
  let content = text
  if (content.charCodeAt(0) === 0xfeff) content = content.slice(1)
  const rows = parseCsv(content)
  if (rows.length < 2) return { rows: [], invalid: 0, totalRows: rows.length }

  const header = rows[0]!.map((cell) => cell.trim())
  const affirmativeIndex = header.findIndex((cell) => cell.includes('正方'))
  const negativeIndex = header.findIndex((cell) => cell.includes('反方'))
  const categoryIndex = header.findIndex((cell) => cell.includes('分类'))
  const noteIndex = header.findIndex((cell) => cell.includes('备注'))

  const parsed: TopicImportRow[] = []
  let invalid = 0
  for (let rowIndex = 1; rowIndex < rows.length; rowIndex++) {
    const cells = rows[rowIndex]!
    const affirmative =
      (affirmativeIndex >= 0 ? cells[affirmativeIndex] : '')?.toString().trim() || ''
    const negative = (negativeIndex >= 0 ? cells[negativeIndex] : '')?.toString().trim() || ''
    if (!affirmative || !negative) {
      invalid++
      continue
    }
    parsed.push({
      affirmative,
      negative,
      category: (categoryIndex >= 0 ? cells[categoryIndex] : '')?.toString().trim() || undefined,
      note: (noteIndex >= 0 ? cells[noteIndex] : '')?.toString().trim() || undefined,
    })
  }
  return { rows: parsed, invalid, totalRows: rows.length }
}

/** 辩题库 CSV 导入模板（带 UTF-8 BOM，便于 Excel 打开中文）。 */
export function buildTopicCsvTemplate(): string {
  const header = '正方立场,反方立场,分类标签,备注\n'
  const example =
    '人工智能利大于弊,人工智能弊大于利,政策辩,可引用最新数据\n' +
    '网络匿名利大于弊,网络匿名弊大于利,价值辩,\n'
  return `\uFEFF${header}${example}`
}

/** 读取 API 错误中的 `data.statusMessage`，保持页面原有提示优先级。 */
export function resolveTopicVoteErrorMessage(error: unknown, fallback: string): string {
  const candidate =
    typeof error === 'object' && error !== null ? (error as Record<string, unknown>) : {}
  const data =
    typeof candidate.data === 'object' && candidate.data !== null
      ? (candidate.data as Record<string, unknown>)
      : {}
  const statusMessage = data.statusMessage
  return typeof statusMessage === 'string' && statusMessage ? statusMessage : fallback
}
