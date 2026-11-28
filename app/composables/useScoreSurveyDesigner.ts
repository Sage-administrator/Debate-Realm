/**
 * useScoreSurveyDesigner — 赛果页「评分问卷」Tab 的状态与保存逻辑
 *
 * Phase 5：从 result.vue 抽出。字段映射等纯逻辑见 app/utils/tournamentResult.ts。
 */
import { reactive, ref, watch, type Ref } from 'vue'
import {
  mapDesignerFieldsToQuestions,
  mapScoreQuestionsToFields,
  type ScoreAudience,
  type ScoreQuestion,
  type ScoreTemplateSummary,
  type SurveyDesignerField,
  type SurveyFormSettings,
} from '../utils/tournamentResult'

interface QuestionnaireDetail {
  title?: string
  description?: string
  settings?: {
    submitText?: string
    thankYouText?: string
    align?: string
    showNumber?: boolean
    audience?: ScoreAudience
    allowMultiple?: boolean
  } | null
  questions?: ScoreQuestion[]
}

interface UseScoreSurveyDesignerOptions {
  tournamentId: Ref<string>
  scoreTemplate: Ref<ScoreTemplateSummary | null>
  activeTab: Ref<'stats' | 'design'>
  reloadScoreData: () => Promise<void> | void
}

export function useScoreSurveyDesigner(options: UseScoreSurveyDesignerOptions) {
  const authStore = useAuthStore()
  const toast = useToast()

  const savingDesign = ref(false)
  const designLoaded = ref(false) // 设计字段是否已载入（切回 Tab 不重复拉取）
  const audience = ref<ScoreAudience>('loggedIn')
  const allowMultiple = ref(false)
  const fields = ref<SurveyDesignerField[]>([])
  // 整卷设置（标题 / 说明 / 提交文案 / 对齐等），与 FormDesigner 双向同步
  const formSettings = reactive<SurveyFormSettings>({
    title: '比赛评分问卷',
    description: '请为刚刚结束的比赛评分，您的反馈将帮助我们改进。',
    submitText: '提交评分',
    thankYouText: '感谢您的评分！您可重新提交以更新结果。',
    align: 'center',
    showNumber: true,
  })

  // 载入已有问卷到设计器字段（仅在有模板且尚未载入时；切换 Tab 触发）
  async function loadDesignIntoFields() {
    if (designLoaded.value) return
    if (options.scoreTemplate.value?.id) {
      try {
        const res = await fetch(
          `/api/tournaments/${options.tournamentId.value}/questionnaires/${options.scoreTemplate.value.id}`,
          {
            headers: { Authorization: `Bearer ${authStore.token}` },
          },
        )
        const detail = (await res.json()) as QuestionnaireDetail
        const settings = detail.settings || {}
        formSettings.title = detail.title || '比赛评分问卷'
        formSettings.description = detail.description || ''
        formSettings.submitText = settings.submitText || '提交评分'
        formSettings.thankYouText =
          settings.thankYouText || '感谢您的评分！您可重新提交以更新结果。'
        formSettings.align = settings.align || 'center'
        formSettings.showNumber = settings.showNumber !== false
        audience.value = settings.audience || 'loggedIn'
        allowMultiple.value = !!settings.allowMultiple
        fields.value = mapScoreQuestionsToFields(detail.questions || [])
      } catch {
        toast.add({ title: '加载问卷详情失败', color: 'error' })
        return
      }
    } else {
      formSettings.title = '比赛评分问卷'
      formSettings.description = '请为刚刚结束的比赛评分，您的反馈将帮助我们改进。'
      formSettings.submitText = '提交评分'
      formSettings.thankYouText = '感谢您的评分！您可重新提交以更新结果。'
      formSettings.align = 'center'
      formSettings.showNumber = true
      audience.value = 'loggedIn'
      allowMultiple.value = false
      fields.value = [
        {
          id: '',
          fieldName: '请为本次比赛打分',
          fieldKey: `field_scale_${Date.now().toString(36)}`,
          fieldType: 'scale',
          fieldOptions: null,
          required: true,
          sortOrder: 0,
          appliesTo: 'both',
          placeholder: '',
          description: '',
          width: 'full',
          systemField: false,
          meta: { min: 1, max: 5, step: 1, leftLabel: '差', rightLabel: '好' },
        },
      ]
    }
    designLoaded.value = true
  }

  async function saveDesign() {
    if (fields.value.length === 0) {
      toast.add({ title: '请至少添加一道题目', color: 'warning' })
      return
    }
    savingDesign.value = true
    try {
      const res = await fetch(`/api/tournaments/${options.tournamentId.value}/questionnaires`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authStore.token}`,
        },
        body: JSON.stringify({
          sourceType: 'match_score',
          sourceId: options.tournamentId.value,
          title: formSettings.title.trim() || '比赛评分问卷',
          description: formSettings.description,
          status: 'open',
          settings: {
            audience: audience.value,
            allowMultiple: allowMultiple.value,
            submitText: formSettings.submitText,
            thankYouText: formSettings.thankYouText,
            align: formSettings.align,
            showNumber: formSettings.showNumber,
          },
          questions: mapDesignerFieldsToQuestions(fields.value),
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || '保存失败')
      toast.add({ title: '评分问卷已保存', color: 'success' })
      designLoaded.value = false
      await options.reloadScoreData()
      options.activeTab.value = 'stats'
    } catch (e) {
      toast.add({ title: e instanceof Error ? e.message : '保存失败', color: 'error' })
    } finally {
      savingDesign.value = false
    }
  }

  // 切换到「评分问卷」Tab 时载入问卷（仅一次）；mount 时若默认在 design 也尝试
  watch(options.activeTab, (tab) => {
    if (tab === 'design') loadDesignIntoFields()
  })

  return {
    savingDesign,
    audience,
    allowMultiple,
    fields,
    formSettings,
    loadDesignIntoFields,
    saveDesign,
  }
}
