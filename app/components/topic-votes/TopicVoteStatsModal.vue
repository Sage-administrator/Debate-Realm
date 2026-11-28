<script setup lang="ts">
import {
  TOPIC_VOTER_TYPE_LABELS,
  formatVoteDate,
  type TopicVoteStatsData,
} from '../../utils/topicVotesPage'

defineProps<{
  loading: boolean
  statsData: TopicVoteStatsData | null
}>()

const open = defineModel<boolean>('open', { required: true })
</script>

<template>
  <UModal v-model:open="open">
    <template #content>
      <div class="p-6">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold text-[var(--color-text-primary)]">投票统计</h3>
          <button
            class="text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]"
            @click="open = false"
          >
            <UIcon name="i-lucide-x" class="w-5 h-5" />
          </button>
        </div>

        <div v-if="loading" class="flex justify-center py-12">
          <UIcon
            name="i-lucide-loader"
            class="w-6 h-6 animate-spin text-indigo-600 dark:text-indigo-400"
          />
        </div>

        <template v-else-if="statsData">
          <div class="glass-card p-4 mb-4">
            <h4 class="text-base font-semibold text-[var(--color-text-primary)]">
              {{ statsData.title }}
            </h4>
            <p class="text-xs text-[var(--color-text-muted)] mt-1">
              共 {{ statsData.totalVotes }} 票 · {{ statsData.topics.length }} 个候选辩题
            </p>
          </div>

          <div class="space-y-3 mb-4">
            <div v-for="result in statsData.results" :key="result.index" class="glass-card p-3">
              <div class="flex items-center justify-between mb-1.5">
                <span class="text-sm text-[var(--color-text-primary)] flex-1">{{
                  result.topic
                }}</span>
                <span class="text-sm font-semibold text-indigo-600 dark:text-indigo-400 ml-2"
                  >{{ result.count }} 票 ({{ result.percent }}%)</span
                >
              </div>
              <div class="h-1.5 bg-[var(--color-bg-secondary)] rounded-full overflow-hidden">
                <div
                  class="h-full bg-gradient-to-r from-indigo-500 to-blue-500 rounded-full transition-all"
                  :style="{ width: result.percent + '%' }"
                />
              </div>
              <div v-if="Object.keys(result.byType).length > 0" class="flex flex-wrap gap-2 mt-1.5">
                <span
                  v-for="(count, type) in result.byType"
                  :key="type"
                  class="text-xs text-[var(--color-text-muted)]"
                >
                  {{ TOPIC_VOTER_TYPE_LABELS[String(type)] || type }}: {{ count }}
                </span>
              </div>
            </div>
          </div>

          <div class="glass-card p-3 mb-4">
            <p class="text-xs text-[var(--color-text-muted)] mb-2">投票者类型分布</p>
            <div class="flex flex-wrap gap-3">
              <span
                v-for="(count, type) in statsData.byType"
                :key="type"
                class="text-xs px-2 py-1 bg-[var(--color-bg-secondary)] rounded text-[var(--color-text-secondary)]"
              >
                {{ TOPIC_VOTER_TYPE_LABELS[String(type)] || type }}: {{ count }}
              </span>
            </div>
          </div>

          <div v-if="statsData.voters && statsData.voters.length > 0">
            <p class="text-xs text-[var(--color-text-muted)] mb-2">
              投票者列表（{{ statsData.voters.length }}）
            </p>
            <div class="max-h-48 overflow-y-auto space-y-1.5">
              <div
                v-for="voter in statsData.voters"
                :key="voter.id"
                class="flex items-center justify-between text-xs bg-[var(--color-bg-secondary)] px-3 py-2 rounded"
              >
                <span class="text-[var(--color-text-primary)]">
                  <!-- ponytail: UBadge color 枚举不含 blue/purple，用自定义 class -->
                  <UBadge
                    size="xs"
                    variant="soft"
                    :class="
                      voter.voterType === 'public'
                        ? 'bg-purple-500/20 text-purple-600 dark:text-purple-400'
                        : 'bg-blue-500/20 text-blue-600 dark:text-blue-400'
                    "
                    class="mr-2"
                  >
                    {{ TOPIC_VOTER_TYPE_LABELS[voter.voterType] || voter.voterType }}
                  </UBadge>
                  {{ voter.voterName || '（匿名）' }}
                </span>
                <span class="text-[var(--color-text-muted)]">
                  选 {{ voter.topicIndices.map((index) => index + 1).join(',') }} ·
                  {{ formatVoteDate(voter.createdAt) }}
                </span>
              </div>
            </div>
          </div>
        </template>
      </div>
    </template>
  </UModal>
</template>
