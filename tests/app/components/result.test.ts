/**
 * 赛果页拆分组件回归测试（Phase 5）
 *
 * 使用 SSR 渲染，不依赖 DOM 环境；Nuxt UI 组件以无副作用的渲染桩替代。
 * 目的：锁定拆分前后模板输出（轮次、比分、状态、筛选计数、空态等）不变。
 */
import { describe, it, expect } from 'vitest'
import { createSSRApp, defineComponent, h, type Component, type PropType } from 'vue'
import { renderToString } from 'vue/server-renderer'

import ResultOverview from '../../../app/components/result/ResultOverview.vue'
import ResultProgress from '../../../app/components/result/ResultProgress.vue'
import ResultStandings from '../../../app/components/result/ResultStandings.vue'
import ResultGroupStandings from '../../../app/components/result/ResultGroupStandings.vue'
import ResultBestDebaters from '../../../app/components/result/ResultBestDebaters.vue'
import ResultJudgeRankings from '../../../app/components/result/ResultJudgeRankings.vue'
import ResultMatchList from '../../../app/components/result/ResultMatchList.vue'
import ResultScoreStats from '../../../app/components/result/ResultScoreStats.vue'
import ResultSurveyDesigner from '../../../app/components/result/ResultSurveyDesigner.vue'
import type {
  ResultStandingsTeam,
  TournamentResultMatch,
} from '../../../app/utils/tournamentResult'

/** 同时渲染 header 与默认插槽 */
const cardStub = defineComponent({
  name: 'UCard',
  setup(_, { slots }) {
    return () => h('div', { class: 'u-card' }, [slots.header?.(), slots.default?.()])
  },
})

/** 仅渲染默认插槽 */
const slotStub = (name: string) =>
  defineComponent({
    name,
    setup(_, { slots }) {
      return () => h('div', { class: name }, slots.default?.())
    },
  })

const buttonStub = defineComponent({
  name: 'UButton',
  props: { loading: Boolean },
  setup(_, { slots }) {
    return () => h('button', slots.default?.())
  },
})

const selectStub = defineComponent({
  name: 'USelect',
  props: {
    modelValue: { type: String as PropType<string>, default: '' },
    items: { type: Array as PropType<unknown[]>, default: () => [] },
  },
  setup() {
    return () => h('select', { class: 'u-select' })
  },
})

const formDesignerStub = defineComponent({
  name: 'LazyFormDesigner',
  props: {
    modelValue: { type: Array as PropType<unknown[]>, default: () => [] },
    formSettings: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
  },
  setup() {
    return () => h('div', { class: 'form-designer' })
  },
})

async function render(
  component: Component,
  props: Record<string, unknown> = {},
  extraStubs: Record<string, Component> = {},
): Promise<string> {
  const app = createSSRApp(component, props)
  app.component('UCard', cardStub)
  app.component('UIcon', slotStub('UIcon'))
  app.component('UButton', buttonStub)
  app.component('UBadge', slotStub('UBadge'))
  app.component('ClientOnly', slotStub('ClientOnly'))
  app.component('USelect', selectStub)
  app.component('LazyFormDesigner', formDesignerStub)
  for (const [name, stub] of Object.entries(extraStubs)) app.component(name, stub)
  return renderToString(app)
}

function makeMatch(overrides: Partial<TournamentResultMatch> = {}): TournamentResultMatch {
  return {
    id: 'm1',
    round: 1,
    orderNum: 1,
    status: 'pending',
    teamA: 'Alpha',
    teamB: 'Beta',
    scoreA: null,
    scoreB: null,
    topic: null,
    winner: null,
    bestDebaterA: null,
    bestDebaterB: null,
    ...overrides,
  }
}

const standings: ResultStandingsTeam[] = [
  {
    id: 't1',
    name: 'Alpha',
    groupLabel: null,
    played: 3,
    wins: 2,
    draws: 1,
    losses: 0,
    scoreDiff: 5,
    points: 7,
  },
  {
    id: 't2',
    name: 'Beta',
    groupLabel: 'A',
    played: 3,
    wins: 0,
    draws: 0,
    losses: 3,
    scoreDiff: -5,
    points: 0,
  },
]

describe('ResultOverview', () => {
  it('renders totals and formatted progress', async () => {
    const html = await render(ResultOverview, {
      matchStats: { total: 10, finished: 4, ongoing: 1, pending: 5, progress: 40 },
    })
    expect(html).toContain('总场次')
    expect(html).toContain('10')
    expect(html).toContain('已完成')
    expect(html).toContain('4')
    expect(html).toContain('进行中')
    expect(html).toContain('40%')
  })
})

describe('ResultProgress', () => {
  it('renders finished/total and pending/ongoing breakdown', async () => {
    const html = await render(ResultProgress, {
      matchStats: { total: 10, finished: 4, ongoing: 1, pending: 5, progress: 40 },
    })
    expect(html).toContain('赛事进度')
    expect(html).toContain('已完成 4 / 10 场')
    expect(html).toContain('待进行 5 场')
    expect(html).toContain('进行中 1 场')
    expect(html).toContain('width:40%')
  })
})

describe('ResultStandings', () => {
  it('renders ranking rows, medals and score diff sign', async () => {
    const html = await render(ResultStandings, { standings })
    expect(html).toContain('积分榜')
    expect(html).toContain('2 支队伍')
    expect(html).toContain('Alpha')
    expect(html).toContain('Beta')
    expect(html).toContain('🥇')
    expect(html).toContain('+5')
    expect(html).toContain('-5')
    expect(html).toContain('7')
  })
})

describe('ResultGroupStandings', () => {
  it('renders group names and win/loss summary', async () => {
    const html = await render(ResultGroupStandings, {
      groupStandings: [
        { group: 'A 组', teams: standings },
        { group: 'B 组', teams: [standings[0]!] },
      ],
    })
    expect(html).toContain('分组积分榜')
    expect(html).toContain('A 组')
    expect(html).toContain('B 组')
    expect(html).toContain('2胜 0负')
    expect(html).toContain('7 分')
  })
})

describe('ResultBestDebaters / ResultJudgeRankings', () => {
  it('renders best debater counts and medal classes', async () => {
    const html = await render(ResultBestDebaters, {
      bestDebaters: [
        { name: 'Alice', count: 3 },
        { name: 'Bob', count: 1 },
      ],
    })
    expect(html).toContain('最佳辩手榜')
    expect(html).toContain('Alice')
    expect(html).toContain('获得最佳辩手')
    expect(html).toContain('bg-yellow-400')
  })

  it('renders judge bar widths relative to the top judge', async () => {
    const html = await render(ResultJudgeRankings, {
      judgeRankings: [
        { name: 'Judge A', count: 4 },
        { name: 'Judge B', count: 2 },
      ],
    })
    expect(html).toContain('评委评分统计')
    expect(html).toContain('Judge A')
    expect(html).toContain('width:100%')
    expect(html).toContain('width:50%')
  })
})

describe('ResultMatchList', () => {
  const matches = [
    makeMatch({
      id: 'm1',
      round: 1,
      orderNum: 1,
      status: 'finished',
      teamA: 'Alpha',
      teamB: 'Beta',
      scoreA: 3,
      scoreB: 1,
      winner: 'teamA',
      topic: 'AI 与教育',
      bestDebaterA: 'Alice',
      bestDebaterB: 'Bob',
    }),
    makeMatch({
      id: 'm2',
      round: 2,
      orderNum: 1,
      status: 'pending',
      teamA: 'Gamma',
      teamB: 'Delta',
    }),
  ]

  it('renders rounds, scores, winner highlight, topic and submission count', async () => {
    const html = await render(ResultMatchList, {
      matches,
      filteredMatches: matches,
      matchesByRound: [
        { round: 1, matches: [matches[0]!] },
        { round: 2, matches: [matches[1]!] },
      ],
      statusStats: { total: 2, finished: 1, ongoing: 0, pending: 1 },
      submissionCountByMatch: { m1: 2 },
      tournamentId: 'tour-1',
      searchQuery: '',
      statusFilter: 'all',
    })

    expect(html).toContain('比赛结果')
    expect(html).toContain('共 2 场')
    expect(html).toContain('第 1 轮')
    expect(html).toContain('半决赛')
    expect(html).toContain('决赛')
    expect(html).toContain('Alpha')
    expect(html).toContain('3')
    expect(html).toContain('AI 与教育')
    expect(html).toContain('最佳辩手(正): Alice')
    expect(html).toContain('最佳辩手(反): Bob')
    expect(html).toContain('去评分 (2)')
    expect(html).toContain('font-bold')
  })

  it('renders status filter counts and keeps selected filter class', async () => {
    const html = await render(ResultMatchList, {
      matches,
      filteredMatches: [matches[0]!],
      matchesByRound: [{ round: 1, matches: [matches[0]!] }],
      statusStats: { total: 2, finished: 1, ongoing: 0, pending: 1 },
      submissionCountByMatch: {},
      tournamentId: 'tour-1',
      searchQuery: '',
      statusFilter: 'finished',
    })

    expect(html).toContain('全部 (2)')
    expect(html).toContain('已结束 (1)')
    expect(html).toContain('待进行 (1)')
    expect(html).toContain('bg-[var(--color-accent-primary)] text-white')
  })

  it('renders empty-filter state only when source matches exist', async () => {
    const html = await render(ResultMatchList, {
      matches,
      filteredMatches: [],
      matchesByRound: [],
      statusStats: { total: 2, finished: 1, ongoing: 0, pending: 1 },
      submissionCountByMatch: {},
      tournamentId: 'tour-1',
      searchQuery: 'missing',
      statusFilter: 'all',
    })
    expect(html).toContain('共 0 场')
    expect(html).toContain('未找到匹配的比赛')
    expect(html).toContain('请尝试其他搜索条件')
  })
})

describe('ResultScoreStats', () => {
  it('renders averages, distribution counts and match team names', async () => {
    const html = await render(ResultScoreStats, {
      scoreStats: {
        hasTemplate: true,
        submissionTotal: 3,
        matches: [
          {
            matchId: 'm1',
            submissionCount: 3,
            scales: [
              {
                fieldKey: 'scale',
                title: '整体表现',
                avg: 4.3,
                max: 5,
                distribution: [
                  { value: 4, count: 2 },
                  { value: 5, count: 1 },
                ],
              },
            ],
          },
        ],
      },
      matches: [makeMatch({ id: 'm1', teamA: 'Alpha', teamB: 'Beta' })],
    })

    expect(html).toContain('评分统计')
    expect(html).toContain('共 3 份评分')
    expect(html).toContain('Alpha')
    expect(html).toContain('Beta')
    expect(html).toContain('整体表现')
    expect(html).toContain('平均 4.3 / 5')
    expect(html).toContain('3 人评分')
  })

  it('renders nothing without a template or submissions', async () => {
    const withoutTemplate = await render(ResultScoreStats, { scoreStats: null, matches: [] })
    const withoutSubmissions = await render(ResultScoreStats, {
      scoreStats: { hasTemplate: true, submissionTotal: 0, matches: [] },
      matches: [],
    })
    expect(withoutTemplate).not.toContain('评分统计')
    expect(withoutSubmissions).not.toContain('评分统计')
  })
})

describe('ResultSurveyDesigner', () => {
  const baseProps = {
    audience: 'loggedIn',
    allowMultiple: false,
    fields: [],
    formSettings: {
      title: '比赛评分问卷',
      description: '',
      submitText: '提交评分',
      thankYouText: '',
      align: 'center',
      showNumber: true,
    },
    saving: false,
  }

  it('renders template summary and audience label', async () => {
    const html = await render(ResultSurveyDesigner, {
      ...baseProps,
      scoreTemplate: {
        id: 'tpl-1',
        status: 'open',
        questionCount: 3,
        submissionCount: 12,
        settings: { audience: 'judges' },
      },
    })
    expect(html).toContain('评分问卷设计')
    expect(html).toContain('题目数')
    expect(html).toContain('3')
    expect(html).toContain('提交数')
    expect(html).toContain('12')
    expect(html).toContain('评委')
    expect(html).toContain('收集中')
    expect(html).toContain('保存问卷')
    expect(html).toContain('form-designer')
  })

  it('renders the empty hint when no template exists', async () => {
    const html = await render(ResultSurveyDesigner, {
      ...baseProps,
      scoreTemplate: null,
    })
    expect(html).not.toContain('评分问卷设计')
    expect(html).toContain('尚未设计评分问卷')
  })
})
