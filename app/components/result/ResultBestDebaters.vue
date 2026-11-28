<script setup lang="ts">
import type { ResultBestDebater } from '../../utils/tournamentResult'

defineProps<{ bestDebaters: ResultBestDebater[] }>()
</script>

<template>
  <UCard class="mb-6">
    <template #header>
      <h2 class="text-base font-semibold text-[var(--color-text-primary)] flex items-center gap-2">
        <UIcon name="i-lucide-award" class="w-4 h-4 text-[var(--color-accent-primary)]" />
        最佳辩手榜
      </h2>
    </template>
    <div class="space-y-3">
      <div
        v-for="(debater, index) in bestDebaters"
        :key="debater.name"
        class="flex items-center justify-between p-3 rounded-lg"
        :class="
          Number(index) < 3 ? 'bg-[var(--color-accent-bg)]' : 'bg-[var(--color-bg-secondary)]'
        "
      >
        <div class="flex items-center gap-3">
          <div
            :class="[
              'w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold',
              index === 0
                ? 'bg-yellow-400 text-white'
                : index === 1
                  ? 'bg-gray-300 text-gray-700'
                  : index === 2
                    ? 'bg-orange-300 text-white'
                    : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)]',
            ]"
          >
            {{ Number(index) + 1 }}
          </div>
          <span class="font-medium text-[var(--color-text-primary)]">{{ debater.name }}</span>
        </div>
        <div class="flex items-center gap-2">
          <span class="text-sm text-[var(--color-text-muted)]">获得最佳辩手</span>
          <span class="text-lg font-bold text-[var(--color-accent-primary)]">{{
            debater.count
          }}</span>
          <span class="text-sm text-[var(--color-text-muted)]">次</span>
        </div>
      </div>
    </div>
  </UCard>
</template>
