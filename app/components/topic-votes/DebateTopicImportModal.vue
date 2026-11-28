<script setup lang="ts">
import type { TopicImportResult, TopicImportRow } from '../../utils/topicVotesPage'

defineProps<{
  file: File | null
  parsed: TopicImportRow[]
  invalid: number
  busy: boolean
  result: TopicImportResult | null
}>()

const emit = defineEmits<{
  file: [event: Event]
  download: []
  import: []
  cancel: []
}>()

const open = defineModel<boolean>('open', { required: true })
</script>

<template>
  <UModal v-model:open="open" :title="'导入辩题（CSV）'">
    <template #body>
      <div class="space-y-4">
        <p class="text-sm text-[var(--color-text-secondary)] leading-relaxed">
          请先<span class="font-medium text-emerald-600 dark:text-emerald-400">下载模板</span
          >，按列填写「正方立场 / 反方立场 / 分类标签 / 备注」，保存为
          CSV（UTF-8）后选择文件导入。每条辩题的正方、反方均不可为空。
        </p>

        <div class="flex flex-wrap items-center gap-3">
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-download"
            @click="emit('download')"
            >下载模板</UButton
          >
          <label
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg cursor-pointer border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] hover:text-[var(--color-text-primary)] transition-colors"
          >
            <UIcon name="i-lucide-file-up" class="w-4 h-4" />
            选择 CSV 文件
            <input
              type="file"
              accept=".csv,text/csv"
              class="hidden"
              @change="emit('file', $event)"
            />
          </label>
          <span v-if="file" class="text-xs text-[var(--color-text-muted)] truncate max-w-[200px]">{{
            file.name
          }}</span>
        </div>

        <div
          v-if="busy && !parsed.length"
          class="flex items-center gap-2 text-sm text-[var(--color-text-muted)]"
        >
          <UIcon name="i-lucide-loader" class="w-4 h-4 animate-spin" /> 正在解析…
        </div>

        <template v-if="parsed.length > 0 || invalid > 0">
          <div class="flex flex-wrap items-center gap-3 text-sm">
            <span class="text-emerald-600 dark:text-emerald-400 font-medium"
              >有效 {{ parsed.length }} 条</span
            >
            <span v-if="invalid > 0" class="text-amber-600 dark:text-amber-400"
              >跳过无效（缺正方/反方）{{ invalid }} 条</span
            >
          </div>
          <div
            class="rounded-lg border border-[var(--color-border)] overflow-hidden max-h-56 overflow-y-auto"
          >
            <table class="w-full text-xs">
              <thead class="bg-[var(--color-bg-secondary)] text-[var(--color-text-muted)]">
                <tr>
                  <th class="text-left px-3 py-2 font-medium">正方</th>
                  <th class="text-left px-3 py-2 font-medium">反方</th>
                  <th class="text-left px-3 py-2 font-medium">分类</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, index) in parsed.slice(0, 20)"
                  :key="index"
                  class="border-t border-[var(--color-border)]"
                >
                  <td class="px-3 py-1.5 text-[var(--color-text-primary)]">
                    {{ row.affirmative }}
                  </td>
                  <td class="px-3 py-1.5 text-[var(--color-text-primary)]">{{ row.negative }}</td>
                  <td class="px-3 py-1.5 text-[var(--color-text-muted)]">
                    {{ row.category || '—' }}
                  </td>
                </tr>
                <tr v-if="parsed.length > 20">
                  <td colspan="3" class="px-3 py-1.5 text-center text-[var(--color-text-muted)]">
                    … 仅预览前 20 条，共 {{ parsed.length }} 条
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <div v-if="result" class="text-sm text-[var(--color-text-secondary)]">
          导入完成：新增
          <span class="text-emerald-600 dark:text-emerald-400 font-medium">{{
            result.created
          }}</span>
          条，跳过重复
          <span class="text-amber-600 dark:text-amber-400">{{ result.skipped }}</span> 条。
        </div>
      </div>
    </template>
    <template #footer>
      <div class="flex items-center justify-end gap-3">
        <UButton color="neutral" variant="outline" @click="emit('cancel')">关闭</UButton>
        <UButton
          color="primary"
          icon="i-lucide-upload"
          :loading="busy"
          :disabled="parsed.length === 0"
          @click="emit('import')"
        >
          确认导入
        </UButton>
      </div>
    </template>
  </UModal>
</template>
