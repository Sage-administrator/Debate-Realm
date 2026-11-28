/**
 * Bot 管理页纯逻辑（Phase 5：从 bot/index.vue 提纯，行为保持不变）
 *
 * 仅放无副作用的类型、常量与函数，便于单元测试；页面只做状态编排与展示。
 */

export interface BotGuild {
  id: string
  name: string
  ownerId?: string
  joinedAt?: string
}

export interface BotSubChannel {
  id: string
  name: string
  type?: number
  parentId?: string
}

export type BotChannelSelectItem =
  { type: 'label'; label: string } | { label: string; value: string }

export type BotChannelSelectGroups = BotChannelSelectItem[][]

export interface BotPermissionLog {
  id: string
  action: string
  targetType: string
  targetName: string
  operator: string
  detail: string
  createdAt: string
}

export interface BotArenaSummary {
  id: string
  name: string
  matchFormat: string
  status: string
  channelId?: string
  guildId?: string
  originalChannelName?: string | null
  roleCount: number
  totalClaims: number
  createdAt: string
}

export interface BotArenaClaim {
  id: string
  userId: string
  username: string
}

export interface BotArenaRole {
  id: string
  label: string
  side: string
  maxClaims: number
  isFull: boolean
  claims: BotArenaClaim[]
}

export interface BotArenaDetail {
  id: string
  name: string
  matchFormat: string
  status: string
  channelId?: string
  guildId?: string
  originalChannelName?: string | null
  roles: BotArenaRole[]
}

/** 可接收 Bot 文本消息的子频道类型（0=文字子频道，2=可发消息子频道） */
export const MESSAGEABLE_CHANNEL_TYPES = new Set<number>([0, 2])

/** 论坛（帖子）子频道类型 */
export const FORUM_CHANNEL_TYPE = 10007

export const BOT_CONNECTION_LABELS: Record<string, string> = {
  connected: '已连接',
  connecting: '连接中',
  disconnected: '已断开',
  error: '连接异常',
  not_configured: '未配置',
}

export type BotConnectionColor = 'success' | 'info' | 'error' | 'neutral'

export const BOT_CONNECTION_COLORS: Record<string, BotConnectionColor> = {
  connected: 'success',
  connecting: 'info',
  disconnected: 'neutral',
  error: 'error',
  not_configured: 'neutral',
}

export const BOT_STATUS_DOT_CLASSES: Record<string, string> = {
  connected: 'bg-green-500',
  connecting: 'bg-blue-500 animate-pulse',
  disconnected: 'bg-gray-400',
  error: 'bg-red-500',
  not_configured: 'bg-gray-300',
}

export const BOT_ACTION_LABELS: Record<string, string> = {
  ROUND_SWITCH_ALLOW: '允许发言',
  ROUND_SWITCH_DENY: '禁止发言',
  AUDIENCE_SPEAK_GRANT: '授权发言',
  AUDIENCE_SPEAK_REVOKE: '撤销发言',
  RESET_ALL: '重置权限',
}

export const BOT_SIDE_LABELS: Record<string, string> = {
  affirmative: '正方',
  negative: '反方',
  judge: '评委',
  audience: '观众',
}

export function getBotConnectionLabel(status: string): string {
  return BOT_CONNECTION_LABELS[status] || '未知'
}

export function getBotConnectionColor(status: string): BotConnectionColor {
  return BOT_CONNECTION_COLORS[status] || 'neutral'
}

export function getBotStatusDotClass(status: string): string {
  return BOT_STATUS_DOT_CLASSES[status] || 'bg-gray-300'
}

/** 已连接时长格式化：不足 1 分钟只显示秒，不足 1 小时显示分秒 */
export function formatBotDuration(seconds: number): string {
  if (seconds < 0) return '-'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}时${m}分${s}秒`
  if (m > 0) return `${m}分${s}秒`
  return `${s}秒`
}

/**
 * 按 parentId 将频道列表分组，仅保留满足条件的叶子频道。
 * 被其他频道引用为 parentId 的频道视为分组父级，不作为发送目标。
 */
function buildChannelGroups(
  all: readonly BotSubChannel[],
  isLeaf: (channel: BotSubChannel) => boolean,
): BotChannelSelectGroups {
  const parentIds = new Set(
    all.filter((c) => c.parentId && c.parentId !== '0').map((c) => c.parentId as string),
  )
  const leaves = all.filter((c) => isLeaf(c) && !parentIds.has(c.id))
  if (leaves.length === 0) return []

  const groupsMap = new Map<string, BotSubChannel[]>()
  const topLevel: BotSubChannel[] = []
  for (const channel of leaves) {
    const parentId = channel.parentId && channel.parentId !== '0' ? channel.parentId : ''
    if (parentId && parentIds.has(parentId)) {
      if (!groupsMap.has(parentId)) groupsMap.set(parentId, [])
      groupsMap.get(parentId)!.push(channel)
    } else {
      topLevel.push(channel)
    }
  }

  const result: BotChannelSelectGroups = []
  for (const [parentId, children] of groupsMap) {
    const parent = all.find((c) => c.id === parentId)
    result.push([
      { type: 'label', label: parent?.name || '分组' },
      ...children.map((c) => ({ label: c.name, value: c.id })),
    ])
  }
  if (topLevel.length) {
    result.push(topLevel.map((c) => ({ label: c.name, value: c.id })))
  }
  return result
}

/** 可发消息子频道分组（USelect 的分组 items） */
export function buildSubChannelGroups(channels: readonly BotSubChannel[]): BotChannelSelectGroups {
  return buildChannelGroups(channels, (c) => MESSAGEABLE_CHANNEL_TYPES.has(c.type ?? -1))
}

/** 论坛子频道分组（USelect 的分组 items） */
export function buildForumChannelGroups(
  channels: readonly BotSubChannel[],
): BotChannelSelectGroups {
  return buildChannelGroups(channels, (c) => c.type === FORUM_CHANNEL_TYPE)
}

export type BotErrorField = 'statusMessage' | 'message' | 'dataMessage'

/**
 * 读取 $fetch / WebSocket 错误的可展示文案。
 * 不同操作的历史提示优先级不同，通过 order 保持原行为。
 */
export function resolveBotErrorMessage(
  error: unknown,
  fallback: string,
  order: readonly BotErrorField[] = ['statusMessage'],
): string {
  const candidate =
    typeof error === 'object' && error !== null ? (error as Record<string, unknown>) : {}
  const data =
    typeof candidate.data === 'object' && candidate.data !== null
      ? (candidate.data as Record<string, unknown>)
      : {}
  const values: Record<BotErrorField, unknown> = {
    statusMessage: candidate.statusMessage,
    message: candidate.message,
    dataMessage: data.message,
  }
  for (const field of order) {
    const value = values[field]
    if (typeof value === 'string' && value) return value
  }
  return fallback
}
