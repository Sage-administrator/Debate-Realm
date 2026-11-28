<script setup lang="ts">
import { computed } from 'vue'
import {
  getScheduleMatchStatusClass,
  getScheduleMatchStatusLabel,
  type ScheduleMatch,
} from '../../utils/schedulePage'

const props = defineProps<{
  matches: ScheduleMatch[]
  matchesByRound: Array<[string, ScheduleMatch[]]>
  viewMode: 'bracket' | 'list'
  bracketMatches: Array<ScheduleMatch & { round: number }>
  lockedIds: Set<string>
}>()

const emit = defineEmits<{
  edit: [match: ScheduleMatch]
  result: [match: ScheduleMatch]
  delete: [match: ScheduleMatch]
  restore: [match: ScheduleMatch]
  reopen: [match: ScheduleMatch]
}>()

const forceListView = defineModel<boolean>('forceListView', { required: true })

const bracketItems = computed(() =>
  props.bracketMatches.map((match) => ({ ...match, status: match.status || 'pending' })),
)
const standingsItems = computed(() =>
  props.matches.map((match) => ({
    ...match,
    round: Number(match.round) || 1,
    status: match.status || 'pending',
  })),
)

function isLocked(matchId: string): boolean {
  return props.lockedIds.has(matchId)
}
</script>

<template>
  <div class="space-y-6">
    <!-- 视图切换（仅在淘汰赛模式下显示两个选项） -->
    <div v-if="viewMode === 'bracket'" class="flex gap-2 mb-2">
      <button
        class="px-3 py-1.5 text-xs font-medium rounded transition-colors"
        :class="
          !forceListView
            ? 'bg-purple-600 text-white'
            : 'bg-[var(--color-bg-secondary)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)]'
        "
        @click="forceListView = false"
      >
        对阵图
      </button>
      <button
        class="px-3 py-1.5 text-xs font-medium rounded transition-colors"
        :class="
          forceListView
            ? 'bg-purple-600 text-white'
            : 'bg-[var(--color-bg-secondary)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)]'
        "
        @click="forceListView = true"
      >
        列表视图
      </button>
    </div>

    <!-- 淘汰赛对阵图 -->
    <div v-if="viewMode === 'bracket' && !forceListView" class="glass-card p-6">
      <h2
        class="text-base font-semibold text-[var(--color-text-primary)] mb-4 flex items-center gap-2"
      >
        <UIcon name="i-lucide-brackets" class="w-4 h-4 text-[var(--color-text-muted)]" /> 对阵图
      </h2>
      <BracketView :matches="bracketItems" />
    </div>

    <!-- 列表视图（所有模式通用） -->
    <div v-if="viewMode !== 'bracket' || forceListView" class="space-y-4">
      <!-- 循环赛积分榜（仅在非淘汰赛模式下显示） -->
      <div v-if="viewMode === 'list'" class="glass-card p-6">
        <h2
          class="text-base font-semibold text-[var(--color-text-primary)] mb-4 flex items-center gap-2"
        >
          <UIcon name="i-lucide-trophy" class="w-4 h-4 text-[var(--color-text-muted)]" /> 积分榜
        </h2>
        <StandingsTable :matches="standingsItems" />
      </div>

      <!-- 比赛列表（按轮次分组） -->
      <div class="glass-card p-6">
        <h2
          class="text-base font-semibold text-[var(--color-text-primary)] mb-4 flex items-center gap-2"
        >
          <UIcon name="i-lucide-list" class="w-4 h-4 text-[var(--color-text-muted)]" /> 比赛详情
        </h2>

        <div v-for="[round, roundMatches] in matchesByRound" :key="round" class="mb-8 last:mb-0">
          <div class="flex items-center gap-3 mb-3">
            <span class="text-sm font-bold text-primary bg-blue-50 px-3 py-1 rounded">{{
              round
            }}</span>
            <span class="text-xs text-[var(--color-text-muted)]">{{ roundMatches.length }} 场</span>
          </div>

          <div class="space-y-2">
            <div
              v-for="match in roundMatches"
              :key="match.id"
              class="match-card border border-[var(--color-border)] rounded-lg p-4 hover:border-blue-500/40 hover:shadow-sm transition-all"
              :class="{
                'opacity-60': isLocked(match.id),
                'bg-green-500/10 border-green-500/30': match.status === 'finished',
                'opacity-50 grayscale bg-[var(--color-bg-secondary)] border-[var(--color-border)]':
                  match.deletedAt,
              }"
            >
              <div v-if="isLocked(match.id)" class="absolute top-2 right-2 z-10">
                <UIcon name="i-lucide-loader" class="w-4 h-4 animate-spin text-blue-500" />
              </div>

              <div v-if="match.deletedAt" class="flex items-center gap-2 mb-2">
                <span class="text-[10px] font-medium text-red-700 bg-red-100 px-2 py-0.5 rounded"
                  >已删除</span
                >
                <span class="text-[10px] text-[var(--color-text-muted)]">{{
                  new Date(match.deletedAt).toLocaleString('zh-CN')
                }}</span>
              </div>

              <div class="flex items-center justify-between">
                <div class="flex-1">
                  <div v-if="match.topic" class="mb-2">
                    <div
                      class="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-500/15 rounded"
                    >
                      <UIcon name="i-lucide-file-text" class="w-3 h-3" />
                      {{ match.topic }}
                    </div>
                  </div>

                  <div class="flex items-center gap-4">
                    <div class="text-right min-w-[120px]">
                      <span
                        class="font-semibold text-[var(--color-text-primary)]"
                        :class="{
                          'text-green-600 font-bold':
                            match.status === 'finished' && match.winner === match.teamA,
                        }"
                        >{{ match.teamA || '待定' }}</span
                      >
                      <div
                        v-if="match.affirmativeSide"
                        class="text-[10px] text-[var(--color-text-muted)] mt-0.5"
                      >
                        {{ match.affirmativeSide === 'teamA' ? '正方' : '反方' }}
                      </div>
                    </div>

                    <div class="text-center min-w-[80px]">
                      <div
                        v-if="match.status === 'finished'"
                        class="text-xl font-bold text-[var(--color-text-primary)]"
                      >
                        {{ match.scoreA ?? 0 }} : {{ match.scoreB ?? 0 }}
                      </div>
                      <div v-else class="text-sm text-[var(--color-text-muted)] font-medium">
                        VS
                      </div>
                    </div>

                    <div class="text-left min-w-[120px]">
                      <span
                        class="font-semibold text-[var(--color-text-primary)]"
                        :class="{
                          'text-green-600 font-bold':
                            match.status === 'finished' && match.winner === match.teamB,
                        }"
                        >{{ match.teamB || '待定' }}</span
                      >
                      <div
                        v-if="match.affirmativeSide"
                        class="text-[10px] text-[var(--color-text-muted)] mt-0.5"
                      >
                        {{ match.affirmativeSide === 'teamB' ? '正方' : '反方' }}
                      </div>
                    </div>
                  </div>

                  <div
                    v-if="match.status === 'finished' && (match.bestDebaterA || match.bestDebaterB)"
                    class="flex items-center gap-2 mt-2"
                  >
                    <span class="text-[10px] text-amber-700 font-medium flex items-center gap-1">
                      <UIcon name="i-lucide-trophy" class="w-3 h-3" />
                      最佳辩手：
                    </span>
                    <template v-if="match.bestDebaterA">
                      <span
                        class="text-xs text-[var(--color-text-secondary)] bg-[var(--color-bg-tertiary)] px-2 py-0.5 rounded"
                      >
                        {{ match.teamA || 'A' }} - {{ match.bestDebaterA }}
                      </span>
                    </template>
                    <template v-if="match.bestDebaterB">
                      <span
                        class="text-xs text-[var(--color-text-secondary)] bg-[var(--color-bg-tertiary)] px-2 py-0.5 rounded"
                      >
                        {{ match.teamB || 'B' }} - {{ match.bestDebaterB }}
                      </span>
                    </template>
                  </div>

                  <div class="flex items-center gap-3 mt-2 ml-0 pl-0">
                    <span
                      class="text-xs px-2 py-0.5 rounded-full"
                      :class="getScheduleMatchStatusClass(match.status)"
                    >
                      {{ getScheduleMatchStatusLabel(match.status) }}
                    </span>
                    <span
                      v-if="match.scheduledAt"
                      class="text-xs text-[var(--color-text-muted)] flex items-center gap-1"
                    >
                      <UIcon name="i-lucide-clock" class="w-3 h-3" />
                      {{
                        new Date(match.scheduledAt).toLocaleString('zh-CN', {
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      }}
                    </span>
                    <span class="text-xs text-[var(--color-text-muted)]"
                      >#{{ match.orderNum }}</span
                    >
                  </div>
                </div>

                <div class="flex items-center gap-2">
                  <template v-if="match.deletedAt">
                    <button
                      :disabled="isLocked(match.id)"
                      class="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                      @click="emit('restore', match)"
                    >
                      <UIcon name="i-lucide-rotate-ccw" class="w-3.5 h-3.5" /> 恢复
                    </button>
                  </template>

                  <template v-else>
                    <button
                      v-if="match.status === 'finished'"
                      :disabled="isLocked(match.id)"
                      class="px-3 py-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded hover:bg-amber-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                      @click="emit('reopen', match)"
                    >
                      <UIcon name="i-lucide-undo" class="w-3.5 h-3.5" /> 撤销
                    </button>
                    <button
                      :disabled="isLocked(match.id)"
                      class="px-3 py-1.5 text-xs font-medium text-green-700 bg-green-50 border border-green-200 rounded hover:bg-green-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                      @click="emit('result', match)"
                    >
                      <UIcon name="i-lucide-check-circle" class="w-3.5 h-3.5" /> 录分
                    </button>
                    <button
                      :disabled="isLocked(match.id)"
                      class="px-3 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded hover:bg-[var(--color-bg-tertiary)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                      @click="emit('edit', match)"
                    >
                      <UIcon name="i-lucide-edit" class="w-3.5 h-3.5" /> 编辑
                    </button>
                    <button
                      :disabled="isLocked(match.id)"
                      class="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded hover:bg-red-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                      @click="emit('delete', match)"
                    >
                      <UIcon name="i-lucide-trash-2" class="w-3.5 h-3.5" /> 删除
                    </button>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.match-card {
  position: relative;
}
</style>
