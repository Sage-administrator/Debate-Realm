/**
 * useBotPage — Bot 管理页状态、WebSocket 同步与操作（Phase 5：从 bot/index.vue 抽出）
 *
 * 纯逻辑（频道分组、状态文案、时长格式化、错误文案）见 app/utils/botPage.ts。
 */
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import {
  BOT_ACTION_LABELS,
  BOT_SIDE_LABELS,
  buildForumChannelGroups,
  buildSubChannelGroups,
  getBotConnectionColor,
  getBotConnectionLabel,
  getBotStatusDotClass,
  resolveBotErrorMessage,
  type BotArenaDetail,
  type BotArenaSummary,
  type BotGuild,
  type BotPermissionLog,
  type BotSubChannel,
} from '../utils/botPage'

interface GuildsResponse {
  guilds: BotGuild[]
  error?: string
}

interface SubChannelsResponse {
  channels: BotSubChannel[]
  error?: string
}

interface PermissionLogsResponse {
  success: boolean
  total: number
  logs: BotPermissionLog[]
}

interface ArenaListResponse {
  success: boolean
  total: number
  arenas: BotArenaSummary[]
}

interface ArenaDetailResponse {
  success: boolean
  arena: BotArenaDetail
}

export function useBotPage() {
  const store = useAuthStore()
  const toast = useToast()
  const botWs = useBotWs()

  // Bot 状态（从 WebSocket 实时推送）
  const loading = ref(true)
  const botConfigured = ref(false)
  const botAppIdMasked = ref('')
  const botChannelId = ref('')
  const botIsPrivate = ref(false)
  const teamName = ref('')

  // 运行时状态
  const connectionStatus = ref('not_configured')
  const botUsername = ref('')
  const botId = ref('')
  const sessionId = ref('')
  const heartbeatInterval = ref(0)
  const connectedDuration = ref(-1)
  let durationTimer: ReturnType<typeof setInterval> | null = null

  // 同步 WebSocket 状态到本地变量
  watch(
    () => botWs.state.status,
    (newStatus) => {
      // 当 WebSocket 推送新状态时，更新本地响应式变量，并在已配置时加载关联数据
      if (!newStatus) return
      loading.value = false
      botConfigured.value = newStatus.configured
      botAppIdMasked.value = newStatus.appId || ''
      botChannelId.value = newStatus.channelId || ''
      botIsPrivate.value = newStatus.isPrivate ?? false
      teamName.value = newStatus.teamName
      connectionStatus.value = newStatus.connectionStatus
      botUsername.value = newStatus.botUsername || ''
      botId.value = newStatus.botId || ''
      sessionId.value = newStatus.sessionId || ''
      heartbeatInterval.value = newStatus.heartbeatInterval || 0
      connectedDuration.value = newStatus.connectedDuration
      startDurationTimer()

      // 如果已配置，加载频道列表和赛场数据
      if (newStatus.configured) {
        loadGuilds()
        loadPermLogs()
        loadArenaList()
      }
    },
    { immediate: true },
  )

  // 频道（服务器）列表 —— 测试消息级联选择器第一级
  const guildList = ref<BotGuild[]>([])
  const guildListError = ref('')
  const loadingGuilds = ref(false)

  // 子频道列表 —— 测试消息级联选择器第二级
  const subChannelList = ref<BotSubChannel[]>([])
  const loadingSubChannels = ref(false)
  const subChannelError = ref('')

  const subChannelGroups = computed(() => buildSubChannelGroups(subChannelList.value))
  const forumChannelGroups = computed(() => buildForumChannelGroups(subChannelList.value))

  // 操作按钮 loading
  const actionLoading = ref('') // 'connect' | 'disconnect' | 'unbind'

  // 检查是否为 QQ 频道模式
  const isQQBotTeam = computed(() => store.user?.mode === 'qq_bot')

  // 连接状态显示
  const connectionStatusLabel = computed(() => getBotConnectionLabel(connectionStatus.value))
  const connectionStatusColor = computed(() => getBotConnectionColor(connectionStatus.value))
  const statusDotClass = computed(() => getBotStatusDotClass(connectionStatus.value))

  // 配置表单（仅未配置时显示）
  const configForm = reactive({
    botAppId: '',
    botAppSecret: '',
    botChannelId: '',
    botDomain: 'public' as 'public' | 'private',
  })
  const savingConfig = ref(false)

  // 测试消息表单（级联选择：先选服务器/频道，再选子频道）
  const testForm = reactive({
    guildId: '',
    subChannelId: '',
    content: '',
  })
  const sendingMessage = ref(false)

  // 测试发帖表单（级联：服务器 → 论坛子频道；正文按行拆段落）
  const postForm = reactive({
    guildId: '',
    forumChannelId: '',
    title: '',
    content: '',
  })
  const postingThread = ref(false)

  // ── 权限日志 ──
  const permLogs = ref<BotPermissionLog[]>([])
  const permLogsTotal = ref(0)
  const loadingPermLogs = ref(false)
  const permLogError = ref('')

  // ── 赛场管理 ──
  const arenaList = ref<BotArenaSummary[]>([])
  const loadingArena = ref(false)
  const arenaError = ref('')

  // 赛场详情（认领列表）
  const showArenaDetail = ref(false)
  const arenaDetail = ref<BotArenaDetail | null>(null)
  const loadingArenaDetail = ref(false)

  // ── 赛场操作 ──
  const closingArena = ref(false)
  const claimingRole = ref('') // 正在认领的角色 ID

  const actionLabels = BOT_ACTION_LABELS
  const sideLabels = BOT_SIDE_LABELS

  // 页面挂载时连接 WebSocket（自动获取状态推送）
  onMounted(() => {
    botWs.connect()
  })

  // 原页面重复注册了两个 onUnmounted；合并为一次清理（两者均幂等）
  onUnmounted(() => {
    if (durationTimer) clearInterval(durationTimer)
    botWs.disconnect()
  })

  async function loadGuilds() {
    loadingGuilds.value = true
    guildListError.value = ''
    try {
      const data = await $fetch<GuildsResponse>('/api/bot/channels', {
        headers: { Authorization: `Bearer ${store.token}` },
      })
      if (data.error) {
        guildListError.value = data.error
      } else {
        guildList.value = data.guilds
      }
    } catch (e) {
      guildListError.value = resolveBotErrorMessage(e, '获取频道列表失败')
    } finally {
      loadingGuilds.value = false
    }
  }

  function startDurationTimer() {
    // 启动已连接时长计时器：仅在已连接状态下每秒自增
    if (durationTimer) clearInterval(durationTimer)
    if (connectionStatus.value === 'connected') {
      durationTimer = setInterval(() => {
        connectedDuration.value++
      }, 1000)
    }
  }

  async function handleSaveConfig() {
    if (!configForm.botAppId.trim()) {
      toast.add({ title: 'Bot App ID 不能为空', color: 'warning' })
      return
    }
    if (!configForm.botAppSecret.trim()) {
      toast.add({ title: 'Bot App Secret 不能为空', color: 'warning' })
      return
    }
    savingConfig.value = true
    try {
      await $fetch('/api/bot/config', {
        method: 'PUT',
        body: {
          botAppId: configForm.botAppId.trim(),
          botAppSecret: configForm.botAppSecret.trim(),
          botChannelId: configForm.botChannelId.trim() || null,
          botIsPrivate: configForm.botDomain === 'private',
        },
        headers: { Authorization: `Bearer ${store.token}` },
      })
      toast.add({ title: 'Bot 配置成功，正在连接...', color: 'success' })
      configForm.botAppSecret = ''
      configForm.botDomain = 'public'
      // 通过 WebSocket 请求最新状态
      await botWs.fetchStatus()
    } catch (e) {
      toast.add({ title: resolveBotErrorMessage(e, '保存失败'), color: 'error' })
    } finally {
      savingConfig.value = false
    }
  }

  async function handleConnect() {
    actionLoading.value = 'connect'
    try {
      await botWs.connectBot()
      toast.add({ title: '正在重新连接 Bot...', color: 'success' })
      await botWs.fetchStatus()
    } catch (e) {
      toast.add({ title: resolveBotErrorMessage(e, '连接失败', ['message']), color: 'error' })
    } finally {
      actionLoading.value = ''
    }
  }

  async function handleDisconnect() {
    actionLoading.value = 'disconnect'
    try {
      await botWs.disconnectBot()
      toast.add({ title: 'Bot 连接已断开', color: 'info' })
      await botWs.fetchStatus()
    } catch (e) {
      toast.add({ title: resolveBotErrorMessage(e, '断连失败', ['message']), color: 'error' })
    } finally {
      actionLoading.value = ''
    }
  }

  async function handleUnbind() {
    actionLoading.value = 'unbind'
    try {
      await $fetch('/api/bot/unbind', {
        method: 'POST',
        headers: { Authorization: `Bearer ${store.token}` },
      })
      toast.add({ title: 'Bot 已解绑', color: 'info' })
      await botWs.fetchStatus()
    } catch (e) {
      toast.add({ title: resolveBotErrorMessage(e, '解绑失败'), color: 'error' })
    } finally {
      actionLoading.value = ''
    }
  }

  async function loadSubChannels(guildId: string) {
    subChannelList.value = []
    testForm.subChannelId = ''
    if (!guildId) return
    loadingSubChannels.value = true
    subChannelError.value = ''
    try {
      const data = await $fetch<SubChannelsResponse>(`/api/bot/channels/${guildId}/subchannels`, {
        headers: { Authorization: `Bearer ${store.token}` },
      })
      if (data.error) {
        subChannelError.value = data.error
      } else {
        subChannelList.value = data.channels.map((c) => ({
          id: c.id,
          name: c.name,
          type: c.type,
          parentId: c.parentId,
        }))
      }
    } catch (e) {
      subChannelError.value = resolveBotErrorMessage(e, '获取子频道列表失败')
    } finally {
      loadingSubChannels.value = false
    }
  }

  function onGuildChange(guildId: string) {
    testForm.guildId = guildId
    postForm.forumChannelId = '' // 频道列表变化，清空另一条卡片的论坛选择
    loadSubChannels(guildId)
  }

  async function handleSendTest() {
    if (!testForm.guildId) {
      toast.add({ title: '请先选择服务器/频道', color: 'warning' })
      return
    }
    if (!testForm.subChannelId) {
      toast.add({ title: '请选择子频道', color: 'warning' })
      return
    }
    if (!testForm.content.trim()) {
      toast.add({ title: '消息内容不能为空', color: 'warning' })
      return
    }
    sendingMessage.value = true
    try {
      await botWs.sendMessage({
        targetId: testForm.subChannelId,
        content: testForm.content.trim(),
        messageType: 'channel',
      })
      toast.add({ title: '测试消息发送成功', color: 'success' })
      testForm.content = ''
    } catch (e) {
      toast.add({ title: resolveBotErrorMessage(e, '发送失败', ['message']), color: 'error' })
    } finally {
      sendingMessage.value = false
    }
  }

  function onForumGuildChange(guildId: string) {
    postForm.guildId = guildId
    testForm.subChannelId = '' // 频道列表变化，清空另一条卡片的消息子频道选择
    loadSubChannels(guildId)
  }

  async function handlePostThread() {
    if (!postForm.guildId) {
      toast.add({ title: '请先选择服务器/频道', color: 'warning' })
      return
    }
    if (!postForm.forumChannelId) {
      toast.add({ title: '请选择论坛子频道', color: 'warning' })
      return
    }
    if (!postForm.title.trim()) {
      toast.add({ title: '帖子标题不能为空', color: 'warning' })
      return
    }
    if (!postForm.content.trim()) {
      toast.add({ title: '帖子内容不能为空', color: 'warning' })
      return
    }
    postingThread.value = true
    try {
      await $fetch('/api/bot/forum/post', {
        method: 'POST',
        body: {
          channelId: postForm.forumChannelId,
          title: postForm.title.trim(),
          content: postForm.content,
        },
        headers: { Authorization: `Bearer ${store.token}` },
      })
      toast.add({ title: '测试发帖成功', color: 'success' })
      postForm.title = ''
      postForm.content = ''
      postForm.forumChannelId = ''
    } catch (e) {
      toast.add({
        title: resolveBotErrorMessage(e, '发帖失败', ['statusMessage', 'dataMessage']),
        color: 'error',
      })
    } finally {
      postingThread.value = false
    }
  }

  async function loadPermLogs() {
    loadingPermLogs.value = true
    permLogError.value = ''
    try {
      const data = await $fetch<PermissionLogsResponse>('/api/bot/permission-logs', {
        query: { limit: 20 },
        headers: { Authorization: `Bearer ${store.token}` },
      })
      permLogs.value = data.logs || []
      permLogsTotal.value = data.total || 0
    } catch (e) {
      permLogError.value = resolveBotErrorMessage(e, '加载权限日志失败')
    } finally {
      loadingPermLogs.value = false
    }
  }

  async function loadArenaList() {
    loadingArena.value = true
    arenaError.value = ''
    try {
      const data = await $fetch<ArenaListResponse>('/api/bot/arena/list', {
        headers: { Authorization: `Bearer ${store.token}` },
      })
      arenaList.value = data.arenas || []
    } catch (e) {
      arenaError.value = resolveBotErrorMessage(e, '加载赛场列表失败')
    } finally {
      loadingArena.value = false
    }
  }

  async function loadArenaDetail(arenaId: string) {
    loadingArenaDetail.value = true
    try {
      const data = await $fetch<ArenaDetailResponse>('/api/bot/arena/claims', {
        query: { arenaId },
        headers: { Authorization: `Bearer ${store.token}` },
      })
      arenaDetail.value = data.arena
      showArenaDetail.value = true
    } catch (e) {
      toast.add({
        title: resolveBotErrorMessage(e, '加载赛场详情失败'),
        color: 'error',
      })
    } finally {
      loadingArenaDetail.value = false
    }
  }

  /** 关闭赛场 */
  async function handleCloseArena() {
    const detail = arenaDetail.value
    if (!detail) return
    closingArena.value = true
    try {
      await $fetch('/api/bot/arena/close', {
        method: 'POST',
        body: {
          channelId: detail.channelId || '',
          guildId: detail.guildId || '',
        },
        headers: { Authorization: `Bearer ${store.token}` },
      })
      toast.add({ title: '赛场已删除', color: 'success' })
      showArenaDetail.value = false
      loadArenaList()
    } catch (e) {
      toast.add({
        title: resolveBotErrorMessage(e, '关闭赛场失败', ['dataMessage', 'statusMessage']),
        color: 'error',
      })
    } finally {
      closingArena.value = false
    }
  }

  /** 手动认领身份（管理员操作） */
  async function handleAdminClaim(roleId: string, userId: string, username: string) {
    if (!userId.trim() || !username.trim()) {
      toast.add({ title: '请输入用户 ID 和用户名', color: 'warning' })
      return
    }
    const detail = arenaDetail.value
    if (!detail) return
    claimingRole.value = roleId
    try {
      await $fetch('/api/bot/arena/claim', {
        method: 'POST',
        body: {
          arenaId: detail.id,
          roleId,
          userId: userId.trim(),
          username: username.trim(),
          guildId: detail.guildId || '',
        },
        headers: { Authorization: `Bearer ${store.token}` },
      })
      toast.add({ title: `已为「${username}」认领身份`, color: 'success' })
      loadArenaDetail(detail.id)
    } catch (e) {
      toast.add({ title: resolveBotErrorMessage(e, '认领失败'), color: 'error' })
    } finally {
      claimingRole.value = ''
    }
  }

  /** 手动取消认领（管理员操作） */
  async function handleAdminUnclaim(userId: string, roleId: string) {
    const detail = arenaDetail.value
    if (!detail) return
    try {
      await $fetch('/api/bot/arena/unclaim', {
        method: 'POST',
        body: {
          arenaId: detail.id,
          userId,
          roleId,
        },
        headers: { Authorization: `Bearer ${store.token}` },
      })
      toast.add({ title: '已取消认领', color: 'success' })
      loadArenaDetail(detail.id)
    } catch (e) {
      toast.add({ title: resolveBotErrorMessage(e, '取消认领失败'), color: 'error' })
    }
  }

  return {
    loading,
    botConfigured,
    botAppIdMasked,
    botChannelId,
    botIsPrivate,
    teamName,
    connectionStatus,
    botUsername,
    botId,
    sessionId,
    heartbeatInterval,
    connectedDuration,
    guildList,
    guildListError,
    loadingGuilds,
    subChannelGroups,
    forumChannelGroups,
    loadingSubChannels,
    subChannelError,
    actionLoading,
    isQQBotTeam,
    connectionStatusLabel,
    connectionStatusColor,
    statusDotClass,
    configForm,
    savingConfig,
    testForm,
    sendingMessage,
    postForm,
    postingThread,
    permLogs,
    permLogsTotal,
    loadingPermLogs,
    permLogError,
    arenaList,
    loadingArena,
    arenaError,
    showArenaDetail,
    arenaDetail,
    loadingArenaDetail,
    closingArena,
    claimingRole,
    actionLabels,
    sideLabels,
    loadPermLogs,
    loadArenaList,
    loadArenaDetail,
    onGuildChange,
    onForumGuildChange,
    handleSaveConfig,
    handleConnect,
    handleDisconnect,
    handleUnbind,
    handleSendTest,
    handlePostThread,
    handleCloseArena,
    handleAdminClaim,
    handleAdminUnclaim,
  }
}
