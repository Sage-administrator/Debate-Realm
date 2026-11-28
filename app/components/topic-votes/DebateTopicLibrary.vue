<script setup lang="ts">
import type { DebateTopicItem } from '../../utils/topicVotesPage'

defineProps<{
  topics: DebateTopicItem[]
  loading: boolean
  categories: string[]
}>()

const emit = defineEmits<{
  download: []
  import: []
  create: []
  use: [topic: DebateTopicItem]
  edit: [topic: DebateTopicItem]
  delete: [topic: DebateTopicItem]
}>()

const search = defineModel<string>('search', { required: true })
const category = defineModel<string>('category', { required: true })
</script>

<template>
  <div class="space-y-6">
    <!-- ═══ 辩题库：赛事级辩题（正方/反方）增删改查 ═══ -->
    <div class="grid grid-cols-2 md:grid-cols-3 gap-4">
      <div class="glass-card p-4">
        <p class="text-xs text-[var(--color-text-muted)]">辩题总数</p>
        <p class="text-2xl font-bold text-[var(--color-text-primary)] mt-1">
          {{ topics.length }}
        </p>
      </div>
      <div class="glass-card p-4">
        <p class="text-xs text-[var(--color-text-muted)]">分类数</p>
        <p class="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
          {{ categories.length }}
        </p>
      </div>
      <div class="glass-card p-4">
        <p class="text-xs text-[var(--color-text-muted)]">使用方式</p>
        <p class="text-sm text-[var(--color-text-secondary)] mt-2 leading-relaxed">
          在此维护辩题，创建投票问卷时点击“从辩题库拉取”或下方“用于投票”即可引用。
        </p>
      </div>
    </div>

    <UCard>
      <div class="flex flex-wrap items-center gap-3">
        <input
          v-model="search"
          type="text"
          placeholder="搜索正方 / 反方 / 备注"
          class="fd-input w-full md:w-72"
        />
        <ClientOnly>
          <USelect
            v-model="category"
            :items="[
              { label: '全部分类', value: 'all' },
              ...categories.map((item) => ({ label: item, value: item })),
            ]"
            class="w-40"
            :ui="{
              base: 'bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] border-[var(--color-border)]',
            }"
          />
          <template #fallback>
            <div
              class="w-40 h-9 rounded-lg bg-[var(--color-bg-secondary)] border border-[var(--color-border)]"
            />
          </template>
        </ClientOnly>
        <div class="flex-1" />
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-download"
          @click="emit('download')"
          >下载模板</UButton
        >
        <UButton color="neutral" variant="outline" icon="i-lucide-upload" @click="emit('import')"
          >导入</UButton
        >
        <UButton color="primary" icon="i-lucide-plus" @click="emit('create')">新增辩题</UButton>
      </div>
    </UCard>

    <div v-if="loading" class="flex justify-center py-12">
      <UIcon
        name="i-lucide-loader"
        class="w-6 h-6 animate-spin text-emerald-600 dark:text-emerald-400"
      />
    </div>
    <div v-else-if="topics.length === 0" class="glass-card p-12 text-center">
      <UIcon name="i-lucide-inbox" class="w-12 h-12 text-[var(--color-text-muted)] mx-auto mb-3" />
      <p class="text-[var(--color-text-secondary)]">辩题库暂无条目</p>
      <p class="text-xs text-[var(--color-text-muted)] mt-1">
        点击右上角“新增辩题”开始积累你的辩题库
      </p>
    </div>
    <div v-else class="space-y-3">
      <UCard v-for="topic in topics" :key="topic.id">
        <div class="flex items-start justify-between gap-4">
          <div class="flex-1 min-w-0">
            <div class="flex flex-wrap items-center gap-2 mb-2">
              <h3 class="text-base font-semibold text-[var(--color-text-primary)]">辩题</h3>
              <UBadge
                v-if="topic.category"
                size="xs"
                variant="soft"
                class="bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                >{{ topic.category }}</UBadge
              >
            </div>
            <div class="flex items-start gap-2 text-sm mb-1.5">
              <span class="side-badge side-badge-pro shrink-0">正方</span>
              <span class="text-[var(--color-text-primary)] leading-relaxed">{{
                topic.affirmative
              }}</span>
            </div>
            <div class="flex items-start gap-2 text-sm">
              <span class="side-badge side-badge-con shrink-0">反方</span>
              <span class="text-[var(--color-text-primary)] leading-relaxed">{{
                topic.negative
              }}</span>
            </div>
            <p v-if="topic.note" class="text-xs text-[var(--color-text-muted)] mt-2">
              {{ topic.note }}
            </p>
          </div>
          <div class="flex flex-col gap-1.5 shrink-0">
            <UButton
              size="xs"
              variant="soft"
              color="primary"
              icon="i-lucide-vote"
              @click="emit('use', topic)"
              >用于投票</UButton
            >
            <UButton size="xs" variant="outline" icon="i-lucide-pencil" @click="emit('edit', topic)"
              >编辑</UButton
            >
            <UButton
              size="xs"
              variant="ghost"
              color="error"
              icon="i-lucide-trash-2"
              @click="emit('delete', topic)"
              >删除</UButton
            >
          </div>
        </div>
      </UCard>
    </div>
  </div>
</template>
