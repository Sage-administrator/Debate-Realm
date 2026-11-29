/**
 * useTournamentResult — 赛果页数据加载与派生状态（Phase 5：从 result.vue 抽出）
 *
 * 仅承载请求与状态编排，筛选/分组/CSV 等纯逻辑见 app/utils/tournamentResult.ts。
 */
import { computed, onMounted, ref } from 'vue'
import {
  buildStandingsCsv,
  buildStandingsCsvFilename,
  computeResultMatchStatusStats,
  filterResultMatches,
  getSubmissionCountByMatch,
  groupResultMatchesByRound,
  type ResultStandingsData,
  type ScoreStatsData,
  type ScoreTemplateSummary,
  type TournamentDetail,
  type TournamentResultMatch,
} from '../utils/tournamentResult'

export function useTournamentResult() {
  const route = useRoute()
  const authStore = useAuthStore()

  const tournamentId = computed(() => route.params.id as string)

  const stats = ref<ResultStandingsData | null>(null)
  const matches = ref<TournamentResultMatch[]>([])
  const loading = ref(true)

  const searchQuery = ref('')
  const statusFilter = ref('all')

  const tournamentDetail = ref<TournamentDetail | null>(null)
  const scoreTemplate = ref<ScoreTemplateSummary | null>(null)
  const scoreStats = ref<ScoreStatsData | null>(null)
  const activeTab = ref<'stats' | 'design'>('stats')

  const filteredMatches = computed(() =>
    filterResultMatches(matches.value, statusFilter.value, searchQuery.value),
  )

  const matchesByRound = computed(() => groupResultMatchesByRound(filteredMatches.value))

  const statusStats = computed(() => computeResultMatchStatusStats(matches.value))

  const submissionCountByMatch = computed(() => getSubmissionCountByMatch(scoreStats.value))

  const canDesign = computed(() => {
    const role = authStore.user?.role
    if (role === 'system_admin') return true
    // UserInfo 中主键字段是 id 而非 userId
    if (role === 'admin') return tournamentDetail.value?.team?.adminId === authStore.user?.id
    return false
  })

  async function loadStats() {
    try {
      const res = await fetch(`/api/tournaments/${tournamentId.value}/standings`, {
        headers: { Authorization: `Bearer ${authStore.token}` },
      })
      const data = await res.json()
      if (data.success) {
        stats.value = data.data
      }
    } catch (error) {
      console.error('加载统计数据失败:', error)
    }
  }

  async function loadMatches() {
    try {
      const res = await fetch(`/api/tournaments/${tournamentId.value}/matches`, {
        headers: { Authorization: `Bearer ${authStore.token}` },
      })
      const data = await res.json()
      // 防御：接口在鉴权失败时返回错误对象而非数组，直接赋值会导致后续
      // matches.value.filter(...) 抛 TypeError，进而整页渲染崩溃（内容区空白）
      matches.value = Array.isArray(data) ? (data as TournamentResultMatch[]) : []
    } catch (error) {
      console.error('加载比赛列表失败:', error)
      matches.value = []
    }
  }

  // 获取赛事详情（含 team.adminId，用于 canDesign 判定）
  // ⚠️ 必须带 Authorization：getUserFromEventWithSession 实际只认 Bearer 令牌，
  // 不读 cookie。缺失令牌会 401，导致 tournamentDetail 为空，admin 拥有者看不到入口。
  async function loadTournamentDetail() {
    try {
      const res = await fetch(`/api/tournaments/${tournamentId.value}`, {
        headers: { Authorization: `Bearer ${authStore.token}` },
      })
      if (res.ok) tournamentDetail.value = await res.json()
    } catch {
      tournamentDetail.value = null
    }
  }

  // 加载评分问卷模板与统计
  async function loadScoreData() {
    try {
      const [listRes, statsRes] = await Promise.all([
        fetch(`/api/tournaments/${tournamentId.value}/questionnaires?sourceType=match_score`, {
          headers: { Authorization: `Bearer ${authStore.token}` },
        }),
        fetch(`/api/tournaments/${tournamentId.value}/match-score-stats`, {
          headers: { Authorization: `Bearer ${authStore.token}` },
        }),
      ])
      const list = await listRes.json()
      scoreTemplate.value = Array.isArray(list) ? list[0] || null : null
      const scoreStatsResponse = await statsRes.json()
      scoreStats.value = scoreStatsResponse?.success ? scoreStatsResponse : null
    } catch (error) {
      console.error('加载评分问卷数据失败:', error)
    }
  }

  function exportStandingsCSV() {
    if (!stats.value?.standings?.length) {
      alert('暂无数据可导出')
      return
    }

    const csvContent = buildStandingsCsv(stats.value.standings)

    // 添加 BOM 以支持中文
    const BOM = '\uFEFF'
    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)

    link.href = url
    link.download = buildStandingsCsvFilename(stats.value.tournament?.name)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  onMounted(() => {
    loading.value = true
    Promise.all([loadStats(), loadMatches(), loadTournamentDetail(), loadScoreData()]).finally(
      () => {
        loading.value = false
      },
    )
  })

  return {
    tournamentId,
    stats,
    matches,
    loading,
    searchQuery,
    statusFilter,
    tournamentDetail,
    scoreTemplate,
    scoreStats,
    activeTab,
    filteredMatches,
    matchesByRound,
    statusStats,
    submissionCountByMatch,
    canDesign,
    loadScoreData,
    exportStandingsCSV,
  }
}
