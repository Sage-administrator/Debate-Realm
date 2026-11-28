<script setup lang="ts">
import { formatResultPercent, type ResultMatchStats } from '../../utils/tournamentResult'

defineProps<{ matchStats: ResultMatchStats }>()
</script>

<template>
  <UCard class="mb-6">
    <template #header>
      <h2 class="text-base font-semibold text-[var(--color-text-primary)] flex items-center gap-2">
        <UIcon name="i-lucide-bar-chart" class="w-4 h-4 text-[var(--color-text-muted)]" />
        赛事进度
      </h2>
    </template>
    <div class="space-y-2">
      <div class="flex justify-between text-sm">
        <span class="text-[var(--color-text-secondary)]"
          >已完成 {{ matchStats.finished }} / {{ matchStats.total }} 场</span
        >
        <span class="font-medium text-[var(--color-text-primary)]">{{
          formatResultPercent(matchStats.progress)
        }}</span>
      </div>
      <div class="h-2 bg-[var(--color-bg-tertiary)] rounded-full overflow-hidden">
        <div
          class="h-full bg-gradient-to-r from-[var(--color-accent-primary)] to-[var(--color-accent-secondary)] rounded-full transition-all duration-500"
          :style="{ width: formatResultPercent(matchStats.progress) }"
        />
      </div>
      <div class="flex justify-between text-xs text-[var(--color-text-muted)]">
        <span>待进行 {{ matchStats.pending }} 场</span>
        <span>进行中 {{ matchStats.ongoing }} 场</span>
      </div>
    </div>
  </UCard>
</template>
