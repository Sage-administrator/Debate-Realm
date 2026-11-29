/**
 * 页面 composable 行为测试（Phase 5）
 *
 * 使用 SSR 包裹 setup 以提供 inject 上下文，并通过全局 mock 模拟 Nuxt 自动导入。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createSSRApp, nextTick, reactive, ref, type Ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

const toastAdd = vi.fn()
const route = { params: { id: 't1' }, query: {} as Record<string, unknown> }
const authStore = reactive({
  token: 'token-1',
  user: { id: 'u1', role: 'admin', mode: 'qq_bot' } as {
    id: string
    role: string
    mode: string
  },
})

const tournamentApi = {
  updateTournamentTeams: vi.fn(),
  updateTournamentJudges: vi.fn(),
  getMatches: vi.fn(),
  createMatch: vi.fn(),
  updateMatch: vi.fn(),
  deleteMatch: vi.fn(),
  restoreMatch: vi.fn(),
  submitResult: vi.fn(),
  generateMatches: vi.fn(),
  drawLots: vi.fn(),
}

const topicVoteApi = {
  getTopicVotes: vi.fn(),
  createTopicVote: vi.fn(),
  updateTopicVote: vi.fn(),
  deleteTopicVote: vi.fn(),
  getVoteStats: vi.fn(),
}

const debateTopicApi = {
  listTopics: vi.fn(),
  createTopic: vi.fn(),
  updateTopic: vi.fn(),
  deleteTopic: vi.fn(),
  importTopics: vi.fn(),
}

const botStatus = reactive<{ status: Record<string, unknown> | null }>({ status: null })
const botWs = {
  state: botStatus,
  connect: vi.fn(),
  disconnect: vi.fn(),
  fetchStatus: vi.fn(),
  connectBot: vi.fn(),
  disconnectBot: vi.fn(),
  sendMessage: vi.fn(),
}

const g = globalThis as Record<string, unknown>
g.useRoute = () => route
g.useToast = () => ({ add: toastAdd })
g.useAuthStore = () => authStore
g.useTournament = () => tournamentApi
g.useTopicVote = () => topicVoteApi
g.useDebateTopic = () => debateTopicApi
g.useBotWs = () => botWs

async function runComposable<T>(
  factory: () => T,
  provide: Record<string, unknown> = {},
): Promise<T> {
  let value!: T
  const app = createSSRApp({
    setup() {
      value = factory()
      return () => null
    },
  })
  for (const [key, provided] of Object.entries(provide)) app.provide(key, provided)
  await renderToString(app)
  return value
}

beforeEach(() => {
  vi.clearAllMocks()
  authStore.user = { id: 'u1', role: 'admin', mode: 'qq_bot' }
  route.query = {}
  botStatus.status = null
  tournamentApi.getMatches.mockResolvedValue([])
  topicVoteApi.getTopicVotes.mockResolvedValue([])
  debateTopicApi.listTopics.mockResolvedValue({ topics: [] })
})

describe('useTournamentResult', () => {
  it('derives filtering, grouping, status stats and submission counts', async () => {
    const { useTournamentResult } = await import('../../../app/composables/useTournamentResult')
    const result = await runComposable(() => useTournamentResult())
    result.matches.value = [
      {
        id: 'm1',
        round: 1,
        orderNum: 2,
        status: 'finished',
        teamA: 'Alpha',
        teamB: 'Beta',
        topic: 'AI',
      },
      {
        id: 'm2',
        round: 1,
        orderNum: 1,
        status: 'pending',
        teamA: 'Gamma',
        teamB: 'Delta',
      },
      {
        id: 'm3',
        round: 2,
        orderNum: 1,
        status: 'in_progress',
        teamA: 'Alpha',
        teamB: 'Epsilon',
      },
    ]
    result.statusFilter.value = 'finished'
    result.searchQuery.value = 'alpha'

    expect(result.filteredMatches.value.map((match) => match.id)).toEqual(['m1'])
    expect(result.matchesByRound.value.map((group) => group.round)).toEqual([1])
    expect(result.statusStats.value).toEqual({
      total: 3,
      finished: 1,
      ongoing: 1,
      pending: 1,
    })

    result.scoreStats.value = {
      matches: [{ matchId: 'm1', submissionCount: 4, scales: [] }],
    }
    expect(result.submissionCountByMatch.value).toEqual({ m1: 4 })
  })

  it('computes design permission from role and team owner', async () => {
    const { useTournamentResult } = await import('../../../app/composables/useTournamentResult')
    const result = await runComposable(() => useTournamentResult())
    authStore.user = { id: 'u1', role: 'admin', mode: 'qq_bot' }
    result.tournamentDetail.value = { team: { adminId: 'u1' } }
    expect(result.canDesign.value).toBe(true)

    result.tournamentDetail.value = { team: { adminId: 'u2' } }
    expect(result.canDesign.value).toBe(false)

    authStore.user = { id: 'u1', role: 'system_admin', mode: 'qq_bot' }
    expect(result.canDesign.value).toBe(true)
  })
})

describe('useScoreSurveyDesigner', () => {
  it('loads default fields and saves normalized questionnaire payload', async () => {
    const { useScoreSurveyDesigner } =
      await import('../../../app/composables/useScoreSurveyDesigner')
    const activeTab = ref<'stats' | 'design'>('stats') as Ref<'stats' | 'design'>
    const scoreTemplate = ref(null)
    const reloadScoreData = vi.fn()
    const designer = await runComposable(() =>
      useScoreSurveyDesigner({
        tournamentId: ref('t1'),
        scoreTemplate,
        activeTab,
        reloadScoreData,
      }),
    )

    await designer.loadDesignIntoFields()
    expect(designer.fields.value).toHaveLength(1)
    expect(designer.fields.value[0]?.fieldType).toBe('scale')

    designer.formSettings.title = ' 新问卷 '
    designer.audience.value = 'judges'
    designer.allowMultiple.value = true
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    })
    g.fetch = fetchMock

    await designer.saveDesign()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, { body: string }]
    expect(url).toBe('/api/tournaments/t1/questionnaires')
    const body = JSON.parse(init.body)
    expect(body.title).toBe('新问卷')
    expect(body.settings.audience).toBe('judges')
    expect(body.settings.allowMultiple).toBe(true)
    expect(body.questions).toHaveLength(1)
    expect(reloadScoreData).toHaveBeenCalled()
    expect(activeTab.value).toBe('stats')
  })
})

describe('useBotPage', () => {
  it('syncs websocket status into page state', async () => {
    const { useBotPage } = await import('../../../app/composables/useBotPage')
    botStatus.status = {
      configured: true,
      teamName: '测试团队',
      appId: 'app',
      channelId: 'ch',
      isPrivate: true,
      connectionStatus: 'connected',
      botUsername: 'Bot',
      botId: 'bot-1',
      sessionId: 'session-1',
      heartbeatInterval: 30000,
      connectedDuration: 65,
    }
    const page = await runComposable(() => useBotPage())
    await nextTick()

    expect(page.loading.value).toBe(false)
    expect(page.botConfigured.value).toBe(true)
    expect(page.teamName.value).toBe('测试团队')
    expect(page.botIsPrivate.value).toBe(true)
    expect(page.connectionStatusLabel.value).toBe('已连接')
    expect(page.botUsername.value).toBe('Bot')
    expect(page.isQQBotTeam.value).toBe(true)
    expect(page.connectedDuration.value).toBe(65)
  })

  it('builds channel groups and validates test message inputs', async () => {
    const { useBotPage } = await import('../../../app/composables/useBotPage')
    const page = await runComposable(() => useBotPage())
    page.testForm.guildId = ''
    await page.handleSendTest()
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: '请先选择服务器/频道' }))

    page.testForm.guildId = 'g1'
    page.testForm.subChannelId = 'c1'
    page.testForm.content = 'hello'
    botWs.sendMessage.mockResolvedValue({ success: true })
    await page.handleSendTest()
    expect(botWs.sendMessage).toHaveBeenCalledWith({
      targetId: 'c1',
      content: 'hello',
      messageType: 'channel',
    })
    expect(page.testForm.content).toBe('')
  })
})

describe('useTopicVotesPage', () => {
  it('loads votes with filters and submits normalized topics', async () => {
    const { useTopicVotesPage } = await import('../../../app/composables/useTopicVotesPage')
    const tournament = ref({ topicPool: '["旧辩题"]', groupCount: 3 })
    const page = await runComposable(() => useTopicVotesPage(), { tournament })

    page.filterStatus.value = 'open'
    page.filterScope.value = 'tournament'
    await page.loadVotes()
    expect(topicVoteApi.getTopicVotes).toHaveBeenCalledWith('t1', {
      status: 'open',
      matchId: 'none',
    })

    page.formData.title = ' 辩题投票 '
    page.formData.topics = [{ text: ' A ' }, { text: 'A' }, { affirmative: '正', negative: '反' }]
    page.formData.allowedVoters = ['debater', 'judge']
    topicVoteApi.createTopicVote.mockResolvedValue({})
    await page.handleSubmit()

    expect(topicVoteApi.createTopicVote).toHaveBeenCalledTimes(1)
    const payload = topicVoteApi.createTopicVote.mock.calls[0]![1] as {
      title: string
      topics: unknown[]
    }
    expect(payload.title).toBe('辩题投票')
    expect(payload.topics).toHaveLength(2)
    expect(page.activeTab.value).toBe('list')
  })

  it('opens draw lots state from tournament topic pool', async () => {
    const { useTopicVotesPage } = await import('../../../app/composables/useTopicVotesPage')
    const tournament = ref({ topicPool: '[{"pro":"正","con":"反"}]', groupCount: 4 })
    const page = await runComposable(() => useTopicVotesPage(), { tournament })
    page.libUseInVote({
      id: 'lib-1',
      affirmative: '正方',
      negative: '反方',
      category: '政策辩',
    })
    expect(page.activeTab.value).toBe('create')
    expect(page.formData.topics.at(-1)?.sourceTopicId).toBe('lib-1')
  })
})

describe('useSchedulePage', () => {
  const tournament = ref({
    name: '春季赛',
    format: 'single_elimination',
    teams: ['Alpha', 'Beta', 'Gamma', 'Delta'],
    judges: [{ name: 'Judge A' }],
    bestDebaterMode: 'both' as const,
  })

  it('derives team list, format display and bracket view', async () => {
    const { useSchedulePage } = await import('../../../app/composables/useSchedulePage')
    const page = await runComposable(() => useSchedulePage(), { tournament })
    expect(page.teamList.value).toEqual(['Alpha', 'Beta', 'Gamma', 'Delta'])
    expect(page.formatDisplay.value.text).toBe('单败淘汰赛')
    expect(page.viewMode.value).toBe('bracket')
    expect(page.teamItems.value[0]).toEqual({ label: 'Alpha', value: 'Alpha' })
    expect(page.judgeItems.value[0]).toEqual({ label: 'Judge A', value: 'Judge A' })
  })

  it('generates schedule with normalized team seeds', async () => {
    const { useSchedulePage } = await import('../../../app/composables/useSchedulePage')
    const page = await runComposable(() => useSchedulePage(), { tournament })
    tournamentApi.getMatches.mockResolvedValue([])
    tournamentApi.generateMatches.mockResolvedValue({
      data: { formatLabel: '单败淘汰赛', totalMatches: 3 },
    })
    await page.handleGenerate()
    expect(tournamentApi.generateMatches).toHaveBeenCalledTimes(1)
    const [tournamentId, payload] = tournamentApi.generateMatches.mock.calls[0] as [
      string,
      { teams: Array<{ name: string; seed: number }>; format: string },
    ]
    expect(tournamentId).toBe('t1')
    expect(payload.format).toBe('single_elimination')
    expect(payload.teams).toEqual([
      { name: 'Alpha', seed: 1 },
      { name: 'Beta', seed: 2 },
      { name: 'Gamma', seed: 3 },
      { name: 'Delta', seed: 4 },
    ])
    expect(page.showGenerateModal.value).toBe(false)
  })

  it('does not report delete success when the write fails', async () => {
    const { useSchedulePage } = await import('../../../app/composables/useSchedulePage')
    const page = await runComposable(() => useSchedulePage(), { tournament })
    g.confirm = () => true
    tournamentApi.deleteMatch.mockRejectedValue({ data: { statusMessage: '删除失败' } })
    toastAdd.mockClear()

    await page.handleDeleteMatch({
      id: 'm1',
      teamA: 'Alpha',
      teamB: 'Beta',
      status: 'pending',
      version: 1,
    })

    expect(toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({ title: '删除失败', color: 'error' }),
    )
    expect(toastAdd).not.toHaveBeenCalledWith(expect.objectContaining({ title: '比赛已删除' }))
    expect(tournamentApi.getMatches).not.toHaveBeenCalled()
  })
})
