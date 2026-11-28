<script setup lang="ts">
import { formatResultPercent, type ResultMatchStats } from '../../utils/tournamentResult'

defineProps<{ matchStats: ResultMatchStats }>()
</script>

<template>
  <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
    <UCard class="p-4">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-xs text-[var(--color-text-muted)]">总场次</p>
          <p class="text-2xl font-bold text-[var(--color-text-primary)] mt-1">
            {{ matchStats.total }}
          </p>
        </div>
        <div
          class="w-12 h-12 rounded-xl bg-[var(--color-bg-tertiary)] flex items-center justify-center"
        >
          <UIcon name="i-lucide-calendar" class="w-6 h-6 text-[var(--color-text-muted)]" />
        </div>
      </div>
    </UCard>
    <UCard class="p-4">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-xs text-[var(--color-text-muted)]">已完成</p>
          <p class="text-2xl font-bold text-[var(--color-accent-success)] mt-1">
            {{ matchStats.finished }}
          </p>
        </div>
        <div
          class="w-12 h-12 rounded-xl bg-[var(--color-success-bg)] flex items-center justify-center"
        >
          <UIcon name="i-lucide-check-circle" class="w-6 h-6 text-[var(--color-accent-success)]" />
        </div>
      </div>
    </UCard>
    <UCard class="p-4">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-xs text-[var(--color-text-muted)]">进行中</p>
          <p class="text-2xl font-bold text-[var(--color-accent-warning)] mt-1">
            {{ matchStats.ongoing }}
          </p>
        </div>
        <div
          class="w-12 h-12 rounded-xl bg-[var(--color-warning-bg)] flex items-center justify-center"
        >
          <UIcon name="i-lucide-clock" class="w-6 h-6 text-[var(--color-accent-warning)]" />
        </div>
      </div>
    </UCard>
    <UCard class="p-4">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-xs text-[var(--color-text-muted)]">进度</p>
          <p class="text-2xl font-bold text-[var(--color-accent-primary)] mt-1">
            {{ formatResultPercent(matchStats.progress) }}
          </p>
        </div>
        <div
          class="w-12 h-12 rounded-xl bg-[var(--color-accent-bg)] flex items-center justify-center"
        >
          <UIcon name="i-lucide-trending-up" class="w-6 h-6 text-[var(--color-accent-primary)]" />
        </div>
      </div>
    </UCard>
  </div>
</template>
