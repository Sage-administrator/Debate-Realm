/**
 * 赛果页纯逻辑工具（Phase 5：从 result.vue 提纯，行为保持不变）
 *
 * 这里只放无副作用的函数与类型，便于单元测试；页面/组件只做展示与状态编排。
 */

export type ResultMatchStatus = 'finished' | 'in_progress' | 'pending' | (string & {})

export interface TournamentResultMatch {
  id: string
  round?: number | null
  orderNum?: number | null
  status?: ResultMatchStatus | null
  teamA?: string | null
  teamB?: string | null
  scoreA?: number | null
  scoreB?: number | null
  topic?: string | null
  winner?: string | null
  bestDebaterA?: string | null
  bestDebaterB?: string | null
}

export interface ResultMatchGroup<T extends TournamentResultMatch = TournamentResultMatch> {
  round: number
  matches: T[]
}

export interface ResultMatchStatusStats {
  total: number
  finished: number
  ongoing: number
  pending: number
}

export interface ResultStandingsTeam {
  id: string
  name: string
  groupLabel?: string | null
  played: number
  wins: number
  draws: number
  losses: number
  scoreDiff: number
  points: number
}

export interface ResultGroupStanding {
  group: string
  teams: ResultStandingsTeam[]
}

export interface ResultBestDebater {
  name: string
  count: number
}

export interface ResultJudgeRanking {
  name: string
  count: number
}

export interface ResultMatchStats {
  total: number
  finished: number
  ongoing: number
  pending: number
  progress: number
}

export interface ResultStandingsData {
  tournament?: { name?: string | null } | null
  matchStats?: ResultMatchStats | null
  standings?: ResultStandingsTeam[] | null
  groupStandings?: ResultGroupStanding[] | null
  bestDebaters?: ResultBestDebater[] | null
  judgeRankings?: ResultJudgeRanking[] | null
}

export type ScoreAudience = 'public' | 'loggedIn' | 'judges'

export interface SurveyFormSettings {
  title: string
  description: string
  submitText: string
  thankYouText: string
  align: string
  showNumber: boolean
}

/** FormDesigner 使用的扩展整卷设置（包含模板开关等可选字段） */
export interface FormDesignerSettings extends SurveyFormSettings {
  allowSubmit?: boolean
  showProgress?: boolean
  shuffleQuestions?: boolean
}

export interface ScoreQuestion {
  id?: string
  title?: string
  fieldKey?: string
  questionType?: string
  options?: unknown
  required?: boolean
  sortOrder?: number | null
  meta?: (Record<string, unknown> & { description?: string }) | null
}

export interface SurveyDesignerField {
  id?: string
  fieldName?: string
  fieldKey?: string
  fieldType?: string
  fieldOptions?: string | null
  required?: boolean
  sortOrder?: number
  appliesTo?: string
  placeholder?: string
  description?: string
  width?: string
  systemField?: boolean
  meta?: Record<string, unknown> | null
}

export interface SurveyQuestionPayload {
  fieldKey?: string
  title?: string
  questionType?: string
  options: string | null
  required: boolean
  sortOrder: number
  meta: Record<string, unknown> | null
  description: string
}

export interface ScoreScaleDistributionItem {
  value: number | string
  count: number
}

export interface ScoreScaleStat {
  fieldKey: string
  title: string
  avg: number
  max: number
  distribution: ScoreScaleDistributionItem[]
}

export interface ScoreMatchStat {
  matchId: string
  submissionCount: number
  scales: ScoreScaleStat[]
}

export interface ScoreStatsData {
  success?: boolean
  hasTemplate?: boolean
  submissionTotal?: number
  matches?: ScoreMatchStat[]
}

export interface ScoreTemplateSummary {
  id: string
  status?: string | null
  questionCount?: number
  submissionCount?: number
  settings?: { audience?: ScoreAudience } | null
}

export interface TournamentDetail {
  team?: { adminId?: string | null } | null
}

export const SCORE_AUDIENCE_LABELS: Record<ScoreAudience, string> = {
  public: '公开',
  loggedIn: '登录用户',
  judges: '评委',
}

/** 按状态与关键字筛选比赛（关键字匹配队名或辩题，大小写不敏感） */
export function filterResultMatches<T extends TournamentResultMatch>(
  matches: readonly T[],
  status: string,
  query: string,
): T[] {
  let result = [...matches]

  if (status !== 'all') {
    result = result.filter((m) => m.status === status)
  }

  const normalizedQuery = query.trim().toLowerCase()
  if (normalizedQuery) {
    result = result.filter(
      (m) =>
        (m.teamA && m.teamA.toLowerCase().includes(normalizedQuery)) ||
        (m.teamB && m.teamB.toLowerCase().includes(normalizedQuery)) ||
        (m.topic && m.topic.toLowerCase().includes(normalizedQuery)),
    )
  }

  return result
}

/** 按轮次分组，轮次升序，组内按场次号升序 */
export function groupResultMatchesByRound<T extends TournamentResultMatch>(
  matches: readonly T[],
): ResultMatchGroup<T>[] {
  const groups: Record<number, T[]> = {}

  for (const match of matches) {
    const round = match.round || 1
    if (!groups[round]) groups[round] = []
    groups[round].push(match)
  }

  return Object.keys(groups)
    .map(Number)
    .sort((a, b) => a - b)
    .map((round) => ({
      round,
      matches: (groups[round] || []).sort(
        (a, b) => Number(a.orderNum || 0) - Number(b.orderNum || 0),
      ),
    }))
}

/** 比赛状态计数（总数 / 已结束 / 进行中 / 待进行） */
export function computeResultMatchStatusStats(
  matches: readonly TournamentResultMatch[],
): ResultMatchStatusStats {
  const finished = matches.filter((m) => m.status === 'finished').length
  const ongoing = matches.filter((m) => m.status === 'in_progress').length
  const pending = matches.filter((m) => m.status === 'pending').length
  return { total: matches.length, finished, ongoing, pending }
}

/** 轮次名称：依据总轮数推断决赛/半决赛等 */
export function getResultRoundName(round: number, totalRounds: number): string {
  if (round === totalRounds) return '决赛'
  if (round === totalRounds - 1) return '半决赛'
  if (round === totalRounds - 2) return '四分之一决赛'
  if (round === totalRounds - 3) return '八分之一决赛'
  return `第 ${round} 轮`
}

/** 状态标签配色 */
export function getResultStatusColor(status: string): string {
  switch (status) {
    case 'finished':
      return 'bg-[var(--color-success-bg)] text-[var(--color-accent-success)]'
    case 'in_progress':
      return 'bg-[var(--color-warning-bg)] text-[var(--color-accent-warning)]'
    default:
      return 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)]'
  }
}

/** 状态文案 */
export function getResultStatusText(status: string): string {
  switch (status) {
    case 'finished':
      return '已结束'
    case 'in_progress':
      return '进行中'
    default:
      return '待进行'
  }
}

/** 胜方高亮样式；未完赛或非胜方返回弱化样式 */
export function getResultWinnerStyle(
  match: TournamentResultMatch,
  team: string | null | undefined,
): string {
  if (match.status !== 'finished') return ''
  const isWinner =
    (match.winner === 'teamA' && team === match.teamA) ||
    (match.winner === 'teamB' && team === match.teamB)
  return isWinner
    ? 'font-bold text-[var(--color-accent-primary)]'
    : 'text-[var(--color-text-muted)]'
}

/** 积分榜 CSV 内容（不含 BOM，保持既有导出格式） */
export function buildStandingsCsv(standings: readonly ResultStandingsTeam[]): string {
  const headers = ['排名', '队伍', '分组', '场次', '胜', '平', '负', '净胜分', '积分']
  const rows = standings.map((team, index) => [
    index + 1,
    team.name,
    team.groupLabel || '-',
    team.played,
    team.wins,
    team.draws,
    team.losses,
    team.scoreDiff,
    team.points,
  ])
  return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n')
}

export function buildStandingsCsvFilename(tournamentName?: string | null): string {
  return `${tournamentName || '赛事'}_积分榜.csv`
}

/** 每场比赛的评分数（来自 match-score-stats） */
export function getSubmissionCountByMatch(
  scoreStats: ScoreStatsData | null | undefined,
): Record<string, number> {
  const map: Record<string, number> = {}
  for (const match of scoreStats?.matches || []) {
    map[match.matchId] = match.submissionCount
  }
  return map
}

export function findResultMatch<T extends TournamentResultMatch>(
  matches: readonly T[],
  matchId: string,
): T | null {
  return matches.find((m) => m.id === matchId) || null
}

/** 进度百分比格式化 */
export function formatResultPercent(num: number): string {
  return `${num}%`
}

/** API 题目定义 → FormDesigner 字段 */
export function mapScoreQuestionsToFields(
  questions: readonly ScoreQuestion[] | null | undefined,
): SurveyDesignerField[] {
  return (questions || []).map((q) => ({
    id: q.id,
    fieldName: q.title,
    fieldKey: q.fieldKey,
    fieldType: q.questionType,
    fieldOptions:
      typeof q.options === 'string' ? q.options : q.options ? JSON.stringify(q.options) : null,
    required: q.required,
    sortOrder: q.sortOrder ?? 0,
    appliesTo: 'both',
    placeholder: '',
    description: q.meta?.description || '',
    width: 'full',
    systemField: false,
    meta: q.meta && typeof q.meta === 'object' ? q.meta : null,
  }))
}

/** FormDesigner 字段 → API 题目定义 */
export function mapDesignerFieldsToQuestions(
  fields: readonly SurveyDesignerField[],
): SurveyQuestionPayload[] {
  return fields.map((f, index) => ({
    fieldKey: f.fieldKey,
    title: f.fieldName,
    questionType: f.fieldType,
    options: f.fieldOptions || null,
    required: !!f.required,
    sortOrder: index,
    meta: f.meta || null,
    description: f.description || '',
  }))
}
