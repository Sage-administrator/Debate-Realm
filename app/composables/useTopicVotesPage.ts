/**
 * useTopicVotesPage — 辩题投票页状态与操作（Phase 5：从 topic-votes.vue 抽出）
 *
 * 纯逻辑（CSV、展示文本、汇总、链接等）见 app/utils/topicVotesPage.ts。
 */
import { computed, inject, onMounted, reactive, ref, watch, type Ref } from 'vue'
import {
  DEFAULT_ALLOWED_VOTERS,
  buildTopicCsvTemplate,
  buildVoteLink,
  formatDeadlineForEditor,
  isDuplicateTopic,
  mapVoteTopicsToFormTopics,
  normalizeVoteTopics,
  parseTopicCsvImport,
  parseVoterTypes,
  resolveTopicVoteErrorMessage,
  summarizeVotes,
  topicFromLibrary,
  type DebateTopicItem,
  type TopicImportResult,
  type TopicImportRow,
  type TopicVoteItem,
  type TopicVoteStatsData,
  type TopicVoteTopic,
} from '../utils/topicVotesPage'

interface MatchOption {
  id: string
  round?: number | string | null
  teamA?: string | null
  teamB?: string | null
}

interface TopicVoteForm {
  title: string
  description: string
  topics: TopicVoteTopic[]
  matchId: string
  allowedVoters: string[]
  multipleChoice: boolean
  deadline: string
  showResults: boolean
  status: 'draft' | 'open' | 'closed'
}

export function useTopicVotesPage() {
  const route = useRoute()
  const toast = useToast()
  const { getMatches } = useTournament()
  const { getTopicVotes, createTopicVote, updateTopicVote, deleteTopicVote, getVoteStats } =
    useTopicVote()
  const { listTopics, createTopic, updateTopic, deleteTopic, importTopics } = useDebateTopic()

  const tournament = inject<Ref<unknown> | null>('tournament', null)
  const tournamentId = computed(() => route.params.id as string)

  const matches = ref<MatchOption[]>([])
  const votes = ref<TopicVoteItem[]>([])

  // 当前激活的 Tab：list 投票问卷列表 / create 创建或编辑投票问卷 / library 辩题库
  const activeTab = ref<'list' | 'create' | 'library'>('list')

  // 筛选条件：状态、范围（赛事级/场次级）
  // 'all' 表示不筛选（reka-ui 不允许 SelectItem value 为空字符串，故用 'all' 占位）
  const filterStatus = ref('all')
  const filterScope = ref('all')

  // 正在编辑的投票 ID（null 表示新建）
  const editingId = ref<string | null>(null)
  const saving = ref(false)
  const formData = reactive<TopicVoteForm>({
    title: '',
    description: '',
    topics: [{ text: '' }],
    matchId: '',
    allowedVoters: [...DEFAULT_ALLOWED_VOTERS],
    multipleChoice: false,
    deadline: '',
    showResults: true,
    status: 'open',
  })

  // 辩题库选择器弹窗
  const pickerOpen = ref(false)

  // ═══════════ 辩题库 Tab ═══════════
  const libTopics = ref<DebateTopicItem[]>([])
  const libLoading = ref(false)
  const libLoaded = ref(false)
  const libSearch = ref('')
  const libCategory = ref('all')

  const libCategories = computed(() => {
    const set = new Set<string>()
    for (const topic of libTopics.value) if (topic.category) set.add(topic.category)
    return Array.from(set)
  })

  const libFormOpen = ref(false)
  const libEditingId = ref<string | null>(null)
  const libSaving = ref(false)
  const libForm = reactive({
    affirmative: '',
    negative: '',
    category: '',
    note: '',
  })

  const libDeleteOpen = ref(false)
  const libDeleteTarget = ref<DebateTopicItem | null>(null)

  // ═══════════ CSV 导入 ═══════════
  const importOpen = ref(false)
  const importFile = ref<File | null>(null)
  const importParsed = ref<TopicImportRow[]>([])
  const importInvalid = ref(0)
  const importBusy = ref(false)
  const importResult = ref<TopicImportResult | null>(null)

  // 统计/删除弹窗
  const statsModal = ref(false)
  const statsData = ref<TopicVoteStatsData | null>(null)
  const loadingStats = ref(false)
  const deleteModalOpen = ref(false)
  const deleteTarget = ref<TopicVoteItem | null>(null)

  const voteQuestionTypeLabel = computed(() => (formData.multipleChoice ? '多选题' : '单选题'))
  const summaryStats = computed(() => summarizeVotes(votes.value))

  async function loadData() {
    try {
      matches.value = (await getMatches(tournamentId.value)) as MatchOption[]
      await loadVotes()
    } catch (e) {
      toast.add({ title: resolveTopicVoteErrorMessage(e, '加载失败'), color: 'error' })
    }
  }

  async function loadVotes() {
    try {
      const params: { status?: string; matchId?: string } = {}
      if (filterStatus.value && filterStatus.value !== 'all') params.status = filterStatus.value
      // 赛事级投票：matchId 为 none（即无关联场次）
      if (filterScope.value === 'tournament') params.matchId = 'none'
      votes.value = (await getTopicVotes(tournamentId.value, params)) as TopicVoteItem[]
    } catch (e) {
      toast.add({ title: resolveTopicVoteErrorMessage(e, '加载投票问卷列表失败'), color: 'error' })
    }
  }

  // 从辩题库/选择器拉取辩题到候选列表
  function onPickTopic(item: DebateTopicItem & { sourceTopicId?: string | null }) {
    const candidate = topicFromLibrary(item)
    if (isDuplicateTopic(formData.topics, candidate)) {
      toast.add({ title: '该辩题已在候选列表中', color: 'warning' })
      return
    }
    formData.topics.push(candidate)
    toast.add({ title: '已加入候选辩题', color: 'success' })
  }

  async function loadLibrary() {
    libLoading.value = true
    try {
      const res = await listTopics(tournamentId.value, {
        search: libSearch.value.trim() || undefined,
        category: libCategory.value !== 'all' ? libCategory.value : undefined,
      })
      libTopics.value = (res.topics || []) as DebateTopicItem[]
      libLoaded.value = true
    } catch (e) {
      toast.add({ title: resolveTopicVoteErrorMessage(e, '加载辩题库失败'), color: 'error' })
    } finally {
      libLoading.value = false
    }
  }

  // 搜索/分类变化时重新加载（仅在辩题库已加载后生效，避免初始重复请求）
  watch([libSearch, libCategory], () => {
    if (libLoaded.value) loadLibrary()
  })

  watch(activeTab, (tab) => {
    if (tab === 'library' && !libLoaded.value) loadLibrary()
  })

  function resetForm() {
    editingId.value = null
    formData.title = ''
    formData.description = ''
    formData.topics = [{ text: '' }]
    formData.matchId = ''
    formData.allowedVoters = [...DEFAULT_ALLOWED_VOTERS]
    formData.multipleChoice = false
    formData.deadline = ''
    formData.showResults = true
    formData.status = 'open'
  }

  function addTopic() {
    formData.topics.push({ text: '' })
  }

  function removeTopic(index: number) {
    if (formData.topics.length > 1) formData.topics.splice(index, 1)
  }

  function toggleVoterType(value: string) {
    const index = formData.allowedVoters.indexOf(value)
    if (index >= 0) {
      if (formData.allowedVoters.length > 1) formData.allowedVoters.splice(index, 1)
    } else {
      formData.allowedVoters.push(value)
    }
  }

  function startEdit(vote: TopicVoteItem) {
    editingId.value = vote.id
    formData.title = vote.title || ''
    formData.description = vote.description || ''
    formData.topics = mapVoteTopicsToFormTopics(vote.topics)
    formData.matchId = vote.matchId || ''
    formData.allowedVoters = parseVoterTypes(vote.allowedVoters)
    formData.multipleChoice = !!vote.multipleChoice
    formData.deadline = formatDeadlineForEditor(vote.deadline)
    formData.showResults = vote.showResults !== false
    formData.status = (vote.status as TopicVoteForm['status']) || 'open'
    activeTab.value = 'create'
  }

  async function handleSubmit() {
    if (!formData.title.trim()) {
      toast.add({ title: '请填写问卷标题', color: 'warning' })
      return
    }
    const uniqueTopics = normalizeVoteTopics(formData.topics)
    if (uniqueTopics.length < 2) {
      toast.add({ title: '至少需要 2 个候选选项', color: 'warning' })
      return
    }
    if (formData.allowedVoters.length === 0) {
      toast.add({ title: '至少选择一种投票者类型', color: 'warning' })
      return
    }

    saving.value = true
    try {
      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim() || undefined,
        topics: uniqueTopics,
        matchId: formData.matchId || null,
        allowedVoters: formData.allowedVoters,
        multipleChoice: formData.multipleChoice,
        deadline: formData.deadline || null,
        showResults: formData.showResults,
        status: formData.status,
      }
      if (editingId.value) {
        await updateTopicVote(tournamentId.value, editingId.value, payload)
        toast.add({ title: '投票问卷已更新', color: 'success' })
      } else {
        await createTopicVote(tournamentId.value, payload)
        toast.add({ title: '投票问卷已创建', color: 'success' })
      }
      resetForm()
      activeTab.value = 'list'
      await loadVotes()
    } catch (e) {
      toast.add({ title: resolveTopicVoteErrorMessage(e, '保存失败'), color: 'error' })
    } finally {
      saving.value = false
    }
  }

  function cancelForm() {
    resetForm()
    activeTab.value = 'list'
  }

  async function confirmDelete() {
    if (!deleteTarget.value) return
    try {
      await deleteTopicVote(tournamentId.value, deleteTarget.value.id)
      toast.add({ title: '投票问卷已删除', color: 'success' })
      deleteTarget.value = null
      deleteModalOpen.value = false
      await loadVotes()
    } catch (e) {
      toast.add({ title: resolveTopicVoteErrorMessage(e, '删除失败'), color: 'error' })
    }
  }

  function openDeleteModal(vote: TopicVoteItem) {
    deleteTarget.value = vote
    deleteModalOpen.value = true
  }

  async function openStats(vote: TopicVoteItem) {
    loadingStats.value = true
    statsModal.value = true
    try {
      statsData.value = (await getVoteStats(tournamentId.value, vote.id)) as TopicVoteStatsData
    } catch (e) {
      toast.add({ title: resolveTopicVoteErrorMessage(e, '加载统计失败'), color: 'error' })
      statsModal.value = false
    } finally {
      loadingStats.value = false
    }
  }

  async function toggleStatus(vote: TopicVoteItem) {
    const newStatus = vote.status === 'open' ? 'closed' : 'open'
    try {
      await updateTopicVote(tournamentId.value, vote.id, { status: newStatus })
      toast.add({
        title: newStatus === 'open' ? '已开启投票问卷' : '已关闭投票问卷',
        color: 'success',
      })
      await loadVotes()
    } catch (e) {
      toast.add({ title: resolveTopicVoteErrorMessage(e, '操作失败'), color: 'error' })
    }
  }

  const voteLink = (voteId: string) =>
    buildVoteLink(
      tournamentId.value,
      voteId,
      import.meta.client ? window.location.origin : undefined,
    )

  function copyVoteLink(voteId: string) {
    if (import.meta.client) {
      navigator.clipboard.writeText(voteLink(voteId))
      toast.add({ title: '投票问卷链接已复制', color: 'success' })
    }
  }

  function libResetForm() {
    libEditingId.value = null
    libForm.affirmative = ''
    libForm.negative = ''
    libForm.category = ''
    libForm.note = ''
  }

  function libOpenCreate() {
    libResetForm()
    libFormOpen.value = true
  }

  function libOpenEdit(topic: DebateTopicItem) {
    libEditingId.value = topic.id
    libForm.affirmative = topic.affirmative || ''
    libForm.negative = topic.negative || ''
    libForm.category = topic.category || ''
    libForm.note = topic.note || ''
    libFormOpen.value = true
  }

  async function libHandleSubmit() {
    if (!libForm.affirmative.trim() || !libForm.negative.trim()) {
      toast.add({ title: '正方立场与反方立场均不能为空', color: 'warning' })
      return
    }
    libSaving.value = true
    try {
      const payload = {
        affirmative: libForm.affirmative.trim(),
        negative: libForm.negative.trim(),
        category: libForm.category.trim() || undefined,
        note: libForm.note.trim() || undefined,
      }
      if (libEditingId.value) {
        await updateTopic(tournamentId.value, libEditingId.value, payload)
        toast.add({ title: '已更新', color: 'success' })
      } else {
        await createTopic(tournamentId.value, payload)
        toast.add({ title: '已添加', color: 'success' })
      }
      libFormOpen.value = false
      await loadLibrary()
    } catch (e) {
      toast.add({ title: resolveTopicVoteErrorMessage(e, '保存失败'), color: 'error' })
    } finally {
      libSaving.value = false
    }
  }

  function libOpenDelete(topic: DebateTopicItem) {
    libDeleteTarget.value = topic
    libDeleteOpen.value = true
  }

  async function libConfirmDelete() {
    if (!libDeleteTarget.value) return
    try {
      await deleteTopic(tournamentId.value, libDeleteTarget.value.id)
      toast.add({ title: '已删除', color: 'success' })
      libDeleteTarget.value = null
      libDeleteOpen.value = false
      await loadLibrary()
    } catch (e) {
      toast.add({ title: resolveTopicVoteErrorMessage(e, '删除失败'), color: 'error' })
    }
  }

  function libUseInVote(topic: DebateTopicItem) {
    onPickTopic({
      id: topic.id,
      affirmative: topic.affirmative,
      negative: topic.negative,
      category: topic.category,
    })
    activeTab.value = 'create'
  }

  function handleFile(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return
    importFile.value = file
    importBusy.value = true
    importResult.value = null
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const text = String(reader.result || '')
        const result = parseTopicCsvImport(text)
        if (result.totalRows < 2) {
          importParsed.value = []
          importInvalid.value = 0
          toast.add({ title: '未找到数据行，请使用模板填写', color: 'warning' })
        } else {
          importParsed.value = result.rows
          importInvalid.value = result.invalid
          if (result.rows.length === 0) {
            toast.add({ title: '没有有效的辩题行（正方/反方需齐全）', color: 'warning' })
          }
        }
      } catch {
        toast.add({ title: '解析文件失败', color: 'error' })
      } finally {
        importBusy.value = false
      }
    }
    reader.onerror = () => {
      importBusy.value = false
      toast.add({ title: '读取文件失败', color: 'error' })
    }
    reader.readAsText(file, 'UTF-8')
  }

  function openImport() {
    importFile.value = null
    importParsed.value = []
    importInvalid.value = 0
    importResult.value = null
    importOpen.value = true
  }

  async function confirmImport() {
    if (importParsed.value.length === 0) {
      toast.add({ title: '没有可导入的辩题', color: 'warning' })
      return
    }
    importBusy.value = true
    try {
      const res = await importTopics(tournamentId.value, importParsed.value)
      importResult.value = res
      toast.add({
        title: `成功导入 ${res.created} 条，跳过 ${res.skipped} 条重复`,
        color: 'success',
      })
      await loadLibrary()
    } catch (e) {
      toast.add({ title: resolveTopicVoteErrorMessage(e, '导入失败'), color: 'error' })
    } finally {
      importBusy.value = false
    }
  }

  function downloadTemplate() {
    const csv = buildTopicCsvTemplate()
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = '辩题库导入模板.csv'
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
    URL.revokeObjectURL(url)
    toast.add({ title: '模板已下载，填写后点击"导入"', color: 'success' })
  }

  onMounted(() => {
    // 支持从辩题库选择器/链接携带 ?tab=library 直接定位到辩题库标签
    if (route.query.tab === 'library') activeTab.value = 'library'
    loadData()
  })

  return {
    tournament,
    tournamentId,
    matches,
    votes,
    activeTab,
    filterStatus,
    filterScope,
    editingId,
    saving,
    formData,
    pickerOpen,
    libTopics,
    libLoading,
    libSearch,
    libCategory,
    libCategories,
    libFormOpen,
    libEditingId,
    libSaving,
    libForm,
    libDeleteOpen,
    libDeleteTarget,
    importOpen,
    importFile,
    importParsed,
    importInvalid,
    importBusy,
    importResult,
    statsModal,
    statsData,
    loadingStats,
    deleteModalOpen,
    deleteTarget,
    voteQuestionTypeLabel,
    summaryStats,
    loadVotes,
    resetForm,
    addTopic,
    removeTopic,
    toggleVoterType,
    onPickTopic,
    startEdit,
    handleSubmit,
    cancelForm,
    confirmDelete,
    openDeleteModal,
    openStats,
    toggleStatus,
    copyVoteLink,
    libOpenCreate,
    libOpenEdit,
    libHandleSubmit,
    libOpenDelete,
    libConfirmDelete,
    libUseInVote,
    handleFile,
    openImport,
    confirmImport,
    downloadTemplate,
  }
}
