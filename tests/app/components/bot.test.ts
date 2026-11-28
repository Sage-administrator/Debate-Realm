/**
 * Bot 管理页拆分组件回归测试（Phase 5）
 *
 * SSR 渲染 + Nuxt UI 渲染桩，锁定拆分后的结构、状态与空态文案。
 */
import { describe, it, expect } from 'vitest'
import { createSSRApp, defineComponent, h, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'

import BotHeader from '../../../app/components/bot/BotHeader.vue'
import BotStatusCard from '../../../app/components/bot/BotStatusCard.vue'
import BotConfigForm from '../../../app/components/bot/BotConfigForm.vue'
import BotControlPanel from '../../../app/components/bot/BotControlPanel.vue'
import BotTestMessage from '../../../app/components/bot/BotTestMessage.vue'
import BotTestPost from '../../../app/components/bot/BotTestPost.vue'
import BotArenaPanel from '../../../app/components/bot/BotArenaPanel.vue'
import BotPermLogsPanel from '../../../app/components/bot/BotPermLogsPanel.vue'
import BotArenaDetailModal from '../../../app/components/bot/BotArenaDetailModal.vue'
import BotUsageGuide from '../../../app/components/bot/BotUsageGuide.vue'
import { BOT_ACTION_LABELS, BOT_SIDE_LABELS } from '../../../app/utils/botPage'

const cardStub = defineComponent({
  name: 'UCard',
  setup(_, { slots }) {
    return () => h('div', { class: 'u-card' }, [slots.header?.(), slots.default?.()])
  },
})

const slotStub = (name: string) =>
  defineComponent({
    name,
    setup(_, { slots }) {
      return () => h('div', { class: name }, slots.default?.())
    },
  })

const buttonStub = defineComponent({
  name: 'UButton',
  setup(_, { slots }) {
    return () => h('button', slots.default?.())
  },
})

const formFieldStub = defineComponent({
  name: 'UFormField',
  setup(_, { slots }) {
    return () => h('div', { class: 'u-form-field' }, slots.default?.())
  },
})

const inputStub = defineComponent({
  name: 'UInput',
  props: {
    modelValue: { type: String, default: '' },
    placeholder: { type: String, default: '' },
    type: { type: String, default: 'text' },
  },
  setup(props) {
    return () =>
      h('input', { value: props.modelValue, placeholder: props.placeholder, type: props.type })
  },
})

const textareaStub = defineComponent({
  name: 'UTextarea',
  props: {
    modelValue: { type: String, default: '' },
    placeholder: { type: String, default: '' },
  },
  setup(props) {
    return () => h('textarea', { value: props.modelValue, placeholder: props.placeholder })
  },
})

const selectStub = defineComponent({
  name: 'USelect',
  props: {
    modelValue: { type: String, default: '' },
    items: { type: Array, default: () => [] },
    placeholder: { type: String, default: '' },
  },
  setup(props) {
    return () =>
      h('div', {
        class: 'u-select',
        'data-value': props.modelValue,
        'data-items': JSON.stringify(props.items),
      })
  },
})

const modalStub = defineComponent({
  name: 'UModal',
  setup(_, { slots }) {
    return () => h('div', { class: 'u-modal' }, slots.content?.())
  },
})

async function render(component: Component, props: Record<string, unknown> = {}): Promise<string> {
  const app = createSSRApp(component, props)
  app.component('UCard', cardStub)
  app.component('UIcon', slotStub('UIcon'))
  app.component('UButton', buttonStub)
  app.component('UBadge', slotStub('UBadge'))
  app.component('UFormField', formFieldStub)
  app.component('UInput', inputStub)
  app.component('UTextarea', textareaStub)
  app.component('USelect', selectStub)
  app.component('UModal', modalStub)
  return renderToString(app)
}

describe('BotHeader', () => {
  it('renders team name and scheduled-post entry', async () => {
    const html = await render(BotHeader, { teamName: '测试团队' })
    expect(html).toContain('机器人管理')
    expect(html).toContain('测试团队')
    expect(html).toContain('QQ频道模式')
    expect(html).toContain('定时发布')
  })
})

describe('BotStatusCard', () => {
  it('renders connected status, durations and identifiers', async () => {
    const html = await render(BotStatusCard, {
      connectionStatus: 'connected',
      botIsPrivate: true,
      botUsername: 'Bot A',
      connectedDuration: 3661,
      heartbeatInterval: 30000,
      sessionId: 'abcdef1234567890',
      botId: 'bot-1',
      botAppIdMasked: 'app***',
      botChannelId: 'channel-1',
    })
    expect(html).toContain('Bot 运行状态')
    expect(html).toContain('已连接')
    expect(html).toContain('私域机器人')
    expect(html).toContain('Bot A')
    expect(html).toContain('1时1分1秒')
    expect(html).toContain('30.0秒')
    expect(html).toContain('abcdef12...')
    expect(html).toContain('bot-1')
    expect(html).toContain('app***')
    expect(html).toContain('channel-1')
    expect(html).toContain('bg-green-500')
  })

  it('renders placeholders for unknown status and missing values', async () => {
    const html = await render(BotStatusCard, {
      connectionStatus: 'unknown',
      botIsPrivate: false,
      botUsername: '',
      connectedDuration: -1,
      heartbeatInterval: 0,
      sessionId: '',
      botId: '',
      botAppIdMasked: '',
      botChannelId: '',
    })
    expect(html).toContain('未知')
    expect(html).toContain('公域机器人')
    expect(html).toContain('未设置')
    expect(html).toContain('bg-gray-300')
  })
})

describe('BotConfigForm', () => {
  it('renders config fields and save button', async () => {
    const html = await render(BotConfigForm, {
      appId: 'app',
      appSecret: 'secret',
      channelId: 'channel',
      botDomain: 'private',
      saving: false,
    })
    expect(html).toContain('Bot 配置')
    expect(html).toContain('Bot App ID')
    expect(html).toContain('Bot App Secret')
    expect(html).toContain('机器人类型')
    expect(html).toContain('频道 ID（可选）')
    expect(html).toContain('保存配置')
    expect(html).toContain('type="password"')
    expect(html).toContain('公域机器人')
    expect(html).toContain('私域机器人')
  })
})

describe('BotControlPanel', () => {
  it('shows connect and unbind when disconnected', async () => {
    const html = await render(BotControlPanel, {
      connectionStatus: 'disconnected',
      actionLoading: '',
    })
    expect(html).toContain('连接 Bot')
    expect(html).toContain('解绑 Bot')
    expect(html).not.toContain('断开连接')
  })

  it('shows disconnect and unbind when connected', async () => {
    const html = await render(BotControlPanel, {
      connectionStatus: 'connected',
      actionLoading: 'disconnect',
    })
    expect(html).toContain('断开连接')
    expect(html).toContain('解绑 Bot')
    expect(html).not.toContain('连接 Bot')
  })
})

describe('BotTestMessage', () => {
  const baseProps = {
    guildList: [],
    guildListError: '',
    loadingGuilds: false,
    subChannelGroups: [],
    subChannelError: '',
    loadingSubChannels: false,
    sendingMessage: false,
    guildId: '',
    subChannelId: '',
    content: '',
  }

  it('renders empty guild hint and fields', async () => {
    const html = await render(BotTestMessage, baseProps)
    expect(html).toContain('测试消息')
    expect(html).toContain('未找到任何频道')
    expect(html).toContain('选择子频道')
    expect(html).toContain('消息内容')
    expect(html).toContain('发送测试消息')
  })

  it('renders guild error and channel groups', async () => {
    const html = await render(BotTestMessage, {
      ...baseProps,
      guildList: [{ id: 'g1', name: '频道一' }],
      guildListError: '获取频道列表失败',
      subChannelGroups: [
        [
          { type: 'label', label: '语音分组' },
          { label: '子频道 A', value: 'c1' },
        ],
      ],
    })
    expect(html).toContain('获取频道列表失败')
    expect(html).toContain('频道一')
    expect(html).toContain('语音分组')
    expect(html).toContain('子频道 A')
  })
})

describe('BotTestPost', () => {
  const baseProps = {
    guildList: [{ id: 'g1', name: '频道一' }],
    guildListError: '',
    loadingGuilds: false,
    forumChannelGroups: [],
    subChannelError: '',
    loadingSubChannels: false,
    postingThread: false,
    guildId: 'g1',
    forumChannelId: '',
    title: '',
    content: '',
  }

  it('renders forum empty hint when no type-10007 channels exist', async () => {
    const html = await render(BotTestPost, baseProps)
    expect(html).toContain('测试发帖')
    expect(html).toContain('该服务器下没有帖子子频道（type 10007）')
    expect(html).toContain('帖子标题')
    expect(html).toContain('帖子内容')
    expect(html).toContain('发送测试帖')
  })

  it('renders forum groups when available', async () => {
    const html = await render(BotTestPost, {
      ...baseProps,
      forumChannelGroups: [[{ label: '论坛 A', value: 'f1' }]],
    })
    expect(html).toContain('论坛 A')
    expect(html).not.toContain('该服务器下没有帖子子频道')
  })
})

describe('BotArenaPanel', () => {
  it('renders empty state', async () => {
    const html = await render(BotArenaPanel, {
      arenas: [],
      loading: false,
      error: '',
      loadingDetail: false,
    })
    expect(html).toContain('赛场管理')
    expect(html).toContain('暂无赛场记录')
  })

  it('renders arena rows and loading state', async () => {
    const html = await render(BotArenaPanel, {
      arenas: [
        {
          id: 'a1',
          name: '春季赛',
          matchFormat: '4v4',
          status: 'active',
          originalChannelName: '语音一',
          roleCount: 8,
          totalClaims: 6,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      loading: false,
      error: '',
      loadingDetail: true,
    })
    expect(html).toContain('春季赛')
    expect(html).toContain('活跃')
    expect(html).toContain('语音一')
    expect(html).toContain('4v4')
    expect(html).toContain('8 个身份组')
    expect(html).toContain('6 人已认领')
    expect(html).toContain('查看')
  })

  it('renders error', async () => {
    const html = await render(BotArenaPanel, {
      arenas: [],
      loading: false,
      error: '加载赛场列表失败',
      loadingDetail: false,
    })
    expect(html).toContain('加载赛场列表失败')
  })
})

describe('BotPermLogsPanel', () => {
  it('renders empty state', async () => {
    const html = await render(BotPermLogsPanel, {
      logs: [],
      total: 0,
      loading: false,
      error: '',
      actionLabels: BOT_ACTION_LABELS,
    })
    expect(html).toContain('权限操作日志')
    expect(html).toContain('暂无权限操作记录')
  })

  it('renders logs with mapped labels and total', async () => {
    const html = await render(BotPermLogsPanel, {
      logs: [
        {
          id: 'l1',
          action: 'ROUND_SWITCH_ALLOW',
          targetType: 'role',
          targetName: '正方一辩',
          operator: 'admin',
          detail: '',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'l2',
          action: 'CUSTOM_ACTION',
          targetType: 'role',
          targetName: '反方一辩',
          operator: 'admin',
          detail: '',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      total: 12,
      loading: false,
      error: '',
      actionLabels: BOT_ACTION_LABELS,
    })
    expect(html).toContain('允许发言')
    expect(html).toContain('CUSTOM_ACTION')
    expect(html).toContain('正方一辩')
    expect(html).toContain('共 12 条记录')
    expect(html).toContain('显示最近 2 条')
  })
})

describe('BotArenaDetailModal', () => {
  it('renders arena details, roles and claims', async () => {
    const html = await render(BotArenaDetailModal, {
      open: true,
      detail: {
        id: 'a1',
        name: '春季赛',
        matchFormat: '4v4',
        status: 'active',
        originalChannelName: '语音一',
        roles: [
          {
            id: 'r1',
            label: '正方一辩',
            side: 'affirmative',
            maxClaims: 1,
            isFull: false,
            claims: [{ id: 'c1', userId: 'u1', username: 'Alice' }],
          },
          {
            id: 'r2',
            label: '反方一辩',
            side: 'negative',
            maxClaims: 1,
            isFull: true,
            claims: [],
          },
        ],
      },
      loading: false,
      closing: false,
      claimingRole: '',
      sideLabels: BOT_SIDE_LABELS,
    })
    expect(html).toContain('赛场详情')
    expect(html).toContain('春季赛')
    expect(html).toContain('4v4')
    expect(html).toContain('正方')
    expect(html).toContain('正方一辩')
    expect(html).toContain('Alice')
    expect(html).toContain('已满')
    expect(html).toContain('手动认领')
    expect(html).toContain('关闭赛场')
  })

  it('renders loading state', async () => {
    const html = await render(BotArenaDetailModal, {
      open: true,
      detail: null,
      loading: true,
      closing: false,
      claimingRole: '',
      sideLabels: BOT_SIDE_LABELS,
    })
    expect(html).toContain('u-modal')
    expect(html).not.toContain('赛场名')
  })
})

describe('BotUsageGuide', () => {
  it('renders command reference', async () => {
    const html = await render(BotUsageGuide)
    expect(html).toContain('使用说明')
    expect(html).toContain('/ping')
    expect(html).toContain('/设置赛场 赛场名 4v4')
    expect(html).toContain('/排名')
  })
})
