/**
 * 赛程页拆分组件回归测试（Phase 5）
 */
import { describe, it, expect } from 'vitest'
import { createSSRApp, defineComponent, h, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'

import ScheduleTeamEditor from '../../../app/components/schedule/ScheduleTeamEditor.vue'
import ScheduleJudgeEditor from '../../../app/components/schedule/ScheduleJudgeEditor.vue'
import ScheduleListView from '../../../app/components/schedule/ScheduleListView.vue'
import ScheduleCreateMatchModal from '../../../app/components/schedule/ScheduleCreateMatchModal.vue'
import ScheduleEditMatchModal from '../../../app/components/schedule/ScheduleEditMatchModal.vue'
import ScheduleResultModal from '../../../app/components/schedule/ScheduleResultModal.vue'
import ScheduleDrawLotsModal from '../../../app/components/schedule/ScheduleDrawLotsModal.vue'
import ScheduleResultSettingsModal from '../../../app/components/schedule/ScheduleResultSettingsModal.vue'
import ScheduleGenerateModal from '../../../app/components/schedule/ScheduleGenerateModal.vue'
import type { ScheduleMatch } from '../../../app/utils/schedulePage'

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

const datePickerStub = defineComponent({
  name: 'DatePicker',
  props: { modelValue: { type: String, default: '' } },
  setup(props) {
    return () => h('div', { class: 'date-picker', 'data-value': props.modelValue })
  },
})

const bracketStub = defineComponent({
  name: 'BracketView',
  props: { matches: { type: Array, default: () => [] } },
  setup(props) {
    return () => h('div', { class: 'bracket-view' }, `bracket:${props.matches.length}`)
  },
})

const standingsStub = defineComponent({
  name: 'StandingsTable',
  props: { matches: { type: Array, default: () => [] } },
  setup(props) {
    return () => h('div', { class: 'standings-table' }, `standings:${props.matches.length}`)
  },
})

async function render(component: Component, props: Record<string, unknown> = {}) {
  const app = createSSRApp(component, props)
  app.component('UCard', cardStub)
  app.component('UIcon', slotStub('UIcon'))
  app.component('USelect', selectStub)
  app.component('DatePicker', datePickerStub)
  app.component('BracketView', bracketStub)
  app.component('StandingsTable', standingsStub)
  return renderToString(app)
}

function makeMatch(overrides: Partial<ScheduleMatch> = {}): ScheduleMatch {
  return {
    id: 'm1',
    round: '第1轮',
    orderNum: 1,
    teamA: 'Alpha',
    teamB: 'Beta',
    scoreA: 3,
    scoreB: 1,
    winner: 'Alpha',
    status: 'finished',
    scheduledAt: '2026-11-29T10:00:00.000Z',
    deletedAt: null,
    ...overrides,
  }
}

describe('ScheduleTeamEditor', () => {
  it('renders team chips in view mode', async () => {
    const html = await render(ScheduleTeamEditor, {
      teamList: ['Alpha', 'Beta'],
      editing: false,
      saving: false,
      newTeamInput: '',
    })
    expect(html).toContain('参赛队伍')
    expect(html).toContain('2 支')
    expect(html).toContain('Alpha')
    expect(html).toContain('Beta')
    expect(html).toContain('编辑')
  })

  it('renders add/remove controls in edit mode and empty state', async () => {
    const html = await render(ScheduleTeamEditor, {
      teamList: [],
      editing: true,
      saving: false,
      newTeamInput: '',
    })
    expect(html).toContain('输入队伍名称')
    expect(html).toContain('请在上方添加参赛队伍')
    expect(html).toContain('保存')
    expect(html).toContain('取消')
  })
})

describe('ScheduleJudgeEditor', () => {
  it('renders judges and edit controls', async () => {
    const html = await render(ScheduleJudgeEditor, {
      judgeList: ['Judge A'],
      editing: true,
      saving: true,
      newJudgeInput: '',
    })
    expect(html).toContain('评委')
    expect(html).toContain('Judge A')
    expect(html).toContain('输入评委姓名')
    expect(html).toContain('保存')
  })

  it('renders empty view mode hint', async () => {
    const html = await render(ScheduleJudgeEditor, {
      judgeList: [],
      editing: false,
      saving: false,
      newJudgeInput: '',
    })
    expect(html).toContain('暂无评委')
  })
})

describe('ScheduleListView', () => {
  it('renders bracket view for knockout mode', async () => {
    const html = await render(ScheduleListView, {
      matches: [makeMatch()],
      matchesByRound: [['第1轮', [makeMatch()]]],
      viewMode: 'bracket',
      bracketMatches: [makeMatch({ round: 1 })],
      lockedIds: new Set(),
      forceListView: false,
    })
    expect(html).toContain('对阵图')
    expect(html).toContain('bracket:1')
    expect(html).toContain('列表视图')
    expect(html).not.toContain('比赛详情')
  })

  it('renders list view with standings, match details and actions', async () => {
    const match = makeMatch({ bestDebaterA: 'Alice', bestDebaterB: 'Bob' })
    const html = await render(ScheduleListView, {
      matches: [match],
      matchesByRound: [['第1轮', [match]]],
      viewMode: 'list',
      bracketMatches: [],
      lockedIds: new Set(),
      forceListView: false,
    })
    expect(html).toContain('积分榜')
    expect(html).toContain('standings:1')
    expect(html).toContain('比赛详情')
    expect(html).toContain('第1轮')
    expect(html).toContain('Alpha')
    expect(html).toContain('Beta')
    expect(html).toContain('3 : 1')
    expect(html).toContain('已完赛')
    expect(html).toContain('最佳辩手')
    expect(html).toContain('录分')
    expect(html).toContain('编辑')
    expect(html).toContain('删除')
  })

  it('renders deleted state with restore action', async () => {
    const html = await render(ScheduleListView, {
      matches: [makeMatch({ deletedAt: '2026-11-29T10:00:00.000Z' })],
      matchesByRound: [['第1轮', [makeMatch({ deletedAt: '2026-11-29T10:00:00.000Z' })]]],
      viewMode: 'list',
      bracketMatches: [],
      lockedIds: new Set(['m1']),
      forceListView: false,
    })
    expect(html).toContain('已删除')
    expect(html).toContain('恢复')
    expect(html).toContain('opacity-60')
  })
})

describe('ScheduleCreateMatchModal', () => {
  const base = {
    open: true,
    round: '第1轮',
    orderNum: 1,
    teamA: 'Alpha',
    teamB: 'Beta',
    scheduledAt: '2026-11-29T10:00',
    teamItems: [
      { label: 'Alpha', value: 'Alpha' },
      { label: 'Beta', value: 'Beta' },
    ],
  }

  it('renders fields and enabled create button', async () => {
    const html = await render(ScheduleCreateMatchModal, base)
    expect(html).toContain('新增比赛')
    expect(html).toContain('第1轮')
    expect(html).toContain('队伍 A')
    expect(html).toContain('队伍 B')
    expect(html).toContain('比赛时间')
    expect(html).toContain('确认创建')
    expect(html).not.toMatch(/\sdisabled(\s|>)/)
  })

  it('warns and disables when teams are the same', async () => {
    const html = await render(ScheduleCreateMatchModal, { ...base, teamB: 'Alpha' })
    expect(html).toContain('两支队伍不能相同')
    expect(html).toContain('disabled')
  })
})

describe('ScheduleEditMatchModal', () => {
  it('renders edit fields and save button', async () => {
    const html = await render(ScheduleEditMatchModal, {
      open: true,
      round: '第2轮',
      orderNum: 2,
      teamA: 'Alpha',
      teamB: 'Beta',
      scheduledAt: '2026-11-29T10:00',
      teamItems: [],
    })
    expect(html).toContain('编辑比赛')
    expect(html).toContain('第2轮')
    expect(html).toContain('确认保存')
  })
})

describe('ScheduleResultModal', () => {
  it('renders score inputs, winner buttons and best debaters', async () => {
    const html = await render(ScheduleResultModal, {
      open: true,
      match: makeMatch({ teamA: 'Alpha', teamB: 'Beta' }),
      judgeItems: [{ label: 'Judge A', value: 'Judge A' }],
      bestDebaterMode: 'winner_only',
      scoreA: 3,
      scoreB: 1,
      winner: 'A',
      bestDebaterA: 'Alice',
      bestDebaterB: '',
      judge: 'Judge A',
    })
    expect(html).toContain('录入比分')
    expect(html).toContain('Alpha vs Beta')
    expect(html).toContain('Alpha 胜')
    expect(html).toContain('平局')
    expect(html).toContain('只有一方可以有最佳辩手')
    expect(html).toContain('Judge A')
    expect(html).toContain('确认比分')
  })
})

describe('ScheduleDrawLotsModal', () => {
  it('renders topic pool and action buttons', async () => {
    const html = await render(ScheduleDrawLotsModal, {
      open: true,
      topicPool: [{ pro: '正方题', con: '反方题' }],
      newTopicPro: '',
      newTopicCon: '',
      groupCount: 2,
    })
    expect(html).toContain('抽签管理')
    expect(html).toContain('1 道题')
    expect(html).toContain('正方题')
    expect(html).toContain('反方题')
    expect(html).toContain('CSV模板')
    expect(html).toContain('导入CSV')
    expect(html).toContain('只分组抽签')
    expect(html).toContain('辩题+正反方抽签')
    expect(html).toContain('一键全部抽签')
  })

  it('renders empty pool hint', async () => {
    const html = await render(ScheduleDrawLotsModal, {
      open: true,
      topicPool: [],
      newTopicPro: '',
      newTopicCon: '',
      groupCount: 2,
    })
    expect(html).toContain('暂无辩题')
  })
})

describe('ScheduleResultSettingsModal', () => {
  it('renders both modes and save action', async () => {
    const html = await render(ScheduleResultSettingsModal, {
      open: true,
      mode: 'winner_only',
    })
    expect(html).toContain('佳辩设置')
    expect(html).toContain('双方均可有最佳辩手')
    expect(html).toContain('只有一方可以有最佳辩手')
    expect(html).toContain('保存设置')
  })
})

describe('ScheduleGenerateModal', () => {
  const base = {
    open: true,
    teamList: ['Alpha', 'Beta', 'Gamma', 'Delta'],
    format: 'single_elimination',
    seedMethod: 'rating',
    roundRobinMode: 'single',
    enableRevivalFinal: false,
    rounds: 4,
    pairingAlgo: 'simplified',
    groupSize: 4,
    promotePerGroup: 2,
    clearExisting: true,
  }

  it('renders formats, teams and estimate', async () => {
    const html = await render(ScheduleGenerateModal, base)
    expect(html).toContain('自动生成赛程')
    expect(html).toContain('单败淘汰赛')
    expect(html).toContain('小组+淘汰赛')
    expect(html).toContain('4 支')
    expect(html).toContain('Alpha')
    expect(html).toContain('预计 3 场')
    expect(html).toContain('生成赛程')
  })

  it('renders round-robin and group parameters conditionally', async () => {
    const roundRobin = await render(ScheduleGenerateModal, {
      ...base,
      format: 'round_robin',
    })
    expect(roundRobin).toContain('循环赛参数')
    expect(roundRobin).toContain('双循环')

    const group = await render(ScheduleGenerateModal, {
      ...base,
      format: 'group_knockout',
    })
    expect(group).toContain('小组+淘汰赛参数')
    expect(group).toContain('每组晋级数')
    expect(group).toContain('每组前 2')
  })

  it('renders swiss and double elimination parameters', async () => {
    const swiss = await render(ScheduleGenerateModal, { ...base, format: 'swiss' })
    expect(swiss).toContain('瑞士制参数')
    expect(swiss).toContain('总轮数')
    expect(swiss).toContain('配对算法')

    const double = await render(ScheduleGenerateModal, {
      ...base,
      format: 'double_elimination',
    })
    expect(double).toContain('双败淘汰参数')
    expect(double).toContain('复活赛决赛')
  })
})
