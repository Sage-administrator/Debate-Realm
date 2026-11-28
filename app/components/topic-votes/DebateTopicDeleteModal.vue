<script setup lang="ts">
import type { DebateTopicItem } from '../../utils/topicVotesPage'

defineProps<{ target: DebateTopicItem | null }>()

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const open = defineModel<boolean>('open', { required: true })
</script>

<template>
  <UModal v-model:open="open">
    <template #content>
      <div class="p-6">
        <div class="flex items-center gap-3 mb-4">
          <div class="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center">
            <UIcon name="i-lucide-alert-triangle" class="w-5 h-5 text-red-500 dark:text-red-400" />
          </div>
          <div>
            <h3 class="text-base font-semibold text-[var(--color-text-primary)]">确认删除辩题</h3>
            <p class="text-xs text-[var(--color-text-muted)] mt-0.5">此操作不可撤销</p>
          </div>
        </div>
        <p class="text-sm text-[var(--color-text-secondary)] mb-5">
          确定要删除辩题
          <span class="font-semibold text-[var(--color-text-primary)]"
            >"{{ target?.affirmative }} / {{ target?.negative }}"</span
          >
          吗？
        </p>
        <div class="flex items-center justify-end gap-3">
          <UButton color="neutral" variant="outline" @click="emit('cancel')">取消</UButton>
          <UButton color="error" @click="emit('confirm')">确认删除</UButton>
        </div>
      </div>
    </template>
  </UModal>
</template>
