<script setup lang="ts">
import { computed } from 'vue'

defineProps<{
  teamItems: Array<{ label: string; value: string }>
}>()

const emit = defineEmits<{
  create: []
  cancel: []
}>()

const round = defineModel<string>('round', { required: true })
const orderNum = defineModel<number>('orderNum', { required: true })
const teamA = defineModel<string | undefined>('teamA')
const teamB = defineModel<string | undefined>('teamB')
const scheduledAt = defineModel<string>('scheduledAt', { required: true })
const open = defineModel<boolean>('open', { required: true })

const sameTeams = computed(() => !!teamA.value && teamA.value === teamB.value)
const canSubmit = computed(
  () => !!teamA.value && !!teamB.value && !!scheduledAt.value && !sameTeams.value,
)
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 bg-[var(--overlay-overlay)] flex items-center justify-center z-50"
    @click.self="emit('cancel')"
  >
    <div class="glass-modal rounded-xl shadow-lg w-full max-w-md p-6">
      <h3 class="text-lg font-bold text-[var(--color-text-primary)] mb-4">新增比赛</h3>
      <div class="space-y-4">
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-medium text-[var(--color-text-primary)] mb-1.5"
              >轮次</label
            >
            <input
              v-model="round"
              type="text"
              class="w-full px-3 py-2 text-sm border border-[var(--color-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)]"
              placeholder="例如：第1轮"
            />
          </div>
          <div>
            <label class="block text-sm font-medium text-[var(--color-text-primary)] mb-1.5"
              >序号</label
            >
            <input
              v-model.number="orderNum"
              type="number"
              min="1"
              class="w-full px-3 py-2 text-sm border border-[var(--color-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)]"
            />
          </div>
        </div>

        <div>
          <label class="block text-sm font-medium text-[var(--color-text-primary)] mb-1.5">
            队伍 A（左方） <span class="text-red-500">*</span>
            <span v-if="teamItems.length === 0" class="text-xs text-amber-600 ml-1"
              >（请先在赛程页顶部设置参赛队伍）</span
            >
          </label>
          <USelect
            v-model="teamA"
            :items="teamItems"
            placeholder="请选择队伍"
            class="w-full"
            :class="{ 'border-red-400 bg-red-500/10': sameTeams }"
            :ui="{ base: 'input-glass' }"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-[var(--color-text-primary)] mb-1.5">
            队伍 B（右方） <span class="text-red-500">*</span>
          </label>
          <USelect
            v-model="teamB"
            :items="teamItems"
            placeholder="请选择队伍"
            class="w-full"
            :class="{ 'border-red-400 bg-red-500/10': sameTeams }"
            :ui="{ base: 'input-glass' }"
          />
        </div>
        <p v-if="sameTeams" class="text-xs text-red-600 mt-1 text-center col-span-2">
          ⚠️ 两支队伍不能相同
        </p>

        <div>
          <label class="block text-sm font-medium text-[var(--color-text-primary)] mb-1.5">
            比赛时间 <span class="text-red-500">*</span>
          </label>
          <DatePicker v-model="scheduledAt" />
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
          :disabled="!canSubmit"
          class="px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          @click="emit('create')"
        >
          确认创建
        </button>
      </div>
    </div>
  </div>
</template>
