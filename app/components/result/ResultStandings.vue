<script setup lang="ts">
import type { ResultStandingsTeam } from '../../utils/tournamentResult'

defineProps<{ standings: ResultStandingsTeam[] }>()
</script>

<template>
  <UCard class="mb-6">
    <template #header>
      <div class="flex items-center justify-between">
        <h2
          class="text-base font-semibold text-[var(--color-text-primary)] flex items-center gap-2"
        >
          <UIcon name="i-lucide-trophy" class="w-4 h-4 text-[var(--color-accent-primary)]" />
          积分榜
        </h2>
        <span class="text-xs text-[var(--color-text-muted)]">{{ standings.length }} 支队伍</span>
      </div>
    </template>
    <div class="overflow-x-auto">
      <table class="w-full">
        <thead>
          <tr class="border-b border-[var(--color-border)]">
            <th
              class="text-left py-3 px-4 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider"
            >
              排名
            </th>
            <th
              class="text-left py-3 px-4 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider"
            >
              队伍
            </th>
            <th
              class="text-center py-3 px-4 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider"
            >
              分组
            </th>
            <th
              class="text-center py-3 px-4 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider"
            >
              场次
            </th>
            <th
              class="text-center py-3 px-4 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider"
            >
              胜
            </th>
            <th
              class="text-center py-3 px-4 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider"
            >
              平
            </th>
            <th
              class="text-center py-3 px-4 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider"
            >
              负
            </th>
            <th
              class="text-center py-3 px-4 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider"
            >
              净胜分
            </th>
            <th
              class="text-right py-3 px-4 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider"
            >
              积分
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(team, index) in standings"
            :key="team.id"
            :class="[
              'border-b border-[var(--color-border)] hover:bg-[var(--color-bg-secondary)] transition-colors',
              index === 0 ? 'bg-[var(--color-accent-bg)]' : '',
            ]"
          >
            <td class="py-3 px-4">
              <div class="flex items-center gap-2">
                <span v-if="index === 0" class="text-xl">🥇</span>
                <span v-else-if="index === 1" class="text-xl">🥈</span>
                <span v-else-if="index === 2" class="text-xl">🥉</span>
                <span v-else class="text-sm font-medium text-[var(--color-text-muted)]">{{
                  Number(index) + 1
                }}</span>
              </div>
            </td>
            <td class="py-3 px-4">
              <span class="font-medium text-[var(--color-text-primary)]">{{ team.name }}</span>
            </td>
            <td class="py-3 px-4 text-center">
              <span class="text-sm text-[var(--color-text-secondary)]">{{
                team.groupLabel || '-'
              }}</span>
            </td>
            <td class="py-3 px-4 text-center">
              <span class="text-sm font-medium text-[var(--color-text-primary)]">{{
                team.played
              }}</span>
            </td>
            <td class="py-3 px-4 text-center">
              <span class="text-sm font-medium text-[var(--color-accent-success)]">{{
                team.wins
              }}</span>
            </td>
            <td class="py-3 px-4 text-center">
              <span class="text-sm font-medium text-[var(--color-accent-warning)]">{{
                team.draws
              }}</span>
            </td>
            <td class="py-3 px-4 text-center">
              <span class="text-sm font-medium text-[var(--color-accent-error)]">{{
                team.losses
              }}</span>
            </td>
            <td class="py-3 px-4 text-center">
              <span
                :class="[
                  'text-sm font-medium',
                  team.scoreDiff >= 0
                    ? 'text-[var(--color-accent-success)]'
                    : 'text-[var(--color-accent-error)]',
                ]"
                >{{ team.scoreDiff >= 0 ? '+' : '' }}{{ team.scoreDiff }}</span
              >
            </td>
            <td class="py-3 px-4 text-right">
              <span
                :class="[
                  'text-lg font-bold',
                  index === 0
                    ? 'text-[var(--color-accent-primary)]'
                    : 'text-[var(--color-text-primary)]',
                ]"
                >{{ team.points }}</span
              >
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </UCard>
</template>
