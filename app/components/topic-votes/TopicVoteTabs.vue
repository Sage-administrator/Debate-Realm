<script setup lang="ts">
defineProps<{
  activeTab: 'list' | 'create' | 'library'
  editingId: string | null
}>()

const emit = defineEmits<{ select: [tab: 'list' | 'create' | 'library'] }>()

const tabs = [
  { key: 'list' as const, label: '投票问卷列表', icon: 'i-lucide-list' },
  { key: 'create' as const, label: '创建投票问卷', icon: 'i-lucide-plus-circle' },
  { key: 'library' as const, label: '辩题库', icon: 'i-lucide-library' },
]

function tabLabel(key: 'list' | 'create' | 'library', label: string, editingId: string | null) {
  if (key === 'create' && editingId) return '编辑投票问卷'
  return label
}
</script>

<template>
  <div class="flex gap-2">
    <button
      v-for="tab in tabs"
      :key="tab.key"
      class="px-4 py-2 text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5"
      :class="
        activeTab === tab.key
          ? 'bg-blue-600 text-white'
          : 'bg-[var(--color-bg-secondary)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)]'
      "
      @click="emit('select', tab.key)"
    >
      <UIcon :name="tab.icon" class="w-4 h-4" />
      {{ tabLabel(tab.key, tab.label, editingId) }}
    </button>
  </div>
</template>
