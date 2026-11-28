<script setup lang="ts">
import { computed } from 'vue'
import {
  findResultMatch,
  type ScoreStatsData,
  type TournamentResultMatch,
} from '../../utils/tournamentResult'

const props = defineProps<{
  scoreStats: ScoreStatsData | null
  matches: TournamentResultMatch[]
}>()

const visibleMatches = computed(
  () => props.scoreStats?.matches?.filter((m) => m.submissionCount > 0) || [],
)

function matchOf(id: string): TournamentResultMatch | null {
  return findResultMatch(props.matches, id)
}
</script>

<template>
  <UCard v-if="scoreStats?.hasTemplate && visibleMatches.length" class="mb-6">
    <template #header>
      <div class="flex items-center justify-between">
        <h2
          class="text-base font-semibold text-[var(--color-text-primary)] flex items-center gap-2"
        >
          <UIcon name="i-lucide-bar-chart-3" class="w-4 h-4 text-[var(--color-accent-primary)]" />
          评分统计
        </h2>
        <span class="text-xs text-[var(--color-text-muted)]">
          共 {{ scoreStats.submissionTotal }} 份评分
        </span>
      </div>
    </template>

    <div class="space-y-5">
      <div v-for="m in visibleMatches" :key="m.matchId">
        <div class="flex items-center justify-between mb-2">
          <div class="flex items-center gap-2 text-sm">
            <span class="font-medium text-[var(--color-text-primary)]">{{
              matchOf(m.matchId)?.teamA || '待定'
            }}</span>
            <span class="text-[var(--color-text-muted)] text-xs">VS</span>
            <span class="font-medium text-[var(--color-text-primary)]">{{
              matchOf(m.matchId)?.teamB || '待定'
            }}</span>
          </div>
          <span class="text-xs text-[var(--color-text-muted)]">{{ m.submissionCount }} 人评分</span>
        </div>

        <div class="space-y-3 pl-1">
          <div v-for="s in m.scales" :key="s.fieldKey">
            <div class="flex items-center justify-between mb-1">
              <span class="text-xs text-[var(--color-text-secondary)]">{{ s.title }}</span>
              <span class="text-xs font-semibold text-[var(--color-accent-primary)]">
                平均 {{ s.avg }} / {{ s.max }}
              </span>
            </div>
            <!-- 分布条 -->
            <div class="flex items-end gap-1 h-12">
              <div
                v-for="d in s.distribution"
                :key="d.value"
                class="flex-1 flex flex-col items-center justify-end"
              >
                <span class="text-[10px] text-[var(--color-text-muted)] mb-0.5">{{ d.count }}</span>
                <div
                  class="w-full rounded-t bg-gradient-to-t from-[var(--color-accent-primary)] to-[var(--color-accent-secondary)]"
                  :style="{ height: `${Math.max(8, (d.count / m.submissionCount) * 100)}%` }"
                  :title="`${d.value} 分：${d.count} 人`"
                />
                <span class="text-[10px] text-[var(--color-text-muted)] mt-0.5">{{ d.value }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </UCard>
</template>
