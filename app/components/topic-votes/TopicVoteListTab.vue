<script setup lang="ts">
import TopicVoteSummaryCards from './TopicVoteSummaryCards.vue'
import {
  TOPIC_VOTE_STATUS_META,
  TOPIC_VOTER_TYPE_LABELS,
  displayTopic,
  formatVoteDate,
  parseVoterTypes,
  type TopicVoteItem,
  type TopicVoteSummary,
} from '../../utils/topicVotesPage'

defineProps<{
  votes: TopicVoteItem[]
  summary: TopicVoteSummary
}>()

const emit = defineEmits<{
  filterChange: []
  create: []
  stats: [vote: TopicVoteItem]
  link: [voteId: string]
  edit: [vote: TopicVoteItem]
  toggle: [vote: TopicVoteItem]
  delete: [vote: TopicVoteItem]
}>()

const filterStatus = defineModel<string>('filterStatus', { required: true })
const filterScope = defineModel<string>('filterScope', { required: true })

function onStatusChange(value: unknown) {
  filterStatus.value = value == null || value === '' ? 'all' : String(value)
  emit('filterChange')
}

function onScopeChange(value: unknown) {
  filterScope.value = value == null || value === '' ? 'all' : String(value)
  emit('filterChange')
}
</script>

<template>
  <div class="space-y-6">
    <TopicVoteSummaryCards :summary="summary" />

    <UCard>
      <div class="flex flex-wrap items-center gap-3">
        <!-- 筛选下拉框为客户端组件，SSR 渲染会与水合结果不一致 -->
        <!-- 用 ClientOnly 包裹并提供 fallback 骨架占位，避免 hydration mismatch -->
        <ClientOnly>
          <USelect
            :model-value="filterStatus"
            :items="[
              { label: '全部状态', value: 'all' },
              { label: '草稿', value: 'draft' },
              { label: '进行中', value: 'open' },
              { label: '已关闭', value: 'closed' },
            ]"
            class="w-32"
            :ui="{
              base: 'bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] border-[var(--color-border)]',
            }"
            @update:model-value="onStatusChange"
          />
          <template #fallback>
            <div class="w-32 h-9 rounded-lg bg-[var(--color-bg-secondary)]" />
          </template>
        </ClientOnly>
        <ClientOnly>
          <USelect
            :model-value="filterScope"
            :items="[
              { label: '全部范围', value: 'all' },
              { label: '赛事级', value: 'tournament' },
              { label: '场次级', value: 'match' },
            ]"
            class="w-32"
            :ui="{
              base: 'bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] border-[var(--color-border)]',
            }"
            @update:model-value="onScopeChange"
          />
          <template #fallback>
            <div class="w-32 h-9 rounded-lg bg-[var(--color-bg-secondary)]" />
          </template>
        </ClientOnly>
        <div class="flex-1" />
        <UButton color="primary" icon="i-lucide-plus" @click="emit('create')">
          创建投票问卷
        </UButton>
      </div>
    </UCard>

    <div v-if="votes.length === 0" class="glass-card p-12 text-center">
      <UIcon name="i-lucide-inbox" class="w-12 h-12 text-[var(--color-text-muted)] mx-auto mb-3" />
      <p class="text-[var(--color-text-secondary)]">暂无投票问卷</p>
      <p class="text-xs text-[var(--color-text-muted)] mt-1">点击“创建投票问卷”开始</p>
    </div>

    <div v-else class="space-y-3">
      <UCard v-for="vote in votes" :key="vote.id">
        <div class="flex items-start justify-between gap-4">
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="text-base font-semibold text-[var(--color-text-primary)]">
                {{ vote.title }}
              </h3>
              <UBadge
                :color="TOPIC_VOTE_STATUS_META[vote.status || '']?.color || 'neutral'"
                size="xs"
                variant="soft"
              >
                {{ TOPIC_VOTE_STATUS_META[vote.status || '']?.label || vote.status }}
              </UBadge>
              <!-- ponytail: UBadge color 枚举不含 blue/purple/cyan，用自定义 class 保持视觉差异 -->
              <UBadge
                v-if="vote.matchId"
                size="xs"
                variant="soft"
                class="bg-blue-500/20 text-blue-600 dark:text-blue-400"
              >
                场次级
              </UBadge>
              <UBadge
                v-else
                size="xs"
                variant="soft"
                class="bg-purple-500/20 text-purple-600 dark:text-purple-400"
              >
                赛事级
              </UBadge>
              <UBadge
                v-if="vote.multipleChoice"
                size="xs"
                variant="soft"
                class="bg-cyan-500/20 text-cyan-600 dark:text-cyan-400"
              >
                多选
              </UBadge>
            </div>
            <p
              v-if="vote.description"
              class="text-sm text-[var(--color-text-secondary)] mt-1.5 line-clamp-2"
            >
              {{ vote.description }}
            </p>

            <div class="mt-2.5 flex flex-wrap gap-1.5">
              <span
                v-for="(topic, index) in vote.topics.slice(0, 4)"
                :key="index"
                class="px-2 py-0.5 text-xs bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded text-[var(--color-text-secondary)]"
              >
                {{
                  displayTopic(topic).length > 24
                    ? displayTopic(topic).slice(0, 24) + '...'
                    : displayTopic(topic)
                }}
              </span>
              <span
                v-if="vote.topics.length > 4"
                class="px-2 py-0.5 text-xs text-[var(--color-text-muted)]"
              >
                +{{ vote.topics.length - 4 }} 个
              </span>
            </div>

            <div
              class="flex flex-wrap items-center gap-3 mt-3 text-xs text-[var(--color-text-muted)]"
            >
              <span class="flex items-center gap-1">
                <UIcon name="i-lucide-users" class="w-3 h-3" />
                {{
                  parseVoterTypes(vote.allowedVoters)
                    .map((type) => TOPIC_VOTER_TYPE_LABELS[type] || type)
                    .join(' / ')
                }}
              </span>
              <span class="flex items-center gap-1">
                <UIcon name="i-lucide-chart-no-axes-column" class="w-3 h-3" />
                {{ vote.totalVotes }} 票
              </span>
              <span v-if="vote.deadline" class="flex items-center gap-1">
                <UIcon name="i-lucide-clock" class="w-3 h-3" />
                截止 {{ formatVoteDate(vote.deadline) }}
              </span>
            </div>
          </div>

          <div class="flex flex-col gap-1.5 shrink-0">
            <UButton
              size="xs"
              variant="outline"
              icon="i-lucide-bar-chart-3"
              @click="emit('stats', vote)"
            >
              统计
            </UButton>
            <UButton
              size="xs"
              variant="outline"
              icon="i-lucide-link"
              @click="emit('link', vote.id)"
            >
              链接
            </UButton>
            <UButton size="xs" variant="outline" icon="i-lucide-pencil" @click="emit('edit', vote)">
              编辑
            </UButton>
            <UButton
              size="xs"
              :variant="vote.status === 'open' ? 'soft' : 'outline'"
              :color="vote.status === 'open' ? 'warning' : 'success'"
              :icon="vote.status === 'open' ? 'i-lucide-pause' : 'i-lucide-play'"
              @click="emit('toggle', vote)"
            >
              {{ vote.status === 'open' ? '关闭' : '开启' }}
            </UButton>
            <UButton
              size="xs"
              variant="ghost"
              color="error"
              icon="i-lucide-trash-2"
              @click="emit('delete', vote)"
            >
              删除
            </UButton>
          </div>
        </div>
      </UCard>
    </div>
  </div>
</template>
