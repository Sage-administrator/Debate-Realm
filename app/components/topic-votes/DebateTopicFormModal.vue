<script setup lang="ts">
defineProps<{
  editingId: string | null
  saving: boolean
}>()

const emit = defineEmits<{
  submit: []
  cancel: []
}>()

const open = defineModel<boolean>('open', { required: true })
const affirmative = defineModel<string>('affirmative', { required: true })
const negative = defineModel<string>('negative', { required: true })
const category = defineModel<string>('category', { required: true })
const note = defineModel<string>('note', { required: true })
</script>

<template>
  <UModal v-model:open="open" :title="editingId ? '编辑辩题' : '新增辩题'">
    <template #body>
      <div class="space-y-4">
        <div>
          <label class="block text-xs text-[var(--color-text-secondary)] mb-1"
            >正方立场 <span class="text-red-500">*</span></label
          >
          <input
            v-model="affirmative"
            type="text"
            placeholder="如：人工智能利大于弊"
            class="fd-input w-full"
          />
        </div>
        <div>
          <label class="block text-xs text-[var(--color-text-secondary)] mb-1"
            >反方立场 <span class="text-red-500">*</span></label
          >
          <input
            v-model="negative"
            type="text"
            placeholder="如：人工智能弊大于利"
            class="fd-input w-full"
          />
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs text-[var(--color-text-secondary)] mb-1">分类标签</label>
            <input
              v-model="category"
              type="text"
              placeholder="如：政策辩 / 价值辩"
              class="fd-input w-full"
            />
          </div>
          <div>
            <label class="block text-xs text-[var(--color-text-secondary)] mb-1">备注</label>
            <input v-model="note" type="text" placeholder="可选" class="fd-input w-full" />
          </div>
        </div>
      </div>
    </template>
    <template #footer>
      <div class="flex items-center justify-end gap-3">
        <UButton color="neutral" variant="outline" @click="emit('cancel')">取消</UButton>
        <UButton color="primary" :loading="saving" @click="emit('submit')">
          {{ editingId ? '保存修改' : '添加' }}
        </UButton>
      </div>
    </template>
  </UModal>
</template>
