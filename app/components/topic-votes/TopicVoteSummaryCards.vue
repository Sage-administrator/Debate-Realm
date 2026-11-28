<script setup lang="ts">
import type { TopicVoteSummary } from '../../utils/topicVotesPage'

defineProps<{ summary: TopicVoteSummary }>()
</script>

<template>
  <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
    <div class="glass-card p-4">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-xs text-[var(--color-text-muted)]">问卷总数</p>
          <p class="text-2xl font-bold text-[var(--color-text-primary)] mt-1">
            {{ summary.total }}
          </p>
        </div>
        <UIcon name="i-lucide-vote" class="w-8 h-8 text-blue-600/60 dark:text-blue-400/60" />
      </div>
      <p class="text-xs text-[var(--color-text-muted)] mt-2">
        草稿 {{ summary.draft }} · 进行 {{ summary.open }} · 关闭 {{ summary.closed }}
      </p>
    </div>
    <div class="glass-card p-4">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-xs text-[var(--color-text-muted)]">进行中</p>
          <p class="text-2xl font-bold text-green-600 dark:text-green-400 mt-1">
            {{ summary.open }}
          </p>
        </div>
        <UIcon
          name="i-lucide-circle-dot"
          class="w-8 h-8 text-green-600/60 dark:text-green-400/60"
        />
      </div>
      <p class="text-xs text-[var(--color-text-muted)] mt-2">接受提交中</p>
    </div>
    <div class="glass-card p-4">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-xs text-[var(--color-text-muted)]">已关闭</p>
          <p class="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
            {{ summary.closed }}
          </p>
        </div>
        <UIcon name="i-lucide-lock" class="w-8 h-8 text-amber-600/60 dark:text-amber-400/60" />
      </div>
      <p class="text-xs text-[var(--color-text-muted)] mt-2">已结束提交</p>
    </div>
    <div class="glass-card p-4">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-xs text-[var(--color-text-muted)]">累计票数</p>
          <p class="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
            {{ summary.totalVotes }}
          </p>
        </div>
        <UIcon
          name="i-lucide-chart-bar"
          class="w-8 h-8 text-indigo-600/60 dark:text-indigo-400/60"
        />
      </div>
      <p class="text-xs text-[var(--color-text-muted)] mt-2">所有问卷合计</p>
    </div>
  </div>
</template>
