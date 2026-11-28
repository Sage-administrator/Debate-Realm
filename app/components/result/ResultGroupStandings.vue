<script setup lang="ts">
import type { ResultGroupStanding } from '../../utils/tournamentResult'

defineProps<{ groupStandings: ResultGroupStanding[] }>()
</script>

<template>
  <UCard class="mb-6">
    <template #header>
      <h2 class="text-base font-semibold text-[var(--color-text-primary)] flex items-center gap-2">
        <UIcon name="i-lucide-users" class="w-4 h-4 text-[var(--color-text-muted)]" />
        分组积分榜
      </h2>
    </template>
    <div class="space-y-6">
      <div v-for="group in groupStandings" :key="group.group">
        <h3 class="text-sm font-semibold text-[var(--color-text-primary)] mb-3">
          {{ group.group }}
        </h3>
        <div class="space-y-2">
          <div
            v-for="(team, index) in group.teams"
            :key="team.id"
            class="flex items-center justify-between p-3 rounded-lg bg-[var(--color-bg-secondary)]"
          >
            <div class="flex items-center gap-3">
              <span class="text-xs font-medium text-[var(--color-text-muted)] w-6">{{
                Number(index) + 1
              }}</span>
              <span class="text-sm font-medium text-[var(--color-text-primary)]">{{
                team.name
              }}</span>
            </div>
            <div class="flex items-center gap-4 text-xs">
              <span class="text-[var(--color-text-muted)]"
                >{{ team.wins }}胜 {{ team.losses }}负</span
              >
              <span class="font-bold text-[var(--color-accent-primary)]">{{ team.points }} 分</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </UCard>
</template>
