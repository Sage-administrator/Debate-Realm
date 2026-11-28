<script setup lang="ts">
import { formatResultPercent, type ResultJudgeRanking } from '../../utils/tournamentResult'

defineProps<{ judgeRankings: ResultJudgeRanking[] }>()
</script>

<template>
  <UCard class="mb-6">
    <template #header>
      <h2 class="text-base font-semibold text-[var(--color-text-primary)] flex items-center gap-2">
        <UIcon name="i-lucide-gavel" class="w-4 h-4 text-[var(--color-text-muted)]" />
        评委评分统计
      </h2>
    </template>
    <div class="space-y-3">
      <div
        v-for="(judge, index) in judgeRankings"
        :key="judge.name"
        class="flex items-center gap-3"
      >
        <span class="text-sm font-medium text-[var(--color-text-muted)] w-6">{{
          Number(index) + 1
        }}</span>
        <div class="flex-1">
          <div class="flex justify-between mb-1">
            <span class="text-sm font-medium text-[var(--color-text-primary)]">{{
              judge.name
            }}</span>
            <span class="text-xs text-[var(--color-text-muted)]">{{ judge.count }} 场</span>
          </div>
          <div class="h-2 bg-[var(--color-bg-tertiary)] rounded-full overflow-hidden">
            <div
              class="h-full bg-[var(--color-accent-primary)] rounded-full transition-all duration-300"
              :style="{
                width: formatResultPercent((judge.count / judgeRankings[0]!.count) * 100),
              }"
            />
          </div>
        </div>
      </div>
    </div>
  </UCard>
</template>
