/**
 * useSchedulePage — 赛程页状态与操作（Phase 5：从 schedule.vue 抽出）
 *
 * 纯逻辑（分组、视图、CSV、赛制估算）见 app/utils/schedulePage.ts。
 */
import { computed, inject, onMounted, ref, type Ref } from 'vue'
import {
  TOURNAMENT_FORMATS,
  buildScheduleCsv,
  extractNameList,
  getScheduleFormatDisplay,
  getScheduleViewMode,
  groupScheduleMatchesByRound,
  parseTopicPool,
  parseTopicPoolCsv,
  resolveScheduleErrorMessage,
  toBracketMatches,
  type ScheduleFormatOption,
  type ScheduleMatch,
  type TopicPoolEntry,
} from '../utils/schedulePage'

interface ScheduleTournament {
  name?: string
  format?: string
  teams?: unknown[]
  judges?: unknown[]
  bestDebaterMode?: 'both' | 'winner_only'
  topicPool?: unknown
  groupCount?: number
}

interface ScheduleForm {
  round: string
  orderNum: number
  teamA?: string
  teamB?: string
  scheduledAt: string
}

interface ResultForm {
  scoreA: number
  scoreB: number
  winner: 'A' | 'B' | 'draw'
  bestDebaterA: string
  bestDebaterB: string
  judge: string
}

interface GenerateForm {
  format: ScheduleFormatOption['value']
  seedMethod: 'random' | 'rating' | 'name'
  roundRobinMode: 'single' | 'double'
  enableRevivalFinal: boolean
  rounds: number
  pairingAlgo: 'standard' | 'simplified'
  groupSize: number
  promotePerGroup: number
  clearExisting: boolean
}

interface DrawLotsForm {
  topicPool: TopicPoolEntry[]
  newTopicPro: string
  newTopicCon: string
  groupCount: number
}

interface ResultSettingsForm {
  bestDebaterMode: 'both' | 'winner_only'
}

export function useSchedulePage() {
  const route = useRoute()
  const toast = useToast()
  const authStore = useAuthStore()
  const {
    updateTournamentTeams,
    updateTournamentJudges,
    getMatches,
    createMatch,
    updateMatch,
    deleteMatch,
    restoreMatch,
    submitResult,
    generateMatches,
    drawLots,
  } = useTournament()

  const tournament = inject<Ref<ScheduleTournament>>('tournament')!
  const matches = ref<ScheduleMatch[]>([])
  const tournamentId = computed(() => route.params.id as string)

  // ─── 参赛队伍 / 评委 在线编辑 ───────────────────────────────────────
  const editingTeams = ref(false)
  const editingJudges = ref(false)
  const newTeamInput = ref('')
  const newJudgeInput = ref('')
  const savingTeams = ref(false)
  const savingJudges = ref(false)

  const teamList = computed<string[]>(() => extractNameList(tournament.value?.teams))
  const judgeList = computed<string[]>(() => extractNameList(tournament.value?.judges))
  const teamItems = computed(() => teamList.value.map((name) => ({ label: name, value: name })))
  // ponytail: 保持原页面对 judges 对象数组的读取方式
  const judgeItems = computed(() =>
    ((tournament.value?.judges || []) as Array<{ name: string }>).map((judge) => ({
      label: judge.name,
      value: judge.name,
    })),
  )

  function addTeam() {
    const name = newTeamInput.value.trim()
    if (!name) return
    if (teamList.value.includes(name)) {
      toast.add({ title: '该队伍名称已存在', color: 'warning' })
      return
    }
    if (tournament.value) {
      if (!Array.isArray(tournament.value.teams)) tournament.value.teams = []
      tournament.value.teams.push(name)
    }
    newTeamInput.value = ''
  }

  function removeTeam(index: number) {
    if (!tournament.value?.teams) return
    const teams = tournament.value.teams
    if (Array.isArray(teams) && typeof teams[0] === 'string') {
      teams.splice(index, 1)
    } else if ((teams[index] as { name?: unknown } | undefined)?.name !== undefined) {
      teams.splice(index, 1)
    }
  }

  async function saveTeams() {
    savingTeams.value = true
    try {
      await updateTournamentTeams(tournamentId.value, teamList.value)
      toast.add({ title: '队伍已保存', color: 'success' })
      editingTeams.value = false
    } catch (error) {
      toast.add({ title: resolveScheduleErrorMessage(error, '保存失败'), color: 'error' })
    } finally {
      savingTeams.value = false
    }
  }

  function cancelEditTeams() {
    editingTeams.value = false
    newTeamInput.value = ''
  }

  function addJudge() {
    const name = newJudgeInput.value.trim()
    if (!name) return
    if (judgeList.value.includes(name)) {
      toast.add({ title: '该评委已存在', color: 'warning' })
      return
    }
    if (tournament.value) {
      if (!Array.isArray(tournament.value.judges)) tournament.value.judges = []
      tournament.value.judges.push(name)
    }
    newJudgeInput.value = ''
  }

  function removeJudge(index: number) {
    if (!tournament.value?.judges) return
    const judges = tournament.value.judges
    if (Array.isArray(judges) && typeof judges[0] === 'string') {
      judges.splice(index, 1)
    } else if ((judges[index] as { name?: unknown } | undefined)?.name !== undefined) {
      judges.splice(index, 1)
    }
  }

  async function saveJudges() {
    savingJudges.value = true
    try {
      await updateTournamentJudges(tournamentId.value, judgeList.value)
      toast.add({ title: '评委已保存', color: 'success' })
      editingJudges.value = false
    } catch (error) {
      toast.add({ title: resolveScheduleErrorMessage(error, '保存失败'), color: 'error' })
    } finally {
      savingJudges.value = false
    }
  }

  function cancelEditJudges() {
    editingJudges.value = false
    newJudgeInput.value = ''
  }

  // ─── 前端乐观锁 ─────────────────────────────────────────────────────
  const matchLocks = ref<Set<string>>(new Set())

  function isMatchLocked(matchId: string): boolean {
    return matchLocks.value.has(matchId)
  }
  function lockMatch(matchId: string) {
    matchLocks.value.add(matchId)
  }
  function unlockMatch(matchId: string) {
    matchLocks.value.delete(matchId)
  }

  async function withMatchLock<T>(
    matchId: string,
    fn: () => Promise<T>,
    opName: string,
  ): Promise<T | null> {
    lockMatch(matchId)
    try {
      return await fn()
    } catch (error) {
      toast.add({
        title: resolveScheduleErrorMessage(error, `${opName}失败`),
        color: 'error',
      })
      return null
    } finally {
      unlockMatch(matchId)
    }
  }

  // ─── 分组 / 视图 ────────────────────────────────────────────────────
  const matchesByRound = computed(() => groupScheduleMatchesByRound(matches.value))
  const viewMode = computed(() => getScheduleViewMode(tournament.value?.format))
  const formatDisplay = computed(() =>
    getScheduleFormatDisplay(tournament.value?.format, matches.value.length),
  )
  const forceListView = ref(false)
  const bracketMatches = computed(() => toBracketMatches(matches.value, tournament.value?.format))

  // ─── 创建比赛 ────────────────────────────────────────────────────────
  const showCreateModal = ref(false)
  const createForm = ref<ScheduleForm>({
    round: '第1轮',
    orderNum: 1,
    teamA: undefined,
    teamB: undefined,
    scheduledAt: '',
  })

  function openCreateModal() {
    const currentMaxOrder = matches.value
      .filter((match) => String(match.round) === createForm.value.round)
      .reduce((max, match) => Math.max(max, match.orderNum || 0), 0)
    createForm.value.orderNum = currentMaxOrder + 1
    createForm.value.teamA = undefined
    createForm.value.teamB = undefined
    createForm.value.scheduledAt = ''
    showCreateModal.value = true
  }

  function switchToManualAdd() {
    showGenerateModal.value = false
    openCreateModal()
  }

  async function handleCreateMatch() {
    const form = createForm.value
    if (!form.teamA || !form.teamB) {
      toast.add({ title: '请填写两支队伍名称', color: 'error' })
      return
    }
    if (form.teamA.trim() === form.teamB.trim()) {
      toast.add({ title: '两支队伍不能相同', color: 'error' })
      return
    }
    const result = await withMatchLock(
      `create_${Date.now()}`,
      () =>
        createMatch(tournamentId.value, {
          round: form.round,
          orderNum: form.orderNum,
          teamA: form.teamA!,
          teamB: form.teamB!,
          scheduledAt: form.scheduledAt || undefined,
        }),
      '创建比赛',
    )

    if (result) {
      toast.add({ title: '比赛创建成功', color: 'success' })
      showCreateModal.value = false
      await loadMatches()
    }
  }

  // ─── 编辑比赛 ────────────────────────────────────────────────────────
  const showEditModal = ref(false)
  const editingMatch = ref<ScheduleMatch | null>(null)
  const editForm = ref<ScheduleForm>({
    round: '',
    orderNum: 1,
    teamA: undefined,
    teamB: undefined,
    scheduledAt: '',
  })

  function openEditModal(match: ScheduleMatch) {
    if (isMatchLocked(match.id)) {
      toast.add({ title: '该比赛正在处理中，请稍候', color: 'warning' })
      return
    }
    editingMatch.value = match
    editForm.value = {
      round: String(match.round ?? ''),
      orderNum: match.orderNum || 1,
      teamA: match.teamA || undefined,
      teamB: match.teamB || undefined,
      scheduledAt: match.scheduledAt ? new Date(match.scheduledAt).toISOString().slice(0, 16) : '',
    }
    showEditModal.value = true
  }

  async function handleEditMatch() {
    const form = editForm.value
    if (form.teamA && form.teamB && form.teamA.trim() === form.teamB.trim()) {
      toast.add({ title: '两支队伍不能相同', color: 'error' })
      return
    }
    const match = editingMatch.value
    if (!match) return
    const result = await withMatchLock(
      match.id,
      () =>
        updateMatch(match.id, {
          round: form.round,
          orderNum: form.orderNum,
          teamA: form.teamA || null,
          teamB: form.teamB || null,
          scheduledAt: form.scheduledAt || undefined,
        }),
      '更新比赛',
    )

    if (result) {
      toast.add({ title: '比赛信息已更新', color: 'success' })
      showEditModal.value = false
      editingMatch.value = null
      await loadMatches()
    }
  }

  // ─── 录入比分 ────────────────────────────────────────────────────────
  const showResultModal = ref(false)
  const resultMatch = ref<ScheduleMatch | null>(null)
  const resultForm = ref<ResultForm>({
    scoreA: 0,
    scoreB: 0,
    winner: 'A',
    bestDebaterA: '',
    bestDebaterB: '',
    judge: '',
  })

  function openResultModal(match: ScheduleMatch) {
    if (isMatchLocked(match.id)) {
      toast.add({ title: '该比赛正在处理中，请稍候', color: 'warning' })
      return
    }
    resultMatch.value = match
    resultForm.value = {
      scoreA: match.scoreA || 0,
      scoreB: match.scoreB || 0,
      winner: match.winner ? (match.winner === match.teamA ? 'A' : 'B') : 'A',
      bestDebaterA: match.bestDebaterA || '',
      bestDebaterB: match.bestDebaterB || '',
      judge: match.judge || '',
    }
    showResultModal.value = true
  }

  async function handleSubmitResult() {
    const match = resultMatch.value
    if (!match) return
    const { scoreA, scoreB, winner, bestDebaterA, bestDebaterB, judge } = resultForm.value
    let finalWinner = winner
    if (scoreA > scoreB) finalWinner = 'A'
    else if (scoreB > scoreA) finalWinner = 'B'

    const result = await withMatchLock(
      match.id,
      () =>
        submitResult(
          match.id,
          finalWinner,
          scoreA,
          scoreB,
          bestDebaterA || null,
          bestDebaterB || null,
          judge || null,
        ),
      '录入比分',
    )

    if (result) {
      let message = '比分录入成功'
      if (result.data?.advanced?.advanced) message += '，胜者已自动晋级下一轮'
      toast.add({ title: message, color: 'success' })
      showResultModal.value = false
      resultMatch.value = null
      await loadMatches()
    }
  }

  // ─── 删除 / 恢复 / 撤销 ──────────────────────────────────────────────
  async function handleDeleteMatch(match: ScheduleMatch) {
    if (isMatchLocked(match.id)) {
      toast.add({ title: '该比赛正在处理中，请稍候', color: 'warning' })
      return
    }
    if (!confirm(`确定删除比赛 "${match.teamA} vs ${match.teamB}"？`)) return
    if (match.status === 'finished') {
      if (!confirm('⚠️ 该比赛已完赛，删除后将无法恢复晋级关系。确认删除？')) return
    }

    const result = await withMatchLock(
      match.id,
      async () => {
        await deleteMatch(match.id, match.version || 1)
        return true
      },
      '删除比赛',
    )

    if (!result) return
    toast.add({ title: '比赛已删除', color: 'success' })
    await loadMatches()
  }

  async function handleRestoreMatch(match: ScheduleMatch) {
    if (isMatchLocked(match.id)) {
      toast.add({ title: '该比赛正在处理中，请稍候', color: 'warning' })
      return
    }
    if (!confirm(`确定恢复比赛 "${match.teamA} vs ${match.teamB}"？`)) return

    const result = await withMatchLock(
      match.id,
      () => restoreMatch(match.id, match.version || 1),
      '恢复比赛',
    )

    if (result) {
      toast.add({ title: '比赛已恢复', color: 'success' })
      await loadMatches()
    }
  }

  async function handleReopenMatch() {
    toast.add({ title: '该功能开发中', color: 'info' })
  }

  // ─── 自动生成赛程 ────────────────────────────────────────────────────
  const showGenerateModal = ref(false)
  const generateForm = ref<GenerateForm>({
    format: 'single_elimination',
    seedMethod: 'rating',
    roundRobinMode: 'single',
    enableRevivalFinal: false,
    rounds: 4,
    pairingAlgo: 'simplified',
    groupSize: 4,
    promotePerGroup: 2,
    clearExisting: true,
  })

  function openGenerateModal() {
    showGenerateModal.value = true
  }

  async function handleGenerate() {
    const rawTeams = teamList.value
    if (rawTeams.length < 2) {
      toast.add({ title: '至少需要 2 支队伍', color: 'error' })
      return
    }
    if (generateForm.value.format === 'page_playoff' && rawTeams.length !== 4) {
      toast.add({ title: '佩寄制需要恰好 4 支队伍', color: 'warning' })
    }

    const generatingId = `generate_${Date.now()}`
    lockMatch(generatingId)
    try {
      const teams = rawTeams.map((name, index) => ({ name, seed: index + 1 }))
      const result = (await generateMatches(tournamentId.value, {
        format: generateForm.value.format,
        teams,
        seedMethod: generateForm.value.seedMethod,
        roundRobinMode: generateForm.value.roundRobinMode,
        enableRevivalFinal: generateForm.value.enableRevivalFinal,
        rounds: generateForm.value.rounds,
        pairingAlgo: generateForm.value.pairingAlgo,
        groupSize: generateForm.value.groupSize,
        promotePerGroup: generateForm.value.promotePerGroup,
        clearExisting: generateForm.value.clearExisting,
      })) as { data: { formatLabel: string; totalMatches: number } }

      toast.add({
        title: `赛程生成成功：${result.data.formatLabel}，共 ${result.data.totalMatches} 场比赛`,
        color: 'success',
      })
      showGenerateModal.value = false
      forceListView.value = false
      await loadAll()

      const format = generateForm.value.format
      if (format === 'single_elimination' || format === 'double_elimination') {
        toast.add({ title: '提示：录入比赛结果后，胜者将自动填入下一轮对阵', color: 'info' })
      } else if (format === 'round_robin') {
        toast.add({ title: '提示：循环赛按积分排名，可在积分榜查看', color: 'info' })
      } else if (format === 'group_knockout') {
        toast.add({ title: '提示：先进行小组循环赛，每组前 2 名进入淘汰赛', color: 'info' })
      } else if (format === 'swiss') {
        toast.add({ title: '提示：瑞士制每轮按积分重新配对，无需淘汰', color: 'info' })
      } else if (format === 'page_playoff') {
        toast.add({ title: '提示：佩寄制按 R1→R2/R3→R4 决赛顺序进行', color: 'info' })
      }
    } catch (error) {
      toast.add({ title: resolveScheduleErrorMessage(error, '赛程生成失败'), color: 'error' })
    } finally {
      unlockMatch(generatingId)
    }
  }

  // ─── 数据加载 ───────────────────────────────────────────────────────
  async function loadMatches() {
    try {
      matches.value = ((await getMatches(tournamentId.value)) || []) as ScheduleMatch[]
    } catch (error) {
      toast.add({ title: resolveScheduleErrorMessage(error, '加载赛程失败'), color: 'error' })
    }
  }

  async function loadAll() {
    await loadMatches()
  }

  // ─── 导出赛程 CSV ───────────────────────────────────────────────────
  function exportSchedule() {
    if (!matches.value || matches.value.length === 0) {
      toast.add({ title: '暂无赛程数据可导出', color: 'error' })
      return
    }
    const { content, fileName, count } = buildScheduleCsv(matches.value, tournament.value?.name)
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.add({ title: `已导出 ${count} 场比赛`, color: 'success' })
  }

  // ─── 抽签管理 ───────────────────────────────────────────────────────
  const showDrawLotsModal = ref(false)
  const drawLotsForm = ref<DrawLotsForm>({
    topicPool: [],
    newTopicPro: '',
    newTopicCon: '',
    groupCount: 2,
  })

  function openDrawLotsModal() {
    drawLotsForm.value = {
      topicPool: parseTopicPool(tournament.value?.topicPool),
      newTopicPro: '',
      newTopicCon: '',
      groupCount: tournament.value?.groupCount || 2,
    }
    showDrawLotsModal.value = true
  }

  function addTopic() {
    const pro = drawLotsForm.value.newTopicPro.trim()
    const con = drawLotsForm.value.newTopicCon.trim()
    if (!pro || !con) {
      toast.add({ title: '请填写正方和反方辩题', color: 'warning' })
      return
    }
    if (drawLotsForm.value.topicPool.some((topic) => topic.pro === pro)) {
      toast.add({ title: '该辩题已存在', color: 'warning' })
      return
    }
    drawLotsForm.value.topicPool.push({ pro, con })
    drawLotsForm.value.newTopicPro = ''
    drawLotsForm.value.newTopicCon = ''
  }

  function removeTopic(index: number) {
    drawLotsForm.value.topicPool.splice(index, 1)
  }

  function downloadTopicTemplate() {
    const csvLines = [
      '正方辩题,反方辩题',
      '人工智能利大于弊,人工智能弊大于利',
      '顺境更利于人的成长,逆境更利于人的成长',
      '科技使人更幸福,科技使人更焦虑',
      '读万卷书不如行万里路,行万里路不如读万卷书',
    ]
    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
      type: 'text/csv;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = '辩题库模板.csv'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.add({ title: 'CSV模板已下载', color: 'success' })
  }

  function handleTopicCsvUpload(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (loadEvent) => {
      const text = loadEvent.target?.result as string
      try {
        const parsed = parseTopicPoolCsv(text)
        if (parsed.isEmpty) {
          toast.add({ title: 'CSV文件为空', color: 'error' })
          return
        }
        let addedCount = 0
        let skipCount = parsed.skipped
        for (const row of parsed.rows) {
          if (drawLotsForm.value.topicPool.some((topic) => topic.pro === row.pro)) {
            skipCount++
            continue
          }
          drawLotsForm.value.topicPool.push(row)
          addedCount++
        }
        toast.add({
          title: `导入完成：新增 ${addedCount} 道${skipCount > 0 ? `，跳过 ${skipCount} 道` : ''}`,
          color: addedCount > 0 ? 'success' : 'warning',
        })
      } catch {
        toast.add({ title: 'CSV解析失败', color: 'error' })
      }
    }
    reader.onerror = () => {
      toast.add({ title: '文件读取失败', color: 'error' })
    }
    reader.readAsText(file, 'UTF-8')
  }

  async function runDrawLots(drawType: 'groups' | 'topics_sides' | 'all') {
    if (drawType !== 'groups' && drawLotsForm.value.topicPool.length === 0) {
      toast.add({ title: '请先添加至少一个辩题', color: 'warning' })
      return
    }
    if (drawType === 'groups' && drawLotsForm.value.groupCount < 2) {
      toast.add({ title: '分组数量至少为 2', color: 'warning' })
      return
    }

    try {
      const result = await drawLots(tournamentId.value, {
        drawType,
        topicPool: drawLotsForm.value.topicPool,
        groupCount: drawLotsForm.value.groupCount,
      })
      toast.add({ title: '抽签成功', description: result.info || '', color: 'success' })
      await loadAll()
    } catch (error) {
      toast.add({ title: resolveScheduleErrorMessage(error, '抽签失败'), color: 'error' })
    }
  }

  // ─── 佳辩设置 ───────────────────────────────────────────────────────
  const showResultSettingsModal = ref(false)
  const resultSettingsForm = ref<ResultSettingsForm>({
    bestDebaterMode: 'both',
  })

  function openResultSettingsModal() {
    resultSettingsForm.value = {
      bestDebaterMode: tournament.value?.bestDebaterMode || 'both',
    }
    showResultSettingsModal.value = true
  }

  async function saveResultSettings() {
    try {
      await $fetch(`/api/tournaments/${tournamentId.value}/result-settings`, {
        method: 'POST',
        body: { bestDebaterMode: resultSettingsForm.value.bestDebaterMode },
        headers: { Authorization: `Bearer ${authStore.token}` },
      })
      if (tournament.value) {
        tournament.value.bestDebaterMode = resultSettingsForm.value.bestDebaterMode
      }
      toast.add({ title: '佳辩设置已保存', color: 'success' })
      showResultSettingsModal.value = false
    } catch (error) {
      toast.add({
        title: resolveScheduleErrorMessage(error, '保存失败', true),
        color: 'error',
      })
    }
  }

  onMounted(() => loadMatches())

  return {
    tournament,
    tournamentId,
    matches,
    editingTeams,
    editingJudges,
    newTeamInput,
    newJudgeInput,
    savingTeams,
    savingJudges,
    teamList,
    judgeList,
    teamItems,
    judgeItems,
    addTeam,
    removeTeam,
    saveTeams,
    cancelEditTeams,
    addJudge,
    removeJudge,
    saveJudges,
    cancelEditJudges,
    matchLocks,
    isMatchLocked,
    matchesByRound,
    viewMode,
    formatDisplay,
    forceListView,
    bracketMatches,
    showCreateModal,
    createForm,
    openCreateModal,
    switchToManualAdd,
    handleCreateMatch,
    showEditModal,
    editingMatch,
    editForm,
    openEditModal,
    handleEditMatch,
    showResultModal,
    resultMatch,
    resultForm,
    openResultModal,
    handleSubmitResult,
    handleDeleteMatch,
    handleRestoreMatch,
    handleReopenMatch,
    showGenerateModal,
    generateForm,
    openGenerateModal,
    handleGenerate,
    loadMatches,
    loadAll,
    exportSchedule,
    showDrawLotsModal,
    drawLotsForm,
    openDrawLotsModal,
    addTopic,
    removeTopic,
    downloadTopicTemplate,
    handleTopicCsvUpload,
    runDrawLots,
    showResultSettingsModal,
    resultSettingsForm,
    openResultSettingsModal,
    saveResultSettings,
    TOURNAMENT_FORMATS,
  }
}
