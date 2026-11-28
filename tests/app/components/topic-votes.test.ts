/**
 * 辩题投票页拆分组件回归测试（Phase 5）
 *
 * SSR 渲染 + Nuxt UI 渲染桩，锁定列表、编辑器、辩题库与各弹窗的结构/文案。
 */
import { describe, it, expect } from 'vitest'
import { createSSRApp, defineComponent, h, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'

import TopicVoteTabs from '../../../app/components/topic-votes/TopicVoteTabs.vue'
import TopicVoteSummaryCards from '../../../app/components/topic-votes/TopicVoteSummaryCards.vue'
import TopicVoteListTab from '../../../app/components/topic-votes/TopicVoteListTab.vue'
import TopicVoteEditor from '../../../app/components/topic-votes/TopicVoteEditor.vue'
import DebateTopicLibrary from '../../../app/components/topic-votes/DebateTopicLibrary.vue'
import TopicVoteStatsModal from '../../../app/components/topic-votes/TopicVoteStatsModal.vue'
import TopicVoteDeleteModal from '../../../app/components/topic-votes/TopicVoteDeleteModal.vue'
import DebateTopicFormModal from '../../../app/components/topic-votes/DebateTopicFormModal.vue'
import DebateTopicDeleteModal from '../../../app/components/topic-votes/DebateTopicDeleteModal.vue'
import DebateTopicImportModal from '../../../app/components/topic-votes/DebateTopicImportModal.vue'
import type { TopicVoteItem, TopicVoteSummary } from '../../../app/utils/topicVotesPage'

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

const selectStub = defineComponent({
  name: 'USelect',
  props: {
    modelValue: { type: String, default: '' },
    items: { type: Array, default: () => [] },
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
    return () =>
      h('div', { class: 'u-modal' }, [slots.body?.(), slots.footer?.(), slots.content?.()])
  },
})

const dateTimePickerStub = defineComponent({
  name: 'BaseDateTimePicker',
  props: { modelValue: { type: String, default: '' } },
  setup(props) {
    return () => h('div', { class: 'date-time-picker', 'data-value': props.modelValue })
  },
})

async function render(component: Component, props: Record<string, unknown> = {}): Promise<string> {
  const app = createSSRApp(component, props)
  app.component('UCard', cardStub)
  app.component('UIcon', slotStub('UIcon'))
  app.component('UButton', buttonStub)
  app.component('UBadge', slotStub('UBadge'))
  app.component('UModal', modalStub)
  app.component('USelect', selectStub)
  app.component('BaseDateTimePicker', dateTimePickerStub)
  app.component('TopicVoteSummaryCards', TopicVoteSummaryCards)
  app.component(
    'ClientOnly',
    defineComponent({
      setup(_, { slots }) {
        return () => h('div', { class: 'client-only' }, slots.default?.())
      },
    }),
  )
  return renderToString(app)
}

function makeVote(overrides: Partial<TopicVoteItem> = {}): TopicVoteItem {
  return {
    id: 'v1',
    title: '春季赛辩题投票',
    description: '请选择你支持的辩题',
    topics: [
      { text: '', affirmative: '人工智能利大于弊', negative: '人工智能弊大于利' },
      { text: '网络匿名利大于弊' },
    ],
    matchId: null,
    allowedVoters: '["debater","judge"]',
    multipleChoice: false,
    deadline: '2026-11-30T12:00:00.000Z',
    showResults: true,
    status: 'open',
    totalVotes: 3,
    ...overrides,
  }
}

const summary: TopicVoteSummary = {
  total: 3,
  open: 1,
  closed: 1,
  draft: 1,
  totalVotes: 9,
}

describe('TopicVoteTabs', () => {
  it('renders tabs and switches create label while editing', async () => {
    const html = await render(TopicVoteTabs, {
      activeTab: 'list',
      editingId: null,
    })
    expect(html).toContain('投票问卷列表')
    expect(html).toContain('创建投票问卷')
    expect(html).toContain('辩题库')
    expect(html).toContain('bg-blue-600')

    const editing = await render(TopicVoteTabs, {
      activeTab: 'create',
      editingId: 'v1',
    })
    expect(editing).toContain('编辑投票问卷')
  })
})

describe('TopicVoteSummaryCards', () => {
  it('renders totals and status breakdown', async () => {
    const html = await render(TopicVoteSummaryCards, { summary })
    expect(html).toContain('问卷总数')
    expect(html).toContain('草稿 1 · 进行 1 · 关闭 1')
    expect(html).toContain('累计票数')
    expect(html).toContain('9')
  })
})

describe('TopicVoteListTab', () => {
  it('renders summary, filters, vote cards and actions', async () => {
    const html = await render(TopicVoteListTab, {
      votes: [makeVote()],
      summary,
      filterStatus: 'all',
      filterScope: 'all',
    })
    expect(html).toContain('创建投票问卷')
    expect(html).toContain('春季赛辩题投票')
    expect(html).toContain('进行中')
    expect(html).toContain('赛事级')
    expect(html).toContain('正方：人工智能利大于弊 ｜ 反方：人工智能弊')
    expect(html).toContain('网络匿名利大于弊')
    expect(html).toContain('辩手 / 评委')
    expect(html).toContain('3 票')
    expect(html).toContain('截止')
    expect(html).toContain('统计')
    expect(html).toContain('链接')
    expect(html).toContain('编辑')
    expect(html).toContain('关闭')
    expect(html).toContain('删除')
  })

  it('renders empty state', async () => {
    const html = await render(TopicVoteListTab, {
      votes: [],
      summary: { total: 0, open: 0, closed: 0, draft: 0, totalVotes: 0 },
      filterStatus: 'all',
      filterScope: 'all',
    })
    expect(html).toContain('暂无投票问卷')
    expect(html).toContain('点击“创建投票问卷”开始')
  })

  it('renders match-scoped and multiple-choice badges', async () => {
    const html = await render(TopicVoteListTab, {
      votes: [makeVote({ matchId: 'm1', multipleChoice: true, status: 'closed' })],
      summary,
      filterStatus: 'closed',
      filterScope: 'match',
    })
    expect(html).toContain('场次级')
    expect(html).toContain('多选')
    expect(html).toContain('已关闭')
    expect(html).toContain('开启')
  })
})

describe('TopicVoteEditor', () => {
  it('renders form fields, candidate topics and settings', async () => {
    const html = await render(TopicVoteEditor, {
      title: '春季赛辩题投票',
      description: '说明文字',
      topics: [{ text: '辩题标题', affirmative: '正方', negative: '反方' }, { text: '' }],
      matchId: '',
      allowedVoters: ['debater', 'judge'],
      multipleChoice: true,
      deadline: '2026-11-30T12:00',
      showResults: true,
      status: 'open',
      matches: [{ id: 'm1', round: 1, teamA: 'A', teamB: 'B' }],
      voterTypeOptions: [
        { label: '参赛辩手', value: 'debater' },
        { label: '评委', value: 'judge' },
        { label: '团队管理员', value: 'admin' },
        { label: '公开投票', value: 'public' },
      ],
      saving: false,
      editingId: null,
    })
    expect(html).toContain('创建投票问卷')
    expect(html).toContain('春季赛辩题投票')
    expect(html).toContain('说明文字')
    expect(html).toContain('多选题')
    expect(html).toContain('辩题标题')
    expect(html).toContain('正方')
    expect(html).toContain('反方')
    expect(html).toContain('从辩题库拉取')
    expect(html).toContain('问卷范围')
    expect(html).toContain('谁可以填写')
    expect(html).toContain('参赛辩手')
    expect(html).toContain('展示实时结果')
    expect(html).toContain('问卷状态')
    expect(html).toContain('创建')
  })

  it('renders edit mode labels', async () => {
    const html = await render(TopicVoteEditor, {
      title: '旧标题',
      description: '',
      topics: [{ text: '' }],
      matchId: 'm1',
      allowedVoters: ['public'],
      multipleChoice: false,
      deadline: '',
      showResults: false,
      status: 'draft',
      matches: [],
      voterTypeOptions: [],
      saving: true,
      editingId: 'v1',
    })
    expect(html).toContain('编辑投票问卷')
    expect(html).toContain('保存修改')
    expect(html).toContain('单选题')
    expect(html).toContain('草稿（不开放填写）')
  })
})

describe('DebateTopicLibrary', () => {
  const topics = [
    { id: 't1', affirmative: '正方 A', negative: '反方 A', category: '政策辩', note: '备注' },
    { id: 't2', affirmative: '正方 B', negative: '反方 B', category: null, note: null },
  ]

  it('renders stats, toolbar and topic rows', async () => {
    const html = await render(DebateTopicLibrary, {
      topics,
      loading: false,
      categories: ['政策辩'],
      search: '',
      category: 'all',
    })
    expect(html).toContain('辩题总数')
    expect(html).toContain('分类数')
    expect(html).toContain('下载模板')
    expect(html).toContain('导入')
    expect(html).toContain('新增辩题')
    expect(html).toContain('正方 A')
    expect(html).toContain('反方 B')
    expect(html).toContain('政策辩')
    expect(html).toContain('用于投票')
    expect(html).toContain('编辑')
    expect(html).toContain('删除')
  })

  it('renders empty state', async () => {
    const html = await render(DebateTopicLibrary, {
      topics: [],
      loading: false,
      categories: [],
      search: '',
      category: 'all',
    })
    expect(html).toContain('辩题库暂无条目')
    expect(html).toContain('点击右上角“新增辩题”')
  })
})

describe('TopicVoteStatsModal', () => {
  it('renders results, distribution and voters', async () => {
    const html = await render(TopicVoteStatsModal, {
      open: true,
      loading: false,
      statsData: {
        title: '春季赛辩题投票',
        totalVotes: 8,
        topics: [{}, {}],
        results: [
          {
            index: 0,
            topic: '人工智能',
            count: 5,
            percent: 62.5,
            byType: { debater: 3, judge: 2 },
          },
        ],
        byType: { debater: 5, judge: 3 },
        voters: [
          {
            id: 'u1',
            voterType: 'public',
            voterName: '匿名用户',
            topicIndices: [0, 1],
            createdAt: '2026-11-28T10:00:00.000Z',
          },
        ],
      },
    })
    expect(html).toContain('投票统计')
    expect(html).toContain('春季赛辩题投票')
    expect(html).toContain('共 8 票')
    expect(html).toContain('人工智能')
    expect(html).toContain('5 票 (62.5%)')
    expect(html).toContain('辩手: 3')
    expect(html).toContain('投票者列表')
    expect(html).toContain('匿名用户')
    expect(html).toContain('选 1,2')
  })

  it('renders loading state', async () => {
    const html = await render(TopicVoteStatsModal, {
      open: true,
      loading: true,
      statsData: null,
    })
    expect(html).toContain('u-modal')
    expect(html).not.toContain('共 ')
  })
})

describe('TopicVoteDeleteModal', () => {
  it('renders target title and actions', async () => {
    const html = await render(TopicVoteDeleteModal, {
      open: true,
      target: makeVote({ title: '待删除问卷' }),
    })
    expect(html).toContain('确认删除投票')
    expect(html).toContain('待删除问卷')
    expect(html).toContain('取消')
    expect(html).toContain('确认删除')
  })
})

describe('DebateTopicFormModal', () => {
  it('renders create fields', async () => {
    const html = await render(DebateTopicFormModal, {
      open: true,
      editingId: null,
      saving: false,
      affirmative: '正方',
      negative: '反方',
      category: '政策辩',
      note: '备注',
    })
    expect(html).toContain('新增辩题')
    expect(html).toContain('正方立场')
    expect(html).toContain('反方立场')
    expect(html).toContain('分类标签')
    expect(html).toContain('备注')
    expect(html).toContain('添加')
  })

  it('renders edit labels', async () => {
    const html = await render(DebateTopicFormModal, {
      open: true,
      editingId: 't1',
      saving: true,
      affirmative: '',
      negative: '',
      category: '',
      note: '',
    })
    expect(html).toContain('编辑辩题')
    expect(html).toContain('保存修改')
  })
})

describe('DebateTopicDeleteModal', () => {
  it('renders target and actions', async () => {
    const html = await render(DebateTopicDeleteModal, {
      open: true,
      target: { id: 't1', affirmative: '正方', negative: '反方' },
    })
    expect(html).toContain('确认删除辩题')
    expect(html).toContain('正方 / 反方')
    expect(html).toContain('确认删除')
  })
})

describe('DebateTopicImportModal', () => {
  it('renders parsed preview and import result', async () => {
    const html = await render(DebateTopicImportModal, {
      open: true,
      file: null,
      parsed: [
        { affirmative: '正方 A', negative: '反方 A', category: '政策辩' },
        { affirmative: '正方 B', negative: '反方 B' },
      ],
      invalid: 1,
      busy: false,
      result: { created: 2, skipped: 1, total: 4 },
    })
    expect(html).toContain('导入辩题（CSV）')
    expect(html).toContain('下载模板')
    expect(html).toContain('选择 CSV 文件')
    expect(html).toContain('有效 2 条')
    expect(html).toContain('跳过无效（缺正方/反方）1 条')
    expect(html).toContain('正方 A')
    expect(html).toContain('导入完成：新增')
    expect(html).toContain('跳过重复')
    expect(html).toContain('确认导入')
  })

  it('disables import when there is no parsed data', async () => {
    const html = await render(DebateTopicImportModal, {
      open: true,
      file: null,
      parsed: [],
      invalid: 0,
      busy: false,
      result: null,
    })
    expect(html).toContain('确认导入')
    expect(html).toContain('disabled')
  })
})
