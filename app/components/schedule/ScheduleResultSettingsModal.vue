<script setup lang="ts">
const emit = defineEmits<{
  save: []
  cancel: []
}>()

const mode = defineModel<'both' | 'winner_only'>('mode', { required: true })
const open = defineModel<boolean>('open', { required: true })
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 bg-[var(--overlay-overlay)] flex items-center justify-center z-50"
    @click.self="emit('cancel')"
  >
    <div class="glass-modal rounded-xl shadow-lg w-full max-w-xl p-6 max-h-[90vh] overflow-y-auto">
      <div class="flex items-center gap-2 mb-2">
        <UIcon name="i-lucide-trophy" class="w-5 h-5 text-rose-600" />
        <h3 class="text-lg font-bold text-[var(--color-text-primary)]">佳辩设置</h3>
      </div>
      <p class="text-sm text-[var(--color-text-muted)] mb-6">
        配置赛果录入时的规则，包括最佳辩手的评选方式
      </p>

      <div class="space-y-6">
        <div class="bg-[var(--color-bg-secondary)] rounded-lg p-4">
          <label
            class="block text-sm font-bold text-[var(--color-text-primary)] mb-2 flex items-center gap-1.5"
          >
            <UIcon name="i-lucide-award" class="w-4 h-4 text-amber-600" /> 最佳辩手评选方式
          </label>
          <div class="grid grid-cols-2 gap-2">
            <button
              class="px-4 py-3 text-sm font-medium rounded-lg border-2 transition-all text-left"
              :class="
                mode === 'both'
                  ? 'border-rose-500 bg-rose-500/15 text-rose-400'
                  : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)]'
              "
              @click="mode = 'both'"
            >
              双方均可有最佳辩手
            </button>
            <button
              class="px-4 py-3 text-sm font-medium rounded-lg border-2 transition-all text-left"
              :class="
                mode === 'winner_only'
                  ? 'border-rose-500 bg-rose-500/15 text-rose-400'
                  : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)]'
              "
              @click="mode = 'winner_only'"
            >
              只有一方可以有最佳辩手
            </button>
          </div>
        </div>

        <div
          class="p-3 bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-lg text-xs text-[var(--color-text-secondary)] leading-relaxed"
        >
          <p class="mb-1">
            <strong>双方均可有最佳辩手：</strong
            >胜方和败方都可以评选最佳辩手，用于展示双方优秀选手的表现。
          </p>
          <p>
            <strong>只有一方可以有最佳辩手：</strong
            >只有一方可以评选最佳辩手，另一方不设置最佳辩手字段。
          </p>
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
          class="px-5 py-2 text-sm font-medium text-white bg-rose-600 rounded-lg hover:bg-rose-700 transition-colors flex items-center gap-2"
          @click="emit('save')"
        >
          <UIcon name="i-lucide-check" class="w-4 h-4" /> 保存设置
        </button>
      </div>
    </div>
  </div>
</template>
