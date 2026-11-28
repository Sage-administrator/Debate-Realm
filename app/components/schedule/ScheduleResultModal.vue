<script setup lang="ts">
import type { ScheduleMatch } from '../../utils/schedulePage'

defineProps<{
  match: ScheduleMatch | null
  judgeItems: Array<{ label: string; value: string }>
  bestDebaterMode?: 'both' | 'winner_only'
}>()

const emit = defineEmits<{
  submit: []
  cancel: []
}>()

const open = defineModel<boolean>('open', { required: true })
const scoreA = defineModel<number>('scoreA', { required: true })
const scoreB = defineModel<number>('scoreB', { required: true })
const winner = defineModel<'A' | 'B' | 'draw'>('winner', { required: true })
const bestDebaterA = defineModel<string>('bestDebaterA', { required: true })
const bestDebaterB = defineModel<string>('bestDebaterB', { required: true })
const judge = defineModel<string>('judge', { required: true })

function onJudgeSelect(value: unknown) {
  if (value) judge.value = String(value)
}
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 bg-[var(--overlay-overlay)] flex items-center justify-center z-50"
    @click.self="emit('cancel')"
  >
    <div class="glass-modal rounded-xl shadow-lg w-full max-w-lg p-6">
      <h3 class="text-lg font-bold text-[var(--color-text-primary)] mb-1">录入比分</h3>
      <p class="text-sm text-[var(--color-text-muted)] mb-5">
        {{ match?.teamA || '待定' }} vs {{ match?.teamB || '待定' }}
      </p>
      <div class="space-y-5">
        <div class="grid grid-cols-2 gap-6">
          <div class="text-center">
            <label class="block text-sm font-medium text-[var(--color-text-primary)] mb-2">{{
              match?.teamA || '队伍A'
            }}</label>
            <input
              v-model.number="scoreA"
              type="number"
              min="0"
              class="w-full text-center text-3xl font-bold py-3 border-2 border-[var(--color-border)] rounded-lg focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500 bg-[var(--color-bg-secondary)] text-white"
            />
          </div>
          <div class="text-center">
            <label class="block text-sm font-medium text-[var(--color-text-primary)] mb-2">{{
              match?.teamB || '队伍B'
            }}</label>
            <input
              v-model.number="scoreB"
              type="number"
              min="0"
              class="w-full text-center text-3xl font-bold py-3 border-2 border-[var(--color-border)] rounded-lg focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500 bg-[var(--color-bg-secondary)] text-white"
            />
          </div>
        </div>
        <div>
          <label class="block text-sm font-medium text-[var(--color-text-primary)] mb-2"
            >获胜方</label
          >
          <div class="grid grid-cols-3 gap-2">
            <button
              class="px-4 py-2.5 text-sm font-medium rounded-lg border-2 transition-all"
              :class="
                winner === 'A'
                  ? 'border-green-500 bg-green-500/15 text-green-600 dark:text-green-400'
                  : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)]'
              "
              @click="winner = 'A'"
            >
              {{ match?.teamA || '队伍A' }} 胜
            </button>
            <button
              class="px-4 py-2.5 text-sm font-medium rounded-lg border-2 transition-all"
              :class="
                winner === 'draw'
                  ? 'border-yellow-500 bg-yellow-500/15 text-yellow-600 dark:text-yellow-400'
                  : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)]'
              "
              @click="winner = 'draw'"
            >
              平局
            </button>
            <button
              class="px-4 py-2.5 text-sm font-medium rounded-lg border-2 transition-all"
              :class="
                winner === 'B'
                  ? 'border-green-500 bg-green-500/15 text-green-600 dark:text-green-400'
                  : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)]'
              "
              @click="winner = 'B'"
            >
              {{ match?.teamB || '队伍B' }} 胜
            </button>
          </div>
          <p class="text-xs text-[var(--color-text-muted)] mt-2">
            提示：系统将根据比分自动判定获胜方
          </p>
        </div>

        <div class="border-t border-[var(--color-border)] pt-4">
          <label class="block text-sm font-medium text-[var(--color-text-primary)] mb-3"
            >最佳辩手（选填）</label
          >
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs text-[var(--color-text-muted)] mb-1"
                >{{ match?.teamA || '队伍A' }} 最佳辩手</label
              >
              <input
                v-model="bestDebaterA"
                type="text"
                placeholder="选手姓名"
                class="w-full px-3 py-2 text-sm border border-[var(--color-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)]"
              />
            </div>
            <div>
              <label class="block text-xs text-[var(--color-text-muted)] mb-1"
                >{{ match?.teamB || '队伍B' }} 最佳辩手</label
              >
              <input
                v-model="bestDebaterB"
                type="text"
                placeholder="选手姓名"
                class="w-full px-3 py-2 text-sm border border-[var(--color-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)]"
              />
            </div>
          </div>
          <p class="text-xs text-[var(--color-text-muted)] mt-2">
            当前模式：{{
              bestDebaterMode === 'winner_only' ? '只有一方可以有最佳辩手' : '双方均可有最佳辩手'
            }}
          </p>
        </div>

        <div class="border-t border-[var(--color-border)] pt-4">
          <label class="block text-sm font-medium text-[var(--color-text-primary)] mb-2"
            >评委姓名</label
          >
          <div class="flex gap-2">
            <input
              v-model="judge"
              type="text"
              placeholder="请输入评委姓名"
              class="flex-1 px-3 py-2 text-sm border border-[var(--color-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)]"
            />
            <USelect
              v-if="judgeItems.length > 0"
              :model-value="undefined"
              :items="judgeItems"
              placeholder="从评委中选择"
              class="w-40"
              :ui="{ base: 'input-glass' }"
              @update:model-value="onJudgeSelect"
            />
          </div>
        </div>
      </div>
      <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-[var(--color-border)]">
        <button
          class="px-4 py-2 text-sm font-medium text-[var(--color-text-primary)] bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-lg hover:bg-[var(--color-bg-tertiary)] transition-colors"
          @click="emit('cancel')"
        >
          取消
        </button>
        <button
          class="px-5 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 transition-colors"
          @click="emit('submit')"
        >
          确认比分
        </button>
      </div>
    </div>
  </div>
</template>
