<script setup lang="ts">
import { computed } from 'vue'
import {
  SCORE_AUDIENCE_LABELS,
  type ScoreAudience,
  type ScoreTemplateSummary,
  type SurveyDesignerField,
  type SurveyFormSettings,
} from '../../utils/tournamentResult'

const props = defineProps<{
  scoreTemplate: ScoreTemplateSummary | null
  saving: boolean
  formSettings: SurveyFormSettings
}>()

const emit = defineEmits<{
  'update:formSettings': [value: SurveyFormSettings]
  save: []
}>()

const audience = defineModel<ScoreAudience>('audience', { required: true })
const allowMultiple = defineModel<boolean>('allowMultiple', { required: true })
const fields = defineModel<SurveyDesignerField[]>('fields', { required: true })

const audienceOptions: Array<{ label: string; value: ScoreAudience }> = [
  { label: SCORE_AUDIENCE_LABELS.loggedIn, value: 'loggedIn' },
  { label: '公开（无需登录）', value: 'public' },
  { label: SCORE_AUDIENCE_LABELS.judges, value: 'judges' },
]

const audienceLabel = computed(
  () => SCORE_AUDIENCE_LABELS[props.scoreTemplate?.settings?.audience || 'loggedIn'] || '登录用户',
)

function onFormSettingsChange(value: SurveyFormSettings) {
  emit('update:formSettings', value)
}
</script>

<template>
  <div class="space-y-6">
    <!-- 模板摘要 -->
    <UCard v-if="scoreTemplate" class="mb-6">
      <template #header>
        <h2
          class="text-base font-semibold text-[var(--color-text-primary)] flex items-center gap-2"
        >
          <UIcon
            name="i-lucide-clipboard-list"
            class="w-4 h-4 text-[var(--color-accent-primary)]"
          />
          评分问卷设计
        </h2>
      </template>
      <div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span class="text-[var(--color-text-secondary)]"
          >题目数：<b class="text-[var(--color-text-primary)]">{{
            scoreTemplate.questionCount
          }}</b></span
        >
        <span class="text-[var(--color-text-secondary)]"
          >提交数：<b class="text-[var(--color-text-primary)]">{{
            scoreTemplate.submissionCount
          }}</b></span
        >
        <span class="text-[var(--color-text-secondary)]"
          >受众：<b class="text-[var(--color-text-primary)]">{{ audienceLabel }}</b></span
        >
        <UBadge
          :color="scoreTemplate.status === 'open' ? 'success' : 'neutral'"
          size="xs"
          variant="soft"
          >{{ scoreTemplate.status === 'open' ? '收集中' : scoreTemplate.status }}</UBadge
        >
      </div>
    </UCard>
    <p v-else class="text-sm text-[var(--color-text-muted)] mb-4">
      尚未设计评分问卷。添加量表题并选择可填写人群，即可在对每场已结束比赛下收集评分。
    </p>

    <!-- 受众 / 允许多次提交（整卷设置其余项已在下方设计器内编辑） -->
    <div class="flex flex-wrap items-center gap-x-6 gap-y-3 mb-2">
      <div>
        <label class="block text-xs text-[var(--color-text-secondary)] mb-1">受众</label>
        <ClientOnly>
          <USelect v-model="audience" :items="audienceOptions" />
          <template #fallback
            ><div
              class="w-full h-8 rounded-lg bg-[var(--color-bg-secondary)] border border-[var(--color-border)]"
          /></template>
        </ClientOnly>
      </div>
      <label
        class="flex items-center gap-2 text-xs text-[var(--color-text-secondary)] cursor-pointer pt-5"
      >
        <input
          v-model="allowMultiple"
          type="checkbox"
          class="rounded border-[var(--color-border)]"
        />
        允许同一人多次提交（重复提交将覆盖上次）
      </label>
    </div>

    <!-- 表单设计器 -->
    <div class="border border-[var(--color-border)] rounded-lg overflow-hidden h-[720px]">
      <ClientOnly>
        <LazyFormDesigner
          v-model="fields"
          :form-settings="formSettings"
          @update:form-settings="onFormSettingsChange"
        />
        <template #fallback
          ><div
            class="h-full flex items-center justify-center text-[var(--color-text-muted)] text-sm"
          >
            加载设计器…
          </div></template
        >
      </ClientOnly>
    </div>

    <!-- 操作按钮 -->
    <div class="flex items-center justify-end gap-3 pt-2">
      <UButton color="primary" :loading="saving" @click="emit('save')">
        <UIcon name="i-lucide-save" class="w-4 h-4 mr-1" />保存问卷
      </UButton>
    </div>
  </div>
</template>
