<script setup lang="ts">
import { ref } from 'vue'
import type { TopicPoolEntry } from '../../utils/schedulePage'

const emit = defineEmits<{
  add: []
  remove: [index: number]
  download: []
  upload: [event: Event]
  groups: []
  topics: []
  all: []
  cancel: []
}>()

const topicPool = defineModel<TopicPoolEntry[]>('topicPool', { required: true })
const newTopicPro = defineModel<string>('newTopicPro', { required: true })
const newTopicCon = defineModel<string>('newTopicCon', { required: true })
const groupCount = defineModel<number>('groupCount', { required: true })
const open = defineModel<boolean>('open', { required: true })

const fileInput = ref<HTMLInputElement | null>(null)

function onFileChange(event: Event) {
  emit('upload', event)
  if (fileInput.value) fileInput.value.value = ''
}
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 bg-[var(--overlay-overlay)] flex items-center justify-center z-50"
    @click.self="emit('cancel')"
  >
    <div class="glass-modal rounded-xl shadow-lg w-full max-w-2xl p-6 max-h-[90vh] overflow-y-auto">
      <h3 class="text-lg font-bold text-[var(--color-text-primary)] mb-1">抽签管理</h3>
      <p class="text-sm text-[var(--color-text-muted)] mb-5">
        配置辩题库、分组数量、最佳辩手模式，然后执行抽签
      </p>

      <div class="space-y-6">
        <div class="bg-amber-500/10 rounded-lg p-4 border border-amber-500/20">
          <div class="flex items-center justify-between mb-2">
            <h4
              class="text-sm font-bold text-[var(--color-text-primary)] flex items-center gap-1.5"
            >
              <UIcon name="i-lucide-file-text" class="w-4 h-4 text-amber-600" /> 辩题库
              <span class="text-xs font-normal text-[var(--color-text-muted)]"
                >({{ topicPool.length }} 道题)</span
              >
            </h4>
            <div class="flex gap-1.5">
              <button
                class="px-2.5 py-1.5 text-xs font-medium text-amber-700 bg-amber-100 hover:bg-amber-200 rounded-md transition-colors flex items-center gap-1"
                @click="emit('download')"
              >
                <UIcon name="i-lucide-download" class="w-3 h-3" /> CSV模板
              </button>
              <label
                class="px-2.5 py-1.5 text-xs font-medium text-amber-700 bg-amber-100 hover:bg-amber-200 rounded-md transition-colors flex items-center gap-1 cursor-pointer"
              >
                <UIcon name="i-lucide-upload" class="w-3 h-3" /> 导入CSV
                <input
                  ref="fileInput"
                  type="file"
                  accept=".csv,.txt"
                  class="hidden"
                  @change="onFileChange"
                />
              </label>
            </div>
          </div>
          <div class="space-y-2 mb-3">
            <div class="flex gap-2">
              <span
                class="inline-flex items-center justify-center px-2 text-xs font-bold bg-green-600 text-white rounded"
                >正</span
              >
              <input
                v-model="newTopicPro"
                type="text"
                placeholder="正方辩题，例如：人工智能利大于弊"
                class="flex-1 px-3 py-2 text-sm border border-[var(--color-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)]"
                @keyup.enter="emit('add')"
              />
            </div>
            <div class="flex gap-2">
              <span
                class="inline-flex items-center justify-center px-2 text-xs font-bold bg-red-600 text-[var(--color-text-primary)] rounded"
                >反</span
              >
              <input
                v-model="newTopicCon"
                type="text"
                placeholder="反方辩题，例如：人工智能弊大于利"
                class="flex-1 px-3 py-2 text-sm border border-[var(--color-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)]"
                @keyup.enter="emit('add')"
              />
            </div>
          </div>
          <div class="flex justify-end mb-3">
            <button
              class="px-4 py-2 text-sm font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700 transition-colors whitespace-nowrap"
              @click="emit('add')"
            >
              + 添加
            </button>
          </div>
          <div v-if="topicPool.length > 0" class="flex flex-wrap gap-2">
            <div
              v-for="(topic, index) in topicPool"
              :key="topic.pro"
              class="inline-flex items-start gap-1.5 px-3 py-1.5 text-xs bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-lg max-w-full"
            >
              <div class="flex flex-col gap-0.5 flex-1">
                <span class="flex items-center gap-1.5"
                  ><span
                    class="inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold bg-green-600 text-white rounded shrink-0"
                    >正方</span
                  >
                  <span class="text-[var(--color-text-primary)]">{{ topic.pro }}</span></span
                >
                <span class="flex items-center gap-1.5"
                  ><span
                    class="inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold bg-red-600 text-white rounded shrink-0"
                    >反方</span
                  >
                  <span class="text-[var(--color-text-primary)]">{{ topic.con }}</span></span
                >
              </div>
              <button
                class="text-[var(--color-text-muted)] hover:text-red-500 transition-colors ml-1 shrink-0"
                @click="emit('remove', index)"
              >
                ×
                <UIcon name="i-lucide-x" class="w-3 h-3" />
              </button>
            </div>
          </div>
          <p v-else class="text-xs text-[var(--color-text-muted)] italic">
            暂无辩题，请添加或导入CSV
          </p>
        </div>

        <div class="bg-[var(--color-bg-secondary)] rounded-lg p-4">
          <label
            class="block text-sm font-bold text-[var(--color-text-primary)] mb-2 flex items-center gap-1.5"
          >
            <UIcon name="i-lucide-users" class="w-4 h-4 text-blue-600" /> 分组数量
          </label>
          <div class="flex items-center gap-3">
            <input
              v-model.number="groupCount"
              type="number"
              min="2"
              max="8"
              class="w-24 px-3 py-2 text-sm text-center font-bold border border-[var(--color-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)]"
            />
            <span class="text-xs text-[var(--color-text-muted)]"
              >个小组（适用于循环赛 / 小组+淘汰赛）</span
            >
          </div>
        </div>
      </div>

      <div class="flex flex-col gap-2 mt-6 pt-4 border-t border-[var(--color-border)]">
        <div class="grid grid-cols-3 gap-2">
          <button
            class="px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
            @click="emit('groups')"
          >
            只分组抽签
          </button>
          <button
            class="px-4 py-2.5 text-sm font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700 transition-colors"
            @click="emit('topics')"
          >
            辩题+正反方抽签
          </button>
          <button
            class="px-4 py-2.5 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors"
            @click="emit('all')"
          >
            一键全部抽签
          </button>
        </div>
        <button
          class="w-full mt-2 px-4 py-2 text-sm font-medium text-[var(--color-text-primary)] bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-lg hover:bg-[var(--color-bg-tertiary)] transition-colors"
          @click="emit('cancel')"
        >
          关闭
        </button>
      </div>
    </div>
  </div>
</template>
