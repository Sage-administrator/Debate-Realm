<script setup lang="ts">
import type { BotPermissionLog } from '../../utils/botPage'

defineProps<{
  logs: BotPermissionLog[]
  total: number
  loading: boolean
  error: string
  actionLabels: Record<string, string>
}>()

const emit = defineEmits<{ refresh: [] }>()
</script>

<template>
  <UCard>
    <template #header>
      <div class="flex items-center justify-between">
        <h2 class="font-bold">权限操作日志</h2>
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
    <div v-else-if="logs.length === 0" class="text-[var(--color-text-muted)] text-sm py-2">
      暂无权限操作记录。权限变更后会自动记录在此。
    </div>
    <div v-else class="space-y-1.5 max-h-80 overflow-y-auto">
      <div
        v-for="log in logs"
        :key="log.id"
        class="flex items-center gap-2 p-1.5 rounded text-xs hover:bg-[var(--color-bg-secondary)]"
      >
        <UBadge
          :label="actionLabels[log.action] || log.action"
          :color="
            log.action.includes('DENY') || log.action.includes('REVOKE') ? 'error' : 'success'
          "
          size="xs"
          variant="soft"
        />
        <span class="font-medium truncate flex-1">{{ log.targetName }}</span>
        <span class="text-[var(--color-text-muted)] shrink-0">{{
          new Date(log.createdAt).toLocaleTimeString()
        }}</span>
      </div>
    </div>
    <div v-if="total > 0" class="text-xs text-[var(--color-text-muted)] mt-2 text-center">
      共 {{ total }} 条记录，显示最近 {{ logs.length }} 条
    </div>
  </UCard>
</template>
