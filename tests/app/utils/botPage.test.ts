import { describe, it, expect } from 'vitest'
import {
  buildSubChannelGroups,
  buildForumChannelGroups,
  getBotConnectionLabel,
  getBotConnectionColor,
  getBotStatusDotClass,
  formatBotDuration,
  resolveBotErrorMessage,
  BOT_ACTION_LABELS,
  BOT_SIDE_LABELS,
  MESSAGEABLE_CHANNEL_TYPES,
  FORUM_CHANNEL_TYPE,
  type BotSubChannel,
} from '../../../app/utils/botPage'

function channel(overrides: Partial<BotSubChannel>): BotSubChannel {
  return { id: 'c1', name: '频道', ...overrides }
}

describe('buildSubChannelGroups', () => {
  it('returns empty groups when there are no channels', () => {
    expect(buildSubChannelGroups([])).toEqual([])
  })

  it('keeps messageable top-level channels in one unlabeled group', () => {
    expect(
      buildSubChannelGroups([
        channel({ id: 'text', name: '文字', type: 0 }),
        channel({ id: 'news', name: '公告', type: 2 }),
      ]),
    ).toEqual([
      [
        { label: '文字', value: 'text' },
        { label: '公告', value: 'news' },
      ],
    ])
  })

  it('drops non-messageable types (4, 10007, undefined)', () => {
    expect(
      buildSubChannelGroups([
        channel({ id: 'group', name: '分组', type: 4 }),
        channel({ id: 'forum', name: '论坛', type: 10007 }),
        channel({ id: 'unknown', name: '未知' }),
      ]),
    ).toEqual([])
  })

  it('groups children under their parent and puts the label first', () => {
    const groups = buildSubChannelGroups([
      channel({ id: 'parent', name: '语音分组', type: 4 }),
      channel({ id: 'child-2', name: '子频道 B', type: 0, parentId: 'parent' }),
      channel({ id: 'child-1', name: '子频道 A', type: 2, parentId: 'parent' }),
    ])
    expect(groups).toEqual([
      [
        { type: 'label', label: '语音分组' },
        { label: '子频道 B', value: 'child-2' },
        { label: '子频道 A', value: 'child-1' },
      ],
    ])
  })

  it('excludes parent channels even when their own type is messageable', () => {
    const groups = buildSubChannelGroups([
      channel({ id: 'parent', name: '父级', type: 2 }),
      channel({ id: 'child', name: '子级', type: 0, parentId: 'parent' }),
    ])
    expect(groups).toEqual([
      [
        { type: 'label', label: '父级' },
        { label: '子级', value: 'child' },
      ],
    ])
  })

  it('treats parentId "0" as top level', () => {
    expect(
      buildSubChannelGroups([channel({ id: 'root', name: '根频道', type: 0, parentId: '0' })]),
    ).toEqual([[{ label: '根频道', value: 'root' }]])
  })

  it('falls back to 分组 when the parent channel is missing', () => {
    const groups = buildSubChannelGroups([
      channel({ id: 'child', name: '子级', type: 0, parentId: 'missing-parent' }),
    ])
    // parentIds 来自实际 parentId，因此仍会被识别为分组，只是找不到父级名称
    expect(groups).toEqual([
      [
        { type: 'label', label: '分组' },
        { label: '子级', value: 'child' },
      ],
    ])
  })
})

describe('buildForumChannelGroups', () => {
  it('keeps only type 10007 channels', () => {
    expect(
      buildForumChannelGroups([
        channel({ id: 'forum', name: '论坛', type: FORUM_CHANNEL_TYPE }),
        channel({ id: 'text', name: '文字', type: 0 }),
      ]),
    ).toEqual([[{ label: '论坛', value: 'forum' }]])
  })

  it('groups forum children under their parent', () => {
    const groups = buildForumChannelGroups([
      channel({ id: 'parent', name: '帖子分组', type: 4 }),
      channel({ id: 'forum-a', name: '论坛 A', type: 10007, parentId: 'parent' }),
      channel({ id: 'forum-b', name: '论坛 B', type: 10007, parentId: 'parent' }),
    ])
    expect(groups).toEqual([
      [
        { type: 'label', label: '帖子分组' },
        { label: '论坛 A', value: 'forum-a' },
        { label: '论坛 B', value: 'forum-b' },
      ],
    ])
  })

  it('returns empty when no forum channels exist', () => {
    expect(buildForumChannelGroups([channel({ id: 'text', name: '文字', type: 0 })])).toEqual([])
  })
})

describe('connection status helpers', () => {
  it('maps all known connection statuses', () => {
    expect(getBotConnectionLabel('connected')).toBe('已连接')
    expect(getBotConnectionLabel('connecting')).toBe('连接中')
    expect(getBotConnectionLabel('disconnected')).toBe('已断开')
    expect(getBotConnectionLabel('error')).toBe('连接异常')
    expect(getBotConnectionLabel('not_configured')).toBe('未配置')
  })

  it('falls back for unknown statuses', () => {
    expect(getBotConnectionLabel('unknown')).toBe('未知')
    expect(getBotConnectionColor('unknown')).toBe('neutral')
    expect(getBotStatusDotClass('unknown')).toBe('bg-gray-300')
  })

  it('maps colors and dot classes', () => {
    expect(getBotConnectionColor('connected')).toBe('success')
    expect(getBotConnectionColor('connecting')).toBe('info')
    expect(getBotConnectionColor('error')).toBe('error')
    expect(getBotStatusDotClass('connected')).toBe('bg-green-500')
    expect(getBotStatusDotClass('connecting')).toContain('animate-pulse')
    expect(getBotStatusDotClass('error')).toBe('bg-red-500')
  })
})

describe('formatBotDuration', () => {
  it('returns dash for negative durations', () => {
    expect(formatBotDuration(-1)).toBe('-')
    expect(formatBotDuration(-100)).toBe('-')
  })

  it('formats seconds, minutes and hours', () => {
    expect(formatBotDuration(0)).toBe('0秒')
    expect(formatBotDuration(59)).toBe('59秒')
    expect(formatBotDuration(60)).toBe('1分0秒')
    expect(formatBotDuration(3599)).toBe('59分59秒')
    expect(formatBotDuration(3600)).toBe('1时0分0秒')
    expect(formatBotDuration(3661)).toBe('1时1分1秒')
  })
})

describe('resolveBotErrorMessage', () => {
  it('prefers statusMessage by default', () => {
    expect(
      resolveBotErrorMessage(
        { statusMessage: '状态错误', message: '普通错误', data: { message: '数据错误' } },
        'fallback',
      ),
    ).toBe('状态错误')
  })

  it('supports message-first and data-first orders used by different actions', () => {
    const error = { statusMessage: '状态错误', message: '普通错误', data: { message: '数据错误' } }
    expect(resolveBotErrorMessage(error, 'fallback', ['message'])).toBe('普通错误')
    expect(resolveBotErrorMessage(error, 'fallback', ['dataMessage', 'statusMessage'])).toBe(
      '数据错误',
    )
    expect(resolveBotErrorMessage(error, 'fallback', ['statusMessage', 'dataMessage'])).toBe(
      '状态错误',
    )
  })

  it('falls back for non-object or empty errors', () => {
    expect(resolveBotErrorMessage(null, '加载失败')).toBe('加载失败')
    expect(resolveBotErrorMessage('oops', '加载失败')).toBe('加载失败')
    expect(resolveBotErrorMessage({}, '加载失败')).toBe('加载失败')
    expect(resolveBotErrorMessage({ statusMessage: '' }, '加载失败')).toBe('加载失败')
  })
})

describe('label maps and constants', () => {
  it('keeps action and side labels', () => {
    expect(BOT_ACTION_LABELS.ROUND_SWITCH_ALLOW).toBe('允许发言')
    expect(BOT_ACTION_LABELS.AUDIENCE_SPEAK_REVOKE).toBe('撤销发言')
    expect(BOT_SIDE_LABELS.affirmative).toBe('正方')
    expect(BOT_SIDE_LABELS.audience).toBe('观众')
  })

  it('keeps channel type constants', () => {
    expect([...MESSAGEABLE_CHANNEL_TYPES]).toEqual([0, 2])
    expect(FORUM_CHANNEL_TYPE).toBe(10007)
  })
})
