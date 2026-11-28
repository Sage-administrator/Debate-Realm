<script setup lang="ts">
import type { BotArenaSummary } from '../../utils/botPage'

defineProps<{
  arenas: BotArenaSummary[]
  loading: boolean
  error: string
  loadingDetail: boolean
}>()

const emit = defineEmits<{
  refresh: []
  view: [arenaId: string]
}>()
</script>

<template>
  <UCard>
    <template #header>
      <div class="flex items-center justify-between gap-2">
        <h2 class="font-bold">赛场管理</h2>
        <UButton
          variant="ghost"
          size="xs"
          icon="i-lucide-refresh-cw"
          :loading="loading"
          @click="emit('refresh')"
        />
      </div>
    </template>
    <div v-if="loading" class="text-center py-4">
      <UIcon name="i-lucide-loader" class="w-5 h-5 animate-spin mx-auto" />
    </div>
    <div v-else-if="error" class="text-red-500 text-sm py-2">{{ error }}</div>
    <div v-else-if="arenas.length === 0" class="text-[var(--color-text-muted)] text-sm py-2">
      暂无赛场记录。在语音子频道中使用
      <code class="bg-[var(--color-bg-tertiary)] px-1 rounded">/设置赛场 赛场名 4v4</code
      >（赛场名不多于 8 个字）创建赛场，语音子频道会自动改名为「赛场名 4v4辩论」。
    </div>
    <div v-else class="space-y-2">
      <div
        v-for="arena in arenas"
        :key="arena.id"
        class="flex items-center justify-between p-2 rounded hover:bg-[var(--color-bg-secondary)] transition-colors"
      >
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <span class="text-sm font-medium">{{ arena.name }}</span>
            <UBadge
              :label="arena.status === 'active' ? '活跃' : '已关闭'"
              :color="arena.status === 'active' ? 'success' : 'neutral'"
              size="xs"
              variant="soft"
            />
          </div>
          <div class="text-xs text-[var(--color-text-muted)] mt-0.5 space-y-0.5">
            <div>
              语音子频道：<span class="font-medium text-[var(--color-text)]">{{
                arena.originalChannelName || '未知'
              }}</span>
              → 比赛中显示「{{ arena.name }} {{ arena.matchFormat }}辩论」
            </div>
            <div>{{ arena.roleCount }} 个身份组 · {{ arena.totalClaims }} 人已认领</div>
          </div>
        </div>
        <UButton
          size="xs"
          variant="ghost"
          icon="i-lucide-eye"
          :loading="loadingDetail"
          @click="emit('view', arena.id)"
        >
          查看
        </UButton>
      </div>
    </div>
  </UCard>
</template>
