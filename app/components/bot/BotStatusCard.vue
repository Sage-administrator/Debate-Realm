<script setup lang="ts">
import { computed } from 'vue'
import {
  formatBotDuration,
  getBotConnectionColor,
  getBotConnectionLabel,
  getBotStatusDotClass,
} from '../../utils/botPage'

const props = defineProps<{
  connectionStatus: string
  botIsPrivate: boolean
  botUsername: string
  connectedDuration: number
  heartbeatInterval: number
  sessionId: string
  botId: string
  botAppIdMasked: string
  botChannelId: string
}>()

const connectionLabel = computed(() => getBotConnectionLabel(props.connectionStatus))
const connectionColor = computed(() => getBotConnectionColor(props.connectionStatus))
const statusDotClass = computed(() => getBotStatusDotClass(props.connectionStatus))
</script>

<template>
  <UCard class="mb-6">
    <template #header>
      <div class="flex items-center gap-2">
        <h2 class="font-bold">Bot 运行状态</h2>
        <UBadge :label="connectionLabel" :color="connectionColor" size="xs" variant="solid" />
        <UBadge
          :label="botIsPrivate ? '私域机器人' : '公域机器人'"
          :color="botIsPrivate ? 'warning' : 'neutral'"
          size="xs"
          variant="soft"
        />
      </div>
    </template>
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div>
        <div class="text-xs text-[var(--color-text-muted)] mb-1">连接状态</div>
        <div class="flex items-center gap-1.5">
          <span class="w-2 h-2 rounded-full" :class="statusDotClass" />
          <span class="text-sm font-medium">{{ connectionLabel }}</span>
        </div>
      </div>
      <div>
        <div class="text-xs text-[var(--color-text-muted)] mb-1">Bot 名称</div>
        <div class="text-sm font-medium">{{ botUsername || '-' }}</div>
      </div>
      <div>
        <div class="text-xs text-[var(--color-text-muted)] mb-1">已连接时长</div>
        <div class="text-sm font-medium">{{ formatBotDuration(connectedDuration) }}</div>
      </div>
      <div>
        <div class="text-xs text-[var(--color-text-muted)] mb-1">心跳间隔</div>
        <div class="text-sm font-medium">
          {{ heartbeatInterval ? (heartbeatInterval / 1000).toFixed(1) + '秒' : '-' }}
        </div>
      </div>
      <div>
        <div class="text-xs text-[var(--color-text-muted)] mb-1">Session ID</div>
        <div class="text-sm font-mono truncate max-w-32" :title="sessionId">
          {{ sessionId ? sessionId.slice(0, 8) + '...' : '-' }}
        </div>
      </div>
      <div>
        <div class="text-xs text-[var(--color-text-muted)] mb-1">Bot ID</div>
        <div class="text-sm font-mono truncate max-w-32" :title="botId">{{ botId || '-' }}</div>
      </div>
      <div>
        <div class="text-xs text-[var(--color-text-muted)] mb-1">App ID</div>
        <div class="text-sm font-mono">{{ botAppIdMasked || '-' }}</div>
      </div>
      <div>
        <div class="text-xs text-[var(--color-text-muted)] mb-1">当前频道</div>
        <div class="text-sm font-mono">{{ botChannelId || '未设置' }}</div>
      </div>
    </div>
  </UCard>
</template>
