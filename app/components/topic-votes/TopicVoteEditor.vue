<script setup lang="ts">
import { computed } from 'vue'
import type { TopicVoteTopic } from '../../utils/topicVotesPage'

interface MatchOption {
  id: string
  round?: number | string | null
  teamA?: string | null
  teamB?: string | null
}

defineProps<{
  matches: MatchOption[]
  voterTypeOptions: Array<{ label: string; value: string }>
  saving: boolean
  editingId: string | null
}>()

const emit = defineEmits<{
  cancel: []
  submit: []
  addTopic: []
  removeTopic: [index: number]
  toggleVoter: [value: string]
  openPicker: []
}>()

const title = defineModel<string>('title', { required: true })
const description = defineModel<string>('description', { required: true })
const topics = defineModel<TopicVoteTopic[]>('topics', { required: true })
const matchId = defineModel<string>('matchId', { required: true })
const allowedVoters = defineModel<string[]>('allowedVoters', { required: true })
const multipleChoice = defineModel<boolean>('multipleChoice', { required: true })
const deadline = defineModel<string>('deadline', { required: true })
const showResults = defineModel<boolean>('showResults', { required: true })
const status = defineModel<'draft' | 'open' | 'closed'>('status', { required: true })

const voteQuestionTypeLabel = computed(() => (multipleChoice.value ? '多选题' : '单选题'))

type TopicField = 'text' | 'affirmative' | 'negative'

function onTopicInput(index: number, key: TopicField, event: Event) {
  const value = (event.target as HTMLInputElement).value
  topics.value = topics.value.map((topic, topicIndex) =>
    topicIndex === index ? { ...topic, [key]: value } : topic,
  )
}

function onMatchChange(value: unknown) {
  matchId.value = value == null ? '' : String(value)
}

function onDeadlineChange(value: string | null) {
  deadline.value = value || ''
}

function onStatusChange(value: unknown) {
  const next = String(value || 'open')
  status.value = next === 'draft' || next === 'closed' ? next : 'open'
}

function onShowResultsChange(event: Event) {
  showResults.value = (event.target as HTMLInputElement).checked
}

function setMultipleChoice(value: boolean) {
  multipleChoice.value = value
}
</script>

<template>
  <!-- ═══ 投票问卷编辑器：与 FormDesigner 统一的深色三栏 SaaS 布局 ═══ -->
  <div
    class="fd-container flex flex-col h-[760px] rounded-xl overflow-hidden border border-[var(--color-border)] bg-[#0f1320]/60 backdrop-blur-md"
  >
    <!-- ═══ 顶部导航栏 ═══ -->
    <header
      class="fd-header flex items-center justify-between h-12 px-4 border-b border-[var(--color-border)] bg-[var(--color-bg-tertiary)]"
    >
      <!-- 左：Logo + 步骤条 -->
      <div class="flex items-center gap-4">
        <div class="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
          <UIcon name="i-lucide-vote" class="w-4 h-4" />
          <span class="text-xs font-medium text-[var(--color-text-primary)]">{{
            editingId ? '编辑投票问卷' : '创建投票问卷'
          }}</span>
        </div>
        <!-- 步骤条 -->
        <nav class="flex items-center gap-3 text-xs">
          <span class="flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
            <span class="w-1 h-1 rounded-full bg-indigo-400" />
            编辑
          </span>
          <span class="text-[var(--color-border-muted)]">/</span>
          <span class="text-[var(--color-text-muted)]">分享</span>
          <span class="text-[var(--color-border-muted)]">/</span>
          <span class="text-[var(--color-text-muted)]">统计</span>
        </nav>
      </div>
      <!-- 右：操作按钮 -->
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="px-3 py-1 text-xs text-[var(--color-text-secondary)] border border-[var(--color-border)] rounded hover:bg-[var(--color-bg-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
          @click="emit('cancel')"
        >
          取消
        </button>
        <button
          type="button"
          class="px-3 py-1 text-xs text-white bg-indigo-500 hover:bg-indigo-600 rounded transition-colors flex items-center gap-1"
          :disabled="saving"
          @click="emit('submit')"
        >
          <UIcon v-if="saving" name="i-lucide-loader" class="w-3 h-3 animate-spin" />
          <UIcon v-else name="i-lucide-save" class="w-3 h-3" />
          {{ editingId ? '保存修改' : '创建' }}
        </button>
      </div>
    </header>

    <!-- ═══ 主体：水平三栏布局 ═══ -->
    <div class="fd-body flex flex-1 min-h-0">
      <!-- ═══ 左侧：题型选择面板（200px） ═══ -->
      <aside
        class="fd-left w-[200px] shrink-0 overflow-y-auto border-r border-[var(--color-border)] bg-[var(--color-bg-secondary)] py-3"
      >
        <p class="px-4 mb-1 text-[11px] text-[var(--color-text-muted)]">题型库</p>
        <button
          type="button"
          class="w-full flex items-center gap-2 h-9 pl-4 pr-3 text-left text-sm transition-colors border-l-[3px]"
          :class="
            !multipleChoice
              ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-400'
              : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] border-transparent'
          "
          @click="setMultipleChoice(false)"
        >
          <UIcon name="i-lucide-circle-dot" class="w-4 h-4 shrink-0" />
          <span>单选题</span>
        </button>
        <button
          type="button"
          class="w-full flex items-center gap-2 h-9 pl-4 pr-3 text-left text-sm transition-colors border-l-[3px]"
          :class="
            multipleChoice
              ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-400'
              : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] border-transparent'
          "
          @click="setMultipleChoice(true)"
        >
          <UIcon name="i-lucide-check-square" class="w-4 h-4 shrink-0" />
          <span>多选题</span>
        </button>

        <p class="px-4 mt-4 mb-1 text-[11px] text-[var(--color-text-muted)]">说明</p>
        <p class="px-4 text-[11px] text-[var(--color-text-muted)] leading-relaxed">
          投票问卷以辩题选择题为核心；报名问卷使用完整表单设计器。两者统一归入问卷系统管理。
        </p>
      </aside>

      <!-- ═══ 中央：画布区 ═══ -->
      <div
        class="fd-canvas flex-1 min-w-0 overflow-y-auto p-6 md:p-8 bg-[var(--color-bg-secondary)] relative"
      >
        <!-- 装饰性几何图形 -->
        <div
          class="absolute bottom-0 left-0 w-48 h-48 rounded-full bg-indigo-500/5 blur-2xl pointer-events-none"
        />

        <!-- 问卷纸张容器 -->
        <div
          class="fd-paper mx-auto max-w-[800px] min-h-[600px] bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg shadow-xl p-8 md:p-10 relative"
        >
          <!-- 问卷大标题 -->
          <input
            v-model="title"
            type="text"
            class="w-full text-center text-2xl font-bold text-[var(--color-text-primary)] bg-transparent border-none outline-none focus:bg-[var(--color-bg-tertiary)] rounded py-1 transition-colors"
            placeholder="投票问卷标题"
          />
          <!-- 引导语 -->
          <textarea
            v-model="description"
            rows="2"
            class="w-full mt-3 mb-8 text-sm text-[var(--color-text-secondary)] bg-transparent border-none outline-none focus:bg-[var(--color-bg-tertiary)] rounded py-1 resize-none text-center leading-relaxed transition-colors"
            placeholder="向填写者说明此次投票问卷的规则、用途和截止要求"
          />

          <!-- 题目卡片：辩题选择题 -->
          <div class="rounded-md border border-indigo-500/30 bg-indigo-500/[0.05] p-4">
            <div class="flex items-center justify-between mb-3">
              <div>
                <p class="text-xs text-[var(--color-text-secondary)]">
                  第 01 题 · {{ voteQuestionTypeLabel }}
                </p>
                <h4 class="text-base font-semibold text-[var(--color-text-primary)] mt-1">
                  请选择你支持的辩题
                  <span class="text-red-500 dark:text-red-400">*</span>
                </h4>
              </div>
              <span
                class="text-[11px] px-2 py-1 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                >{{ voteQuestionTypeLabel }}</span
              >
            </div>

            <!-- 候选辩题选项列表（支持正方/反方） -->
            <div class="space-y-3">
              <div
                v-for="(topic, index) in topics"
                :key="index"
                class="px-3 py-2.5 border border-[var(--color-border)] rounded bg-[var(--color-bg-tertiary)] group"
              >
                <div class="flex items-center gap-2">
                  <UIcon
                    :name="multipleChoice ? 'i-lucide-square' : 'i-lucide-circle'"
                    class="w-4 h-4 text-[var(--color-text-muted)] shrink-0"
                  />
                  <input
                    :value="topic.text || ''"
                    type="text"
                    :placeholder="`辩题标题（可选，留空则按正方/反方显示）${index + 1}`"
                    class="flex-1 bg-transparent border-none outline-none text-sm font-medium text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]"
                    @input="onTopicInput(index, 'text', $event)"
                  />
                  <button
                    v-if="topics.length > 1"
                    type="button"
                    class="text-[var(--color-text-muted)] hover:text-red-500 dark:text-red-400 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    @click="emit('removeTopic', index)"
                  >
                    <UIcon name="i-lucide-x" class="w-4 h-4" />
                  </button>
                </div>
                <!-- 正方 / 反方 立场 -->
                <div class="grid grid-cols-2 gap-2 mt-2">
                  <div class="flex items-center gap-1.5">
                    <span class="side-badge side-badge-pro shrink-0">正方</span>
                    <input
                      :value="topic.affirmative || ''"
                      type="text"
                      placeholder="正方立场"
                      class="flex-1 bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded px-2 py-1 text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] outline-none focus:border-indigo-500/50"
                      @input="onTopicInput(index, 'affirmative', $event)"
                    />
                  </div>
                  <div class="flex items-center gap-1.5">
                    <span class="side-badge side-badge-con shrink-0">反方</span>
                    <input
                      :value="topic.negative || ''"
                      type="text"
                      placeholder="反方立场"
                      class="flex-1 bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded px-2 py-1 text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] outline-none focus:border-indigo-500/50"
                      @input="onTopicInput(index, 'negative', $event)"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div class="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                class="flex items-center gap-1 px-2 py-1 text-xs border border-indigo-500/30 rounded text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 transition-colors"
                @click="emit('addTopic')"
              >
                <UIcon name="i-lucide-plus" class="w-3 h-3" />手动添加
              </button>
              <button
                type="button"
                class="flex items-center gap-1 px-2 py-1 text-xs border border-emerald-500/30 rounded text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                @click="emit('openPicker')"
              >
                <UIcon name="i-lucide-library" class="w-3 h-3" />从辩题库拉取
              </button>
            </div>
            <p class="text-xs text-[var(--color-text-muted)] mt-2">
              至少需要 2
              个候选选项，保存时会自动去除空项和重复项。填写"正方/反方"后，投票页将按双方立场展示。
            </p>
          </div>

          <!-- 页码指示器 -->
          <div class="mt-8 pt-4 border-t border-[var(--color-border-muted)] text-center">
            <span class="text-[11px] text-[var(--color-text-muted)]"
              >第 1 页 / 共 1 页 （1 题）</span
            >
          </div>
        </div>
      </div>

      <!-- ═══ 右侧：设置面板（280px） ═══ -->
      <aside
        class="fd-right w-[280px] shrink-0 overflow-y-auto border-l border-[var(--color-border)] bg-[var(--color-bg-secondary)]"
      >
        <div class="h-10 flex items-center px-4 border-b border-[var(--color-border)]">
          <span
            class="text-xs text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-400 h-10 leading-10"
            >问卷设置</span
          >
        </div>

        <div class="p-4 space-y-4">
          <!-- 问卷范围 -->
          <div>
            <label class="block text-xs text-[var(--color-text-secondary)] mb-1">问卷范围</label>
            <ClientOnly>
              <USelect
                :model-value="matchId"
                :items="[
                  { label: '赛事级（适用于整个赛事）', value: '' },
                  ...matches.map((match) => ({
                    label: `场次：第${match.round}轮 ${match.teamA || '?'} vs ${match.teamB || '?'}`,
                    value: match.id,
                  })),
                ]"
                class="w-full"
                :ui="{ base: 'input-glass' }"
                @update:model-value="onMatchChange"
              />
              <template #fallback>
                <div
                  class="w-full h-9 rounded-lg bg-[var(--color-bg-secondary)] border border-[var(--color-border)]"
                />
              </template>
            </ClientOnly>
          </div>

          <!-- 谁可以填写 -->
          <div>
            <label class="block text-xs text-[var(--color-text-secondary)] mb-1">谁可以填写</label>
            <div class="space-y-1.5">
              <label
                v-for="option in voterTypeOptions"
                :key="option.value"
                class="flex items-center gap-2 h-8 text-xs text-[var(--color-text-secondary)] cursor-pointer hover:bg-[var(--color-bg-tertiary)] rounded px-1 transition-colors"
              >
                <input
                  type="checkbox"
                  :value="option.value"
                  :checked="allowedVoters.includes(option.value)"
                  class="rounded border-[var(--color-border)] bg-[var(--color-bg-secondary)] text-indigo-500 focus:ring-indigo-500/30"
                  @change="emit('toggleVoter', option.value)"
                />
                {{ option.label }}
              </label>
            </div>
            <p class="text-[11px] text-[var(--color-text-muted)] mt-1">
              勾选"公开投票"后未登录用户也可填写。
            </p>
          </div>

          <!-- 展示实时结果 -->
          <div class="flex items-center justify-between h-8">
            <div>
              <p class="text-xs text-[var(--color-text-secondary)]">展示实时结果</p>
              <p class="text-[11px] text-[var(--color-text-muted)]">填写者提交后可看到统计</p>
            </div>
            <span class="relative inline-block w-9 h-5">
              <input
                :checked="showResults"
                type="checkbox"
                class="sr-only peer"
                @change="onShowResultsChange"
              />
              <span
                class="block w-9 h-5 bg-[var(--color-bg-tertiary)] rounded-full peer-checked:bg-indigo-500 transition-colors"
              />
              <span
                class="absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform peer-checked:translate-x-4"
              />
            </span>
          </div>

          <!-- 截止时间 -->
          <div>
            <label class="block text-xs text-[var(--color-text-secondary)] mb-1"
              >截止时间（选填）</label
            >
            <BaseDateTimePicker
              :model-value="deadline"
              mode="datetime"
              placeholder="选择截止时间"
              input-class="fd-input w-full"
              @update:model-value="onDeadlineChange"
            />
          </div>

          <!-- 问卷状态 -->
          <div>
            <label class="block text-xs text-[var(--color-text-secondary)] mb-1">问卷状态</label>
            <ClientOnly>
              <USelect
                :model-value="status"
                :items="[
                  { label: '草稿（不开放填写）', value: 'draft' },
                  { label: '进行中（开放填写）', value: 'open' },
                  { label: '已关闭', value: 'closed' },
                ]"
                class="w-full"
                :ui="{ base: 'input-glass' }"
                @update:model-value="onStatusChange"
              />
              <template #fallback>
                <div
                  class="w-full h-9 rounded-lg bg-[var(--color-bg-secondary)] border border-[var(--color-border)]"
                />
              </template>
            </ClientOnly>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>
