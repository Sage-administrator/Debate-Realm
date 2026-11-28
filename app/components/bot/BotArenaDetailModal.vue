<script setup lang="ts">
import type { BotArenaDetail } from '../../utils/botPage'

defineProps<{
  detail: BotArenaDetail | null
  loading: boolean
  closing: boolean
  claimingRole: string
  sideLabels: Record<string, string>
}>()

const emit = defineEmits<{
  closeArena: []
  claim: [roleId: string]
  unclaim: [userId: string, roleId: string]
}>()

const open = defineModel<boolean>('open', { required: true })

function closeModal() {
  open.value = false
}
</script>

<template>
  <UModal v-model:open="open">
    <template #content>
      <UCard>
        <template #header>
          <div class="flex items-center justify-between">
            <h3 class="font-bold">赛场详情</h3>
            <UButton color="neutral" variant="ghost" icon="i-lucide-x" @click="closeModal" />
          </div>
        </template>
        <div v-if="loading" class="text-center py-8">
          <UIcon name="i-lucide-loader" class="w-6 h-6 animate-spin mx-auto" />
        </div>
        <div v-else-if="detail" class="space-y-4">
          <!-- 基本信息 -->
          <div class="flex items-center justify-between">
            <div class="text-sm">
              <span class="text-[var(--color-text-muted)]">比赛形式：</span>
              <strong>{{ detail.matchFormat }}</strong>
              <UBadge
                :label="detail.status === 'active' ? '活跃' : '已关闭'"
                :color="detail.status === 'active' ? 'success' : 'neutral'"
                size="xs"
                variant="soft"
                class="ml-2"
              />
            </div>
            <UButton
              v-if="detail.status === 'active'"
              color="error"
              variant="outline"
              size="xs"
              icon="i-lucide-x-circle"
              :loading="closing"
              @click="emit('closeArena')"
            >
              关闭赛场
            </UButton>
          </div>

          <div class="text-xs text-[var(--color-text-muted)] space-y-1">
            <div>
              赛场名：<span class="text-[var(--color-text)] font-medium">{{ detail.name }}</span>
            </div>
            <div>
              原语音子频道：<span class="text-[var(--color-text)] font-medium">{{
                detail.originalChannelName || '未知'
              }}</span>
              → 比赛中显示「{{ detail.name }} {{ detail.matchFormat }}辩论」
            </div>
          </div>

          <!-- 身份组列表 -->
          <div class="space-y-2">
            <div
              v-for="role in detail.roles"
              :key="role.id"
              class="p-3 rounded bg-[var(--color-bg-secondary)] border border-[var(--color-border)]"
            >
              <div class="flex items-center justify-between mb-1">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-medium">{{ role.label }}</span>
                  <UBadge :label="sideLabels[role.side] || role.side" size="xs" variant="soft" />
                  <span class="text-xs text-[var(--color-text-muted)]">
                    {{ role.claims.length }}/{{ role.maxClaims }}
                  </span>
                  <span v-if="role.isFull" class="text-xs text-red-500 dark:text-red-400"
                    >已满</span
                  >
                  <span v-else-if="detail.status === 'active'" class="text-xs text-green-500"
                    >可认领</span
                  >
                </div>
                <!-- 手动认领按钮（管理员） -->
                <div
                  v-if="detail.status === 'active' && !role.isFull"
                  class="flex items-center gap-1"
                >
                  <UButton
                    size="xs"
                    variant="ghost"
                    color="primary"
                    icon="i-lucide-user-plus"
                    :loading="claimingRole === role.id"
                    @click="emit('claim', role.id)"
                  >
                    手动认领
                  </UButton>
                </div>
              </div>
              <!-- 已认领人员 -->
              <div v-if="role.claims.length > 0" class="flex flex-wrap gap-1 mt-1">
                <UBadge
                  v-for="claim in role.claims"
                  :key="claim.id"
                  size="xs"
                  variant="solid"
                  color="primary"
                  class="cursor-pointer hover:opacity-80"
                  :title="'点击取消认领'"
                  @click="emit('unclaim', claim.userId, role.id)"
                >
                  {{ claim.username }}
                  <span class="ml-0.5 opacity-50">x</span>
                </UBadge>
              </div>
              <div v-else class="text-xs text-[var(--color-text-muted)] mt-1">暂无认领</div>
            </div>
          </div>
        </div>
      </UCard>
    </template>
  </UModal>
</template>
