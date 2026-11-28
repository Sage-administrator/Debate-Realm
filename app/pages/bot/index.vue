<script setup lang="ts">
// ════════════════════════════════════════════════════
// 机器人管理页面 — Bot 状态、频道列表、连接/断连/解绑
// 仅 QQ 频道模式团队可用
// 通过 WebSocket 与服务端通信，替代 HTTP API 调用
// ════════════════════════════════════════════════════
const {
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
} = useBotPage()

// 手动认领入口目前只传角色 ID（与原页面行为一致：弹出“请输入用户 ID 和用户名”提示）
function handleClaim(roleId: string) {
  handleAdminClaim(roleId, '', '')
}
</script>

<template>
  <div class="min-h-screen">
    <!-- 内容容器：居中布局 -->
    <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <!-- 加载中 -->
      <div v-if="loading" class="text-center py-12">
        <UIcon name="i-lucide-loader" class="w-8 h-8 animate-spin mx-auto" />
      </div>

      <template v-else>
        <!-- 非 QQ 频道模式：禁止访问 -->
        <div v-if="!isQQBotTeam" class="text-center py-12">
          <UIcon
            name="i-lucide-bot"
            class="w-16 h-16 mx-auto mb-4 text-[var(--color-text-muted)]"
          />
          <h2 class="text-xl font-bold mb-2">无法使用机器人功能</h2>
          <p class="text-[var(--color-text-muted)]">
            当前团队不是 QQ 频道模式，机器人功能仅限 QQ 频道模式团队使用。
          </p>
        </div>

        <!-- QQ 频道模式：管理界面 -->
        <template v-else>
          <BotHeader :team-name="teamName" />

          <BotStatusCard
            :connection-status="connectionStatus"
            :bot-is-private="botIsPrivate"
            :bot-username="botUsername"
            :connected-duration="connectedDuration"
            :heartbeat-interval="heartbeatInterval"
            :session-id="sessionId"
            :bot-id="botId"
            :bot-app-id-masked="botAppIdMasked"
            :bot-channel-id="botChannelId"
          />

          <!-- 未配置：显示配置表单 -->
          <BotConfigForm
            v-if="!botConfigured"
            v-model:app-id="configForm.botAppId"
            v-model:app-secret="configForm.botAppSecret"
            v-model:channel-id="configForm.botChannelId"
            v-model:bot-domain="configForm.botDomain"
            :saving="savingConfig"
            @save="handleSaveConfig"
          />

          <!-- 已配置：显示管理面板 -->
          <template v-else>
            <BotControlPanel
              :connection-status="connectionStatus"
              :action-loading="actionLoading"
              @connect="handleConnect"
              @disconnect="handleDisconnect"
              @unbind="handleUnbind"
            />

            <BotTestMessage
              v-model:guild-id="testForm.guildId"
              v-model:sub-channel-id="testForm.subChannelId"
              v-model:content="testForm.content"
              :guild-list="guildList"
              :guild-list-error="guildListError"
              :loading-guilds="loadingGuilds"
              :sub-channel-groups="subChannelGroups"
              :sub-channel-error="subChannelError"
              :loading-sub-channels="loadingSubChannels"
              :sending-message="sendingMessage"
              @guild-change="onGuildChange"
              @send="handleSendTest"
            />

            <BotTestPost
              v-model:guild-id="postForm.guildId"
              v-model:forum-channel-id="postForm.forumChannelId"
              v-model:title="postForm.title"
              v-model:content="postForm.content"
              :guild-list="guildList"
              :guild-list-error="guildListError"
              :loading-guilds="loadingGuilds"
              :forum-channel-groups="forumChannelGroups"
              :sub-channel-error="subChannelError"
              :loading-sub-channels="loadingSubChannels"
              :posting-thread="postingThread"
              @guild-change="onForumGuildChange"
              @post="handlePostThread"
            />
          </template>

          <!-- 赛场管理 + 权限日志 -->
          <template v-if="botConfigured">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <BotArenaPanel
                :arenas="arenaList"
                :loading="loadingArena"
                :error="arenaError"
                :loading-detail="loadingArenaDetail"
                @refresh="loadArenaList"
                @view="loadArenaDetail"
              />
              <BotPermLogsPanel
                :logs="permLogs"
                :total="permLogsTotal"
                :loading="loadingPermLogs"
                :error="permLogError"
                :action-labels="actionLabels"
                @refresh="loadPermLogs"
              />
            </div>
          </template>

          <!-- 赛场详情弹窗（认领列表） -->
          <BotArenaDetailModal
            v-model:open="showArenaDetail"
            :detail="arenaDetail"
            :loading="loadingArenaDetail"
            :closing="closingArena"
            :claiming-role="claimingRole"
            :side-labels="sideLabels"
            @close-arena="handleCloseArena"
            @claim="handleClaim"
            @unclaim="handleAdminUnclaim"
          />

          <BotUsageGuide />
        </template>
      </template>
    </div>
  </div>
</template>
