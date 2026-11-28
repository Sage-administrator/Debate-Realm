<script setup lang="ts">
defineProps<{
  teamList: string[]
  editing: boolean
  saving: boolean
}>()

const emit = defineEmits<{
  edit: []
  save: []
  cancel: []
  add: []
  remove: [index: number]
}>()

const newTeamInput = defineModel<string>('newTeamInput', { required: true })
</script>

<template>
  <UCard class="mb-6">
    <template #header>
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-semibold text-[var(--color-text-primary)] flex items-center gap-2">
          <UIcon name="i-lucide-users" class="w-4 h-4 text-[var(--color-text-muted)]" />
          参赛队伍
          <span class="text-xs font-normal text-[var(--color-text-muted)]"
            >({{ teamList.length }} 支，支持在线添加 / 删除)</span
          >
        </h3>
        <button
          v-if="!editing"
          class="px-3 py-1 text-xs font-medium text-purple-600 dark:text-purple-400 bg-purple-500/15 rounded hover:bg-purple-500/25 transition-colors flex items-center gap-1"
          @click="emit('edit')"
        >
          <UIcon name="i-lucide-pencil" class="w-3 h-3" /> 编辑
        </button>
        <template v-else>
          <div class="flex gap-2">
            <button
              :disabled="saving"
              class="px-3 py-1 text-xs font-medium text-white bg-green-600 rounded hover:bg-green-700 transition-colors flex items-center gap-1 disabled:opacity-50"
              @click="emit('save')"
            >
              <UIcon name="i-lucide-check" class="w-3 h-3" /> 保存
            </button>
            <button
              class="px-3 py-1 text-xs font-medium text-[var(--color-text-secondary)] bg-[var(--color-bg-tertiary)] rounded hover:bg-[var(--color-bg-tertiary)] transition-colors"
              @click="emit('cancel')"
            >
              取消
            </button>
          </div>
        </template>
      </div>
    </template>

    <div v-if="!editing">
      <div v-if="teamList.length === 0" class="text-sm text-[var(--color-text-muted)] py-2">
        暂无队伍，点击右上角「编辑」添加参赛队伍
      </div>
      <div v-else class="flex flex-wrap gap-2">
        <span
          v-for="(name, index) in teamList"
          :key="`${name}-${index}`"
          class="px-3 py-1 text-sm text-[var(--color-text-primary)] bg-blue-500/15 rounded-full"
        >
          {{ name }}
        </span>
      </div>
    </div>

    <div v-else class="space-y-3">
      <div class="flex gap-2">
        <input
          v-model="newTeamInput"
          type="text"
          placeholder="输入队伍名称，按回车添加"
          class="flex-1 px-3 py-2 text-sm border border-[var(--color-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)]"
          @keyup.enter="emit('add')"
        />
        <button
          class="px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-1"
          @click="emit('add')"
        >
          <UIcon name="i-lucide-plus" class="w-4 h-4" /> 添加
        </button>
      </div>
      <div
        v-if="teamList.length === 0"
        class="text-sm text-[var(--color-text-muted)] py-2 text-center border border-dashed border-[var(--color-border)] rounded-lg"
      >
        请在上方添加参赛队伍
      </div>
      <div v-else class="flex flex-wrap gap-2">
        <span
          v-for="(name, index) in teamList"
          :key="`edit-${name}-${index}`"
          class="inline-flex items-center gap-1.5 px-3 py-1 text-sm text-[var(--color-text-primary)] bg-purple-500/15 rounded-full"
        >
          {{ name }}
          <button
            class="text-[var(--color-text-muted)] hover:text-red-500 transition-colors"
            @click="emit('remove', index)"
          >
            <UIcon name="i-lucide-x" class="w-3.5 h-3.5" />
          </button>
        </span>
      </div>
      <p class="text-xs text-[var(--color-text-muted)]">
        💡 提示：点击 × 删除队伍，保存后生效。建议至少 2 支队伍。
      </p>
    </div>
  </UCard>
</template>
