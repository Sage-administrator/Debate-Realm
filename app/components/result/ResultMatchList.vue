<script setup lang="ts">
import {
  getResultRoundName,
  getResultStatusColor,
  getResultStatusText,
  getResultWinnerStyle,
  type ResultMatchGroup,
  type ResultMatchStatusStats,
  type TournamentResultMatch,
} from '../../utils/tournamentResult'

defineProps<{
  matches: TournamentResultMatch[]
  filteredMatches: TournamentResultMatch[]
  matchesByRound: ResultMatchGroup[]
  statusStats: ResultMatchStatusStats
  submissionCountByMatch: Record<string, number>
  tournamentId: string
}>()

const searchQuery = defineModel<string>('searchQuery', { required: true })
const statusFilter = defineModel<string>('statusFilter', { required: true })
</script>

<template>
  <UCard class="mb-6">
    <template #header>
      <div class="flex items-center justify-between">
        <h2
          class="text-base font-semibold text-[var(--color-text-primary)] flex items-center gap-2"
        >
          <UIcon name="i-lucide-swords" class="w-4 h-4 text-[var(--color-text-muted)]" />
          比赛结果
        </h2>
        <span class="text-xs text-[var(--color-text-muted)]"
          >共 {{ filteredMatches.length }} 场</span
        >
      </div>
    </template>

    <!-- 搜索与筛选工具栏 -->
    <div class="flex flex-col sm:flex-row gap-3 mb-4">
      <div class="relative flex-1">
        <UIcon
          name="i-lucide-search"
          class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-muted)]"
        />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="搜索队伍或辩题..."
          class="w-full pl-10 pr-4 py-2 rounded-lg bg-[var(--color-bg-tertiary)] text-[var(--color-text-primary)] text-sm placeholder-[var(--color-text-muted)] border border-[var(--color-border)] focus:border-[var(--color-accent-primary)] focus:outline-none transition-colors"
        />
      </div>
      <div class="flex gap-2">
        <button
          v-for="status in [
            { value: 'all', label: '全部', count: statusStats.total },
            { value: 'finished', label: '已结束', count: statusStats.finished },
            { value: 'in_progress', label: '进行中', count: statusStats.ongoing },
            { value: 'pending', label: '待进行', count: statusStats.pending },
          ]"
          :key="status.value"
          :class="[
            'px-3 py-2 rounded-lg text-xs font-medium transition-all',
            statusFilter === status.value
              ? 'bg-[var(--color-accent-primary)] text-white'
              : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)]',
          ]"
          @click="statusFilter = status.value"
        >
          {{ status.label }} ({{ status.count }})
        </button>
      </div>
    </div>

    <!-- 按轮次分组展示 -->
    <div v-if="filteredMatches.length" class="space-y-6">
      <div v-for="roundData in matchesByRound" :key="roundData.round">
        <h3
          class="text-sm font-semibold text-[var(--color-text-primary)] mb-3 flex items-center gap-2"
        >
          <span
            class="text-xs px-2 py-0.5 rounded-full bg-[var(--color-accent-bg)] text-[var(--color-accent-primary)]"
          >
            第 {{ roundData.round }} 轮
          </span>
          <span class="text-[var(--color-text-muted)]">{{
            getResultRoundName(roundData.round, matchesByRound.length)
          }}</span>
          <span class="text-xs text-[var(--color-text-muted)]"
            >({{ roundData.matches.length }} 场)</span
          >
        </h3>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          <div
            v-for="match in roundData.matches"
            :key="match.id"
            :class="[
              'relative p-4 rounded-xl border transition-all duration-200',
              match.status === 'finished'
                ? 'border-[var(--color-accent-success)] bg-[var(--color-success-bg)]'
                : match.status === 'in_progress'
                  ? 'border-[var(--color-accent-warning)] bg-[var(--color-warning-bg)]'
                  : 'border-[var(--color-border)] bg-[var(--color-bg-secondary)]',
            ]"
          >
            <!-- 状态标签 -->
            <div class="absolute -top-2 left-4">
              <span
                :class="[
                  'text-xs px-2 py-0.5 rounded-full',
                  getResultStatusColor(match.status || ''),
                ]"
              >
                {{ getResultStatusText(match.status || '') }}
              </span>
            </div>

            <div class="mt-3">
              <!-- 比赛编号 -->
              <p class="text-xs text-[var(--color-text-muted)] mb-2">场次 {{ match.orderNum }}</p>

              <!-- 队伍 A -->
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <UIcon
                    name="i-lucide-circle"
                    class="w-4 h-4 text-[var(--color-accent-primary)]"
                  />
                  <span :class="['text-sm font-medium', getResultWinnerStyle(match, match.teamA)]">
                    {{ match.teamA || '待定' }}
                  </span>
                </div>
                <span
                  v-if="match.scoreA !== null"
                  class="text-lg font-bold text-[var(--color-text-primary)]"
                >
                  {{ match.scoreA }}
                </span>
              </div>

              <!-- VS -->
              <div class="flex items-center justify-center gap-2 py-1.5">
                <div class="flex-1 h-px bg-[var(--color-border)]" />
                <span class="text-xs text-[var(--color-text-muted)]">VS</span>
                <div class="flex-1 h-px bg-[var(--color-border)]" />
              </div>

              <!-- 队伍 B -->
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <UIcon name="i-lucide-circle" class="w-4 h-4 text-[var(--color-accent-error)]" />
                  <span :class="['text-sm font-medium', getResultWinnerStyle(match, match.teamB)]">
                    {{ match.teamB || '待定' }}
                  </span>
                </div>
                <span
                  v-if="match.scoreB !== null"
                  class="text-lg font-bold text-[var(--color-text-primary)]"
                >
                  {{ match.scoreB }}
                </span>
              </div>

              <!-- 辩题 -->
              <div v-if="match.topic" class="mt-2 pt-2 border-t border-[var(--color-border)]">
                <p class="text-xs text-[var(--color-text-muted)] truncate">{{ match.topic }}</p>
              </div>

              <!-- 最佳辩手 -->
              <div
                v-if="match.bestDebaterA || match.bestDebaterB"
                class="mt-2 flex flex-wrap gap-1"
              >
                <span
                  v-if="match.bestDebaterA"
                  class="text-xs px-1.5 py-0.5 rounded bg-[var(--color-accent-bg)] text-[var(--color-accent-primary)]"
                >
                  最佳辩手(正): {{ match.bestDebaterA }}
                </span>
                <span
                  v-if="match.bestDebaterB"
                  class="text-xs px-1.5 py-0.5 rounded bg-[var(--color-error-bg)] text-[var(--color-accent-error)]"
                >
                  最佳辩手(反): {{ match.bestDebaterB }}
                </span>
              </div>

              <!-- 去评分 -->
              <div
                v-if="match.status === 'finished'"
                class="mt-3 pt-2 border-t border-[var(--color-border)]"
              >
                <UButton
                  size="xs"
                  color="primary"
                  variant="soft"
                  @click="void navigateTo(`/tournaments/${tournamentId}/score-survey/${match.id}`)"
                >
                  <UIcon name="i-lucide-star" class="w-3.5 h-3.5 mr-1" />
                  去评分{{
                    submissionCountByMatch[match.id] ? ` (${submissionCountByMatch[match.id]})` : ''
                  }}
                </UButton>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 筛选结果为空 -->
    <div v-else-if="matches.length" class="text-center py-8">
      <UIcon
        name="i-lucide-search-x"
        class="w-12 h-12 text-[var(--color-text-muted)] mx-auto mb-3"
      />
      <p class="text-[var(--color-text-muted)]">未找到匹配的比赛</p>
      <p class="text-xs text-[var(--color-text-muted)] mt-1">请尝试其他搜索条件</p>
    </div>
  </UCard>
</template>
